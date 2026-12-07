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
}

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

/// Transparent content view for each `UITab` child controller so touches outside
/// the Liquid Glass tab bar and search bar pass straight down to `WKWebView`.
private final class LollyPassThroughContentView: UIView {}

/// Pass-through container view hosting the child `UITabBarController` above `WKWebView`.
@MainActor
private final class LollyLiquidGlassOverlayView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01 else { return nil }
        guard let hit = super.hitTest(point, with: event) else { return nil }
        if hit === self || hit is LollyPassThroughContentView {
            return nil
        }
        var cur: UIView? = hit
        while let view = cur {
            if view === self {
                break
            }
            if view is UITabBar || view is UISearchBar || view is UITextField {
                return hit
            }
            // Match compact floating Liquid Glass bar chrome on iPhone and iPad
            // while excluding full-screen container or dimming views.
            if view.bounds.height > 0 && view.bounds.height <= 160 {
                let cls = NSStringFromClass(type(of: view))
                if cls.contains("TabBar")
                    || cls.contains("FloatingTab")
                    || cls.contains("TabContainer")
                    || cls.contains("SearchBar")
                {
                    return hit
                }
            }
            cur = view.superview
        }
        return nil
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
    private let tabBarController: UITabBarController
    private let searchController: UISearchController
    private let searchNavigationController: UINavigationController

    private var browseTabsByKey: [LollyTabKey: UITab] = [:]
    private var orderedKeys: [LollyTabKey] = []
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

        self.tabBarController = UITabBarController(tabs: [])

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

        tabBarController.mode = .tabBar
        tabBarController.tabBarMinimizeBehavior = .never
        tabBarController.delegate = self
        tabBarController.view.backgroundColor = .clear
        tabBarController.view.isOpaque = false
        tabBarController.view.frame = overlayView.bounds
        tabBarController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlayView.addSubview(tabBarController.view)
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
        } else if overlayView.frame != hostView.bounds {
            overlayView.frame = hostView.bounds
            updateSearchTopGuardMask()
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
        let maskLayer = (overlayView.layer.mask as? CAShapeLayer) ?? CAShapeLayer()
        maskLayer.frame = bounds
        maskLayer.path = CGPath(rect: allowedRect, transform: nil)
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

    func apply(state: LollyNativeViewTabsState) {
        currentPlacement = state.placement
        updateSearchTopGuardMask()

        guard state.visible, !state.tabs.isEmpty else {
            dismissNativeSearchIfActive(clearWebQuery: false)
            tabBarController.setTabBarHidden(true, animated: false)
            overlayView.isHidden = true
            return
        }

        isApplyingFromWeb = true
        defer { isApplyingFromWeb = false }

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
        let inactiveColor = highContrastInactiveColor(from: state.colors?.inactive, dark: state.dark)

        tabBarController.tabBar.tintColor = accentColor
        tabBarController.tabBar.unselectedItemTintColor = inactiveColor
        searchController.searchBar.tintColor = accentColor
        searchController.searchBar.searchTextField.tintColor = accentColor

        overlayView.isHidden = false
        if tabBarController.isTabBarHidden {
            tabBarController.setTabBarHidden(false, animated: false)
        }

        let wantSearchTab = state.searchVisible ?? true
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

        let webQuery = state.searchQuery ?? ""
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
            // On iPad / regular top placement, summon Lolly's centered Spotlight
            // modal palette directly while keeping the active browse tab selected.
            if currentPlacement == .top || tabBarController.traitCollection.horizontalSizeClass == .regular {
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

    private func notifyWebOpenSearch() {
        let js = "window.__lollyNativeTabs&&window.__lollyNativeTabs.openSearch()"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

@MainActor
private var globalCoordinator: LollyLiquidGlassCoordinator?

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
    lockViewportZoom(on: webView)
    guard let host = webView.superview else { return nil }
    if let existing = globalCoordinator {
        existing.attachIfNeeded(to: host, above: webView)
        return existing
    }
    let created = LollyLiquidGlassCoordinator(frame: host.bounds)
    created.attachIfNeeded(to: host, above: webView)
    globalCoordinator = created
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
