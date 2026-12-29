import AuthenticationServices
import CryptoKit
import Foundation
import GustosGuideKit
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

    var isSignedIn: Bool { session != nil }

    func bootstrap() async {
        account = await local.load()
        if let stored = loadSession() {
            do {
                session = try await remote.refresh(stored)
                persistSession(session)
                try await syncFromRemoteMergingLocal()
            } catch {
                session = stored
            }
        }
    }

    func status(for placeID: String) -> VisitStatus? { account.statuses[placeID] }
    func personalScore(for placeID: String) -> PersonalScore? { account.scores[placeID] }
    func note(for placeID: String) -> String { account.notes[placeID] ?? "" }

    func setStatus(_ status: VisitStatus?, for placeID: String) async {
        if let status {
            account.statuses[placeID] = status
        } else {
            account.statuses.removeValue(forKey: placeID)
        }
        await persistAndPush()
        if status == nil, let session {
            try? await remote.deleteStatus(placeID: placeID, session: session)
        }
    }

    func setScore(_ score: PersonalScore?, for placeID: String) async {
        if let score {
            account.scores[placeID] = score
        } else {
            account.scores.removeValue(forKey: placeID)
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
            try await completeSignIn(next)
        } catch {
            errorMessage = "Could not sign in with Apple."
        }
    }

    func startPKCE() -> (url: URL, verifier: String) {
        let verifier = randomNonce(length: 64)
        pkceVerifier = verifier
        let challenge = sha256(verifier)
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        // authorizeAppleURL expects the already-encoded challenge; sha256() returns hex, so hash again as base64url.
        let digest = SHA256.hash(data: Data(verifier.utf8))
        let encoded = Data(digest).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        _ = challenge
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
            try await completeSignIn(next)
        } catch {
            errorMessage = "Could not finish Apple sign-in."
        }
    }

    func signOut() {
        session = nil
        persistSession(nil)
    }

    private func completeSignIn(_ next: AuthSession) async throws {
        session = next
        persistSession(next)
        try await syncFromRemoteMergingLocal()
        showSignIn = false
    }

    private func syncFromRemoteMergingLocal() async throws {
        guard let session else { return }
        let remoteAccount = try await remote.pullAccount(session: session)
        account = AccountMerge.merge(local: account, remote: remoteAccount)
        try await local.save(account)
        try await remote.pushAccount(account, session: session)
    }

    private func persistAndPush() async {
        try? await local.save(account)
        guard let session else { return }
        try? await remote.pushAccount(account, session: session)
    }

    private func persistSession(_ session: AuthSession?) {
        if let session, let data = try? JSONEncoder().encode(session) {
            UserDefaults.standard.set(data, forKey: sessionKey)
        } else {
            UserDefaults.standard.removeObject(forKey: sessionKey)
        }
    }

    private func loadSession() -> AuthSession? {
        guard let data = UserDefaults.standard.data(forKey: sessionKey) else { return nil }
        return try? JSONDecoder().decode(AuthSession.self, from: data)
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
