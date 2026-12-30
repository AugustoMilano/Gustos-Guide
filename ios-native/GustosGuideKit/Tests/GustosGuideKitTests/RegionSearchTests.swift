import Foundation
import Testing
@testable import GustosGuideKit

struct RegionSearchTests {
    @Test func seattleSearchFindsPaparepasOnTheEastside() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let eastside = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-eastside.json"))
        let hits = SearchEngine.regionSearch(
            city: .seattle,
            currentPlaces: seattle.places,
            regionPlaces: seattle.places + eastside.places,
            filters: ExploreFilters(query: "Paparepas")
        )
        let match = try #require(hits.first { $0.place.id == "paparepas" })
        #expect(match.place.city == .eastside)
        #expect(match.areaLabel == "Eastside")
        #expect(hits.allSatisfy { $0.place.city == .seattle || $0.areaLabel != nil })
        if let firstSibling = hits.firstIndex(where: { $0.areaLabel != nil }),
           let lastCurrent = hits.lastIndex(where: { $0.areaLabel == nil }) {
            #expect(lastCurrent < firstSibling)
        }
    }

    @Test func currentGuideMatchesStayAheadOfSiblings() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let eastside = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-eastside.json"))
        let hits = SearchEngine.regionSearch(
            city: .seattle,
            currentPlaces: seattle.places,
            regionPlaces: seattle.places + eastside.places,
            filters: ExploreFilters(query: "pizza")
        )
        #expect(hits.contains { $0.place.city == .seattle && $0.areaLabel == nil })
        #expect(hits.contains { $0.place.city == .eastside && $0.areaLabel == "Eastside" })
        let firstSibling = try #require(hits.firstIndex { $0.areaLabel != nil })
        #expect(hits[..<firstSibling].allSatisfy { $0.place.city == .seattle && $0.areaLabel == nil })
        #expect(hits[firstSibling...].allSatisfy { $0.place.city != .seattle && $0.areaLabel != nil })
    }

    @Test func emptyQueryDoesNotMixSiblingGuides() throws {
        let seattle = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        let eastside = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-eastside.json"))
        let hits = SearchEngine.regionSearch(
            city: .seattle,
            currentPlaces: seattle.places,
            regionPlaces: seattle.places + eastside.places,
            filters: ExploreFilters()
        )
        #expect(!hits.isEmpty)
        #expect(hits.allSatisfy { $0.place.city == .seattle && $0.areaLabel == nil })
        #expect(!hits.contains { $0.place.id == "paparepas" })
    }

    @Test func seattleRegionIncludesBainbridge() {
        #expect(RegionID.seattle.areas.contains(.bainbridge))
        #expect(CityID.bainbridge.region == .seattle)
        #expect(CityID.bainbridge.name == "Bainbridge Island")
    }
}
