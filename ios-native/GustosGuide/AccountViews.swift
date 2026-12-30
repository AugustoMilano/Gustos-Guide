import AuthenticationServices
import SwiftUI
import UIKit
import GustosGuideKit

struct AccountButton: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        Button {
            model.account.showSignIn = true
        } label: {
            Image(systemName: model.account.isSignedIn ? "person.crop.circle.fill" : "person.crop.circle")
        }
        .accessibilityLabel(model.account.isSignedIn ? "Account" : "Sign in")
    }
}

struct AccountSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var newListTitle = ""
    @State private var webAuth = AppleWebAuth()

    var body: some View {
        NavigationStack {
            List {
                Section {
                    if model.account.isSignedIn {
                        Text(model.account.session?.email ?? "Signed in")
                        Button("Sign out", role: .destructive) {
                            model.account.signOut()
                        }
                    } else {
                        SignInWithAppleButton(.signIn) { request in
                            model.account.prepareAppleRequest(request)
                        } onCompletion: { result in
                            Task { await model.account.finishAppleSignIn(result) }
                        }
                        .signInWithAppleButtonStyle(.black)
                        .frame(height: 44)
                        Button("Continue with Apple in browser") {
                            let start = model.account.startPKCE()
                            webAuth.start(url: start.url) { callback in
                                Task { await model.account.finishPKCE(url: callback) }
                            }
                        }
                        Text("Saved places, lists, and scores stay on this phone until you sign in. Signing in merges them into your account.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    if let error = model.account.errorMessage {
                        Text(error).foregroundStyle(.red)
                    }
                }
                Section("Saved places") {
                    let saved = model.account.account.statuses.keys.sorted()
                    if saved.isEmpty {
                        Text("No saved places yet.")
                            .foregroundStyle(.secondary)
                    } else {
                        ForEach(saved, id: \.self) { id in
                            HStack {
                                Text(model.place(id: id)?.name ?? id)
                                Spacer()
                                Text(model.account.status(for: id) == .been ? "Been" : "To go")
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                }
                Section("Custom lists") {
                    ForEach(model.account.account.lists) { list in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(list.title)
                            Text("\(list.placeIds.count) places")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                    }
                    HStack {
                        TextField("New list", text: $newListTitle)
                        Button("Add") {
                            let title = newListTitle
                            newListTitle = ""
                            Task { await model.account.createList(title: title) }
                        }
                    }
                }
            }
            .navigationTitle("Account")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}

struct PersonalPlaceActions: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    @State private var note = ""
    @State private var showLists = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 10) {
                statusButton("To go", status: .togo)
                statusButton("Been", status: .been)
                Spacer()
                Button("Add to list") { showLists = true }
            }
            HStack(spacing: 8) {
                ForEach(RankBucket.allCases, id: \.self) { bucket in
                    Button(bucket.label) {
                        guard model.account.personalScore(for: placeID)?.bucket != bucket else { return }
                        Task { await model.account.setScore(PersonalScore(bucket: bucket, score: bucket.defaultScore), for: placeID) }
                    }
                    .buttonStyle(.bordered)
                    .tint(model.account.personalScore(for: placeID)?.bucket == bucket ? Brand.coral : Brand.navy)
                }
            }
            TextField("Personal note", text: $note, axis: .vertical)
                .textFieldStyle(.roundedBorder)
                .onSubmit {
                    Task { await model.account.setNote(note, for: placeID) }
                }
        }
        .onAppear { note = model.account.note(for: placeID) }
        .onChange(of: note) { _, value in
            Task { await model.account.setNote(value, for: placeID) }
        }
        .sheet(isPresented: $showLists) {
            NavigationStack {
                List(model.account.account.lists) { list in
                    Button(list.title) {
                        Task {
                            await model.account.addPlace(placeID, to: list.id)
                            showLists = false
                        }
                    }
                }
                .navigationTitle("Add to list")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close") { showLists = false }
                    }
                }
            }
        }
    }

    private func statusButton(_ title: String, status: VisitStatus) -> some View {
        Button(title) {
            let next = model.account.status(for: placeID) == status ? nil : status
            Task { await model.account.setStatus(next, for: placeID) }
        }
        .buttonStyle(.borderedProminent)
        .tint(model.account.status(for: placeID) == status ? Brand.coral : Brand.navy)
    }
}

@MainActor
final class AppleWebAuth: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var session: ASWebAuthenticationSession?

    func start(url: URL, completion: @escaping (URL) -> Void) {
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "gustosguide") { callback, _ in
            if let callback { completion(callback) }
        }
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = false
        self.session = session
        session.start()
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow } ?? ASPresentationAnchor()
    }
}
