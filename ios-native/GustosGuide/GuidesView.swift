import SwiftUI
import GustosGuideKit

struct GuidesView: View {
    @Environment(AppModel.self) private var model
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            List {
                ForEach(grouped, id: \.0) { group, guides in
                    Section(group) {
                        ForEach(guides) { guide in
                            NavigationLink(value: guide.slug) {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(guide.title)
                                        .font(Brand.display(22, italic: true))
                                    Text(guide.dek)
                                        .font(.footnote)
                                        .foregroundStyle(.secondary)
                                    Text("\(guide.count) places")
                                        .font(.caption.monospacedDigit())
                                        .foregroundStyle(.secondary)
                                }
                                .padding(.vertical, 4)
                            }
                        }
                    }
                }
            }
            .navigationTitle("Guides")
            .navigationDestination(for: String.self) { slug in
                GuideDetailView(slug: slug)
            }
            .navigationDestination(for: PlaceRoute.self) { route in
                PlaceDetailView(placeID: route.id, zoom: namespace)
            }
            .onAppear { openPendingGuide() }
            .onChange(of: model.pendingGuideSlug) { _, _ in
                openPendingGuide()
            }
        }
    }

    @Namespace private var namespace

    private func openPendingGuide() {
        guard let slug = model.pendingGuideSlug else { return }
        path.append(slug)
        model.pendingGuideSlug = nil
    }

    private var grouped: [(String, [GuideSummary])] {
        let groups = Dictionary(grouping: model.guides, by: \.group)
        return groups.keys.sorted().map { ($0, groups[$0] ?? []) }
    }
}

struct PlaceRoute: Hashable {
    var id: String
}

struct GuideDetailView: View {
    @Environment(AppModel.self) private var model
    let slug: String
    @State private var guide: GuideDetail?
    @Namespace private var zoom

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(guide?.title ?? model.guides.first { $0.slug == slug }?.title ?? "Guide")
                    .font(Brand.display(34, italic: true))
                if let dek = guide?.dek {
                    Text(dek).foregroundStyle(.secondary)
                }
                if let intro = guide?.intro {
                    Text(intro)
                }
                ForEach(Array((guide?.entries ?? []).enumerated()), id: \.element.placeId) { index, entry in
                    if let place = model.place(id: entry.placeId) {
                        NavigationLink(value: PlaceRoute(id: place.id)) {
                            VStack(alignment: .leading, spacing: 8) {
                                HStack(alignment: .top) {
                                    Text("\(index + 1)")
                                        .font(.headline.monospacedDigit())
                                        .frame(width: 32, height: 32)
                                        .background(Brand.coral, in: Circle())
                                        .foregroundStyle(.white)
                                    PlaceRow(place: place, score: model.score(for: place.id))
                                }
                                if !entry.pullQuote.isEmpty {
                                    Text(entry.pullQuote)
                                        .font(Brand.display(18, italic: true))
                                }
                                if !entry.blurb.isEmpty {
                                    Text(entry.blurb)
                                        .font(.subheadline)
                                        .foregroundStyle(.secondary)
                                }
                            }
                            .padding(12)
                            .paperCard()
                        }
                        .buttonStyle(.plain)
                        .matchedTransitionSource(id: place.id, in: zoom)
                    }
                }
            }
            .padding(16)
        }
        .background(PaperBackground())
        .navigationDestination(for: PlaceRoute.self) { route in
            PlaceDetailView(placeID: route.id, zoom: zoom)
        }
        .task {
            guide = try? await model.client.loadGuideDetail(slug: slug)
        }
    }
}
