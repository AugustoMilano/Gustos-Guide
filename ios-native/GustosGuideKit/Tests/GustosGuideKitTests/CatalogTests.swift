import Foundation
import Testing
@testable import GustosGuideKit

enum Fixtures {
    static func data(_ name: String) throws -> Data {
        let url = Bundle.module.url(forResource: name, withExtension: nil, subdirectory: "Fixtures")
            ?? Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures")
        guard let url else {
            throw CatalogDecodeError.invalidJSON
        }
        return try Data(contentsOf: url)
    }
}

struct CatalogManifestTests {
    @Test func decodesLiveManifestShape() throws {
        let data = try Fixtures.data("catalog-manifest.json")
        let manifest = try JSONDecoder().decode(CatalogManifest.self, from: data)
        #expect(manifest.schemaVersion == 1)
        #expect(manifest.cities.count == 22)
        #expect(manifest.cities["seattle"]?.places == 469)
        #expect(manifest.detailURLTemplate.contains("/pd/{id}.json"))
        #expect(manifest.guideURLTemplate.contains("/gd/{id}.json"))
        #expect(manifest.indexURL.absoluteString.contains("slim-index"))
    }

    @Test func rejectsUnknownSchema() throws {
        var object = try JSONSerialization.jsonObject(with: Fixtures.data("catalog-manifest.json")) as! [String: Any]
        object["schemaVersion"] = 2
        let data = try JSONSerialization.data(withJSONObject: object)
        let client = CatalogClient()
        do {
            _ = try decodeBlocking(client, data)
            Issue.record("expected unsupported schema")
        } catch let error as CatalogClientError {
            #expect(error == .unsupportedSchema(2))
        }
    }
}

private func decodeBlocking(_ client: CatalogClient, _ data: Data) throws -> CatalogManifest {
    let box = DecodeBox()
    let group = DispatchGroup()
    group.enter()
    Task {
        do {
            box.manifest = try await client.decodeManifest(data)
        } catch {
            box.error = error
        }
        group.leave()
    }
    group.wait()
    if let error = box.error { throw error }
    return box.manifest!
}

private final class DecodeBox: @unchecked Sendable {
    var manifest: CatalogManifest?
    var error: Error?
}

struct SlimTupleTests {
    @Test func decodesSeattleCatalogRows() throws {
        let file = try SlimCatalogDecoder.decodeCityFile(Fixtures.data("slim-city-seattle.json"))
        #expect(file.places.count == 469)
        #expect(file.guides.count == 51)
        let altitude = try #require(file.places.first { $0.id == "altitude-sky-lounge" })
        #expect(altitude.name == "ALTITUDE Sky Lounge")
        #expect(altitude.city == .seattle)
        #expect(altitude.cuisine == ["Cocktails"])
        #expect(altitude.perfectFor.contains("Late Night"))
        #expect(altitude.price == 3)
        #expect(altitude.photo.isIllustration)
        #expect(!altitude.periods.isEmpty)
        let tagged = try #require(file.places.first { $0.id == "toulouse-petit" })
        #expect(tagged.cuisine.contains("Cajun"))
        #expect(tagged.cuisine.contains("Creole"))
        let canlis = try #require(file.places.first { $0.id == "canlis" })
        #expect(canlis.photo.source == .wikimedia || canlis.photo.source == .gusto)
        #expect(canlis.photo.url?.contains("/photos/") == true)
        #expect(file.guides.first?.slug == "pike-place")
        #expect(GuideFormat.photoURL("/photos/guide-pike-place.jpg")?.absoluteString == "https://gustosguide.com/photos/guide-pike-place.720.webp")
        #expect(GuideFormat.photoURL("/photos/guide-pike-place.jpg", width: 1600)?.absoluteString == "https://gustosguide.com/photos/guide-pike-place.1600.webp")
        #expect(GuideFormat.photoFallbacks("/photos/guide-pike-place.jpg").first?.absoluteString == "https://gustosguide.com/photos/guide-pike-place.1600.webp")
    }

    @Test func decodesPlaceAndGuideDetail() throws {
        let place = try JSONDecoder().decode(PlaceDetailFile.self, from: Fixtures.data("pd-canlis.json")).place
        #expect(place.id == "canlis")
        #expect(place.muid == "1760840351091521599")
        #expect(place.blurb.contains("Lake Union") || place.blurb.contains("celebrations"))
        let photo = try #require(place.photos.first { $0.url != nil })
        #expect(!photo.credit.isEmpty)
        #expect(photo.license != nil || photo.creditUrl != nil)
        let guide = try JSONDecoder().decode(GuideDetailFile.self, from: Fixtures.data("gd-pike-place.json")).guide
        #expect(guide.slug == "pike-place")
        #expect(guide.entries.count == 22)
        #expect(guide.entries.first?.placeId == "the-pink-door")
    }
}
