import SwiftUI
import WebKit

/// Reusable WKWebView container for embedding Tajweed Studio inside an iOS SwiftUI app.
/// Supports inline human Qari playback, Web Audio / TajweedFormer V4 ONNX models,
/// and grants microphone capture cleanly inside iOS 15+.
public struct TajweedStudioWebView: UIViewRepresentable {
    public let url: URL

    public init(url: URL = URL(string: "https://tajweed.shafi.org")!) {
        self.url = url
    }

    public func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    public func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.navigationDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.965, green: 0.953, blue: 0.925, alpha: 1.0) // #F6F3EC

        webView.load(URLRequest(url: url))
        return webView
    }

    public func updateUIView(_ webView: WKWebView, context: Context) {
        if webView.url == nil {
            webView.load(URLRequest(url: url))
        }
    }

    public final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        @available(iOS 15.0, *)
        public func webView(
            _ webView: WKWebView,
            decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
            initiatedBy frame: WKFrameInfo,
            type: WKMediaCaptureType
        ) async -> WKPermissionDecision {
            // Allow microphone access for Tajweed Studio origins (shafi.org / localhost / bundled)
            let host = origin.host.lowercased()
            if host.hasSuffix("shafi.org") || host.hasSuffix("vercel.app") || host == "localhost" {
                return .grant
            }
            return .prompt
        }
    }
}
