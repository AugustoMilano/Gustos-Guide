import Foundation

public enum CityID: String, CaseIterable, Codable, Sendable, Hashable {
    case seattle
    case eastside
    case bainbridge
    case la
    case santamonica
    case beverlyhills
    case malibu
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
    case cambridge
    case pullman
    case moscow

    public static let catalogOrder: [CityID] = [
        .seattle, .eastside, .bainbridge, .la, .santamonica, .beverlyhills, .malibu, .sf, .eastbay, .peninsula, .northbay, .sandiego,
        .vancouver, .portland, .nyc, .denver, .chicago, .nashville, .boston, .cambridge, .pullman, .moscow,
    ]

    public var name: String {
        switch self {
        case .seattle: "Seattle"
        case .eastside: "Eastside"
        case .bainbridge: "Bainbridge Island"
        case .la: "Los Angeles"
        case .santamonica: "Santa Monica & Venice"
        case .beverlyhills: "Beverly Hills"
        case .malibu: "Malibu"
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
        case .cambridge: "Cambridge"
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

    public var detail: String {
        switch self {
        case .seattle: "Pike Place, Capitol Hill, Ballard"
        case .eastside: "Bellevue, Kirkland, Redmond"
        case .bainbridge: "Winslow"
        case .la: "West Hollywood, Downtown, Hollywood"
        case .santamonica: "Santa Monica, Venice"
        case .beverlyhills: "Beverly Hills"
        case .malibu: "Malibu"
        case .sf: "Mission, North Beach, Embarcadero"
        case .eastbay: "Berkeley, Fremont, Pleasanton"
        case .peninsula: "Palo Alto, Santa Clara, San Jose"
        case .northbay: "Sausalito, Tiburon, Larkspur"
        case .sandiego: "San Diego, La Jolla, Coronado, Oceanside"
        case .vancouver: "Downtown, Coal Harbour, Gastown, Granville Island"
        case .portland: "Downtown, Pearl District, Nob Hill, Old Town"
        case .nyc: "Manhattan and Brooklyn"
        case .denver: "Downtown Boulder, Cherry Creek, Highland, LoDo"
        case .chicago: "River North, West Loop, Fulton Market, the Loop"
        case .nashville: "Downtown, The Gulch, 12 South, East Nashville"
        case .boston: "Back Bay, North End, Seaport"
        case .cambridge: "Cambridge, Somerville"
        case .pullman: "Downtown Pullman, College Hill, WSU Campus"
        case .moscow: "Downtown Moscow, Main Street, U of I"
        }
    }

    public var region: RegionID {
        switch self {
        case .la, .santamonica, .beverlyhills, .malibu: .la
        case .sandiego: .sandiego
        case .vancouver: .vancouver
        case .portland: .portland
        case .nyc: .nyc
        case .denver: .denver
        case .chicago: .chicago
        case .nashville: .nashville
        case .boston, .cambridge: .boston
        case .pullman, .moscow: .pullman
        case .sf, .eastbay, .peninsula, .northbay: .sf
        case .seattle, .eastside, .bainbridge: .seattle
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
        case .seattle: "Seattle, Bellevue, Kirkland, Redmond, Bainbridge Island"
        case .la: "Los Angeles, Santa Monica, Beverly Hills, Malibu"
        case .sf: "San Francisco, Palo Alto, Santa Clara, Sausalito"
        case .sandiego: "San Diego, La Jolla, Coronado, Oceanside"
        case .vancouver: "Downtown, Coal Harbour, Gastown, Granville Island"
        case .portland: "Downtown, Pearl District, Nob Hill, Old Town"
        case .nyc: "Manhattan and Brooklyn"
        case .denver: "Downtown Boulder, Cherry Creek, Highland, LoDo"
        case .chicago: "River North, West Loop, Fulton Market, the Loop"
        case .nashville: "Downtown, The Gulch, 12 South, East Nashville"
        case .boston: "Back Bay, North End, Seaport, Cambridge"
        case .pullman: "Downtown Pullman, College Hill, WSU Campus"
        }
    }

    public var areas: [CityID] {
        switch self {
        case .seattle: [.seattle, .eastside, .bainbridge]
        case .la: [.la, .santamonica, .beverlyhills, .malibu]
        case .sf: [.sf, .eastbay, .peninsula, .northbay]
        case .pullman: [.pullman, .moscow]
        case .boston: [.boston, .cambridge]
        case .sandiego: [.sandiego]
        case .vancouver: [.vancouver]
        case .portland: [.portland]
        case .nyc: [.nyc]
        case .denver: [.denver]
        case .chicago: [.chicago]
        case .nashville: [.nashville]
        }
    }
}
