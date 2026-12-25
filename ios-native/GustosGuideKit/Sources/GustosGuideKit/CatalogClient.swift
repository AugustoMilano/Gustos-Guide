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
    private var manifest: CatalogManifest?
    private var cities: [CityID: SlimCityFile] = [:]
    private var details: [String: PlaceDetail] = [:]
    private var guides: [String: GuideDetail] = [:]
    private var scores: [String: Double] = HouseScoreFallback.scores

    public init(session: URLSession = .shared, cache: CatalogCache = CatalogCache()) {
        self.session = session
        self.cache = cache
    }

    public func currentManifest() -> CatalogManifest? { manifest }

    public func loadedCity(_ city: CityID) -> SlimCityFile? { cities[city] }

    public func houseScore(for id: String) -> Double? { scores[id] }

    public func allScores() -> [String: Double] { scores }

    @discardableResult
    public func loadManifest() async throws -> CatalogManifest {
        if let cached = await cache.readManifest(), let decoded = try? decodeManifest(cached) {
            manifest = decoded
        }
        do {
            let data = try await fetch(Self.manifestURL)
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

    public func loadCity(_ city: CityID) async throws -> SlimCityFile {
        if let cached = cities[city] { return cached }
        let manifest = try await ensureManifest()
        guard let entry = manifest.cities[city.rawValue] else {
            throw CatalogClientError.missingCity(city.rawValue)
        }
        let data = try await loadBytes(url: entry.url, key: "city-\(city.rawValue)", sha256: entry.sha256)
        let file = try SlimCatalogDecoder.decodeCityFile(data)
        cities[city] = file
        return file
    }

    public func loadRegion(_ city: CityID) async throws -> [SlimPlace] {
        var places: [SlimPlace] = []
        for area in city.region.areas {
            let file = try await loadCity(area)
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

    public func loadHouseScores() async {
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
            if let cached = await cache.read(key: "house-scores", sha256: nil),
               let rows = try? JSONDecoder().decode([HouseScoreRow].self, from: cached) {
                var next = HouseScoreFallback.scores
                for row in rows { next[row.place_id] = row.score }
                scores = next
            }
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
        request.setValue("GustosGuideNative/1.0", forHTTPHeaderField: "User-Agent")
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
