import Foundation

public enum GuideFormat {
    public static let yelpLineMin = 3.9

    public static func houseScore(_ score: Double) -> String {
        String(format: "%.1f", (score * 10).rounded() / 10)
    }

    public static func priceLabel(_ price: Int?) -> String {
        guard let price, (1...4).contains(price) else { return "" }
        return String(repeating: "$", count: price)
    }

    public static func yelpLine(_ rating: PublicRating?) -> String? {
        guard let rating, rating.source == "Yelp", rating.value.isFinite, rating.value >= yelpLineMin else {
            return nil
        }
        let stars = String(format: "%.1f ★", rating.value)
        if rating.count > 0 {
            let count = NumberFormatter.localizedString(from: NSNumber(value: rating.count), number: .decimal)
            return "Yelp \(stars) · \(count) reviews"
        }
        return "Yelp \(stars)"
    }

    public static func cuisineLabel(_ value: String) -> String {
        var depth = 0
        var out = ""
        for char in value {
            if char == "(" {
                depth += 1
                out.append(char)
            } else if char == ")" {
                if depth == 0 { continue }
                depth -= 1
                out.append(char)
            } else {
                out.append(char)
            }
        }
        if depth > 0 { out += String(repeating: ")", count: depth) }
        return out.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    public static func scoreBand(_ score: Double) -> (label: String, tone: String) {
        if score >= 9 { return ("Best of the best", "best") }
        if score >= 8 { return ("Great", "great") }
        if score >= 7 { return ("Good", "good") }
        if score >= 6 { return ("It's fine", "fine") }
        return ("Skip", "skip")
    }

    public static func photoURL(_ path: String?, width: Int = 720) -> URL? {
        guard let path, !path.isEmpty else { return nil }
        if path.hasPrefix("http://") || path.hasPrefix("https://") {
            return URL(string: path)
        }
        let trimmed = path.hasPrefix("/") ? path : "/\(path)"
        if trimmed.hasPrefix("/photos/") {
            let file = String(trimmed.dropFirst("/photos/".count))
            let stem = file.replacingOccurrences(of: #"\.(jpe?g|png|webp)$"#, with: "", options: [.regularExpression, .caseInsensitive])
            if let webp = URL(string: "https://gustosguide.com/photos/\(stem).\(width).webp") {
                return webp
            }
        }
        return URL(string: "https://gustosguide.com\(trimmed)")
    }

    public static func photoFallbacks(_ path: String?) -> [URL] {
        guard let path, !path.isEmpty else { return [] }
        let trimmed = path.hasPrefix("/") ? path : "/\(path)"
        var urls: [URL] = []
        if trimmed.hasPrefix("/photos/") {
            let file = String(trimmed.dropFirst("/photos/".count))
            let stem = file.replacingOccurrences(of: #"\.(jpe?g|png|webp)$"#, with: "", options: [.regularExpression, .caseInsensitive])
            // Pike Place Market Essentials ships 1600 and 2400 px covers. Other photos still start at 720.
            let widths = stem == "guide-pike-place" ? [1600, 1200, 720, 400] : [720, 400]
            for width in widths {
                if let url = URL(string: "https://gustosguide.com/photos/\(stem).\(width).webp") {
                    urls.append(url)
                }
            }
            if let original = URL(string: "https://gustosguide.com\(trimmed)") {
                urls.append(original)
            }
        } else if let url = URL(string: path.hasPrefix("http") ? path : "https://gustosguide.com\(trimmed)") {
            urls.append(url)
        }
        return urls
    }
}

public enum RestaurantFilter {
    private static let notFoodType = try! NSRegularExpression(pattern: #"\b(bar|pub|brewery|cafe|coffee|bakery|dessert|tea room|nightclub|market)\b"#)
    private static let notFoodCuisine = try! NSRegularExpression(pattern: #"\b(cocktails?|coffee|bakery|bagels?|pastry|dessert|ice cream|gelato|doughnuts?|donuts?)\b"#)

    public static func isRestaurant(_ place: SlimPlace) -> Bool {
        let type = place.placeType.lowercased()
        if type == "bar & grill" || type == "butcher/restaurant" { return true }
        if matches(notFoodType, type) { return false }
        return !place.cuisine.contains { matches(notFoodCuisine, $0.lowercased()) }
    }

    private static func matches(_ regex: NSRegularExpression, _ value: String) -> Bool {
        regex.firstMatch(in: value, range: NSRange(value.startIndex..., in: value)) != nil
    }
}

public enum BrandKey {
    public static func make(_ name: String) -> String {
        name.lowercased()
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "en_US_POSIX"))
            .replacingOccurrences(of: "[^a-z0-9]", with: "", options: .regularExpression)
    }
}

public enum HouseScoreFallback {
    public static let scores: [String: Double] = [
        "mee-sum-pastry": 8.4,
        "pasta-casalinga": 8.0,
        "il-bistro": 7.4,
        "that-s-amore-italian-cafe": 7.3,
        "barolo-ristorante": 7.1,
        "cortina": 7.0,
        "due-cucina-italiana": 6.9,
        "mamma-melina-ristorante-pizzeria": 6.7,
    ]
}
