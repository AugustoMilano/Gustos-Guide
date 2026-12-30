import Foundation
import Testing
@testable import GustosGuideKit

final class OfflineURLProtocol: URLProtocol, @unchecked Sendable {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
    }
    override func stopLoading() {}
}

private func offlineSession() -> URLSession {
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [OfflineURLProtocol.self]
    return URLSession(configuration: config)
}

private func seedCatalog(at root: URL) async throws -> CatalogCache {
    let cache = CatalogCache(root: root)
    try await cache.writeManifest(Fixtures.data("catalog-manifest.json"))
    try await cache.write(Fixtures.data("slim-city-seattle.json"), key: "city-seattle-last-good", sha256: nil)
    try await cache.write(Fixtures.data("slim-city-eastside.json"), key: "city-eastside-last-good", sha256: nil)
    return cache
}

struct CatalogOfflineTests {
    @Test func restoreCachedCatalogOpensWithoutNetwork() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let cache = try await seedCatalog(at: root)
        let client = CatalogClient(session: offlineSession(), cache: cache)
        let restored = try #require(await client.restoreCachedCatalog(for: .seattle))
        #expect(restored.city.places.contains { $0.id == "canlis" })
        #expect(restored.regionPlaces.contains { $0.id == "paparepas" })
        #expect(await client.currentManifest()?.cities["seattle"] != nil)
    }

    @Test func loadManifestAndCityStayUsableOffline() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let cache = try await seedCatalog(at: root)
        let client = CatalogClient(session: offlineSession(), cache: cache)
        let manifest = try await client.loadManifest()
        #expect(manifest.cities["eastside"] != nil)
        let seattle = try await client.loadCity(.seattle)
        #expect(seattle.places.contains { $0.id == "canlis" })
        let eastside = try await client.loadCity(.eastside)
        #expect(eastside.places.contains { $0.id == "paparepas" })
        let forced = try await client.loadCity(.seattle, force: true)
        #expect(forced.places.contains { $0.id == "canlis" })
    }

    @Test func emptyCacheDoesNotRestore() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let client = CatalogClient(session: offlineSession(), cache: CatalogCache(root: root))
        let restored = await client.restoreCachedCatalog(for: .seattle)
        #expect(restored == nil)
    }
}
