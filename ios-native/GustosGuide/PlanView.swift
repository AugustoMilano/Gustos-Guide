import SwiftUI
import GustosGuideKit

struct PlanView: View {
    @Environment(AppModel.self) private var model
    @State private var query = ScreenshotLaunch.planQuery ?? ""
    @State private var shuffle = 0
    @State private var share = false
    @State private var selectedChip: String?
    @State private var chipHaptic = 0
    @State private var submitHaptic = 0
    @State private var clearHaptic = 0
    @State private var shareHaptic = 0
    @State private var chips: [(label: String, query: String)] = []
    @State private var chipDayPart = PlanMyNightEngine.dayPart()
    @Environment(\.scenePhase) private var scenePhase
    @FocusState private var composing: Bool
    @Namespace private var zoom

    private let chipSpring = Animation.spring(response: 0.28, dampingFraction: 0.78)

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(model.planTitle)
                        .font(Brand.display(40, italic: true))
                        .padding(.horizontal, Brand.pagePad)
                    Text("Say what you want, or the stops in order. Every pick is a place already in the \(model.city.areaPhrase) guide.")
                        .foregroundStyle(.secondary)
                        .padding(.horizontal, Brand.pagePad)
                        .padding(.top, 8)
                        .padding(.bottom, 16)
                    composer
                        .padding(.horizontal, Brand.pagePad)
                    suggestionPills
                        .padding(.top, 12)
                    if let result {
                        planResults(result)
                            .padding(.horizontal, Brand.pagePad)
                            .padding(.top, 20)
                            .transition(.opacity.combined(with: .move(edge: .bottom)))
                    }
                }
                .padding(.top, 8)
                .padding(.bottom, Brand.tabClearance)
                .readableColumn()
                .animation(chipSpring, value: query)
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
            .sensoryFeedback(.selection, trigger: chipHaptic)
            .sensoryFeedback(.impact(flexibility: .soft), trigger: submitHaptic)
            .sensoryFeedback(.impact(weight: .light), trigger: clearHaptic)
            .sensoryFeedback(.selection, trigger: shareHaptic)
            .onAppear { refreshChips() }
            .onChange(of: model.city) { _, _ in refreshChips() }
            .onChange(of: model.catalogRevision) { _, _ in refreshChips() }
            .onChange(of: scenePhase) { _, phase in
                if phase == .active { refreshChipsIfDayPartChanged() }
            }
            .onReceive(Timer.publish(every: 60, on: .main, in: .common).autoconnect()) { _ in
                refreshChipsIfDayPartChanged()
            }
        }
    }

    private var composer: some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField(PlanMyNightEngine.placeholder(), text: $query, axis: .vertical)
                .lineLimit(3...6)
                .font(.body)
                .focused($composing)
                .textInputAutocapitalization(.sentences)
                .onChange(of: query) { _, _ in
                    syncSelectedChip()
                }
            HStack(spacing: 10) {
                if !query.isEmpty {
                    Button {
                        query = ""
                        selectedChip = nil
                        composing = true
                        clearHaptic += 1
                    } label: {
                        Image(systemName: "xmark")
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .frame(width: 32, height: 32)
                            .background(.quaternary, in: Circle())
                    }
                    .buttonStyle(ChipPressStyle())
                    .accessibilityLabel("Clear plan")
                }
                Spacer()
                Button {
                    composing = false
                    submitHaptic += 1
                } label: {
                    Image(systemName: "arrow.up")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(.white)
                        .frame(width: 34, height: 34)
                        .background(canSubmit ? Brand.coral : Brand.coral.opacity(0.35), in: Circle())
                }
                .buttonStyle(ChipPressStyle())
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
            HStack(spacing: 6) {
                ForEach(chips, id: \.label) { example in
                    let selected = selectedChip == example.label
                    Button(example.label) {
                        withAnimation(chipSpring) {
                            query = example.query
                            selectedChip = example.label
                            composing = false
                        }
                        chipHaptic += 1
                    }
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(selected ? Brand.cream : .primary)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(selected ? Brand.navy : Color.clear, in: Capsule())
                    .background(.ultraThinMaterial, in: Capsule())
                    .overlay {
                        Capsule()
                            .strokeBorder(selected ? Brand.navy.opacity(0.2) : Color.primary.opacity(0.08), lineWidth: 0.5)
                    }
                    .buttonStyle(ChipPressStyle())
                }
            }
        }
        .contentMargins(.horizontal, Brand.pagePad, for: .scrollContent)
    }

    private func planResults(_ result: NightResult) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(result.summary)
                    .font(Brand.display(24, italic: true))
                Spacer(minLength: 8)
                Button("Shuffle") { shuffle += 1 }
                    .buttonStyle(.bordered)
                Button("Share") {
                    share = true
                    shareHaptic += 1
                }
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
                            .fixedSize(horizontal: false, vertical: true)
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

    private func refreshChips() {
        let places = model.listedPlaces
        guard places.contains(where: { $0.city == model.city }) else { return }
        chips = PlanMyNightEngine.examples(
            city: model.city,
            places: places,
            guides: model.guides
        )
        chipDayPart = PlanMyNightEngine.dayPart()
        syncSelectedChip()
    }

    private func refreshChipsIfDayPartChanged() {
        model.refreshPlanDayPart()
        guard PlanMyNightEngine.dayPart() != chipDayPart else { return }
        refreshChips()
    }

    private func syncSelectedChip() {
        selectedChip = chips.first { $0.query == query }?.label
    }
}

private struct ChipPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
            .animation(.spring(response: 0.28, dampingFraction: 0.78), value: configuration.isPressed)
    }
}
