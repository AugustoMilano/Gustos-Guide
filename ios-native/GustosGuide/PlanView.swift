import SwiftUI
import GustosGuideKit

struct PlanView: View {
    @Environment(AppModel.self) private var model
    @State private var query = ScreenshotLaunch.planQuery ?? ""
    @State private var shuffle = 0
    @State private var share = false
    @FocusState private var composing: Bool
    @Namespace private var zoom

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(PlanMyNightEngine.planTitle())
                        .font(Brand.display(40, italic: true))
                    Text("Say what you want, or the stops in order. Every pick is a place already in the \(model.city.areaPhrase) guide.")
                        .foregroundStyle(.secondary)
                        .padding(.top, 8)
                        .padding(.bottom, 16)
                    composer
                    suggestionPills
                        .padding(.top, 12)
                    if let result {
                        planResults(result)
                            .padding(.top, 20)
                    }
                }
                .padding(.horizontal, Brand.pagePad)
                .padding(.top, 8)
                .padding(.bottom, Brand.tabClearance)
            }
            .background(PaperBackground())
            .scrollDismissesKeyboard(.interactively)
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

    private var composer: some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField(PlanMyNightEngine.placeholder(), text: $query, axis: .vertical)
                .lineLimit(3...6)
                .font(.body)
                .focused($composing)
                .textInputAutocapitalization(.sentences)
            HStack(spacing: 10) {
                if !query.isEmpty {
                    Button {
                        query = ""
                        composing = true
                    } label: {
                        Image(systemName: "xmark")
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .frame(width: 32, height: 32)
                            .background(.quaternary, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Clear plan")
                }
                Spacer()
                Button {
                    composing = false
                } label: {
                    Image(systemName: "arrow.up")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(.white)
                        .frame(width: 34, height: 34)
                        .background(canSubmit ? Brand.coral : Brand.coral.opacity(0.35), in: Circle())
                }
                .buttonStyle(.plain)
                .disabled(!canSubmit)
                .accessibilityLabel("Plan this night")
            }
        }
        .padding(16)
        .background {
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(.ultraThinMaterial)
                .overlay {
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .fill(Color(.secondarySystemGroupedBackground).opacity(0.55))
                }
        }
        .overlay {
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5)
        }
        .shadow(color: .black.opacity(0.06), radius: 12, y: 4)
    }

    private var suggestionPills: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(PlanMyNightEngine.examples(city: model.city), id: \.label) { example in
                    Button(example.label) {
                        query = example.query
                        composing = false
                    }
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(.primary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(.ultraThinMaterial, in: Capsule())
                    .overlay {
                        Capsule()
                            .strokeBorder(Color.primary.opacity(0.08), lineWidth: 0.5)
                    }
                }
            }
        }
        .scrollClipDisabled()
    }

    private func planResults(_ result: NightResult) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(result.summary)
                    .font(Brand.display(24, italic: true))
                Spacer(minLength: 8)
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
                    VStack(alignment: .leading, spacing: 8) {
                        Text(pick.label.uppercased())
                            .font(.caption.weight(.bold))
                            .foregroundStyle(Brand.coral)
                        PlaceRow(place: pick.place, score: model.score(for: pick.place.id))
                        Text(pick.why)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .padding(14)
                    .paperCard()
                }
                .buttonStyle(.plain)
                .matchedTransitionSource(id: pick.place.id, in: zoom)
            }
        }
    }

    private var canSubmit: Bool {
        !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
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
