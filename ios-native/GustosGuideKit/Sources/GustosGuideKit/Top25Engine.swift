import Foundation

public enum ForkMetal: String, Sendable {
    case gold, silver, bronze, navy
}

public struct TopRow: Sendable, Hashable, Identifiable {
    public var place: SlimPlace
    public var score: Double
    public var rank: Int
    public var metal: ForkMetal

    public var id: String { place.id }
}

public enum Top25Engine {
    public static let limit = 25

    public static func metal(for rank: Int) -> ForkMetal {
        if rank == 1 { return .gold }
        if rank == 2 { return .silver }
        if rank == 3 { return .bronze }
        return .navy
    }

    public static func board(
        region: RegionID,
        places: [SlimPlace],
        scoreOf: (String) -> Double?
    ) -> [TopRow] {
        let ranked = places
            .filter { $0.isListed && RestaurantFilter.isRestaurant($0) && $0.city.region == region }
            .compactMap { place -> (SlimPlace, Double)? in
                guard let score = scoreOf(place.id) else { return nil }
                return (place, score)
            }
            .sorted { lhs, rhs in
                if lhs.1 == rhs.1 {
                    return lhs.0.name.localizedCaseInsensitiveCompare(rhs.0.name) == .orderedAscending
                }
                return lhs.1 > rhs.1
            }
        var seen = Set<String>()
        var unique: [(SlimPlace, Double)] = []
        for row in ranked {
            let key = BrandKey.make(row.0.name)
            if seen.contains(key) { continue }
            seen.insert(key)
            unique.append(row)
        }
        return unique.prefix(limit).enumerated().map { index, row in
            TopRow(place: row.0, score: row.1, rank: index + 1, metal: metal(for: index + 1))
        }
    }
}

public enum NewThisWeekEngine {
    public static let newDays = 7
    public static let recentCount = 12

    public struct Result: Sendable {
        public var mode: Mode
        public var places: [SlimPlace]
        public var since: String
        public enum Mode: String, Sendable { case week, recent }
    }

    public static func isDay(_ value: String?) -> Bool {
        guard let value, value.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil else {
            return false
        }
        return true
    }

    public static func daysBefore(_ day: String, days: Int) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        guard let date = formatter.date(from: day),
              let shifted = Calendar(identifier: .gregorian).date(byAdding: .day, value: -days, to: date)
        else { return day }
        return formatter.string(from: shifted)
    }

    public static func list(
        places: [SlimPlace],
        today: String,
        scoreOf: (String) -> Double? = { _ in nil }
    ) -> Result {
        let since = daysBefore(today, days: newDays - 1)
        let dated = places
            .filter { $0.closed != true && isDay($0.addedOn) && ($0.addedOn ?? "") <= today }
            .sorted { a, b in newest(a, b, scoreOf: scoreOf) }
        let week = dated.filter { ($0.addedOn ?? "") >= since }
        if !week.isEmpty || dated.isEmpty {
            return Result(mode: .week, places: week, since: since)
        }
        var picked: [SlimPlace] = []
        var index = 0
        while index < dated.count {
            let day = dated[index].addedOn
            var end = index
            while end < dated.count && dated[end].addedOn == day { end += 1 }
            let group = Array(dated[index..<end])
            if picked.count + group.count > recentCount {
                if picked.isEmpty { picked.append(contentsOf: group.prefix(recentCount)) }
                break
            }
            picked.append(contentsOf: group)
            index = end
        }
        return Result(mode: .recent, places: picked, since: since)
    }

    public static func heading(_ mode: Result.Mode) -> String {
        mode == .week ? "New this week" : "Recently added"
    }

    private static func newest(_ a: SlimPlace, _ b: SlimPlace, scoreOf: (String) -> Double?) -> Bool {
        if a.addedOn != b.addedOn { return (a.addedOn ?? "") > (b.addedOn ?? "") }
        let sa = scoreOf(a.id) ?? -1
        let sb = scoreOf(b.id) ?? -1
        if sa != sb { return sa > sb }
        let ra = a.publicRating?.value ?? 0
        let rb = b.publicRating?.value ?? 0
        if ra != rb { return ra > rb }
        return a.name.localizedCaseInsensitiveCompare(b.name) == .orderedAscending
    }
}
