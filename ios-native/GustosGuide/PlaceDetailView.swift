import MapKit
import SwiftUI
import GustosGuideKit

struct PlaceDetailView: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var zoom: Namespace.ID
    var hidesTabBar = true
    var showsNavigationBar = true
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var detail: PlaceDetail?
    @State private var containerWidth: CGFloat = 0
    @State private var photoPage = 0

    private var usesWideLayout: Bool {
        AdaptiveLayout.isRegularWidth(horizontalSizeClass, width: containerWidth)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                PlacePhotoGallery(photos: galleryPhotos, corner: usesWideLayout ? 24 : 0, height: usesWideLayout ? 320 : 280, onPageChange: { photoPage = $0 })
                    .id(placeID)
                    .padding(.horizontal, usesWideLayout ? Brand.pagePad : 0)
                    .padding(.top, usesWideLayout ? 12 : 0)
                VStack(alignment: .leading, spacing: 20) {
                    if let credit = photoCredit {
                        PlacePhotoCredit(photo: credit)
                    }
                    PlaceProfileHeader(placeID: placeID, detail: detail, showsClose: false)
                    PlaceProfileBody(placeID: placeID, detail: detail, hoursExpandable: false)
                }
                .padding(.horizontal, Brand.pagePad)
                .padding(.top, 16)
                .padding(.bottom, 32)
            }
            .readableColumn()
        }
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width
        } action: { width in
            containerWidth = width
        }
        .background(PaperBackground())
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(showsNavigationBar ? .visible : .hidden, for: .navigationBar)
        .toolbarBackground(showsNavigationBar ? .automatic : .hidden, for: .navigationBar)
        .toolbar(hidesTabBar ? .hidden : .automatic, for: .tabBar)
        .navigationTransition(.zoom(sourceID: placeID, in: zoom))
        .task(id: placeID) {
            photoPage = 0
            detail = try? await model.client.loadPlaceDetail(id: placeID)
        }
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var galleryPhotos: [CatalogPhoto] {
        PlaceProfileMedia.photos(detail: detail, place: place)
    }

    private var photoCredit: CatalogPhoto? {
        let photos = galleryPhotos
        guard photos.indices.contains(photoPage) else {
            return PlaceProfileMedia.credit(from: photos.first)
        }
        return PlaceProfileMedia.credit(from: photos[photoPage])
    }
}

struct PlaceMapCard: View {
    @Environment(AppModel.self) private var model
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    let placeID: String
    var bottomInset: CGFloat = 28
    var onClose: () -> Void
    @State private var detail: PlaceDetail?
    @State private var photoPage = 0

    private var photoTopInset: CGFloat {
        horizontalSizeClass == .regular ? 12 : 0
    }

    var body: some View {
        Group {
            if galleryPhotos.isEmpty {
                compactCard
            } else {
                photoCard
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .task(id: placeID) {
            photoPage = 0
            detail = try? await model.client.loadPlaceDetail(id: placeID)
        }
    }

    private var compactCard: some View {
        VStack(spacing: 0) {
            PlaceProfileHeader(placeID: placeID, detail: detail, showsClose: true, compactScore: true, onClose: onClose)
                .padding(.horizontal, Brand.pagePad)
                .padding(.top, 16)
                .padding(.bottom, 12)
            ScrollView {
                PlaceProfileBody(placeID: placeID, detail: detail, hoursExpandable: true)
                    .padding(.horizontal, Brand.pagePad)
                    .padding(.bottom, bottomInset)
            }
        }
    }

    private var photoCard: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                PlacePhotoGallery(photos: galleryPhotos, corner: 20, height: 210, onPageChange: { photoPage = $0 })
                    .padding(.horizontal, 12)
                    .id(placeID)
                VStack(alignment: .leading, spacing: 16) {
                    if let credit = photoCredit {
                        PlacePhotoCredit(photo: credit)
                    }
                    PlaceProfileHeader(placeID: placeID, detail: detail, compactScore: true)
                    PlaceProfileBody(placeID: placeID, detail: detail, hoursExpandable: true)
                }
                .padding(.horizontal, Brand.pagePad)
            }
            .padding(.top, photoTopInset)
            .padding(.bottom, bottomInset)
        }
        .overlay(alignment: .topTrailing) {
            photoCloseButton
                .padding(.top, photoTopInset + 12)
                .padding(.trailing, 24)
        }
    }

    private var photoCloseButton: some View {
        Button(action: onClose) {
            Image(systemName: "xmark")
                .font(.footnote.weight(.bold))
                .foregroundStyle(.white)
                .frame(width: 32, height: 32)
                .background(Color.black.opacity(0.42), in: Circle())
                .background(.ultraThinMaterial, in: Circle())
                .overlay {
                    Circle()
                        .strokeBorder(.white.opacity(0.32), lineWidth: 0.5)
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Close place")
        .accessibilityIdentifier("close-place")
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var galleryPhotos: [CatalogPhoto] {
        PlaceProfileMedia.photos(detail: detail, place: place)
    }

    private var photoCredit: CatalogPhoto? {
        let photos = galleryPhotos
        guard photos.indices.contains(photoPage) else {
            return PlaceProfileMedia.credit(from: photos.first)
        }
        return PlaceProfileMedia.credit(from: photos[photoPage])
    }
}

struct PlaceProfileHeader: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var detail: PlaceDetail?
    var showsClose = false
    var compactScore = false
    var onClose: (() -> Void)? = nil

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 6) {
                Text(place?.name ?? detail?.name ?? "")
                    .font(Brand.display(compactScore || showsClose ? 28 : 34, italic: true))
                    .fixedSize(horizontal: false, vertical: true)
                Text(meta)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                YelpLine(rating: place?.publicRating)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            ScoreBadge(score: model.score(for: placeID), compact: compactScore || showsClose)
            if showsClose {
                Button {
                    onClose?()
                } label: {
                    Image(systemName: "xmark")
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(.primary)
                        .frame(width: 32, height: 32)
                        .background(.ultraThinMaterial, in: Circle())
                        .overlay {
                            Circle()
                                .strokeBorder(Color.primary.opacity(0.10), lineWidth: 0.5)
                        }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close place")
                .accessibilityIdentifier("close-place")
            }
        }
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var meta: String {
        let neighborhood = detail?.neighborhood ?? place?.neighborhood ?? ""
        let category = place?.cuisine.first.map(GuideFormat.cuisineLabel) ?? place?.placeType ?? ""
        let price = GuideFormat.priceLabel(detail?.price ?? place?.price)
        return [neighborhood, category, price].filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

struct PlaceProfileBody: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var detail: PlaceDetail?
    var hoursExpandable = false

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            if let place {
                HoursBreakdown(place: place, expandable: hoursExpandable)
            }
            if let line = detail?.oneLiner ?? place?.oneLiner, !line.isEmpty {
                Text(line)
                    .font(Brand.display(20, italic: true))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let blurb = detail?.blurb, !blurb.isEmpty {
                Text(blurb)
                    .font(.body)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let dishes = detail?.orderThis, !dishes.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Order this")
                        .font(Brand.display(22, italic: true))
                    ForEach(dishes, id: \.dish) { item in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(item.dish).font(.headline)
                            Text(item.note).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            PersonalPlaceActions(placeID: placeID)
            PlaceActionRow(placeID: placeID, detail: detail)
            if let address = addressLine, !address.isEmpty {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Address")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Text(address)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            PlaceGuideChips(placeID: placeID, detail: detail)
        }
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var addressLine: String? {
        let address = detail?.address ?? place?.address ?? ""
        return address.isEmpty ? nil : address
    }
}

struct PlacePhotoGallery: View {
    let photos: [CatalogPhoto]
    var corner: CGFloat = 16
    var height: CGFloat = 220
    var onPageChange: (Int) -> Void = { _ in }
    @State private var page = 0

    var body: some View {
        Group {
            if photos.count > 1 {
                TabView(selection: $page) {
                    ForEach(Array(photos.enumerated()), id: \.offset) { index, photo in
                        PlacePhoto(path: photo.url, corner: corner)
                            .tag(index)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .overlay(alignment: .bottom) {
                    pageDots
                        .padding(.bottom, 10)
                }
            } else {
                PlacePhoto(path: photos.first?.url, corner: corner)
            }
        }
        .frame(height: height)
        .frame(maxWidth: .infinity)
        .clipped()
        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
        .onChange(of: photos.count) { _, count in
            if page >= count { page = 0 }
            onPageChange(page)
        }
        .onChange(of: page) { _, newPage in
            onPageChange(newPage)
        }
        .onAppear { onPageChange(page) }
    }

    private var pageDots: some View {
        HStack(spacing: 6) {
            ForEach(0..<photos.count, id: \.self) { index in
                Circle()
                    .fill(index == page ? Color.white : Color.white.opacity(0.42))
                    .frame(width: index == page ? 7 : 6, height: index == page ? 7 : 6)
            }
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 5)
        .background(.black.opacity(0.32), in: Capsule())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Photo \(page + 1) of \(photos.count)")
    }
}

struct PlacePhotoCredit: View {
    let photo: CatalogPhoto

    var body: some View {
        let text = [photo.credit, photo.license].compactMap { value -> String? in
            guard let value, !value.isEmpty else { return nil }
            return value
        }.joined(separator: " · ")
        if let href = photo.creditUrl, let url = URL(string: href) {
            Link(text, destination: url)
                .font(.caption)
                .foregroundStyle(.secondary)
        } else {
            Text(text)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }
}

struct PlaceActionRow: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var detail: PlaceDetail?
    @State private var share = false
    @State private var actionHaptic = 0

    var body: some View {
        HStack(spacing: 8) {
            Button("Maps") {
                actionHaptic += 1
                Task { await openMaps() }
            }
            .buttonStyle(.borderedProminent)
            if let phone = detail?.phone ?? place?.phone, let url = URL(string: "tel:\(phone.filter { $0.isNumber || $0 == "+" })") {
                Link("Call", destination: url)
                    .buttonStyle(.bordered)
                    .simultaneousGesture(TapGesture().onEnded { actionHaptic += 1 })
            }
            if let website = detail?.website ?? place?.website, let url = URL(string: website) {
                Link(reservationLabel(for: website), destination: url)
                    .buttonStyle(.bordered)
                    .simultaneousGesture(TapGesture().onEnded { actionHaptic += 1 })
            }
            Button("Share") {
                actionHaptic += 1
                share = true
            }
            .buttonStyle(.bordered)
        }
        .sensoryFeedback(.impact(weight: .light), trigger: actionHaptic)
        .sheet(isPresented: $share) {
            ShareSheet(items: [shareText])
        }
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var shareText: String {
        let name = place?.name ?? detail?.name ?? "Gusto's Guide"
        return "\(name) · https://gustosguide.com/p/\(placeID)"
    }

    private func reservationLabel(for website: String) -> String {
        let host = website.lowercased()
        if host.contains("opentable") || host.contains("resy") || host.contains("exploretock") || host.contains("tock.com") {
            return "Reserve"
        }
        return "Website"
    }

    private func openMaps() async {
        if let muid = detail?.muid, let identifier = MKMapItem.Identifier(rawValue: muid) {
            do {
                let item = try await MKMapItemRequest(mapItemIdentifier: identifier).mapItem
                item.openInMaps()
                return
            } catch {
                // Fall through to the published coordinates.
            }
        }
        if let place {
            let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: place.lat, longitude: place.lng)))
            item.name = place.name
            item.openInMaps()
        }
    }
}

struct PlaceGuideChips: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var detail: PlaceDetail?

    var body: some View {
        let guides = matchingGuides
        if !guides.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                Text("Guides")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(guides) { guide in
                            Button(guide.title) {
                                model.pendingGuideSlug = guide.slug
                                model.selectedTab = .guides
                            }
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Brand.card, in: Capsule())
                            .foregroundStyle(Brand.navy)
                        }
                    }
                }
            }
        }
    }

    private var matchingGuides: [GuideSummary] {
        let slugs = detail?.guideSlugs ?? model.place(id: placeID)?.guideSlugs ?? []
        return slugs.compactMap { slug in model.guides.first { $0.slug == slug } }
    }
}

enum PlaceProfileMedia {
    static func photos(detail: PlaceDetail?, place: SlimPlace?) -> [CatalogPhoto] {
        let loaded = (detail?.photos ?? []).filter { $0.url != nil && !$0.isIllustration }
        if !loaded.isEmpty { return loaded }
        if let photo = place?.photo, photo.url != nil, !photo.isIllustration { return [photo] }
        return []
    }

    static func credit(from photo: CatalogPhoto?) -> CatalogPhoto? {
        guard let photo, !photo.credit.isEmpty, photo.credit != "Illustration" else { return nil }
        return photo
    }
}

struct ShareSheet: UIViewControllerRepresentable {
    var items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
