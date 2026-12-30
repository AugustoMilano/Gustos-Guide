import Foundation
import Testing
@testable import GustosGuideKit

struct GuideLinkTests {
    @Test func parsesPathAndHashPlaceURLs() throws {
        let path = try #require(URL(string: "https://gustosguide.com/eastside/place/paparepas"))
        #expect(GuideLinkParser.parse(path) == .place(id: "paparepas", city: .eastside))

        let hash = try #require(URL(string: "https://gustosguide.com/#/seattle/place/canlis"))
        #expect(GuideLinkParser.parse(hash) == .place(id: "canlis", city: .seattle))

        let legacy = try #require(URL(string: "https://gustosguide.com/#/place/canlis"))
        #expect(GuideLinkParser.parse(legacy) == .place(id: "canlis", city: nil))
    }

    @Test func parsesGuideAndShareURLs() throws {
        let guide = try #require(URL(string: "https://gustosguide.com/seattle/guide/pike-place"))
        #expect(GuideLinkParser.parse(guide) == .guide(slug: "pike-place", city: .seattle))

        let hashGuide = try #require(URL(string: "https://www.gustosguide.com/#/guide/pike-place"))
        #expect(GuideLinkParser.parse(hashGuide) == .guide(slug: "pike-place", city: nil))

        let share = try #require(URL(string: "https://gustosguide.com/share/place/canlis/"))
        #expect(GuideLinkParser.parse(share) == .place(id: "canlis", city: nil))
    }

    @Test func parsesCityHomeAndCustomScheme() throws {
        let home = try #require(URL(string: "https://gustosguide.com/bainbridge"))
        #expect(GuideLinkParser.parse(home) == .home(.bainbridge))

        let custom = try #require(URL(string: "gustosguide://open#/eastside/place/paparepas"))
        #expect(GuideLinkParser.parse(custom) == .place(id: "paparepas", city: .eastside))
    }

    @Test func ignoresForeignHosts() throws {
        let other = try #require(URL(string: "https://example.com/seattle/place/canlis"))
        #expect(GuideLinkParser.parse(other) == nil)
    }

    @Test func parsesExploreSearchAndGuidesIndexURLs() throws {
        let explore = try #require(URL(string: "https://gustosguide.com/seattle/explore"))
        #expect(GuideLinkParser.parse(explore) == .explore(.seattle))

        let search = try #require(URL(string: "https://gustosguide.com/#/eastside/search"))
        #expect(GuideLinkParser.parse(search) == .search(.eastside))

        let guides = try #require(URL(string: "https://www.gustosguide.com/guides"))
        #expect(GuideLinkParser.parse(guides) == .guides(nil))
    }
}
