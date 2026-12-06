// SPDX-License-Identifier: MPL-2.0
import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// MARK: - Shared Timeline Snapshot

struct SurfacesEntry: TimelineEntry {
    let date: Date
    let state: SurfacesStateV1
    let pinnedImage: UIImage?
}

struct SurfacesTimelineProvider: TimelineProvider {
    func placeholder(in context: Context) -> SurfacesEntry {
        SurfacesEntry(date: Date(), state: .empty, pinnedImage: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (SurfacesEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SurfacesEntry>) -> Void) {
        let entry = loadEntry()
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: entry.date)
            ?? entry.date.addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
    }

    private func loadEntry() -> SurfacesEntry {
        let state = SurfacesStore.loadState()
        let image = state.pinnedCard.flatMap { card in
            SurfacesStore.loadDownsampledImage(
                named: card.imageFile,
                maxBytes: LollySurfacesLimits.maxPinnedCardBytes,
                maxPixelSize: 640
            )
        }
        return SurfacesEntry(date: Date(), state: state, pinnedImage: image)
    }
}

// MARK: - 1. Pinned Card & QR Widget

struct PinnedCardWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SurfacesEntry

    private var destinationURL: URL {
        SurfacesStore.safeDeepLinkURL(entry.state.pinnedCard?.deepLink)
            ?? URL(string: "lolly://design")!
    }

    var body: some View {
        Group {
            if let card = entry.state.pinnedCard {
                switch family {
                case .accessoryRectangular:
                    HStack(spacing: 8) {
                        Image(systemName: "qrcode.viewfinder")
                            .font(.title3)
                            .widgetAccentable()
                        VStack(alignment: .leading, spacing: 2) {
                            Text(card.title)
                                .font(.headline)
                                .lineLimit(1)
                            if let subtitle = card.subtitle, !subtitle.isEmpty {
                                Text(subtitle)
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                            }
                        }
                        Spacer(minLength: 0)
                    }
                case .systemMedium:
                    HStack(spacing: 12) {
                        cardThumbnail(size: 108)
                        VStack(alignment: .leading, spacing: 4) {
                            Label("Pinned in Lolly", systemImage: "pin.fill")
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(.secondary)
                            Text(card.title)
                                .font(.headline)
                                .lineLimit(2)
                            if let subtitle = card.subtitle, !subtitle.isEmpty {
                                Text(subtitle)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                            }
                            Spacer(minLength: 0)
                        }
                        Spacer(minLength: 0)
                    }
                default:
                    VStack(alignment: .leading, spacing: 6) {
                        if let uiImage = entry.pinnedImage {
                            Image(uiImage: uiImage)
                                .resizable()
                                .scaledToFit()
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                        } else {
                            Spacer()
                            Image(systemName: "qrcode")
                                .font(.largeTitle)
                            Spacer()
                        }
                        Text(card.title)
                            .font(.caption.weight(.semibold))
                            .lineLimit(1)
                    }
                }
            } else {
                emptyView
            }
        }
        .widgetURL(destinationURL)
        .containerBackground(.fill.tertiary, for: .widget)
    }

    @ViewBuilder
    private func cardThumbnail(size: CGFloat) -> some View {
        if let uiImage = entry.pinnedImage {
            Image(uiImage: uiImage)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        } else {
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(.quaternary)
                .frame(width: size, height: size)
                .overlay {
                    Image(systemName: "qrcode")
                        .font(.title)
                        .foregroundStyle(.secondary)
                }
        }
    }

    @ViewBuilder
    private var emptyView: some View {
        switch family {
        case .accessoryRectangular:
            HStack(spacing: 8) {
                Image(systemName: "pin")
                VStack(alignment: .leading, spacing: 2) {
                    Text("No pinned card")
                        .font(.headline)
                    Text("Pin a pass or QR in Lolly")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        default:
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: "pin.circle.fill")
                    .font(.title2)
                    .foregroundStyle(.tint)
                Text("Pin a Card or QR")
                    .font(.subheadline.weight(.semibold))
                Text("Export any tool or open an asset in Lolly to pin here.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(3)
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct PinnedCardWidget: Widget {
    let kind = "tools.lolly.mobile.widget.pinned-card"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SurfacesTimelineProvider()) { entry in
            PinnedCardWidgetView(entry: entry)
        }
        .configurationDisplayName("Pinned Card & QR")
        .description("Keep your event badge, QR code or reference card ready on your Home or Lock Screen.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}

// MARK: - 2. Quick Create & Favourites Widget

struct QuickCreateWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SurfacesEntry

    private var tiles: [QuickCreateItemV1] {
        let all = SurfacesStore.effectiveQuickCreate(from: entry.state)
        let limit = family == .systemSmall ? 4 : 6
        return Array(all.prefix(limit))
    }

    private func symbolName(for item: QuickCreateItemV1) -> String {
        switch item.icon {
        case "design": return "paintbrush.pointed.fill"
        case "qr-code": return "qrcode"
        case "verify": return "checkmark.shield.fill"
        case "batch": return "square.grid.3x3.fill"
        default: return item.favourite ? "star.fill" : "sparkles"
        }
    }

    var body: some View {
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: 8),
            count: family == .systemSmall ? 2 : 3
        )
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(tiles) { tile in
                if let url = SurfacesStore.safeDeepLinkURL(tile.deepLink) {
                    Link(destination: url) {
                        VStack(alignment: .leading, spacing: 4) {
                            Image(systemName: symbolName(for: tile))
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(.tint)
                            Text(tile.label)
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(.primary)
                                .lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, minHeight: 46, alignment: .leading)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 6)
                        .background(.quaternary.opacity(0.6), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                }
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

struct QuickCreateWidget: Widget {
    let kind = "tools.lolly.mobile.widget.quick-create"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SurfacesTimelineProvider()) { entry in
            QuickCreateWidgetView(entry: entry)
        }
        .configurationDisplayName("Quick Create")
        .description("One-tap launchers for New Design, QR Code, Verify and your starred tools.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - 3. Schedule Up Next Widget

struct ScheduleUpNextWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SurfacesEntry

    private var visibleItems: [ScheduleItemV1] {
        let count: Int
        switch family {
        case .accessoryRectangular: count = 1
        case .systemLarge: count = 5
        default: count = 3
        }
        return Array(entry.state.schedule.prefix(count))
    }

    var body: some View {
        Group {
            if visibleItems.isEmpty {
                emptySchedule
            } else if family == .accessoryRectangular, let first = visibleItems.first {
                HStack(spacing: 6) {
                    Image(systemName: first.hasWarning ? "exclamationmark.triangle.fill" : "calendar")
                        .widgetAccentable()
                    VStack(alignment: .leading, spacing: 2) {
                        Text(first.title)
                            .font(.headline)
                            .lineLimit(1)
                        Text("\(first.channel.uppercased()) · \(shortDate(first.publishAt))")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Label("Up Next", systemImage: "calendar.badge.clock")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                        Spacer()
                        Text("\(entry.state.schedule.count) scheduled")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                    ForEach(visibleItems) { item in
                        Link(destination: SurfacesStore.safeDeepLinkURL(item.deepLink) ?? URL(string: "lolly://batch")!) {
                            HStack(spacing: 8) {
                                if item.hasWarning {
                                    Image(systemName: "exclamationmark.triangle.fill")
                                        .font(.caption)
                                        .foregroundStyle(.orange)
                                }
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(item.title)
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(.primary)
                                        .lineLimit(1)
                                    Text(shortDate(item.publishAt))
                                        .font(.caption2)
                                        .foregroundStyle(.secondary)
                                        .lineLimit(1)
                                }
                                Spacer(minLength: 4)
                                Text(item.channel.uppercased())
                                    .font(.system(size: 10, weight: .semibold))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(.quaternary, in: Capsule())
                            }
                        }
                    }
                    Spacer(minLength: 0)
                }
            }
        }
        .widgetURL(URL(string: "lolly://batch"))
        .containerBackground(.fill.tertiary, for: .widget)
    }

    private func shortDate(_ iso: String) -> String {
        if iso.count >= 16 {
            let day = iso.prefix(10)
            let hmStart = iso.index(iso.startIndex, offsetBy: 11)
            let hmEnd = iso.index(iso.startIndex, offsetBy: 16)
            return "\(day) \(iso[hmStart..<hmEnd])"
        }
        return String(iso.prefix(10))
    }

    @ViewBuilder
    private var emptySchedule: some View {
        switch family {
        case .accessoryRectangular:
            HStack(spacing: 6) {
                Image(systemName: "calendar")
                VStack(alignment: .leading, spacing: 2) {
                    Text("No scheduled drops")
                        .font(.headline)
                    Text("Sync from Batch Calendar")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        default:
            VStack(alignment: .leading, spacing: 6) {
                Label("Campaign Schedule", systemImage: "calendar")
                    .font(.subheadline.weight(.semibold))
                Text("Open Batch Content Calendar in Lolly to sync upcoming deliverables and embargo windows.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(3)
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct ScheduleUpNextWidget: Widget {
    let kind = "tools.lolly.mobile.widget.schedule"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SurfacesTimelineProvider()) { entry in
            ScheduleUpNextWidgetView(entry: entry)
        }
        .configurationDisplayName("Schedule Up Next")
        .description("Upcoming scheduled campaign deliverables with channel badges and embargo alerts.")
        .supportedFamilies([.systemMedium, .systemLarge, .accessoryRectangular])
    }
}

// MARK: - 4. Control Center Controls (iOS 18+)

struct OpenLollyDesignIntent: AppIntent {
    static let title: LocalizedStringResource = "New Design in Lolly"
    static let description = IntentDescription("Open Lolly directly on the Design canvas.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult & OpensIntent {
        .result(opensIntent: OpenURLIntent(URL(string: "lolly://design")!))
    }
}

struct OpenLollyQrIntent: AppIntent {
    static let title: LocalizedStringResource = "Create QR Code in Lolly"
    static let description = IntentDescription("Open Lolly on the QR Code generator.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult & OpensIntent {
        .result(opensIntent: OpenURLIntent(URL(string: "lolly://tool/qr-code")!))
    }
}

struct OpenLollyVerifyIntent: AppIntent {
    static let title: LocalizedStringResource = "Verify File in Lolly"
    static let description = IntentDescription("Open Lolly Content Credentials and provenance verifier.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult & OpensIntent {
        .result(opensIntent: OpenURLIntent(URL(string: "lolly://verify")!))
    }
}

struct QuickDesignControl: ControlWidget {
    static let kind = "tools.lolly.mobile.control.design"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind) {
            ControlWidgetButton(action: OpenLollyDesignIntent()) {
                Label("New Design", systemImage: "paintbrush.pointed.fill")
            }
        }
        .displayName("New Design")
        .description("Start a new Lolly design in one tap.")
    }
}

struct QuickQrControl: ControlWidget {
    static let kind = "tools.lolly.mobile.control.qr"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind) {
            ControlWidgetButton(action: OpenLollyQrIntent()) {
                Label("QR Code", systemImage: "qrcode")
            }
        }
        .displayName("New QR Code")
        .description("Open Lolly QR Code tool in one tap.")
    }
}

struct QuickVerifyControl: ControlWidget {
    static let kind = "tools.lolly.mobile.control.verify"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind) {
            ControlWidgetButton(action: OpenLollyVerifyIntent()) {
                Label("Verify", systemImage: "checkmark.shield.fill")
            }
        }
        .displayName("Verify Provenance")
        .description("Check Content Credentials in Lolly.")
    }
}

// MARK: - Bundle Entry Point

@main
struct LollyWidgetsBundle: WidgetBundle {
    var body: some Widget {
        PinnedCardWidget()
        QuickCreateWidget()
        ScheduleUpNextWidget()
        QuickDesignControl()
        QuickQrControl()
        QuickVerifyControl()
    }
}
