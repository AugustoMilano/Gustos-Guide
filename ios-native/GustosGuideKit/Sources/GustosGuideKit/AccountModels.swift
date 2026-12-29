import Foundation

public enum VisitStatus: String, Codable, Sendable, Hashable {
    case togo
    case been
}

public enum RankBucket: String, Codable, Sendable, Hashable, CaseIterable {
    case loved, liked, fine, didnt

    public var label: String {
        switch self {
        case .loved: "Loved"
        case .liked: "Liked"
        case .fine: "Fine"
        case .didnt: "Didn't"
        }
    }

    public var defaultScore: Double {
        switch self {
        case .loved: 9.0
        case .liked: 7.5
        case .fine: 6.0
        case .didnt: 3.5
        }
    }
}

public struct PersonalScore: Codable, Sendable, Hashable {
    public var bucket: RankBucket
    public var score: Double

    public init(bucket: RankBucket, score: Double) {
        self.bucket = bucket
        self.score = score
    }
}

public struct CustomList: Codable, Sendable, Hashable, Identifiable {
    public var id: String
    public var title: String
    public var placeIds: [String]
    public var notes: [String: String]
    public var visibility: String

    public init(
        id: String = UUID().uuidString.lowercased(),
        title: String,
        placeIds: [String] = [],
        notes: [String: String] = [:],
        visibility: String = "private"
    ) {
        self.id = id
        self.title = title
        self.placeIds = placeIds
        self.notes = notes
        self.visibility = visibility
    }
}

public struct LocalAccount: Codable, Sendable, Hashable {
    public var statuses: [String: VisitStatus]
    public var scores: [String: PersonalScore]
    public var notes: [String: String]
    public var lists: [CustomList]
    public var clearedStatuses: [String]
    public var clearedScores: [String]

    public init(
        statuses: [String: VisitStatus] = [:],
        scores: [String: PersonalScore] = [:],
        notes: [String: String] = [:],
        lists: [CustomList] = [],
        clearedStatuses: [String] = [],
        clearedScores: [String] = []
    ) {
        self.statuses = statuses
        self.scores = scores
        self.notes = notes
        self.lists = lists
        self.clearedStatuses = clearedStatuses
        self.clearedScores = clearedScores
    }

    public static let empty = LocalAccount()

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        statuses = try container.decodeIfPresent([String: VisitStatus].self, forKey: .statuses) ?? [:]
        scores = try container.decodeIfPresent([String: PersonalScore].self, forKey: .scores) ?? [:]
        notes = try container.decodeIfPresent([String: String].self, forKey: .notes) ?? [:]
        lists = try container.decodeIfPresent([CustomList].self, forKey: .lists) ?? []
        clearedStatuses = try container.decodeIfPresent([String].self, forKey: .clearedStatuses) ?? []
        clearedScores = try container.decodeIfPresent([String].self, forKey: .clearedScores) ?? []
    }
}

public enum AccountMerge {
    /// Keep remote rows, then add local rows the account does not already have.
    public static func merge(local: LocalAccount, remote: LocalAccount) -> LocalAccount {
        var next = remote
        for id in local.clearedStatuses {
            next.statuses.removeValue(forKey: id)
        }
        for id in local.clearedScores {
            next.scores.removeValue(forKey: id)
        }
        for (id, status) in local.statuses where next.statuses[id] == nil && !local.clearedStatuses.contains(id) {
            next.statuses[id] = status
        }
        for (id, score) in local.scores where next.scores[id] == nil && !local.clearedScores.contains(id) {
            next.scores[id] = score
        }
        for (id, note) in local.notes where next.notes[id] == nil {
            next.notes[id] = note
        }
        next.clearedStatuses = local.clearedStatuses
        next.clearedScores = local.clearedScores
        var listsByID = Dictionary(uniqueKeysWithValues: next.lists.map { ($0.id, $0) })
        for list in local.lists {
            if var existing = listsByID[list.id] {
                for placeID in list.placeIds where !existing.placeIds.contains(placeID) {
                    existing.placeIds.append(placeID)
                }
                for (placeID, note) in list.notes where existing.notes[placeID] == nil {
                    existing.notes[placeID] = note
                }
                listsByID[list.id] = existing
            } else if let match = listsByID.values.first(where: { $0.title.caseInsensitiveCompare(list.title) == .orderedSame }) {
                var existing = match
                for placeID in list.placeIds where !existing.placeIds.contains(placeID) {
                    existing.placeIds.append(placeID)
                }
                for (placeID, note) in list.notes where existing.notes[placeID] == nil {
                    existing.notes[placeID] = note
                }
                listsByID[existing.id] = existing
            } else {
                listsByID[list.id] = list
            }
        }
        next.lists = listsByID.values.sorted { $0.title.localizedCaseInsensitiveCompare($1.title) == .orderedAscending }
        return next
    }
}

public actor LocalAccountStore {
    private let url: URL
    private let fileManager: FileManager

    public init(url: URL? = nil, fileManager: FileManager = .default) {
        self.fileManager = fileManager
        if let url {
            self.url = url
        } else {
            let base = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
                ?? URL(fileURLWithPath: NSTemporaryDirectory())
            self.url = base.appendingPathComponent("GustosGuideAccount", isDirectory: true)
                .appendingPathComponent("local-account.json")
        }
    }

    public func load() -> LocalAccount {
        guard let data = try? Data(contentsOf: url) else { return .empty }
        return (try? JSONDecoder().decode(LocalAccount.self, from: data)) ?? .empty
    }

    public func save(_ account: LocalAccount) throws {
        try fileManager.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(account)
        try data.write(to: url, options: .atomic)
    }

    public func clear() throws {
        try save(.empty)
    }
}
