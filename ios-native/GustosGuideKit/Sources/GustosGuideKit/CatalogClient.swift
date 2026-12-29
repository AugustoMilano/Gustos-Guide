import Foundation

public enum CatalogClientError: Error, Equatable, Sendable {
    case badResponse
    case unsupportedSchema(Int)
    case checksumMismatch
    case missingCity(String)
}

public actor CatalogClient {
    public static let manifestURL = URL(string: "https://gustosguide.com/catalog-manifest.json")!
    public static let houseScoresURL = URL(string: "https://ksvseupwapqaczamzgyo.supabase.co/rest/v1/house_scores?select=place_id,score")!
    /// Publishable anon key. Row Level Security decides what it can read.
    public static let supabaseAnonKey = "sb_publishable_TS236VWwUNnbHAjirSFKYA_B3m_-Rl0"

    private let session: URLSession
    private let cache: CatalogCache
    private let manifestURL: URL
    private var manifest: CatalogManifest?
    private var cities: [CityID: SlimCityFile] = [:]
    private var details: [String: PlaceDetail] = [:]
    private var guides: [String: GuideDetail] = [:]
    private var scores: [String: Double] = HouseScoreFallback.scores

    public init(
        session: URLSession = .shared,
        cache: CatalogCache = CatalogCache(),
        manifestURL: URL = CatalogClient.manifestURL
    ) {
        self.session = session
        self.cache = cache
        self.manifestURL = manifestURL
    }

    public func currentManifest() -> CatalogManifest? { manifest }

    public func loadedCity(_ city: CityID) -> SlimCityFile? { cities[city] }

    public func houseScore(for id: String) -> Double? { scores[id] }

    public func allScores() -> [String: Double] { scores }

    /// Catalog restored from disk. Nil when this city has never been saved.
    public struct RestoredCatalog: Sendable {
        public var city: SlimCityFile
        public var regionPlaces: [SlimPlace]
        public var scores: [String: Double]
    }

    /// Read the last saved manifest and slim city files. Does not touch the network.
    public func restoreCachedCatalog(for city: CityID) async -> RestoredCatalog? {
        try? await cache.migrateFromCachesIfNeeded()
        guard let data = await cache.readManifest(), let decoded = try? decodeManifest(data) else {
            return nil
        }
        manifest = decoded
        await restoreHouseScoresFromDisk()
        guard let file = await readCityFromDisk(city, manifest: decoded) else { return nil }
        cities[city] = file
        var region = file.places
        for area in city.region.areas where area != city {
            if let sibling = await readCityFromDisk(area, manifest: decoded) {
                cities[area] = sibling
                region.append(contentsOf: sibling.places)
            }
        }
        return RestoredCatalog(city: file, regionPlaces: region, scores: scores)
    }

    @discardableResult
    public func loadManifest(force: Bool = false) async throws -> CatalogManifest {
        try? await cache.migrateFromCachesIfNeeded()
        if !force, let manifest { return manifest }
        if let cached = await cache.readManifest(), let decoded = try? decodeManifest(cached) {
            manifest = decoded
            if !force { return decoded }
        }
        do {
            let data = try await fetch(manifestURL)
            let decoded = try decodeManifest(data)
            manifest = decoded
            try await cache.writeManifest(data)
            return decoded
        } catch {
            if let manifest { return manifest }
            throw error
        }
    }

    public func loadIndex() async throws -> CatalogIndex {
        let manifest = try await ensureManifest()
        let data = try await loadBytes(url: manifest.indexURL, key: "index", sha256: manifest.indexSha256)
        return try JSONDecoder().decode(CatalogIndex.self, from: data)
    }

    public func loadCity(_ city: CityID, force: Bool = false) async throws -> SlimCityFile {
        if !force, let cached = cities[city] { return cached }
        let manifest = try await ensureManifest()
        guard let entry = manifest.cities[city.rawValue] else {
            throw CatalogClientError.missingCity(city.rawValue)
        }
        if !force, let disk = await readCityFromDisk(city, manifest: manifest) {
            cities[city] = disk
            return disk
        }
        do {
            let data = try await loadBytes(
                url: entry.url,
                key: "city-\(city.rawValue)",
                sha256: entry.sha256,
                refresh: force
            )
            let file = try SlimCatalogDecoder.decodeCityFile(data)
            cities[city] = file
            return file
        } catch {
            if let disk = await readCityFromDisk(city, manifest: manifest) {
                cities[city] = disk
                return disk
            }
            throw error
        }
    }

    public func loadRegion(_ city: CityID, force: Bool = false) async throws -> [SlimPlace] {
        var places: [SlimPlace] = []
        for area in city.region.areas {
            let file = try await loadCity(area, force: force)
            places.append(contentsOf: file.places)
        }
        return places
    }

    public func loadPlaceDetail(id: String) async throws -> PlaceDetail {
        if let cached = details[id] { return cached }
        let manifest = try await ensureManifest()
        guard let url = manifest.detailURL(for: id) else { throw CatalogClientError.badResponse }
        let data = try await loadBytes(url: url, key: "pd-\(id)", sha256: nil, refresh: true)
        let file = try JSONDecoder().decode(PlaceDetailFile.self, from: data)
        details[id] = file.place
        return file.place
    }

    public func loadGuideDetail(slug: String) async throws -> GuideDetail {
        if let cached = guides[slug] { return cached }
        let manifest = try await ensureManifest()
        guard let url = manifest.guideURL(for: slug) else { throw CatalogClientError.badResponse }
        let data = try await loadBytes(url: url, key: "gd-\(slug)", sha256: nil, refresh: true)
        let file = try JSONDecoder().decode(GuideDetailFile.self, from: data)
        guides[slug] = file.guide
        return file.guide
    }

    public func restoreHouseScoresFromDisk() async {
        guard let cached = await cache.read(key: "house-scores", sha256: nil),
              let rows = try? JSONDecoder().decode([HouseScoreRow].self, from: cached)
        else { return }
        var next = HouseScoreFallback.scores
        for row in rows { next[row.place_id] = row.score }
        scores = next
    }

    public func loadHouseScores() async {
        await restoreHouseScoresFromDisk()
        var request = URLRequest(url: Self.houseScoresURL)
        request.setValue(Self.supabaseAnonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(Self.supabaseAnonKey)", forHTTPHeaderField: "Authorization")
        do {
            let (data, response) = try await session.data(for: request)
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { return }
            let rows = try JSONDecoder().decode([HouseScoreRow].self, from: data)
            var next = HouseScoreFallback.scores
            for row in rows {
                next[row.place_id] = row.score
            }
            scores = next
            try? await cache.write(data, key: "house-scores", sha256: nil)
        } catch {
            await restoreHouseScoresFromDisk()
        }
    }

    public func decodeManifest(_ data: Data) throws -> CatalogManifest {
        let decoded = try JSONDecoder().decode(CatalogManifest.self, from: data)
        guard decoded.schemaVersion == 1 else {
            throw CatalogClientError.unsupportedSchema(decoded.schemaVersion)
        }
        return decoded
    }

    private func ensureManifest() async throws -> CatalogManifest {
        if let manifest { return manifest }
        return try await loadManifest()
    }

    private func readCityFromDisk(_ city: CityID, manifest: CatalogManifest) async -> SlimCityFile? {
        let key = "city-\(city.rawValue)"
        let sha = manifest.cities[city.rawValue]?.sha256
        let data: Data?
        if let sha, let exact = await cache.read(key: key, sha256: sha), CatalogCache.sha256Hex(exact) == sha {
            data = exact
        } else if let lastGood = await cache.read(key: "\(key)-last-good", sha256: nil) {
            data = lastGood
        } else {
            data = await cache.readLatest(key: key)
        }
        guard let data else { return nil }
        return try? SlimCatalogDecoder.decodeCityFile(data)
    }

    private func loadBytes(url: URL, key: String, sha256: String?, refresh: Bool = false) async throws -> Data {
        if !refresh, let sha256, let cached = await cache.read(key: key, sha256: sha256),
           CatalogCache.sha256Hex(cached) == sha256 {
            return cached
        }
        do {
            let data = try await fetch(url)
            if let sha256, CatalogCache.sha256Hex(data) != sha256 {
                throw CatalogClientError.checksumMismatch
            }
            try await cache.write(data, key: key, sha256: sha256)
            if sha256 != nil {
                try? await cache.write(data, key: "\(key)-last-good", sha256: nil)
            }
            return data
        } catch {
            if let sha256, let cached = await cache.read(key: key, sha256: sha256) {
                return cached
            }
            if let cached = await cache.read(key: "\(key)-last-good", sha256: nil) {
                return cached
            }
            if let cached = await cache.readLatest(key: key) {
                return cached
            }
            throw error
        }
    }

    private func fetch(_ url: URL) async throws -> Data {
        var request = URLRequest(url: url)
        request.setValue("GustosGuideNative/2.0", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw CatalogClientError.badResponse
        }
        return data
    }
}

private struct HouseScoreRow: Codable {
    var place_id: String
    var score: Double
}
