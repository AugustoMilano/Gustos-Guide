# Gusto's Guide for iOS

Native SwiftUI + MapKit reader for the live catalog at [gustosguide.com](https://gustosguide.com). This folder is separate from the Capacitor app in `ios/`.

## Open and run

1. Open `ios-native/GustosGuide.xcodeproj` in Xcode 16 or later.
2. Choose an iPhone simulator running iOS 18 or later.
3. Press Run.

The shared library lives in `GustosGuideKit`. From that folder:

```bash
swift test
```

The app reads `https://gustosguide.com/catalog-manifest.json`, caches catalog files by SHA-256, and shows only published places, scores, hours, and photos.

Near Me asks for location when you tap the control. The map flies to you only when you are inside the active city's pin bounds.

Bundle ID: `com.gustosguide.app`. Signing uses Automatic with team `AU6SYJCR94`.
