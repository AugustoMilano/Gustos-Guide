import AuthenticationServices
import CryptoKit
import Foundation
import GustosGuideKit
import Security
import SwiftUI

@MainActor
@Observable
final class AccountStore {
    var account = LocalAccount.empty
    var session: AuthSession?
    var busy = false
    var errorMessage: String?
    var showSignIn = false

    private let local = LocalAccountStore()
    private let remote = SupabaseAccountClient()
    private let sessionKey = "gustosguide.auth.session"
    private var appleNonce = ""
    var pkceVerifier = ""
    private var working = false
    private var workAgain = false
    private var authEpoch = 0
    private var syncedUserID: String?

    var isSignedIn: Bool { session != nil }

    func bootstrap() async {
        account = await local.load()
        if let stored = loadSession() {
            do {
                let refreshed = try await remote.refresh(stored)
                session = refreshed
                persistSession(refreshed)
            } catch {
                session = stored
            }
            if session != nil {
                do {
                    try await runExclusive {
                        try await syncFromRemoteMergingLocal()
                    }
                } catch {
                    errorMessage = "Signed in, but account data didn't sync yet."
                }
            }
        }
    }

    func status(for placeID: String) -> VisitStatus? { account.statuses[placeID] }
    func personalScore(for placeID: String) -> PersonalScore? { account.scores[placeID] }
    func note(for placeID: String) -> String { account.notes[placeID] ?? "" }

    func setStatus(_ status: VisitStatus?, for placeID: String) async {
        if let status {
            account.statuses[placeID] = status
            account.clearedStatuses.removeAll { $0 == placeID }
        } else {
            account.statuses.removeValue(forKey: placeID)
            if !account.clearedStatuses.contains(placeID) {
                account.clearedStatuses.append(placeID)
            }
        }
        await persistAndPush()
    }

    func setScore(_ score: PersonalScore?, for placeID: String) async {
        if let score {
            if account.scores[placeID]?.bucket == score.bucket { return }
            account.scores[placeID] = score
            account.clearedScores.removeAll { $0 == placeID }
        } else {
            account.scores.removeValue(forKey: placeID)
            if !account.clearedScores.contains(placeID) {
                account.clearedScores.append(placeID)
            }
        }
        await persistAndPush()
    }

    func setNote(_ note: String, for placeID: String) async {
        let trimmed = note.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty {
            account.notes.removeValue(forKey: placeID)
        } else {
            account.notes[placeID] = trimmed
        }
        for index in account.lists.indices where account.lists[index].placeIds.contains(placeID) {
            if trimmed.isEmpty {
                account.lists[index].notes.removeValue(forKey: placeID)
            } else {
                account.lists[index].notes[placeID] = trimmed
            }
        }
        await persistAndPush()
    }

    func createList(title: String) async {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        account.lists.append(CustomList(title: trimmed.isEmpty ? "Untitled list" : trimmed))
        await persistAndPush()
    }

    func addPlace(_ placeID: String, to listID: String) async {
        guard let index = account.lists.firstIndex(where: { $0.id == listID }) else { return }
        if !account.lists[index].placeIds.contains(placeID) {
            account.lists[index].placeIds.append(placeID)
        }
        if let note = account.notes[placeID] {
            account.lists[index].notes[placeID] = note
        }
        await persistAndPush()
    }

    func prepareAppleRequest(_ request: ASAuthorizationAppleIDRequest) {
        appleNonce = randomNonce()
        request.requestedScopes = [.fullName, .email]
        request.nonce = sha256(appleNonce)
    }

    func finishAppleSignIn(_ result: Result<ASAuthorization, Error>) async {
        busy = true
        errorMessage = nil
        defer { busy = false }
        do {
            let authorization = try result.get()
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8)
            else {
                throw SupabaseAccountError.badResponse
            }
            let next = try await remote.signInWithApple(idToken: idToken, nonce: appleNonce)
            await completeSignIn(next)
        } catch {
            errorMessage = "Could not sign in with Apple."
        }
    }

    func startPKCE() -> (url: URL, verifier: String) {
        let verifier = randomNonce(length: 64)
        pkceVerifier = verifier
        let digest = SHA256.hash(data: Data(verifier.utf8))
        let encoded = Data(digest).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        return (remoteAuthorizeURL(challenge: encoded), verifier)
    }

    func finishPKCE(url: URL) async {
        guard url.scheme == "gustosguide", url.host == "auth" else { return }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        guard let code = items.first(where: { $0.name == "code" })?.value, !pkceVerifier.isEmpty else { return }
        busy = true
        defer { busy = false }
        do {
            let next = try await remote.exchangePKCE(code: code, verifier: pkceVerifier)
            await completeSignIn(next)
        } catch {
            errorMessage = "Could not finish Apple sign-in."
        }
    }

    func signOut() {
        authEpoch += 1
        session = nil
        syncedUserID = nil
        persistSession(nil)
        account = .empty
        errorMessage = nil
        workAgain = false
        Task { try? await local.clear() }
    }

    private func completeSignIn(_ next: AuthSession) async {
        authEpoch += 1
        session = next
        syncedUserID = nil
        persistSession(next)
        do {
            try await runExclusive {
                try await syncFromRemoteMergingLocal()
            }
            errorMessage = nil
        } catch {
            errorMessage = "Signed in, but account data didn't sync yet."
        }
        showSignIn = false
    }

    private func syncFromRemoteMergingLocal() async throws {
        let epoch = authEpoch
        try await withFreshSession { session in
            let started = account
            let remoteAccount = try await remote.pullAccount(session: session)
            guard epoch == authEpoch, self.session?.userID == session.userID else { return }
            var merged = AccountMerge.merge(local: account, remote: remoteAccount)
            merged = Self.preferEdits(during: started, current: account, merged: merged)
            account = merged
            try await local.save(account)
            // Upsert and honor explicit clears. Do not delete unseen remote rows.
            try await remote.pushAccount(account, session: session, deleteMissing: false)
            guard epoch == authEpoch, self.session?.userID == session.userID else { return }
            account.clearedStatuses = []
            account.clearedScores = []
            syncedUserID = session.userID
            try await local.save(account)
        }
    }

    private func persistAndPush() async {
        try? await local.save(account)
        guard session != nil else { return }
        if working {
            workAgain = true
            return
        }
        working = true
        defer {
            working = false
            if workAgain, session != nil {
                workAgain = false
                Task { await persistAndPush() }
            }
        }
        repeat {
            workAgain = false
            let epoch = authEpoch
            guard let live = session else { return }
            do {
                if syncedUserID != live.userID {
                    try await syncFromRemoteMergingLocal()
                    if syncedUserID != session?.userID { break }
                    continue
                }
                let snapshot = account
                try await withFreshSession { session in
                    try await remote.pushAccount(snapshot, session: session, deleteMissing: false)
                }
                guard epoch == authEpoch, session != nil else { continue }
                if snapshot.clearedStatuses == account.clearedStatuses {
                    account.clearedStatuses = []
                }
                if snapshot.clearedScores == account.clearedScores {
                    account.clearedScores = []
                }
                try? await local.save(account)
            } catch {
                if epoch == authEpoch {
                    errorMessage = "Could not sync account changes."
                }
            }
        } while workAgain && session != nil
    }

    private func runExclusive(_ work: () async throws -> Void) async throws {
        if working {
            workAgain = true
            return
        }
        working = true
        defer {
            working = false
            if workAgain, session != nil {
                workAgain = false
                Task { await persistAndPush() }
            }
        }
        try await work()
    }

    /// Keep edits made while a pull was in flight.
    private static func preferEdits(during started: LocalAccount, current: LocalAccount, merged: LocalAccount) -> LocalAccount {
        var next = merged
        for (id, status) in current.statuses where started.statuses[id] != status {
            next.statuses[id] = status
        }
        for id in started.statuses.keys where current.statuses[id] == nil {
            next.statuses.removeValue(forKey: id)
        }
        for (id, score) in current.scores where started.scores[id] != score {
            next.scores[id] = score
        }
        for id in started.scores.keys where current.scores[id] == nil {
            next.scores.removeValue(forKey: id)
        }
        for (id, note) in current.notes where started.notes[id] != note {
            next.notes[id] = note
        }
        if current.lists != started.lists {
            next.lists = Self.mergeLists(local: current.lists, remote: next.lists, started: started.lists)
        }
        next.clearedStatuses = current.clearedStatuses
        next.clearedScores = current.clearedScores
        return next
    }

    /// Union list edits made during a pull with lists that arrived from the account.
    private static func mergeLists(local: [CustomList], remote: [CustomList], started: [CustomList]) -> [CustomList] {
        var listsByID = Dictionary(uniqueKeysWithValues: remote.map { ($0.id, $0) })
        for list in local {
            let startedList = started.first { $0.id == list.id }
                ?? started.first { $0.title.caseInsensitiveCompare(list.title) == .orderedSame }
            if var existing = listsByID[list.id] {
                applyListEdit(list, started: startedList, onto: &existing)
                listsByID[list.id] = existing
            } else if let match = listsByID.values.first(where: { $0.title.caseInsensitiveCompare(list.title) == .orderedSame }) {
                var existing = match
                applyListEdit(list, started: startedList, onto: &existing)
                listsByID[existing.id] = existing
            } else {
                listsByID[list.id] = list
            }
        }
        return listsByID.values.sorted { $0.title.localizedCaseInsensitiveCompare($1.title) == .orderedAscending }
    }

    private static func applyListEdit(_ list: CustomList, started: CustomList?, onto existing: inout CustomList) {
        for placeID in list.placeIds where !existing.placeIds.contains(placeID) {
            existing.placeIds.append(placeID)
        }
        let placeIDs = Set(list.notes.keys).union(started?.notes.keys ?? [:].keys)
        for placeID in placeIDs {
            let before = started?.notes[placeID]
            let now = list.notes[placeID]
            guard before != now else {
                if existing.notes[placeID] == nil, let now { existing.notes[placeID] = now }
                continue
            }
            if let now, !now.isEmpty {
                existing.notes[placeID] = now
            } else {
                existing.notes.removeValue(forKey: placeID)
            }
        }
    }

    private func withFreshSession<T>(_ work: (AuthSession) async throws -> T) async throws -> T {
        let epoch = authEpoch
        guard let current = session else { throw SupabaseAccountError.missingSession }
        do {
            return try await work(current)
        } catch SupabaseAccountError.unauthorized {
            guard epoch == authEpoch, session?.userID == current.userID else {
                throw SupabaseAccountError.missingSession
            }
            let refreshed = try await remote.refresh(current)
            guard epoch == authEpoch else { throw SupabaseAccountError.missingSession }
            session = refreshed
            persistSession(refreshed)
            return try await work(refreshed)
        }
    }

    private func persistSession(_ session: AuthSession?) {
        UserDefaults.standard.removeObject(forKey: sessionKey)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.gustosguide.app",
            kSecAttrAccount as String: sessionKey,
        ]
        SecItemDelete(query as CFDictionary)
        guard let session, let data = try? JSONEncoder().encode(session) else { return }
        var add = query
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(add as CFDictionary, nil)
    }

    private func loadSession() -> AuthSession? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.gustosguide.app",
            kSecAttrAccount as String: sessionKey,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        if SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
           let data = item as? Data,
           let session = try? JSONDecoder().decode(AuthSession.self, from: data) {
            return session
        }
        // Move a session saved by an earlier build out of UserDefaults.
        guard let legacy = UserDefaults.standard.data(forKey: sessionKey),
              let session = try? JSONDecoder().decode(AuthSession.self, from: legacy)
        else { return nil }
        persistSession(session)
        return session
    }

    private func remoteAuthorizeURL(challenge: String) -> URL {
        var components = URLComponents(string: "https://ksvseupwapqaczamzgyo.supabase.co/auth/v1/authorize")!
        components.queryItems = [
            URLQueryItem(name: "provider", value: "apple"),
            URLQueryItem(name: "redirect_to", value: "gustosguide://auth/callback"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "s256"),
        ]
        return components.url!
    }
}

private func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
    var result = ""
    for _ in 0..<length {
        result.append(chars[Int.random(in: 0..<chars.count)])
    }
    return result
}

private func sha256(_ value: String) -> String {
    SHA256.hash(data: Data(value.utf8)).map { String(format: "%02x", $0) }.joined()
}
