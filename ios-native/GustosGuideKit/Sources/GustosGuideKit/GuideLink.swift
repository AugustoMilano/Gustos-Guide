import Foundation

public enum GuideLink: Equatable, Sendable {
    case home(CityID?)
    case explore(CityID?)
    case search(CityID?)
    case guides(CityID?)
    case place(id: String, city: CityID?)
    case guide(slug: String, city: CityID?)
}

public enum GuideLinkParser {
    public static let hosts: Set<String> = ["gustosguide.com", "www.gustosguide.com"]

    public static func parse(_ url: URL) -> GuideLink? {
        if url.scheme?.lowercased() == "gustosguide" {
            if url.host == "auth" { return nil }
            if let fragment = url.fragment, !fragment.isEmpty {
                return parsePath(fragment)
            }
            let path = url.path.isEmpty ? (url.host.map { "/\($0)" } ?? "/") : url.path
            if url.host == "open" {
                return parsePath(url.fragment ?? "/")
            }
            return parsePath(path)
        }
        guard let host = url.host?.lowercased(), hosts.contains(host) else { return nil }
        if let fragment = url.fragment, fragment.hasPrefix("/") || fragment.hasPrefix("#/") {
            return parsePath(fragment)
        }
        return parsePath(url.path)
    }

    public static func parsePath(_ raw: String) -> GuideLink? {
        var path = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if path.hasPrefix("#") { path.removeFirst() }
        if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
        while path.hasPrefix("/") { path.removeFirst() }
        while path.hasSuffix("/") { path.removeLast() }
        if path.isEmpty { return .home(nil) }

        var parts = path.split(separator: "/").map(String.init)
        var city: CityID?
        if let first = parts.first, let parsed = CityID(rawValue: first) {
            city = parsed
            parts.removeFirst()
        }
        if parts.isEmpty { return .home(city) }

        if parts[0] == "share" {
            parts.removeFirst()
        }
        guard let head = parts.first else { return .home(city) }
        if head == "place", parts.count >= 2 {
            return .place(id: parts[1], city: city)
        }
        if head == "guide", parts.count >= 2 {
            return .guide(slug: parts[1], city: city)
        }
        if head == "guides" {
            return .guides(city)
        }
        if head == "explore" {
            return .explore(city)
        }
        if head == "search" {
            return .search(city)
        }
        return .home(city)
    }
}
