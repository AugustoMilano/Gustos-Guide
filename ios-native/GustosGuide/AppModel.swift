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
    var pendingPlaceID: String?
    var pendingGuideSlug: String?
    var screenshotScreen: String?
    var catalogRevision = 0
    var planTitle = PlanMyNightEngine.planTitle()
    private var planDayPart = PlanMyNightEngine.dayPart()

    let client = CatalogClient()
    let location = LocationService()
    private var loadGeneration = 0
    /// City whose catalog is currently on screen. A failed switch restores this, not an in-flight choice.
    private var loadedCity: CityID = .seattle

    func score(for id: String) -> Double? { scores[id] }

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
    }

    func switchCity(_ next: CityID) async {
        loadGeneration += 1
        let generation = loadGeneration
        city = next
        loading = true
        failed = false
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

    func loadCity(_ city: CityID, generation: Int? = nil) async throws {
        let file = try await client.loadCity(city)
        let region = (try? await client.loadRegion(city)) ?? file.places
        let nextScores = await client.allScores()
        if let generation, generation != loadGeneration { return }
        places = file.places
        guides = file.guides
        regionPlaces = region
        scores = nextScores
        loadedCity = city
        catalogRevision += 1
    }

    func place(id: String) -> SlimPlace? {
        places.first { $0.id == id } ?? regionPlaces.first { $0.id == id }
    }

    private func applyScreenshotRoute() {
        switch screenshotScreen {
        case "explore":
            selectedTab = .explore
        case "guides":
            selectedTab = .guides
        case "plan":
            selectedTab = .plan
        case "place":
            selectedTab = .home
            pendingPlaceID = listedPlaces.first { $0.photo.url != nil }?.id ?? listedPlaces.first?.id
        case "explore-place":
            selectedTab = .explore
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
