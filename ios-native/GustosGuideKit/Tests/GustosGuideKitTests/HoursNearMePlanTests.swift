import Foundation
import Testing
@testable import GustosGuideKit

struct HoursEngineTests {
    let tue10amPT = ISO8601DateFormatter().date(from: "2026-12-01T18:00:00Z")!
    let sat11pmPT = ISO8601DateFormatter().date(from: "2026-12-06T07:00:00Z")!
    let sun3amPT = ISO8601DateFormatter().date(from: "2026-12-06T11:00:00Z")!
    let sun1amPT = ISO8601DateFormatter().date(from: "2026-12-06T09:00:00Z")!

    let lunch = [HoursPeriod(days: [1, 2, 3, 4, 5], start: 11 * 60, end: 15 * 60)]
    let cafe = [HoursPeriod(days: [0, 1, 2, 3, 4, 5, 6], start: 7 * 60, end: 17 * 60)]
    let bar = [HoursPeriod(days: [5, 6], start: 18 * 60, end: 2 * 60)]
    let barSplit = [
        HoursPeriod(days: [5, 6], start: 18 * 60, end: 1440),
        HoursPeriod(days: [6, 0], start: 0, end: 2 * 60),
    ]

    @Test func cityZonesMatchWeb() {
        for city in ["seattle", "eastside", "bainbridge", "la", "santamonica", "beverlyhills", "malibu", "sf", "eastbay", "peninsula", "northbay", "sandiego", "portland", "pullman", "moscow"] {
            #expect(HoursEngine.placeZone(city) == "America/Los_Angeles")
        }
        #expect(HoursEngine.placeZone("vancouver") == "America/Vancouver")
        #expect(HoursEngine.placeZone("nyc") == "America/New_York")
        #expect(HoursEngine.placeZone("denver") == "America/Denver")
        #expect(HoursEngine.placeZone("chicago") == "America/Chicago")
        #expect(HoursEngine.placeZone("nashville") == "America/Chicago")
        #expect(HoursEngine.placeZone("boston") == "America/New_York")
        #expect(HoursEngine.placeZone("cambridge") == "America/New_York")
        #expect(HoursEngine.cityZones.count == 22)
    }

    @Test func zonedClockReadsPacificAndEastern() {
        #expect(HoursEngine.zonedClock(zone: "America/Los_Angeles", now: tue10amPT) == ZonedClock(day: 2, mins: 600))
        #expect(HoursEngine.zonedClock(zone: "America/New_York", now: tue10amPT) == ZonedClock(day: 2, mins: 780))
        #expect(HoursEngine.zonedClock(zone: "America/Los_Angeles", now: sun3amPT) == ZonedClock(day: 0, mins: 180))
    }

    @Test func overnightAndTimezoneRules() {
        #expect(HoursEngine.isOpenAt(cafe, day: 2, mins: 600))
        #expect(!HoursEngine.isOpenAt(lunch, day: 2, mins: 600))
        #expect(HoursEngine.hoursPhraseAt(lunch, day: 2, mins: 600) == "Closed · opens 11am")
        #expect(HoursEngine.isPlaceOpen(periods: lunch, city: .nyc, now: tue10amPT))
        #expect(!HoursEngine.isPlaceOpen(periods: lunch, city: .seattle, now: tue10amPT))
        #expect(HoursEngine.isOpenAt(bar, day: 6, mins: 23 * 60))
        #expect(HoursEngine.isOpenAt(barSplit, day: 6, mins: 23 * 60))
        #expect(HoursEngine.hoursPhraseAt(bar, day: 6, mins: 23 * 60) == "Open now · until 2am")
        #expect(HoursEngine.isOpenAt(bar, day: 0, mins: 60))
        #expect(!HoursEngine.isOpenAt(bar, day: 0, mins: 180))
        #expect(!HoursEngine.hasHours([]))
        #expect(HoursEngine.hoursPhraseAt([], day: 2, mins: 600) == nil)
    }

    @Test func closesSoonWhenLessThanFortyFiveMinutesRemain() {
        let place = SlimPlace(
            id: "cafe",
            name: "Cafe",
            neighborhood: "Capitol Hill",
            lat: 47.62,
            lng: -122.32,
            periods: cafe
        )
        // Cafe closes at 5pm. 4:20pm PT on Tuesday 2026-12-01 is 00:20 UTC Dec 2.
        let soon = ISO8601DateFormatter().date(from: "2026-12-02T00:20:00Z")!
        let line = HoursEngine.displayLine(for: place, now: soon)
        #expect(line?.contains("Closes soon") == true)
    }
}

struct NearMeEngineTests {
    @Test func seattleDoesNotJumpToRedmond() {
        let seattlePins = [
            Spot(lat: 47.6062, lng: -122.3321),
            Spot(lat: 47.6205, lng: -122.3493),
            Spot(lat: 47.6615, lng: -122.3344),
        ]
        let redmond = Spot(lat: 47.6740, lng: -122.1215)
        #expect(!NearMeEngine.shouldFocusNearMe(spot: redmond, places: seattlePins))
        #expect(!NearMeEngine.isFarFromCity(spot: redmond, places: seattlePins) || NearMeEngine.distanceKm(redmond, seattlePins[0]) < 80)
        let downtown = Spot(lat: 47.6090, lng: -122.3350)
        #expect(NearMeEngine.shouldFocusNearMe(spot: downtown, places: seattlePins))
    }

    @Test func closestCityPicksTheNearestCatalog() {
        let cities: [(city: CityID, places: [Spot])] = [
            (.seattle, [Spot(lat: 47.6062, lng: -122.3321)]),
            (.eastside, [Spot(lat: 47.6104, lng: -122.2007)]),
            (.sf, [Spot(lat: 37.7955, lng: -122.3937)]),
        ]
        #expect(NearMeEngine.closestCity(spot: Spot(lat: 47.6205, lng: -122.3493), cities: cities)?.city == .seattle)
        #expect(NearMeEngine.closestCity(spot: Spot(lat: 47.6104, lng: -122.2007), cities: cities)?.city == .eastside)
        #expect(NearMeEngine.closestCity(spot: Spot(lat: 41.8781, lng: -87.6298), cities: cities) == nil)
    }

    @Test func searchThisAreaStaysInsideTheCity() {
        let seattle = [Spot(lat: 47.61, lng: -122.33)]
        let eastsideBox = AreaBox(south: 47.60, north: 47.63, west: -122.22, east: -122.18)
        #expect(!ExploreArea.areaFitsCity(eastsideBox, places: seattle))
        let seattleBox = AreaBox(south: 47.60, north: 47.63, west: -122.36, east: -122.30)
        #expect(ExploreArea.areaFitsCity(seattleBox, places: seattle))
    }
}

struct PlanMyNightTests {
    @Test func seattleDateNightIsDrinksDinnerIceCream() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let result = PlanMyNightEngine.planNight(
            query: PlanMyNightEngine.dateNightPrompt,
            city: .seattle,
            places: seattle.places,
            guides: seattle.guides
        )
        #expect(result.mode == "itinerary")
        #expect(result.picks.map(\.role) == [.drinks, .meal, .dessert])
        #expect(result.picks.map(\.label) == ["Drinks", "Dinner", "Ice cream"])
        #expect(result.picks.count == 3)
        #expect(result.legs.count == 2)
        #expect(result.picks[0].place.id != "alibi-room")
        #expect(RestaurantFilter.isRestaurant(result.picks[1].place))
        let dessertBlob = "\(result.picks[2].place.cuisine.joined(separator: " ")) \(result.picks[2].place.placeType)".lowercased()
        #expect(dessertBlob.contains("ice cream") || dessertBlob.contains("gelato"))
        for pick in result.picks {
            #expect(pick.place.city == .seattle)
        }
    }

    @Test func eastsideDateNightIsHonestAboutIceCream() throws {
        let eastside = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-eastside.json"))
        let result = PlanMyNightEngine.planNight(
            query: PlanMyNightEngine.dateNightPrompt,
            city: .eastside,
            places: eastside.places,
            guides: eastside.guides
        )
        #expect(result.gaps.contains { $0.localizedCaseInsensitiveContains("ice cream") || $0.localizedCaseInsensitiveContains("gelato") })
        for pick in result.picks {
            #expect(pick.place.city == .eastside)
        }
    }

    @Test func unmatchedCravingSaysSo() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let result = PlanMyNightEngine.planNight(
            query: "martian brine tartare",
            city: .seattle,
            places: seattle.places,
            guides: seattle.guides
        )
        #expect(result.picks.isEmpty)
        #expect(result.summary.contains("Nothing in Seattle fits"))
    }

    @Test func promptChipsMakeARealPlan() throws {
        let night = ISO8601DateFormatter().date(from: "2026-12-02T04:00:00Z")!
        let morning = ISO8601DateFormatter().date(from: "2026-12-01T17:00:00Z")!
        let afternoon = ISO8601DateFormatter().date(from: "2026-12-01T22:00:00Z")!
        for (city, fixture) in [(CityID.seattle, "slim-city-seattle.json"), (.eastside, "slim-city-eastside.json")] {
            let file = try SlimCatalogDecoder.decodeCityFile(Fixtures.data(fixture))
            for now in [morning, afternoon, night] {
                let chips = PlanMyNightEngine.examples(city: city, places: file.places, guides: file.guides, now: now)
                #expect(chips.count >= 6)
                #expect(chips.count <= 7)
                #expect(Set(chips.map(\.label)).count == chips.count)
            }
            let chips = PlanMyNightEngine.examples(city: city, places: file.places, guides: file.guides, now: night)
            #expect(chips.count >= 6)
            #expect(chips.count <= 7)
            #expect(Set(chips.map(\.label)).count == chips.count)
            let mismatched = PlanMyNightEngine.examples(city: city == .seattle ? .eastside : .seattle, places: file.places, guides: file.guides, now: night)
            #expect(!mismatched.isEmpty)
            for chip in chips {
                let result = PlanMyNightEngine.planNight(
                    query: chip.query,
                    city: city,
                    places: file.places,
                    guides: file.guides,
                    now: night
                )
                #expect(!result.picks.isEmpty, "\(city.rawValue) chip \(chip.label) produced no places")
                for pick in result.picks {
                    #expect(pick.place.city == city)
                }
            }
        }
    }

    @Test func cheapEatsSkipAlibiRoom() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let result = PlanMyNightEngine.planNight(
            query: "cheap eats",
            city: .seattle,
            places: seattle.places,
            guides: seattle.guides
        )
        #expect(!result.picks.isEmpty)
        #expect(!result.picks.contains { $0.place.id == "alibi-room" })
        for pick in result.picks {
            #expect(pick.place.price == 1)
        }
    }
}

struct PriceFilterTests {
    @Test func unpricedPlacesStayHiddenUntilTheUnpricedToggleIsOn() {
        let priced = SlimPlace(id: "priced", name: "Priced", neighborhood: "Capitol Hill", lat: 47.62, lng: -122.32, price: 2)
        let unpriced = SlimPlace(id: "unpriced", name: "Unpriced", neighborhood: "Capitol Hill", lat: 47.62, lng: -122.32)
        #expect(SearchEngine.matchesPrice(priced, choice: PriceChoice(prices: [2])))
        #expect(!SearchEngine.matchesPrice(unpriced, choice: PriceChoice(prices: [2])))
        #expect(SearchEngine.matchesPrice(unpriced, choice: PriceChoice(prices: [2], unknown: true)))
        #expect(SearchEngine.matchesPrice(unpriced, choice: PriceChoice()))
    }
}

struct CatalogCacheTests {
    @Test func latestCityFileSurvivesAManifestShaChange() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let cache = CatalogCache(root: root)
        let old = Data("old-city".utf8)
        try await cache.write(old, key: "city-seattle", sha256: "aaa")
        try await cache.write(old, key: "city-seattle-last-good", sha256: nil)
        let missingNew = await cache.read(key: "city-seattle", sha256: "bbb")
        #expect(missingNew == nil)
        let latest = await cache.readLatest(key: "city-seattle")
        #expect(latest == old)
        let lastGood = await cache.read(key: "city-seattle-last-good", sha256: nil)
        #expect(lastGood == old)
    }

    @Test func latestLookupDoesNotReturnASiblingPlace() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let cache = CatalogCache(root: root)
        try await cache.write(Data("canlis".utf8), key: "pd-canlis", sha256: nil)
        try await cache.write(Data("other".utf8), key: "pd-canlis-annex", sha256: nil)
        let latest = await cache.readLatest(key: "pd-canlis")
        #expect(latest == Data("canlis".utf8))
        #expect(CatalogCache.belongs("pd-canlis.json", to: "pd-canlis"))
        #expect(!CatalogCache.belongs("pd-canlis-annex.json", to: "pd-canlis"))
    }
}

struct ScoreFormatTests {
    @Test func gustoScoreAlwaysOneDecimal() {
        #expect(GuideFormat.houseScore(8.4) == "8.4")
        #expect(GuideFormat.houseScore(9) == "9.0")
        #expect(GuideFormat.yelpLine(PublicRating(value: 3.8, count: 12)) == nil)
        #expect(GuideFormat.yelpLine(PublicRating(value: 3.9, count: 12))?.contains("Yelp") == true)
    }
}
