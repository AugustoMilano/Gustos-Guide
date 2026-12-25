import SwiftUI
import GustosGuideKit

struct ScoreBadge: View {
    let score: Double?
    var compact = false

    var body: some View {
        VStack(spacing: 2) {
            Text("Gusto's")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.secondary)
            if let score {
                Text(GuideFormat.houseScore(score))
                    .font(.system(size: compact ? 20 : 28, weight: .semibold, design: .rounded).monospacedDigit())
                if !compact {
                    Text(GuideFormat.scoreBand(score).label)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            } else {
                Text("—")
                    .font(.title3.weight(.semibold))
                if !compact {
                    Text("Not yet rated")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .frame(minWidth: compact ? 64 : 88)
        .background(score == nil ? Brand.mutedBg : Brand.card, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(score.map { "Gusto's Score \(GuideFormat.houseScore($0)), \(GuideFormat.scoreBand($0).label)" } ?? "Gusto's Score, not yet rated")
    }
}

struct YelpLine: View {
    let rating: PublicRating?

    var body: some View {
        if let line = GuideFormat.yelpLine(rating) {
            Text(line)
                .font(.caption)
                .foregroundStyle(Brand.yelp)
                .accessibilityLabel(line)
        }
    }
}

struct PlaceRow: View {
    let place: SlimPlace
    let score: Double?
    var distance: String? = nil

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            PlacePhoto(path: place.photo.url, corner: 12)
                .frame(width: 64, height: 64)
            VStack(alignment: .leading, spacing: 4) {
                Text(place.name)
                    .font(Brand.display(20, italic: true))
                    .foregroundStyle(.primary)
                    .fixedSize(horizontal: false, vertical: true)
                Text(meta)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
                if !place.oneLiner.isEmpty {
                    Text(place.oneLiner)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                YelpLine(rating: place.publicRating)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .layoutPriority(1)
            Spacer(minLength: 8)
            ScoreBadge(score: score, compact: true)
        }
        .padding(.vertical, 10)
        .fixedSize(horizontal: false, vertical: true)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var meta: String {
        [place.neighborhood, place.cuisine.first.map(GuideFormat.cuisineLabel), GuideFormat.priceLabel(place.price), distance]
            .compactMap { value in
                guard let value, !value.isEmpty else { return nil }
                return value
            }
            .map(Self.atomicMetaToken)
            .joined(separator: " · ")
    }

    private static func atomicMetaToken(_ token: String) -> String {
        token
            .replacingOccurrences(of: " ", with: "\u{00A0}")
            .map(String.init)
            .joined(separator: "\u{2060}")
    }
}

struct CitySwitcher: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var cityHaptic = 0

    var body: some View {
        NavigationStack {
            List {
                ForEach(RegionID.allCases, id: \.self) { region in
                    Section(region.name) {
                        ForEach(region.areas, id: \.self) { city in
                            Button {
                                cityHaptic += 1
                                Task {
                                    await model.switchCity(city)
                                    dismiss()
                                }
                            } label: {
                                HStack {
                                    VStack(alignment: .leading) {
                                        Text(city.name)
                                        Text(city.areaDetail)
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                    if model.city == city {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(Brand.coral)
                                    }
                                }
                            }
                            .foregroundStyle(.primary)
                        }
                    }
                }
            }
            .navigationTitle("Cities")
            .sensoryFeedback(.selection, trigger: cityHaptic)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
    }
}

struct HoursBreakdown: View {
    let place: SlimPlace

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let line = HoursEngine.displayLine(for: place) {
                Text(line)
                    .font(.headline)
                    .foregroundStyle(line.hasPrefix("Open") || line.hasPrefix("Closes") ? Brand.leaf : .secondary)
            } else {
                Text("Hours not published")
                    .foregroundStyle(.secondary)
            }
            ForEach(HoursEngine.formatPeriods(place.periods), id: \.self) { line in
                Text(line)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
    }
}
