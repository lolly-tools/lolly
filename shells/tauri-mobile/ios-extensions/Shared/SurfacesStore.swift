// SPDX-License-Identifier: MPL-2.0
import Foundation
import ImageIO
import UIKit

public enum LollySurfacesLimits {
    public static let appGroupIdentifier = "group.tools.lolly.mobile"
    public static let expectedSchema = "lolly/mobile-surfaces-v1"
    public static let expectedVersion = 1
    public static let maxStateBytes = 128 * 1024
    public static let maxPinnedCardBytes = 2 * 1024 * 1024
    public static let maxStickerBytes = 500 * 1024
    public static let maxStickers = 24
    public static let maxQuickCreate = 8
    public static let maxSchedule = 12
}

public struct PinnedCardV1: Codable, Equatable, Sendable {
    public let title: String
    public let subtitle: String?
    public let imageFile: String
    public let deepLink: String
    public let webUrl: String?
    public let toolId: String?
    public let width: Int?
    public let height: Int?
    public let pinnedAt: UInt64
}

public struct QuickCreateItemV1: Codable, Equatable, Identifiable, Sendable {
    public let id: String
    public let label: String
    public let subtitle: String?
    public let icon: String?
    public let deepLink: String
    public let favourite: Bool

    public init(
        id: String,
        label: String,
        subtitle: String? = nil,
        icon: String? = nil,
        deepLink: String,
        favourite: Bool = false
    ) {
        self.id = id
        self.label = label
        self.subtitle = subtitle
        self.icon = icon
        self.deepLink = deepLink
        self.favourite = favourite
    }
}

public struct ScheduleItemV1: Codable, Equatable, Identifiable, Sendable {
    public let id: String
    public let title: String
    public let toolId: String?
    public let channel: String
    public let locale: String?
    public let publishAt: String
    public let format: String?
    public let size: String?
    public let hasWarning: Bool
    public let warningText: String?
    public let deepLink: String
}

public struct StickerItemV1: Codable, Equatable, Identifiable, Sendable {
    public let id: String
    public let label: String
    public let imageFile: String
    public let deepLink: String?
    public let webUrl: String?
    public let width: Int?
    public let height: Int?
    public let addedAt: UInt64
}

public struct SurfacesStateV1: Codable, Equatable, Sendable {
    public let schema: String
    public let version: Int
    public let updatedAt: UInt64
    public let pinnedCard: PinnedCardV1?
    public let quickCreate: [QuickCreateItemV1]
    public let schedule: [ScheduleItemV1]
    public let stickers: [StickerItemV1]

    public static let empty = SurfacesStateV1(
        schema: LollySurfacesLimits.expectedSchema,
        version: LollySurfacesLimits.expectedVersion,
        updatedAt: 0,
        pinnedCard: nil,
        quickCreate: [],
        schedule: [],
        stickers: []
    )
}

public enum SurfacesStore {
    public static let defaultQuickCreate: [QuickCreateItemV1] = [
        QuickCreateItemV1(
            id: "new-design",
            label: "New Design",
            subtitle: "Canvas & slides",
            icon: "design",
            deepLink: "lolly://design",
            favourite: false
        ),
        QuickCreateItemV1(
            id: "qr-code",
            label: "QR Code",
            subtitle: "Links & passes",
            icon: "qr-code",
            deepLink: "lolly://tool/qr-code",
            favourite: false
        ),
        QuickCreateItemV1(
            id: "verify",
            label: "Verify",
            subtitle: "Check credentials",
            icon: "verify",
            deepLink: "lolly://verify",
            favourite: false
        )
    ]

    public static func surfacesDirectoryURL() -> URL? {
        guard let container = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: LollySurfacesLimits.appGroupIdentifier
        ) else {
            return nil
        }
        return container
            .appendingPathComponent("Library", isDirectory: true)
            .appendingPathComponent("Application Support", isDirectory: true)
            .appendingPathComponent("surfaces", isDirectory: true)
    }

    public static func loadState() -> SurfacesStateV1 {
        guard let root = surfacesDirectoryURL() else { return .empty }
        let stateURL = root.appendingPathComponent("state.json", isDirectory: false)
        guard let values = try? stateURL.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey]),
              values.isSymbolicLink != true,
              values.isRegularFile == true,
              let size = values.fileSize,
              size > 0,
              size <= LollySurfacesLimits.maxStateBytes,
              let data = try? Data(contentsOf: stateURL, options: [.mappedIfSafe]),
              data.count <= LollySurfacesLimits.maxStateBytes,
              let decoded = try? JSONDecoder().decode(SurfacesStateV1.self, from: data),
              decoded.schema == LollySurfacesLimits.expectedSchema,
              decoded.version == LollySurfacesLimits.expectedVersion
        else {
            return .empty
        }
        return SurfacesStateV1(
            schema: decoded.schema,
            version: decoded.version,
            updatedAt: decoded.updatedAt,
            pinnedCard: decoded.pinnedCard,
            quickCreate: Array(decoded.quickCreate.prefix(LollySurfacesLimits.maxQuickCreate)),
            schedule: Array(decoded.schedule.prefix(LollySurfacesLimits.maxSchedule)),
            stickers: Array(decoded.stickers.prefix(LollySurfacesLimits.maxStickers))
        )
    }

    public static func effectiveQuickCreate(from state: SurfacesStateV1) -> [QuickCreateItemV1] {
        state.quickCreate.isEmpty ? defaultQuickCreate : state.quickCreate
    }

    public static func isSafeBasename(_ name: String) -> Bool {
        guard !name.isEmpty, name.count <= 96 else { return false }
        if name.hasPrefix(".") || name.hasSuffix(".tmp") { return false }
        if name.contains("/") || name.contains("\\") || name.contains(":") || name.contains("..") {
            return false
        }
        return name.hasSuffix(".png") || name.hasSuffix(".webp")
    }

    private static func hasValidImageMagic(_ data: Data) -> Bool {
        let pngMagic: [UInt8] = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
        if data.count >= 24 && data.prefix(8).elementsEqual(pngMagic) {
            return true
        }
        if data.count >= 16,
           String(bytes: data.prefix(4), encoding: .ascii) == "RIFF",
           String(bytes: data.subdata(in: 8..<12), encoding: .ascii) == "WEBP" {
            return true
        }
        return false
    }

    public static func verifiedImageData(named filename: String, maxBytes: Int) -> (url: URL, data: Data)? {
        guard isSafeBasename(filename), let root = surfacesDirectoryURL() else { return nil }
        let fileURL = root
            .appendingPathComponent("images", isDirectory: true)
            .appendingPathComponent(filename, isDirectory: false)
        guard let values = try? fileURL.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey]),
              values.isSymbolicLink != true,
              values.isRegularFile == true,
              let size = values.fileSize,
              size > 0,
              size <= maxBytes,
              let data = try? Data(contentsOf: fileURL, options: [.mappedIfSafe]),
              data.count <= maxBytes,
              hasValidImageMagic(data)
        else {
            return nil
        }
        return (fileURL, data)
    }

    public static func loadDownsampledImage(
        named filename: String,
        maxBytes: Int,
        maxPixelSize: Int = 720
    ) -> UIImage? {
        guard let (_, data) = verifiedImageData(named: filename, maxBytes: maxBytes) else {
            return nil
        }
        let sourceOpts = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let source = CGImageSourceCreateWithData(data as CFData, sourceOpts) else {
            return nil
        }
        let thumbOpts: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: max(64, min(maxPixelSize, 1024))
        ]
        guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, thumbOpts as CFDictionary) else {
            return nil
        }
        return UIImage(cgImage: cgImage)
    }

    public static func safeDeepLinkURL(_ raw: String?) -> URL? {
        guard let raw = raw?.trimmingCharacters(in: .whitespacesAndNewlines),
              !raw.isEmpty,
              raw.count <= 4096,
              let url = URL(string: raw),
              url.scheme?.lowercased() == "lolly",
              (url.host?.isEmpty == false || url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/")).isEmpty == false)
        else {
            return nil
        }
        return url
    }

    public static func safeShareURL(webUrl: String?, deepLink: String?) -> URL? {
        if let web = webUrl?.trimmingCharacters(in: .whitespacesAndNewlines),
           !web.isEmpty,
           web.count <= 4096,
           let parsed = URL(string: web),
           parsed.scheme?.lowercased() == "https",
           parsed.host?.lowercased() == "lolly.tools" {
            return parsed
        }
        return safeDeepLinkURL(deepLink)
    }
}
