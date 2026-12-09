// SPDX-License-Identifier: MPL-2.0
//
// macOS on-device AI helper compiled into `lolly-desktop` on macOS targets:
//   - Apple Intelligence (`FoundationModels.SystemLanguageModel.default`, macOS 26+)
//     for `reword`, `summarize`, and JSON `routeIntent`.
//   - Apple Vision `VNRecognizeTextRequest` (`.accurate`, `usesLanguageCorrection`)
//     returning top-left pixel bounding boxes.
//   - Apple Vision `VNGenerateForegroundInstanceMaskRequest` (macOS 14+) returning
//     either a single-channel foreground alpha plane (when given raw RGBA dimensions)
//     or composited PNG bytes (when given encoded PNG/JPEG bytes).

import CoreGraphics
import CoreImage
import CoreVideo
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision
#if canImport(FoundationModels)
import FoundationModels
#endif

private final class LollySyncResultBox<T>: @unchecked Sendable {
    var value: T?
}

private let sharedCiContext = CIContext(options: [.useSoftwareRenderer: false])

private func allocBuffer(_ bytes: [UInt8], _ outLen: UnsafeMutablePointer<Int>?) -> UnsafeMutablePointer<UInt8>? {
    guard !bytes.isEmpty else {
        outLen?.pointee = 0
        return nil
    }
    let ptr = UnsafeMutablePointer<UInt8>.allocate(capacity: bytes.count)
    bytes.withUnsafeBufferPointer { src in
        if let base = src.baseAddress {
            ptr.initialize(from: base, count: bytes.count)
        }
    }
    outLen?.pointee = bytes.count
    return ptr
}

private func allocData(_ data: Data?, _ outLen: UnsafeMutablePointer<Int>?) -> UnsafeMutablePointer<UInt8>? {
    guard let data = data, !data.isEmpty else {
        outLen?.pointee = 0
        return nil
    }
    return allocBuffer([UInt8](data), outLen)
}

private func allocJsonObject(_ object: Any, _ outLen: UnsafeMutablePointer<Int>?) -> UnsafeMutablePointer<UInt8>? {
    guard JSONSerialization.isValidJSONObject(object),
          let data = try? JSONSerialization.data(withJSONObject: object, options: []) else {
        outLen?.pointee = 0
        return nil
    }
    return allocData(data, outLen)
}

private func foundationModelsAvailable() -> Bool {
    #if canImport(FoundationModels)
    if #available(macOS 26.0, *) {
        return SystemLanguageModel.default.isAvailable
    }
    #endif
    return false
}

private func visionMatteAvailable() -> Bool {
    if #available(macOS 14.0, *) {
        return true
    }
    return false
}

private struct DecodedMacImage {
    let cgImage: CGImage
    let width: Int
    let height: Int
    let fromRawRgba: Bool
}

private func decodeMacImage(
    imgPtr: UnsafePointer<UInt8>?,
    imgLen: Int,
    width: Int,
    height: Int
) -> DecodedMacImage? {
    guard let imgPtr = imgPtr, imgLen > 0 else { return nil }
    let data = Data(bytes: imgPtr, count: imgLen)

    if width > 0 && height > 0 && imgLen == width * height * 4 {
        let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
        guard let provider = CGDataProvider(data: data as CFData),
              let cgImage = CGImage(
                  width: width,
                  height: height,
                  bitsPerComponent: 8,
                  bitsPerPixel: 32,
                  bytesPerRow: width * 4,
                  space: colorSpace,
                  bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
                  provider: provider,
                  decode: nil,
                  shouldInterpolate: true,
                  intent: .defaultIntent
              ) else {
            return nil
        }
        return DecodedMacImage(cgImage: cgImage, width: width, height: height, fromRawRgba: true)
    }

    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        return nil
    }
    return DecodedMacImage(cgImage: cgImage, width: cgImage.width, height: cgImage.height, fromRawRgba: false)
}

private func runAsyncBlocking<T: Sendable>(timeoutSeconds: TimeInterval = 20.0, _ operation: @escaping @Sendable () async -> T?) -> T? {
    let box = LollySyncResultBox<T>()
    let sem = DispatchSemaphore(value: 0)
    Task.detached(priority: .userInitiated) {
        box.value = await operation()
        sem.signal()
    }
    let waitResult = sem.wait(timeout: .now() + timeoutSeconds)
    if waitResult == .timedOut {
        return nil
    }
    return box.value
}

private func parseJsonDict(_ raw: String) -> [String: Any]? {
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

@_cdecl("lolly_macos_os_ai_free")
public func lollyMacosOsAiFree(_ ptr: UnsafeMutablePointer<UInt8>?, _ len: Int) {
    guard let ptr = ptr, len > 0 else { return }
    ptr.deinitialize(count: len)
    ptr.deallocate()
}

@_cdecl("lolly_macos_os_ai_capabilities_json")
public func lollyMacosOsAiCapabilitiesJson(_ outLen: UnsafeMutablePointer<Int>?) -> UnsafeMutablePointer<UInt8>? {
    let fm = foundationModelsAvailable()
    let payload: [String: Any] = [
        "platform": "apple",
        "reword": fm,
        "summarize": fm,
        "routeIntent": fm,
        "matte": visionMatteAvailable(),
        "ocr": true,
    ]
    return allocJsonObject(payload, outLen)
}

@_cdecl("lolly_macos_os_ai_reword_json")
public func lollyMacosOsAiRewordJson(
    _ reqPtr: UnsafePointer<UInt8>?,
    _ reqLen: Int,
    _ outLen: UnsafeMutablePointer<Int>?
) -> UnsafeMutablePointer<UInt8>? {
    guard let reqPtr = reqPtr, reqLen > 0 else {
        outLen?.pointee = 0
        return nil
    }
    let reqData = Data(bytes: reqPtr, count: reqLen)
    guard let req = try? JSONSerialization.jsonObject(with: reqData) as? [String: Any],
          let text = (req["text"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
          !text.isEmpty else {
        outLen?.pointee = 0
        return nil
    }
    let count = min(max((req["count"] as? Int) ?? 1, 1), 8)
    let system = (req["system"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
    let tone = (req["tone"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)

    #if canImport(FoundationModels)
    if #available(macOS 26.0, *) {
        guard SystemLanguageModel.default.isAvailable else {
            outLen?.pointee = 0
            return nil
        }
        let toneHint: String
        switch tone {
        case "more-formal":
            toneHint = " Use a more formal register."
        case "more-casual":
            toneHint = " Use a more casual register."
        default:
            toneHint = ""
        }
        let baseSystem = (system?.isEmpty == false ? system! : "Rewrite the passage clearly and concisely in plain English. Reply with the rewritten text only.") + toneHint
        let list: [String]? = runAsyncBlocking {
            var candidates: [String] = []
            for idx in 0..<count {
                do {
                    let session = LanguageModelSession(instructions: baseSystem)
                    let userPrompt = idx == 0
                        ? text
                        : "Provide an alternative phrasing distinct from previous ones:\n\n\(text)"
                    let reply = try await session.respond(to: Prompt(userPrompt))
                    let clean = reply.content.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !clean.isEmpty && !candidates.contains(clean) {
                        candidates.append(clean)
                    }
                } catch {
                    break
                }
            }
            return candidates.isEmpty ? nil : candidates
        }
        guard let list = list else {
            outLen?.pointee = 0
            return nil
        }
        return allocJsonObject(list, outLen)
    }
    #endif
    outLen?.pointee = 0
    return nil
}

@_cdecl("lolly_macos_os_ai_summarize_json")
public func lollyMacosOsAiSummarizeJson(
    _ textPtr: UnsafePointer<UInt8>?,
    _ textLen: Int,
    _ outLen: UnsafeMutablePointer<Int>?
) -> UnsafeMutablePointer<UInt8>? {
    guard let textPtr = textPtr, textLen > 0,
          let rawText = String(bytes: UnsafeBufferPointer(start: textPtr, count: textLen), encoding: .utf8) else {
        outLen?.pointee = 0
        return nil
    }
    let trimmed = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
        outLen?.pointee = 0
        return nil
    }

    #if canImport(FoundationModels)
    if #available(macOS 26.0, *) {
        guard SystemLanguageModel.default.isAvailable else {
            outLen?.pointee = 0
            return nil
        }
        let summary: String? = runAsyncBlocking {
            do {
                let session = LanguageModelSession(
                    instructions: "Summarize the passage concisely in plain text without adding new facts."
                )
                let reply = try await session.respond(to: Prompt(trimmed))
                let clean = reply.content.trimmingCharacters(in: .whitespacesAndNewlines)
                return clean.isEmpty ? nil : clean
            } catch {
                return nil
            }
        }
        guard let summary = summary, let utf8 = summary.data(using: .utf8) else {
            outLen?.pointee = 0
            return nil
        }
        return allocData(utf8, outLen)
    }
    #endif
    outLen?.pointee = 0
    return nil
}

@_cdecl("lolly_macos_os_ai_route_intent_json")
public func lollyMacosOsAiRouteIntentJson(
    _ reqPtr: UnsafePointer<UInt8>?,
    _ reqLen: Int,
    _ outLen: UnsafeMutablePointer<Int>?
) -> UnsafeMutablePointer<UInt8>? {
    guard let reqPtr = reqPtr, reqLen > 0 else {
        outLen?.pointee = 0
        return nil
    }
    let reqData = Data(bytes: reqPtr, count: reqLen)
    guard let req = try? JSONSerialization.jsonObject(with: reqData) as? [String: Any],
          let prompt = (req["prompt"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
          !prompt.isEmpty else {
        outLen?.pointee = 0
        return nil
    }
    let schemaJson = (req["schemaJson"] as? String) ?? "{}"

    #if canImport(FoundationModels)
    if #available(macOS 26.0, *) {
        guard SystemLanguageModel.default.isAvailable else {
            outLen?.pointee = 0
            return nil
        }
        let rawJson: Data? = runAsyncBlocking {
            do {
                let instructions = """
                Reply only with a valid JSON object matching the provided JSON Schema. Do not include markdown fences or commentary.
                JSON Schema:
                \(schemaJson)
                """
                let session = LanguageModelSession(instructions: instructions)
                let reply = try await session.respond(to: Prompt(prompt))
                guard let dict = parseJsonDict(reply.content),
                      JSONSerialization.isValidJSONObject(dict) else {
                    return nil
                }
                return try? JSONSerialization.data(withJSONObject: dict, options: [])
            } catch {
                return nil
            }
        }
        return allocData(rawJson, outLen)
    }
    #endif
    outLen?.pointee = 0
    return nil
}

@_cdecl("lolly_macos_os_ai_ocr_json")
public func lollyMacosOsAiOcrJson(
    _ imgPtr: UnsafePointer<UInt8>?,
    _ imgLen: Int,
    _ width: Int,
    _ height: Int,
    _ langPtr: UnsafePointer<UInt8>?,
    _ langLen: Int,
    _ singleLine: Bool,
    _ outLen: UnsafeMutablePointer<Int>?
) -> UnsafeMutablePointer<UInt8>? {
    guard let input = decodeMacImage(imgPtr: imgPtr, imgLen: imgLen, width: width, height: height) else {
        outLen?.pointee = 0
        return nil
    }
    var requestedLang: String?
    if let langPtr = langPtr, langLen > 0 {
        requestedLang = String(bytes: UnsafeBufferPointer(start: langPtr, count: langLen), encoding: .utf8)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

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
        outLen?.pointee = 0
        return nil
    }

    guard let observations = request.results else {
        outLen?.pointee = 0
        return nil
    }

    let imgW = Double(input.width)
    let imgH = Double(input.height)
    var lines: [[String: Any]] = []
    var lineTexts: [String] = []

    for obs in observations {
        guard let top = obs.topCandidates(1).first else { continue }
        let cleanText = top.string.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanText.isEmpty else { continue }
        let bbox = obs.boundingBox
        let x = max(0.0, Double(bbox.origin.x) * imgW)
        let y = max(0.0, (1.0 - Double(bbox.origin.y) - Double(bbox.size.height)) * imgH)
        let w = max(0.0, Double(bbox.size.width) * imgW)
        let h = max(0.0, Double(bbox.size.height) * imgH)
        lines.append([
            "text": cleanText,
            "confidence": Double(top.confidence),
            "box": [
                "x": x,
                "y": y,
                "w": w,
                "h": h,
                "width": w,
                "height": h,
            ],
        ])
        lineTexts.append(cleanText)
    }

    let resolvedLang = (requestedLang?.isEmpty == false) ? requestedLang! : "en"
    let joined = lineTexts.joined(separator: singleLine ? " " : "\n")
    let payload: [String: Any] = [
        "text": joined,
        "lang": resolvedLang,
        "lines": lines,
    ]
    return allocJsonObject(payload, outLen)
}

@_cdecl("lolly_macos_os_ai_matte_bytes")
public func lollyMacosOsAiMatteBytes(
    _ imgPtr: UnsafePointer<UInt8>?,
    _ imgLen: Int,
    _ width: Int,
    _ height: Int,
    _ maxEdge: Int,
    _ outLen: UnsafeMutablePointer<Int>?
) -> UnsafeMutablePointer<UInt8>? {
    _ = maxEdge
    guard #available(macOS 14.0, *),
          let input = decodeMacImage(imgPtr: imgPtr, imgLen: imgLen, width: width, height: height) else {
        outLen?.pointee = 0
        return nil
    }

    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(cgImage: input.cgImage, options: [:])
    do {
        try handler.perform([request])
        guard let observation = request.results?.first,
              !observation.allInstances.isEmpty else {
            outLen?.pointee = 0
            return nil
        }
        let maskBuffer = try observation.generateScaledMaskForImage(
            forInstances: observation.allInstances,
            from: handler
        )
        var maskImage = CIImage(cvPixelBuffer: maskBuffer)
        let extent = maskImage.extent
        guard extent.width > 0, extent.height > 0 else {
            outLen?.pointee = 0
            return nil
        }
        if Int(extent.width) != input.width || Int(extent.height) != input.height {
            let sx = CGFloat(input.width) / extent.width
            let sy = CGFloat(input.height) / extent.height
            maskImage = maskImage.transformed(by: CGAffineTransform(scaleX: sx, y: sy))
        }

        var alphaPlane = [UInt8](repeating: 0, count: input.width * input.height)
        let graySpace = CGColorSpaceCreateDeviceGray()
        alphaPlane.withUnsafeMutableBytes { ptr in
            if let base = ptr.baseAddress {
                sharedCiContext.render(
                    maskImage,
                    toBitmap: base,
                    rowBytes: input.width,
                    bounds: CGRect(x: 0, y: 0, width: input.width, height: input.height),
                    format: .L8,
                    colorSpace: graySpace
                )
            }
        }

        if input.fromRawRgba {
            return allocBuffer(alphaPlane, outLen)
        }

        guard let pngData = encodeMaskedPng(cgImage: input.cgImage, alphaPlane: alphaPlane, width: input.width, height: input.height) else {
            outLen?.pointee = 0
            return nil
        }
        return allocData(pngData, outLen)
    } catch {
        outLen?.pointee = 0
        return nil
    }
}

private func encodeMaskedPng(cgImage: CGImage, alphaPlane: [UInt8], width: Int, height: Int) -> Data? {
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
    let outData = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(
        outData as CFMutableData,
        UTType.png.identifier as CFString,
        1,
        nil
    ) else {
        return nil
    }
    CGImageDestinationAddImage(dest, outCg, nil)
    guard CGImageDestinationFinalize(dest) else {
        return nil
    }
    return outData as Data
}
