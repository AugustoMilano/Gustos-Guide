import Foundation

public struct ZonedClock: Sendable, Equatable {
    public var day: Int
    public var mins: Int
}

public enum HoursStatus: Sendable, Equatable {
    case unknown
    case open(until: String, closesSoon: Bool)
    case closed(opens: String)
}

public enum HoursEngine {
    public static let cityZones: [String: String] = [
        "seattle": "America/Los_Angeles",
        "eastside": "America/Los_Angeles",
        "bainbridge": "America/Los_Angeles",
        "la": "America/Los_Angeles",
        "santamonica": "America/Los_Angeles",
        "beverlyhills": "America/Los_Angeles",
        "malibu": "America/Los_Angeles",
        "sf": "America/Los_Angeles",
        "eastbay": "America/Los_Angeles",
        "peninsula": "America/Los_Angeles",
        "northbay": "America/Los_Angeles",
        "sandiego": "America/Los_Angeles",
        "portland": "America/Los_Angeles",
        "pullman": "America/Los_Angeles",
        "moscow": "America/Los_Angeles",
        "vancouver": "America/Vancouver",
        "nyc": "America/New_York",
        "denver": "America/Denver",
        "chicago": "America/Chicago",
        "nashville": "America/Chicago",
        "boston": "America/New_York",
        "cambridge": "America/New_York",
    ]

    private static let dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private static let weekdayMap = ["Sun": 0, "Mon": 1, "Tue": 2, "Wed": 3, "Thu": 4, "Fri": 5, "Sat": 6]
    private static let closesSoonMinutes = 45

    public static func placeZone(_ city: String?) -> String {
        if let city, let zone = cityZones[city] { return zone }
        return "America/Los_Angeles"
    }

    public static func zonedClock(zone: String, now: Date = Date()) -> ZonedClock {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: zone) ?? TimeZone(identifier: "America/Los_Angeles")!
        let weekday = calendar.component(.weekday, from: now) // 1 = Sunday
        let hour = calendar.component(.hour, from: now)
        let minute = calendar.component(.minute, from: now)
        return ZonedClock(day: weekday - 1, mins: hour * 60 + minute)
    }

    public static func hasHours(_ periods: [HoursPeriod]?) -> Bool {
        !(periods ?? []).isEmpty
    }

    public static func isOpenAt(_ periods: [HoursPeriod]?, day: Int, mins: Int) -> Bool {
        guard let periods, !periods.isEmpty else { return false }
        return periods.contains { covers($0, day: day, mins: mins) }
    }

    public static func isPlaceOpen(_ place: SlimPlace, now: Date = Date(), area: CityID? = nil) -> Bool {
        guard !place.periods.isEmpty else { return false }
        let zone = placeZone(place.city.rawValue.isEmpty ? area?.rawValue : place.city.rawValue)
        let clock = zonedClock(zone: zone, now: now)
        return isOpenAt(place.periods, day: clock.day, mins: clock.mins)
    }

    public static func isPlaceOpen(periods: [HoursPeriod], city: CityID, now: Date = Date(), area: CityID? = nil) -> Bool {
        guard !periods.isEmpty else { return false }
        let zone = placeZone(city.rawValue.isEmpty ? area?.rawValue : city.rawValue)
        let clock = zonedClock(zone: zone, now: now)
        return isOpenAt(periods, day: clock.day, mins: clock.mins)
    }

    public static func hoursPhrase(_ place: SlimPlace, now: Date = Date(), area: CityID? = nil) -> String? {
        hoursPhrase(periods: place.periods, city: place.city, now: now, area: area)
    }

    public static func hoursPhrase(periods: [HoursPeriod], city: CityID, now: Date = Date(), area: CityID? = nil) -> String? {
        guard !periods.isEmpty else { return nil }
        let zone = placeZone(city.rawValue)
        let clock = zonedClock(zone: zone, now: now)
        return hoursPhraseAt(periods, day: clock.day, mins: clock.mins)
    }

    public static func status(for place: SlimPlace, now: Date = Date(), area: CityID? = nil) -> HoursStatus {
        guard !place.periods.isEmpty else { return .unknown }
        let zone = placeZone(place.city.rawValue)
        let clock = zonedClock(zone: zone, now: now)
        if let open = place.periods.first(where: { covers($0, day: clock.day, mins: clock.mins) }) {
            let remaining = minutesUntilClose(open, day: clock.day, mins: clock.mins)
            return .open(until: labelTime(open.end), closesSoon: remaining <= closesSoonMinutes)
        }
        if let phrase = hoursPhraseAt(place.periods, day: clock.day, mins: clock.mins) {
            let opens = phrase.replacingOccurrences(of: "Closed · opens ", with: "")
            return .closed(opens: opens)
        }
        return .unknown
    }

    public static func displayLine(for place: SlimPlace, now: Date = Date(), area: CityID? = nil) -> String? {
        switch status(for: place, now: now, area: area) {
        case .unknown:
            return nil
        case .open(let until, let closesSoon):
            return closesSoon ? "Closes soon · until \(until)" : "Open now · until \(until)"
        case .closed(let opens):
            return "Closed · opens \(opens)"
        }
    }

    public static func formatPeriods(_ periods: [HoursPeriod]) -> [String] {
        periods.map { period in
            let days = period.days.map { dayNames[$0] }.joined(separator: ", ")
            return "\(days) \(clock(period.start))–\(clock(period.end))"
        }
    }

    public static func hoursPhraseAt(_ periods: [HoursPeriod], day: Int, mins: Int) -> String? {
        guard !periods.isEmpty else { return nil }
        if let open = periods.first(where: { covers($0, day: day, mins: mins) }) {
            return "Open now · until \(labelTime(open.end))"
        }
        for offset in 0..<7 {
            let date = (day + offset) % 7
            let starts = periods
                .filter { $0.days.contains(date) && $0.end != $0.start }
                .map(\.start)
                .filter { offset > 0 || $0 > mins }
                .sorted()
            guard let first = starts.first else { continue }
            let when = labelTime(first)
            return offset == 0 ? "Closed · opens \(when)" : "Closed · opens \(dayNames[date]) \(when)"
        }
        return nil
    }

    static func covers(_ period: HoursPeriod, day: Int, mins: Int) -> Bool {
        if period.end > period.start {
            return period.days.contains(day) && mins >= period.start && mins < period.end
        }
        if period.end == period.start { return false }
        if period.days.contains(day) && mins >= period.start { return true }
        let previous = (day + 6) % 7
        return period.days.contains(previous) && mins < period.end
    }

    private static func minutesUntilClose(_ period: HoursPeriod, day: Int, mins: Int) -> Int {
        if period.end > period.start {
            return period.end - mins
        }
        if period.days.contains(day) && mins >= period.start {
            return (24 * 60 - mins) + period.end
        }
        return period.end - mins
    }

    private static func clock(_ mins: Int) -> String {
        let h = (mins / 60) % 24
        let m = mins % 60
        let suffix = h >= 12 ? "pm" : "am"
        let hour = h % 12 == 0 ? 12 : h % 12
        return m == 0 ? "\(hour)\(suffix)" : "\(hour):\(String(format: "%02d", m))\(suffix)"
    }

    private static func labelTime(_ mins: Int) -> String {
        let normalized = ((mins % (24 * 60)) + 24 * 60) % (24 * 60)
        if normalized == 0 { return "midnight" }
        if normalized == 12 * 60 { return "noon" }
        return clock(normalized)
    }
}
