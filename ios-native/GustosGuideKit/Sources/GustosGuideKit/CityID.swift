import Foundation

public enum CityID: String, CaseIterable, Codable, Sendable, Hashable {
    case seattle
    case eastside
    case la
    case sf
    case eastbay
    case peninsula
    case northbay
    case sandiego
    case vancouver
    case portland
    case nyc
    case denver
    case chicago
    case nashville
    case boston
    case pullman
    case moscow

    public static let catalogOrder: [CityID] = [
        .seattle, .eastside, .la, .sf, .eastbay, .peninsula, .northbay, .sandiego,
        .vancouver, .portland, .nyc, .denver, .chicago, .nashville, .boston, .pullman, .moscow,
    ]

    public var name: String {
        switch self {
        case .seattle: "Seattle"
        case .eastside: "Eastside"
        case .la: "Los Angeles"
        case .sf: "San Francisco"
        case .eastbay: "East Bay"
        case .peninsula: "Peninsula"
        case .northbay: "North Bay"
        case .sandiego: "San Diego"
        case .vancouver: "Vancouver"
        case .portland: "Portland"
        case .nyc: "New York"
        case .denver: "Denver"
        case .chicago: "Chicago"
        case .nashville: "Nashville"
        case .boston: "Boston"
        case .pullman: "Pullman, WA"
        case .moscow: "Moscow, ID"
        }
    }

    public var areaTitle: String {
        switch self {
        case .eastside: "Seattle’s Eastside"
        case .eastbay: "The East Bay"
        case .peninsula: "The Peninsula"
        case .northbay: "The North Bay"
        default: name
        }
    }

    public var areaPhrase: String {
        switch self {
        case .eastside: "Seattle’s Eastside"
        case .eastbay: "the East Bay"
        case .peninsula: "the Peninsula"
        case .northbay: "the North Bay"
        default: name
        }
    }

    public var areaDetail: String {
        switch self {
        case .pullman: "Downtown Pullman, College Hill, WSU Campus"
        case .moscow: "Downtown Moscow, Main Street, U of I"
        default: region.detail
        }
    }

    public var region: RegionID {
        switch self {
        case .la: .la
        case .sandiego: .sandiego
        case .vancouver: .vancouver
        case .portland: .portland
        case .nyc: .nyc
        case .denver: .denver
        case .chicago: .chicago
        case .nashville: .nashville
        case .boston: .boston
        case .pullman, .moscow: .pullman
        case .sf, .eastbay, .peninsula, .northbay: .sf
        case .seattle, .eastside: .seattle
        }
    }

    public var usesMetricDistance: Bool { self == .vancouver }

    public static func parse(_ value: String?) -> CityID {
        guard let value, let city = CityID(rawValue: value) else { return .seattle }
        return city
    }
}

public enum RegionID: String, CaseIterable, Sendable, Hashable {
    case seattle, la, sf, sandiego, vancouver, portland, nyc, denver, chicago, nashville, boston, pullman

    public var name: String {
        switch self {
        case .seattle: "Seattle"
        case .la: "Los Angeles"
        case .sf: "San Francisco"
        case .sandiego: "San Diego"
        case .vancouver: "Vancouver"
        case .portland: "Portland"
        case .nyc: "New York"
        case .denver: "Denver"
        case .chicago: "Chicago"
        case .nashville: "Nashville"
        case .boston: "Boston"
        case .pullman: "Pullman, WA"
        }
    }

    public var detail: String {
        switch self {
        case .seattle: "Seattle, Bellevue, Kirkland, Redmond"
        case .la: "Santa Monica, West Hollywood, Beverly Hills, Venice"
        case .sf: "San Francisco, Palo Alto, Santa Clara, Sausalito"
        case .sandiego: "San Diego, La Jolla, Coronado, Oceanside"
        case .vancouver: "Downtown, Coal Harbour, Gastown, Granville Island"
        case .portland: "Downtown, Pearl District, Nob Hill, Old Town"
        case .nyc: "Manhattan and Brooklyn"
        case .denver: "Downtown Boulder, Cherry Creek, Highland, LoDo"
        case .chicago: "River North, West Loop, Fulton Market, the Loop"
        case .nashville: "Downtown, The Gulch, 12 South, East Nashville"
        case .boston: "Back Bay, North End, Seaport, Cambridge"
        case .pullman: "Pullman, WA and Moscow, ID"
        }
    }

    public var areas: [CityID] {
        switch self {
        case .seattle: [.seattle, .eastside]
        case .sf: [.sf, .eastbay, .peninsula, .northbay]
        case .pullman: [.pullman, .moscow]
        case .la: [.la]
        case .sandiego: [.sandiego]
        case .vancouver: [.vancouver]
        case .portland: [.portland]
        case .nyc: [.nyc]
        case .denver: [.denver]
        case .chicago: [.chicago]
        case .nashville: [.nashville]
        case .boston: [.boston]
        }
    }
}
