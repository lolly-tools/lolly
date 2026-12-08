// SPDX-License-Identifier: MPL-2.0
//
// Siri, Apple Shortcuts, Spotlight, and Action Button integration for iOS and iPadOS.
//
// Declares parameterized and one-tap AppIntents inside the main `lolly-mobile_iOS`
// app target so Siri phrases, Spotlight actions, Shortcuts workflows, and the
// iPhone Action Button open directly to the chosen Lolly studio or utility.

import AppIntents
import Foundation

enum LollyShortcutTool: String, AppEnum, CaseIterable {
    case design = "design"
    case card = "card"
    case qrCode = "qr-code"
    case chart = "chart"
    case batch = "batch"
    case darkroom = "darkroom"
    case verify = "verify"

    static var typeDisplayRepresentation: TypeDisplayRepresentation {
        "Lolly Tool"
    }

    static var caseDisplayRepresentations: [LollyShortcutTool: DisplayRepresentation] {
        [
            .design: DisplayRepresentation(
                title: "Design",
                subtitle: "Free-form creative studio canvas",
                image: .init(systemName: "paintbrush.pointed.fill")
            ),
            .card: DisplayRepresentation(
                title: "Card",
                subtitle: "Social cards and event visuals",
                image: .init(systemName: "rectangle.portrait.on.rectangle.portrait.angled.fill")
            ),
            .qrCode: DisplayRepresentation(
                title: "QR Code",
                subtitle: "On-brand QR code generator",
                image: .init(systemName: "qrcode")
            ),
            .chart: DisplayRepresentation(
                title: "Chart",
                subtitle: "Data charts and infographics",
                image: .init(systemName: "chart.bar.xaxis")
            ),
            .batch: DisplayRepresentation(
                title: "Batch",
                subtitle: "Content Matrix multi-asset production",
                image: .init(systemName: "square.grid.3x3.fill")
            ),
            .darkroom: DisplayRepresentation(
                title: "Darkroom",
                subtitle: "On-device photo grading and retouch",
                image: .init(systemName: "camera.aperture")
            ),
            .verify: DisplayRepresentation(
                title: "Verify",
                subtitle: "Content Credentials and provenance check",
                image: .init(systemName: "checkmark.shield.fill")
            ),
        ]
    }

    var hashRoute: String {
        switch self {
        case .design:
            return "#/tool/design"
        case .card:
            return "#/tool/card"
        case .qrCode:
            return "#/tool/qr-code"
        case .chart:
            return "#/tool/chart"
        case .batch:
            return "#/batch"
        case .darkroom:
            return "#/tool/darkroom"
        case .verify:
            return "#/valid"
        }
    }

    var deepLink: String {
        switch self {
        case .design:
            return "lolly://design"
        case .card:
            return "lolly://tool/card"
        case .qrCode:
            return "lolly://tool/qr-code"
        case .chart:
            return "lolly://tool/chart"
        case .batch:
            return "lolly://batch"
        case .darkroom:
            return "lolly://tool/darkroom"
        case .verify:
            return "lolly://verify"
        }
    }
}

@MainActor
private func dispatchLollyShortcut(hash: String, deepLink: String) {
    NotificationCenter.default.post(
        name: .lollyOpenShortcutRoute,
        object: nil,
        userInfo: [
            "hash": hash,
            "url": deepLink,
        ]
    )
    LollyOsAiBridge.shared.navigateToHashRoute(hash)
}

struct OpenLollyToolIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Tool in Lolly"
    static let description = IntentDescription("Open a chosen creative tool or utility in Lolly.")
    static let openAppWhenRun: Bool = true

    @Parameter(title: "Tool", default: .design)
    var tool: LollyShortcutTool

    @MainActor
    func perform() async throws -> some IntentResult {
        dispatchLollyShortcut(hash: tool.hashRoute, deepLink: tool.deepLink)
        return .result()
    }
}

struct CreateWithLollyIntent: AppIntent {
    static let title: LocalizedStringResource = "Create with Lolly"
    static let description = IntentDescription("Start a new asset in Lolly using Design, Card, QR Code, Chart, Batch, Darkroom, or Verify.")
    static let openAppWhenRun: Bool = true

    @Parameter(title: "Tool", default: .design)
    var tool: LollyShortcutTool

    @MainActor
    func perform() async throws -> some IntentResult {
        dispatchLollyShortcut(hash: tool.hashRoute, deepLink: tool.deepLink)
        return .result()
    }
}

struct OpenLollyBatchIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Content Matrix in Lolly"
    static let description = IntentDescription("Open the Batch Content Matrix in Lolly for multi-channel campaign variants.")
    static let openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        dispatchLollyShortcut(hash: "#/batch", deepLink: "lolly://batch")
        return .result()
    }
}

struct OpenLollyBrandIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Design System in Lolly"
    static let description = IntentDescription("Open Design System Setup in Lolly to inspect or edit brand tokens, palettes, and typography.")
    static let openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        dispatchLollyShortcut(hash: "#/start", deepLink: "lolly://start")
        return .result()
    }
}

struct VerifyWithLollyIntent: AppIntent {
    static let title: LocalizedStringResource = "Verify Content Credentials in Lolly"
    static let description = IntentDescription("Open Lolly Verify to inspect C2PA Content Credentials and asset provenance on your device.")
    static let openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        dispatchLollyShortcut(hash: "#/valid", deepLink: "lolly://verify")
        return .result()
    }
}

struct LollyAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: CreateWithLollyIntent(),
            phrases: [
                "Create with \(.applicationName)",
                "Start a new \(\.$tool) in \(.applicationName)",
                "Create a \(\.$tool) in \(.applicationName)",
            ],
            shortTitle: "Create with Lolly",
            systemImageName: "paintbrush.pointed.fill"
        )
        AppShortcut(
            intent: OpenLollyToolIntent(),
            phrases: [
                "Open \(\.$tool) in \(.applicationName)",
                "Launch \(\.$tool) with \(.applicationName)",
            ],
            shortTitle: "Open Lolly Tool",
            systemImageName: "sparkles"
        )
        AppShortcut(
            intent: OpenLollyBatchIntent(),
            phrases: [
                "Open Content Matrix in \(.applicationName)",
                "Open Batch in \(.applicationName)",
            ],
            shortTitle: "Content Matrix",
            systemImageName: "square.grid.3x3.fill"
        )
        AppShortcut(
            intent: OpenLollyBrandIntent(),
            phrases: [
                "Open Design System in \(.applicationName)",
                "Edit Brand in \(.applicationName)",
            ],
            shortTitle: "Design System",
            systemImageName: "swatchpalette.fill"
        )
        AppShortcut(
            intent: VerifyWithLollyIntent(),
            phrases: [
                "Verify Content Credentials in \(.applicationName)",
                "Verify Provenance in \(.applicationName)",
            ],
            shortTitle: "Verify Credentials",
            systemImageName: "checkmark.shield.fill"
        )
    }
}
