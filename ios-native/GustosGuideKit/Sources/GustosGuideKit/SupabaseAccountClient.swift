import Foundation

public struct AuthSession: Codable, Sendable, Hashable {
    public var accessToken: String
    public var refreshToken: String
    public var userID: String
    public var email: String?

    public init(accessToken: String, refreshToken: String, userID: String, email: String? = nil) {
        self.accessToken = accessToken
        self.refreshToken = refreshToken
        self.userID = userID
        self.email = email
    }
}

public enum SupabaseAccountError: Error, Equatable, Sendable {
    case badResponse
    case unauthorized
    case missingSession
}

public actor SupabaseAccountClient {
    public static let projectURL = URL(string: "https://ksvseupwapqaczamzgyo.supabase.co")!
    public static let redirectURL = URL(string: "gustosguide://auth/callback")!
    /// Publishable anon key. Row Level Security decides what it can read or write.
    public static let anonKey = CatalogClient.supabaseAnonKey

    private let session: URLSession
    private let projectURL: URL

    public init(session: URLSession = .shared, projectURL: URL = SupabaseAccountClient.projectURL) {
        self.session = session
        self.projectURL = projectURL
    }

    public func signInWithApple(idToken: String, nonce: String) async throws -> AuthSession {
        let url = projectURL.appending(path: "auth/v1/token").appending(queryItems: [
            URLQueryItem(name: "grant_type", value: "id_token"),
        ])
        let body: [String: String] = [
            "provider": "apple",
            "id_token": idToken,
            "nonce": nonce,
        ]
        return try await tokenRequest(url: url, body: body)
    }

    public func exchangePKCE(code: String, verifier: String) async throws -> AuthSession {
        let url = projectURL.appending(path: "auth/v1/token").appending(queryItems: [
            URLQueryItem(name: "grant_type", value: "pkce"),
        ])
        return try await tokenRequest(url: url, body: [
            "auth_code": code,
            "code_verifier": verifier,
        ])
    }

    public func refresh(_ session: AuthSession) async throws -> AuthSession {
        let url = projectURL.appending(path: "auth/v1/token").appending(queryItems: [
            URLQueryItem(name: "grant_type", value: "refresh_token"),
        ])
        return try await tokenRequest(url: url, body: ["refresh_token": session.refreshToken])
    }

    public func authorizeAppleURL(challenge: String) -> URL {
        var components = URLComponents(url: projectURL.appending(path: "auth/v1/authorize"), resolvingAgainstBaseURL: false)!
        components.queryItems = [
            URLQueryItem(name: "provider", value: "apple"),
            URLQueryItem(name: "redirect_to", value: Self.redirectURL.absoluteString),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "s256"),
        ]
        return components.url!
    }

    public func pullAccount(session: AuthSession) async throws -> LocalAccount {
        async let statuses = getRows(
            path: "rest/v1/place_status",
            query: [
                URLQueryItem(name: "select", value: "place_id,status"),
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
            ],
            token: session.accessToken,
            as: [StatusRow].self
        )
        async let rankings = getRows(
            path: "rest/v1/rankings",
            query: [
                URLQueryItem(name: "select", value: "place_id,bucket,score"),
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
            ],
            token: session.accessToken,
            as: [RankingRow].self
        )
        async let guides = getRows(
            path: "rest/v1/guides",
            query: [
                URLQueryItem(name: "select", value: "id,title,visibility"),
                URLQueryItem(name: "owner_id", value: "eq.\(session.userID)"),
            ],
            token: session.accessToken,
            as: [GuideRow].self
        )
        let statusRows = try await statuses
        let rankingRows = try await rankings
        let guideRows = try await guides
        var lists: [CustomList] = []
        if !guideRows.isEmpty {
            let ids = guideRows.map(\.id).joined(separator: ",")
            let items = try await getRows(
                path: "rest/v1/guide_items",
                query: [
                    URLQueryItem(name: "select", value: "guide_id,place_id,position,note"),
                    URLQueryItem(name: "guide_id", value: "in.(\(ids))"),
                    URLQueryItem(name: "order", value: "position.asc"),
                ],
                token: session.accessToken,
                as: [GuideItemRow].self
            )
            lists = guideRows.map { guide in
                let rows = items.filter { $0.guide_id == guide.id }.sorted { $0.position < $1.position }
                var notes: [String: String] = [:]
                for row in rows {
                    if let note = row.note, !note.isEmpty { notes[row.place_id] = note }
                }
                return CustomList(
                    id: guide.id,
                    title: guide.title,
                    placeIds: rows.map(\.place_id),
                    notes: notes,
                    visibility: guide.visibility
                )
            }
        }
        var account = LocalAccount()
        for row in statusRows {
            if let status = VisitStatus(rawValue: row.status) {
                account.statuses[row.place_id] = status
            }
        }
        for row in rankingRows {
            if let bucket = RankBucket(rawValue: row.bucket) {
                account.scores[row.place_id] = PersonalScore(bucket: bucket, score: row.score)
            }
        }
        account.lists = lists
        for list in lists {
            for (placeID, note) in list.notes where account.notes[placeID] == nil {
                account.notes[placeID] = note
            }
        }
        return account
    }

    public func pushAccount(_ account: LocalAccount, session: AuthSession, deleteMissing: Bool = false) async throws {
        let statusRows = account.statuses.map { placeID, status in
            ["user_id": session.userID, "place_id": placeID, "status": status.rawValue]
        }
        if !statusRows.isEmpty {
            try await upsert(path: "rest/v1/place_status", rows: statusRows, token: session.accessToken)
        }
        let rankingRows: [[String: Any]] = account.scores.map { placeID, score in
            [
                "user_id": session.userID,
                "place_id": placeID,
                "bucket": score.bucket.rawValue,
                "score": score.score,
            ]
        }
        if !rankingRows.isEmpty {
            try await upsertJSON(path: "rest/v1/rankings", rows: rankingRows, token: session.accessToken)
        }
        for list in account.lists {
            try await upsertJSON(path: "rest/v1/guides", rows: [[
                "id": list.id,
                "owner_id": session.userID,
                "title": list.title,
                "visibility": list.visibility,
            ]], token: session.accessToken)
            if !list.placeIds.isEmpty {
                let items: [[String: Any]] = list.placeIds.enumerated().map { index, placeID in
                    var row: [String: Any] = [
                        "guide_id": list.id,
                        "place_id": placeID,
                        "position": index,
                    ]
                    let note = list.notes[placeID] ?? account.notes[placeID]
                    if let note, !note.isEmpty { row["note"] = note }
                    return row
                }
                try await upsertJSON(path: "rest/v1/guide_items", rows: items, token: session.accessToken)
            }
            if deleteMissing {
                try await deleteItems(guideID: list.id, keeping: Set(list.placeIds), token: session.accessToken)
            }
        }
        // Only drop remote rows the phone explicitly cleared, or rows missing after a fresh pull.
        if deleteMissing {
            try await deleteMissingStatuses(keeping: Set(account.statuses.keys), session: session)
            try await deleteMissingScores(keeping: Set(account.scores.keys), session: session)
        }
        for placeID in account.clearedStatuses {
            try await deleteStatus(placeID: placeID, session: session)
        }
        for placeID in account.clearedScores {
            try await deleteScore(placeID: placeID, session: session)
        }
    }

    public func deleteStatus(placeID: String, session: AuthSession) async throws {
        try await delete(
            path: "rest/v1/place_status",
            query: [
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
                URLQueryItem(name: "place_id", value: "eq.\(placeID)"),
            ],
            token: session.accessToken
        )
    }

    public func deleteScore(placeID: String, session: AuthSession) async throws {
        try await delete(
            path: "rest/v1/rankings",
            query: [
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
                URLQueryItem(name: "place_id", value: "eq.\(placeID)"),
            ],
            token: session.accessToken
        )
    }

    private func deleteMissingStatuses(keeping: Set<String>, session: AuthSession) async throws {
        let rows = try await getRows(
            path: "rest/v1/place_status",
            query: [
                URLQueryItem(name: "select", value: "place_id,status"),
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
            ],
            token: session.accessToken,
            as: [StatusRow].self
        )
        for row in rows where !keeping.contains(row.place_id) {
            try await deleteStatus(placeID: row.place_id, session: session)
        }
    }

    private func deleteMissingScores(keeping: Set<String>, session: AuthSession) async throws {
        let rows = try await getRows(
            path: "rest/v1/rankings",
            query: [
                URLQueryItem(name: "select", value: "place_id,bucket,score"),
                URLQueryItem(name: "user_id", value: "eq.\(session.userID)"),
            ],
            token: session.accessToken,
            as: [RankingRow].self
        )
        for row in rows where !keeping.contains(row.place_id) {
            try await deleteScore(placeID: row.place_id, session: session)
        }
    }

    private func tokenRequest(url: URL, body: [String: String]) async throws -> AuthSession {
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(Self.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(Self.anonKey)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(body)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw SupabaseAccountError.badResponse
        }
        let decoded = try JSONDecoder().decode(TokenResponse.self, from: data)
        guard let userID = decoded.user?.id else { throw SupabaseAccountError.badResponse }
        return AuthSession(
            accessToken: decoded.access_token,
            refreshToken: decoded.refresh_token,
            userID: userID,
            email: decoded.user?.email
        )
    }

    private func getRows<T: Decodable>(path: String, query: [URLQueryItem], token: String, as type: T.Type) async throws -> T {
        var components = URLComponents(url: projectURL.appending(path: path), resolvingAgainstBaseURL: false)!
        components.queryItems = query
        var request = URLRequest(url: components.url!)
        request.setValue(Self.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw SupabaseAccountError.badResponse }
        if http.statusCode == 401 { throw SupabaseAccountError.unauthorized }
        guard (200..<300).contains(http.statusCode) else {
            throw SupabaseAccountError.badResponse
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    private func upsert(path: String, rows: [[String: String]], token: String) async throws {
        try await upsertJSON(path: path, rows: rows, token: token)
    }

    private func upsertJSON(path: String, rows: [[String: Any]], token: String) async throws {
        var request = URLRequest(url: projectURL.appending(path: path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(Self.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("resolution=merge-duplicates,return=minimal", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONSerialization.data(withJSONObject: rows)
        let (_, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw SupabaseAccountError.badResponse }
        if http.statusCode == 401 { throw SupabaseAccountError.unauthorized }
        guard (200..<300).contains(http.statusCode) else {
            throw SupabaseAccountError.badResponse
        }
    }

    private func deleteItems(guideID: String, keeping: Set<String>, token: String) async throws {
        let rows = try await getRows(
            path: "rest/v1/guide_items",
            query: [
                URLQueryItem(name: "select", value: "guide_id,place_id,position,note"),
                URLQueryItem(name: "guide_id", value: "eq.\(guideID)"),
            ],
            token: token,
            as: [GuideItemRow].self
        )
        for row in rows where !keeping.contains(row.place_id) {
            try await delete(
                path: "rest/v1/guide_items",
                query: [
                    URLQueryItem(name: "guide_id", value: "eq.\(guideID)"),
                    URLQueryItem(name: "place_id", value: "eq.\(row.place_id)"),
                ],
                token: token
            )
        }
    }

    private func delete(path: String, query: [URLQueryItem], token: String) async throws {
        var components = URLComponents(url: projectURL.appending(path: path), resolvingAgainstBaseURL: false)!
        components.queryItems = query
        var request = URLRequest(url: components.url!)
        request.httpMethod = "DELETE"
        request.setValue(Self.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let (_, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw SupabaseAccountError.badResponse }
        if http.statusCode == 401 { throw SupabaseAccountError.unauthorized }
        guard (200..<300).contains(http.statusCode) else {
            throw SupabaseAccountError.badResponse
        }
    }
}

private struct TokenResponse: Decodable {
    var access_token: String
    var refresh_token: String
    var user: TokenUser?
}

private struct TokenUser: Decodable {
    var id: String
    var email: String?
}

private struct StatusRow: Decodable {
    var place_id: String
    var status: String
}

private struct RankingRow: Decodable {
    var place_id: String
    var bucket: String
    var score: Double
}

private struct GuideRow: Decodable {
    var id: String
    var title: String
    var visibility: String
}

private struct GuideItemRow: Decodable {
    var guide_id: String
    var place_id: String
    var position: Int
    var note: String?
}
