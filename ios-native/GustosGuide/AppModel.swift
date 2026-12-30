import Foundation
import GustosGuideKit
import SwiftUI

@MainActor
@Observable
final class AppModel {
    var city: CityID = .seattle
    var places: [SlimPlace] = []
    var guides: [GuideSummary] = []
    var regionPlaces: [SlimPlace] = []
    var scores: [String: Double] = HouseScoreFallback.scores
    var loading = true
    var failed = false
    var selectedTab: AppTab = .home
    var previousTab: AppTab = .home
    var pendingPlaceID: String?
    var pendingGuideSlug: String?
    var pendingExploreSearch = false
    var exploreEntrySerial = 0
    var pendingLink: GuideLink?
    var screenshotScreen: String?
    var catalogRevision = 0
    var planTitle = PlanMyNightEngine.planTitle()
    private var planDayPart = PlanMyNightEngine.dayPart()

    let client = CatalogClient()
    let location = LocationService()
    let account = AccountStore()
    private var loadGeneration = 0
    /// City whose catalog is currently on screen. A failed switch restores this, not an in-flight choice.
    private var loadedCity: CityID = .seattle
    private var didBootstrap = false
    private var refreshing = false
    private var pendingRefresh = false
    var pendingAuthURL: URL?

    func score(for id: String) -> Double? { scores[id] }

    func rememberTabChange(from old: AppTab, to new: AppTab) {
        guard old != new else { return }
        previousTab = old
    }

    func openExplore(focusSearch: Bool = false) {
        if selectedTab != .explore {
            previousTab = selectedTab
        }
        pendingExploreSearch = focusSearch
        exploreEntrySerial += 1
        selectedTab = .explore
    }

    func leaveExplore() {
        let next = ExploreNavigation.tabAfterLeavingMap(previous: previousTab.returnTab)
        selectedTab = AppTab(returnTab: next)
    }

    func refreshPlanDayPart(now: Date = Date()) {
        let part = PlanMyNightEngine.dayPart(now: now)
        guard part != planDayPart else { return }
        planDayPart = part
        planTitle = PlanMyNightEngine.planTitle(now: now)
    }

    var listedPlaces: [SlimPlace] { places.filter(\.isListed) }

    func bootstrap() async {
        screenshotScreen = ScreenshotLaunch.screen
        if let city = ScreenshotLaunch.city {
            self.city = city
            loadedCity = city
        }
        loading = true
        failed = false
        await account.bootstrap()
        if await applyCachedCatalog(city) {
            loading = false
            applyScreenshotRoute()
            didBootstrap = true
            await applyPendingLink()
            await refreshCatalogInBackground()
            return
        }
        do {
            _ = try await client.loadManifest()
            await client.loadHouseScores()
            scores = await client.allScores()
            try await loadCity(city)
            loading = false
            applyScreenshotRoute()
        } catch {
            failed = places.isEmpty
            loading = false
        }
        didBootstrap = true
        await applyPendingLink()
    }

    func handleOpenURL(_ url: URL) {
        if url.scheme?.lowercased() == "gustosguide", url.host == "auth" {
            pendingAuthURL = url
            Task { await account.finishPKCE(url: url) }
            return
        }
        guard let link = GuideLinkParser.parse(url) else { return }
        pendingLink = link
        Task { await applyPendingLink() }
    }

    func applyPendingLink() async {
        guard didBootstrap, let link = pendingLink else { return }
        pendingLink = nil
        switch link {
        case .home(let city):
            if let city, city != self.city {
                await switchCity(city)
            }
            selectedTab = .home
        case .explore(let city):
            if let city, city != self.city {
                await switchCity(city)
            }
            openExplore()
        case .search(let city):
            if let city, city != self.city {
                await switchCity(city)
            }
            openExplore(focusSearch: true)
        case .guides(let city):
            if let city, city != self.city {
                await switchCity(city)
            }
            selectedTab = .guides
        case .place(let id, let city):
            if let city, city != self.city {
                await switchCity(city)
            } else if place(id: id) == nil, let found = await cityContainingPlace(id) {
                if found != self.city { await switchCity(found) }
            }
            selectedTab = .home
            pendingPlaceID = id
        case .guide(let slug, let city):
            if let city, city != self.city {
                await switchCity(city)
            } else if !guides.contains(where: { $0.slug == slug }), let found = await cityContainingGuide(slug) {
                if found != self.city { await switchCity(found) }
            }
            selectedTab = .guides
            pendingGuideSlug = slug
        }
    }

    private func cityContainingPlace(_ id: String) async -> CityID? {
        if let hit = regionPlaces.first(where: { $0.id == id }) { return hit.city }
        for candidate in CityID.catalogOrder {
            if let file = try? await client.loadCity(candidate), file.places.contains(where: { $0.id == id }) {
                return candidate
            }
        }
        return nil
    }

    private func cityContainingGuide(_ slug: String) async -> CityID? {
        for candidate in CityID.catalogOrder {
            if let file = try? await client.loadCity(candidate), file.guides.contains(where: { $0.slug == slug }) {
                return candidate
            }
        }
        return nil
    }

    func switchCity(_ next: CityID) async {
        loadGeneration += 1
        let generation = loadGeneration
        city = next
        loading = true
        failed = false
        if await applyCachedCatalog(next) {
            guard generation == loadGeneration else { return }
            loading = false
            await refreshCatalogInBackground(generation: generation)
            return
        }
        do {
            try await loadCity(next, generation: generation)
            guard generation == loadGeneration else { return }
            loading = false
        } catch {
            guard generation == loadGeneration else { return }
            city = loadedCity
            let showingLoaded = !places.isEmpty && places.allSatisfy { $0.city == loadedCity }
            if !showingLoaded {
                try? await loadCity(loadedCity, generation: generation)
            }
            guard generation == loadGeneration else { return }
            failed = places.isEmpty
            loading = false
        }
    }

    func loadCity(_ city: CityID, generation: Int? = nil, force: Bool = false) async throws {
        let file = try await client.loadCity(city, force: force)
        let region = (try? await client.loadRegion(city, force: force)) ?? file.places
        let nextScores = await client.allScores()
        if let generation, generation != loadGeneration { return }
        places = file.places
        guides = file.guides
        regionPlaces = region
        scores = nextScores
        loadedCity = city
        catalogRevision += 1
    }

    /// Silent refresh after a disk restore. Failures keep the cached catalog on screen.
    func refreshCatalogInBackground(generation: Int? = nil) async {
        guard didBootstrap else { return }
        let expected = generation ?? loadGeneration
        if refreshing {
            pendingRefresh = true
            return
        }
        refreshing = true
        do {
            _ = try await client.loadManifest(force: true)
            await client.loadHouseScores()
            if expected == loadGeneration {
                try await loadCity(city, generation: expected, force: true)
                failed = false
            }
        } catch {
            if places.isEmpty { failed = true }
        }
        refreshing = false
        if pendingRefresh || expected != loadGeneration {
            pendingRefresh = false
            await refreshCatalogInBackground()
        }
    }

    @discardableResult
    private func applyCachedCatalog(_ city: CityID) async -> Bool {
        guard let restored = await client.restoreCachedCatalog(for: city) else { return false }
        places = restored.city.places
        guides = restored.city.guides
        regionPlaces = restored.regionPlaces
        scores = restored.scores
        loadedCity = city
        catalogRevision += 1
        failed = false
        return true
    }

    func place(id: String) -> SlimPlace? {
        places.first { $0.id == id } ?? regionPlaces.first { $0.id == id }
    }

    private func applyScreenshotRoute() {
        switch screenshotScreen {
        case "explore":
            openExplore()
        case "guides":
            selectedTab = .guides
        case "plan":
            selectedTab = .plan
        case "place":
            selectedTab = .home
            pendingPlaceID = listedPlaces.first { $0.photo.url != nil }?.id ?? listedPlaces.first?.id
        case "explore-place":
            openExplore()
            pendingPlaceID = listedPlaces.first { $0.photo.url != nil }?.id ?? listedPlaces.first?.id
        case "guide":
            selectedTab = .guides
            pendingGuideSlug = guides.first?.slug
        default:
            selectedTab = .home
        }
    }
}

enum AppTab: Hashable {
    case home, explore, guides, plan

    var returnTab: ExploreReturnTab {
        switch self {
        case .home: .home
        case .explore: .explore
        case .guides: .guides
        case .plan: .plan
        }
    }

    init(returnTab: ExploreReturnTab) {
        switch returnTab {
        case .home: self = .home
        case .explore: self = .explore
        case .guides: self = .guides
        case .plan: self = .plan
        }
    }
}

enum ScreenshotLaunch {
    static var screen: String? {
        let args = ProcessInfo.processInfo.arguments
        if let index = args.firstIndex(of: "-screenshot"), args.indices.contains(index + 1) {
            return args[index + 1]
        }
        return UserDefaults.standard.string(forKey: "screenshot")
    }

    static var city: CityID? {
        let args = ProcessInfo.processInfo.arguments
        if let index = args.firstIndex(of: "-city"), args.indices.contains(index + 1) {
            return CityID(rawValue: args[index + 1])
        }
        return nil
    }

    static var planQuery: String? {
        let args = ProcessInfo.processInfo.arguments
        if let index = args.firstIndex(of: "-plan"), args.indices.contains(index + 1) {
            return args[index + 1]
        }
        return screen == "plan" ? PlanMyNightEngine.dateNightPrompt : nil
    }
}
