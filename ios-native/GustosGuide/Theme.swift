import SwiftUI

enum AdaptiveLayout {
    static let sidebarWidth: CGFloat = 400
    static let sidebarInset: CGFloat = 12
    static let readableWidth: CGFloat = 700
    static let regularWidthMinimum: CGFloat = 650
    static let compactHeightLimit: CGFloat = 700
    static let gridMinimum: CGFloat = 320
    static let gridSpacing: CGFloat = 16
    static let peekDetent: PresentationDetent = .fraction(0.28)
    static let compactPeekDetent: PresentationDetent = .fraction(0.22)

    static var adaptiveColumns: [GridItem] {
        [GridItem(.adaptive(minimum: gridMinimum), spacing: gridSpacing)]
    }

    static func isRegularWidth(_ sizeClass: UserInterfaceSizeClass?, width: CGFloat) -> Bool {
        if sizeClass == .regular { return true }
        if sizeClass == .compact { return false }
        return width >= regularWidthMinimum
    }

    static func isCompactHeight(width: CGFloat, height: CGFloat, sizeClass: UserInterfaceSizeClass?, verticalSizeClass: UserInterfaceSizeClass?) -> Bool {
        if isRegularWidth(sizeClass, width: width) { return false }
        if height > 0 { return height <= compactHeightLimit }
        return verticalSizeClass == .compact
    }

    static func peekDetent(compactHeight: Bool) -> PresentationDetent {
        compactHeight ? compactPeekDetent : peekDetent
    }
}

private struct ReadableColumnModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .frame(maxWidth: AdaptiveLayout.readableWidth)
            .frame(maxWidth: .infinity)
    }
}

enum Brand {
    static let pagePad: CGFloat = 20
    static let tabClearance: CGFloat = 88
    static let navy = Color(red: 20 / 255, green: 31 / 255, blue: 77 / 255)
    static let cream = Color(red: 238 / 255, green: 227 / 255, blue: 214 / 255)
    static let card = Color(red: 255 / 255, green: 250 / 255, blue: 243 / 255)
    static let coral = Color(red: 255 / 255, green: 83 / 255, blue: 48 / 255)
    static let leaf = Color(red: 56 / 255, green: 186 / 255, blue: 70 / 255)
    static let ink = Color(red: 24 / 255, green: 24 / 255, blue: 24 / 255)
    static let muted = Color(red: 63 / 255, green: 56 / 255, blue: 50 / 255)
    static let yelp = Color(red: 74 / 255, green: 69 / 255, blue: 63 / 255)
    static let mutedBg = Color(red: 228 / 255, green: 221 / 255, blue: 210 / 255)

    static func display(_ size: CGFloat, italic: Bool = false) -> Font {
        let base = Font.custom("Fraunces", size: size)
        return italic ? base.italic() : base
    }
}

struct PaperBackground: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        (scheme == .dark ? Color(red: 0.08, green: 0.09, blue: 0.14) : Brand.cream)
            .ignoresSafeArea()
    }
}

extension View {
    func paperCard() -> some View {
        self
            .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .strokeBorder(.white.opacity(0.35), lineWidth: 1)
            )
    }

    func readableColumn() -> some View {
        modifier(ReadableColumnModifier())
    }
}
