import MapKit
import SwiftUI
import UIKit
import GustosGuideKit

struct ExploreView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @State private var query = ""
    @State private var openNow = false
    @State private var cuisine: String?
    @State private var placeType: String?
    @State private var prices: Set<Int> = []
    @State private var unknownPrice = false
    @State private var sort: ExploreSort = .guide
    @State private var selectedID: String?
    @State private var panelDetent: ExplorePanelDetent = .peek
    @State private var panelDragHeight: CGFloat?
    @State private var panelDragStart: CGFloat?
    @State private var position: MapCameraPosition = .automatic
    @State private var visibleBox: AreaBox?
    @State private var pendingArea = false
    @State private var ignoreCameraUntil = Date.distantPast
    @State private var appliedArea: AreaBox?
    @State private var showFilters = false
    @State private var showCities = false
    @State private var path = NavigationPath()
    @State private var sidebarPlaceID: String?
    @State private var searchVisible = true
    @State private var lastScrollOffset: CGFloat = 0
    @State private var ignoreSearchScrollUntil = Date.distantPast
    @State private var listCanScroll = false
    @State private var mapMoving = false
    @State private var mapSettleTask: Task<Void, Never>?
    @State private var containerSize: CGSize = .zero
    @State private var topSafeInset: CGFloat = 59
    @State private var didFitCity = false
    @State private var openedPlaceFromList = false
    @State private var layoutTransition = false
    @State private var exploreEntryReset = false
    @State private var handledExploreEntrySerial = 0
    @State private var searchEntryActive = false
    @FocusState private var searchFocused: Bool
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

    private var showsPlacesPanel: Bool {
        ExploreNavigation.shouldPresentPlacesPanel(
            isExploreTab: model.selectedTab == .explore,
            pathEmpty: path.isEmpty,
            wideLayout: usesWideLayout
        )
    }

    private var panelHeight: CGFloat {
        if let panelDragHeight { return panelDragHeight }
        return ExploreNavigation.panelHeight(
            detent: panelDetent,
            containerHeight: max(containerSize.height, 1),
            tabClearance: Brand.tabClearance,
            compactHeight: isCompactHeight
        )
    }

    var body: some View {
        NavigationStack(path: $path) {
            ZStack(alignment: .top) {
                map
                if usesWideLayout {
                    wideExploreChrome
                } else {
                    compactExploreChrome
                }
            }
            .onGeometryChange(for: CGSize.self) { proxy in
                proxy.size
            } action: { size in
                containerSize = size
            }
            .onGeometryChange(for: CGFloat.self) { proxy in
                proxy.safeAreaInsets.top
            } action: { inset in
                // The Explore root ignores the top safe area, so a reported 0 is not a real inset.
                if inset > 0 { topSafeInset = inset }
            }
            .ignoresSafeArea(edges: .top)
            .toolbar(path.isEmpty ? .hidden : .visible, for: .navigationBar)
            .toolbarBackground(path.isEmpty ? .hidden : .automatic, for: .navigationBar)
            .overlay(alignment: .bottom) {
                if showsPlacesPanel {
                    placesPanel
                }
            }
            .overlay {
                MapEdgeBackHost(enabled: path.isEmpty && model.selectedTab == .explore) {
                    model.leaveExplore()
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
            .simultaneousGesture(mapEdgeBackGesture, including: path.isEmpty ? .all : .none)
            .sheet(isPresented: $showFilters) { filterSheet }
            .sheet(isPresented: $showCities) { CitySwitcher() }
            .navigationDestination(for: String.self) { id in
                PlaceDetailView(placeID: id, zoom: zoom)
            }
            .onAppear {
                fitCityIfNeeded(cityChanged: false)
                applyExploreEntryIfNeeded()
                openPendingPlace()
                if ExploreNavigation.shouldCollapsePlacesPanel(
                    selectedID: selectedID,
                    searchActive: searchEntryActive || searchFocused
                ) {
                    panelDetent = .peek
                }
            }
            .onChange(of: path.isEmpty) { _, isEmpty in
                if isEmpty {
                    if exploreEntryReset {
                        exploreEntryReset = false
                        openedPlaceFromList = false
                        layoutTransition = false
                        return
                    }
                    if ExploreNavigation.shouldClearSelectionWhenPathEmpties(
                        openedFromList: openedPlaceFromList,
                        layoutTransition: layoutTransition
                    ) {
                        selectedID = nil
                    } else {
                        selectedID = ExploreNavigation.selectionAfterReturningFromPlace(
                            openedFromList: false,
                            selectedID: selectedID
                        )
                    }
                    openedPlaceFromList = false
                    layoutTransition = false
                    panelDetent = selectedID == nil ? .peek : .medium
                }
            }
            .onChange(of: model.exploreEntrySerial) { _, _ in
                applyExploreEntryIfNeeded()
                openPendingPlace()
            }
            .onChange(of: isCompactHeight) { _, _ in
                if panelDetent == .peek {
                    panelDetent = .peek
                }
            }
            .onChange(of: usesWideLayout) { _, wide in
                adaptExploreLayout(wide: wide)
            }
            .onChange(of: model.city) { _, _ in
                appliedArea = nil
                selectedID = nil
                sidebarPlaceID = nil
                path = NavigationPath()
                didFitCity = false
                fitCityIfNeeded(cityChanged: true)
            }
            .onChange(of: model.catalogRevision) { _, _ in
                fitCityIfNeeded(cityChanged: false)
            }
            .onChange(of: model.location.fixSerial) { _, _ in
                focusNearMe()
            }
            .onChange(of: model.pendingPlaceID) { _, _ in
                openPendingPlace()
            }
        }
    }

    private var compactExploreChrome: some View {
        VStack(spacing: 10) {
            exploreTopBar
            searchThisAreaButton
        }
        .padding(.top, topSafeInset)
    }

    private var wideExploreChrome: some View {
        HStack(alignment: .top, spacing: 0) {
            exploreSidebar
            VStack(spacing: 10) {
                HStack {
                    mapBackButton
                    Spacer(minLength: 0)
                    nearMeButton
                        .opacity(mapMoving ? 0 : 1)
                        .offset(y: mapMoving ? -8 : 0)
                        .allowsHitTesting(!mapMoving)
                        .accessibilityHidden(mapMoving)
                }
                .padding(.horizontal, 16)
                searchThisAreaButton
                Spacer(minLength: 0)
            }
            .padding(.top, topSafeInset + 52)
            .padding(.leading, 8)
        }
        .safeAreaPadding(.bottom)
    }

    @ViewBuilder
    private var searchThisAreaButton: some View {
        if pendingArea && selectedID == nil {
            Button("Search this area") {
                appliedArea = visibleBox
                pendingArea = false
                if !usesWideLayout { panelDetent = .medium }
            }
            .buttonStyle(.borderedProminent)
            .sensoryFeedback(.impact, trigger: appliedArea)
            .opacity(mapMoving ? 0 : 1)
            .offset(y: mapMoving ? -8 : 0)
            .allowsHitTesting(!mapMoving)
            .accessibilityHidden(mapMoving)
        }
    }

    private var exploreSidebar: some View {
        Group {
            if let sidebarPlaceID {
                VStack(spacing: 0) {
                    HStack {
                        Button {
                            self.sidebarPlaceID = nil
                            selectedID = nil
                        } label: {
                            Label("Places", systemImage: "chevron.left")
                                .font(.headline)
                        }
                        .buttonStyle(.plain)
                        Spacer()
                    }
                    .padding(.horizontal, Brand.pagePad)
                    .padding(.top, 16)
                    .padding(.bottom, 4)
                    PlaceDetailView(placeID: sidebarPlaceID, zoom: zoom, hidesTabBar: false, showsNavigationBar: false)
                }
            } else if let selectedID, model.place(id: selectedID) != nil {
                PlaceMapCard(placeID: selectedID) {
                    clearSelectedPlace()
                }
                .id(selectedID)
            } else {
                sheet
            }
        }
        .frame(width: AdaptiveLayout.sidebarWidth)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .strokeBorder(.white.opacity(0.38), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.16), radius: 22, y: 8)
        .padding(.leading, AdaptiveLayout.sidebarInset)
        .padding(.vertical, AdaptiveLayout.sidebarInset)
        .padding(.top, topSafeInset)
        .padding(.bottom, Brand.tabClearance - 24)
    }

    private var filteredHits: [RegionSearchHit] {
        let near = model.location.spot.flatMap { spot in
            NearMeEngine.isFarFromCity(spot: spot, places: model.listedPlaces.map(\.coordinate)) ? nil : spot
        }
        return SearchEngine.regionSearch(
            city: model.city,
            currentPlaces: model.listedPlaces,
            regionPlaces: model.regionPlaces.filter(\.isListed),
            filters: ExploreFilters(
                query: query,
                openNow: openNow,
                cuisine: cuisine,
                placeType: placeType,
                price: PriceChoice(prices: prices, unknown: unknownPrice),
                sort: sort == .distance && near == nil ? .guide : sort
            ),
            area: appliedArea,
            scoreOf: model.score(for:),
            distanceOf: { place in
                guard let near else { return nil }
                return NearMeEngine.distanceKm(near, place.coordinate)
            }
        )
    }

    private var filtered: [SlimPlace] {
        filteredHits.map(\.place)
    }

    private var map: some View {
        Map(position: $position, selection: $selectedID) {
            ForEach(clustered, id: \.id) { item in
                if item.places.count == 1, let place = item.places.first {
                    Marker(place.name, coordinate: CLLocationCoordinate2D(latitude: place.lat, longitude: place.lng))
                        .tint(place.id == selectedID ? Brand.coral : Brand.navy)
                        .tag(place.id)
                } else {
                    Annotation(item.title, coordinate: item.coordinate) {
                        Text("\(item.places.count)")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.white)
                            .padding(8)
                            .background(Brand.navy, in: Circle())
                    }
                    .tag(item.id)
                }
            }
            if let spot = model.location.spot {
                Annotation("You", coordinate: CLLocationCoordinate2D(latitude: spot.lat, longitude: spot.lng)) {
                    Circle().fill(Brand.coral).frame(width: 12, height: 12)
                }
            }
        }
        .mapStyle(.standard(pointsOfInterest: .excludingAll))
        .onMapCameraChange(frequency: .continuous) { _ in
            hideMapChromeWhileMoving()
        }
        .onMapCameraChange(frequency: .onEnd) { context in
            let region = context.region
            visibleBox = AreaBox(
                south: region.center.latitude - region.span.latitudeDelta / 2,
                north: region.center.latitude + region.span.latitudeDelta / 2,
                west: region.center.longitude - region.span.longitudeDelta / 2,
                east: region.center.longitude + region.span.longitudeDelta / 2
            )
            if Date() >= ignoreCameraUntil {
                pendingArea = true
            }
            revealMapChromeWhenSettled()
        }
        .onChange(of: selectedID) { _, id in
            if let id, id.hasPrefix("c-") {
                zoomToCluster(id)
                selectedID = nil
                return
            }
            if id != nil {
                searchEntryActive = false
                if usesWideLayout, sidebarPlaceID != nil, sidebarPlaceID != id {
                    sidebarPlaceID = nil
                }
                if !usesWideLayout { panelDetent = .medium }
            } else {
                sidebarPlaceID = nil
                if !usesWideLayout, ExploreNavigation.shouldCollapsePlacesPanel(
                    selectedID: selectedID,
                    searchActive: searchEntryActive || searchFocused
                ) {
                    panelDetent = .peek
                }
            }
        }
        .sensoryFeedback(.selection, trigger: selectedID)
        .ignoresSafeArea(edges: [.top, .bottom])
    }

    private var mapBackButton: some View {
        Button {
            model.leaveExplore()
        } label: {
            Label("Back", systemImage: "chevron.left")
                .font(.headline)
                .foregroundStyle(.primary)
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .background(.ultraThinMaterial, in: Capsule())
                .overlay {
                    Capsule()
                        .strokeBorder(.white.opacity(0.45), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Back")
        .accessibilityIdentifier("explore-back")
    }

    private var mapEdgeBackGesture: some Gesture {
        DragGesture(minimumDistance: 20, coordinateSpace: .local)
            .onEnded { value in
                guard path.isEmpty else { return }
                if ExploreNavigation.shouldLeaveMapOnEdgeSwipe(
                    startX: value.startLocation.x,
                    translationX: value.translation.width,
                    translationY: value.translation.height
                ) {
                    model.leaveExplore()
                }
            }
    }

    private var placesPanel: some View {
        VStack(spacing: 0) {
            Capsule()
                .fill(Color.secondary.opacity(0.45))
                .frame(width: 36, height: 5)
                .padding(.top, 10)
                .padding(.bottom, 10)
                .frame(maxWidth: .infinity)
                .frame(height: 28)
                .contentShape(Rectangle())
                .highPriorityGesture(panelDrag)
                .onTapGesture { cyclePanelDetent() }
                .accessibilityLabel("Resize places")
                .accessibilityIdentifier("explore-panel-handle")
            sheet
        }
        .frame(height: panelHeight, alignment: .top)
        .frame(maxWidth: .infinity)
        .background(.regularMaterial)
        .clipShape(UnevenRoundedRectangle(topLeadingRadius: 28, bottomLeadingRadius: 0, bottomTrailingRadius: 0, topTrailingRadius: 28, style: .continuous))
        .shadow(color: .black.opacity(0.12), radius: 18, y: -4)
        .padding(.bottom, Brand.tabClearance)
    }

    private var panelDrag: some Gesture {
        DragGesture(minimumDistance: 8)
            .onChanged { value in
                if panelDragStart == nil {
                    panelDragStart = ExploreNavigation.panelHeight(
                        detent: panelDetent,
                        containerHeight: max(containerSize.height, 1),
                        tabClearance: Brand.tabClearance,
                        compactHeight: isCompactHeight
                    )
                }
                let proposed = (panelDragStart ?? panelHeight) - value.translation.height
                let minHeight = ExploreNavigation.panelHeight(
                    detent: .peek,
                    containerHeight: max(containerSize.height, 1),
                    tabClearance: Brand.tabClearance,
                    compactHeight: isCompactHeight
                )
                let maxHeight = ExploreNavigation.panelHeight(
                    detent: .large,
                    containerHeight: max(containerSize.height, 1),
                    tabClearance: Brand.tabClearance,
                    compactHeight: isCompactHeight
                )
                panelDragHeight = min(maxHeight, max(minHeight, proposed))
            }
            .onEnded { value in
                let current = panelDragHeight ?? panelHeight
                panelDragHeight = nil
                panelDragStart = nil
                let flickedDown = value.predictedEndTranslation.height > 80
                if selectedID != nil && flickedDown && panelDetent != .large {
                    clearSelectedPlace()
                    return
                }
                panelDetent = ExploreNavigation.snappedDetent(
                    height: current,
                    containerHeight: max(containerSize.height, 1),
                    tabClearance: Brand.tabClearance,
                    compactHeight: isCompactHeight
                )
            }
    }

    private func cyclePanelDetent() {
        switch panelDetent {
        case .peek: panelDetent = .medium
        case .medium: panelDetent = .large
        case .large: panelDetent = .peek
        }
    }

    private var citySwitcherButton: some View {
        Button {
            showCities = true
        } label: {
            Text(model.city.areaTitle)
                .font(.headline)
                .foregroundStyle(.primary)
                .padding(.horizontal, 14)
                .padding(.vertical, 9)
                .background(.ultraThinMaterial, in: Capsule())
                .overlay {
                    Capsule()
                        .strokeBorder(.white.opacity(0.45), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Switch city, \(model.city.areaTitle)")
    }

    private var nearMeButton: some View {
        Button("Near me") { model.location.request() }
            .font(.headline)
            .foregroundStyle(Brand.coral)
            .padding(.horizontal, 14)
            .padding(.vertical, 9)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay {
                Capsule()
                    .strokeBorder(.white.opacity(0.45), lineWidth: 0.5)
            }
            .accessibilityLabel("Near me")
    }

    private var exploreTopBar: some View {
        HStack(spacing: 10) {
            mapBackButton
            citySwitcherButton
                .opacity(mapMoving ? 0 : 1)
                .offset(y: mapMoving ? -8 : 0)
                .allowsHitTesting(!mapMoving)
                .accessibilityHidden(mapMoving)
            Spacer(minLength: 8)
            nearMeButton
                .opacity(mapMoving ? 0 : 1)
                .offset(y: mapMoving ? -8 : 0)
                .allowsHitTesting(!mapMoving)
                .accessibilityHidden(mapMoving)
        }
        .padding(.horizontal, 16)
        .shadow(color: .black.opacity(0.08), radius: 10, y: 2)
    }

    private func hideMapChromeWhileMoving() {
        mapSettleTask?.cancel()
        guard !mapMoving else { return }
        withAnimation(.easeOut(duration: 0.18)) {
            mapMoving = true
        }
    }

    private func revealMapChromeWhenSettled() {
        mapSettleTask?.cancel()
        mapSettleTask = Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(1750))
            guard !Task.isCancelled else { return }
            withAnimation(.easeInOut(duration: 0.4)) {
                mapMoving = false
            }
        }
    }

    private var clustered: [MapCluster] {
        let places = filtered
        guard let box = visibleBox else {
            return places.map { MapCluster(id: $0.id, places: [$0]) }
        }
        let span = max(box.north - box.south, 0.01)
        if span < 0.08 || places.count < 40 {
            return places.map { MapCluster(id: $0.id, places: [$0]) }
        }
        let step = span / 8
        var buckets: [String: [SlimPlace]] = [:]
        for place in places {
            let key = "\(Int((place.lat / step).rounded())):\(Int((place.lng / step).rounded()))"
            buckets[key, default: []].append(place)
        }
        return buckets.map { key, group in
            MapCluster(id: group.count == 1 ? group[0].id : "c-\(key)", places: group)
        }
    }

    private var sheet: some View {
        Group {
            if let selectedID, !usesWideLayout, model.place(id: selectedID) != nil {
                PlaceMapCard(placeID: selectedID) {
                    clearSelectedPlace()
                }
                .id(selectedID)
            } else {
                placeList
            }
        }
        .padding(.top, 16)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .clipped()
        .onChange(of: query) { _, _ in
            if searchHasActiveQuery { revealSearch() }
        }
        .onChange(of: searchFocused) { _, focused in
            if focused { revealSearch() }
        }
    }

    private var placeList: some View {
        VStack(spacing: 0) {
            sheetControls
            List {
                ForEach(filteredHits) { hit in
                    Button {
                        openPlace(hit.place.id)
                    } label: {
                        PlaceRow(
                            place: hit.place,
                            score: model.score(for: hit.place.id),
                            distance: distanceLabel(hit.place),
                            areaLabel: hit.areaLabel
                        )
                    }
                    .buttonStyle(.plain)
                    .listRowInsets(EdgeInsets(top: 6, leading: usesWideLayout ? 16 : Brand.pagePad, bottom: 6, trailing: usesWideLayout ? 16 : Brand.pagePad))
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .scrollDismissesKeyboard(.interactively)
            .clipped()
            .onScrollGeometryChange(for: ListScrollSample.self) { geometry in
                ListScrollSample(
                    offset: geometry.contentOffset.y,
                    canScroll: geometry.contentSize.height > geometry.containerSize.height + 80
                )
            } action: { _, sample in
                listCanScroll = sample.canScroll
                updateSearchVisibility(offset: sample.offset)
            }
        }
    }

    private var sheetControls: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 12) {
                if usesWideLayout {
                    citySwitcherButton
                }
                Text("\(filteredHits.count) places")
                    .font(Brand.display(22, italic: true))
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 8)
                filtersButton
            }
            .padding(.horizontal, usesWideLayout ? 16 : Brand.pagePad)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    chip("Open now", on: openNow) { openNow.toggle() }
                    ForEach(ExploreSort.allCases, id: \.self) { option in
                        chip(option.label, on: sort == option) { sort = option }
                    }
                }
                .padding(.horizontal, usesWideLayout ? 16 : Brand.pagePad)
            }
            if searchVisible {
                glassSearchBar
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .padding(.bottom, 14)
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: searchVisible)
    }

    private var filtersButton: some View {
        Button {
            showFilters = true
        } label: {
            HStack(spacing: 6) {
                Image(systemName: "slider.horizontal.3")
                    .font(.subheadline.weight(.semibold))
                Text("Filters")
                    .font(.subheadline.weight(.semibold))
                if activeFilterCount > 0 {
                    Text("\(activeFilterCount)")
                        .font(.caption2.weight(.bold).monospacedDigit())
                        .foregroundStyle(Brand.cream)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Brand.navy, in: Capsule())
                }
            }
            .foregroundStyle(.primary)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay {
                Capsule()
                    .strokeBorder(Color.primary.opacity(0.10), lineWidth: 0.5)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(activeFilterCount > 0 ? "Filters, \(activeFilterCount) active" : "Filters")
    }

    private var activeFilterCount: Int {
        var count = 0
        if openNow { count += 1 }
        if cuisine != nil { count += 1 }
        if placeType != nil { count += 1 }
        if !prices.isEmpty || unknownPrice { count += 1 }
        return count
    }

    private var glassSearchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .font(.body.weight(.semibold))
                .foregroundStyle(.secondary)
            TextField("Search \(model.city.areaPhrase)", text: $query)
                .focused($searchFocused)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
            if !query.isEmpty {
                Button {
                    query = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.body)
                        .foregroundStyle(.secondary)
                }
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
        .background(.ultraThinMaterial, in: Capsule())
        .overlay {
            Capsule()
                .strokeBorder(Color.primary.opacity(0.10), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.06), radius: 8, y: 2)
        .padding(.horizontal, usesWideLayout ? 16 : Brand.pagePad)
    }

    private var searchHasActiveQuery: Bool {
        !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func revealSearch() {
        setSearchVisible(true)
    }

    private func setSearchVisible(_ visible: Bool) {
        guard searchVisible != visible else { return }
        ignoreSearchScrollUntil = Date().addingTimeInterval(0.45)
        withAnimation(.spring(response: 0.28, dampingFraction: 0.86)) {
            searchVisible = visible
        }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(500))
            settleSearchVisibility()
        }
    }

    private func settleSearchVisibility() {
        if searchFocused || searchHasActiveQuery || !listCanScroll {
            revealSearch()
            return
        }
        if lastScrollOffset <= 12 {
            revealSearch()
        }
    }

    private func updateSearchVisibility(offset: CGFloat) {
        let previous = lastScrollOffset
        lastScrollOffset = offset
        if searchFocused || searchHasActiveQuery || !listCanScroll {
            revealSearch()
            return
        }
        let hidingClamp = Date() < ignoreSearchScrollUntil && !searchVisible
        if offset <= 12 {
            if hidingClamp { return }
            revealSearch()
            return
        }
        let delta = offset - previous
        if hidingClamp && delta < 0 && delta > -80 {
            return
        }
        if delta > 8 {
            setSearchVisible(false)
        } else if delta < -8 {
            revealSearch()
        }
    }

    private var filterSheet: some View {
        NavigationStack {
            Form {
                Picker("Cuisine", selection: Binding(get: { cuisine ?? "" }, set: { cuisine = $0.isEmpty ? nil : $0 })) {
                    Text("Any").tag("")
                    ForEach(cuisines, id: \.self) { Text(GuideFormat.cuisineLabel($0)).tag($0) }
                }
                Picker("Type", selection: Binding(get: { placeType ?? "" }, set: { placeType = $0.isEmpty ? nil : $0 })) {
                    Text("Any").tag("")
                    ForEach(types, id: \.self) { Text($0).tag($0) }
                }
                Section("Price") {
                    ForEach([1, 2, 3, 4], id: \.self) { tier in
                        Toggle(GuideFormat.priceLabel(tier), isOn: Binding(
                            get: { prices.contains(tier) },
                            set: { on in
                                if on { prices.insert(tier) } else { prices.remove(tier) }
                            }
                        ))
                    }
                    Toggle("Unpriced", isOn: $unknownPrice)
                }
            }
            .navigationTitle("Filters")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { showFilters = false }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private var cuisines: [String] {
        Array(Set(model.listedPlaces.flatMap(\.cuisine))).sorted()
    }

    private var types: [String] {
        Array(Set(model.listedPlaces.map(\.placeType).filter { !$0.isEmpty })).sorted()
    }

    private func chip(_ title: String, on: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(on ? Brand.navy : Brand.card, in: Capsule())
                .foregroundStyle(on ? Brand.cream : Brand.navy)
        }
        .sensoryFeedback(.selection, trigger: on)
    }

    private func distanceLabel(_ place: SlimPlace) -> String? {
        guard let spot = model.location.spot,
              !NearMeEngine.isFarFromCity(spot: spot, places: model.listedPlaces.map(\.coordinate))
        else { return nil }
        return NearMeEngine.formatDistance(km: NearMeEngine.distanceKm(spot, place.coordinate), city: model.city)
    }

    private func clearSelectedPlace() {
        selectedID = nil
        sidebarPlaceID = nil
        openedPlaceFromList = false
        if !usesWideLayout {
            panelDetent = .peek
        }
    }

    private func openPlace(_ id: String) {
        selectedID = id
        openedPlaceFromList = true
        if usesWideLayout {
            sidebarPlaceID = id
        } else if path.isEmpty {
            path.append(id)
        }
    }

    private func applyExploreEntryIfNeeded() {
        guard model.selectedTab == .explore else { return }
        guard model.exploreEntrySerial != handledExploreEntrySerial else { return }
        handledExploreEntrySerial = model.exploreEntrySerial
        guard ExploreNavigation.shouldResetExploreForIncomingLink() else { return }
        exploreEntryReset = !path.isEmpty
        path = NavigationPath()
        openedPlaceFromList = false
        layoutTransition = false
        searchFocused = false
        searchEntryActive = model.pendingExploreSearch
        selectedID = nil
        sidebarPlaceID = nil
        panelDetent = ExploreNavigation.placesPanelDetentAfterExploreEntry(focusSearch: model.pendingExploreSearch)
        if model.pendingExploreSearch {
            searchVisible = true
            searchFocused = true
            model.pendingExploreSearch = false
        }
    }

    private func adaptExploreLayout(wide: Bool) {
        // Keep this flag until the path handler runs. Clearing the compact path is a layout move, not Back.
        layoutTransition = !path.isEmpty
        if wide {
            if sidebarPlaceID == nil, let selectedID, path.isEmpty == false {
                sidebarPlaceID = selectedID
            }
            path = NavigationPath()
        } else if let sidebarPlaceID {
            path = NavigationPath()
            path.append(sidebarPlaceID)
            self.sidebarPlaceID = nil
        }
        if !wide {
            panelDetent = selectedID == nil ? .peek : .medium
        }
    }

    private func openPendingPlace() {
        guard model.selectedTab == .explore, let id = model.pendingPlaceID else { return }
        if usesWideLayout {
            if sidebarPlaceID == nil { openPlace(id) }
        } else if path.isEmpty {
            path.append(id)
        }
        model.pendingPlaceID = nil
    }

    private func focusNearMe() {
        guard let spot = model.location.spot else { return }
        let pins = model.listedPlaces.map(\.coordinate)
        guard NearMeEngine.shouldFocusNearMe(spot: spot, places: pins) else { return }
        ignoreCameraUntil = Date().addingTimeInterval(1.2)
        pendingArea = false
        position = .region(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: spot.lat, longitude: spot.lng),
            latitudinalMeters: 1800,
            longitudinalMeters: 1800
        ))
        sort = .distance
    }

    private func zoomToCluster(_ id: String) {
        guard let cluster = clustered.first(where: { $0.id == id }) else { return }
        ignoreCameraUntil = Date().addingTimeInterval(1.2)
        pendingArea = false
        position = .region(MKCoordinateRegion(
            center: cluster.coordinate,
            latitudinalMeters: 1400,
            longitudinalMeters: 1400
        ))
    }

    private func fitCityIfNeeded(cityChanged: Bool) {
        guard ExploreNavigation.shouldFitCityCamera(alreadyFitted: didFitCity, cityChanged: cityChanged) else { return }
        let cities = model.listedPlaces.map(\.city.rawValue)
        guard ExploreNavigation.placesMatchCity(placeCities: cities, city: model.city.rawValue) else {
            didFitCity = false
            return
        }
        didFitCity = ExploreNavigation.cityCameraFitCompleted(fitSucceeded: fitCity())
    }

    @discardableResult
    private func fitCity() -> Bool {
        guard let box = ExploreArea.pinBox(model.listedPlaces.map(\.coordinate)) else { return false }
        position = .region(MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: (box.south + box.north) / 2, longitude: (box.west + box.east) / 2),
            span: MKCoordinateSpan(latitudeDelta: max(0.08, (box.north - box.south) * 1.3), longitudeDelta: max(0.08, (box.east - box.west) * 1.3))
        ))
        pendingArea = false
        ignoreCameraUntil = Date().addingTimeInterval(1.2)
        return true
    }
}

private struct MapCluster: Identifiable {
    var id: String
    var places: [SlimPlace]

    var coordinate: CLLocationCoordinate2D {
        let lat = places.map(\.lat).reduce(0, +) / Double(places.count)
        let lng = places.map(\.lng).reduce(0, +) / Double(places.count)
        return CLLocationCoordinate2D(latitude: lat, longitude: lng)
    }

    var title: String { "\(places.count) places" }
}

private struct ListScrollSample: Equatable {
    var offset: CGFloat
    var canScroll: Bool
}

/// Installs a screen-edge back recognizer on the window so MapKit cannot swallow the swipe,
/// while hit testing still reaches the map, list, and iPad sidebar.
private struct MapEdgeBackHost: UIViewRepresentable {
    var enabled: Bool
    var onBack: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onBack: onBack)
    }

    func makeUIView(context: Context) -> EdgeBackView {
        let view = EdgeBackView()
        view.coordinator = context.coordinator
        view.isEnabled = enabled
        return view
    }

    func updateUIView(_ uiView: EdgeBackView, context: Context) {
        context.coordinator.onBack = onBack
        uiView.coordinator = context.coordinator
        uiView.isEnabled = enabled
        uiView.syncRecognizer()
    }

    static func dismantleUIView(_ uiView: EdgeBackView, coordinator: Coordinator) {
        uiView.removeRecognizer()
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var onBack: () -> Void

        init(onBack: @escaping () -> Void) {
            self.onBack = onBack
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            true
        }
    }
}

private final class EdgeBackView: UIView {
    weak var coordinator: MapEdgeBackHost.Coordinator?
    var isEnabled = false
    private var recognizer: UIScreenEdgePanGestureRecognizer?

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isUserInteractionEnabled = false
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        syncRecognizer()
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        nil
    }

    func syncRecognizer() {
        guard isEnabled, window != nil else {
            removeRecognizer()
            return
        }
        if recognizer == nil, let window {
            let pan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleEdgePan(_:)))
            pan.edges = .left
            pan.cancelsTouchesInView = false
            pan.delegate = coordinator
            window.addGestureRecognizer(pan)
            recognizer = pan
        }
        recognizer?.isEnabled = isEnabled
        recognizer?.delegate = coordinator
    }

    func removeRecognizer() {
        if let recognizer {
            recognizer.view?.removeGestureRecognizer(recognizer)
        }
        recognizer = nil
    }

    @objc private func handleEdgePan(_ gesture: UIScreenEdgePanGestureRecognizer) {
        guard isEnabled, gesture.state == .ended else { return }
        let translation = gesture.translation(in: gesture.view)
        if ExploreNavigation.shouldLeaveMapOnEdgeSwipe(
            startX: 0,
            translationX: translation.x,
            translationY: translation.y
        ) {
            coordinator?.onBack()
        }
    }
}
