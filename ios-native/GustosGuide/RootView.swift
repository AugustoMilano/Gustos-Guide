import SwiftUI
import GustosGuideKit

struct RootView: View {
    @Environment(AppModel.self) private var model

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
            Tab(PlanMyNightEngine.planTitle(), systemImage: "moon.stars", value: .plan) {
                PlanView()
            }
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
