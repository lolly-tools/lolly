// SPDX-License-Identifier: MPL-2.0
//
// iOS external-display, iPhone Duo scene-accessory, AirPlay route-picker and
// UIHinge / UIViewReservedRegion native bridge.
//
// Security model:
//   - The output WKWebView carries zero privileged Tauri/IPC grants and uses a
//     non-persistent website data store.
//   - Both message handlers answer the app's own page only: a web page shown in a
//     frame inside the app can see their names, and its messages are ignored.
//   - Operator -> output state messages cross strictly one-way through the
//     JSON-escaped `window.__lollyOutputReceive(...)` hook.
//   - `UISceneAccessory.cameraCapture` is registered only while camera
//     presentation mode is explicitly enabled; Apple reserves final placement
//     control for scene accessories, so JS receives honest availability state
//     rather than assuming outer-screen placement.

import AVKit
import Foundation
import UIKit
import WebKit

private let lollyOutputHandlerName = "lollyOutput"
private let lollyOutputControlHandlerName = "lollyOutputControl"
private let lollyMaxOutputPayloadBytes = 256 * 1024

/// Shared coordinator between the primary interactive scene and any active
/// non-interactive external display or iOS 27 scene-accessory output scene.
@MainActor
final class LollyOutputCoordinator {
    static let shared = LollyOutputCoordinator()

    private weak var primaryWebView: WKWebView?
    private weak var outputWebView: WKWebView?
    private weak var hostViewController: UIViewController?
    private var lastPayload: String?
    private var lastOutputURL: URL?
    private var outputAvailable = false
    private var cameraAccessoryEnabled = false
    private var externalRegistration: AnyObject?
    private var cameraRegistration: AnyObject?
    private var hingeInteraction: AnyObject?
    private var routePickerView: AVRoutePickerView?

    func attachPrimaryWebView(_ webView: WKWebView) {
        primaryWebView = webView
        let ucc = webView.configuration.userContentController
        ucc.removeScriptMessageHandler(forName: lollyOutputHandlerName)
        ucc.removeScriptMessageHandler(forName: lollyOutputControlHandlerName)
        ucc.add(LollyOutputMessageProxy.shared, name: lollyOutputHandlerName)
        ucc.add(LollyOutputControlProxy.shared, name: lollyOutputControlHandlerName)

        let bootScript = WKUserScript(
            source: """
            (function () {
              if (window.__lollyOutputSend) return;
              window.__lollyOutputSend = function (json) {
                try {
                  if (typeof json === 'string' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.lollyOutput) {
                    window.webkit.messageHandlers.lollyOutput.postMessage(json);
                  }
                } catch (_) {}
              };
              window.__lollyOutputControl = function (cmd) {
                try {
                  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.lollyOutputControl) {
                    window.webkit.messageHandlers.lollyOutputControl.postMessage(cmd);
                  }
                } catch (_) {}
              };
              window.__lollyPickAudioRoute = function () {
                if (window.__lollyOutputControl) {
                  window.__lollyOutputControl({ action: 'pickAudioRoute' });
                  return true;
                }
                return false;
              };
            })();
            """,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        ucc.addUserScript(bootScript)

        attachHingeObserverIfAvailable(on: webView)
        registerSceneAccessoriesIfAvailable(for: webView)
        notifyStatus()
    }

    func attachOutputWebView(_ webView: WKWebView) {
        outputWebView = webView
        outputAvailable = true
        if let url = lastOutputURL {
            webView.load(URLRequest(url: url))
        } else if let html = Self.defaultBlankHoldingHTML() {
            webView.loadHTMLString(html, baseURL: nil)
        }
        if let payload = lastPayload {
            deliverToOutput(payload)
        }
        notifyStatus()
    }

    func detachOutputWebView(_ webView: WKWebView) {
        if outputWebView === webView {
            outputWebView = nil
            outputAvailable = false
            notifyStatus()
        }
    }

    func forwardFromPrimary(_ raw: Any) {
        guard let text = raw as? String, text.utf8.count <= lollyMaxOutputPayloadBytes else { return }
        lastPayload = text
        deliverToOutput(text)
    }

    func handleControl(_ raw: Any) {
        guard let dict = raw as? [String: Any], let action = dict["action"] as? String else { return }
        switch action {
        case "pickAudioRoute":
            presentAirPlayRoutePicker()
        case "setCameraAccessory":
            let enabled = (dict["enabled"] as? Bool) ?? false
            setCameraAccessoryEnabled(enabled)
        case "setOutputUrl":
            if let urlStr = dict["url"] as? String, let url = Self.validatedOutputURL(urlStr) {
                lastOutputURL = url
                outputWebView?.load(URLRequest(url: url))
            }
        case "clearOutput":
            lastPayload = nil
            deliverToOutput(#"{"v":1,"type":"hold","channel":"local","seq":0,"held":true}"#)
        case "queryStatus":
            notifyStatus()
        default:
            break
        }
    }

    private func deliverToOutput(_ json: String) {
        guard let out = outputWebView else { return }
        let escaped = Self.jsStringLiteral(json)
        out.evaluateJavaScript(
            "window.__lollyOutputReceive && window.__lollyOutputReceive(\(escaped));",
            completionHandler: nil
        )
    }

    private func notifyStatus() {
        guard let primary = primaryWebView else { return }
        var extAvailable = outputAvailable
        var camAvailable = false
        if #available(iOS 27.0, *), let reg = externalRegistration as? UISceneAccessoryRegistration {
            extAvailable = extAvailable || reg.isAvailable
        }
        if #available(iOS 27.1, *), let reg = cameraRegistration as? UISceneAccessoryRegistration {
            camAvailable = reg.isAvailable
        }
        let payload: [String: Any] = [
            "outputConnected": outputWebView != nil,
            "externalAvailable": extAvailable,
            "cameraAccessoryAvailable": camAvailable,
            "cameraAccessoryEnabled": cameraAccessoryEnabled,
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        let escaped = Self.jsStringLiteral(json)
        primary.evaluateJavaScript(
            "window.dispatchEvent(new CustomEvent('lolly:output-status',{detail:JSON.parse(\(escaped))}));",
            completionHandler: nil
        )
    }

    private func presentAirPlayRoutePicker() {
        guard let primary = primaryWebView else { return }
        let picker = routePickerView ?? AVRoutePickerView(frame: .zero)
        routePickerView = picker
        picker.prioritizesVideoDevices = false
        picker.isHidden = true
        if picker.superview == nil {
            primary.addSubview(picker)
        }
        for subview in picker.subviews {
            if let btn = subview as? UIButton {
                btn.sendActions(for: .touchUpInside)
                break
            }
        }
    }

    private func setCameraAccessoryEnabled(_ enabled: Bool) {
        cameraAccessoryEnabled = enabled
        if #available(iOS 27.1, *), let reg = cameraRegistration as? UISceneAccessoryRegistration {
            reg.isEnabled = enabled
        }
        notifyStatus()
    }

    private func registerSceneAccessoriesIfAvailable(for webView: WKWebView) {
        guard let vc = Self.findViewController(from: webView) else { return }
        hostViewController = vc
        if #available(iOS 27.0, *), externalRegistration == nil {
            let cfg = UISceneConfiguration(name: "LollyOutputScene", sessionRole: .windowExternalDisplayNonInteractive)
            cfg.delegateClass = LollyOutputSceneDelegate.self
            let accessory = UISceneAccessory.externalNonInteractive(sceneConfiguration: cfg)
            let reg = vc.registerSceneAccessory(accessory)
            reg.isEnabled = true
            externalRegistration = reg
        }
        if #available(iOS 27.1, *), cameraRegistration == nil {
            let cfg = UISceneConfiguration(name: "LollyCameraAccessoryScene", sessionRole: .windowCameraCaptureAccessory)
            cfg.delegateClass = LollyOutputSceneDelegate.self
            let accessory = UISceneAccessory.cameraCapture(sceneConfiguration: cfg)
            let reg = vc.registerSceneAccessory(accessory)
            reg.isEnabled = cameraAccessoryEnabled
            cameraRegistration = reg
        }
    }

    private func attachHingeObserverIfAvailable(on webView: WKWebView) {
        if #available(iOS 27.1, *), hingeInteraction == nil {
            let interaction = UIHingeInteraction { [weak self] _, update in
                Task { @MainActor in
                    self?.emitHingeUpdate(hinge: update.hinge)
                }
            }
            webView.addInteraction(interaction)
            hingeInteraction = interaction
        }
    }

    @available(iOS 27.1, *)
    private func emitHingeUpdate(hinge: UIHinge?) {
        guard let primary = primaryWebView else { return }
        guard let hinge = hinge else {
            primary.evaluateJavaScript(
                "window.__lollyFold=null;window.dispatchEvent(new CustomEvent('lolly:fold',{detail:null}));",
                completionHandler: nil
            )
            return
        }
        let state: String
        switch hinge.status {
        case .partiallyOpen: state = "half-opened"
        case .fullyOpen: state = "flat"
        case .closed, .unknown:
            primary.evaluateJavaScript(
                "window.__lollyFold=null;window.dispatchEvent(new CustomEvent('lolly:fold',{detail:null}));",
                completionHandler: nil
            )
            return
        @unknown default:
            return
        }
        let bounds = primary.bounds
        let isLandscape = bounds.width > bounds.height
        let orientation = isLandscape ? "vertical" : "horizontal"
        let cx = isLandscape ? bounds.width / 2.0 : 0.0
        let cy = isLandscape ? 0.0 : bounds.height / 2.0
        let payload: [String: Any] = [
            "state": state,
            "orientation": orientation,
            "bounds": ["x": cx, "y": cy, "width": 0, "height": 0],
            "isSeparating": state == "half-opened",
            "occlusion": "none",
            "angle": Double(hinge.angle),
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        let escaped = Self.jsStringLiteral(json)
        primary.evaluateJavaScript(
            "window.__lollyFold=JSON.parse(\(escaped));window.dispatchEvent(new CustomEvent('lolly:fold',{detail:window.__lollyFold}));",
            completionHandler: nil
        )
    }

    private static func findViewController(from view: UIView) -> UIViewController? {
        var responder: UIResponder? = view
        while let current = responder {
            if let vc = current as? UIViewController {
                return vc
            }
            responder = current.next
        }
        return nil
    }

    private static func validatedOutputURL(_ raw: String) -> URL? {
        guard let url = URL(string: raw), let scheme = url.scheme?.lowercased() else { return nil }
        guard scheme == "tauri" || scheme == "https" || (scheme == "http" && (url.host == "127.0.0.1" || url.host == "localhost")) else {
            return nil
        }
        return url
    }

    private static func defaultBlankHoldingHTML() -> String? {
        """
        <!doctype html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <style>
              html,body{margin:0;height:100%;background:#000;color:#e5e7eb;font-family:-apple-system,sans-serif;overflow:hidden}
              #stage{display:flex;align-items:center;justify-content:center;width:100%;height:100%}
              #lower{position:fixed;left:4vw;right:4vw;bottom:6vh;padding:14px 18px;border-radius:14px;background:rgba(15,23,42,.82);color:#fff;display:none}
              #lower strong{display:block;font-size:24px}
              #lower span{display:block;font-size:16px;opacity:.82}
              #hold{position:fixed;inset:0;background:#000;display:block}
              #card{text-align:center;padding:6vw;max-width:90vw}
              #score{font-size:14vmin;font-weight:700;letter-spacing:-.04em}
              #meta{font-size:4vmin;opacity:.85;margin-top:2vh}
            </style>
          </head>
          <body>
            <div id="stage"><div id="card"><div id="score"></div><div id="meta"></div></div></div>
            <div id="lower"><strong></strong><span></span></div>
            <div id="hold"></div>
            <script>
              var state = { values: {}, seq: 0, held: true, lower: null, media: null };
              function paint() {
                var hold = document.getElementById('hold');
                var lower = document.getElementById('lower');
                var score = document.getElementById('score');
                var meta = document.getElementById('meta');
                hold.style.display = state.held ? 'block' : 'none';
                var vals = state.values || {};
                score.textContent = (vals.home !== undefined && vals.away !== undefined) ? (vals.home + ' : ' + vals.away) : (vals.title || '');
                meta.textContent = (state.media && state.media.title) ? (state.media.title + (state.media.artist ? ' - ' + state.media.artist : '')) : (vals.subtitle || '');
                if (state.lower && state.lower.visible) {
                  lower.style.display = 'block';
                  lower.querySelector('strong').textContent = state.lower.title || '';
                  lower.querySelector('span').textContent = state.lower.subtitle || '';
                } else {
                  lower.style.display = 'none';
                }
              }
              window.__lollyOutputReceive = function (raw) {
                var msg;
                try { msg = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_) { return; }
                if (!msg || msg.v !== 1) return;
                if (msg.type === 'hold' || msg.type === 'bye') {
                  state.held = (msg.type === 'bye' || !!msg.held);
                  if (typeof msg.seq === 'number' && msg.seq > state.seq) state.seq = msg.seq;
                  paint();
                  return;
                }
                if (msg.type === 'snapshot') {
                  document.body.style.background = msg.bg === 'transparent' ? 'transparent' : (msg.bg || '#000');
                  state.seq = msg.seq || 0;
                  state.held = !!msg.held;
                  state.values = msg.values || {};
                  state.lower = msg.lower || null;
                  state.media = msg.media || null;
                  paint();
                  return;
                }
                if (typeof msg.seq !== 'number' || msg.seq <= state.seq) return;
                if (msg.type === 'patch' && msg.values && msg.baseSeq === state.seq) {
                  state.seq = msg.seq;
                  Object.assign(state.values, msg.values);
                  paint();
                } else if (msg.type === 'cue' && msg.cue && msg.cue.id) {
                  state.seq = msg.seq;
                  state.values[msg.cue.id] = msg.cue.value;
                  paint();
                } else if (msg.type === 'scene') {
                  state.seq = msg.seq;
                  if (msg.lower !== undefined) state.lower = msg.lower;
                  paint();
                }
              };
            </script>
          </body>
        </html>
        """
    }

    private static func jsStringLiteral(_ s: String) -> String {
        guard let data = try? JSONEncoder().encode(s), let json = String(data: data, encoding: .utf8) else {
            return "\"\""
        }
        return json
    }
}

private final class LollyOutputMessageProxy: NSObject, WKScriptMessageHandler {
    static let shared = LollyOutputMessageProxy()
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        Task { @MainActor in
            guard message.frameInfo.isMainFrame else { return }
            LollyOutputCoordinator.shared.forwardFromPrimary(message.body)
        }
    }
}

private final class LollyOutputControlProxy: NSObject, WKScriptMessageHandler {
    static let shared = LollyOutputControlProxy()
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        Task { @MainActor in
            guard message.frameInfo.isMainFrame else { return }
            LollyOutputCoordinator.shared.handleControl(message.body)
        }
    }
}

/// Non-interactive output scene delegate for HDMI, USB-C, AirPlay and iOS 27
/// scene-accessory displays. Holds zero IPC privileges or persistent storage.
@objc(LollyOutputSceneDelegate)
public final class LollyOutputSceneDelegate: UIResponder, UIWindowSceneDelegate {
    public var window: UIWindow?
    private weak var webView: WKWebView?

    public func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        let wv = WKWebView(frame: windowScene.effectiveGeometry.coordinateSpace.bounds, configuration: cfg)
        wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wv.isOpaque = false
        wv.backgroundColor = .black
        wv.scrollView.isScrollEnabled = false
        wv.isUserInteractionEnabled = false

        let vc = UIViewController()
        vc.view = wv
        let win = UIWindow(windowScene: windowScene)
        win.rootViewController = vc
        win.backgroundColor = .black
        win.isHidden = false
        self.window = win
        self.webView = wv

        Task { @MainActor in
            LollyOutputCoordinator.shared.attachOutputWebView(wv)
        }
    }

    public func sceneDidDisconnect(_ scene: UIScene) {
        guard let wv = webView else { return }
        webView = nil
        Task { @MainActor in
            LollyOutputCoordinator.shared.detachOutputWebView(wv)
        }
    }
}

@_cdecl("lolly_ios_attach_output_webview")
public func lollyIosAttachOutputWebView(_ webViewPtr: UnsafeMutableRawPointer?) {
    guard let ptr = webViewPtr else { return }
    let wv = Unmanaged<WKWebView>.fromOpaque(ptr).takeUnretainedValue()
    Task { @MainActor in
        LollyOutputCoordinator.shared.attachPrimaryWebView(wv)
    }
}
