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

    /// Search links expand the panel only while that search entry is active.
    public static func shouldCollapsePlacesPanel(selectedID: String?, searchActive: Bool) -> Bool {
        selectedID == nil && !searchActive
    }

    /// Leaving Explore ends a search-link entry so the next visit can show the map again.
    public static func shouldEndSearchEntry(isExploreTab: Bool) -> Bool {
        !isExploreTab
    }

    public static func shouldPresentPlacesPanel(isExploreTab: Bool, pathEmpty: Bool, wideLayout: Bool) -> Bool {
        isExploreTab && pathEmpty && !wideLayout
    }

    public static func panelHeight(
        detent: ExplorePanelDetent,
        containerHeight: CGFloat,
        tabClearance: CGFloat,
        compactHeight: Bool
    ) -> CGFloat {
        // Panel height is measured to the bottom of the screen. The tab bar floats over
        // that background, so the height includes tabClearance instead of leaving a gap.
        let screen = max(containerHeight, tabClearance + 180)
        switch detent {
        case .peek:
            let visible = max(280, screen * (compactHeight ? 0.34 : 0.40))
            return min(screen - 96, visible + tabClearance)
        case .medium:
            let visible = max(360, screen * 0.52)
            return min(screen - 72, visible + tabClearance)
        case .large:
            return max(280, screen - 96)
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
}
