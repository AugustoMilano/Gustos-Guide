import Foundation
import Testing
@testable import GustosGuideKit

struct ExploreNavigationTests {
    @Test func backFromMapReturnsToTheTabTheReaderCameFrom() {
        #expect(ExploreNavigation.tabAfterLeavingMap(previous: .home) == .home)
        #expect(ExploreNavigation.tabAfterLeavingMap(previous: .guides) == .guides)
        #expect(ExploreNavigation.tabAfterLeavingMap(previous: .plan) == .plan)
        #expect(ExploreNavigation.tabAfterLeavingMap(previous: .explore) == .home)
    }

    @Test func backFromAPlaceKeepsTheMapCamera() {
        #expect(ExploreNavigation.shouldFitCityCamera(alreadyFitted: true, cityChanged: false) == false)
        #expect(ExploreNavigation.shouldFitCityCamera(alreadyFitted: false, cityChanged: false) == true)
        #expect(ExploreNavigation.shouldFitCityCamera(alreadyFitted: true, cityChanged: true) == true)
    }

    @Test func cityCameraFitRetriesUntilPlacesAreReady() {
        #expect(ExploreNavigation.cityCameraFitCompleted(fitSucceeded: false) == false)
        #expect(ExploreNavigation.cityCameraFitCompleted(fitSucceeded: true) == true)
        #expect(ExploreNavigation.placesMatchCity(placeCities: [], city: "seattle") == false)
        #expect(ExploreNavigation.placesMatchCity(placeCities: ["portland"], city: "seattle") == false)
        #expect(ExploreNavigation.placesMatchCity(placeCities: ["seattle", "seattle"], city: "seattle") == true)
    }

    @Test func layoutChangeKeepsAListOpenedPlace() {
        #expect(ExploreNavigation.shouldClearSelectionWhenPathEmpties(openedFromList: true, layoutTransition: true) == false)
        #expect(ExploreNavigation.shouldClearSelectionWhenPathEmpties(openedFromList: true, layoutTransition: false) == true)
        #expect(ExploreNavigation.shouldClearSelectionWhenPathEmpties(openedFromList: false, layoutTransition: false) == false)
    }

    @Test func exploreAndSearchLinksResetRetainedPlaceState() {
        #expect(ExploreNavigation.shouldResetExploreForIncomingLink())
    }

    @Test func searchLinksKeepThePlacesPanelExpanded() {
        #expect(ExploreNavigation.placesPanelDetentAfterExploreEntry(focusSearch: true) == .large)
        #expect(ExploreNavigation.placesPanelDetentAfterExploreEntry(focusSearch: false) == .peek)
        #expect(ExploreNavigation.shouldCollapsePlacesPanel(selectedID: nil, searchActive: true) == false)
        #expect(ExploreNavigation.shouldCollapsePlacesPanel(selectedID: nil, searchActive: false) == true)
        #expect(ExploreNavigation.shouldCollapsePlacesPanel(selectedID: "canlis", searchActive: false) == false)
        #expect(ExploreNavigation.shouldEndSearchEntry(isExploreTab: false))
        #expect(ExploreNavigation.shouldEndSearchEntry(isExploreTab: true) == false)
    }

    @Test func backFromAListOpenedPlaceClearsThePinCard() {
        #expect(ExploreNavigation.selectionAfterReturningFromPlace(openedFromList: true, selectedID: "canlis") == nil)
    }

    @Test func backFromAPinOpenedPlaceKeepsTheSamePin() {
        #expect(ExploreNavigation.selectionAfterReturningFromPlace(openedFromList: false, selectedID: "canlis") == "canlis")
    }

    @Test func placesPanelOnlyShowsOnTheExploreTab() {
        #expect(ExploreNavigation.shouldPresentPlacesPanel(isExploreTab: true, pathEmpty: true, wideLayout: false))
        #expect(ExploreNavigation.shouldPresentPlacesPanel(isExploreTab: false, pathEmpty: true, wideLayout: false) == false)
        #expect(ExploreNavigation.shouldPresentPlacesPanel(isExploreTab: true, pathEmpty: false, wideLayout: false) == false)
        #expect(ExploreNavigation.shouldPresentPlacesPanel(isExploreTab: true, pathEmpty: true, wideLayout: true) == false)
    }

    @Test func panelLeavesRoomForTheTabBar() {
        let peek = ExploreNavigation.panelHeight(detent: .peek, containerHeight: 874, tabClearance: 88, compactHeight: false)
        let large = ExploreNavigation.panelHeight(detent: .large, containerHeight: 874, tabClearance: 88, compactHeight: false, topClearance: 111)
        #expect(peek > 88 + 260)
        #expect(peek < 874 * 0.62)
        #expect(large <= 874 - 111)
        #expect(large > peek)
    }

    @Test func expandedPanelStaysBelowTheMapBackButton() {
        let large = ExploreNavigation.panelHeight(
            detent: .large,
            containerHeight: 874,
            tabClearance: 88,
            compactHeight: false,
            topClearance: 111
        )
        let medium = ExploreNavigation.panelHeight(
            detent: .medium,
            containerHeight: 402,
            tabClearance: 88,
            compactHeight: true,
            topClearance: 72
        )
        #expect(large <= 874 - 111)
        #expect(medium <= 402 - 72)
    }

    @Test func portraitMediumStaysBelowThePeekCeiling() {
        let peek = ExploreNavigation.panelHeight(
            detent: .peek,
            containerHeight: 874,
            tabClearance: 88,
            compactHeight: false,
            topClearance: 111
        )
        let medium = ExploreNavigation.panelHeight(
            detent: .medium,
            containerHeight: 874,
            tabClearance: 88,
            compactHeight: false,
            topClearance: 111
        )
        let large = ExploreNavigation.panelHeight(
            detent: .large,
            containerHeight: 874,
            tabClearance: 88,
            compactHeight: false,
            topClearance: 111
        )
        #expect(medium > peek)
        #expect(medium < large)
        #expect(medium < 600)
    }

    @Test func landscapeDetentsStayDistinct() {
        let peek = ExploreNavigation.panelHeight(
            detent: .peek,
            containerHeight: 402,
            tabClearance: 88,
            compactHeight: true,
            topClearance: 52
        )
        let medium = ExploreNavigation.panelHeight(
            detent: .medium,
            containerHeight: 402,
            tabClearance: 88,
            compactHeight: true,
            topClearance: 52
        )
        let large = ExploreNavigation.panelHeight(
            detent: .large,
            containerHeight: 402,
            tabClearance: 88,
            compactHeight: true,
            topClearance: 52
        )
        #expect(peek < medium)
        #expect(medium < large)
        #expect(large <= 402 - 52)
        #expect(ExploreNavigation.snappedDetent(
            height: large,
            containerHeight: 402,
            tabClearance: 88,
            compactHeight: true,
            topClearance: 52
        ) == .large)
    }

    @Test func peekPanelCoversTheTabBarRegion() {
        let peek = ExploreNavigation.panelHeight(detent: .peek, containerHeight: 874, tabClearance: 88, compactHeight: false)
        #expect(peek >= 874 * 0.40 + 88)
    }
}
