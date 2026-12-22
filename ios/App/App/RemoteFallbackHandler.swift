import Capacitor
import WebKit

/// The app ships the web build without the catalog photos, OG cards, and share pages
/// (scripts/write-ios-web.mjs). This handler sits in front of Capacitor's file handler:
/// bundled files load from the app, `/api/*` and any file the app does not ship load from
/// gustosguide.com. Remote responses are cached on disk, so photos already seen still show offline.
final class RemoteFallbackHandler: NSObject, WKURLSchemeHandler {
    static let site = URL(string: "https://gustosguide.com")!

    private let local: WKURLSchemeHandler
    private let root: URL
    private var running: [ObjectIdentifier: URLSessionDataTask] = [:]

    private static let session: URLSession = {
        let configuration = URLSessionConfiguration.default
        let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
        configuration.urlCache = URLCache(
            memoryCapacity: 32 * 1024 * 1024,
            diskCapacity: 512 * 1024 * 1024,
            directory: caches?.appendingPathComponent("GustoRemote", isDirectory: true)
        )
        configuration.httpCookieStorage = .shared
        return URLSession(configuration: configuration)
    }()

    /// Response headers the web view must not see: the body is already decoded, cookies stay in
    /// the native jar for gustosguide.com, and the site's page policies do not apply to the app.
    private static let droppedHeaders: Set<String> = [
        "content-encoding", "content-length", "transfer-encoding", "set-cookie",
        "content-security-policy", "x-frame-options", "strict-transport-security",
    ]

    init(local: WKURLSchemeHandler) {
        self.local = local
        self.root = Bundle.main.url(forResource: "public", withExtension: nil) ?? Bundle.main.bundleURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url, shouldFetchRemotely(url) else {
            local.webView(webView, start: urlSchemeTask)
            return
        }
        fetch(urlSchemeTask, from: url)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        if let task = running.removeValue(forKey: ObjectIdentifier(urlSchemeTask)) {
            task.cancel()
        } else {
            local.webView(webView, stop: urlSchemeTask)
        }
    }

    private func shouldFetchRemotely(_ url: URL) -> Bool {
        let path = url.path
        if path.hasPrefix("/api/") { return true }
        if path.hasPrefix(CapacitorBridge.fileStartIdentifier) || path.hasPrefix(CapacitorBridge.httpInterceptorStartIdentifier) {
            return false
        }
        // Extensionless paths are app routes; Capacitor answers them with index.html.
        if url.pathExtension.isEmpty || path.split(separator: "/").contains("..") { return false }
        return !FileManager.default.fileExists(atPath: root.appendingPathComponent(path).path)
    }

    private func fetch(_ urlSchemeTask: WKURLSchemeTask, from url: URL, cacheOnly: Bool = false) {
        var components = URLComponents(url: Self.site, resolvingAgainstBaseURL: false)!
        components.percentEncodedPath = url.path(percentEncoded: true)
        components.percentEncodedQuery = url.query(percentEncoded: true)
        guard let remote = components.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        let incoming = urlSchemeTask.request
        var request = URLRequest(url: remote)
        request.httpMethod = incoming.httpMethod ?? "GET"
        request.httpBody = incoming.httpBody
        if cacheOnly { request.cachePolicy = .returnCacheDataDontLoad }
        for (name, value) in incoming.allHTTPHeaderFields ?? [:] {
            switch name.lowercased() {
            case "host", "cookie", "referer", "origin", "range": continue
            default: request.setValue(value, forHTTPHeaderField: name)
            }
        }
        // Requests here come only from the app's own bundled pages: other sites never load in this
        // web view. The owner endpoints require a same-origin request, which this is.
        if incoming.value(forHTTPHeaderField: "Origin") != nil {
            request.setValue(Self.site.absoluteString, forHTTPHeaderField: "Origin")
        }

        let key = ObjectIdentifier(urlSchemeTask)
        let task = Self.session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self, self.running.removeValue(forKey: key) != nil else { return }
                if let error {
                    let isRead = request.httpMethod == "GET" || request.httpMethod == "HEAD"
                    if isRead, !cacheOnly, (error as? URLError)?.code != .cancelled {
                        self.fetch(urlSchemeTask, from: url, cacheOnly: true)
                    } else {
                        urlSchemeTask.didFailWithError(error)
                    }
                    return
                }
                guard let http = response as? HTTPURLResponse else {
                    urlSchemeTask.didFailWithError(URLError(.badServerResponse))
                    return
                }
                var headers: [String: String] = [:]
                for (name, value) in http.allHeaderFields {
                    guard let name = name as? String, let value = value as? String,
                          !Self.droppedHeaders.contains(name.lowercased()) else { continue }
                    headers[name] = value
                }
                CAPLog.print("⚡️  remote \(http.statusCode) \(request.httpMethod ?? "GET") \(url.path)")
                let reply = HTTPURLResponse(url: url, statusCode: http.statusCode, httpVersion: "HTTP/1.1", headerFields: headers)!
                urlSchemeTask.didReceive(reply)
                urlSchemeTask.didReceive(data ?? Data())
                urlSchemeTask.didFinish()
            }
        }
        running[key] = task
        task.resume()
    }
}

/// Capacitor registers its file handler on this configuration. Wrap it so remote files fall through.
/// The class is swapped onto the configuration Capacitor builds, so it must not add stored properties.
final class FallbackWebViewConfiguration: WKWebViewConfiguration {
    override func setURLSchemeHandler(_ urlSchemeHandler: (any WKURLSchemeHandler)?, forURLScheme urlScheme: String) {
        guard let urlSchemeHandler else {
            super.setURLSchemeHandler(nil, forURLScheme: urlScheme)
            return
        }
        super.setURLSchemeHandler(RemoteFallbackHandler(local: urlSchemeHandler), forURLScheme: urlScheme)
    }
}
