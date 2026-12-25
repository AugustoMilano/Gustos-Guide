import SwiftUI
import GustosGuideKit

struct HomeView: View {
    @Environment(AppModel.self) private var model
    @State private var showCities = false
    @State private var path = NavigationPath()
    @Namespace private var zoom

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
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
            }
            .sheet(isPresented: $showCities) { CitySwitcher() }
            .navigationDestination(for: String.self) { id in
                PlaceDetailView(placeID: id, zoom: zoom)
            }
            .navigationDestination(for: GuideSummary.self) { guide in
                GuideDetailView(slug: guide.slug)
            }
            .onChange(of: model.pendingPlaceID) { _, id in
                guard model.selectedTab == .home, let id else { return }
                path.append(id)
                model.pendingPlaceID = nil
            }
        }
    }

    private var hero: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Gusto's Guide")
                .font(Brand.display(18))
                .foregroundStyle(Brand.cream.opacity(0.8))
            Text(model.city.areaTitle)
                .font(Brand.display(44, italic: true))
                .foregroundStyle(Brand.cream)
            Text("\(model.listedPlaces.count) places · \(model.guides.count) guides")
                .foregroundStyle(Brand.cream.opacity(0.85))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(24)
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
        .padding(.top, 8)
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

    private var featuredGuides: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("City guides")
                .font(Brand.display(28, italic: true))
                .padding(.horizontal, Brand.pagePad)
            ForEach(model.guides.prefix(6)) { guide in
                NavigationLink(value: guide) {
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
                    .padding(.horizontal, Brand.pagePad)
                }
                .buttonStyle(.plain)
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
}
