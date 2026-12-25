import Foundation

public enum NightRole: String, Sendable, Hashable {
    case drinks, meal, dessert, coffee
}

public enum NightVibe: String, Sendable, Hashable {
    case date, cozy, fancy, view, family
}

public struct NightStop: Sendable, Hashable {
    public var role: NightRole
    public var label: String
    public var kinds: [String]
    public var cuisines: [String]
}

public struct NightIntent: Sendable, Hashable {
    public var mode: String
    public var vibe: [NightVibe]
    public var priceMax: Int?
    public var cheap: Bool
    public var openNow: Bool
    public var neighborhood: String?
    public var stops: [NightStop]
}

public struct NightPick: Sendable, Hashable, Identifiable {
    public var place: SlimPlace
    public var role: NightRole
    public var label: String
    public var why: String
    public var id: String { place.id }
}

public struct NightLeg: Sendable, Hashable {
    public var miles: Double
    public var minutes: Int
    public var label: String
}

public struct NightResult: Sendable, Hashable {
    public var mode: String
    public var picks: [NightPick]
    public var legs: [NightLeg]
    public var gaps: [String]
    public var summary: String
}

public enum PlanMyNightEngine {
    public static let dateNightPrompt =
        "I am going on a date night, first date, and we want to get drinks before dinner, and then after dinner have the restaurant be near an ice cream place for dessert."
    public static let eastsideNightPrompt = "Date night in Bellevue. Drinks first, then dinner, then a bakery for dessert."

    private static let cheapBlock: Set<String> = ["alibi-room"]
    private static let mealLabels: Set<String> = ["Dinner", "Lunch", "Brunch", "Breakfast"]
    private static let hoodSkip: Set<String> = [
        "market", "center", "street", "avenue", "district", "square", "heights", "village", "beach", "house", "place", "north", "south", "point", "water", "union",
    ]
    private static let hoodAliases: [(String, String)] = [
        ("cap hill", "capitol hill"),
        ("university district", "u district"),
        ("international district", "chinatown"),
        ("chinatown", "chinatown"),
        ("pike place", "pike place"),
        ("south lake union", "south lake union"),
        ("slu", "south lake union"),
    ]

    private struct Finder {
        var source: String
        var role: NightRole
        var kinds: [String]
        var cuisines: [String]
        var label: String
    }

    private static let finders: [Finder] = [
        Finder(source: #"\bice cream\b|\bgelato\b|\bsoft serve\b|\bscoops?\b"#, role: .dessert, kinds: ["ice-cream"], cuisines: [], label: "Ice cream"),
        Finder(source: #"\bbakery\b|\bbakeries\b|\bpastries\b|\bpastry\b"#, role: .dessert, kinds: ["bakery"], cuisines: [], label: "Bakery"),
        Finder(source: #"\bdonuts?\b|\bdoughnuts?\b"#, role: .dessert, kinds: ["donut"], cuisines: [], label: "Donuts"),
        Finder(source: #"\bdesserts?\b|\bsweets?\b"#, role: .dessert, kinds: ["dessert"], cuisines: [], label: "Dessert"),
        Finder(source: #"\bcocktails?\b"#, role: .drinks, kinds: ["cocktail"], cuisines: [], label: "Drinks"),
        Finder(source: #"\bwine\b"#, role: .drinks, kinds: ["wine"], cuisines: [], label: "Wine"),
        Finder(source: #"\bbeers?\b|\bbrewer(?:y|ies)\b|\bpubs?\b"#, role: .drinks, kinds: ["beer"], cuisines: [], label: "Beer"),
        Finder(source: #"\bdrinks?\b|\bhappy hour\b|\bnightcaps?\b"#, role: .drinks, kinds: ["cocktail"], cuisines: [], label: "Drinks"),
        Finder(source: #"\bbars?\b"#, role: .drinks, kinds: ["cocktail"], cuisines: [], label: "Drinks"),
        Finder(source: #"\bcoffee\b|\bespresso\b"#, role: .coffee, kinds: ["coffee"], cuisines: [], label: "Coffee"),
        Finder(source: #"\bramen\b"#, role: .meal, kinds: [], cuisines: ["ramen"], label: "Ramen"),
        Finder(source: #"\bsushi\b|\bomakase\b"#, role: .meal, kinds: [], cuisines: ["sushi"], label: "Sushi"),
        Finder(source: #"\bpizza\b|\bpizzeria\b"#, role: .meal, kinds: [], cuisines: ["pizza"], label: "Pizza"),
        Finder(source: #"\btacos?\b|\bmexican\b"#, role: .meal, kinds: [], cuisines: ["mexican"], label: "Tacos"),
        Finder(source: #"\bitalian\b|\bpasta\b"#, role: .meal, kinds: [], cuisines: ["italian"], label: "Italian"),
        Finder(source: #"\bburgers?\b"#, role: .meal, kinds: [], cuisines: ["burger"], label: "Burgers"),
        Finder(source: #"\bdinner\b"#, role: .meal, kinds: [], cuisines: [], label: "Dinner"),
        Finder(source: #"\blunch\b"#, role: .meal, kinds: [], cuisines: [], label: "Lunch"),
        Finder(source: #"\bbrunch\b"#, role: .meal, kinds: [], cuisines: [], label: "Brunch"),
        Finder(source: #"\bbreakfast\b"#, role: .meal, kinds: [], cuisines: [], label: "Breakfast"),
        Finder(source: #"\brestaurant\b"#, role: .meal, kinds: [], cuisines: [], label: "Dinner"),
    ]

    public static func dayPart(now: Date = Date()) -> String {
        let hour = Calendar.current.component(.hour, from: now)
        if hour < 11 { return "morning" }
        if hour < 17 { return "afternoon" }
        return "night"
    }

    public static func planTitle(now: Date = Date()) -> String {
        switch dayPart(now: now) {
        case "morning": "Plan my morning"
        case "afternoon": "Plan my afternoon"
        default: "Plan my night"
        }
    }

    public static func placeholder(now: Date = Date()) -> String {
        switch dayPart(now: now) {
        case "morning": "brunch, then coffee"
        case "afternoon": "lunch, then a bakery"
        default: "drinks, then dinner, then dessert"
        }
    }

    public static func examples(
        city: CityID,
        places: [SlimPlace] = [],
        guides: [GuideSummary] = [],
        now: Date = Date()
    ) -> [(label: String, query: String)] {
        let candidates = uniqueLabels(candidateExamples(city: city, now: now))
        let cityPlaces = places.filter { $0.city == city }
        guard !cityPlaces.isEmpty else { return Array(candidates.prefix(7)) }
        let viable = candidates.filter { example in
            !planNight(query: example.query, city: city, places: cityPlaces, guides: guides, now: now).picks.isEmpty
        }
        return Array(viable.prefix(7))
    }

    private static func uniqueLabels(_ candidates: [(label: String, query: String)]) -> [(label: String, query: String)] {
        var seen = Set<String>()
        return candidates.filter { seen.insert($0.label).inserted }
    }

    private static func candidateExamples(city: CityID, now: Date) -> [(label: String, query: String)] {
        let part = dayPart(now: now)
        let dateQuery: String
        if city == .seattle {
            dateQuery = dateNightPrompt
        } else if city == .eastside {
            dateQuery = eastsideNightPrompt
        } else {
            dateQuery = "Date night. Drinks first, then dinner, then dessert."
        }
        let ramen = city == .seattle ? "cozy ramen near Capitol Hill" : "cozy ramen"
        let night: [(label: String, query: String)] = [
            ("Date night", dateQuery),
            ("Cozy ramen", ramen),
            ("Lunch under $$", "lunch under $$"),
            ("Coffee & bakery", "coffee, then a bakery"),
            ("Cocktails + dinner", "cocktails, then dinner"),
            ("Late-night bites", "dinner"),
            ("Casual dinner", "dinner under $$"),
            ("Sushi", "sushi"),
            ("Pizza", "pizza"),
            ("Coffee", "coffee"),
            ("Bakery", "bakery"),
            ("Drinks", "drinks"),
        ]
        if part == "morning" {
            return [
                ("Brunch", "brunch, then coffee"),
                ("Breakfast", city == .seattle ? "breakfast in Ballard" : "breakfast"),
                ("Coffee & bakery", "coffee, then a bakery"),
                ("Lunch under $$", "lunch under $$"),
                ("Coffee", "coffee"),
                ("Bakery", "bakery"),
                ("Casual brunch", "brunch"),
            ] + night
        }
        if part == "afternoon" {
            return [
                ("Lunch under $$", "lunch under $$"),
                ("Cozy ramen", ramen),
                ("Coffee & bakery", "coffee, then a bakery"),
                ("Coffee", "coffee"),
                ("Bakery", "bakery"),
                ("Casual lunch", "lunch"),
                ("Pizza", "pizza"),
            ] + night
        }
        return night
    }

    public static func sanitizeStops(_ stops: [NightStop]) -> [NightStop] {
        var seen = Set<NightRole>()
        var out: [NightStop] = []
        for stop in stops {
            if seen.contains(stop.role) { continue }
            seen.insert(stop.role)
            out.append(stop)
        }
        return out
    }

    public static func parseNightQuery(_ query: String, places: [SlimPlace]) -> NightIntent {
        struct Hit {
            var start: Int
            var end: Int
            var role: NightRole
            var kinds: [String]
            var cuisines: [String]
            var label: String
        }
        var hits: [Hit] = []
        let ns = query as NSString
        for finder in finders {
            guard let regex = try? NSRegularExpression(pattern: finder.source, options: [.caseInsensitive]) else { continue }
            let matches = regex.matches(in: query, range: NSRange(location: 0, length: ns.length))
            for match in matches {
                let start = match.range.location
                let end = start + match.range.length
                if finder.source.contains("restaurant") && restaurantIsAnaphora(query, start: start) { continue }
                if let index = hits.firstIndex(where: { start < $0.end && end > $0.start }) {
                    if end - start > hits[index].end - hits[index].start {
                        hits[index] = Hit(start: start, end: end, role: finder.role, kinds: finder.kinds, cuisines: finder.cuisines, label: finder.label)
                    }
                    continue
                }
                hits.append(Hit(start: start, end: end, role: finder.role, kinds: finder.kinds, cuisines: finder.cuisines, label: finder.label))
            }
        }
        hits.sort { $0.start < $1.start }
        var groups: [Hit] = []
        for hit in hits {
            if var prev = groups.last {
                let between = ns.substring(with: NSRange(location: prev.end, length: max(0, hit.start - prev.end)))
                let split = between.range(of: #"\b(?:then|after|before|followed by)\b"#, options: [.regularExpression, .caseInsensitive]) != nil
                if !split && prev.role == hit.role {
                    prev.kinds = unique(prev.kinds + hit.kinds)
                    prev.cuisines = unique(prev.cuisines + hit.cuisines)
                    prev.end = hit.end
                    if mealLabels.contains(hit.label) { prev.label = hit.label }
                    groups[groups.count - 1] = prev
                    continue
                }
            }
            groups.append(hit)
        }
        var stops: [NightStop] = []
        for group in groups {
            let label = labelFor(role: group.role, kinds: group.kinds, cuisines: group.cuisines, mealLabel: group.label)
            if let prev = stops.last, prev.role == group.role, prev.label == label, prev.kinds == group.kinds, prev.cuisines == group.cuisines {
                continue
            }
            stops.append(NightStop(role: group.role, label: label, kinds: group.kinds, cuisines: group.cuisines))
        }
        return finish(stops: sanitizeStops(stops), query: query, places: places)
    }

    public static func planNight(
        query: String,
        city: CityID,
        places: [SlimPlace],
        guides: [GuideSummary],
        scoreOf: (String) -> Double? = { _ in nil },
        now: Date = Date(),
        intent: NightIntent? = nil,
        shuffle: Int = 0
    ) -> NightResult {
        let cityPlaces = places.filter { !$0.closed && $0.city == city }
        var parsed = intent ?? parseNightQuery(query, places: cityPlaces)
        parsed.stops = sanitizeStops(parsed.stops)
        parsed.mode = parsed.stops.count >= 2 ? "itinerary" : "list"
        func empty(_ summary: String) -> NightResult {
            NightResult(mode: "empty", picks: [], legs: [], gaps: [], summary: summary)
        }
        if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return empty("") }
        if parsed.stops.isEmpty { return empty("Nothing in \(city.areaPhrase) fits that.") }

        let specs = parsed.stops.map {
            Spec(stop: $0, vibe: parsed.vibe, priceMax: parsed.priceMax, cheap: parsed.cheap, openNow: parsed.openNow, neighborhood: parsed.neighborhood, now: now)
        }
        let ranked = specs.map { rankStop(cityPlaces, spec: $0, scoreOf: scoreOf) }
        var gaps: [String] = []
        var kept: [(spec: Spec, pool: [Ranked])] = []
        for (index, pool) in ranked.enumerated() {
            if pool.isEmpty {
                gaps.append(gapFor(specs[index], city: city))
            } else {
                kept.append((spec: specs[index], pool: pool))
            }
        }
        if kept.isEmpty {
            return NightResult(mode: "empty", picks: [], legs: [], gaps: gaps, summary: "Nothing in \(city.areaPhrase) fits that.")
        }

        var chosen: [Ranked]
        if parsed.mode == "list" || (kept.count == 1 && parsed.mode != "itinerary") {
            let pool = kept[0].pool
            if shuffle > 0, pool.count > 1 {
                let rotated = Array(pool.dropFirst(shuffle % pool.count) + pool.prefix(shuffle % pool.count))
                chosen = Array(rotated.prefix(8))
            } else {
                chosen = Array(pool.prefix(8))
            }
        } else if kept.count == 1 {
            chosen = Array(kept[0].pool.prefix(1))
        } else {
            var pools = kept.map(\.pool)
            if shuffle > 0 {
                pools = pools.map { pool in
                    guard pool.count > 1 else { return pool }
                    let offset = shuffle % pool.count
                    return Array(pool.dropFirst(offset) + pool.prefix(offset))
                }
            }
            let tight = chainStops(pools, maxLeg: 1.2) ?? chainStops(pools, maxLeg: 3) ?? chainStops(pools, maxLeg: 12)
            chosen = tight ?? pools.map { $0[0] }
        }

        let picks: [NightPick] = chosen.enumerated().map { index, row in
            let spec = kept.count == chosen.count ? kept[index].spec : kept[0].spec
            return NightPick(
                place: row.place,
                role: spec.stop.role,
                label: spec.stop.label,
                why: whyPick(row.place, spec: spec, guides: guides, score: scoreOf(row.place.id), evening: row.evening)
            )
        }
        var legs: [NightLeg] = []
        if picks.count > 1 && kept.count == picks.count {
            for index in 1..<picks.count {
                legs.append(walkLeg(NearMeEngine.milesBetween(picks[index - 1].place.coordinate, picks[index].place.coordinate)))
            }
        }
        if legs.contains(where: { $0.miles > 1 }) {
            gaps.append("These stops are the closest matches, and at least one walk is longer than a mile.")
        }
        let mode = parsed.mode == "itinerary" && (picks.count > 1 || !gaps.isEmpty) ? "itinerary" : "list"
        let summary: String
        if mode == "itinerary" {
            let labels = picks.enumerated().map { $0.offset == 0 ? $0.element.label : $0.element.label.lowercased() }
            summary = "\(labels.joined(separator: ", then ")) in \(city.areaPhrase)."
        } else {
            summary = "\(picks.count) \(picks.count == 1 ? "place" : "places") in \(city.areaPhrase)."
        }
        return NightResult(mode: mode, picks: picks, legs: legs, gaps: gaps, summary: summary)
    }

    public static func shareText(result: NightResult, city: CityID, query: String) -> String {
        var lines = ["\(result.summary)", ""]
        for (index, pick) in result.picks.enumerated() {
            if index > 0, result.legs.indices.contains(index - 1) {
                lines.append(result.legs[index - 1].label)
            }
            lines.append("\(index + 1). \(pick.label): \(pick.place.name) · \(pick.place.neighborhood)")
        }
        if !query.isEmpty {
            lines.append("")
            lines.append(query)
        }
        lines.append("https://gustosguide.com/#/\(city.rawValue)/night")
        return lines.joined(separator: "\n")
    }

    // MARK: - Internals

    private struct Ranked {
        var place: SlimPlace
        var score: Double
        var evening: Bool?
    }

    private struct Spec {
        var stop: NightStop
        var vibe: [NightVibe]
        var priceMax: Int?
        var cheap: Bool
        var openNow: Bool
        var neighborhood: String?
        var now: Date
    }

    private static func finish(stops: [NightStop], query: String, places: [SlimPlace]) -> NightIntent {
        let cheap = matches(query, #"\b(cheap|budget|inexpensive)\b"#)
        var priceMax = priceAsked(query)
        if cheap { priceMax = min(priceMax ?? 1, 1) }
        let vibe = vibesIn(query)
        let neighborhood = findHood(query, places: places)
        var next = stops
        if next.isEmpty && (cheap || !vibe.isEmpty || neighborhood != nil || priceMax != nil || matches(query, #"\b(open now|right now|open tonight|currently open)\b"#)) {
            next = [NightStop(role: .meal, label: cheap ? "Cheap eats" : (vibe.contains(.date) ? "Date night" : "Places"), kinds: [], cuisines: [])]
        }
        return NightIntent(
            mode: next.count >= 2 ? "itinerary" : "list",
            vibe: vibe,
            priceMax: priceMax,
            cheap: cheap,
            openNow: matches(query, #"\b(open now|right now|open tonight|currently open)\b"#),
            neighborhood: neighborhood,
            stops: next
        )
    }

    private static func rankStop(_ places: [SlimPlace], spec: Spec, scoreOf: (String) -> Double?) -> [Ranked] {
        var ranked: [Ranked] = []
        for place in places {
            guard place.lat.isFinite, place.lng.isFinite else { continue }
            if spec.cheap && cheapBlock.contains(place.id) && place.city == .seattle { continue }
            if let priceMax = spec.priceMax, (place.price ?? 99) > priceMax { continue }
            if let hood = spec.neighborhood, !inHood(place.neighborhood, hood) { continue }
            if spec.openNow && !HoursEngine.isPlaceOpen(place, now: spec.now) { continue }
            var score = roleScore(place, spec: spec)
            if score < 0 { continue }
            let evening = servesEvening(place)
            if wantsEvening(spec) {
                if evening == true { score += 6 }
                if evening == false { score -= 8 }
            }
            if spec.vibe.contains(.date) && (place.price == 2 || place.price == 3) { score += 8 }
            if spec.vibe.contains(.fancy) && (place.price ?? 0) >= 3 { score += 10 }
            if spec.vibe.contains(.cozy), let price = place.price, price <= 2 { score += 6 }
            if spec.vibe.contains(.view) && (SearchEngine.normalize(place.placeType).contains("rooftop") || place.perfectFor.contains(where: { $0.range(of: "view|waterfront", options: [.regularExpression, .caseInsensitive]) != nil })) {
                score += 16
            }
            if let gusto = scoreOf(place.id) { score += gusto * 6 }
            ranked.append(Ranked(place: place, score: score, evening: evening))
        }
        ranked.sort {
            if $0.score != $1.score { return $0.score > $1.score }
            if $0.place.name != $1.place.name { return $0.place.name.localizedCaseInsensitiveCompare($1.place.name) == .orderedAscending }
            return $0.place.id < $1.place.id
        }
        return ranked
    }

    private static func roleScore(_ place: SlimPlace, spec: Spec) -> Double {
        switch spec.stop.role {
        case .drinks: drinksScore(place, kinds: spec.stop.kinds, vibe: spec.vibe)
        case .dessert: dessertScore(place, kinds: spec.stop.kinds)
        case .coffee: coffeeScore(place)
        case .meal: mealScore(place, spec: spec)
        }
    }

    private static func drinksScore(_ place: SlimPlace, kinds: [String], vibe: [NightVibe]) -> Double {
        let type = SearchEngine.normalize(place.placeType)
        let cuisine = SearchEngine.normalize(place.cuisine.joined(separator: " "))
        let guides = place.guideSlugs
        let dive = type.range(of: "dive|sports|arcade|games", options: .regularExpression) != nil
        var best = -1.0
        func take(_ ok: Bool, _ points: Double) { if ok { best = max(best, points) } }
        let wantCocktail = kinds.contains("cocktail") || kinds.isEmpty
        if wantCocktail {
            take(guides.contains("cocktail-bars") || type.contains("cocktail"), 70)
            take(type.contains("wine") || guides.contains("wine-bars"), 42)
            take(type.range(of: #"\b(bar|lounge|pub)\b"#, options: .regularExpression) != nil && !dive, 30)
            take(dive, vibe.contains(.date) ? 6 : 22)
        }
        if kinds.contains("wine") { take(type.contains("wine") || cuisine.contains("wine") || guides.contains("wine-bars"), 74) }
        if kinds.contains("beer") { take(type.range(of: "brewery|beer|pub", options: .regularExpression) != nil || guides.contains(where: { $0.contains("beer") }), 74) }
        if vibe.contains(.date) && dive { best -= 28 }
        if vibe.contains(.date) && cuisine.contains("ginger") { best -= 22 }
        return best
    }

    private static func dessertScore(_ place: SlimPlace, kinds: [String]) -> Double {
        let blob = SearchEngine.normalize("\(place.placeType) \(place.cuisine.joined(separator: " "))")
        let ice = blob.range(of: "ice cream|gelato", options: .regularExpression) != nil
        let froyo = blob.contains("frozen yogurt")
        let bakery = blob.range(of: "bakery|pastry|patisserie", options: .regularExpression) != nil
        let donut = blob.range(of: "donut|doughnut", options: .regularExpression) != nil
        let dessert = place.placeType.lowercased() == "dessert" || blob.contains("dessert")
        if kinds.contains("ice-cream") {
            if ice { return 80 }
            if froyo { return 34 }
            return -1
        }
        if kinds.contains("bakery") {
            if bakery { return 72 }
            if dessert { return 20 }
            return -1
        }
        if kinds.contains("donut") { return donut ? 72 : -1 }
        if ice { return 64 }
        if bakery || donut || dessert { return 40 }
        return -1
    }

    private static func mealScore(_ place: SlimPlace, spec: Spec) -> Double {
        if spec.cheap && spec.stop.cuisines.isEmpty && spec.stop.kinds.isEmpty {
            if place.price != 1 { return -1 }
            return 28 + (place.guideSlugs.contains("cheap-eats") ? 24 : 0)
        }
        if !spec.stop.cuisines.isEmpty {
            if !spec.stop.cuisines.contains(where: { cuisineHit(place, $0) }) { return -1 }
        } else if !RestaurantFilter.isRestaurant(place) {
            return -1
        }
        let blob = SearchEngine.normalize("\(place.placeType) \(place.cuisine.joined(separator: " "))")
        if spec.stop.cuisines.isEmpty && blob.range(of: "ice cream|gelato|bakery|donut", options: .regularExpression) != nil {
            return -1
        }
        var score = 26.0
        if spec.stop.cuisines.contains(where: { cuisineHit(place, $0) }) { score += 36 }
        if spec.vibe.contains(.date) && place.guideSlugs.contains(where: { $0 == "date-night" || $0.hasSuffix("-date-night") }) { score += 36 }
        if spec.vibe.contains(.date) && place.perfectFor.contains(where: { SearchEngine.normalize($0) == "date night" }) { score += 12 }
        return score
    }

    private static func coffeeScore(_ place: SlimPlace) -> Double {
        let type = SearchEngine.normalize(place.placeType)
        let cuisine = SearchEngine.normalize(place.cuisine.joined(separator: " "))
        if type.contains("coffee") || cuisine.contains("coffee") || place.guideSlugs.contains(where: { $0.contains("coffee") }) { return 60 }
        if type.contains("cafe") { return 36 }
        return -1
    }

    private static func cuisineHit(_ place: SlimPlace, _ cuisine: String) -> Bool {
        SearchEngine.normalize("\(place.cuisine.joined(separator: " ")) \(place.name) \(place.placeType)").contains(SearchEngine.normalize(cuisine))
    }

    private static func wantsEvening(_ spec: Spec) -> Bool {
        if spec.stop.label == "Breakfast" || spec.stop.label == "Brunch" || spec.stop.label == "Lunch" || spec.stop.role == .coffee { return false }
        if spec.vibe.contains(.date) || spec.stop.label == "Dinner" || spec.stop.role == .drinks { return true }
        return spec.stop.role == .dessert && spec.stop.kinds.contains("ice-cream")
    }

    private static func servesEvening(_ place: SlimPlace) -> Bool? {
        guard !place.periods.isEmpty else { return nil }
        let open = 17 * 60
        let shut = 22 * 60
        return place.periods.contains { period in
            if period.end == period.start { return false }
            let finish = period.end > period.start ? period.end : period.end + 1440
            return period.start < shut && finish > open
        }
    }

    private static func listedOn(_ place: SlimPlace, spec: Spec, guides: [GuideSummary]) -> String? {
        var prefer: [String] = []
        if spec.stop.role == .drinks {
            if spec.stop.kinds.contains("wine") { prefer.append("wine-bars") }
            if spec.stop.kinds.contains("beer") { prefer.append(contentsOf: ["beer", "eastside-breweries"]) }
            prefer.append(contentsOf: ["cocktail-bars", "the-bar-list"])
        } else if spec.stop.role == .dessert {
            if spec.stop.kinds.contains("ice-cream") { prefer.append("ice-cream") }
            if spec.stop.kinds.contains("bakery") { prefer.append("best-bakeries") }
            if spec.stop.kinds.contains("donut") { prefer.append("donuts-bagels") }
        } else if spec.stop.role == .coffee {
            prefer.append(contentsOf: ["best-coffee", "eastside-coffee"])
        } else if spec.cheap {
            prefer.append("cheap-eats")
        }
        for slug in prefer where place.guideSlugs.contains(slug) {
            if let title = guides.first(where: { $0.slug == slug })?.title { return title }
        }
        if spec.stop.role == .meal && spec.vibe.contains(.date) {
            if let slug = place.guideSlugs.first(where: { $0 == "date-night" || $0.hasSuffix("-date-night") }) {
                return guides.first(where: { $0.slug == slug })?.title
            }
        }
        return nil
    }

    private static func whyPick(_ place: SlimPlace, spec: Spec, guides: [GuideSummary], score: Double?, evening: Bool?) -> String {
        let listed = listedOn(place, spec: spec, guides: guides)
        let head: String
        if let listed {
            head = "Listed on \(listed)."
        } else if !spec.stop.cuisines.isEmpty {
            head = "\(spec.stop.cuisines.map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined(separator: " and ")) from the guide."
        } else {
            let type = place.placeType.prefix(1).uppercased() + place.placeType.dropFirst()
            head = "\(type) from the guide."
        }
        let scored = score.map { "Gusto's Score \(GuideFormat.houseScore($0))." } ?? ""
        let hours = wantsEvening(spec) && evening == false ? "Hours in the guide do not show an evening opening." : ""
        return [head, scored, hours].filter { !$0.isEmpty }.joined(separator: " ")
    }

    private static func gapFor(_ spec: Spec, city: CityID) -> String {
        let whereText = spec.neighborhood.map(titleHood) ?? city.areaPhrase
        if spec.stop.kinds.contains("ice-cream") { return "No ice cream or gelato in \(whereText)." }
        if spec.openNow { return "Nothing for \(spec.stop.label.lowercased()) is open right now in the published hours." }
        return "No \(spec.stop.label.lowercased()) in \(whereText) fits."
    }

    private static func chainStops(_ pools: [[Ranked]], maxLeg: Double) -> [Ranked]? {
        guard !pools.isEmpty, pools.allSatisfy({ !$0.isEmpty }) else { return nil }
        struct Node {
            var picks: [Ranked]
            var quality: Double
            var walk: Double
            var maxLeg: Double
        }
        var beam = pools[0].prefix(18).map { Node(picks: [$0], quality: $0.score, walk: 0, maxLeg: 0) }
        for index in 1..<pools.count {
            var next: [Node] = []
            let options = Array(pools[index].prefix(18))
            for node in beam {
                let prev = node.picks.last!.place
                for row in options {
                    if node.picks.contains(where: { $0.place.id == row.place.id }) { continue }
                    let miles = NearMeEngine.milesBetween(prev.coordinate, row.place.coordinate)
                    if miles > maxLeg { continue }
                    let penalty = miles * 30 + (miles > 0.4 ? (miles - 0.4) * 55 : 0)
                    next.append(Node(
                        picks: node.picks + [row],
                        quality: node.quality + row.score - penalty,
                        walk: node.walk + miles,
                        maxLeg: max(node.maxLeg, miles)
                    ))
                }
            }
            if next.isEmpty { return nil }
            next.sort {
                if $0.quality != $1.quality { return $0.quality > $1.quality }
                if $0.maxLeg != $1.maxLeg { return $0.maxLeg < $1.maxLeg }
                return $0.walk < $1.walk
            }
            beam = Array(next.prefix(16))
        }
        return beam.first?.picks
    }

    private static func walkLeg(_ miles: Double) -> NightLeg {
        let minutes = max(1, Int((miles * 20).rounded()))
        return NightLeg(miles: miles, minutes: minutes, label: "\(NearMeEngine.formatMiles(miles)) · \(minutes) min walk")
    }

    private static func findHood(_ query: String, places: [SlimPlace]) -> String? {
        let q = " \(SearchEngine.normalize(query)) "
        var phrases: [(String, String)] = []
        for place in places {
            let name = SearchEngine.normalize(place.neighborhood)
            if name.count >= 4 { phrases.append((name, name)) }
            for word in name.split(separator: " ") where word.count >= 6 && !hoodSkip.contains(String(word)) {
                phrases.append((String(word), String(word)))
            }
        }
        phrases.append(contentsOf: hoodAliases)
        phrases.sort { $0.0.count > $1.0.count }
        for phrase in phrases where q.contains(" \(phrase.0) ") {
            return phrase.1
        }
        return nil
    }

    private static func inHood(_ neighborhood: String, _ hood: String) -> Bool {
        let name = SearchEngine.normalize(neighborhood)
        let needle = SearchEngine.normalize(hood)
        guard !name.isEmpty, !needle.isEmpty else { return false }
        return name == needle || name.contains(needle)
    }

    private static func priceAsked(_ query: String) -> Int? {
        if let match = query.range(of: #"\b(?:under|below|less than|max|up to)\s+(\${1,4})\b"#, options: [.regularExpression, .caseInsensitive]) {
            let dollars = query[match].filter { $0 == "$" }
            return dollars.count
        }
        if let match = query.range(of: #"(?:^|\s)(\${1,4})(?:\s|$)"#, options: .regularExpression) {
            return query[match].filter { $0 == "$" }.count
        }
        return nil
    }

    private static func vibesIn(_ query: String) -> [NightVibe] {
        var vibe: [NightVibe] = []
        if matches(query, #"\b(date|romantic|romance)\b"#) { vibe.append(.date) }
        if matches(query, #"\b(cozy|intimate|quiet)\b"#) { vibe.append(.cozy) }
        if matches(query, #"\b(fancy|splurge|fine dining|special occasion)\b"#) { vibe.append(.fancy) }
        if matches(query, #"\b(rooftop|waterfront|with a view|views?)\b"#) { vibe.append(.view) }
        if matches(query, #"\b(family|kids?)\b"#) { vibe.append(.family) }
        return vibe
    }

    private static func labelFor(role: NightRole, kinds: [String], cuisines: [String], mealLabel: String) -> String {
        if kinds.contains("ice-cream") { return "Ice cream" }
        if kinds.contains("bakery") && role == .dessert { return "Bakery" }
        if kinds.contains("donut") && role == .dessert { return "Donuts" }
        if role == .drinks {
            if kinds.contains("wine") && !kinds.contains("cocktail") && !kinds.contains("beer") { return "Wine" }
            if kinds.contains("beer") && !kinds.contains("cocktail") { return "Beer" }
            return "Drinks"
        }
        if role == .coffee { return "Coffee" }
        if mealLabels.contains(mealLabel) { return mealLabel }
        if cuisines.count == 1 { return cuisines[0].prefix(1).uppercased() + cuisines[0].dropFirst() }
        if role == .dessert { return "Dessert" }
        return "Dinner"
    }

    private static func restaurantIsAnaphora(_ query: String, start: Int) -> Bool {
        let ns = query as NSString
        let from = max(0, start - 24)
        let before = ns.substring(with: NSRange(location: from, length: start - from)).lowercased()
        return before.range(of: #"\b(?:the|that|this|our|near(?:\s+the)?)\s+$"#, options: .regularExpression) != nil
    }

    private static func titleHood(_ value: String) -> String {
        value.split(separator: " ").map { word in
            let text = String(word)
            if text == "u" || text == "id" { return text.uppercased() }
            return text.prefix(1).uppercased() + text.dropFirst()
        }.joined(separator: " ")
    }

    private static func unique(_ values: [String]) -> [String] {
        var seen = Set<String>()
        return values.filter { seen.insert($0).inserted }
    }

    private static func matches(_ query: String, _ pattern: String) -> Bool {
        query.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil
    }
}
