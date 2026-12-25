import Foundation

public enum CatalogDecodeError: Error, Equatable, Sendable {
    case invalidJSON
    case unsupportedSchema(Int)
    case malformedPlaceRow
    case malformedGuideRow
    case separatorInField
}

public enum SlimCatalogDecoder {
    public static let unitSeparator = "\u{001F}"

    public static func decodeCityFile(_ data: Data, now: Date = Date()) throws -> SlimCityFile {
        guard let root = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw CatalogDecodeError.invalidJSON
        }
        let updatedAt = root["u"] as? String ?? ""
        let hiddenCount = intValue(root["h"]) ?? 0
        let placeRows = root["p"] as? [Any] ?? []
        let guideRows = root["g"] as? [Any] ?? []
        let places = try placeRows.map { try decodePlaceRow($0, now: now) }
        let guides = try guideRows.map { try decodeGuideRow($0) }
        return SlimCityFile(updatedAt: updatedAt, hiddenCount: hiddenCount, places: places, guides: guides)
    }

    public static func decodePlaceRow(_ raw: Any, now: Date = Date()) throws -> SlimPlace {
        guard let row = raw as? [Any], row.count >= 20 else {
            throw CatalogDecodeError.malformedPlaceRow
        }
        let id = stringValue(row[0])
        let name = stringValue(row[1])
        let neighborhood = stringValue(row[2])
        let cityRaw = stringValue(row[3])
        let cuisine = splitList(stringValue(row[4]))
        let placeType = stringValue(row[5])
        let priceNumber = intValue(row[6]) ?? 0
        let oneLiner = stringValue(row[7])
        let perfectFor = splitList(stringValue(row[8]))
        let periods = decodePeriods(row[9])
        let lat = doubleValue(row[10]) ?? 0
        let lng = doubleValue(row[11]) ?? 0
        let closedCell = row[12]
        let guideSlugs = splitList(stringValue(row[13]))
        let photo = decodePhoto(stringValue(row[14]), name: name)
        let address = stringValue(row[15])
        let website = emptyToNil(stringValue(row[16]))
        let phone = emptyToNil(stringValue(row[17]))
        let yelp = emptyToNil(stringValue(row[18]))
        let rating = decodeRating(row[19])
        let addedOn = row.count > 20 ? emptyToNil(stringValue(row[20])) : nil

        var closesOn: String?
        var closed = false
        if let flag = intValue(closedCell), flag == 1 {
            closed = true
        } else if let date = closedCell as? String, !date.isEmpty {
            closesOn = date
            closed = CloseDate.isClosed(closesOn: date, now: now)
        }

        return SlimPlace(
            id: id,
            city: CityID.parse(cityRaw.isEmpty ? nil : cityRaw),
            name: name,
            neighborhood: neighborhood,
            address: address,
            lat: lat,
            lng: lng,
            cuisine: cuisine,
            placeType: placeType,
            price: (1...4).contains(priceNumber) ? priceNumber : nil,
            oneLiner: oneLiner,
            perfectFor: perfectFor,
            periods: periods,
            closed: closed,
            closesOn: closesOn,
            addedOn: addedOn,
            publicRating: rating,
            photo: photo,
            website: website,
            phone: phone,
            yelpSlug: yelp,
            guideSlugs: guideSlugs
        )
    }

    public static func decodeGuideRow(_ raw: Any) throws -> GuideSummary {
        guard let row = raw as? [Any], row.count >= 8 else {
            throw CatalogDecodeError.malformedGuideRow
        }
        let cityRaw = stringValue(row[7])
        return GuideSummary(
            slug: stringValue(row[0]),
            title: stringValue(row[1]),
            dek: stringValue(row[2]),
            group: stringValue(row[3]),
            updatedAt: stringValue(row[4]),
            ranked: (intValue(row[5]) ?? 0) == 1,
            count: intValue(row[6]) ?? 0,
            city: CityID.parse(cityRaw.isEmpty ? nil : cityRaw)
        )
    }

    public static func splitList(_ value: String) -> [String] {
        value.isEmpty ? [] : value.components(separatedBy: unitSeparator)
    }

    public static func decodePeriods(_ raw: Any) -> [HoursPeriod] {
        guard let rows = raw as? [Any] else { return [] }
        return rows.compactMap { item in
            guard let triple = item as? [Any], triple.count >= 3 else { return nil }
            let mask = intValue(triple[0]) ?? 0
            let start = intValue(triple[1]) ?? 0
            let end = intValue(triple[2]) ?? 0
            var days: [Int] = []
            for day in 0..<7 where mask & (1 << day) != 0 {
                days.append(day)
            }
            return HoursPeriod(days: days, start: start, end: end)
        }
    }

    public static func decodePhoto(_ code: String, name: String) -> CatalogPhoto {
        if code.isEmpty || code.first == "i" {
            return CatalogPhoto(
                source: .illustration,
                alt: "Illustration of \(name)",
                credit: "Illustration",
                isIllustration: true
            )
        }
        let flag = code.first!
        let url: String? = {
            guard code.count >= 2 else { return nil }
            let rest = String(code.dropFirst(2))
            return rest.isEmpty ? nil : rest
        }()
        let source: PhotoSource = switch flag {
        case "g": .gusto
        case "f": .flickr
        case "q": .foursquare
        default: .wikimedia
        }
        let alt: String
        if url != nil {
            alt = flag == "g" ? "Photo of \(name) by Gusto" : "Photo of \(name)"
        } else {
            alt = "Illustration of \(name)"
        }
        return CatalogPhoto(
            source: source,
            url: url,
            alt: alt,
            credit: flag == "g" ? "Photo by Gusto" : "",
            isIllustration: flag == "i"
        )
    }

    private static func decodeRating(_ raw: Any) -> PublicRating? {
        if let pair = raw as? [Any], pair.count >= 2, let value = doubleValue(pair[0]) {
            return PublicRating(value: value, count: intValue(pair[1]) ?? 0, source: "Yelp")
        }
        return nil
    }

    private static func stringValue(_ raw: Any?) -> String {
        if let value = raw as? String { return value }
        if let value = raw as? NSNumber { return value.stringValue }
        return ""
    }

    private static func intValue(_ raw: Any?) -> Int? {
        if let value = raw as? Int { return value }
        if let value = raw as? Double { return Int(value) }
        if let value = raw as? NSNumber { return value.intValue }
        if let value = raw as? String { return Int(value) }
        return nil
    }

    private static func doubleValue(_ raw: Any?) -> Double? {
        if let value = raw as? Double { return value }
        if let value = raw as? Int { return Double(value) }
        if let value = raw as? NSNumber { return value.doubleValue }
        if let value = raw as? String { return Double(value) }
        return nil
    }

    private static func emptyToNil(_ value: String) -> String? {
        value.isEmpty ? nil : value
    }
}

public enum CloseDate {
    public static let zone = TimeZone(identifier: "America/Los_Angeles")!

    public static func todayISO(now: Date = Date()) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.year, .month, .day], from: now)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    public static func isClosed(closesOn: String?, now: Date = Date()) -> Bool {
        guard let closesOn, closesOn.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil else {
            return false
        }
        return todayISO(now: now) >= closesOn
    }
}
