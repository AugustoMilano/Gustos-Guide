import SwiftUI
import UIKit
import GustosGuideKit

actor PhotoStore {
    static let shared = PhotoStore()
    private let memory = NSCache<NSURL, UIImage>()
    private let folder: URL

    init() {
        let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory())
        folder = base.appendingPathComponent("GustosGuidePhotos", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        memory.countLimit = 200
    }

    func image(for path: String?) async -> UIImage? {
        let urls = GuideFormat.photoFallbacks(path)
        for url in urls {
            if let cached = memory.object(forKey: url as NSURL) { return cached }
            let disk = folder.appendingPathComponent(url.lastPathComponent)
            if let data = try? Data(contentsOf: disk), let image = UIImage(data: data) {
                memory.setObject(image, forKey: url as NSURL)
                return image
            }
            do {
                var request = URLRequest(url: url)
                request.setValue("GustosGuideNative/1.0", forHTTPHeaderField: "User-Agent")
                let (data, response) = try await URLSession.shared.data(for: request)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      let image = UIImage(data: data) else { continue }
                memory.setObject(image, forKey: url as NSURL)
                try? data.write(to: disk, options: .atomic)
                return image
            } catch {
                continue
            }
        }
        return nil
    }
}

struct PlacePhoto: View {
    let path: String?
    var corner: CGFloat = 16
    @State private var image: UIImage?

    var body: some View {
        Color.clear
            .overlay {
                ZStack {
                    Brand.navy.opacity(0.12)
                    if let image {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFill()
                    } else {
                        Image(systemName: "fork.knife")
                            .font(.title2)
                            .foregroundStyle(Brand.navy.opacity(0.45))
                    }
                }
            }
            .clipped()
            .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
        .task(id: path) {
            image = await PhotoStore.shared.image(for: path)
        }
        .accessibilityHidden(image == nil)
    }
}
