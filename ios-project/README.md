# WebView Maker iOS Starter

This is a **separate native iOS project**. It does not modify or depend on the Android Gradle project in the repository.

## What is included

- A native SwiftUI iOS app shell.
- A WKWebView that loads the configured website.
- JavaScript enabled, page loading progress, refresh, retry, and basic navigation error handling.
- Links to other websites open in Safari; links on the configured website stay in the app.
- iPhone and iPad simulator build workflow on GitHub Actions.
- No physical iPhone is required to compile and test the app in the iOS Simulator.

## Configure your app

Open `WebViewMakerIOS.xcodeproj` in Xcode and edit `WebViewMakerIOS/AppConfig.swift`:

- `appName`: display name shown in the app.
- `startURL`: HTTPS website loaded by the WebView.
- `allowedHostSuffixes`: additional website hosts that should remain inside the app.

You can also override the app's bundle identifier and display name from the Xcode target's Build Settings.

## Build and test

This project requires macOS with Xcode. Windows cannot run Xcode or the iOS Simulator locally.

1. Open `WebViewMakerIOS.xcodeproj` on a Mac.
2. Select the `WebViewMakerIOS` scheme.
3. Choose an iPhone or iPad simulator.
4. Press **Run**.

For remote validation, push changes to GitHub. The **iOS Simulator Build** workflow runs on GitHub's macOS runner and uploads the simulator app as an artifact. This validates that the project compiles; it is not a substitute for manually checking the app's behavior on a simulator or real device.

## App icon

Add a 1024 × 1024 PNG named `AppIcon.png` to `WebViewMakerIOS/Assets.xcassets/AppIcon.appiconset/` and use an Xcode App Icon set to generate the required device variants. The starter deliberately does not include a fake or generic brand icon.

## Important limitations

- This starter builds for the iOS Simulator. It does **not** produce a signed device IPA.
- Device distribution requires Apple signing credentials and an appropriate distribution method.
- App Store submission requires an Apple Developer Program membership and Apple's review.
- This initial project does not include Android-only features such as AdMob configuration, Android permissions, or the Android JavaScript bridge. Those need separate iOS-native implementations and review.
- A website may behave differently in iOS WKWebView than in Android WebView; validate login, payments, downloads, file uploads, camera/location use, and external links before release.
