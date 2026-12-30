import SwiftUI

@main
struct GustosGuideApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .tint(Brand.coral)
                .task { await model.bootstrap() }
                .onOpenURL { url in
                    model.handleOpenURL(url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL {
                        model.handleOpenURL(url)
                    }
                }
        }
    }
}
