import SwiftUI
import GustosGuideKit

struct RootView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        @Bindable var model = model
        TabView(selection: $model.selectedTab) {
            Tab("Home", systemImage: "house", value: .home) {
                HomeView()
            }
            Tab("Explore", systemImage: "map", value: .explore) {
                ExploreView()
            }
            Tab("Guides", systemImage: "book", value: .guides) {
                GuidesView()
            }
            Tab(model.planTitle, systemImage: "moon.stars", value: .plan) {
                PlanView()
            }
        }
        .onAppear { model.refreshPlanDayPart() }
        .onChange(of: model.selectedTab) { old, new in
            model.rememberTabChange(from: old, to: new)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                model.refreshPlanDayPart()
                Task { await model.refreshCatalogInBackground() }
            }
        }
        .onReceive(Timer.publish(every: 60, on: .main, in: .common).autoconnect()) { _ in
            model.refreshPlanDayPart()
        }
        .overlay {
            if model.loading && model.places.isEmpty {
                ZStack {
                    Brand.navy.ignoresSafeArea()
                    VStack(spacing: 16) {
                        Text("Gusto's Guide")
                            .font(Brand.display(36, italic: true))
                            .foregroundStyle(Brand.cream)
                        ProgressView()
                            .tint(Brand.cream)
                    }
                }
            }
        }
    }
}
