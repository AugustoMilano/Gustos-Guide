import SwiftUI
import GustosGuideKit

struct HomeView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @State private var showCities = false
    @State private var showAccount = false
    @State private var path = NavigationPath()
    @State private var containerSize: CGSize = .zero
    @Namespace private var zoom

    private var usesWideLayout: Bool {
        AdaptiveLayout.isRegularWidth(horizontalSizeClass, width: containerSize.width)
    }

    private var isCompactHeight: Bool {
        AdaptiveLayout.isCompactHeight(
            width: containerSize.width,
            height: containerSize.height,
            sizeClass: horizontalSizeClass,
            verticalSizeClass: verticalSizeClass
        )
    }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: isCompactHeight ? 18 : 24) {
                    hero
                    if model.failed {
                        Text("The guide list didn't load.")
                            .padding(.horizontal, Brand.pagePad)
                    }
                    top25
                    newThisWeek
                    featuredGuides
                    shortcuts
                }
                .padding(.bottom, Brand.tabClearance)
            }
            .onGeometryChange(for: CGSize.self) { proxy in
                proxy.size
            } action: { size in
                containerSize = size
            }
            .background(PaperBackground())
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        showCities = true
                    } label: {
                        Label(model.city.areaTitle, systemImage: "building.2")
                    }
                    .accessibilityLabel("Switch city, \(model.city.areaTitle)")
                }
                ToolbarItem(placement: .topBarTrailing) {
                    AccountButton()
                }
            }
            .sheet(isPresented: $showCities) { CitySwitcher() }
            .sheet(isPresented: $showAccount) { AccountSheet() }
            .sheet(isPresented: Binding(
                get: { model.account.showSignIn },
                set: { model.account.showSignIn = $0 }
            )) { AccountSheet() }
            .navigationDestination(for: String.self) { id in
                PlaceDetailView(placeID: id, zoom: zoom)
            }
            .navigationDestination(for: GuideSummary.self) { guide in
                GuideDetailView(slug: guide.slug)
            }
            .onAppear { openPendingPlace() }
            .onChange(of: model.pendingPlaceID) { _, _ in
                openPendingPlace()
            }
        }
    }

    private func openPendingPlace() {
        guard model.selectedTab == .home, let id = model.pendingPlaceID else { return }
        path.append(id)
        model.pendingPlaceID = nil
    }

    private var hero: some View {
        VStack(alignment: .leading, spacing: isCompactHeight ? 8 : 12) {
            Text("Gusto's Guide")
                .font(Brand.display(18))
                .foregroundStyle(Brand.cream.opacity(0.8))
            Text(model.city.areaTitle)
                .font(Brand.display(isCompactHeight ? 36 : 44, italic: true))
                .foregroundStyle(Brand.cream)
            Text("\(model.listedPlaces.count) places · \(model.guides.count) guides")
                .foregroundStyle(Brand.cream.opacity(0.85))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(isCompactHeight ? 16 : 24)
        .background(
            LinearGradient(colors: [Brand.navy, Brand.navy.opacity(0.88)], startPoint: .topLeading, endPoint: .bottomTrailing)
        )
        .overlay(alignment: .topTrailing) {
            Circle()
                .fill(Brand.coral.opacity(0.35))
                .frame(width: 140, height: 140)
                .blur(radius: 20)
                .offset(x: 30, y: -40)
        }
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .padding(.horizontal, Brand.pagePad)
        .padding(.top, isCompactHeight ? 4 : 8)
        .frame(maxWidth: usesWideLayout ? 920 : .infinity, alignment: .leading)
        .frame(maxWidth: .infinity, alignment: usesWideLayout ? .center : .leading)
    }

    private var top25: some View {
        let board = Top25Engine.board(region: model.city.region, places: model.regionPlaces, scoreOf: model.score(for:))
        return VStack(alignment: .leading, spacing: 12) {
            Text("Golden Fork Top 25")
                .font(Brand.display(28, italic: true))
                .padding(.horizontal, Brand.pagePad)
            if board.isEmpty {
                Text("Scores are still loading.")
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, Brand.pagePad)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 12) {
                        ForEach(board.prefix(12)) { row in
                            NavigationLink(value: row.place.id) {
                                VStack(alignment: .leading, spacing: 8) {
                                    PlacePhoto(path: row.place.photo.url)
                                        .frame(width: 168, height: 112)
                                    Text("#\(row.rank)")
                                        .font(.caption.weight(.bold))
                                        .foregroundStyle(Brand.coral)
                                    Text(row.place.name)
                                        .font(Brand.display(18, italic: true))
                                        .foregroundStyle(.primary)
                                        .lineLimit(2)
                                        .fixedSize(horizontal: false, vertical: true)
                                    Text("Gusto's Score \(GuideFormat.houseScore(row.score))")
                                        .font(.caption.monospacedDigit())
                                        .foregroundStyle(.secondary)
                                }
                                .frame(width: 168, alignment: .leading)
                            }
                            .matchedTransitionSource(id: row.place.id, in: zoom)
                        }
                    }
                    .padding(.horizontal, Brand.pagePad)
                }
            }
        }
    }

    private var newThisWeek: some View {
        let today = CloseDate.todayISO()
        let list = NewThisWeekEngine.list(places: model.listedPlaces, today: today, scoreOf: model.score(for:))
        let rows = Array(list.places.prefix(6))
        return VStack(alignment: .leading, spacing: 0) {
            Text(NewThisWeekEngine.heading(list.mode))
                .font(Brand.display(28, italic: true))
                .padding(.horizontal, Brand.pagePad)
                .padding(.bottom, 8)
            if usesWideLayout {
                LazyVGrid(columns: AdaptiveLayout.adaptiveColumns, spacing: AdaptiveLayout.gridSpacing) {
                    ForEach(rows) { place in
                        NavigationLink(value: place.id) {
                            PlaceRow(place: place, score: model.score(for: place.id))
                                .padding(.horizontal, 12)
                                .paperCard()
                        }
                        .buttonStyle(.plain)
                        .matchedTransitionSource(id: place.id, in: zoom)
                    }
                }
                .padding(.horizontal, Brand.pagePad)
            } else {
                ForEach(Array(rows.enumerated()), id: \.element.id) { index, place in
                    NavigationLink(value: place.id) {
                        PlaceRow(place: place, score: model.score(for: place.id))
                    }
                    .buttonStyle(.plain)
                    .matchedTransitionSource(id: place.id, in: zoom)
                    .padding(.horizontal, Brand.pagePad)
                    if index < rows.count - 1 {
                        Divider()
                            .padding(.leading, Brand.pagePad + 78)
                            .padding(.trailing, Brand.pagePad)
                    }
                }
            }
        }
    }

    private var featuredGuides: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("City guides")
                .font(Brand.display(28, italic: true))
                .padding(.horizontal, Brand.pagePad)
            if usesWideLayout {
                LazyVGrid(columns: AdaptiveLayout.adaptiveColumns, spacing: AdaptiveLayout.gridSpacing) {
                    ForEach(model.guides.prefix(6)) { guide in
                        NavigationLink(value: guide) {
                            homeGuideCard(guide)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, Brand.pagePad)
            } else {
                ForEach(model.guides.prefix(6)) { guide in
                    NavigationLink(value: guide) {
                        homeGuideCard(guide)
                            .padding(.horizontal, Brand.pagePad)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var shortcuts: some View {
        HStack(spacing: 12) {
            Button {
                model.selectedTab = .explore
            } label: {
                Label("Explore", systemImage: "map")
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
            }
            .buttonStyle(.borderedProminent)
            Button {
                model.selectedTab = .plan
            } label: {
                Label(model.planTitle, systemImage: "moon.stars")
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
            }
            .buttonStyle(.bordered)
        }
        .padding(.horizontal, Brand.pagePad)
        .sensoryFeedback(.selection, trigger: model.selectedTab)
    }

    private func homeGuideCard(_ guide: GuideSummary) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text(guide.group.uppercased())
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.coral)
                Text(guide.title)
                    .font(Brand.display(22, italic: true))
                    .foregroundStyle(.primary)
                    .fixedSize(horizontal: false, vertical: true)
                Text(guide.dek)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer()
            Text("\(guide.count)")
                .font(.headline.monospacedDigit())
                .frame(width: 44)
        }
        .padding(16)
        .paperCard()
    }
}
