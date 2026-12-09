// SPDX-License-Identifier: MPL-2.0
//! Native Apple Liquid Glass main view tabs for the macOS app (macOS 26+).
//!
//! When AppKit provides `NSGlassEffectView` (macOS 26 Tahoe and newer), the main
//! window stamps `html[data-native-view-tabs="mac"]` before first paint and
//! mounts a real `NSGlassEffectView` capsule hosting an `NSSegmentedControl`
//! (`NSControlBorderShapeCapsule`, `NSSegmentedControlRoleTabs`) over the web
//! topbar or narrow bottom-bar slot. Clicking a segment drives the web router
//! through `window.__lollyNativeTabs.select(...)`; route, language, theme,
//! feature-flag and modal changes push `desktop_sync_view_tabs` back here.
//!
//! Older macOS releases (13.5 through 15) lack `NSGlassEffectView`, skip the
//! attribute, and keep the HTML/CSS view toggle unchanged.

use serde::Deserialize;
use tauri::WebviewWindow;

/// Fixed allowlist of main browse view keys. Using an enum guarantees that
/// native-to-JS callbacks only ever emit one of these four static literals.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ViewTabKey {
    Tools,
    Utilities,
    Catalog,
    Projects,
}

impl ViewTabKey {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Tools => "tools",
            Self::Utilities => "utilities",
            Self::Catalog => "catalog",
            Self::Projects => "projects",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Placement {
    Top,
    Bottom,
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabItem {
    pub key: ViewTabKey,
    pub label: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabSlot {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabColors {
    pub accent: [f64; 3],
    pub fill: [f64; 3],
    pub inactive: [f64; 3],
    pub surface: [f64; 3],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TopActionKey {
    Search,
    Sort,
    History,
    Workspace,
    Threads,
    Profile,
}

impl TopActionKey {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Search => "search",
            Self::Sort => "sort",
            Self::History => "history",
            Self::Workspace => "workspace",
            Self::Threads => "threads",
            Self::Profile => "profile",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopActionItem {
    pub key: TopActionKey,
    pub label: String,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub badge: Option<String>,
    #[serde(default)]
    pub dot: bool,
    #[serde(default)]
    pub expanded: bool,
    pub slot: ViewTabSlot,
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeViewTabsState {
    pub visible: bool,
    pub placement: Placement,
    pub active: Option<ViewTabKey>,
    #[serde(default)]
    pub compact_icons_only: bool,
    #[serde(default)]
    pub rtl: bool,
    #[serde(default)]
    pub dark: bool,
    #[serde(default)]
    pub reduced_transparency: bool,
    #[serde(default)]
    pub tabs: Vec<ViewTabItem>,
    pub slot: Option<ViewTabSlot>,
    #[serde(default)]
    pub colors: Option<ViewTabColors>,
    #[serde(default)]
    pub actions: Vec<TopActionItem>,
}

/// Initialization script injected when the running macOS system offers `NSGlassEffectView`.
#[cfg(target_os = "macos")]
pub const VIEW_TABS_FLAG: &str = "(function(){var s=function(){document.documentElement.setAttribute('data-native-view-tabs','mac')};\
if(document.documentElement){s();return}\
new MutationObserver(function(_,o){if(document.documentElement){s();o.disconnect()}}).observe(document,{childList:true})})();";

/// True when the running OS provides AppKit's real `NSGlassEffectView` (macOS 26+).
pub fn liquid_glass_supported() -> bool {
    #[cfg(target_os = "macos")]
    {
        objc2::runtime::AnyClass::get(c"NSGlassEffectView").is_some()
    }
    #[cfg(not(target_os = "macos"))]
    {
        false
    }
}

/// Clamp and center the native Liquid Glass capsule inside the measured web slot,
/// staying clear of macOS window buttons on the left and any native top-right
/// action buttons on the right.
pub fn compute_glass_frame(
    slot: ViewTabSlot,
    placement: Placement,
    content_width: f64,
    content_height: f64,
    content_flipped: bool,
    fitting_width: f64,
    fitting_height: f64,
    actions_min_x: Option<f64>,
) -> Option<(f64, f64, f64, f64)> {
    if !slot.x.is_finite()
        || !slot.y.is_finite()
        || !slot.width.is_finite()
        || !slot.height.is_finite()
        || !content_width.is_finite()
        || !content_height.is_finite()
        || slot.width <= 0.0
        || slot.height <= 0.0
        || content_width <= 0.0
        || content_height <= 0.0
    {
        return None;
    }

    let pad_x = 12.0;
    let pad_y = 12.0;
    let platform_min_left = match placement {
        // Stay clear of the macOS window buttons in the unified title bar.
        Placement::Top => 84.0,
        Placement::Bottom => 8.0,
    };
    let min_left = slot.x.max(platform_min_left);
    let slot_right = slot.x + slot.width;
    let actions_bound = match (placement, actions_min_x) {
        (Placement::Top, Some(ax)) if ax.is_finite() => ax - 10.0,
        _ => content_width - 8.0,
    };
    let max_right = slot_right
        .min(actions_bound)
        .min(content_width - 8.0);
    if max_right - min_left < 48.0 {
        return None;
    }
    let max_width = max_right - min_left;
    let glass_w = (fitting_width + pad_x).clamp(48.0, max_width).round();
    let max_h = slot.height.clamp(40.0, 52.0);
    let glass_h = (fitting_height + pad_y).clamp(40.0, max_h).round();

    let center_x = slot.x + slot.width * 0.5;
    let mut left = (center_x - glass_w * 0.5).round();
    if left < min_left {
        left = min_left;
    }
    if left + glass_w > max_right {
        left = (max_right - glass_w).max(min_left);
    }

    let center_y = slot.y + slot.height * 0.5;
    let top = (center_y - glass_h * 0.5)
        .clamp(4.0, (content_height - glass_h - 4.0).max(4.0))
        .round();
    let ns_y = if content_flipped {
        top
    } else {
        (content_height - top - glass_h).round()
    };

    Some((left, ns_y, glass_w, glass_h))
}

/// Convert a measured top-right action button DOM slot into an AppKit contentView frame.
pub fn compute_action_frame(
    slot: ViewTabSlot,
    content_width: f64,
    content_height: f64,
    content_flipped: bool,
) -> Option<(f64, f64, f64, f64)> {
    if !slot.x.is_finite()
        || !slot.y.is_finite()
        || !slot.width.is_finite()
        || !slot.height.is_finite()
        || !content_width.is_finite()
        || !content_height.is_finite()
        || slot.width <= 0.0
        || slot.height <= 0.0
        || content_width <= 0.0
        || content_height <= 0.0
    {
        return None;
    }
    let w = slot.width.clamp(28.0, content_width).round();
    let h = slot.height.clamp(28.0, 56.0).round();
    let x = slot.x.clamp(4.0, (content_width - w - 4.0).max(4.0)).round();
    let top = slot.y.clamp(2.0, (content_height - h - 2.0).max(2.0)).round();
    let ns_y = if content_flipped {
        top
    } else {
        (content_height - top - h).round()
    };
    Some((x, ns_y, w, h))
}

#[tauri::command]
pub fn desktop_sync_view_tabs(
    window: WebviewWindow,
    state: NativeViewTabsState,
) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        if !liquid_glass_supported() {
            return Ok(());
        }
        let target = window.clone();
        window
            .run_on_main_thread(move || macos::sync(&target, state))
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (window, state);
        Ok(())
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use std::ffi::CStr;
    use std::sync::{Mutex, OnceLock};

    use objc2::encode::{Encode, Encoding};
    use objc2::runtime::{AnyClass, AnyObject, Bool, Imp, Sel};
    use objc2::{msg_send, sel};
    use objc2_foundation::NSString;
    use tauri::{Manager, WebviewWindow};

    use super::{
        compute_action_frame, compute_glass_frame, NativeViewTabsState, Placement, TopActionItem,
        TopActionKey, ViewTabColors, ViewTabKey,
    };

    #[repr(C)]
    #[derive(Clone, Copy, Debug)]
    struct Point {
        x: f64,
        y: f64,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Debug)]
    struct Size {
        width: f64,
        height: f64,
    }

    #[repr(C)]
    #[derive(Clone, Copy, Debug)]
    struct Rect {
        origin: Point,
        size: Size,
    }

    unsafe impl Encode for Point {
        const ENCODING: Encoding = Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for Size {
        const ENCODING: Encoding = Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]);
    }
    unsafe impl Encode for Rect {
        const ENCODING: Encoding = Encoding::Struct("CGRect", &[Point::ENCODING, Size::ENCODING]);
    }

    struct MountedBar {
        glass_ptr: usize,
        seg_ptr: usize,
        keys: Vec<ViewTabKey>,
    }

    struct MountedAction {
        glass_ptr: usize,
        btn_ptr: usize,
        key: TopActionKey,
    }

    static APP_HANDLE: OnceLock<tauri::AppHandle> = OnceLock::new();
    static BAR: Mutex<Option<MountedBar>> = Mutex::new(None);
    static ACTIONS: Mutex<Vec<MountedAction>> = Mutex::new(Vec::new());
    static TARGET_PTR: OnceLock<usize> = OnceLock::new();

    const MAX_TABS: usize = 6;
    const MAX_ACTIONS: usize = 8;
    const MAX_LABEL_CHARS: usize = 64;

    extern "C-unwind" fn on_action_clicked(_this: &AnyObject, _cmd: Sel, sender: *mut AnyObject) {
        if sender.is_null() {
            return;
        }
        let needle = sender as usize;
        let chosen = ACTIONS
            .lock()
            .ok()
            .and_then(|list| list.iter().find(|item| item.btn_ptr == needle).map(|item| item.key));
        let (Some(key), Some(app)) = (chosen, APP_HANDLE.get()) else {
            return;
        };
        if let Some(webview) = app.get_webview_window("main") {
            let literal = key.as_str();
            let _ = webview.eval(format!(
                "window.__lollyNativeTabs&&window.__lollyNativeTabs.triggerAction('{literal}')"
            ));
        }
    }

    extern "C-unwind" fn on_segment_action(_this: &AnyObject, _cmd: Sel, sender: *mut AnyObject) {
        if sender.is_null() {
            return;
        }
        let selected: isize = unsafe { msg_send![&*sender, selectedSegment] };
        if selected < 0 {
            return;
        }
        let chosen = BAR
            .lock()
            .ok()
            .and_then(|g| g.as_ref().and_then(|b| b.keys.get(selected as usize).copied()));
        let (Some(key), Some(app)) = (chosen, APP_HANDLE.get()) else {
            return;
        };
        if let Some(webview) = app.get_webview_window("main") {
            let literal = key.as_str();
            let _ = webview.eval(format!(
                "window.__lollyNativeTabs&&window.__lollyNativeTabs.select('{literal}')"
            ));
        }
    }

    /// Vector template drawing implementation for `NSCustomImageRep` (15x15 pt).
    /// Note: `NSCustomImageRep` inherits from `NSImageRep : NSObject`, which does NOT
    /// implement `tag` / `setTag:`, so each of the four view icons binds its own draw selector.
    fn draw_tab_glyph(tag: isize) -> Bool {
        unsafe {
            let Some(color_cls) = AnyClass::get(c"NSColor") else {
                return Bool::NO;
            };
            let Some(path_cls) = AnyClass::get(c"NSBezierPath") else {
                return Bool::NO;
            };
            let black: *mut AnyObject = msg_send![color_cls, blackColor];
            let _: () = msg_send![black, setStroke];

            // Map 24x24 Lucide coordinates into a flipped-friendly 15x15 pt canvas.
            let scale = 15.0 / 24.0;
            let map = |x: f64, y: f64| -> Point {
                Point {
                    x: x * scale,
                    y: (24.0 - y) * scale,
                }
            };

            let new_path = || -> *mut AnyObject {
                let p: *mut AnyObject = msg_send![path_cls, bezierPath];
                let _: () = msg_send![p, setLineWidth: 1.85 * scale];
                let _: () = msg_send![p, setLineCapStyle: 1usize]; // NSRoundLineCapStyle
                let _: () = msg_send![p, setLineJoinStyle: 1usize]; // NSRoundLineJoinStyle
                p
            };

            match tag {
                // 0: Tools - Lolly's leaning lollipop (circle at (15,9) r=7, swirl, stick).
                0 => {
                    let head_rect = Rect {
                        origin: Point {
                            x: (15.0 - 7.0) * scale,
                            y: (24.0 - 9.0 - 7.0) * scale,
                        },
                        size: Size {
                            width: 14.0 * scale,
                            height: 14.0 * scale,
                        },
                    };
                    let head: *mut AnyObject =
                        msg_send![path_cls, bezierPathWithOvalInRect: head_rect];
                    let _: () = msg_send![head, setLineWidth: 1.85 * scale];
                    let _: () = msg_send![head, stroke];

                    let swirl = new_path();
                    let c1 = map(15.0, 9.0);
                    let _: () = msg_send![
                        swirl,
                        appendBezierPathWithArcWithCenter: c1,
                        radius: 3.6 * scale,
                        startAngle: 90.0f64,
                        endAngle: 270.0f64,
                        clockwise: false
                    ];
                    let c2 = map(15.0, 10.8);
                    let _: () = msg_send![
                        swirl,
                        appendBezierPathWithArcWithCenter: c2,
                        radius: 1.8 * scale,
                        startAngle: 270.0f64,
                        endAngle: 90.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![swirl, stroke];

                    let stick = new_path();
                    let _: () = msg_send![stick, moveToPoint: map(10.0, 14.0)];
                    let _: () = msg_send![stick, lineToPoint: map(3.0, 21.0)];
                    let _: () = msg_send![stick, stroke];
                }
                // 1: Utilities - lightning bolt (zap).
                1 => {
                    let bolt = new_path();
                    let pts = [
                        (13.2, 2.5),
                        (4.0, 13.5),
                        (11.2, 13.5),
                        (10.2, 21.5),
                        (20.0, 10.5),
                        (12.8, 10.5),
                    ];
                    let _: () = msg_send![bolt, moveToPoint: map(pts[0].0, pts[0].1)];
                    for &(x, y) in &pts[1..] {
                        let _: () = msg_send![bolt, lineToPoint: map(x, y)];
                    }
                    let _: () = msg_send![bolt, closePath];
                    let _: () = msg_send![bolt, stroke];
                }
                // 2: Assets - 2x2 rounded grid.
                2 => {
                    for &(gx, gy) in &[(3.0, 3.0), (14.0, 3.0), (14.0, 14.0), (3.0, 14.0)] {
                        let r = Rect {
                            origin: Point {
                                x: gx * scale,
                                y: (24.0 - gy - 7.0) * scale,
                            },
                            size: Size {
                                width: 7.0 * scale,
                                height: 7.0 * scale,
                            },
                        };
                        let tile: *mut AnyObject = msg_send![
                            path_cls,
                            bezierPathWithRoundedRect: r,
                            xRadius: 1.2 * scale,
                            yRadius: 1.2 * scale
                        ];
                        let _: () = msg_send![tile, setLineWidth: 1.85 * scale];
                        let _: () = msg_send![tile, stroke];
                    }
                }
                // 3: Projects - folder outline.
                3 => {
                    let folder = new_path();
                    let pts = [
                        (2.5, 6.0),
                        (2.5, 19.0),
                        (21.5, 19.0),
                        (21.5, 7.5),
                        (11.8, 7.5),
                        (9.5, 4.5),
                        (2.5, 4.5),
                    ];
                    let _: () = msg_send![folder, moveToPoint: map(pts[0].0, pts[0].1)];
                    for &(x, y) in &pts[1..] {
                        let _: () = msg_send![folder, lineToPoint: map(x, y)];
                    }
                    let _: () = msg_send![folder, closePath];
                    let _: () = msg_send![folder, stroke];
                }
                // 4: Search - magnifier lens + handle.
                4 => {
                    let lens_rect = Rect {
                        origin: Point {
                            x: 4.0 * scale,
                            y: (24.0 - 4.0 - 14.0) * scale,
                        },
                        size: Size {
                            width: 14.0 * scale,
                            height: 14.0 * scale,
                        },
                    };
                    let lens: *mut AnyObject =
                        msg_send![path_cls, bezierPathWithOvalInRect: lens_rect];
                    let _: () = msg_send![lens, setLineWidth: 1.85 * scale];
                    let _: () = msg_send![lens, stroke];
                    let handle = new_path();
                    let _: () = msg_send![handle, moveToPoint: map(16.2, 16.2)];
                    let _: () = msg_send![handle, lineToPoint: map(21.0, 21.0)];
                    let _: () = msg_send![handle, stroke];
                }
                // 5: Sort / View options - three horizontal filter lines.
                5 => {
                    let lines = new_path();
                    for &(x1, x2, y) in &[(3.0, 21.0, 6.0), (7.0, 17.0, 12.0), (10.0, 14.0, 18.0)] {
                        let _: () = msg_send![lines, moveToPoint: map(x1, y)];
                        let _: () = msg_send![lines, lineToPoint: map(x2, y)];
                    }
                    let _: () = msg_send![lines, stroke];
                }
                // 6: History - clock circle + hands.
                6 => {
                    let ring_rect = Rect {
                        origin: Point {
                            x: 3.5 * scale,
                            y: 3.5 * scale,
                        },
                        size: Size {
                            width: 17.0 * scale,
                            height: 17.0 * scale,
                        },
                    };
                    let ring: *mut AnyObject =
                        msg_send![path_cls, bezierPathWithOvalInRect: ring_rect];
                    let _: () = msg_send![ring, setLineWidth: 1.85 * scale];
                    let _: () = msg_send![ring, stroke];
                    let hands = new_path();
                    let _: () = msg_send![hands, moveToPoint: map(12.0, 7.5)];
                    let _: () = msg_send![hands, lineToPoint: map(12.0, 12.0)];
                    let _: () = msg_send![hands, lineToPoint: map(15.5, 14.2)];
                    let _: () = msg_send![hands, stroke];
                }
                // 7: Workspace - two people outline.
                7 => {
                    let head_rect = Rect {
                        origin: Point {
                            x: 5.5 * scale,
                            y: (24.0 - 4.0 - 7.0) * scale,
                        },
                        size: Size {
                            width: 7.0 * scale,
                            height: 7.0 * scale,
                        },
                    };
                    let head: *mut AnyObject =
                        msg_send![path_cls, bezierPathWithOvalInRect: head_rect];
                    let _: () = msg_send![head, setLineWidth: 1.85 * scale];
                    let _: () = msg_send![head, stroke];

                    let shoulders = new_path();
                    let _: () = msg_send![
                        shoulders,
                        appendBezierPathWithArcWithCenter: map(9.0, 20.0),
                        radius: 6.0 * scale,
                        startAngle: 0.0f64,
                        endAngle: 180.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![shoulders, stroke];

                    let peer = new_path();
                    let _: () = msg_send![
                        peer,
                        appendBezierPathWithArcWithCenter: map(16.5, 7.8),
                        radius: 3.0 * scale,
                        startAngle: 280.0f64,
                        endAngle: 80.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![peer, stroke];
                }
                // 8: Threads - message bubble outline.
                8 => {
                    let bubble = new_path();
                    let _: () = msg_send![
                        bubble,
                        appendBezierPathWithArcWithCenter: map(12.0, 11.5),
                        radius: 8.0 * scale,
                        startAngle: 235.0f64,
                        endAngle: 205.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![bubble, lineToPoint: map(4.0, 20.0)];
                    let _: () = msg_send![bubble, closePath];
                    let _: () = msg_send![bubble, stroke];
                }
                // 9: Profile - Lolly swirl mark inside circle.
                _ => {
                    let outer_rect = Rect {
                        origin: Point {
                            x: 3.5 * scale,
                            y: 3.5 * scale,
                        },
                        size: Size {
                            width: 17.0 * scale,
                            height: 17.0 * scale,
                        },
                    };
                    let outer: *mut AnyObject =
                        msg_send![path_cls, bezierPathWithOvalInRect: outer_rect];
                    let _: () = msg_send![outer, setLineWidth: 1.85 * scale];
                    let _: () = msg_send![outer, stroke];

                    let swirl = new_path();
                    let _: () = msg_send![
                        swirl,
                        appendBezierPathWithArcWithCenter: map(12.0, 12.0),
                        radius: 4.4 * scale,
                        startAngle: 90.0f64,
                        endAngle: 270.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![
                        swirl,
                        appendBezierPathWithArcWithCenter: map(12.0, 14.2),
                        radius: 2.2 * scale,
                        startAngle: 270.0f64,
                        endAngle: 90.0f64,
                        clockwise: false
                    ];
                    let _: () = msg_send![swirl, stroke];
                }
            }
        }
        Bool::YES
    }

    extern "C-unwind" fn draw_tab_tools(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(0) }
    }
    extern "C-unwind" fn draw_tab_utilities(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(1) }
    }
    extern "C-unwind" fn draw_tab_catalog(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(2) }
    }
    extern "C-unwind" fn draw_tab_projects(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(3) }
    }
    extern "C-unwind" fn draw_act_search(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(4) }
    }
    extern "C-unwind" fn draw_act_sort(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(5) }
    }
    extern "C-unwind" fn draw_act_history(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(6) }
    }
    extern "C-unwind" fn draw_act_workspace(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(7) }
    }
    extern "C-unwind" fn draw_act_threads(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(8) }
    }
    extern "C-unwind" fn draw_act_profile(_this: &AnyObject, _cmd: Sel, rep: *mut AnyObject) -> Bool {
        if rep.is_null() { Bool::NO } else { draw_tab_glyph(9) }
    }

    fn ensure_target() -> Option<*mut AnyObject> {
        if let Some(&ptr) = TARGET_PTR.get() {
            return Some(ptr as *mut AnyObject);
        }
        unsafe {
            let superclass = AnyClass::get(c"NSObject")?;
            let cls_name = CStr::from_bytes_with_nul(b"LollyMacLiquidGlassTabsTarget\0").ok()?;
            let cls = if let Some(existing) = AnyClass::get(cls_name) {
                existing as *const AnyClass as *mut AnyClass
            } else {
                let pair = objc2::ffi::objc_allocateClassPair(
                    superclass as *const AnyClass,
                    cls_name.as_ptr(),
                    0,
                );
                if pair.is_null() {
                    return None;
                }
                objc2::ffi::class_addMethod(
                    pair,
                    sel!(lollySegmentChanged:),
                    std::mem::transmute::<
                        extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject),
                        Imp,
                    >(on_segment_action),
                    c"v@:@".as_ptr(),
                );
                objc2::ffi::class_addMethod(
                    pair,
                    sel!(lollyActionClicked:),
                    std::mem::transmute::<
                        extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject),
                        Imp,
                    >(on_action_clicked),
                    c"v@:@".as_ptr(),
                );
                for (selector, func) in [
                    (
                        sel!(lollyDrawTabTools:),
                        draw_tab_tools as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawTabUtilities:),
                        draw_tab_utilities as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawTabCatalog:),
                        draw_tab_catalog as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawTabProjects:),
                        draw_tab_projects as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActSearch:),
                        draw_act_search as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActSort:),
                        draw_act_sort as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActHistory:),
                        draw_act_history as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActWorkspace:),
                        draw_act_workspace as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActThreads:),
                        draw_act_threads as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                    (
                        sel!(lollyDrawActProfile:),
                        draw_act_profile as extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                    ),
                ] {
                    objc2::ffi::class_addMethod(
                        pair,
                        selector,
                        std::mem::transmute::<
                            extern "C-unwind" fn(&AnyObject, Sel, *mut AnyObject) -> Bool,
                            Imp,
                        >(func),
                        c"B@:@".as_ptr(),
                    );
                }
                objc2::ffi::objc_registerClassPair(pair);
                pair
            };
            let obj: *mut AnyObject = msg_send![&*cls, new];
            if obj.is_null() {
                return None;
            }
            let _ = TARGET_PTR.set(obj as usize);
            Some(obj)
        }
    }

    unsafe fn make_template_icon(key: ViewTabKey, target: *mut AnyObject) -> Option<*mut AnyObject> {
        let img_cls = AnyClass::get(c"NSImage")?;
        let rep_cls = AnyClass::get(c"NSCustomImageRep")?;
        let size = Size {
            width: 15.0,
            height: 15.0,
        };
        let draw_sel = match key {
            ViewTabKey::Tools => sel!(lollyDrawTabTools:),
            ViewTabKey::Utilities => sel!(lollyDrawTabUtilities:),
            ViewTabKey::Catalog => sel!(lollyDrawTabCatalog:),
            ViewTabKey::Projects => sel!(lollyDrawTabProjects:),
        };
        let rep_alloc: *mut AnyObject = msg_send![rep_cls, alloc];
        let rep: *mut AnyObject = msg_send![
            rep_alloc,
            initWithDrawSelector: draw_sel,
            delegate: target
        ];
        if rep.is_null() {
            return None;
        }
        let _: () = msg_send![rep, setSize: size];

        let img_alloc: *mut AnyObject = msg_send![img_cls, alloc];
        let img: *mut AnyObject = msg_send![img_alloc, initWithSize: size];
        if img.is_null() {
            return None;
        }
        let _: () = msg_send![img, addRepresentation: rep];
        let _: () = msg_send![img, setTemplate: true];
        Some(img)
    }

    unsafe fn make_action_icon(key: TopActionKey, target: *mut AnyObject) -> Option<*mut AnyObject> {
        let img_cls = AnyClass::get(c"NSImage")?;
        let rep_cls = AnyClass::get(c"NSCustomImageRep")?;
        let size = Size {
            width: 16.0,
            height: 16.0,
        };
        // Explicit draw selectors per action icon: NEVER call setTag: on NSCustomImageRep.
        let draw_sel = match key {
            TopActionKey::Search => sel!(lollyDrawActSearch:),
            TopActionKey::Sort => sel!(lollyDrawActSort:),
            TopActionKey::History => sel!(lollyDrawActHistory:),
            TopActionKey::Workspace => sel!(lollyDrawActWorkspace:),
            TopActionKey::Threads => sel!(lollyDrawActThreads:),
            TopActionKey::Profile => sel!(lollyDrawActProfile:),
        };
        let rep_alloc: *mut AnyObject = msg_send![rep_cls, alloc];
        let rep: *mut AnyObject = msg_send![
            rep_alloc,
            initWithDrawSelector: draw_sel,
            delegate: target
        ];
        if rep.is_null() {
            return None;
        }
        let _: () = msg_send![rep, setSize: size];

        let img_alloc: *mut AnyObject = msg_send![img_cls, alloc];
        let img: *mut AnyObject = msg_send![img_alloc, initWithSize: size];
        if img.is_null() {
            return None;
        }
        let _: () = msg_send![img, addRepresentation: rep];
        let _: () = msg_send![img, setTemplate: true];
        Some(img)
    }

    unsafe fn sync_top_actions(
        content_view: *mut AnyObject,
        glass_cls: &AnyClass,
        target: *mut AnyObject,
        actions: &[TopActionItem],
        dark: bool,
        colors: Option<ViewTabColors>,
    ) {
        let Some(btn_cls) = AnyClass::get(c"NSButton") else {
            return;
        };
        let Ok(mut pool) = ACTIONS.lock() else {
            return;
        };
        let bounds: Rect = msg_send![content_view, bounds];
        let flipped: Bool = msg_send![content_view, isFlipped];
        let capped: Vec<&TopActionItem> = actions.iter().take(MAX_ACTIONS).collect();

        let all_keys = [
            TopActionKey::Search,
            TopActionKey::Sort,
            TopActionKey::History,
            TopActionKey::Workspace,
            TopActionKey::Threads,
            TopActionKey::Profile,
        ];
        if pool.is_empty() {
            for &fixed_key in &all_keys {
                let zero = Rect {
                    origin: Point { x: 0.0, y: 0.0 },
                    size: Size {
                        width: 40.0,
                        height: 40.0,
                    },
                };
                let g_alloc: *mut AnyObject = msg_send![glass_cls, alloc];
                let g: *mut AnyObject = msg_send![g_alloc, initWithFrame: zero];
                if g.is_null() {
                    break;
                }
                let _: () = msg_send![g, setStyle: 0isize];
                let _: () = msg_send![g, setHidden: true];
                let can_interactive: Bool =
                    msg_send![g, respondsToSelector: sel!(setEffectIsInteractive:)];
                if can_interactive.as_bool() {
                    let _: () = msg_send![g, setEffectIsInteractive: true];
                }

                let b_alloc: *mut AnyObject = msg_send![btn_cls, alloc];
                let b: *mut AnyObject = msg_send![b_alloc, initWithFrame: zero];
                if b.is_null() {
                    break;
                }
                let _: () = msg_send![b, setBordered: false];
                let _: () = msg_send![b, setTarget: target];
                let _: () = msg_send![b, setAction: sel!(lollyActionClicked:)];
                let _: () = msg_send![g, setContentView: b];
                let _: () = msg_send![
                    content_view,
                    addSubview: g,
                    positioned: 1isize,
                    relativeTo: std::ptr::null_mut::<AnyObject>()
                ];
                pool.push(MountedAction {
                    glass_ptr: g as usize,
                    btn_ptr: b as usize,
                    key: fixed_key,
                });
            }
        }

        for mounted in pool.iter_mut() {
            let g = mounted.glass_ptr as *mut AnyObject;
            let b = mounted.btn_ptr as *mut AnyObject;
            let Some(item) = capped.iter().copied().find(|a| a.key == mounted.key) else {
                let _: () = msg_send![g, setHidden: true];
                continue;
            };
            let Some((fx, fy, fw, fh)) = compute_action_frame(
                item.slot,
                bounds.size.width,
                bounds.size.height,
                flipped.as_bool(),
            ) else {
                let _: () = msg_send![g, setHidden: true];
                continue;
            };

            let superview: *mut AnyObject = msg_send![g, superview];
            if superview != content_view {
                let _: () = msg_send![
                    content_view,
                    addSubview: g,
                    positioned: 1isize,
                    relativeTo: std::ptr::null_mut::<AnyObject>()
                ];
            }
            mounted.key = item.key;
            apply_appearance(g, dark);

            if let (Some(pal), Some(color_cls)) = (colors, AnyClass::get(c"NSColor")) {
                let clamp01 = |v: f64| if v.is_finite() { v.clamp(0.0, 1.0) } else { 0.0 };
                let fg = if item.expanded || item.dot {
                    pal.accent
                } else {
                    pal.inactive
                };
                let fg_color: *mut AnyObject = msg_send![
                    color_cls,
                    colorWithSRGBRed: clamp01(fg[0]),
                    green: clamp01(fg[1]),
                    blue: clamp01(fg[2]),
                    alpha: 1.0f64
                ];
                if !fg_color.is_null() {
                    let can_tint: Bool =
                        msg_send![b, respondsToSelector: sel!(setContentTintColor:)];
                    if can_tint.as_bool() {
                        let _: () = msg_send![b, setContentTintColor: fg_color];
                    }
                }
                let tint_rgb = if item.expanded { pal.accent } else { pal.surface };
                let glass_alpha = if item.expanded {
                    if dark { 0.24 } else { 0.16 }
                } else if dark {
                    0.18
                } else {
                    0.11
                };
                let glass_tint: *mut AnyObject = msg_send![
                    color_cls,
                    colorWithSRGBRed: clamp01(tint_rgb[0]),
                    green: clamp01(tint_rgb[1]),
                    blue: clamp01(tint_rgb[2]),
                    alpha: glass_alpha
                ];
                if !glass_tint.is_null() {
                    let can_glass_tint: Bool =
                        msg_send![g, respondsToSelector: sel!(setTintColor:)];
                    if can_glass_tint.as_bool() {
                        let _: () = msg_send![g, setTintColor: glass_tint];
                    }
                }
            }

            let clean_label: String = item.label.chars().take(MAX_LABEL_CHARS).collect();
            let tooltip = NSString::from_str(&clean_label);
            let _: () = msg_send![b, setToolTip: &*tooltip];

            let mut parts: Vec<String> = Vec::new();
            if let Some(title) = item.title.as_deref() {
                let trimmed = title.trim();
                if !trimmed.is_empty() && fw > fh + 12.0 {
                    parts.push(trimmed.chars().take(24).collect());
                }
            }
            if let Some(badge) = item.badge.as_deref() {
                let trimmed = badge.trim();
                if !trimmed.is_empty() {
                    parts.push(trimmed.chars().take(8).collect());
                }
            }
            let display_text = parts.join(" ");
            let ns_title = NSString::from_str(&display_text);
            let _: () = msg_send![b, setTitle: &*ns_title];

            if let Some(icon) = make_action_icon(item.key, target) {
                let _: () = msg_send![b, setImage: icon];
                // NSImageOnly = 1, NSImageLeft = 2
                let img_pos: usize = if display_text.is_empty() { 1 } else { 2 };
                let _: () = msg_send![b, setImagePosition: img_pos];
            }

            let frame = Rect {
                origin: Point { x: fx, y: fy },
                size: Size {
                    width: fw,
                    height: fh,
                },
            };
            let _: () = msg_send![g, setFrame: frame];
            let inner = Rect {
                origin: Point { x: 0.0, y: 0.0 },
                size: Size {
                    width: fw,
                    height: fh,
                },
            };
            let _: () = msg_send![b, setFrame: inner];
            let _: () = msg_send![g, setCornerRadius: fh * 0.5];
            // NSViewMinXMargin (1) + top vertical pin (8 when unflipped, 32 when flipped)
            let v_mask: usize = if flipped.as_bool() { 32 } else { 8 };
            let _: () = msg_send![g, setAutoresizingMask: 1usize | v_mask];
            let _: () = msg_send![g, setHidden: false];
        }
    }

    unsafe fn apply_appearance(glass: *mut AnyObject, dark: bool) {
        let Some(app_cls) = AnyClass::get(c"NSAppearance") else {
            return;
        };
        let name = if dark {
            NSString::from_str("NSAppearanceNameDarkAqua")
        } else {
            NSString::from_str("NSAppearanceNameAqua")
        };
        let appearance: *mut AnyObject = msg_send![app_cls, appearanceNamed: &*name];
        if !appearance.is_null() {
            let _: () = msg_send![glass, setAppearance: appearance];
        }
    }

    pub fn sync(window: &WebviewWindow, state: NativeViewTabsState) {
        let _ = APP_HANDLE.set(window.app_handle().clone());
        let Ok(win_ptr) = window.ns_window() else {
            return;
        };
        if win_ptr.is_null() {
            return;
        }

        unsafe {
            let ns_window = win_ptr as *mut AnyObject;
            let content_view: *mut AnyObject = msg_send![ns_window, contentView];
            if content_view.is_null() {
                return;
            }
            let Some(glass_cls) = AnyClass::get(c"NSGlassEffectView") else {
                return;
            };
            let Some(seg_cls) = AnyClass::get(c"NSSegmentedControl") else {
                return;
            };
            let Some(target) = ensure_target() else {
                return;
            };

            sync_top_actions(
                content_view,
                glass_cls,
                target,
                &state.actions,
                state.dark,
                state.colors,
            );

            let mut guard = match BAR.lock() {
                Ok(g) => g,
                Err(_) => return,
            };

            // Hide when the active route has no main view tabs, a modal is open, or no slot exists.
            let Some(slot) = state.slot.filter(|_| state.visible && !state.tabs.is_empty()) else {
                if let Some(bar) = guard.as_ref() {
                    let glass = bar.glass_ptr as *mut AnyObject;
                    let _: () = msg_send![glass, setHidden: true];
                }
                return;
            };

            let (glass, seg) = if let Some(existing) = guard.as_ref() {
                let g = existing.glass_ptr as *mut AnyObject;
                let s = existing.seg_ptr as *mut AnyObject;
                // Re-attach if the window ever rebuilt its contentView.
                let superview: *mut AnyObject = msg_send![g, superview];
                if superview != content_view {
                    let _: () = msg_send![
                        content_view,
                        addSubview: g,
                        positioned: 1isize, // NSWindowAbove
                        relativeTo: std::ptr::null_mut::<AnyObject>()
                    ];
                }
                (g, s)
            } else {
                let zero = Rect {
                    origin: Point { x: 0.0, y: 0.0 },
                    size: Size {
                        width: 200.0,
                        height: 36.0,
                    },
                };
                let g_alloc: *mut AnyObject = msg_send![glass_cls, alloc];
                let g: *mut AnyObject = msg_send![g_alloc, initWithFrame: zero];
                if g.is_null() {
                    return;
                }
                // NSGlassEffectViewStyleRegular = 0
                let _: () = msg_send![g, setStyle: 0isize];
                let can_interactive: Bool =
                    msg_send![g, respondsToSelector: sel!(setEffectIsInteractive:)];
                if can_interactive.as_bool() {
                    let _: () = msg_send![g, setEffectIsInteractive: true];
                }

                let s_alloc: *mut AnyObject = msg_send![seg_cls, alloc];
                let s: *mut AnyObject = msg_send![s_alloc, initWithFrame: zero];
                if s.is_null() {
                    return;
                }
                // NSSegmentSwitchTrackingSelectOne = 0, NSSegmentDistributionFit = 0, NSControlSizeLarge = 3
                let _: () = msg_send![s, setTrackingMode: 0usize];
                let _: () = msg_send![s, setSegmentDistribution: 0isize];
                let _: () = msg_send![s, setControlSize: 3usize];
                let can_shape: Bool = msg_send![s, respondsToSelector: sel!(setBorderShape:)];
                if can_shape.as_bool() {
                    // NSControlBorderShapeCapsule = 1
                    let _: () = msg_send![s, setBorderShape: 1isize];
                }
                let can_role: Bool = msg_send![s, respondsToSelector: sel!(setRole:)];
                if can_role.as_bool() {
                    // NSSegmentedControlRoleTabs = 1
                    let _: () = msg_send![s, setRole: 1isize];
                }
                let _: () = msg_send![s, setTarget: target];
                let _: () = msg_send![s, setAction: sel!(lollySegmentChanged:)];

                let _: () = msg_send![g, setContentView: s];
                let _: () = msg_send![
                    content_view,
                    addSubview: g,
                    positioned: 1isize, // NSWindowAbove
                    relativeTo: std::ptr::null_mut::<AnyObject>()
                ];

                *guard = Some(MountedBar {
                    glass_ptr: g as usize,
                    seg_ptr: s as usize,
                    keys: Vec::new(),
                });
                (g, s)
            };

            apply_appearance(glass, state.dark);

            // Apply live Lolly design-system colours to the active tab glyph/label
            // and the AppKit Liquid Glass surface while preserving macOS 26's
            // official Liquid Glass active segment lens (never override
            // selectedSegmentBezelColor with a flat bezel).
            if let (Some(colors), Some(color_cls)) = (state.colors, AnyClass::get(c"NSColor")) {
                let clamp01 = |v: f64| if v.is_finite() { v.clamp(0.0, 1.0) } else { 0.0 };
                let accent_color: *mut AnyObject = msg_send![
                    color_cls,
                    colorWithSRGBRed: clamp01(colors.accent[0]),
                    green: clamp01(colors.accent[1]),
                    blue: clamp01(colors.accent[2]),
                    alpha: 1.0f64
                ];
                if !accent_color.is_null() {
                    let can_tint: Bool =
                        msg_send![seg, respondsToSelector: sel!(setContentTintColor:)];
                    if can_tint.as_bool() {
                        let _: () = msg_send![seg, setContentTintColor: accent_color];
                    }
                }
                let glass_alpha = if state.dark { 0.18 } else { 0.11 };
                let glass_tint: *mut AnyObject = msg_send![
                    color_cls,
                    colorWithSRGBRed: clamp01(colors.surface[0]),
                    green: clamp01(colors.surface[1]),
                    blue: clamp01(colors.surface[2]),
                    alpha: glass_alpha
                ];
                if !glass_tint.is_null() {
                    let can_glass_tint: Bool =
                        msg_send![glass, respondsToSelector: sel!(setTintColor:)];
                    if can_glass_tint.as_bool() {
                        let _: () = msg_send![glass, setTintColor: glass_tint];
                    }
                }
            }

            // Clear style vs Regular style when reduced transparency is requested.
            let style: isize = if state.reduced_transparency { 0 } else { 0 };
            let _: () = msg_send![glass, setStyle: style];

            // NSUserInterfaceLayoutDirectionLeftToRight = 0, RightToLeft = 1
            let dir: isize = if state.rtl { 1 } else { 0 };
            let _: () = msg_send![seg, setUserInterfaceLayoutDirection: dir];

            let tabs: Vec<_> = state.tabs.iter().take(MAX_TABS).collect();
            let count = tabs.len() as isize;
            let _: () = msg_send![seg, setSegmentCount: count];

            let mut next_keys = Vec::with_capacity(tabs.len());
            let mut active_idx: isize = -1;
            for (i, tab) in tabs.iter().enumerate() {
                let idx = i as isize;
                next_keys.push(tab.key);
                if state.active == Some(tab.key) {
                    active_idx = idx;
                }
                let clean_label: String = tab.label.chars().take(MAX_LABEL_CHARS).collect();
                let display_label = if state.compact_icons_only {
                    NSString::from_str("")
                } else {
                    NSString::from_str(&clean_label)
                };
                let tooltip = NSString::from_str(&clean_label);
                let _: () = msg_send![seg, setLabel: &*display_label, forSegment: idx];
                let _: () = msg_send![seg, setToolTip: &*tooltip, forSegment: idx];
                if let Some(icon) = make_template_icon(tab.key, target) {
                    let _: () = msg_send![seg, setImage: icon, forSegment: idx];
                    // NSImageScaleProportionallyDown = 0
                    let _: () = msg_send![seg, setImageScaling: 0usize, forSegment: idx];
                }
            }
            let _: () = msg_send![seg, setSelectedSegment: active_idx];
            if let Some(bar) = guard.as_mut() {
                bar.keys = next_keys;
            }

            let bounds: Rect = msg_send![content_view, bounds];
            let flipped: Bool = msg_send![content_view, isFlipped];
            let actions_min_x = state
                .actions
                .iter()
                .map(|a| a.slot.x)
                .filter(|x| x.is_finite())
                .reduce(f64::min);

            let mut fitting: Size = msg_send![seg, fittingSize];
            let min_left_probe = slot.x.max(match state.placement {
                Placement::Top => 84.0,
                Placement::Bottom => 8.0,
            });
            let right_probe = match (state.placement, actions_min_x) {
                (Placement::Top, Some(ax)) => (slot.x + slot.width).min(ax - 10.0).min(bounds.size.width - 8.0),
                _ => (slot.x + slot.width).min(bounds.size.width - 8.0),
            };
            let available_w = (right_probe - min_left_probe).max(0.0);
            if !state.compact_icons_only && fitting.width + 12.0 > available_w {
                let empty = NSString::from_str("");
                for i in 0..tabs.len() {
                    let _: () = msg_send![seg, setLabel: &*empty, forSegment: i as isize];
                }
                fitting = msg_send![seg, fittingSize];
            }

            let Some((fx, fy, fw, fh)) = compute_glass_frame(
                slot,
                state.placement,
                bounds.size.width,
                bounds.size.height,
                flipped.as_bool(),
                fitting.width,
                fitting.height,
                actions_min_x,
            ) else {
                let _: () = msg_send![glass, setHidden: true];
                return;
            };

            let frame = Rect {
                origin: Point { x: fx, y: fy },
                size: Size {
                    width: fw,
                    height: fh,
                },
            };
            let _: () = msg_send![glass, setFrame: frame];
            let inner_seg = Rect {
                origin: Point { x: 0.0, y: 0.0 },
                size: Size {
                    width: fw,
                    height: fh,
                },
            };
            let _: () = msg_send![seg, setFrame: inner_seg];
            let _: () = msg_send![glass, setCornerRadius: fh * 0.5];

            // Keep the capsule centered during live window drag-resize frames:
            // NSViewMinXMargin (1) | NSViewMaxXMargin (4) plus vertical pin (8 or 32).
            let v_mask: usize = match (state.placement, flipped.as_bool()) {
                (Placement::Top, false) | (Placement::Bottom, true) => 8,  // NSViewMinYMargin
                (Placement::Top, true) | (Placement::Bottom, false) => 32, // NSViewMaxYMargin
            };
            let _: () = msg_send![glass, setAutoresizingMask: 1usize | 4usize | v_mask];
            let _: () = msg_send![glass, setHidden: false];
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centers_capsule_inside_topbar_slot_and_stays_clear_of_traffic_lights() {
        let slot = ViewTabSlot {
            x: 84.0,
            y: 8.0,
            width: 880.0,
            height: 42.0,
        };
        // Unflipped AppKit contentView (1200 x 800): topbar center is y=29 from top.
        let (x, y, w, h) =
            compute_glass_frame(slot, Placement::Top, 1200.0, 800.0, false, 368.0, 28.0, None)
                .expect("valid frame");
        assert_eq!(w, 380.0);
        assert_eq!(h, 40.0);
        assert!(x >= 84.0, "must never overlap macOS window buttons: x={x}");
        // Top = 29 - 20 = 9 -> unflipped y = 800 - 9 - 40 = 751.
        assert_eq!(y, 751.0);

        // Even if the web slot starts at x=0, the topbar frame clamps to >= 84pt
        // and never exceeds the web slot's right edge (240pt -> max width 156pt).
        let left_slot = ViewTabSlot {
            x: 0.0,
            y: 8.0,
            width: 240.0,
            height: 42.0,
        };
        let (clamped_x, _, clamped_w, _) =
            compute_glass_frame(left_slot, Placement::Top, 800.0, 600.0, false, 300.0, 28.0, None)
                .expect("clamped frame");
        assert_eq!(clamped_x, 84.0);
        assert_eq!(clamped_w, 156.0);

        // Top-right action orbs bound the right edge so the tab bar never overlaps them.
        let mid_slot = ViewTabSlot {
            x: 84.0,
            y: 8.0,
            width: 500.0,
            height: 42.0,
        };
        let (mx, _, mw, _) = compute_glass_frame(
            mid_slot,
            Placement::Top,
            740.0,
            600.0,
            true,
            420.0,
            28.0,
            Some(460.0),
        )
        .expect("bounded by top-right actions");
        assert!(mx + mw <= 450.0, "stays >=10pt left of action orbs at 460: right={}", mx + mw);
    }

    #[test]
    fn bottom_placement_allows_full_mobile_width_margins() {
        let slot = ViewTabSlot {
            x: 10.0,
            y: 740.0,
            width: 314.0,
            height: 48.0,
        };
        let (x, y, w, h) =
            compute_glass_frame(slot, Placement::Bottom, 390.0, 800.0, true, 300.0, 28.0, None)
                .expect("bottom frame");
        assert_eq!(w, 312.0);
        assert_eq!(h, 40.0);
        assert!(x >= 10.0 && x + w <= 324.0, "strictly inside narrow bottom slot: x={x}, w={w}");
        assert_eq!(y, 744.0);
    }

    #[test]
    fn tab_keys_map_to_allowlisted_literals_only() {
        assert_eq!(ViewTabKey::Tools.as_str(), "tools");
        assert_eq!(ViewTabKey::Utilities.as_str(), "utilities");
        assert_eq!(ViewTabKey::Catalog.as_str(), "catalog");
        assert_eq!(ViewTabKey::Projects.as_str(), "projects");
        assert_eq!(TopActionKey::Search.as_str(), "search");
        assert_eq!(TopActionKey::Sort.as_str(), "sort");
        assert_eq!(TopActionKey::History.as_str(), "history");
        assert_eq!(TopActionKey::Workspace.as_str(), "workspace");
        assert_eq!(TopActionKey::Threads.as_str(), "threads");
        assert_eq!(TopActionKey::Profile.as_str(), "profile");
    }

    #[test]
    fn computes_top_action_frames_in_flipped_and_unflipped_views() {
        let slot = ViewTabSlot {
            x: 1120.0,
            y: 8.0,
            width: 40.0,
            height: 40.0,
        };
        let (x, y_unflipped, w, h) =
            compute_action_frame(slot, 1200.0, 800.0, false).expect("unflipped frame");
        assert_eq!((x, y_unflipped, w, h), (1120.0, 752.0, 40.0, 40.0));

        let (_, y_flipped, _, _) =
            compute_action_frame(slot, 1200.0, 800.0, true).expect("flipped frame");
        assert_eq!(y_flipped, 8.0);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn detects_appkit_glass_effect_view_on_macos_26_and_newer() {
        assert!(liquid_glass_supported());
    }
}
