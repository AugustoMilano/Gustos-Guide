import Foundation

public enum ExplorePanelDetent: String, Sendable, Equatable, CaseIterable {
    case peek, medium, large
}

public enum ExploreReturnTab: String, Sendable, Equatable {
    case home, explore, guides, plan
}

/// Shared rules for leaving the map, restoring the camera, and sizing the places panel.
public enum ExploreNavigation {
    public static func tabAfterLeavingMap(previous: ExploreReturnTab) -> ExploreReturnTab {
        previous == .explore ? .home : previous
    }

    public static func shouldFitCityCamera(alreadyFitted: Bool, cityChanged: Bool) -> Bool {
        cityChanged || !alreadyFitted
    }

    /// A fit only counts when the camera actually moved. Empty catalogs must retry after places load.
    public static func cityCameraFitCompleted(fitSucceeded: Bool) -> Bool {
        fitSucceeded
    }

    public static func placesMatchCity(placeCities: [String], city: String) -> Bool {
        !placeCities.isEmpty && placeCities.allSatisfy { $0 == city }
    }

    public static func selectionAfterReturningFromPlace(openedFromList: Bool, selectedID: String?) -> String? {
        openedFromList ? nil : selectedID
    }

    /// Layout changes clear the compact navigation path so the same place can move into the sidebar.
    public static func shouldClearSelectionWhenPathEmpties(openedFromList: Bool, layoutTransition: Bool) -> Bool {
        openedFromList && !layoutTransition
    }

    public static func shouldResetExploreForIncomingLink() -> Bool {
        true
    }

    public static func placesPanelDetentAfterExploreEntry(focusSearch: Bool) -> ExplorePanelDetent {
        focusSearch ? .large : .peek
    }

    /// Search links expand the panel. Clearing a pin or reappearing must not snap that panel shut.
    public static func shouldCollapsePlacesPanel(selectedID: String?, searchActive: Bool) -> Bool {
        selectedID == nil && !searchActive
    }

    public static func mapEdgeBackWidth() -> CGFloat { 24 }

    public static func shouldPresentPlacesPanel(isExploreTab: Bool, pathEmpty: Bool, wideLayout: Bool) -> Bool {
        isExploreTab && pathEmpty && !wideLayout
    }

    public static func panelHeight(
        detent: ExplorePanelDetent,
        containerHeight: CGFloat,
        tabClearance: CGFloat,
        compactHeight: Bool
    ) -> CGFloat {
        let available = max(180, containerHeight - tabClearance)
        switch detent {
        case .peek:
            return min(available, max(148, containerHeight * (compactHeight ? 0.22 : 0.28)))
        case .medium:
            return min(available, max(280, containerHeight * 0.50))
        case .large:
            return max(220, available - 108)
        }
    }

    public static func snappedDetent(
        height: CGFloat,
        containerHeight: CGFloat,
        tabClearance: CGFloat,
        compactHeight: Bool
    ) -> ExplorePanelDetent {
        let options = ExplorePanelDetent.allCases.map { detent in
            (detent, panelHeight(
                detent: detent,
                containerHeight: containerHeight,
                tabClearance: tabClearance,
                compactHeight: compactHeight
            ))
        }
        return options.min { abs($0.1 - height) < abs($1.1 - height) }?.0 ?? .peek
    }

    public static func shouldLeaveMapOnEdgeSwipe(
        startX: CGFloat,
        translationX: CGFloat,
        translationY: CGFloat,
        edgeWidth: CGFloat = mapEdgeBackWidth()
    ) -> Bool {
        startX <= edgeWidth && translationX >= 60 && abs(translationX) > abs(translationY)
    }
}
