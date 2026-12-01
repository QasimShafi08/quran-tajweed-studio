# Integrating Tajweed Studio into iOS (`org.shafi.tajweedstudio`)

You have **two clean paths** to embed **Tajweed Studio** inside an iOS app:

---

## Option A — Native SwiftUI `WKWebView` (Recommended when adding a Studio tab to an existing iOS app)

1. Drop `TajweedStudioWebView.swift` into your Xcode target.
2. Add the required microphone privacy string to your target's `Info.plist`:
   ```xml
   <key>NSMicrophoneUsageDescription</key>
   <string>Tajweed Studio listens locally in the browser/WebView to analyze your Quran recitation pronunciation and vocal pitch.</string>
   ```
3. Mount it in any SwiftUI screen (for example pointing directly to your self-hosted domain or deep-linking to `/tajweed-test` or `/training-ground`):
   ```swift
   import SwiftUI

   struct TajweedTabView: View {
       var body: some View {
           TajweedStudioWebView(url: URL(string: "https://tajweed.shafi.org/training-ground")!)
               .ignoresSafeArea(edges: .bottom)
       }
   }
   ```
4. **Origin Allowlist:** Make sure `https://tajweed.shafi.org` is added to **Allowed Origins** at `https://sdk.quranlab.ai/keys/keg4fuuwgv5i` so `@quran-lab/tajweedformer` initializes cleanly inside `WKWebView`.

---

## Option B — Bundled Offline Capacitor iOS Build (`out/`)

1. Build the static native bundle:
   ```bash
   IS_NATIVE=true npm run build
   ```
2. Install & sync Capacitor iOS (`npx cap add ios && npx cap sync ios`). Uses `capacitor.config.ts` (`appId: org.shafi.tajweedstudio`, `webDir: out`).
3. Ensure `NSMicrophoneUsageDescription` is added in `ios/App/App/Info.plist`.

---

## License & Islamic Principles Notice (NPL-1.3 Compliance)

- `@quran-lab/tajweedformer` weights & SDK operate under **NPL-1.3 (Non-Profit Public License)**: any iOS or web distribution incorporating Tajweed Studio **must remain free to learners** (no paywalls, subscriptions, or paid gating of Tajweed/Quranic features).
- **Pure A Cappella Adab:** No musical instruments, synthetic backing tracks, or pitch-generator tones exist in this codebase. Keep custom iOS host wrappers consistent with pure human Quran recitation audio only.
