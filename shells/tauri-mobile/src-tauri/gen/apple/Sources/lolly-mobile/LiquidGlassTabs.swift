// SPDX-License-Identifier: MPL-2.0
//
// Native Apple Liquid Glass main view tabs + integrated Search for iOS and iPadOS 26+.
//
// Driven from `shells/tauri-mobile/src-tauri/src/native_view_tabs.rs` via
// `lolly_ios_sync_view_tabs`. Embeds Apple's official `UITabBarController`
// configured with four `UITab`s (`Tools`, `Utilities`, `Assets`, `Projects`)
// and an integrated `UISearchTab` inside a pass-through overlay above
// `WKWebView`:
//   - iPhone / compact width: renders Apple's official floating Liquid Glass
//     bottom tab capsule with the genuine system Liquid Glass active-tab lens
//     alongside the detached Liquid Glass `UISearchTab` button, morphing natively
//     into the bottom Liquid Glass search bar when tapped.
//   - iPad / regular width: renders Apple's official floating top Liquid Glass
//     tab pill (`Tools | Utilities | Assets | Projects | Search`), delegating
//     the Search tab tap to Lolly's centered Spotlight modal palette.
//   - Live design-system colours (`--primary-text` and `--muted-foreground`)
//     tint the active and inactive tab items across Light, Dark, and Brand
//     palettes without replacing Apple's native Liquid Glass indicator material.

import Foundation
import GameController
import UIKit
import WebKit

private enum LollyTabKey: String, Decodable {
    case tools
    case utilities
    case catalog
    case projects
    case designCanvas = "design_canvas"
    case designAdd = "design_add"
    case designLayers = "design_layers"
    case designInspect = "design_inspect"
    case designMore = "design_more"

    var isTransientDesignAction: Bool {
        false
    }

    var isToggleableDesignSheet: Bool {
        self == .designAdd || self == .designLayers || self == .designInspect || self == .designMore
    }
}

private enum LollyTabPlacement: String, Decodable {
    case top
    case bottom
}

private struct LollyTabItem: Decodable, Equatable {
    let key: LollyTabKey
    let label: String
}

private struct LollyTabSlot: Decodable, Equatable {
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
    let height: CGFloat
}

private struct LollyTabColors: Decodable, Equatable {
    let accent: [CGFloat]
    let fill: [CGFloat]
    let inactive: [CGFloat]
    let surface: [CGFloat]
}

private enum LollyTopActionKey: String, Decodable, Equatable {
    case search
    case sort
    case history
    case workspace
    case threads
    case profile
}

private struct LollyTopActionItem: Decodable, Equatable {
    let key: LollyTopActionKey
    let label: String
    let title: String?
    let badge: String?
    let dot: Bool?
    let expanded: Bool?
    /// An open web menu covers this button: keep its place in the layout, draw nothing.
    let hidden: Bool?
    let slot: LollyTabSlot
}

private struct LollyNativeViewTabsState: Decodable, Equatable {
    let visible: Bool
    let placement: LollyTabPlacement
    let active: LollyTabKey?
    let compactIconsOnly: Bool
    let rtl: Bool
    let dark: Bool
    let reducedTransparency: Bool
    let tabs: [LollyTabItem]
    let slot: LollyTabSlot?
    let colors: LollyTabColors?
    let searchVisible: Bool?
    let searchPlaceholder: String?
    let searchQuery: String?
    let actions: [LollyTopActionItem]?
    let liquidGlassEnabled: Bool?
}

private let kLiquidGlassOffDefaultsKey = "LollyLiquidGlassOff"

private func uiColor(from rgb: [CGFloat]?, fallback: UIColor, alpha: CGFloat = 1.0) -> UIColor {
    guard let rgb = rgb, rgb.count >= 3 else { return fallback.withAlphaComponent(alpha) }
    let r = min(max(rgb[0], 0), 1)
    let g = min(max(rgb[1], 0), 1)
    let b = min(max(rgb[2], 0), 1)
    return UIColor(red: r, green: g, blue: b, alpha: alpha)
}

/// Ensure unselected tab glyphs and labels have high contrast over translucent
/// Liquid Glass: lift luminance lighter in dark/brand themes and deeper in light
/// themes while keeping the active design system's subtle hue.
private func highContrastInactiveColor(from rgb: [CGFloat]?, dark: Bool) -> UIColor {
    let fallback = dark
        ? UIColor(red: 0.92, green: 0.96, blue: 0.94, alpha: 0.95)
        : UIColor(red: 0.09, green: 0.14, blue: 0.13, alpha: 0.92)
    guard let rgb = rgb, rgb.count >= 3 else { return fallback }
    var r = min(max(rgb[0], 0), 1)
    var g = min(max(rgb[1], 0), 1)
    var b = min(max(rgb[2], 0), 1)
    let lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if dark {
        let targetLum: CGFloat = 0.90
        if lum < targetLum {
            let t = min(max((targetLum - lum) / max(1.0 - lum, 0.001), 0), 1)
            r += (1.0 - r) * t
            g += (1.0 - g) * t
            b += (1.0 - b) * t
        }
        return UIColor(red: r, green: g, blue: b, alpha: 0.95)
    } else {
        let targetLum: CGFloat = 0.14
        if lum > targetLum {
            let scale = targetLum / max(lum, 0.001)
            r = min(max(r * scale, 0), 1)
            g = min(max(g * scale, 0), 1)
            b = min(max(b * scale, 0), 1)
        }
        return UIColor(red: r, green: g, blue: b, alpha: 0.92)
    }
}

/// Crisp vector template icons matching Lolly's four main view glyphs.
private enum LollyTabIcons {
    private static var cache: [String: UIImage] = [:]

    @MainActor
    static func image(for key: LollyTabKey, pointSize: CGFloat = 22.0, strokeWeight: CGFloat = 1.9) -> UIImage {
        let cacheKey = "\(key.rawValue)-\(Int(pointSize * 10))-\(Int(strokeWeight * 100))"
        if let existing = cache[cacheKey] {
            return existing
        }
        let size = CGSize(width: pointSize, height: pointSize)
        let format = UIGraphicsImageRendererFormat.default()
        format.opaque = false
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        let rendered = renderer.image { ctx in
            let cg = ctx.cgContext
            let scale = pointSize / 24.0
            let lineW = strokeWeight * scale
            cg.setStrokeColor(UIColor.black.cgColor)
            cg.setLineWidth(lineW)
            cg.setLineCap(.round)
            cg.setLineJoin(.round)

            func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                CGPoint(x: x * scale, y: y * scale)
            }

            switch key {
            case .tools:
                let headRect = CGRect(
                    x: (15.0 - 7.0) * scale,
                    y: (9.0 - 7.0) * scale,
                    width: 14.0 * scale,
                    height: 14.0 * scale
                )
                cg.strokeEllipse(in: headRect)

                let swirl = UIBezierPath()
                swirl.addArc(
                    withCenter: p(15.0, 9.0),
                    radius: 3.6 * scale,
                    startAngle: -.pi * 0.5,
                    endAngle: .pi * 0.5,
                    clockwise: true
                )
                swirl.addArc(
                    withCenter: p(15.0, 10.8),
                    radius: 1.8 * scale,
                    startAngle: .pi * 0.5,
                    endAngle: -.pi * 0.5,
                    clockwise: true
                )
                swirl.lineWidth = lineW
                swirl.lineCapStyle = .round
                swirl.stroke()

                cg.move(to: p(10.0, 14.0))
                cg.addLine(to: p(3.0, 21.0))
                cg.strokePath()

            case .utilities:
                let pts: [(CGFloat, CGFloat)] = [
                    (13.2, 2.5),
                    (4.0, 13.5),
                    (11.2, 13.5),
                    (10.2, 21.5),
                    (20.0, 10.5),
                    (12.8, 10.5),
                ]
                cg.move(to: p(pts[0].0, pts[0].1))
                for pt in pts.dropFirst() {
                    cg.addLine(to: p(pt.0, pt.1))
                }
                cg.closePath()
                cg.strokePath()

            case .catalog:
                for (gx, gy) in [(3.0, 3.0), (14.0, 3.0), (14.0, 14.0), (3.0, 14.0)] as [(CGFloat, CGFloat)] {
                    let rect = CGRect(x: gx * scale, y: gy * scale, width: 7.0 * scale, height: 7.0 * scale)
                    let path = UIBezierPath(roundedRect: rect, cornerRadius: 1.3 * scale)
                    path.lineWidth = lineW
                    path.stroke()
                }

            case .projects:
                let pts: [(CGFloat, CGFloat)] = [
                    (2.5, 6.0),
                    (2.5, 19.0),
                    (21.5, 19.0),
                    (21.5, 7.5),
                    (11.8, 7.5),
                    (9.5, 4.5),
                    (2.5, 4.5),
                ]
                cg.move(to: p(pts[0].0, pts[0].1))
                for pt in pts.dropFirst() {
                    cg.addLine(to: p(pt.0, pt.1))
                }
                cg.closePath()
                cg.strokePath()

            case .designCanvas:
                let frameRect = CGRect(x: 5.0 * scale, y: 5.0 * scale, width: 14.0 * scale, height: 14.0 * scale)
                let framePath = UIBezierPath(roundedRect: frameRect, cornerRadius: 2.0 * scale)
                framePath.lineWidth = lineW
                framePath.stroke()
                for ((x1, y1), (x2, y2)) in [
                    ((2.5, 5.0), (5.0, 5.0)),
                    ((5.0, 2.5), (5.0, 5.0)),
                    ((19.0, 19.0), (21.5, 19.0)),
                    ((19.0, 19.0), (19.0, 21.5)),
                ] as [((CGFloat, CGFloat), (CGFloat, CGFloat))] {
                    cg.move(to: p(x1, y1))
                    cg.addLine(to: p(x2, y2))
                }
                cg.strokePath()

            case .designAdd:
                cg.move(to: p(5.0, 12.0))
                cg.addLine(to: p(19.0, 12.0))
                cg.move(to: p(12.0, 5.0))
                cg.addLine(to: p(12.0, 19.0))
                cg.strokePath()

            case .designLayers:
                let topDiamond: [(CGFloat, CGFloat)] = [
                    (12.0, 2.8),
                    (21.2, 7.2),
                    (12.0, 11.6),
                    (2.8, 7.2),
                ]
                cg.move(to: p(topDiamond[0].0, topDiamond[0].1))
                for pt in topDiamond.dropFirst() {
                    cg.addLine(to: p(pt.0, pt.1))
                }
                cg.closePath()
                cg.strokePath()

                for yOff in [12.6, 17.2] as [CGFloat] {
                    cg.move(to: p(2.8, yOff))
                    cg.addLine(to: p(12.0, yOff + 4.2))
                    cg.addLine(to: p(21.2, yOff))
                    cg.strokePath()
                }

            case .designInspect:
                // Three vertical faders with horizontal caps (matching icons.ts `sliders`)
                let faders: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
                    (4.0, 10.0, 14.0, 14.0),
                    (12.0, 8.0, 12.0, 8.0),
                    (20.0, 12.0, 16.0, 16.0),
                ]
                for (fx, topBreak, botBreak, capY) in faders {
                    cg.move(to: p(fx, 3.0))
                    cg.addLine(to: p(fx, topBreak))
                    cg.move(to: p(fx, botBreak))
                    cg.addLine(to: p(fx, 21.0))
                    cg.move(to: p(fx - 2.4, capY))
                    cg.addLine(to: p(fx + 2.4, capY))
                }
                cg.strokePath()

            case .designMore:
                cg.setFillColor(UIColor.black.cgColor)
                let r = 1.65 * scale
                for cx in [5.5, 12.0, 18.5] as [CGFloat] {
                    cg.fillEllipse(in: CGRect(x: cx * scale - r, y: 12.0 * scale - r, width: r * 2.0, height: r * 2.0))
                }
            }
        }.withRenderingMode(.alwaysTemplate)

        cache[cacheKey] = rendered
        return rendered
    }
}

/// Crisp vector template icons for Lolly's top-right Liquid Glass action cluster.
private enum LollyActionIcons {
    private static var cache: [String: UIImage] = [:]

    @MainActor
    static func image(for key: LollyTopActionKey, pointSize: CGFloat = 18.0, strokeWeight: CGFloat = 1.9) -> UIImage {
        let cacheKey = "act-\(key.rawValue)-\(Int(pointSize * 10))-\(Int(strokeWeight * 100))"
        if let existing = cache[cacheKey] {
            return existing
        }
        let size = CGSize(width: pointSize, height: pointSize)
        let format = UIGraphicsImageRendererFormat.default()
        format.opaque = false
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        let rendered = renderer.image { ctx in
            let cg = ctx.cgContext
            let scale = pointSize / 24.0
            let lineW = strokeWeight * scale
            cg.setStrokeColor(UIColor.black.cgColor)
            cg.setLineWidth(lineW)
            cg.setLineCap(.round)
            cg.setLineJoin(.round)

            func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                CGPoint(x: x * scale, y: y * scale)
            }

            switch key {
            case .search:
                let lens = CGRect(x: 4.0 * scale, y: 4.0 * scale, width: 14.0 * scale, height: 14.0 * scale)
                cg.strokeEllipse(in: lens)
                cg.move(to: p(16.2, 16.2))
                cg.addLine(to: p(21.0, 21.0))
                cg.strokePath()

            case .sort:
                for (x1, x2, y) in [(3.0, 21.0, 6.0), (7.0, 17.0, 12.0), (10.0, 14.0, 18.0)] as [(CGFloat, CGFloat, CGFloat)] {
                    cg.move(to: p(x1, y))
                    cg.addLine(to: p(x2, y))
                }
                cg.strokePath()

            case .history:
                let arc = UIBezierPath(
                    arcCenter: p(12.0, 12.0),
                    radius: 8.5 * scale,
                    startAngle: -.pi * 0.78,
                    endAngle: .pi * 1.08,
                    clockwise: true
                )
                arc.lineWidth = lineW
                arc.lineCapStyle = .round
                arc.stroke()
                cg.move(to: p(3.5, 4.5))
                cg.addLine(to: p(3.5, 9.0))
                cg.addLine(to: p(8.0, 9.0))
                cg.move(to: p(12.0, 7.5))
                cg.addLine(to: p(12.0, 12.0))
                cg.addLine(to: p(15.5, 14.2))
                cg.strokePath()

            case .workspace:
                cg.strokeEllipse(in: CGRect(x: 5.5 * scale, y: 4.0 * scale, width: 7.0 * scale, height: 7.0 * scale))
                let shoulders = UIBezierPath(
                    arcCenter: p(9.0, 20.0),
                    radius: 6.2 * scale,
                    startAngle: .pi,
                    endAngle: 0,
                    clockwise: true
                )
                shoulders.lineWidth = lineW
                shoulders.lineCapStyle = .round
                shoulders.stroke()
                let peerHead = UIBezierPath(
                    arcCenter: p(16.5, 7.8),
                    radius: 3.0 * scale,
                    startAngle: -.pi * 0.45,
                    endAngle: .pi * 0.45,
                    clockwise: true
                )
                peerHead.lineWidth = lineW
                peerHead.lineCapStyle = .round
                peerHead.stroke()
                let peerShoulder = UIBezierPath(
                    arcCenter: p(17.2, 20.0),
                    radius: 4.3 * scale,
                    startAngle: -.pi * 0.42,
                    endAngle: 0,
                    clockwise: true
                )
                peerShoulder.lineWidth = lineW
                peerShoulder.lineCapStyle = .round
                peerShoulder.stroke()

            case .threads:
                let bubble = UIBezierPath(
                    arcCenter: p(12.0, 11.5),
                    radius: 8.2 * scale,
                    startAngle: .pi * 0.78,
                    endAngle: .pi * 0.58,
                    clockwise: true
                )
                bubble.addLine(to: p(4.0, 20.2))
                bubble.close()
                bubble.lineWidth = lineW
                bubble.lineJoinStyle = .round
                bubble.stroke()

            case .profile:
                cg.strokeEllipse(in: CGRect(x: 3.5 * scale, y: 3.5 * scale, width: 17.0 * scale, height: 17.0 * scale))
                let swirl = UIBezierPath()
                swirl.addArc(
                    withCenter: p(12.0, 12.0),
                    radius: 4.4 * scale,
                    startAngle: -.pi * 0.5,
                    endAngle: .pi * 0.5,
                    clockwise: true
                )
                swirl.addArc(
                    withCenter: p(12.0, 14.2),
                    radius: 2.2 * scale,
                    startAngle: .pi * 0.5,
                    endAngle: -.pi * 0.5,
                    clockwise: true
                )
                swirl.lineWidth = lineW
                swirl.lineCapStyle = .round
                swirl.stroke()
            }
        }.withRenderingMode(.alwaysTemplate)

        cache[cacheKey] = rendered
        return rendered
    }
}

/// Interactive native Liquid Glass capsule/circle control for one top-right action button.
@MainActor
private final class LollyTopActionControl: UIView {
    var actionKey: LollyTopActionKey
    var onTap: ((LollyTopActionKey) -> Void)?

    private let effectView: UIVisualEffectView
    private let button: UIButton
    private let badgeLabel: UILabel
    private let dotView: UIView

    init(key: LollyTopActionKey) {
        self.actionKey = key
        self.effectView = UIVisualEffectView(effect: nil)
        self.button = UIButton(type: .system)
        self.badgeLabel = UILabel()
        self.dotView = UIView()
        super.init(frame: .zero)

        backgroundColor = .clear
        isOpaque = false

        effectView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        effectView.layer.cornerCurve = .continuous
        effectView.clipsToBounds = true
        addSubview(effectView)

        button.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        button.titleLabel?.font = UIFont.systemFont(ofSize: 13.0, weight: .semibold)
        button.titleLabel?.lineBreakMode = .byTruncatingTail
        button.addTarget(self, action: #selector(handleTap), for: .touchUpInside)
        effectView.contentView.addSubview(button)

        badgeLabel.font = UIFont.systemFont(ofSize: 10.0, weight: .bold)
        badgeLabel.textAlignment = .center
        badgeLabel.textColor = .white
        badgeLabel.layer.cornerCurve = .continuous
        badgeLabel.clipsToBounds = true
        badgeLabel.isHidden = true
        badgeLabel.isUserInteractionEnabled = false
        addSubview(badgeLabel)

        dotView.layer.cornerRadius = 4.0
        dotView.clipsToBounds = true
        dotView.isHidden = true
        dotView.isUserInteractionEnabled = false
        addSubview(dotView)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    @objc private func handleTap() {
        onTap?(actionKey)
    }

    func configure(
        item: LollyTopActionItem,
        dark: Bool,
        reducedTransparency: Bool,
        accentColor: UIColor,
        fillColor: UIColor,
        foregroundColor: UIColor
    ) {
        self.actionKey = item.key
        let rect = CGRect(
            x: item.slot.x,
            y: item.slot.y,
            width: item.slot.width,
            height: item.slot.height
        )
        if self.frame != rect {
            self.frame = rect
        }
        effectView.frame = bounds
        button.frame = effectView.contentView.bounds
        effectView.layer.cornerRadius = bounds.height * 0.5

        if reducedTransparency {
            effectView.effect = UIBlurEffect(style: dark ? .systemMaterialDark : .systemMaterialLight)
        } else if #available(iOS 26.0, *) {
            let glass = UIGlassEffect(style: .regular)
            glass.isInteractive = true
            if item.expanded == true {
                glass.tintColor = accentColor.withAlphaComponent(dark ? 0.24 : 0.16)
            }
            effectView.effect = glass
        } else {
            effectView.effect = UIBlurEffect(style: .systemUltraThinMaterial)
        }

        let icon = LollyActionIcons.image(for: item.key, pointSize: 18.0, strokeWeight: item.expanded == true ? 2.15 : 1.9)
        let tint = (item.expanded == true) ? accentColor : foregroundColor
        var config = UIButton.Configuration.plain()
        config.image = icon
        config.baseForegroundColor = tint
        let cleanTitle = (item.title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanTitle.isEmpty && bounds.width > bounds.height + 12.0 {
            var attrTitle = AttributedString(cleanTitle)
            attrTitle.font = UIFont.systemFont(ofSize: 13.0, weight: .semibold)
            attrTitle.foregroundColor = tint
            config.attributedTitle = attrTitle
            config.imagePadding = 6.0
            config.titleLineBreakMode = .byTruncatingTail
            config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 10, bottom: 0, trailing: 10)
        } else {
            config.title = nil
            config.imagePadding = 0
            config.contentInsets = .zero
        }
        button.configuration = config
        button.tintColor = tint
        button.accessibilityLabel = item.label

        let cleanBadge = (item.badge ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanBadge.isEmpty {
            badgeLabel.text = cleanBadge
            badgeLabel.backgroundColor = fillColor
            let textW = ceil((cleanBadge as NSString).size(withAttributes: [.font: badgeLabel.font as Any]).width)
            let badgeH: CGFloat = 16.0
            let badgeW = max(badgeH, textW + 8.0)
            badgeLabel.frame = CGRect(x: bounds.width - badgeW + 3.0, y: -3.0, width: badgeW, height: badgeH)
            badgeLabel.layer.cornerRadius = badgeH * 0.5
            badgeLabel.isHidden = false
            dotView.isHidden = true
        } else if item.dot == true {
            dotView.backgroundColor = fillColor
            dotView.frame = CGRect(x: bounds.width - 7.0, y: -1.0, width: 8.0, height: 8.0)
            dotView.isHidden = false
            badgeLabel.isHidden = true
        } else {
            badgeLabel.isHidden = true
            dotView.isHidden = true
        }
    }
}

/// Native Apple Liquid Glass top tab bar + trailing Search capsule for iPad / regular width.
/// Renders both template icons and labels (compacting cleanly to icons when space is tight)
/// tinted with the active design system's palette, since UIKit's floating top UITabBar omits
/// tab images and ignores per-bar tintColor.
@MainActor
private final class LollyTopTabBarView: UIView {
    var onSelectTab: ((LollyTabKey) -> Void)?
    var onOpenSearch: (() -> Void)?

    private let pillEffectView: UIVisualEffectView
    private let indicatorView: UIView
    private var tabButtons: [UIButton] = []
    private var tabKeys: [LollyTabKey] = []
    func projectsFrame(in webView: WKWebView) -> CGRect {
        guard !isHidden, let index = tabKeys.firstIndex(of: .projects), tabButtons.indices.contains(index) else { return .zero }
        let button = tabButtons[index]
        return button.convert(button.bounds, to: webView)
    }

    private let searchEffectView: UIVisualEffectView
    private let searchButton: UIButton
    private var lastActiveKey: LollyTabKey?
    private var lastTabCount: Int = 0
    private var lastCompactMode: Bool?

    override init(frame: CGRect) {
        self.pillEffectView = UIVisualEffectView(effect: nil)
        self.indicatorView = UIView()
        self.searchEffectView = UIVisualEffectView(effect: nil)
        self.searchButton = UIButton(type: .system)
        super.init(frame: frame)

        backgroundColor = .clear
        isOpaque = false

        pillEffectView.layer.cornerCurve = .continuous
        pillEffectView.clipsToBounds = true
        addSubview(pillEffectView)

        indicatorView.layer.cornerCurve = .continuous
        indicatorView.isUserInteractionEnabled = false
        indicatorView.isHidden = true
        pillEffectView.contentView.addSubview(indicatorView)

        searchEffectView.layer.cornerCurve = .continuous
        searchEffectView.clipsToBounds = true
        addSubview(searchEffectView)

        searchButton.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        searchButton.addTarget(self, action: #selector(handleSearchTap), for: .touchUpInside)
        searchEffectView.contentView.addSubview(searchButton)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    @objc private func handleTabTap(_ sender: UIButton) {
        let idx = sender.tag
        guard idx >= 0, idx < tabKeys.count else { return }
        onSelectTab?(tabKeys[idx])
    }

    @objc private func handleSearchTap() {
        onOpenSearch?()
    }

    private func applyGlassEffect(
        to effectView: UIVisualEffectView,
        dark: Bool,
        reducedTransparency: Bool,
        tint: UIColor?
    ) {
        if reducedTransparency {
            effectView.effect = UIBlurEffect(style: dark ? .systemMaterialDark : .systemMaterialLight)
        } else if #available(iOS 26.0, *) {
            let glass = UIGlassEffect(style: .regular)
            glass.isInteractive = true
            glass.tintColor = tint
            effectView.effect = glass
        } else {
            effectView.effect = UIBlurEffect(style: .systemUltraThinMaterial)
        }
    }

    func configure(
        items: [LollyTabItem],
        active: LollyTabKey?,
        slot: LollyTabSlot,
        hostBounds: CGRect,
        safeInsets: UIEdgeInsets,
        minTrailingActionX: CGFloat?,
        compactRequested: Bool,
        rtl: Bool,
        dark: Bool,
        reducedTransparency: Bool,
        accentColor: UIColor,
        fillColor: UIColor,
        inactiveColor: UIColor,
        showSearch: Bool,
        searchPlaceholder: String?,
        hasSearchQuery: Bool
    ) {
        let barHeight = min(max(slot.height, 40.0), 44.0)
        let minLeft = max(safeInsets.left + 12.0, min(slot.x, hostBounds.width * 0.5))
        let maxRightLimit = hostBounds.width - safeInsets.right - 12.0
        let maxRight = min(maxRightLimit, (minTrailingActionX ?? (maxRightLimit + 10.0)) - 10.0)
        let availableWidth = max(120.0, maxRight - minLeft)

        while tabButtons.count < items.count {
            let btn = UIButton(type: .system)
            btn.addTarget(self, action: #selector(handleTabTap(_:)), for: .touchUpInside)
            btn.layer.cornerCurve = .continuous
            pillEffectView.contentView.addSubview(btn)
            tabButtons.append(btn)
        }
        for (i, btn) in tabButtons.enumerated() {
            btn.isHidden = i >= items.count
        }
        tabKeys = items.map(\.key)

        let fontActive = UIFont.systemFont(ofSize: 13.5, weight: .semibold)
        let searchGap: CGFloat = showSearch ? 8.0 : 0.0
        let searchWidth: CGFloat = showSearch ? barHeight : 0.0
        let pillPadX: CGFloat = 4.0
        let pillPadY: CGFloat = 4.0
        let itemGap: CGFloat = 2.0

        var fullWidths: [CGFloat] = []
        for item in items {
            let textW = ceil((item.label as NSString).size(withAttributes: [.font: fontActive]).width)
            // 12pt leading + 17pt icon + 6pt spacing + textW + 13pt trailing
            fullWidths.append(max(64.0, 12.0 + 17.0 + 6.0 + textW + 13.0))
        }
        let fullPillWidth = pillPadX * 2.0
            + fullWidths.reduce(0, +)
            + CGFloat(max(0, items.count - 1)) * itemGap
        let fullTotalWidth = fullPillWidth + searchGap + searchWidth

        let useIconsOnly = compactRequested || fullTotalWidth > availableWidth
        let itemWidths: [CGFloat] = useIconsOnly
            ? Array(repeating: 42.0, count: items.count)
            : fullWidths
        let rawPillWidth = pillPadX * 2.0
            + itemWidths.reduce(0, +)
            + CGFloat(max(0, items.count - 1)) * itemGap
        let pillWidth = min(rawPillWidth, max(88.0, availableWidth - searchGap - searchWidth))
        let totalWidth = pillWidth + searchGap + searchWidth

        let slotCenterX = slot.x + slot.width * 0.5
        var containerX = round(slotCenterX - totalWidth * 0.5)
        if containerX < minLeft {
            containerX = minLeft
        }
        if containerX + totalWidth > maxRight {
            containerX = max(minLeft, maxRight - totalWidth)
        }
        let slotCenterY = slot.y + slot.height * 0.5
        let containerY = round(max(safeInsets.top + 2.0, slotCenterY - barHeight * 0.5))
        let targetFrame = CGRect(x: containerX, y: containerY, width: totalWidth, height: barHeight)
        let sizeChanged = self.frame.size != targetFrame.size
        if self.frame != targetFrame {
            self.frame = targetFrame
        }

        let pillX: CGFloat = (rtl && showSearch) ? (searchWidth + searchGap) : 0.0
        let searchX: CGFloat = rtl ? 0.0 : (pillWidth + searchGap)

        pillEffectView.frame = CGRect(x: pillX, y: 0, width: pillWidth, height: barHeight)
        pillEffectView.layer.cornerRadius = barHeight * 0.5
        applyGlassEffect(
            to: pillEffectView,
            dark: dark,
            reducedTransparency: reducedTransparency,
            tint: nil
        )

        let scale = rawPillWidth > 0 ? min(1.0, (pillWidth - pillPadX * 2.0) / max(1.0, rawPillWidth - pillPadX * 2.0)) : 1.0
        let innerHeight = max(28.0, barHeight - pillPadY * 2.0)
        let orderedIndices: [Int] = rtl ? Array((0..<items.count).reversed()) : Array(0..<items.count)

        var cursorX = pillPadX
        var targetIndicatorFrame: CGRect?

        for orderPos in 0..<orderedIndices.count {
            let idx = orderedIndices[orderPos]
            let item = items[idx]
            let isActive = (item.key == active)
            let btn = tabButtons[idx]
            btn.tag = idx

            let w = round(itemWidths[idx] * scale)
            let btnFrame = CGRect(x: cursorX, y: pillPadY, width: w, height: innerHeight)
            btn.frame = btnFrame
            btn.layer.cornerRadius = innerHeight * 0.5
            cursorX += w + itemGap

            if isActive {
                targetIndicatorFrame = btnFrame
            }

            let iconImg = LollyTabIcons.image(
                for: item.key,
                pointSize: useIconsOnly ? 18.5 : 17.0,
                strokeWeight: isActive ? 2.15 : 1.85
            )
            let itemTint = isActive ? accentColor : inactiveColor
            var config = UIButton.Configuration.plain()
            config.image = iconImg
            config.baseForegroundColor = itemTint
            if useIconsOnly {
                config.title = nil
                config.imagePadding = 0
                config.contentInsets = .zero
            } else {
                var attrTitle = AttributedString(item.label)
                attrTitle.font = UIFont.systemFont(ofSize: 13.5, weight: isActive ? .semibold : .medium)
                attrTitle.foregroundColor = itemTint
                config.attributedTitle = attrTitle
                config.imagePlacement = rtl ? .trailing : .leading
                config.imagePadding = 6.0
                config.titleLineBreakMode = .byTruncatingTail
                config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 10, bottom: 0, trailing: 11)
            }
            btn.configuration = config
            btn.tintColor = itemTint
            btn.accessibilityLabel = item.label
            btn.accessibilityTraits = isActive ? [.button, .selected] : [.button]
        }

        indicatorView.backgroundColor = fillColor.withAlphaComponent(dark ? 0.26 : 0.15)
        indicatorView.layer.borderWidth = 0.75
        indicatorView.layer.borderColor = accentColor.withAlphaComponent(dark ? 0.40 : 0.24).cgColor

        if let target = targetIndicatorFrame {
            indicatorView.layer.cornerRadius = target.height * 0.5
            let shouldAnimate = !indicatorView.isHidden
                && !sizeChanged
                && lastTabCount == items.count
                && lastCompactMode == useIconsOnly
                && lastActiveKey != nil
                && lastActiveKey != active
                && !UIAccessibility.isReduceMotionEnabled
            indicatorView.isHidden = false
            if shouldAnimate {
                UIView.animate(
                    withDuration: 0.22,
                    delay: 0,
                    usingSpringWithDamping: 0.86,
                    initialSpringVelocity: 0,
                    options: [.beginFromCurrentState, .allowUserInteraction]
                ) {
                    self.indicatorView.frame = target
                }
            } else {
                indicatorView.frame = target
            }
        } else {
            indicatorView.isHidden = true
        }

        lastActiveKey = active
        lastTabCount = items.count
        lastCompactMode = useIconsOnly

        if showSearch {
            searchEffectView.isHidden = false
            searchEffectView.frame = CGRect(x: searchX, y: 0, width: searchWidth, height: barHeight)
            searchEffectView.layer.cornerRadius = barHeight * 0.5
            applyGlassEffect(
                to: searchEffectView,
                dark: dark,
                reducedTransparency: reducedTransparency,
                tint: hasSearchQuery ? accentColor.withAlphaComponent(dark ? 0.24 : 0.16) : nil
            )
            searchButton.frame = searchEffectView.contentView.bounds
            let searchIcon = LollyActionIcons.image(
                for: .search,
                pointSize: 17.5,
                strokeWeight: hasSearchQuery ? 2.15 : 1.9
            )
            searchButton.setImage(searchIcon, for: .normal)
            searchButton.tintColor = hasSearchQuery ? accentColor : inactiveColor
            searchButton.accessibilityLabel = (searchPlaceholder?.isEmpty == false) ? searchPlaceholder : "Search"
        } else {
            searchEffectView.isHidden = true
        }
    }
}

/// Transparent content view for each `UITab` child controller so touches outside
/// the Liquid Glass tab bar and search bar pass straight down to `WKWebView`.
private final class LollyPassThroughContentView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        // Decline here so UIKit can continue looking for a sibling bar control.
        return hit === self ? nil : hit
    }
}

/// Pass-through container view hosting the child `UITabBarController` above `WKWebView`.
@MainActor
private final class LollyLiquidGlassOverlayView: UIView {
    weak var nativeTabBar: UITabBar?
    weak var tabBarRootView: UIView?

    private static func isCompactFloatingChrome(_ view: UIView, within hostBounds: CGRect) -> Bool {
        let w = view.bounds.width
        let h = view.bounds.height
        guard w > 0, h > 0 else { return false }
        let isHorizontalBar = h <= 160
        let isVerticalEdgeBar = w <= 160 && (hostBounds.height <= 0 || h < hostBounds.height * 0.92)
        guard isHorizontalBar || isVerticalEdgeBar else { return false }
        let cls = NSStringFromClass(type(of: view))
        return cls.contains("TabBar")
            || cls.contains("FloatingTab")
            || cls.contains("TabContainer")
            || cls.contains("TabOutline")
            || cls.contains("TabPlatter")
            || cls.contains("Pocket")
            || cls.contains("SearchBar")
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01, isUserInteractionEnabled,
            self.point(inside: point, with: event) else { return nil }
        let hostBounds = bounds
        let hit = super.hitTest(point, with: event)
        var insidePassThrough = false
        var check = hit
        while let v = check, v !== self {
            if v is LollyPassThroughContentView {
                insidePassThrough = true
                break
            }
            check = v.superview
        }
        if !insidePassThrough {
            var cur = hit
            while let view = cur {
                if view === self {
                    break
                }
                if view is UITabBar
                    || view is UISearchBar
                    || view is UITextField
                    || view is LollyTopActionControl
                    || view is LollyTopTabBarView
                    || Self.isCompactFloatingChrome(view, within: hostBounds)
                {
                    return hit
                }
                cur = view.superview
            }
        }
        // A transparent transition view can win UIKit's first hit test.
        // Check both UITabBar and any compact horizontal or vertical floating bar
        // inside tabBarController.view, returning only real interactive subviews.
        var candidateBars: [UIView] = []
        if let bar = nativeTabBar {
            candidateBars.append(bar)
        }
        if let root = tabBarRootView {
            for sub in root.subviews.reversed() where sub !== nativeTabBar && !sub.isHidden && sub.alpha > 0.01 {
                if Self.isCompactFloatingChrome(sub, within: hostBounds) {
                    candidateBars.append(sub)
                } else {
                    for nested in sub.subviews.reversed() where !nested.isHidden && nested.alpha > 0.01 {
                        if Self.isCompactFloatingChrome(nested, within: hostBounds) {
                            candidateBars.append(nested)
                        }
                    }
                }
            }
        }
        for bar in candidateBars where !bar.isHidden && bar.alpha > 0.01 {
            if let barHit = bar.hitTest(convert(point, to: bar), with: event) {
                var candidate: UIView? = barHit
                while let view = candidate, view !== bar {
                    if view is UIControl || !(view.gestureRecognizers ?? []).isEmpty {
                        return barHit
                    }
                    candidate = view.superview
                }
                if barHit !== bar {
                    return barHit
                }
            }
        }
        return nil
    }
}

// UIKit can move a compact bar to either edge when a scene changes size.
@MainActor
private final class LollyTabBarController: UITabBarController {
    var onLayout: (() -> Void)?

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        onLayout?()
    }
}

@MainActor
private final class LollyLiquidGlassCoordinator: NSObject,
    UITabBarControllerDelegate,
    UISearchResultsUpdating,
    UISearchControllerDelegate,
    UISearchBarDelegate
{
    weak var webView: WKWebView?
    let overlayView: LollyLiquidGlassOverlayView
    private let tabBarController: LollyTabBarController
    private var sideInsets = UIEdgeInsets.zero
    private var projectsDropFrame = CGRect.zero
    private var settledRail: DispatchWorkItem?
    private let searchController: UISearchController
    private let searchNavigationController: UINavigationController

    private var browseTabsByKey: [LollyTabKey: UITab] = [:]
    private var orderedKeys: [LollyTabKey] = []
    private let topTabBarView: LollyTopTabBarView
    private var topActionViews: [LollyTopActionControl] = []
    private var searchTab: UISearchTab?
    private var hasSearchTabMounted = false
    private var currentPlacement: LollyTabPlacement = .bottom
    private var lastNonSearchKey: LollyTabKey?
    private var isApplyingFromWeb = false
    private var isApplyingSearchFromWeb = false

    init(frame: CGRect) {
        self.overlayView = LollyLiquidGlassOverlayView(frame: frame)
        self.searchController = UISearchController(searchResultsController: nil)

        let transparentBar = UINavigationBarAppearance()
        transparentBar.configureWithTransparentBackground()
        transparentBar.backgroundEffect = nil
        transparentBar.backgroundColor = .clear
        transparentBar.shadowColor = .clear

        let searchRootVC = UIViewController()
        let clearView = LollyPassThroughContentView()
        clearView.backgroundColor = .clear
        clearView.isOpaque = false
        searchRootVC.view = clearView
        searchRootVC.navigationItem.searchController = searchController
        searchRootVC.navigationItem.preferredSearchBarPlacement = .integrated
        searchRootVC.navigationItem.standardAppearance = transparentBar
        searchRootVC.navigationItem.scrollEdgeAppearance = transparentBar
        searchRootVC.navigationItem.compactAppearance = transparentBar
        searchRootVC.navigationItem.compactScrollEdgeAppearance = transparentBar

        let nav = UINavigationController(rootViewController: searchRootVC)
        nav.view.backgroundColor = .clear
        nav.view.isOpaque = false
        nav.navigationBar.standardAppearance = transparentBar
        nav.navigationBar.scrollEdgeAppearance = transparentBar
        nav.navigationBar.compactAppearance = transparentBar
        nav.navigationBar.compactScrollEdgeAppearance = transparentBar
        // Hide the top navigation bar chrome while keeping navigationItem.searchController
        // integrated into UITabBarController's bottom Liquid Glass bar.
        nav.navigationBar.alpha = 0
        nav.navigationBar.isUserInteractionEnabled = false
        self.searchNavigationController = nav

        self.tabBarController = LollyTabBarController(tabs: [])
        self.topTabBarView = LollyTopTabBarView(frame: .zero)

        super.init()

        overlayView.backgroundColor = .clear
        overlayView.isOpaque = false
        overlayView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlayView.isHidden = true

        searchController.searchResultsUpdater = self
        searchController.delegate = self
        searchController.obscuresBackgroundDuringPresentation = false
        searchController.hidesNavigationBarDuringPresentation = false
        searchController.searchBar.delegate = self
        searchController.searchBar.autocapitalizationType = .none
        searchController.searchBar.autocorrectionType = .no

        tabBarController.onLayout = { [weak self] in self?.syncSideInsets() }
        tabBarController.mode = .tabBar
        tabBarController.tabBarMinimizeBehavior = .never
        tabBarController.delegate = self
        tabBarController.view.backgroundColor = .clear
        tabBarController.view.isOpaque = false
        tabBarController.view.frame = overlayView.bounds
        tabBarController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlayView.addSubview(tabBarController.view)
        overlayView.nativeTabBar = tabBarController.tabBar
        overlayView.tabBarRootView = tabBarController.view

        topTabBarView.isHidden = true
        topTabBarView.onSelectTab = { [weak self] key in
            guard let self else { return }
            self.lastNonSearchKey = key
            self.notifyWebSelection(key)
        }
        topTabBarView.onOpenSearch = { [weak self] in
            self?.notifyWebOpenSearch()
        }
        overlayView.addSubview(topTabBarView)
    }

    func attachIfNeeded(to hostView: UIView, above webView: WKWebView) {
        self.webView = webView
        if overlayView.superview !== hostView {
            tabBarController.willMove(toParent: nil)
            overlayView.removeFromSuperview()
            tabBarController.removeFromParent()

            let parentVC = Self.findViewController(for: hostView)
            parentVC?.addChild(tabBarController)
            overlayView.frame = hostView.bounds
            tabBarController.view.frame = overlayView.bounds
            hostView.insertSubview(overlayView, aboveSubview: webView)
            if let parentVC = parentVC {
                tabBarController.didMove(toParent: parentVC)
            }
            updateSearchTopGuardMask()
        } else {
            if let overlayIndex = hostView.subviews.firstIndex(of: overlayView),
                let webIndex = hostView.subviews.firstIndex(of: webView), overlayIndex < webIndex {
                hostView.insertSubview(overlayView, aboveSubview: webView)
            }
            if overlayView.frame != hostView.bounds {
                overlayView.frame = hostView.bounds
                updateSearchTopGuardMask()
            }
        }
    }

    /// Prevent UIKit's UINavigationController / UISearchController transition container
    /// from ever flashing a transient glass pocket at the top of the screen when
    /// UISearchTab activates or dismisses on bottom-bar iPhone layouts.
    private func updateSearchTopGuardMask() {
        let bounds = overlayView.bounds
        guard currentPlacement == .bottom, bounds.width > 0, bounds.height > 320 else {
            overlayView.layer.mask = nil
            return
        }
        let topCut = min(180.0, bounds.height * 0.24)
        let allowedRect = CGRect(
            x: 0,
            y: topCut,
            width: bounds.width,
            height: max(0, bounds.height - topCut)
        )
        let trailingDockTop = min(topCut, 88.0)
        let trailingDockRect = CGRect(
            x: max(0, bounds.width - 96.0),
            y: trailingDockTop,
            width: min(96.0, bounds.width),
            height: max(0, bounds.height - trailingDockTop)
        )
        let maskLayer = (overlayView.layer.mask as? CAShapeLayer) ?? CAShapeLayer()
        maskLayer.frame = bounds
        let path = CGMutablePath()
        path.addRect(allowedRect)
        path.addRect(trailingDockRect)
        for actionView in topActionViews where !actionView.isHidden {
            path.addRect(actionView.frame.insetBy(dx: -8.0, dy: -8.0))
        }
        maskLayer.path = path
        overlayView.layer.mask = maskLayer
    }

    private static func findViewController(for view: UIView) -> UIViewController? {
        var responder: UIResponder? = view
        while let current = responder {
            if let vc = current as? UIViewController {
                return vc
            }
            responder = current.next
        }
        return nil
    }

    private static func makePassThroughViewController() -> UIViewController {
        let vc = UIViewController()
        let pv = LollyPassThroughContentView()
        pv.backgroundColor = .clear
        pv.isOpaque = false
        vc.view = pv
        return vc
    }

    // The compact glass bar can rotate onto either edge independently of the
    // web footer. Map the actual Projects control into this scene's web view.
    private func railProjectsFrame(_ bar: UITabBar, in webView: WKWebView) -> CGRect {
        guard let index = orderedKeys.firstIndex(of: .projects),
              let title = browseTabsByKey[.projects]?.title else { return .zero }
        let rail = bar.convert(bar.bounds, to: webView)
        func valid(_ box: CGRect) -> Bool {
            box.width > 0 && box.height > 0 && box.height < rail.height / 2 && rail.contains(CGPoint(x: box.midX, y: box.midY))
        }
        func target(_ box: CGRect) -> CGRect {
            let h = max(44, box.height)
            return CGRect(x: rail.minX, y: box.midY - h / 2, width: rail.width, height: h)
        }
        if let window = webView.window, let items = bar.items, items.indices.contains(index) {
            let box = webView.convert(items[index].accessibilityFrame, from: window.screen.coordinateSpace)
            if valid(box) { return target(box) }
        }
        // Some system versions expose the button only on the rendered view.
        var controls: [CGRect] = []
        var pending = tabBarController.view.subviews
        while let view = pending.popLast() {
            guard !view.isHidden, view.alpha > 0.01 else { continue }
            let box = view.convert(view.bounds, to: webView)
            if valid(box), view.accessibilityIdentifier == LollyTabKey.projects.rawValue || view.accessibilityLabel == title {
                return target(box)
            }
            if view is UIControl, valid(box), !controls.contains(where: { abs($0.midY - box.midY) < 1 }) {
                controls.append(box)
            }
            pending.append(contentsOf: view.subviews)
        }
        // UIKit can leave every item frame empty and draw two copies of each
        // button for the glass lens. The rail spans the whole screen, while
        // the buttons cluster at the bottom, followed by a separate Search.
        controls.sort { $0.midY < $1.midY }
        guard controls.count == orderedKeys.count || (hasSearchTabMounted && controls.count == orderedKeys.count + 1) else { return .zero }
        return target(controls[index])
    }

    private func syncSideInsets(fromWeb: Bool = false, settled: Bool = false) {
        guard let webView else { return }
        let controller = tabBarController
        let bar = controller.tabBar
        var next = UIEdgeInsets.zero
        var drop = CGRect.zero
        settledRail?.cancel()
        settledRail = nil
        if currentPlacement == .top, !overlayView.isHidden {
            drop = topTabBarView.projectsFrame(in: webView)
        }
        if currentPlacement == .bottom, !overlayView.isHidden, !controller.isTabBarHidden,
           bar.bounds.height > bar.bounds.width, bar.bounds.width > 0 {
            let frame = bar.convert(bar.bounds, to: webView)
            let content = controller.view.convert(controller.contentLayoutGuide.layoutFrame, to: webView)
            let bounds = webView.bounds
            if frame.intersects(bounds) {
                drop = railProjectsFrame(bar, in: webView)
                // The floating controls finish their own layout after the
                // controller, especially when returning from a hidden state.
                if !settled && orderedKeys.contains(.projects) {
                    let check = DispatchWorkItem { [weak self] in self?.syncSideInsets(settled: true) }
                    settledRail = check
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35, execute: check)
                }
                let content = content.isEmpty ? bounds : content
                if frame.midX < bounds.midX {
                    next.left = ceil(max(content.minX, frame.maxX) - bounds.minX)
                } else {
                    next.right = ceil(bounds.maxX - min(content.maxX, frame.minX))
                }
            }
        }
        // A reload creates a fresh document in the same WKWebView. Reapply the
        // current rail on a web sync even if UIKit kept the same geometry.
        drop = drop.intersection(webView.bounds).integral
        if drop.isEmpty { drop = .zero }
        guard next != sideInsets || drop != projectsDropFrame || fromWeb else { return }
        sideInsets = next
        projectsDropFrame = drop
        let rect = drop.isEmpty ? "" : "\(Int(drop.minX)),\(Int(drop.minY)),\(Int(drop.width)),\(Int(drop.height))"
        webView.evaluateJavaScript("""
            (() => {
                const root = document.documentElement;
                const rect = '\(rect)';
                if (rect && root.dataset.projectsDropRect !== rect) root.dataset.projectsDropRect = rect;
                if (!rect && root.hasAttribute('data-projects-drop-rect')) root.removeAttribute('data-projects-drop-rect');
                const style = root.style;
                const setInset = (name, value) => {
                    if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
                };
                setInset('--safe-left-fb', '\(Int(next.left))px');
                setInset('--safe-right-fb', '\(Int(next.right))px');
            })()
            """, completionHandler: nil)
    }

    func apply(state: LollyNativeViewTabsState) {
        defer { syncSideInsets(fromWeb: true) }
        currentPlacement = state.placement
        let tabsVisible = state.visible && !state.tabs.isEmpty
        let actions = state.actions ?? []

        guard tabsVisible || !actions.isEmpty else {
            dismissNativeSearchIfActive(clearWebQuery: false)
            tabBarController.setTabBarHidden(true, animated: false)
            topTabBarView.isHidden = true
            for view in topActionViews {
                view.isHidden = true
            }
            overlayView.isHidden = true
            return
        }

        let style: UIUserInterfaceStyle = state.dark ? .dark : .light
        overlayView.overrideUserInterfaceStyle = style
        tabBarController.overrideUserInterfaceStyle = style
        searchNavigationController.overrideUserInterfaceStyle = style
        searchController.overrideUserInterfaceStyle = style

        let semantic: UISemanticContentAttribute = state.rtl ? .forceRightToLeft : .forceLeftToRight
        overlayView.semanticContentAttribute = semantic
        tabBarController.view.semanticContentAttribute = semantic
        tabBarController.tabBar.semanticContentAttribute = semantic
        searchController.searchBar.semanticContentAttribute = semantic

        // Resolve live design-system palette from Lolly's CSS tokens.
        let defaultAccent = state.dark
            ? UIColor(red: 0.384, green: 0.878, blue: 0.616, alpha: 1.0)
            : UIColor(red: 0.047, green: 0.196, blue: 0.173, alpha: 1.0)
        let accentColor = uiColor(from: state.colors?.accent, fallback: defaultAccent, alpha: 1.0)
        let fillColor = uiColor(from: state.colors?.fill, fallback: accentColor, alpha: 1.0)
        let inactiveColor = highContrastInactiveColor(from: state.colors?.inactive, dark: state.dark)

        overlayView.tintColor = accentColor
        tabBarController.view.tintColor = accentColor
        topTabBarView.overrideUserInterfaceStyle = style
        topTabBarView.tintColor = accentColor

        overlayView.isHidden = false
        syncTopActions(
            items: actions,
            dark: state.dark,
            reducedTransparency: state.reducedTransparency,
            accentColor: accentColor,
            fillColor: fillColor,
            foregroundColor: inactiveColor,
            style: style
        )
        updateSearchTopGuardMask()

        guard tabsVisible else {
            dismissNativeSearchIfActive(clearWebQuery: false)
            tabBarController.setTabBarHidden(true, animated: false)
            topTabBarView.isHidden = true
            return
        }

        isApplyingFromWeb = true
        defer { isApplyingFromWeb = false }

        tabBarController.tabBar.tintColor = accentColor
        tabBarController.tabBar.unselectedItemTintColor = inactiveColor
        searchController.searchBar.tintColor = accentColor
        searchController.searchBar.searchTextField.tintColor = accentColor

        let wantSearchTab = state.searchVisible ?? true
        let webQuery = state.searchQuery ?? ""

        if state.placement == .top {
            if (tabBarController.selectedTab is UISearchTab) || searchController.isActive {
                dismissNativeSearchIfActive(clearWebQuery: false)
                if let activeKey = state.active ?? lastNonSearchKey, let targetTab = browseTabsByKey[activeKey] {
                    tabBarController.selectedTab = targetTab
                }
            }
            if !tabBarController.isTabBarHidden {
                tabBarController.setTabBarHidden(true, animated: false)
            }
            if let activeKey = state.active {
                lastNonSearchKey = activeKey
            }
            if let slot = state.slot {
                // Buttons a menu covers still hold their space, so the bar keeps its shape.
                let minActionX = actions.map(\.slot.x).min()
                topTabBarView.configure(
                    items: state.tabs,
                    active: state.active,
                    slot: slot,
                    hostBounds: overlayView.bounds,
                    safeInsets: overlayView.safeAreaInsets,
                    minTrailingActionX: minActionX,
                    compactRequested: state.compactIconsOnly,
                    rtl: state.rtl,
                    dark: state.dark,
                    reducedTransparency: state.reducedTransparency,
                    accentColor: accentColor,
                    fillColor: fillColor,
                    inactiveColor: inactiveColor,
                    showSearch: wantSearchTab,
                    searchPlaceholder: state.searchPlaceholder,
                    hasSearchQuery: !webQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                )
                topTabBarView.isHidden = false
            } else {
                topTabBarView.isHidden = true
            }
            return
        }

        topTabBarView.isHidden = true
        if tabBarController.isTabBarHidden {
            tabBarController.setTabBarHidden(false, animated: false)
        }

        let incomingKeys = state.tabs.map(\.key)
        var didRebuildTabs = false

        if incomingKeys != orderedKeys || wantSearchTab != hasSearchTabMounted {
            rebuildTabs(items: state.tabs, includeSearch: wantSearchTab)
            didRebuildTabs = true
        } else {
            for item in state.tabs {
                if let tab = browseTabsByKey[item.key], tab.title != item.label {
                    tab.title = item.label
                }
            }
        }

        if let placeholder = state.searchPlaceholder, !placeholder.isEmpty {
            if searchController.searchBar.placeholder != placeholder {
                searchController.searchBar.placeholder = placeholder
            }
        }

        if !searchController.searchBar.searchTextField.isFirstResponder {
            let currentText = searchController.searchBar.text ?? ""
            if currentText != webQuery {
                isApplyingSearchFromWeb = true
                searchController.searchBar.text = webQuery
                isApplyingSearchFromWeb = false
            }
        }

        let inNativeSearch = wantSearchTab && ((tabBarController.selectedTab is UISearchTab) || searchController.isActive)
        if let activeKey = state.active, let targetTab = browseTabsByKey[activeKey] {
            if inNativeSearch {
                // Keep the user in the active Liquid Glass search field while filtering
                // the current route; only exit search if navigation jumped to a new tab.
                if let prevKey = lastNonSearchKey, prevKey != activeKey {
                    dismissNativeSearchIfActive(clearWebQuery: false)
                    lastNonSearchKey = activeKey
                    tabBarController.selectedTab = targetTab
                }
            } else {
                lastNonSearchKey = activeKey
                if tabBarController.selectedTab !== targetTab {
                    tabBarController.selectedTab = targetTab
                }
            }
        }

        if didRebuildTabs {
            tabBarController.view.setNeedsLayout()
            tabBarController.view.layoutIfNeeded()
        }
    }

    private func rebuildTabs(items: [LollyTabItem], includeSearch: Bool) {
        var nextByKey: [LollyTabKey: UITab] = [:]
        var nextTabs: [UITab] = []

        for item in items {
            let normalIcon = LollyTabIcons.image(for: item.key, pointSize: 22.0, strokeWeight: 1.85)
            let tab = UITab(
                title: item.label,
                image: normalIcon,
                identifier: item.key.rawValue
            ) { _ in
                Self.makePassThroughViewController()
            }
            if #available(iOS 26.1, *) {
                tab.selectedImage = LollyTabIcons.image(for: item.key, pointSize: 22.0, strokeWeight: 2.2)
            }
            nextByKey[item.key] = tab
            nextTabs.append(tab)
        }

        if includeSearch {
            let nav = self.searchNavigationController
            let sTab = UISearchTab { _ in nav }
            sTab.automaticallyActivatesSearch = true
            self.searchTab = sTab
            nextTabs.append(sTab)
        } else {
            self.searchTab = nil
        }

        self.browseTabsByKey = nextByKey
        self.orderedKeys = items.map(\.key)
        self.hasSearchTabMounted = includeSearch
        tabBarController.setTabs(nextTabs, animated: false)
    }

    private func dismissNativeSearchIfActive(clearWebQuery: Bool) {
        if searchController.searchBar.searchTextField.isFirstResponder {
            searchController.searchBar.searchTextField.resignFirstResponder()
        }
        if searchController.isActive {
            searchController.isActive = false
        }
        if clearWebQuery {
            isApplyingSearchFromWeb = true
            searchController.searchBar.text = ""
            isApplyingSearchFromWeb = false
            notifyWebSearch("")
        }
    }

    // MARK: - UITabBarControllerDelegate

    func tabBarController(_ tabBarController: UITabBarController, shouldSelectTab tab: UITab) -> Bool {
        if tab is UISearchTab {
            // On iPad (at any Stage Manager / Split View width) or whenever a hardware
            // keyboard is attached, UIKit does not raise a software keyboard for
            // UISearchTab, so summon Lolly's auto-focused Spotlight modal palette directly.
            if UIDevice.current.userInterfaceIdiom == .pad
                || GCKeyboard.coalesced != nil
                || currentPlacement == .top
                || tabBarController.traitCollection.horizontalSizeClass == .regular
            {
                notifyWebOpenSearch()
                return false
            }
        }
        if let key = LollyTabKey(rawValue: tab.identifier), !isApplyingFromWeb {
            if key.isTransientDesignAction {
                notifyWebSelection(key)
                return false
            }
            if key.isToggleableDesignSheet, tabBarController.selectedTab === tab {
                notifyWebSelection(key)
                return false
            }
            // Re-tapping the currently highlighted tab from a sub-route (such as Settings)
            // must still route back to that browse view even when UIKit skips didSelectTab.
            if tabBarController.selectedTab === tab {
                lastNonSearchKey = key
                notifyWebSelection(key)
            }
        }
        return true
    }

    func tabBarController(
        _ tabBarController: UITabBarController,
        didSelectTab selectedTab: UITab,
        previousTab: UITab?
    ) {
        guard !isApplyingFromWeb else { return }

        if selectedTab is UISearchTab {
            // sTab.automaticallyActivatesSearch = true handles the bottom-bar-to-keyboard
            // Liquid Glass morph natively without triggering a competing responder pass.
            return
        }

        if previousTab is UISearchTab {
            // Returning from the search tab to a browse tab clears the active search filter.
            if !(searchController.searchBar.text ?? "").isEmpty {
                isApplyingSearchFromWeb = true
                searchController.searchBar.text = ""
                isApplyingSearchFromWeb = false
                notifyWebSearch("")
            }
        }

        if let key = LollyTabKey(rawValue: selectedTab.identifier) {
            lastNonSearchKey = key
            notifyWebSelection(key)
        }
    }

    // MARK: - UISearchResultsUpdating & UISearchBarDelegate

    func updateSearchResults(for searchController: UISearchController) {
        guard !isApplyingSearchFromWeb else { return }
        // Ignore automatic empty notification fired before user enters search tab unless clearing.
        guard (tabBarController.selectedTab is UISearchTab) || searchController.isActive else { return }
        let query = searchController.searchBar.text ?? ""
        notifyWebSearch(query)
    }

    func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        searchBar.resignFirstResponder()
    }

    func searchBarCancelButtonClicked(_ searchBar: UISearchBar) {
        isApplyingSearchFromWeb = true
        searchBar.text = ""
        isApplyingSearchFromWeb = false
        notifyWebSearch("")
    }

    func willDismissSearchController(_ searchController: UISearchController) {
        guard !isApplyingSearchFromWeb else { return }
        if !(searchController.searchBar.text ?? "").isEmpty {
            isApplyingSearchFromWeb = true
            searchController.searchBar.text = ""
            isApplyingSearchFromWeb = false
            notifyWebSearch("")
        }
    }

    // MARK: - Web Bridge Callbacks

    private func notifyWebSelection(_ key: LollyTabKey) {
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.select('\(key.rawValue)')"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func notifyWebSearch(_ query: String) {
        guard let encoded = try? JSONEncoder().encode(query),
              let jsonLiteral = String(data: encoded, encoding: .utf8) else {
            return
        }
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.search(\(jsonLiteral))"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func syncTopActions(
        items: [LollyTopActionItem],
        dark: Bool,
        reducedTransparency: Bool,
        accentColor: UIColor,
        fillColor: UIColor,
        foregroundColor: UIColor,
        style: UIUserInterfaceStyle
    ) {
        while topActionViews.count < items.count {
            let control = LollyTopActionControl(key: .profile)
            control.onTap = { [weak self] key in
                self?.notifyWebTriggerAction(key)
            }
            overlayView.addSubview(control)
            topActionViews.append(control)
        }
        for (idx, control) in topActionViews.enumerated() {
            if idx < items.count {
                control.overrideUserInterfaceStyle = style
                control.configure(
                    item: items[idx],
                    dark: dark,
                    reducedTransparency: reducedTransparency,
                    accentColor: accentColor,
                    fillColor: fillColor,
                    foregroundColor: foregroundColor
                )
                control.isHidden = items[idx].hidden == true
            } else {
                control.isHidden = true
            }
        }
    }

    private func notifyWebOpenSearch() {
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.openSearch()"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func notifyWebTriggerAction(_ key: LollyTopActionKey) {
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.triggerAction('\(key.rawValue)')"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

// Each editor owns its tabs, search and action targets for the life of its web view.
// The coordinator points back weakly so closing a scene releases its controls.
@MainActor
private var glassCoordinatorKey: UInt8 = 0

@MainActor
private func lockViewportZoom(on webView: WKWebView) {
    let scrollView = webView.scrollView
    scrollView.minimumZoomScale = 1.0
    scrollView.maximumZoomScale = 1.0
    scrollView.bouncesZoom = false
    scrollView.pinchGestureRecognizer?.isEnabled = false
}

@MainActor
private func ensureCoordinator(for webView: WKWebView) -> LollyLiquidGlassCoordinator? {
    LollyOsAiBridge.shared.attach(to: webView)
    lockViewportZoom(on: webView)
    guard let host = webView.superview else { return nil }
    if let existing = objc_getAssociatedObject(webView, &glassCoordinatorKey) as? LollyLiquidGlassCoordinator {
        existing.attachIfNeeded(to: host, above: webView)
        return existing
    }
    let created = LollyLiquidGlassCoordinator(frame: host.bounds)
    created.attachIfNeeded(to: host, above: webView)
    objc_setAssociatedObject(webView, &glassCoordinatorKey, created, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
    return created
}

/// Hide the clock and the home indicator while a page surface fills the app. The window's
/// controller is tao's `TaoUIViewController`, which declares both setters.
@_cdecl("lolly_ios_set_full_screen")
public func lollyIosSetFullScreen(_ webViewPtr: UnsafeMutableRawPointer?, _ on: Bool) {
    guard let webViewPtr = webViewPtr else { return }
    let run = { @MainActor in
        let webView = Unmanaged<WKWebView>.fromOpaque(webViewPtr).takeUnretainedValue()
        var responder: UIResponder? = webView.next
        while let current = responder, !(current is UIViewController) { responder = current.next }
        guard let controller = responder as? UIViewController else { return }
        for key in ["prefersStatusBarHidden", "prefersHomeIndicatorAutoHidden"] {
            let setter = Selector("set" + key.prefix(1).uppercased() + key.dropFirst() + ":")
            if controller.responds(to: setter) { controller.setValue(on, forKey: key) }
        }
    }
    if Thread.isMainThread {
        MainActor.assumeIsolated { run() }
    } else {
        DispatchQueue.main.async { run() }
    }
}

@_cdecl("lolly_ios_liquid_glass_pref_off")
public func lollyIosLiquidGlassPrefOff() -> Bool {
    UserDefaults.standard.bool(forKey: kLiquidGlassOffDefaultsKey)
}

@_cdecl("lolly_ios_sync_view_tabs")
public func lollyIosSyncViewTabs(
    _ webViewPtr: UnsafeMutableRawPointer?,
    _ jsonPtr: UnsafePointer<UInt8>?,
    _ jsonLen: Int
) {
    guard let webViewPtr = webViewPtr,
          let jsonPtr = jsonPtr,
          jsonLen > 0 else {
        return
    }
    let data = Data(bytes: jsonPtr, count: jsonLen)
    guard let state = try? JSONDecoder().decode(LollyNativeViewTabsState.self, from: data) else {
        return
    }
    if let enabled = state.liquidGlassEnabled {
        if enabled {
            UserDefaults.standard.removeObject(forKey: kLiquidGlassOffDefaultsKey)
        } else {
            UserDefaults.standard.set(true, forKey: kLiquidGlassOffDefaultsKey)
        }
    }
    let runSync = { @MainActor in
        let webView = Unmanaged<WKWebView>.fromOpaque(webViewPtr).takeUnretainedValue()
        ensureCoordinator(for: webView)?.apply(state: state)
    }
    if Thread.isMainThread {
        MainActor.assumeIsolated {
            runSync()
        }
    } else {
        DispatchQueue.main.async {
            runSync()
        }
    }
}
