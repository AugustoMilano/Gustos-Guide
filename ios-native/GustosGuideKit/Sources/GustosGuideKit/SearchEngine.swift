import Foundation

public enum ExploreSort: String, CaseIterable, Sendable {
    case guide, score, distance, priceAsc, priceDesc, newest

    public var label: String {
        switch self {
        case .guide: "Guide"
        case .score: "Score"
        case .distance: "Distance"
        case .priceAsc: "Price"
        case .priceDesc: "Price: high"
        case .newest: "Newest"
        }
    }
}

public struct PriceChoice: Sendable, Equatable {
    public var prices: Set<Int>
    public var unknown: Bool

    public init(prices: Set<Int> = [], unknown: Bool = false) {
        self.prices = prices
        self.unknown = unknown
    }

    public var isActive: Bool { !prices.isEmpty || unknown }
}

public struct ExploreFilters: Sendable, Equatable {
    public var query: String
    public var openNow: Bool
    public var cuisine: String?
    public var placeType: String?
    public var price: PriceChoice
    public var sort: ExploreSort

    public init(
        query: String = "",
        openNow: Bool = false,
        cuisine: String? = nil,
        placeType: String? = nil,
        price: PriceChoice = PriceChoice(),
        sort: ExploreSort = .guide
    ) {
        self.query = query
        self.openNow = openNow
        self.cuisine = cuisine
        self.placeType = placeType
        self.price = price
        self.sort = sort
    }
}

public struct RegionSearchHit: Identifiable, Sendable, Hashable {
    public var place: SlimPlace
    /// Set when the place lives on a sibling guide in the same region.
    public var areaLabel: String?

    public var id: String { place.id }

    public init(place: SlimPlace, areaLabel: String? = nil) {
        self.place = place
        self.areaLabel = areaLabel
    }
}

public enum SearchEngine {
    public static func matchesPrice(_ place: SlimPlace, choice: PriceChoice) -> Bool {
        if !choice.isActive { return true }
        guard let price = place.price else { return choice.unknown }
        return choice.prices.contains(price)
    }

    public static func filter(
        places: [SlimPlace],
        city: CityID,
        filters: ExploreFilters,
        now: Date = Date(),
        area: AreaBox? = nil,
        allowedCities: Set<CityID>? = nil,
        scoreOf: (String) -> Double? = { _ in nil },
        distanceOf: (SlimPlace) -> Double? = { _ in nil }
    ) -> [SlimPlace] {
        let cities = allowedCities ?? [city]
        var pool = places.filter { place in
            guard place.isListed, cities.contains(place.city) else { return false }
            if let cuisine = filters.cuisine, !cuisine.isEmpty, !place.cuisine.contains(cuisine) { return false }
            if let type = filters.placeType, !type.isEmpty, place.placeType.caseInsensitiveCompare(type) != .orderedSame {
                return false
            }
            if !matchesPrice(place, choice: filters.price) { return false }
            if filters.openNow && !HoursEngine.isPlaceOpen(place, now: now, area: place.city) { return false }
            if let area, !ExploreArea.insideArea(place.coordinate, box: area) { return false }
            return true
        }
        let query = filters.query.trimmingCharacters(in: .whitespacesAndNewlines)
        if !query.isEmpty {
            pool = search(query: query, places: pool, scoreOf: scoreOf)
        }
        return sort(pool, sort: filters.sort, scoreOf: scoreOf, distanceOf: distanceOf)
    }

    /// Current-guide matches first, then sibling-guide matches labeled with their area.
    public static func regionSearch(
        city: CityID,
        currentPlaces: [SlimPlace],
        regionPlaces: [SlimPlace],
        filters: ExploreFilters,
        now: Date = Date(),
        area: AreaBox? = nil,
        scoreOf: (String) -> Double? = { _ in nil },
        distanceOf: (SlimPlace) -> Double? = { _ in nil }
    ) -> [RegionSearchHit] {
        let current = filter(
            places: currentPlaces,
            city: city,
            filters: filters,
            now: now,
            area: area,
            scoreOf: scoreOf,
            distanceOf: distanceOf
        ).map { RegionSearchHit(place: $0) }

        let query = filters.query.trimmingCharacters(in: .whitespacesAndNewlines)
        let siblings = city.region.areas.filter { $0 != city }
        guard !query.isEmpty, !siblings.isEmpty else { return current }

        // Sibling hits should still appear when the map is framed on the current guide.
        let siblingPlaces = filter(
            places: regionPlaces,
            city: city,
            filters: filters,
            now: now,
            area: nil,
            allowedCities: Set(siblings),
            scoreOf: scoreOf,
            distanceOf: distanceOf
        )
        let seen = Set(current.map(\.id))
        let labeled = siblingPlaces.compactMap { place -> RegionSearchHit? in
            guard !seen.contains(place.id) else { return nil }
            return RegionSearchHit(place: place, areaLabel: place.city.name)
        }
        return current + labeled
    }

    public static func search(
        query: String,
        places: [SlimPlace],
        scoreOf: (String) -> Double? = { _ in nil }
    ) -> [SlimPlace] {
        let tokens = normalize(query).split(separator: " ").map(String.init).filter { !$0.isEmpty && !stopWords.contains($0) }
        guard !tokens.isEmpty else { return places }
        let scored: [(SlimPlace, Int, Double)] = places.compactMap { place in
            let hay = haystack(place)
            var matched = 0
            var strength = 0
            for token in tokens {
                if hay.name == token || hay.name.hasPrefix(token) {
                    matched += 1
                    strength += 90
                } else if hay.name.contains(token) {
                    matched += 1
                    strength += 70
                } else if hay.cuisine.contains(token) || hay.type.contains(token) {
                    matched += 1
                    strength += 50
                } else if hay.hood.contains(token) {
                    matched += 1
                    strength += 40
                } else if hay.line.contains(token) || hay.perfect.contains(token) {
                    matched += 1
                    strength += 20
                } else if hay.nameTokens.contains(where: { fuzzy(token, $0) }) {
                    matched += 1
                    strength += 30
                }
            }
            guard matched > 0 else { return nil }
            if tokens.count > 1 && matched < tokens.count && strength < 90 { return nil }
            return (place, strength + matched * 10, scoreOf(place.id) ?? -1)
        }
        return scored
            .sorted { lhs, rhs in
                if lhs.1 != rhs.1 { return lhs.1 > rhs.1 }
                if lhs.2 != rhs.2 { return lhs.2 > rhs.2 }
                return lhs.0.name.localizedCaseInsensitiveCompare(rhs.0.name) == .orderedAscending
            }
            .map(\.0)
    }

    public static func sort(
        _ places: [SlimPlace],
        sort: ExploreSort,
        scoreOf: (String) -> Double?,
        distanceOf: (SlimPlace) -> Double?
    ) -> [SlimPlace] {
        guard sort != .guide, places.count > 1 else { return places }
        return places.sorted { a, b in
            switch sort {
            case .guide:
                return false
            case .score:
                return compareScore(a, b, scoreOf)
            case .distance:
                return compareDistance(a, b, distanceOf)
            case .priceAsc:
                return comparePrice(a, b, dir: 1)
            case .priceDesc:
                return comparePrice(a, b, dir: -1)
            case .newest:
                return compareNewest(a, b)
            }
        }
    }

    private static let stopWords: Set<String> = [
        "a", "an", "the", "to", "for", "in", "on", "by", "at", "of", "and", "or", "with",
    ]

    private struct Haystack {
        var name: String
        var nameTokens: [String]
        var hood: String
        var cuisine: String
        var type: String
        var perfect: String
        var line: String
    }

    private static func haystack(_ place: SlimPlace) -> Haystack {
        let name = normalize(place.name)
        return Haystack(
            name: name,
            nameTokens: name.split(separator: " ").map(String.init),
            hood: normalize(place.neighborhood),
            cuisine: normalize(place.cuisine.joined(separator: " ")),
            type: normalize(place.placeType),
            perfect: normalize(place.perfectFor.joined(separator: " ")),
            line: normalize(place.oneLiner)
        )
    }

    public static func normalize(_ value: String) -> String {
        value
            .lowercased()
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "en_US_POSIX"))
            .replacingOccurrences(of: "&", with: " and ")
            .replacingOccurrences(of: "[^a-z0-9]+", with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private static func fuzzy(_ query: String, _ word: String) -> Bool {
        if query == word { return true }
        if query.count < 4 || word.count < 4 { return false }
        let limit = query.count >= 8 ? 2 : 1
        return editDistance(query, word) <= limit
    }

    private static func editDistance(_ left: String, _ right: String) -> Int {
        let a = Array(left)
        let b = Array(right)
        if abs(a.count - b.count) > 2 { return 3 }
        var rows = Array(repeating: Array(repeating: 0, count: b.count + 1), count: a.count + 1)
        for i in 0...a.count { rows[i][0] = i }
        for j in 0...b.count { rows[0][j] = j }
        for i in 1...a.count {
            for j in 1...b.count {
                let cost = a[i - 1] == b[j - 1] ? 0 : 1
                rows[i][j] = min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
            }
        }
        return rows[a.count][b.count]
    }

    private static func compareScore(_ a: SlimPlace, _ b: SlimPlace, _ scoreOf: (String) -> Double?) -> Bool {
        let sa = scoreOf(a.id)
        let sb = scoreOf(b.id)
        switch (sa, sb) {
        case let (l?, r?) where l != r: return l > r
        case (_?, nil): return true
        case (nil, _?): return false
        default: return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
        }
    }

    private static func compareDistance(_ a: SlimPlace, _ b: SlimPlace, _ distanceOf: (SlimPlace) -> Double?) -> Bool {
        let da = distanceOf(a)
        let db = distanceOf(b)
        switch (da, db) {
        case let (l?, r?) where l != r: return l < r
        case (_?, nil): return true
        case (nil, _?): return false
        default: return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
        }
    }

    private static func comparePrice(_ a: SlimPlace, _ b: SlimPlace, dir: Int) -> Bool {
        let priced: (Int?) -> Bool = { value in
            guard let value else { return false }
            return (1...4).contains(value)
        }
        switch (priced(a.price), priced(b.price)) {
        case (true, true) where a.price != b.price:
            return dir == 1 ? (a.price! < b.price!) : (a.price! > b.price!)
        case (true, false): return true
        case (false, true): return false
        default: return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
        }
    }

    private static func compareNewest(_ a: SlimPlace, _ b: SlimPlace) -> Bool {
        let da = a.addedOn ?? ""
        let db = b.addedOn ?? ""
        if !da.isEmpty && !db.isEmpty && da != db { return da > db }
        if da.isEmpty != db.isEmpty { return !da.isEmpty }
        return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
    }
}
