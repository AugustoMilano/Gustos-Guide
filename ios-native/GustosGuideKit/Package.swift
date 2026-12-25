// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "GustosGuideKit",
    platforms: [
        .iOS(.v18),
        .macOS(.v15),
    ],
    products: [
        .library(name: "GustosGuideKit", targets: ["GustosGuideKit"]),
    ],
    targets: [
        .target(
            name: "GustosGuideKit",
            swiftSettings: [
                .swiftLanguageMode(.v6),
            ]
        ),
        .testTarget(
            name: "GustosGuideKitTests",
            dependencies: ["GustosGuideKit"],
            resources: [
                .copy("Fixtures"),
            ],
            swiftSettings: [
                .swiftLanguageMode(.v6),
            ]
        ),
    ]
)
