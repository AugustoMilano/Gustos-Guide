import Foundation
import Testing
@testable import GustosGuideKit

struct AccountMergeTests {
    @Test func localRowsFillGapsWithoutDroppingRemote() {
        let local = LocalAccount(
            statuses: ["canlis": .togo, "paparepas": .been],
            scores: ["canlis": PersonalScore(bucket: .loved, score: 9.2)],
            notes: ["canlis": "Window table"],
            lists: [CustomList(id: "local-list", title: "Date night", placeIds: ["canlis"])]
        )
        let remote = LocalAccount(
            statuses: ["canlis": .been],
            scores: ["altitude-sky-lounge": PersonalScore(bucket: .liked, score: 7.4)],
            notes: [:],
            lists: [CustomList(id: "remote-list", title: "Date night", placeIds: ["paparepas"], notes: ["paparepas": "Arepas"])]
        )
        let merged = AccountMerge.merge(local: local, remote: remote)
        #expect(merged.statuses["canlis"] == .been)
        #expect(merged.statuses["paparepas"] == .been)
        #expect(merged.scores["canlis"]?.bucket == .loved)
        #expect(merged.scores["altitude-sky-lounge"]?.score == 7.4)
        #expect(merged.notes["canlis"] == "Window table")
        let dateNight = merged.lists.first { $0.title == "Date night" }
        #expect(dateNight?.placeIds.contains("canlis") == true)
        #expect(dateNight?.placeIds.contains("paparepas") == true)
        #expect(dateNight?.notes["paparepas"] == "Arepas")
    }

    @Test func emptyLocalKeepsRemoteAccount() {
        let remote = LocalAccount(statuses: ["canlis": .been])
        let merged = AccountMerge.merge(local: .empty, remote: remote)
        #expect(merged.statuses["canlis"] == .been)
        #expect(merged.lists.isEmpty)
    }

    @Test func clearedLocalStatusDoesNotReturnFromRemote() {
        let local = LocalAccount(clearedStatuses: ["canlis"])
        let remote = LocalAccount(statuses: ["canlis": .been, "paparepas": .togo])
        let merged = AccountMerge.merge(local: local, remote: remote)
        #expect(merged.statuses["canlis"] == nil)
        #expect(merged.statuses["paparepas"] == .togo)
    }
}
