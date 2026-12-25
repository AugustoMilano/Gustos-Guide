import SwiftUI
import GustosGuideKit

struct PlanView: View {
    @Environment(AppModel.self) private var model
    @State private var query = ScreenshotLaunch.planQuery ?? ""
    @State private var shuffle = 0
    @State private var share = false
    @Namespace private var zoom

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(PlanMyNightEngine.planTitle())
                        .font(Brand.display(40, italic: true))
                    Text("Say what you want, or the stops in order. Every pick is a place already in the \(model.city.areaPhrase) guide.")
                        .foregroundStyle(.secondary)
                    TextField(PlanMyNightEngine.placeholder(), text: $query, axis: .vertical)
                        .lineLimit(3...6)
                        .textFieldStyle(.roundedBorder)
                    HStack {
                        ForEach(PlanMyNightEngine.examples(city: model.city), id: \.label) { example in
                            Button(example.label) {
                                query = example.query
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                    if let result {
                        HStack {
                            Text(result.summary)
                                .font(Brand.display(24, italic: true))
                            Spacer()
                            Button("Shuffle") { shuffle += 1 }
                                .buttonStyle(.bordered)
                            Button("Share") { share = true }
                                .buttonStyle(.borderedProminent)
                        }
                        ForEach(result.gaps, id: \.self) { gap in
                            Text(gap).font(.footnote).foregroundStyle(.secondary)
                        }
                        ForEach(Array(result.picks.enumerated()), id: \.element.id) { index, pick in
                            if index > 0, result.legs.indices.contains(index - 1) {
                                Text(result.legs[index - 1].label)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            NavigationLink(value: pick.place.id) {
                                VStack(alignment: .leading, spacing: 6) {
                                    Text(pick.label.uppercased())
                                        .font(.caption.weight(.bold))
                                        .foregroundStyle(Brand.coral)
                                    PlaceRow(place: pick.place, score: model.score(for: pick.place.id))
                                    Text(pick.why)
                                        .font(.footnote)
                                        .foregroundStyle(.secondary)
                                }
                                .padding(12)
                                .paperCard()
                            }
                            .buttonStyle(.plain)
                            .matchedTransitionSource(id: pick.place.id, in: zoom)
                        }
                    }
                }
                .padding(16)
            }
            .background(PaperBackground())
            .navigationDestination(for: String.self) { id in
                PlaceDetailView(placeID: id, zoom: zoom)
            }
            .sheet(isPresented: $share) {
                if let result {
                    ShareSheet(items: [PlanMyNightEngine.shareText(result: result, city: model.city, query: query)])
                }
            }
            .sensoryFeedback(.impact, trigger: shuffle)
        }
    }

    private var result: NightResult? {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        return PlanMyNightEngine.planNight(
            query: trimmed,
            city: model.city,
            places: model.listedPlaces,
            guides: model.guides,
            scoreOf: model.score(for:),
            shuffle: shuffle
        )
    }
}
