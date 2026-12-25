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

    let client = CatalogClient()
    let location = LocationService()

    func score(for id: String) -> Double? { scores[id] }

    var listedPlaces: [SlimPlace] { places.filter(\.isListed) }

    func bootstrap() async {
        screenshotScreen = ScreenshotLaunch.screen
        if let city = ScreenshotLaunch.city { self.city = city }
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
        city = next
        loading = places.isEmpty
        do {
            try await loadCity(next)
            loading = false
            failed = false
        } catch {
            failed = places.isEmpty
            loading = false
        }
    }

    func loadCity(_ city: CityID) async throws {
        let file = try await client.loadCity(city)
        places = file.places
        guides = file.guides
        regionPlaces = (try? await client.loadRegion(city)) ?? file.places
        scores = await client.allScores()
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
