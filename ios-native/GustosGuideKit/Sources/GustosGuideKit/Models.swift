import Foundation

public enum PhotoSource: String, Codable, Sendable, Hashable {
    case gusto, wikimedia, flickr, illustration, foursquare
}

public struct CatalogPhoto: Codable, Sendable, Hashable {
    public var source: PhotoSource
    public var url: String?
    public var alt: String
    public var credit: String
    public var creditUrl: String?
    public var license: String?
    public var isIllustration: Bool

    public init(
        source: PhotoSource,
        url: String? = nil,
        alt: String,
        credit: String,
        creditUrl: String? = nil,
        license: String? = nil,
        isIllustration: Bool = false
    ) {
        self.source = source
        self.url = url
        self.alt = alt
        self.credit = credit
        self.creditUrl = creditUrl
        self.license = license
        self.isIllustration = isIllustration
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        source = try container.decodeIfPresent(PhotoSource.self, forKey: .source) ?? .illustration
        url = try container.decodeIfPresent(String.self, forKey: .url)
        alt = try container.decodeIfPresent(String.self, forKey: .alt) ?? ""
        credit = try container.decodeIfPresent(String.self, forKey: .credit) ?? ""
        creditUrl = try container.decodeIfPresent(String.self, forKey: .creditUrl)
        license = try container.decodeIfPresent(String.self, forKey: .license)
        isIllustration = try container.decodeIfPresent(Bool.self, forKey: .isIllustration) ?? (source == .illustration)
    }
}

public struct HoursPeriod: Codable, Sendable, Hashable {
    public var days: [Int]
    public var start: Int
    public var end: Int

    public init(days: [Int], start: Int, end: Int) {
        self.days = days
        self.start = start
        self.end = end
    }
}

public struct PublicRating: Codable, Sendable, Hashable {
    public var value: Double
    public var count: Int
    public var source: String

    public init(value: Double, count: Int, source: String = "Yelp") {
        self.value = value
        self.count = count
        self.source = source
    }
}

public struct SlimPlace: Codable, Sendable, Hashable, Identifiable {
    public var id: String
    public var city: CityID
    public var name: String
    public var neighborhood: String
    public var address: String
    public var lat: Double
    public var lng: Double
    public var cuisine: [String]
    public var placeType: String
    public var price: Int?
    public var oneLiner: String
    public var perfectFor: [String]
    public var periods: [HoursPeriod]
    public var closed: Bool
    public var closesOn: String?
    public var addedOn: String?
    public var publicRating: PublicRating?
    public var photo: CatalogPhoto
    public var website: String?
    public var phone: String?
    public var yelpSlug: String?
    public var guideSlugs: [String]

    public init(
        id: String,
        city: CityID = .seattle,
        name: String,
        neighborhood: String,
        address: String = "",
        lat: Double,
        lng: Double,
        cuisine: [String] = [],
        placeType: String = "",
        price: Int? = nil,
        oneLiner: String = "",
        perfectFor: [String] = [],
        periods: [HoursPeriod] = [],
        closed: Bool = false,
        closesOn: String? = nil,
        addedOn: String? = nil,
        publicRating: PublicRating? = nil,
        photo: CatalogPhoto = CatalogPhoto(source: .illustration, alt: "", credit: "Illustration", isIllustration: true),
        website: String? = nil,
        phone: String? = nil,
        yelpSlug: String? = nil,
        guideSlugs: [String] = []
    ) {
        self.id = id
        self.city = city
        self.name = name
        self.neighborhood = neighborhood
        self.address = address
        self.lat = lat
        self.lng = lng
        self.cuisine = cuisine
        self.placeType = placeType
        self.price = price
        self.oneLiner = oneLiner
        self.perfectFor = perfectFor
        self.periods = periods
        self.closed = closed
        self.closesOn = closesOn
        self.addedOn = addedOn
        self.publicRating = publicRating
        self.photo = photo
        self.website = website
        self.phone = phone
        self.yelpSlug = yelpSlug
        self.guideSlugs = guideSlugs
    }

    public var isListed: Bool { !closed }

    public var coordinate: Spot { Spot(lat: lat, lng: lng) }

    public var appleMapsURL: URL {
        var components = URLComponents(string: "https://maps.apple.com/")!
        components.queryItems = [
            URLQueryItem(name: "daddr", value: "\(lat),\(lng)"),
            URLQueryItem(name: "q", value: name),
        ]
        return components.url!
    }
}

public struct GuideSummary: Codable, Sendable, Hashable, Identifiable {
    public var slug: String
    public var title: String
    public var dek: String
    public var group: String
    public var updatedAt: String
    public var ranked: Bool
    public var count: Int
    public var city: CityID

    public var id: String { slug }
}

public struct SlimCityFile: Sendable {
    public var updatedAt: String
    public var hiddenCount: Int
    public var places: [SlimPlace]
    public var guides: [GuideSummary]
}

public struct CatalogIndex: Codable, Sendable {
    public var updatedAt: String
    public var hiddenCount: Int
    public var cities: [CatalogIndexCity]

    enum CodingKeys: String, CodingKey {
        case updatedAt = "u"
        case hiddenCount = "h"
        case cities
    }
}

public struct CatalogIndexCity: Codable, Sendable, Hashable {
    public var id: String
    public var places: Int
    public var guides: Int
}

public struct CatalogManifest: Codable, Sendable {
    public var schemaVersion: Int
    public var updatedAt: String
    public var indexURL: URL
    public var indexSha256: String
    public var detailURLTemplate: String
    public var guideURLTemplate: String
    public var cities: [String: CatalogManifestCity]

    public func cityURL(for city: CityID) -> URL? {
        cities[city.rawValue]?.url
    }

    public func detailURL(for id: String) -> URL? {
        URL(string: detailURLTemplate.replacingOccurrences(of: "{id}", with: id))
    }

    public func guideURL(for slug: String) -> URL? {
        URL(string: guideURLTemplate.replacingOccurrences(of: "{id}", with: slug))
    }
}

public struct CatalogManifestCity: Codable, Sendable, Hashable {
    public var url: URL
    public var places: Int
    public var guides: Int
    public var sha256: String
}

public struct PlaceDetailFile: Codable, Sendable {
    public var place: PlaceDetail
}

public struct PlaceDetail: Codable, Sendable, Hashable, Identifiable {
    public var id: String
    public var muid: String?
    public var name: String
    public var neighborhood: String
    public var address: String
    public var lat: Double
    public var lng: Double
    public var cuisine: [String]
    public var placeType: String
    public var price: Int?
    public var periods: [HoursPeriod]
    public var hoursLabel: String?
    public var phone: String?
    public var website: String?
    public var appleMapsUrl: String?
    public var applePlaceUrl: String?
    public var yelpSlug: String?
    public var addedOn: String?
    public var orderThis: [OrderThis]
    public var perfectFor: [String]
    public var oneLiner: String
    public var blurb: String
    public var photos: [CatalogPhoto]
    public var guideSlugs: [String]
    public var city: String?

    public var cityID: CityID { CityID.parse(city) }
}

public struct OrderThis: Codable, Sendable, Hashable {
    public var dish: String
    public var note: String
}

public struct GuideDetailFile: Codable, Sendable {
    public var guide: GuideDetail
}

public struct GuideDetail: Codable, Sendable, Hashable, Identifiable {
    public var slug: String
    public var title: String
    public var dek: String
    public var group: String
    public var intro: String
    public var updatedAt: String
    public var ranked: Bool
    public var pinned: Bool?
    public var city: String?
    public var entries: [GuideEntry]

    public var id: String { slug }
    public var cityID: CityID { CityID.parse(city) }
}

public struct GuideEntry: Codable, Sendable, Hashable, Identifiable {
    public var placeId: String
    public var pullQuote: String
    public var blurb: String
    public var vibe: String?

    public var id: String { placeId }
}

public struct Spot: Codable, Sendable, Hashable {
    public var lat: Double
    public var lng: Double

    public init(lat: Double, lng: Double) {
        self.lat = lat
        self.lng = lng
    }
}

public struct AreaBox: Codable, Sendable, Hashable {
    public var south: Double
    public var north: Double
    public var west: Double
    public var east: Double

    public init(south: Double, north: Double, west: Double, east: Double) {
        self.south = south
        self.north = north
        self.west = west
        self.east = east
    }
}
