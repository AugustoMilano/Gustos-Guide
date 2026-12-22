import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GustoBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

final class GustoBridgeViewController: CAPBridgeViewController {
    /// Cream paper in light mode, the site's dark page in dark mode, so no white flash before first paint.
    static let paper = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0x12 / 255, green: 0x10 / 255, blue: 0x0e / 255, alpha: 1)
            : UIColor(red: 0xee / 255, green: 0xe3 / 255, blue: 0xd6 / 255, alpha: 1)
    }

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        object_setClass(configuration, FallbackWebViewConfiguration.self)
        return configuration
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        view.backgroundColor = Self.paper
        webView?.isOpaque = false
        webView?.backgroundColor = Self.paper
        webView?.scrollView.backgroundColor = Self.paper
    }
}
