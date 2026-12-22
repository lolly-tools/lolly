// SPDX-License-Identifier: MPL-2.0
//! Native Apple Liquid Glass main view tabs for the iOS and iPadOS app (iOS 26+).
//!
//! On iOS and iPadOS, the main webview stamps `html[data-native-view-tabs="ios"]`
//! before first paint. The web shell measures the active tab slot and calls
//! `mobile_sync_view_tabs`, which forwards a validated JSON payload on the UIKit
//! main thread to `LiquidGlassTabs.swift`:
//!   - iPhone / compact bottom bar (`placement == "bottom"`): mounts a real
//!     `UITabBar` Liquid Glass capsule over `.gallery-footer-views`, yielding
//!     automatically whenever mobile search expands or a modal opens.
//!   - iPad / regular top bar (`placement == "top"`): mounts a real
//!     `UIGlassContainerEffect` + interactive `UIGlassEffect` tab capsule over
//!     `.gallery-topbar .view-toggle-wrap`.
//!
//! Android does not stamp the attribute and keeps the CSS Liquid Glass bar.

use serde::{Deserialize, Serialize};
use tauri::{Runtime, WebviewWindow};

const MAX_TABS: usize = 6;
const MAX_ACTIONS: usize = 8;
const MAX_LABEL_CHARS: usize = 64;
const MAX_BADGE_CHARS: usize = 16;
const MAX_SEARCH_CHARS: usize = 256;

#[cfg(target_os = "ios")]
extern "C" {
    fn lolly_ios_sync_view_tabs(
        webview: *mut std::ffi::c_void,
        json_ptr: *const u8,
        json_len: usize,
    );
    fn lolly_ios_liquid_glass_pref_off() -> bool;
    fn lolly_ios_set_full_screen(webview: *mut std::ffi::c_void, on: bool);
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ViewTabKey {
    Tools,
    Utilities,
    Catalog,
    Projects,
    DesignCanvas,
    DesignAdd,
    DesignLayers,
    DesignInspect,
    DesignMore,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Placement {
    Top,
    Bottom,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabItem {
    pub key: ViewTabKey,
    pub label: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabSlot {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewTabColors {
    pub accent: [f64; 3],
    pub fill: [f64; 3],
    pub inactive: [f64; 3],
    pub surface: [f64; 3],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TopActionKey {
    Search,
    Sort,
    History,
    Workspace,
    Threads,
    Profile,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopActionItem {
    pub key: TopActionKey,
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub badge: Option<String>,
    #[serde(default)]
    pub dot: bool,
    #[serde(default)]
    pub expanded: bool,
    /// An open web menu or sheet covers this button. The bar keeps its place and
    /// draws nothing; without this field the flag is lost here and the button
    /// is drawn over the sheet.
    #[serde(default)]
    pub hidden: bool,
    pub slot: ViewTabSlot,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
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
    pub search_visible: bool,
    #[serde(default)]
    pub search_placeholder: String,
    #[serde(default)]
    pub search_query: String,
    #[serde(default)]
    pub actions: Vec<TopActionItem>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub liquid_glass_enabled: Option<bool>,
}

/// Build the pre-paint initialization script for an iOS/iPadOS 26+ webview.
pub fn view_tabs_init_script(native_off: bool) -> String {
    let default_off = if native_off { "true" } else { "false" };
    format!(
        "(function(){{var d={default_off};var s=function(){{var el=document.documentElement;\
el.setAttribute('data-liquid-glass-capable','ios');\
var off=d;try{{var v=localStorage.getItem('lolly-liquid-glass');if(v==='0')off=true;else if(v==='1')off=false}}catch(_){{}}\
if(off){{el.setAttribute('data-liquid-glass','off');el.removeAttribute('data-native-view-tabs');el.removeAttribute('data-apple-glass')}}\
else{{el.removeAttribute('data-liquid-glass');el.setAttribute('data-native-view-tabs','ios');el.setAttribute('data-apple-glass','1')}}}};
if(document.documentElement){{s();return}}\
new MutationObserver(function(_,o){{if(document.documentElement){{s();o.disconnect()}}}}).observe(document,{{childList:true}})}})();"
    )
}

/// Plugin registering the pre-paint Liquid Glass capability and preference init script on iOS/iPadOS.
pub fn init<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    let builder = tauri::plugin::Builder::new("lolly-native-view-tabs");
    #[cfg(target_os = "ios")]
    let builder = {
        let native_off = unsafe { lolly_ios_liquid_glass_pref_off() };
        builder.js_init_script(view_tabs_init_script(native_off))
    };
    builder.build()
}

/// Bound label lengths, tab count, and non-finite slot coordinates before FFI.
pub fn sanitize_state(mut state: NativeViewTabsState) -> NativeViewTabsState {
    state.tabs.truncate(MAX_TABS);
    for tab in &mut state.tabs {
        if tab.label.chars().count() > MAX_LABEL_CHARS {
            tab.label = tab.label.chars().take(MAX_LABEL_CHARS).collect();
        }
    }
    if let Some(slot) = state.slot {
        let valid = slot.x.is_finite()
            && slot.y.is_finite()
            && slot.width.is_finite()
            && slot.height.is_finite()
            && slot.width > 0.0
            && slot.height > 0.0;
        if !valid {
            state.slot = None;
            state.visible = false;
        }
    } else {
        state.visible = false;
    }
    if let Some(colors) = &mut state.colors {
        for rgb in [
            &mut colors.accent,
            &mut colors.fill,
            &mut colors.inactive,
            &mut colors.surface,
        ] {
            for c in rgb.iter_mut() {
                *c = if c.is_finite() { c.clamp(0.0, 1.0) } else { 0.0 };
            }
        }
    }
    if state.search_placeholder.chars().count() > MAX_LABEL_CHARS {
        state.search_placeholder = state
            .search_placeholder
            .chars()
            .take(MAX_LABEL_CHARS)
            .collect();
    }
    if state.search_query.chars().count() > MAX_SEARCH_CHARS {
        state.search_query = state
            .search_query
            .chars()
            .take(MAX_SEARCH_CHARS)
            .collect();
    }
    if state.tabs.is_empty() {
        state.visible = false;
    }
    state.actions.retain(|act| {
        act.slot.x.is_finite()
            && act.slot.y.is_finite()
            && act.slot.width.is_finite()
            && act.slot.height.is_finite()
            && act.slot.width > 0.0
            && act.slot.height > 0.0
    });
    state.actions.truncate(MAX_ACTIONS);
    for act in &mut state.actions {
        if act.label.chars().count() > MAX_LABEL_CHARS {
            act.label = act.label.chars().take(MAX_LABEL_CHARS).collect();
        }
        if let Some(title) = &mut act.title {
            if title.chars().count() > MAX_LABEL_CHARS {
                *title = title.chars().take(MAX_LABEL_CHARS).collect();
            }
        }
        if let Some(badge) = &mut act.badge {
            if badge.chars().count() > MAX_BADGE_CHARS {
                *badge = badge.chars().take(MAX_BADGE_CHARS).collect();
            }
        }
    }
    state
}

#[tauri::command]
pub async fn mobile_sync_view_tabs<R: Runtime>(
    window: WebviewWindow<R>,
    state: NativeViewTabsState,
) -> Result<(), String> {
    let clean = sanitize_state(state);
    #[cfg(target_os = "ios")]
    {
        let json = serde_json::to_string(&clean).map_err(|e| e.to_string())?;
        let (tx, rx) = tokio::sync::oneshot::channel::<()>();
        window
            .with_webview(move |webview| {
                unsafe {
                    lolly_ios_sync_view_tabs(webview.inner(), json.as_ptr(), json.len());
                }
                let _ = tx.send(());
            })
            .map_err(|e| e.to_string())?;
        let _ = rx.await;
        Ok(())
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (window, clean);
        Ok(())
    }
}

/// Hide or show the clock and the home indicator while a page surface fills the app
/// (shells/web/src/lib/full-screen.ts).
#[tauri::command]
pub async fn mobile_set_full_screen<R: Runtime>(
    window: WebviewWindow<R>,
    on: bool,
) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    {
        window
            .with_webview(move |webview| unsafe {
                lolly_ios_set_full_screen(webview.inner(), on);
            })
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (window, on);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_state_caps_tabs_and_rejects_invalid_slots() {
        let raw = NativeViewTabsState {
            visible: true,
            placement: Placement::Bottom,
            active: Some(ViewTabKey::Tools),
            compact_icons_only: false,
            rtl: false,
            dark: true,
            reduced_transparency: false,
            colors: None,
            search_visible: true,
            search_placeholder: "S".repeat(120),
            search_query: "q".repeat(400),
            tabs: vec![ViewTabItem {
                key: ViewTabKey::Tools,
                label: "T".repeat(120),
            }],
            slot: Some(ViewTabSlot {
                x: 10.0,
                y: 780.0,
                width: f64::NAN,
                height: 48.0,
            }),
            actions: vec![
                TopActionItem {
                    key: TopActionKey::Sort,
                    label: "View options".into(),
                    title: None,
                    badge: None,
                    dot: true,
                    expanded: false,
                    hidden: false,
                    slot: ViewTabSlot {
                        x: 300.0,
                        y: 12.0,
                        width: 40.0,
                        height: 40.0,
                    },
                },
                TopActionItem {
                    key: TopActionKey::Profile,
                    label: "Invalid".into(),
                    title: None,
                    badge: None,
                    dot: false,
                    expanded: false,
                    hidden: false,
                    slot: ViewTabSlot {
                        x: 0.0,
                        y: 0.0,
                        width: 0.0,
                        height: 40.0,
                    },
                },
            ],
            liquid_glass_enabled: None,
        };
        let clean = sanitize_state(raw);
        assert!(!clean.visible);
        assert!(clean.slot.is_none());
        assert_eq!(clean.actions.len(), 1);
        assert_eq!(clean.actions[0].key, TopActionKey::Sort);
        assert_eq!(clean.tabs[0].label.len(), MAX_LABEL_CHARS);
        assert_eq!(clean.search_placeholder.len(), MAX_LABEL_CHARS);
        assert_eq!(clean.search_query.len(), MAX_SEARCH_CHARS);
    }

    #[test]
    fn a_covered_top_action_stays_hidden_across_the_bridge() {
        let raw: NativeViewTabsState = serde_json::from_str(
            r#"{"visible":false,"placement":"bottom","active":null,"slot":null,
                "actions":[{"key":"sort","label":"View options","hidden":true,
                            "slot":{"x":300.0,"y":50.0,"width":44.0,"height":44.0}},
                           {"key":"profile","label":"Open settings",
                            "slot":{"x":350.0,"y":50.0,"width":44.0,"height":44.0}}]}"#,
        )
        .expect("state");
        let json = serde_json::to_string(&sanitize_state(raw)).expect("json");
        let back: serde_json::Value = serde_json::from_str(&json).expect("value");
        assert_eq!(back["actions"][0]["hidden"], true);
        assert_eq!(back["actions"][1]["hidden"], false);
    }

    #[test]
    fn serializes_design_mobile_tab_keys_in_snake_case() {
        let state = NativeViewTabsState {
            visible: true,
            placement: Placement::Bottom,
            active: Some(ViewTabKey::DesignInspect),
            compact_icons_only: false,
            rtl: false,
            dark: false,
            reduced_transparency: false,
            colors: None,
            search_visible: false,
            search_placeholder: String::new(),
            search_query: String::new(),
            tabs: vec![
                ViewTabItem {
                    key: ViewTabKey::DesignCanvas,
                    label: "Canvas".into(),
                },
                ViewTabItem {
                    key: ViewTabKey::DesignAdd,
                    label: "Add".into(),
                },
                ViewTabItem {
                    key: ViewTabKey::DesignLayers,
                    label: "Layer/Page".into(),
                },
                ViewTabItem {
                    key: ViewTabKey::DesignInspect,
                    label: "Inspect".into(),
                },
                ViewTabItem {
                    key: ViewTabKey::DesignMore,
                    label: "More".into(),
                },
            ],
            slot: Some(ViewTabSlot {
                x: 0.0,
                y: 784.0,
                width: 390.0,
                height: 60.0,
            }),
            actions: Vec::new(),
            liquid_glass_enabled: Some(true),
        };
        let json = serde_json::to_string(&sanitize_state(state)).expect("json");
        assert!(json.contains("\"active\":\"design_inspect\""));
        assert!(json.contains("\"key\":\"design_canvas\""));
        assert!(json.contains("\"key\":\"design_layers\""));
    }
}
