// SPDX-License-Identifier: MPL-2.0
//
// Native Apple on-device AI fast-path bridge for iOS and iPadOS 26+.
//
// Exposes `window.__LOLLY_OS_AI__` through a `.atDocumentStart` WKUserScript and
// a `WKScriptMessageHandlerWithReply` channel (`lollyOsAi`), matching the
// `AppleOsAiBridge` contract in `shells/web/src/lib/os-ai-fastpath.ts`:
//   - Apple Intelligence (`FoundationModels.SystemLanguageModel.default`):
//     `reword`, `summarize`, and structured JSON `routeIntent` when available.
//   - Apple Vision: `VNRecognizeTextRequest` (`ocr`) in top-left pixel coordinates
//     and `VNGenerateForegroundInstanceMaskRequest` (`matte`).
//   - Apple Speech: `SFSpeechRecognizer` (`transcribe`) with on-device recognition
//     only when speech permission is already `.authorized` (never prompts).

import CoreGraphics
import CoreImage
import CoreVideo
import Foundation
import ImageIO
import ObjectiveC.runtime
@preconcurrency import Speech
import UIKit
import Vision
import WebKit
#if canImport(FoundationModels)
import FoundationModels
#endif

extension Notification.Name {
    static let lollyOpenShortcutRoute = Notification.Name("tools.lolly.mobile.openShortcutRoute")
}

private var osAiInstalledAssocKey: UInt8 = 0

private final class LollySpeechOnceBox: @unchecked Sendable {
    private let lock = NSLock()
    private var settled = false

    func claim() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        if settled { return false }
        settled = true
        return true
    }
}

@MainActor
final class LollyOsAiBridge: NSObject, WKScriptMessageHandlerWithReply {
    static let shared = LollyOsAiBridge()
    static let handlerName = "lollyOsAi"

    weak var activeWebView: WKWebView?
    private var pendingShortcutHash: String?
    private let ciContext = CIContext(options: [.useSoftwareRenderer: false])

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                self?.refreshCapabilitiesInWebView()
                self?.flushPendingShortcutRoute()
            }
        }
        NotificationCenter.default.addObserver(
            forName: .lollyOpenShortcutRoute,
            object: nil,
            queue: .main
        ) { [weak self] note in
            let hash = note.userInfo?["hash"] as? String
            Task { @MainActor in
                if let hash = hash, !hash.isEmpty {
                    self?.navigateToHashRoute(hash)
                }
            }
        }
    }

    // MARK: - Attachment

    func attach(to configuration: WKWebViewConfiguration) {
        let controller = configuration.userContentController
        if objc_getAssociatedObject(controller, &osAiInstalledAssocKey) != nil {
            return
        }
        objc_setAssociatedObject(
            controller,
            &osAiInstalledAssocKey,
            NSNumber(value: true),
            .OBJC_ASSOCIATION_RETAIN_NONATOMIC
        )
        controller.removeScriptMessageHandler(forName: Self.handlerName, contentWorld: .page)
        controller.addScriptMessageHandler(self, contentWorld: .page, name: Self.handlerName)
        let script = WKUserScript(
            source: Self.bootstrapScript(foundationModelsReady: Self.foundationModelsAvailable()),
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        controller.addUserScript(script)
    }

    func attach(to webView: WKWebView) {
        activeWebView = webView
        attach(to: webView.configuration)
        let js = Self.bootstrapScript(foundationModelsReady: Self.foundationModelsAvailable())
        webView.evaluateJavaScript("if(!window.__LOLLY_OS_AI__){\(js)}", completionHandler: nil)
        refreshCapabilitiesInWebView()
        flushPendingShortcutRoute()
    }

    func navigateToHashRoute(_ hash: String) {
        pendingShortcutHash = hash
        attemptDeliverPendingRoute(retriesRemaining: 6)
    }

    private func flushPendingShortcutRoute() {
        guard pendingShortcutHash != nil else { return }
        attemptDeliverPendingRoute(retriesRemaining: 4)
    }

    private func attemptDeliverPendingRoute(retriesRemaining: Int) {
        guard let targetHash = pendingShortcutHash else { return }
        let wv = activeWebView ?? Self.findFirstWebView()
        if let wv = wv {
            if activeWebView == nil {
                attach(to: wv)
            }
            guard let encoded = try? JSONEncoder().encode(targetHash),
                  let literal = String(data: encoded, encoding: .utf8) else {
                pendingShortcutHash = nil
                return
            }
            let js = """
            (function(h){
              if (window.__lollyMenu && typeof window.__lollyMenu.open === 'function') {
                window.__lollyMenu.open(h);
                return true;
              }
              if (location.protocol === 'tauri:' || location.protocol === 'http:' || location.protocol === 'https:') {
                location.hash = h;
                return true;
              }
              return false;
            })(\(literal))
            """
            wv.evaluateJavaScript(js) { [weak self] result, _ in
                Task { @MainActor in
                    if (result as? Bool) == true {
                        if self?.pendingShortcutHash == targetHash {
                            self?.pendingShortcutHash = nil
                        }
                    } else if retriesRemaining > 0 {
                        self?.scheduleRouteRetry(retriesRemaining: retriesRemaining - 1)
                    }
                }
            }
        } else if retriesRemaining > 0 {
            scheduleRouteRetry(retriesRemaining: retriesRemaining - 1)
        }
    }

    private func scheduleRouteRetry(retriesRemaining: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
            Task { @MainActor in
                self?.attemptDeliverPendingRoute(retriesRemaining: retriesRemaining)
            }
        }
    }

    private static func findFirstWebView() -> WKWebView? {
        for scene in UIApplication.shared.connectedScenes {
            guard let windowScene = scene as? UIWindowScene else { continue }
            for window in windowScene.windows {
                if let found = findWebView(in: window) {
                    return found
                }
            }
        }
        return nil
    }

    private static func findWebView(in view: UIView) -> WKWebView? {
        if let webView = view as? WKWebView {
            return webView
        }
        for subview in view.subviews {
            if let found = findWebView(in: subview) {
                return found
            }
        }
        return nil
    }

    private func refreshCapabilitiesInWebView() {
        guard let wv = activeWebView else { return }
        let fm = Self.foundationModelsAvailable() ? "true" : "false"
        let js = "window.__LOLLY_OS_AI__&&window.__LOLLY_OS_AI__.__setCaps&&window.__LOLLY_OS_AI__.__setCaps({reword:\(fm),summarize:\(fm),routeIntent:\(fm),matte:true,ocr:true});"
        wv.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - UserScript Bootstrap

    private static func bootstrapScript(foundationModelsReady: Bool) -> String {
        let fm = foundationModelsReady ? "true" : "false"
        return """
        (function(){
          if (window.__LOLLY_OS_AI__) return;
          var caps = { reword: \(fm), summarize: \(fm), routeIntent: \(fm), matte: true, ocr: true };
          function toBytes(v) {
            if (!v) return new Uint8Array(0);
            if (v instanceof Uint8Array) return v;
            if (v instanceof Uint8ClampedArray) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
            if (v instanceof ArrayBuffer) return new Uint8Array(v);
            if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
            if (Array.isArray(v)) return Uint8Array.from(v);
            return new Uint8Array(0);
          }
          function toBase64(v) {
            if (typeof v === 'string') return v;
            var bytes = toBytes(v);
            var bin = '';
            var chunk = 0x8000;
            for (var i = 0; i < bytes.length; i += chunk) {
              bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return btoa(bin);
          }
          function packImage(img) {
            if (img && typeof img === 'object' && typeof img.width === 'number' && typeof img.height === 'number' && img.data) {
              return { imageBase64: toBase64(img.data), width: img.width, height: img.height };
            }
            return { imageBase64: toBase64(img) };
          }
          function call(op, payload) {
            var h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.lollyOsAi;
            if (!h || typeof h.postMessage !== 'function') return Promise.resolve(null);
            var msg = Object.assign({ op: op }, payload || {});
            return h.postMessage(msg).catch(function() { return null; });
          }
          Object.defineProperty(window, '__LOLLY_OS_AI__', {
            configurable: false,
            enumerable: true,
            writable: false,
            value: {
              __setCaps: function(next) { if (next && typeof next === 'object') Object.assign(caps, next); },
              capabilities: function() { return Object.assign({}, caps); },
              reword: function(text, opts) {
                if (!caps.reword) return Promise.resolve(null);
                return call('reword', {
                  text: String(text == null ? '' : text),
                  count: opts && typeof opts.count === 'number' ? opts.count : 1,
                  system: opts && typeof opts.system === 'string' ? opts.system : null
                });
              },
              summarize: function(text) {
                if (!caps.summarize) return Promise.resolve(null);
                return call('summarize', { text: String(text == null ? '' : text) });
              },
              routeIntent: function(prompt, schemaJson) {
                if (!caps.routeIntent) return Promise.resolve(null);
                return call('routeIntent', {
                  prompt: String(prompt == null ? '' : prompt),
                  schemaJson: String(schemaJson == null ? '{}' : schemaJson)
                });
              },
              ocr: function(image, opts) {
                return call('ocr', Object.assign(packImage(image), {
                  lang: opts && typeof opts.lang === 'string' ? opts.lang : null,
                  singleLine: Boolean(opts && opts.singleLine)
                }));
              },
              matte: function(image, opts) {
                return call('matte', Object.assign(packImage(image), {
                  maxEdge: opts && typeof opts.maxEdge === 'number' ? opts.maxEdge : null
                }));
              },
              transcribe: function(audio, opts) {
                return call('transcribe', {
                  audioBase64: toBase64(audio),
                  language: opts && typeof opts.language === 'string' ? opts.language : null
                });
              }
            }
          });
        })();
        """
    }

    // MARK: - WKScriptMessageHandlerWithReply

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor (Any?, String?) -> Void
    ) {
        // The handler name is visible in every frame, a web page shown inside the app
        // included. Only the app's own page may use the bridge.
        guard message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any],
              let op = body["op"] as? String else {
            replyHandler(NSNull(), nil)
            return
        }

        let ci = self.ciContext
        Task {
            let response: Any? = await Self.dispatchOperation(op: op, body: body, ciContext: ci)
            await MainActor.run {
                replyHandler(response ?? NSNull(), nil)
            }
        }
    }

    // MARK: - Operations

    nonisolated static func foundationModelsAvailable() -> Bool {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            return SystemLanguageModel.default.isAvailable
        }
        #endif
        return false
    }

    nonisolated private static func dispatchOperation(
        op: String,
        body: [String: Any],
        ciContext: CIContext
    ) async -> Any? {
        switch op {
        case "capabilities":
            let fm = foundationModelsAvailable()
            return [
                "reword": fm,
                "summarize": fm,
                "routeIntent": fm,
                "matte": true,
                "ocr": true,
            ]
        case "reword":
            let text = (body["text"] as? String) ?? ""
            let count = (body["count"] as? Int) ?? 1
            let system = body["system"] as? String
            return await runReword(text: text, count: count, system: system)
        case "summarize":
            let text = (body["text"] as? String) ?? ""
            return await runSummarize(text: text)
        case "routeIntent":
            let prompt = (body["prompt"] as? String) ?? ""
            let schemaJson = (body["schemaJson"] as? String) ?? "{}"
            return await runRouteIntent(prompt: prompt, schemaJson: schemaJson)
        case "ocr":
            return await Task.detached(priority: .userInitiated) {
                runOcr(body: body)
            }.value
        case "matte":
            return await Task.detached(priority: .userInitiated) {
                runMatte(body: body, ciContext: ciContext)
            }.value
        case "transcribe":
            let audioBase64 = (body["audioBase64"] as? String) ?? ""
            let language = body["language"] as? String
            return await runTranscribe(audioBase64: audioBase64, language: language)
        default:
            return nil
        }
    }

    // MARK: - 1. Apple Intelligence (FoundationModels)

    nonisolated private static func runReword(text: String, count: Int, system: String?) async -> [String]? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            guard SystemLanguageModel.default.isAvailable else { return nil }
            let clamped = min(max(count, 1), 8)
            let instructions = (system?.trimmingCharacters(in: .whitespacesAndNewlines)).flatMap {
                $0.isEmpty ? nil : $0
            } ?? "Rewrite the passage clearly and concisely in plain English. Reply with the rewritten text only."
            var results: [String] = []
            for idx in 0..<clamped {
                do {
                    let session = LanguageModelSession(instructions: instructions)
                    let promptText = idx == 0
                        ? trimmed
                        : "Provide an alternative phrasing distinct from previous ones:\n\n\(trimmed)"
                    let reply = try await session.respond(to: Prompt(promptText))
                    let candidate = reply.content.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !candidate.isEmpty && !results.contains(candidate) {
                        results.append(candidate)
                    }
                } catch {
                    break
                }
            }
            return results.isEmpty ? nil : results
        }
        #endif
        return nil
    }

    nonisolated private static func runSummarize(text: String) async -> String? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            guard SystemLanguageModel.default.isAvailable else { return nil }
            do {
                let session = LanguageModelSession(
                    instructions: "Summarize the passage concisely in plain text without adding new facts."
                )
                let reply = try await session.respond(to: Prompt(trimmed))
                let summary = reply.content.trimmingCharacters(in: .whitespacesAndNewlines)
                return summary.isEmpty ? nil : summary
            } catch {
                return nil
            }
        }
        #endif
        return nil
    }

    nonisolated private static func runRouteIntent(prompt: String, schemaJson: String) async -> [String: Any]? {
        let trimmed = prompt.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            guard SystemLanguageModel.default.isAvailable else { return nil }
            do {
                let instructions = """
                Reply only with a valid JSON object matching the provided JSON Schema. Do not wrap the response in markdown fences or prose.
                JSON Schema:
                \(schemaJson)
                """
                let session = LanguageModelSession(instructions: instructions)
                let reply = try await session.respond(to: Prompt(trimmed))
                return parseJsonDictionary(reply.content)
            } catch {
                return nil
            }
        }
        #endif
        return nil
    }

    nonisolated private static func parseJsonDictionary(_ raw: String) -> [String: Any]? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if let data = trimmed.data(using: .utf8),
           let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            return obj
        }
        let stripped = trimmed
            .replacingOccurrences(of: "^```(?:json)?\\s*", with: "", options: .regularExpression)
            .replacingOccurrences(of: "\\s*```$", with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard let data = stripped.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        return obj
    }

    // MARK: - Image Decoding Helper

    /// 16384 x 16384, well past a 108 megapixel photo.
    nonisolated private static let maxImagePixels = 1 << 28

    private struct DecodedInputImage {
        let cgImage: CGImage
        let width: Int
        let height: Int
        let rawRgba: Data?
    }

    /// Bytes in a `width` x `height` RGBA image, or nil for a size that is not positive or is
    /// larger than any picture the page sends. Every later multiplication of the two is safe.
    nonisolated private static func rgbaByteCount(width: Int, height: Int) -> Int? {
        guard width > 0, height > 0 else { return nil }
        let (pixels, overflow) = width.multipliedReportingOverflow(by: height)
        guard !overflow, pixels <= maxImagePixels else { return nil }
        return pixels * 4
    }

    nonisolated private static func decodeImage(from body: [String: Any]) -> DecodedInputImage? {
        guard let b64 = body["imageBase64"] as? String, !b64.isEmpty else { return nil }
        let clean = b64.replacingOccurrences(of: "^data:[^,]+,", with: "", options: .regularExpression)
        guard let bytes = Data(base64Encoded: clean, options: .ignoreUnknownCharacters), !bytes.isEmpty else {
            return nil
        }
        if let w = body["width"] as? Int,
           let h = body["height"] as? Int,
           bytes.count == rgbaByteCount(width: w, height: h) {
            let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
            guard let provider = CGDataProvider(data: bytes as CFData),
                  let cgImage = CGImage(
                      width: w,
                      height: h,
                      bitsPerComponent: 8,
                      bitsPerPixel: 32,
                      bytesPerRow: w * 4,
                      space: colorSpace,
                      bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
                      provider: provider,
                      decode: nil,
                      shouldInterpolate: true,
                      intent: .defaultIntent
                  ) else {
                return nil
            }
            return DecodedInputImage(cgImage: cgImage, width: w, height: h, rawRgba: bytes)
        }

        guard let source = CGImageSourceCreateWithData(bytes as CFData, nil),
              let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil),
              rgbaByteCount(width: cgImage.width, height: cgImage.height) != nil else {
            return nil
        }
        return DecodedInputImage(cgImage: cgImage, width: cgImage.width, height: cgImage.height, rawRgba: nil)
    }

    // MARK: - 2. Vision OCR

    nonisolated private static func runOcr(body: [String: Any]) -> [String: Any]? {
        guard let input = decodeImage(from: body) else { return nil }
        let singleLine = (body["singleLine"] as? Bool) ?? false
        let requestedLang = (body["lang"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)

        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        if let lang = requestedLang, !lang.isEmpty {
            request.recognitionLanguages = [lang]
        }

        let handler = VNImageRequestHandler(cgImage: input.cgImage, options: [:])
        do {
            try handler.perform([request])
        } catch {
            return nil
        }

        guard let observations = request.results else { return nil }
        let imgW = Double(input.width)
        let imgH = Double(input.height)
        var lines: [[String: Any]] = []
        var lineTexts: [String] = []

        for obs in observations {
            guard let top = obs.topCandidates(1).first else { continue }
            let cleanText = top.string.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !cleanText.isEmpty else { continue }
            let bbox = obs.boundingBox
            let x = Double(bbox.origin.x) * imgW
            let y = (1.0 - Double(bbox.origin.y) - Double(bbox.size.height)) * imgH
            let w = Double(bbox.size.width) * imgW
            let h = Double(bbox.size.height) * imgH
            let box: [String: Double] = [
                "x": max(0.0, x),
                "y": max(0.0, y),
                "width": max(0.0, w),
                "height": max(0.0, h),
                "w": max(0.0, w),
                "h": max(0.0, h),
            ]
            lines.append([
                "text": cleanText,
                "confidence": Double(top.confidence),
                "box": box,
            ])
            lineTexts.append(cleanText)
        }

        let resolvedLang = (requestedLang?.isEmpty == false ? requestedLang! : "en")
        let separator = singleLine ? " " : "\n"
        return [
            "text": lineTexts.joined(separator: separator),
            "lang": resolvedLang,
            "lines": lines,
        ]
    }

    // MARK: - 3. Vision Foreground Subject Lift (Matte)

    nonisolated private static func runMatte(body: [String: Any], ciContext: CIContext) -> Any? {
        guard let input = decodeImage(from: body) else { return nil }
        let request = VNGenerateForegroundInstanceMaskRequest()
        let handler = VNImageRequestHandler(cgImage: input.cgImage, options: [:])
        do {
            try handler.perform([request])
            guard let observation = request.results?.first,
                  !observation.allInstances.isEmpty else {
                return nil
            }
            let maskBuffer = try observation.generateScaledMaskForImage(
                forInstances: observation.allInstances,
                from: handler
            )
            let targetW = input.width
            let targetH = input.height
            guard let alphaBytes = renderAlphaPlane(
                maskBuffer: maskBuffer,
                targetWidth: targetW,
                targetHeight: targetH,
                ciContext: ciContext
            ) else {
                return nil
            }

            if let sourceRgba = input.rawRgba, sourceRgba.count == targetW * targetH * 4 {
                var out = [UInt8](sourceRgba)
                for i in 0..<(targetW * targetH) {
                    out[i * 4 + 3] = alphaBytes[i]
                }
                return [
                    "width": targetW,
                    "height": targetH,
                    "dataBase64": Data(out).base64EncodedString(),
                ]
            }

            guard let pngData = compositePng(cgImage: input.cgImage, alphaPlane: alphaBytes, width: targetW, height: targetH) else {
                return nil
            }
            return pngData.base64EncodedString()
        } catch {
            return nil
        }
    }

    nonisolated private static func renderAlphaPlane(
        maskBuffer: CVPixelBuffer,
        targetWidth: Int,
        targetHeight: Int,
        ciContext: CIContext
    ) -> [UInt8]? {
        var maskImage = CIImage(cvPixelBuffer: maskBuffer)
        let extent = maskImage.extent
        guard extent.width > 0, extent.height > 0 else { return nil }
        if Int(extent.width) != targetWidth || Int(extent.height) != targetHeight {
            let sx = CGFloat(targetWidth) / extent.width
            let sy = CGFloat(targetHeight) / extent.height
            maskImage = maskImage.transformed(by: CGAffineTransform(scaleX: sx, y: sy))
        }
        var plane = [UInt8](repeating: 0, count: targetWidth * targetHeight)
        let graySpace = CGColorSpaceCreateDeviceGray()
        plane.withUnsafeMutableBytes { ptr in
            if let base = ptr.baseAddress {
                ciContext.render(
                    maskImage,
                    toBitmap: base,
                    rowBytes: targetWidth,
                    bounds: CGRect(x: 0, y: 0, width: targetWidth, height: targetHeight),
                    format: .L8,
                    colorSpace: graySpace
                )
            }
        }
        return plane
    }

    nonisolated private static func compositePng(
        cgImage: CGImage,
        alphaPlane: [UInt8],
        width: Int,
        height: Int
    ) -> Data? {
        let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
        var premul = [UInt8](repeating: 0, count: width * height * 4)
        let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue
        let drew = premul.withUnsafeMutableBytes { ptr -> Bool in
            guard let base = ptr.baseAddress,
                  let ctx = CGContext(
                      data: base,
                      width: width,
                      height: height,
                      bitsPerComponent: 8,
                      bytesPerRow: width * 4,
                      space: colorSpace,
                      bitmapInfo: bitmapInfo
                  ) else {
                return false
            }
            ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        guard drew else { return nil }
        for i in 0..<(width * height) {
            let maskA = UInt16(alphaPlane[i])
            let idx = i * 4
            premul[idx] = UInt8((UInt16(premul[idx]) * maskA + 127) / 255)
            premul[idx + 1] = UInt8((UInt16(premul[idx + 1]) * maskA + 127) / 255)
            premul[idx + 2] = UInt8((UInt16(premul[idx + 2]) * maskA + 127) / 255)
            premul[idx + 3] = UInt8((UInt16(premul[idx + 3]) * maskA + 127) / 255)
        }
        guard let provider = CGDataProvider(data: Data(premul) as CFData),
              let outCg = CGImage(
                  width: width,
                  height: height,
                  bitsPerComponent: 8,
                  bitsPerPixel: 32,
                  bytesPerRow: width * 4,
                  space: colorSpace,
                  bitmapInfo: CGBitmapInfo(rawValue: bitmapInfo),
                  provider: provider,
                  decode: nil,
                  shouldInterpolate: true,
                  intent: .defaultIntent
              ) else {
            return nil
        }
        return UIImage(cgImage: outCg).pngData()
    }

    // MARK: - 4. On-Device Speech Recognition (Authorized Only)

    nonisolated private static func runTranscribe(audioBase64: String, language: String?) async -> String? {
        guard SFSpeechRecognizer.authorizationStatus() == .authorized else {
            return nil
        }
        let clean = audioBase64.replacingOccurrences(of: "^data:[^,]+,", with: "", options: .regularExpression)
        guard !clean.isEmpty,
              let audioData = Data(base64Encoded: clean, options: .ignoreUnknownCharacters),
              !audioData.isEmpty else {
            return nil
        }

        let locale: Locale
        if let lang = language?.trimmingCharacters(in: .whitespacesAndNewlines), !lang.isEmpty {
            locale = Locale(identifier: lang)
        } else {
            locale = Locale.current
        }
        guard let recognizer = SFSpeechRecognizer(locale: locale) ?? SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.isAvailable,
              recognizer.supportsOnDeviceRecognition else {
            return nil
        }

        let ext = sniffAudioExtension(audioData)
        let tempURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("lolly-osai-\(UUID().uuidString).\(ext)")
        do {
            try audioData.write(to: tempURL, options: .atomic)
        } catch {
            return nil
        }
        defer {
            try? FileManager.default.removeItem(at: tempURL)
        }

        let request = SFSpeechURLRecognitionRequest(url: tempURL)
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = false

        return await withCheckedContinuation { continuation in
            let once = LollySpeechOnceBox()
            let task = recognizer.recognitionTask(with: request) { result, error in
                if let error = error {
                    _ = error
                    if once.claim() {
                        continuation.resume(returning: nil)
                    }
                    return
                }
                if let result = result, result.isFinal {
                    let transcript = result.bestTranscription.formattedString
                        .trimmingCharacters(in: .whitespacesAndNewlines)
                    if once.claim() {
                        continuation.resume(returning: transcript.isEmpty ? nil : transcript)
                    }
                }
            }
            DispatchQueue.global(qos: .userInitiated).asyncAfter(deadline: .now() + 25.0) {
                if once.claim() {
                    task.cancel()
                    continuation.resume(returning: nil)
                }
            }
        }
    }

    nonisolated private static func sniffAudioExtension(_ data: Data) -> String {
        let bytes = [UInt8](data.prefix(12))
        if bytes.count >= 4 && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 {
            return "wav"
        }
        if bytes.count >= 8 && bytes[4] == 0x66 && bytes[5] == 0x74 && bytes[6] == 0x79 && bytes[7] == 0x70 {
            return "m4a"
        }
        if bytes.count >= 4 && bytes[0] == 0x4F && bytes[1] == 0x67 && bytes[2] == 0x67 && bytes[3] == 0x53 {
            return "ogg"
        }
        if bytes.count >= 3 && bytes[0] == 0x49 && bytes[1] == 0x44 && bytes[2] == 0x33 {
            return "mp3"
        }
        if bytes.count >= 2 && bytes[0] == 0xFF && (bytes[1] & 0xE0) == 0xE0 {
            return "mp3"
        }
        return "wav"
    }
}

@_cdecl("lolly_ios_attach_os_ai_config")
public func lollyIosAttachOsAiConfig(_ configPtr: UnsafeMutableRawPointer?) {
    guard let configPtr = configPtr else { return }
    let attachWork = { @MainActor in
        let config = Unmanaged<WKWebViewConfiguration>.fromOpaque(configPtr).takeUnretainedValue()
        LollyOsAiBridge.shared.attach(to: config)
    }
    if Thread.isMainThread {
        MainActor.assumeIsolated {
            attachWork()
        }
    } else {
        DispatchQueue.main.sync {
            attachWork()
        }
    }
}

@_cdecl("lolly_ios_attach_os_ai_webview")
public func lollyIosAttachOsAiWebView(_ webViewPtr: UnsafeMutableRawPointer?) {
    guard let webViewPtr = webViewPtr else { return }
    let attachWork = { @MainActor in
        let webView = Unmanaged<WKWebView>.fromOpaque(webViewPtr).takeUnretainedValue()
        LollyOsAiBridge.shared.attach(to: webView)
    }
    if Thread.isMainThread {
        MainActor.assumeIsolated {
            attachWork()
        }
    } else {
        DispatchQueue.main.async {
            attachWork()
        }
    }
}
