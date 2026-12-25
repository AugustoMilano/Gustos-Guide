import MapKit
import SwiftUI
import GustosGuideKit

struct PlaceDetailView: View {
    @Environment(AppModel.self) private var model
    let placeID: String
    var zoom: Namespace.ID
    @State private var detail: PlaceDetail?
    @State private var share = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                PlacePhoto(path: heroPath, corner: 0)
                    .frame(height: 280)
                    .frame(maxWidth: .infinity)
                    .clipped()
                if let credit = photoCredit {
                    creditLine(credit)
                        .padding(.horizontal, 16)
                }
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(place?.name ?? detail?.name ?? "")
                                .font(Brand.display(34, italic: true))
                            Text(meta)
                                .foregroundStyle(.secondary)
                            YelpLine(rating: place?.publicRating)
                        }
                        Spacer()
                        ScoreBadge(score: model.score(for: placeID))
                    }
                    if let place {
                        HoursBreakdown(place: place)
                    }
                    if let line = detail?.oneLiner ?? place?.oneLiner, !line.isEmpty {
                        Text(line)
                            .font(Brand.display(20, italic: true))
                    }
                    if let blurb = detail?.blurb, !blurb.isEmpty {
                        Text(blurb)
                            .font(.body)
                    }
                    if let dishes = detail?.orderThis, !dishes.isEmpty {
                        Text("Order this")
                            .font(Brand.display(22, italic: true))
                        ForEach(dishes, id: \.dish) { item in
                            VStack(alignment: .leading) {
                                Text(item.dish).font(.headline)
                                Text(item.note).foregroundStyle(.secondary)
                            }
                        }
                    }
                    actionRow
                }
                .padding(16)
                .padding(.bottom, 72)
            }
        }
        .background(PaperBackground())
        .navigationBarTitleDisplayMode(.inline)
        .navigationTransition(.zoom(sourceID: placeID, in: zoom))
        .task { await load() }
        .sheet(isPresented: $share) {
            ShareSheet(items: [shareText])
        }
    }

    private var place: SlimPlace? { model.place(id: placeID) }

    private var heroPhoto: CatalogPhoto? {
        detail?.photos.first(where: { $0.url != nil && !$0.isIllustration }) ?? place?.photo
    }

    private var heroPath: String? { heroPhoto?.url }

    private var photoCredit: CatalogPhoto? {
        guard let photo = heroPhoto, !photo.credit.isEmpty, photo.credit != "Illustration" else { return nil }
        return photo
    }

    @ViewBuilder
    private func creditLine(_ photo: CatalogPhoto) -> some View {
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

    private var meta: String {
        let neighborhood = detail?.neighborhood ?? place?.neighborhood ?? ""
        let address = detail?.address ?? place?.address ?? ""
        return [neighborhood, address].filter { !$0.isEmpty }.joined(separator: " · ")
    }

    private var shareText: String {
        let name = place?.name ?? detail?.name ?? "Gusto's Guide"
        return "\(name) · https://gustosguide.com/p/\(placeID)"
    }

    private var actionRow: some View {
        HStack(spacing: 8) {
            Button("Maps") { Task { await openMaps() } }
                .buttonStyle(.borderedProminent)
            if let phone = detail?.phone ?? place?.phone, let url = URL(string: "tel:\(phone.filter { $0.isNumber || $0 == "+" })") {
                Link("Call", destination: url)
                    .buttonStyle(.bordered)
            }
            if let website = detail?.website ?? place?.website, let url = URL(string: website) {
                Link("Website", destination: url)
                    .buttonStyle(.bordered)
            }
            Button("Share") { share = true }
                .buttonStyle(.bordered)
        }
    }

    private func load() async {
        detail = try? await model.client.loadPlaceDetail(id: placeID)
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

struct ShareSheet: UIViewControllerRepresentable {
    var items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
