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
        let large = ExploreNavigation.panelHeight(detent: .large, containerHeight: 874, tabClearance: 88, compactHeight: false)
        #expect(peek < 874 * 0.35)
        #expect(large <= 874 - 88 - 108)
        #expect(large > peek)
    }

    @Test func edgeSwipeLeavesTheMapWhenItIsMostlyHorizontal() {
        #expect(ExploreNavigation.shouldLeaveMapOnEdgeSwipe(translationX: 80, translationY: 10))
        #expect(ExploreNavigation.shouldLeaveMapOnEdgeSwipe(translationX: 20, translationY: 4) == false)
        #expect(ExploreNavigation.shouldLeaveMapOnEdgeSwipe(translationX: 80, translationY: 120) == false)
    }
}
