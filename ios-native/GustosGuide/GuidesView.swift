import SwiftUI
import GustosGuideKit

struct GuidesView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var path = NavigationPath()
    @State private var containerSize: CGSize = .zero

    private var usesWideLayout: Bool {
        AdaptiveLayout.isRegularWidth(horizontalSizeClass, width: containerSize.width)
    }

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if usesWideLayout {
                    wideGuides
                } else {
                    compactGuides
                }
            }
            .onGeometryChange(for: CGSize.self) { proxy in
                proxy.size
            } action: { size in
                containerSize = size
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

    private var compactGuides: some View {
        List {
            ForEach(grouped, id: \.0) { group, guides in
                Section(group) {
                    ForEach(guides) { guide in
                        NavigationLink(value: guide.slug) {
                            guideDirectoryRow(guide)
                        }
                        .listRowInsets(EdgeInsets(top: 8, leading: Brand.pagePad, bottom: 8, trailing: Brand.pagePad))
                    }
                }
            }
        }
        .contentMargins(.bottom, Brand.tabClearance, for: .scrollContent)
    }

    private var wideGuides: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                ForEach(grouped, id: \.0) { group, guides in
                    VStack(alignment: .leading, spacing: 12) {
                        Text(group)
                            .font(.headline)
                            .foregroundStyle(.secondary)
                        LazyVGrid(columns: AdaptiveLayout.adaptiveColumns, spacing: AdaptiveLayout.gridSpacing) {
                            ForEach(guides) { guide in
                                NavigationLink(value: guide.slug) {
                                    guideDirectoryRow(guide)
                                        .padding(16)
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .paperCard()
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, Brand.pagePad)
            .padding(.vertical, 16)
            .padding(.bottom, Brand.tabClearance)
        }
        .background(PaperBackground())
    }

    private func guideDirectoryRow(_ guide: GuideSummary) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(guide.title)
                .font(Brand.display(22, italic: true))
                .foregroundStyle(.primary)
                .fixedSize(horizontal: false, vertical: true)
            Text(guide.dek)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            Text("\(guide.count) places")
                .font(.caption.monospacedDigit())
                .foregroundStyle(.secondary)
        }
        .padding(.vertical, 6)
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
            VStack(alignment: .leading, spacing: 20) {
                Text(guide?.title ?? model.guides.first { $0.slug == slug }?.title ?? "Guide")
                    .font(Brand.display(34, italic: true))
                    .fixedSize(horizontal: false, vertical: true)
                if let dek = guide?.dek {
                    Text(dek).foregroundStyle(.secondary)
                }
                if let intro = guide?.intro {
                    Text(intro)
                        .fixedSize(horizontal: false, vertical: true)
                }
                ForEach(Array((guide?.entries ?? []).enumerated()), id: \.element.placeId) { index, entry in
                    if let place = model.place(id: entry.placeId) {
                        NavigationLink(value: PlaceRoute(id: place.id)) {
                            VStack(alignment: .leading, spacing: 10) {
                                HStack(alignment: .top, spacing: 12) {
                                    Text("\(index + 1)")
                                        .font(.headline.monospacedDigit())
                                        .frame(width: 32, height: 32)
                                        .background(Brand.coral, in: Circle())
                                        .foregroundStyle(.white)
                                        .padding(.top, 10)
                                    PlaceRow(place: place, score: model.score(for: place.id))
                                }
                                if !entry.pullQuote.isEmpty {
                                    Text(entry.pullQuote)
                                        .font(Brand.display(18, italic: true))
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                                if !entry.blurb.isEmpty {
                                    Text(entry.blurb)
                                        .font(.subheadline)
                                        .foregroundStyle(.secondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                            }
                            .padding(14)
                            .paperCard()
                        }
                        .buttonStyle(.plain)
                        .matchedTransitionSource(id: place.id, in: zoom)
                    }
                }
            }
            .padding(.horizontal, Brand.pagePad)
            .padding(.vertical, 16)
            .padding(.bottom, 16)
            .readableColumn()
        }
        .background(PaperBackground())
        .toolbar(.hidden, for: .tabBar)
        .navigationDestination(for: PlaceRoute.self) { route in
            PlaceDetailView(placeID: route.id, zoom: zoom)
        }
        .task {
            guide = try? await model.client.loadGuideDetail(slug: slug)
        }
    }
}
