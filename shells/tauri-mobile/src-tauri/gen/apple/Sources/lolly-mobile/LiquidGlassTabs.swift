// SPDX-License-Identifier: MPL-2.0
//
// Native Apple Liquid Glass main view tabs for iOS and iPadOS 26+.
//
// Driven from `shells/tauri-mobile/src-tauri/src/native_view_tabs.rs` via
// `lolly_ios_sync_view_tabs`. Two native forms share one pass-through overlay
// above the WKWebView:
//   - Bottom placement (iPhone / compact <= 640pt): a real `UITabBar` Liquid
//     Glass bar positioned over `.gallery-footer-views`, leaving the adjacent
//     Search pill and the rest of the page directly touchable in `WKWebView`.
//   - Top placement (iPad / regular > 640pt): a real `UIGlassContainerEffect`
//     hosting an interactive `UIGlassEffect` capsule and sliding active lens
//     positioned over `.gallery-topbar .view-toggle-wrap`.

import Foundation
import UIKit
import WebKit

private enum LollyTabKey: String, Decodable {
    case tools
    case utilities
    case catalog
    case projects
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
}

/// Crisp vector template icons matching Lolly's four main view glyphs.
private enum LollyTabIcons {
    private static var cache: [String: UIImage] = [:]

    @MainActor
    static func image(for key: LollyTabKey, pointSize: CGFloat) -> UIImage {
        let cacheKey = "\(key.rawValue)-\(Int(pointSize * 10))"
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
            cg.setStrokeColor(UIColor.black.cgColor)
            cg.setLineWidth(2.0 * scale)
            cg.setLineCap(.round)
            cg.setLineJoin(.round)

            func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                CGPoint(x: x * scale, y: y * scale)
            }

            switch key {
            case .tools:
                // Leaning lollipop: candy circle at (15, 9) r=7, inner swirl, diagonal stick.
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
                swirl.lineWidth = 2.0 * scale
                swirl.lineCapStyle = .round
                swirl.stroke()

                cg.move(to: p(10.0, 14.0))
                cg.addLine(to: p(3.0, 21.0))
                cg.strokePath()

            case .utilities:
                // Lightning bolt (zap).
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
                // 2x2 rounded grid (Assets).
                for (gx, gy) in [(3.0, 3.0), (14.0, 3.0), (14.0, 14.0), (3.0, 14.0)] as [(CGFloat, CGFloat)] {
                    let rect = CGRect(x: gx * scale, y: gy * scale, width: 7.0 * scale, height: 7.0 * scale)
                    let path = UIBezierPath(roundedRect: rect, cornerRadius: 1.2 * scale)
                    path.lineWidth = 2.0 * scale
                    path.stroke()
                }

            case .projects:
                // Rounded folder outline.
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
            }
        }.withRenderingMode(.alwaysTemplate)

        cache[cacheKey] = rendered
        return rendered
    }
}

/// Pass-through overlay sitting above `WKWebView`; only intercepts touches inside
/// the currently visible Liquid Glass tab bar.
@MainActor
private final class LollyLiquidGlassOverlayView: UIView, UITabBarDelegate {
    weak var webView: WKWebView?

    private let bottomTabBar = UITabBar()
    private let topContainerView: UIVisualEffectView
    private let topCapsuleGlassView: UIVisualEffectView
    private let topSelectionLensView: UIVisualEffectView
    private let topStackView = UIStackView()

    private var currentKeys: [LollyTabKey] = []
    private var topButtons: [UIButton] = []
    private var activePlacement: LollyTabPlacement = .bottom
    private var lastTopActiveKey: LollyTabKey?
    private let selectionFeedback = UISelectionFeedbackGenerator()

    override init(frame: CGRect) {
        let containerEffect = UIGlassContainerEffect()
        containerEffect.spacing = 8
        self.topContainerView = UIVisualEffectView(effect: containerEffect)

        let shellGlass = UIGlassEffect(style: .regular)
        shellGlass.isInteractive = true
        self.topCapsuleGlassView = UIVisualEffectView(effect: shellGlass)

        let lensGlass = UIGlassEffect(style: .regular)
        lensGlass.isInteractive = true
        self.topSelectionLensView = UIVisualEffectView(effect: lensGlass)

        super.init(frame: frame)
        backgroundColor = .clear
        isOpaque = false
        autoresizingMask = [.flexibleWidth, .flexibleHeight]

        bottomTabBar.delegate = self
        bottomTabBar.isHidden = true
        addSubview(bottomTabBar)

        topContainerView.isHidden = true
        addSubview(topContainerView)

        topCapsuleGlassView.clipsToBounds = true
        topContainerView.contentView.addSubview(topCapsuleGlassView)

        topSelectionLensView.clipsToBounds = true
        topSelectionLensView.isUserInteractionEnabled = false
        topSelectionLensView.isHidden = true
        topCapsuleGlassView.contentView.addSubview(topSelectionLensView)

        topStackView.axis = .horizontal
        topStackView.alignment = .fill
        topStackView.distribution = .fillProportionally
        topStackView.spacing = 2
        topCapsuleGlassView.contentView.addSubview(topStackView)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not supported")
    }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01 else { return nil }
        if !bottomTabBar.isHidden {
            let local = bottomTabBar.convert(point, from: self)
            if bottomTabBar.bounds.contains(local) {
                return bottomTabBar.hitTest(local, with: event) ?? bottomTabBar
            }
        }
        if !topContainerView.isHidden {
            let local = topCapsuleGlassView.convert(point, from: self)
            if topCapsuleGlassView.bounds.contains(local) {
                return topCapsuleGlassView.hitTest(local, with: event) ?? topCapsuleGlassView
            }
        }
        return nil
    }

    func apply(state: LollyNativeViewTabsState) {
        guard let webView = webView, let superview = superview else { return }
        if frame != superview.bounds {
            frame = superview.bounds
        }

        guard state.visible, let slot = state.slot, !state.tabs.isEmpty else {
            bottomTabBar.isHidden = true
            topContainerView.isHidden = true
            return
        }

        overrideUserInterfaceStyle = state.dark ? .dark : .light
        let semantic: UISemanticContentAttribute = state.rtl ? .forceRightToLeft : .forceLeftToRight
        bottomTabBar.semanticContentAttribute = semantic
        topContainerView.semanticContentAttribute = semantic
        topStackView.semanticContentAttribute = semantic

        currentKeys = state.tabs.map(\.key)
        activePlacement = state.placement

        // Convert CSS viewport coordinates (relative to WKWebView's scroll/content box) into overlay coordinates.
        let webSlotRect = CGRect(x: slot.x, y: slot.y, width: slot.width, height: slot.height)
        let hostSlotRect = convert(webSlotRect, from: webView)

        switch state.placement {
        case .bottom:
            topContainerView.isHidden = true
            applyBottomTabBar(state: state, slotRect: hostSlotRect)
        case .top:
            bottomTabBar.isHidden = true
            applyTopGlassCapsule(state: state, slotRect: hostSlotRect)
        }
    }

    private func applyBottomTabBar(state: LollyNativeViewTabsState, slotRect: CGRect) {
        var selected: UITabBarItem?
        let items: [UITabBarItem] = state.tabs.enumerated().map { idx, tab in
            let icon = LollyTabIcons.image(for: tab.key, pointSize: 21)
            let item = UITabBarItem(title: tab.label, image: icon, tag: idx)
            if state.active == tab.key {
                selected = item
            }
            return item
        }

        let currentTitles = bottomTabBar.items?.map { $0.title ?? "" } ?? []
        let nextTitles = items.map { $0.title ?? "" }
        if currentTitles != nextTitles || bottomTabBar.items?.count != items.count {
            bottomTabBar.setItems(items, animated: false)
        }
        if let activeIdx = state.tabs.firstIndex(where: { $0.key == state.active }),
           let liveItems = bottomTabBar.items,
           activeIdx < liveItems.count {
            bottomTabBar.selectedItem = liveItems[activeIdx]
        } else {
            bottomTabBar.selectedItem = selected
        }

        let natural = bottomTabBar.sizeThatFits(CGSize(width: slotRect.width, height: 64))
        let barHeight = max(slotRect.height, min(max(natural.height, 48), 56))
        let barY = slotRect.midY - barHeight * 0.5
        bottomTabBar.frame = CGRect(
            x: slotRect.minX.rounded(),
            y: barY.rounded(),
            width: slotRect.width.rounded(),
            height: barHeight.rounded()
        )
        bottomTabBar.isHidden = false
    }

    private func applyTopGlassCapsule(state: LollyNativeViewTabsState, slotRect: CGRect) {
        let shellStyle: UIGlassEffect.Style = state.reducedTransparency ? .regular : .regular
        let shellEffect = UIGlassEffect(style: shellStyle)
        shellEffect.isInteractive = true
        topCapsuleGlassView.effect = shellEffect

        let signatureChanged = topButtons.count != state.tabs.count
        if signatureChanged {
            for btn in topButtons {
                topStackView.removeArrangedSubview(btn)
                btn.removeFromSuperview()
            }
            topButtons = state.tabs.enumerated().map { idx, _ in
                let button = UIButton(type: .system)
                button.tag = idx
                button.addTarget(self, action: #selector(onTopButtonTapped(_:)), for: .touchUpInside)
                topStackView.addArrangedSubview(button)
                return button
            }
        }

        for (idx, tab) in state.tabs.enumerated() where idx < topButtons.count {
            let btn = topButtons[idx]
            btn.tag = idx
            let isCurrent = state.active == tab.key
            var config = UIButton.Configuration.plain()
            config.image = LollyTabIcons.image(for: tab.key, pointSize: 16)
            config.imagePlacement = .leading
            config.imagePadding = state.compactIconsOnly ? 0 : 6
            config.contentInsets = NSDirectionalEdgeInsets(
                top: 7,
                leading: state.compactIconsOnly ? 11 : 13,
                bottom: 7,
                trailing: state.compactIconsOnly ? 11 : 13
            )
            if !state.compactIconsOnly {
                var attr = AttributeContainer()
                attr.font = UIFont.systemFont(ofSize: 13.5, weight: isCurrent ? .semibold : .medium)
                config.attributedTitle = AttributedString(tab.label, attributes: attr)
            }
            config.baseForegroundColor = .label
            btn.configuration = config
            btn.accessibilityLabel = tab.label
            btn.accessibilityTraits = isCurrent ? [.button, .selected] : [.button]
        }

        let inset: CGFloat = 4
        let fitting = topStackView.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        let capsuleWidth = min(max(fitting.width + inset * 2, 64), max(slotRect.width, 64)).rounded()
        let capsuleHeight: CGFloat = min(max(slotRect.height, 38), 42).rounded()
        let capsuleX = (slotRect.midX - capsuleWidth * 0.5).rounded()
        let capsuleY = (slotRect.midY - capsuleHeight * 0.5).rounded()

        topContainerView.frame = CGRect(x: capsuleX, y: capsuleY, width: capsuleWidth, height: capsuleHeight)
        topCapsuleGlassView.frame = topContainerView.bounds
        topCapsuleGlassView.layer.cornerRadius = capsuleHeight * 0.5
        topStackView.frame = CGRect(
            x: inset,
            y: inset,
            width: capsuleWidth - inset * 2,
            height: capsuleHeight - inset * 2
        )
        topStackView.layoutIfNeeded()

        if let activeKey = state.active,
           let activeIdx = state.tabs.firstIndex(where: { $0.key == activeKey }),
           activeIdx < topButtons.count {
            let targetBtn = topButtons[activeIdx]
            let targetFrame = targetBtn.frame.offsetBy(dx: inset, dy: inset)
            topSelectionLensView.layer.cornerRadius = targetFrame.height * 0.5
            let shouldAnimate =
                !topContainerView.isHidden &&
                !topSelectionLensView.isHidden &&
                lastTopActiveKey != nil &&
                lastTopActiveKey != activeKey &&
                !UIAccessibility.isReduceMotionEnabled
            topSelectionLensView.isHidden = false
            if shouldAnimate {
                UIView.animate(springDuration: 0.24, bounce: 0.08) {
                    self.topSelectionLensView.frame = targetFrame
                }
            } else {
                topSelectionLensView.frame = targetFrame
            }
            lastTopActiveKey = activeKey
        } else {
            topSelectionLensView.isHidden = true
            lastTopActiveKey = nil
        }

        topContainerView.isHidden = false
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        let idx = item.tag
        guard idx >= 0, idx < currentKeys.count else { return }
        selectionFeedback.selectionChanged()
        notifyWebSelection(currentKeys[idx])
    }

    @objc private func onTopButtonTapped(_ sender: UIButton) {
        let idx = sender.tag
        guard idx >= 0, idx < currentKeys.count else { return }
        selectionFeedback.selectionChanged()
        notifyWebSelection(currentKeys[idx])
    }

    private func notifyWebSelection(_ key: LollyTabKey) {
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.select('\(key.rawValue)')"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

@MainActor
private var globalOverlayView: LollyLiquidGlassOverlayView?

@MainActor
private func lockViewportZoom(on webView: WKWebView) {
    let scrollView = webView.scrollView
    scrollView.minimumZoomScale = 1.0
    scrollView.maximumZoomScale = 1.0
    scrollView.bouncesZoom = false
    scrollView.pinchGestureRecognizer?.isEnabled = false
}

@MainActor
private func ensureOverlay(for webView: WKWebView) -> LollyLiquidGlassOverlayView? {
    lockViewportZoom(on: webView)
    guard let host = webView.superview else { return nil }
    if let existing = globalOverlayView {
        existing.webView = webView
        if existing.superview !== host {
            existing.removeFromSuperview()
            existing.frame = host.bounds
            host.insertSubview(existing, aboveSubview: webView)
        }
        return existing
    }
    let created = LollyLiquidGlassOverlayView(frame: host.bounds)
    created.webView = webView
    host.insertSubview(created, aboveSubview: webView)
    globalOverlayView = created
    return created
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
    let runSync = { @MainActor in
        let webView = Unmanaged<WKWebView>.fromOpaque(webViewPtr).takeUnretainedValue()
        ensureOverlay(for: webView)?.apply(state: state)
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
