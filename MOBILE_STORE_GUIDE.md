# Star Collector — iOS App Store & Android Google Play Build Guide

This repository is pre-configured with **Capacitor** (`capacitor.config.json`), a PWA manifest (`manifest.webmanifest`), mobile safe-area insets (`viewport-fit=cover` + `env(safe-area-inset-*)`), responsive HUD breakpoints, and two-finger pinch-to-zoom controls.

## 1. Prerequisites
- **Node.js 18+**
- **iOS:** macOS with Xcode 15+ and an Apple Developer account
- **Android:** Android Studio (Jellyfish/Koala+) with Android SDK 34+ and a Google Play Console account

## 2. Install & Stage Web Assets
```bash
npm install
npm run build:www
```

## 3. Build for iOS App Store
```bash
npm run cap:init-ios
npm run cap:ios
```
In Xcode:
1. Select the `App` target -> **Signing & Capabilities** -> pick your Apple Developer Team and verify Bundle Identifier `com.starcollector.game`.
2. Add your 1024x1024 app icon under `Assets.xcassets/AppIcon`.
3. Select **Product -> Archive** -> **Distribute App -> App Store Connect**.

## 4. Build for Android Google Play
```bash
npm run cap:init-android
npm run cap:android
```
In Android Studio:
1. Wait for Gradle sync to complete.
2. Add adaptive launcher icons under `android/app/src/main/res/`.
3. Select **Build -> Generate Signed Bundle / APK -> Android App Bundle (.aab)** and upload to Google Play Console.

## 5. Updating After Edits
Whenever you edit `index.html`, `src/`, or `assets/`, run:
```bash
npm run cap:sync
```
