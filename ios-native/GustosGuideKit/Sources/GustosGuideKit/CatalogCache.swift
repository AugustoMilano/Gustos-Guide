import CryptoKit
import Foundation

public actor CatalogCache {
    public static let version = 1

    private let root: URL
    private let fileManager: FileManager

    public init(root: URL? = nil, fileManager: FileManager = .default) {
        self.fileManager = fileManager
        if let root {
            self.root = root
        } else {
            // Application Support survives cache purges, so a saved catalog still opens offline.
            let support = fileManager.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
                ?? fileManager.urls(for: .cachesDirectory, in: .userDomainMask).first
                ?? URL(fileURLWithPath: NSTemporaryDirectory())
            self.root = support.appendingPathComponent("GustosGuideCatalog", isDirectory: true)
        }
    }

    /// Copy a catalog that still lives in Caches into Application Support, once.
    public func migrateFromCachesIfNeeded() throws {
        try prepare()
        let caches = fileManager.urls(for: .cachesDirectory, in: .userDomainMask).first
        guard let caches else { return }
        let legacy = caches.appendingPathComponent("GustosGuideCatalog", isDirectory: true)
        guard fileManager.fileExists(atPath: legacy.path) else { return }
        let existing = (try? fileManager.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        let hasCatalog = existing.contains { $0.lastPathComponent != "version" }
        guard !hasCatalog else { return }
        let files = (try? fileManager.contentsOfDirectory(at: legacy, includingPropertiesForKeys: nil)) ?? []
        for file in files {
            let dest = root.appendingPathComponent(file.lastPathComponent)
            if fileManager.fileExists(atPath: dest.path) { continue }
            try? fileManager.copyItem(at: file, to: dest)
        }
    }

    public func prepare() throws {
        try fileManager.createDirectory(at: root, withIntermediateDirectories: true)
        let versionURL = root.appendingPathComponent("version")
        if let existing = try? String(contentsOf: versionURL, encoding: .utf8),
           Int(existing) != Self.version {
            try? fileManager.removeItem(at: root)
            try fileManager.createDirectory(at: root, withIntermediateDirectories: true)
        }
        try String(Self.version).write(to: versionURL, atomically: true, encoding: .utf8)
    }

    public func read(key: String, sha256: String?) -> Data? {
        let url = fileURL(key: key, sha256: sha256)
        return try? Data(contentsOf: url)
    }

    /// Newest cached file for this key, including an earlier SHA after the manifest moves on.
    public func readLatest(key: String) -> Data? {
        try? prepare()
        let safe = key.replacingOccurrences(of: "/", with: "_")
        guard let files = try? fileManager.contentsOfDirectory(
            at: root,
            includingPropertiesForKeys: [.contentModificationDateKey]
        ) else { return nil }
        let matches = files.filter { url in
            Self.belongs(url.lastPathComponent, to: safe)
        }
        let newest = matches.max { left, right in
            let leftDate = (try? left.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            let rightDate = (try? right.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            return leftDate < rightDate
        }
        guard let newest else { return nil }
        return try? Data(contentsOf: newest)
    }

    public func write(_ data: Data, key: String, sha256: String?) throws {
        try prepare()
        let url = fileURL(key: key, sha256: sha256)
        try data.write(to: url, options: .atomic)
    }

    public func readManifest() -> Data? {
        try? Data(contentsOf: root.appendingPathComponent("manifest.json"))
    }

    public func writeManifest(_ data: Data) throws {
        try prepare()
        try data.write(to: root.appendingPathComponent("manifest.json"), options: .atomic)
    }

    public static func sha256Hex(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    /// A cache file belongs to `key` only when the name is exactly that key, its last-good copy, or that key plus a SHA-256 suffix.
    static func belongs(_ filename: String, to key: String) -> Bool {
        guard filename.hasSuffix(".json") else { return false }
        let stem = String(filename.dropLast(5))
        if stem == key || stem == "\(key)-last-good" { return true }
        let prefix = "\(key)-"
        guard stem.hasPrefix(prefix) else { return false }
        let suffix = String(stem.dropFirst(prefix.count))
        return suffix.count == 64 && suffix.allSatisfy(\.isHexDigit)
    }

    private func fileURL(key: String, sha256: String?) -> URL {
        let safe = key.replacingOccurrences(of: "/", with: "_")
        let suffix = sha256.map { "-\($0)" } ?? ""
        return root.appendingPathComponent("\(safe)\(suffix).json")
    }
}
