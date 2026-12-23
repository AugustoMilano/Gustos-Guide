# iOS app

The iOS app is a Capacitor shell around the same web build. Build and open it from the repo root:

```bash
npm run build:ios
npm run open:ios
```

Set a signing team in Xcode before running on a phone. Archive from Xcode for TestFlight.

## Privacy manifest

`ios/App/App/PrivacyInfo.xcprivacy` is bundled with the App target. It declares the required-reason APIs Capacitor uses, no tracking, and location only when the reader taps Near me. Location is not linked to an account.

## Universal Links

Universal Links need `public/.well-known/apple-app-site-association` with an `appID` of `{TEAMID}.com.gustosguide.app`. The Apple Developer membership is still activating, so this repo does not ship that file yet.

When the membership is active, copy the 10-character Team ID from [Apple Developer Membership details](https://developer.apple.com/account) and drop it in place of `{TEAMID}`:

```json
{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appID": "{TEAMID}.com.gustosguide.app",
        "paths": ["*"]
      }
    ]
  }
}
```

Serve that file as `application/json` with no file extension. Do not invent a Team ID.
