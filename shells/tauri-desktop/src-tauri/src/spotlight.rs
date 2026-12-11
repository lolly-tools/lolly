// SPDX-License-Identifier: MPL-2.0
//! System Spotlight on macOS (plans/321 M3): what a person can open in Lolly,
//! listed in the system search.
//!
//! The page owns the list. It sends tools, saved documents and project folders
//! through `spotlight_index` (shells/web/src/lib/system-search.ts), the same way
//! the menu receives its rows, and this module hands the rows to CoreSpotlight.
//! Each row's identifier is the in-app hash route that opens the row, so choosing
//! a result needs no lookup: the route goes onto the DesktopEvents queue as a
//! `navigate` event, the door the Linux search providers already use.
//!
//! The index holds names only: a title, one line of detail and the route. No
//! document content, no picture and no file path leaves the app's own storage.
//! Other platforms answer the command and do nothing.

use serde::Deserialize;

/// One row the page asks the system search to list.
#[derive(Deserialize, Clone, Debug)]
pub struct SpotlightItem {
    /// The in-app hash route that opens the row, such as `#/tool/qr-code`.
    pub route: String,
    pub title: String,
    #[serde(default)]
    pub detail: String,
    /// `tool`, `document` or `folder`: the domain the row is filed under.
    #[serde(default)]
    pub kind: String,
    /// Milliseconds since the epoch, for a saved document.
    #[serde(default)]
    pub updated_at: Option<f64>,
}

/// The most rows one push may list. The page sends the newest first.
pub const MAX_ITEMS: usize = 2000;
const MAX_TEXT: usize = 300;
const MAX_ROUTE: usize = 2048;

/// Only the app's own hash routes may be indexed or opened: the identifier comes
/// back from the system later, and a check here keeps a stale or foreign
/// identifier from navigating anywhere else.
pub fn is_route(route: &str) -> bool {
    route.starts_with("#/") && route.len() <= MAX_ROUTE && !route.chars().any(char::is_control)
}

/// The domain a row is filed under, so one kind can be replaced without the others.
pub fn domain(kind: &str) -> &'static str {
    match kind {
        "document" => "tools.lolly.documents",
        "folder" => "tools.lolly.folders",
        _ => "tools.lolly.tools",
    }
}

/// The rows worth indexing: a real route, a title, bounded text and count.
pub fn admit(items: Vec<SpotlightItem>) -> Vec<SpotlightItem> {
    let clip = |text: &str| text.chars().filter(|c| !c.is_control()).take(MAX_TEXT).collect::<String>();
    let mut seen = std::collections::HashSet::new();
    items
        .into_iter()
        .filter(|item| is_route(&item.route) && !item.title.trim().is_empty())
        .filter(|item| seen.insert(item.route.clone()))
        .take(MAX_ITEMS)
        .map(|item| SpotlightItem { title: clip(item.title.trim()), detail: clip(item.detail.trim()), ..item })
        .collect()
}

/// Replace what the system search lists for Lolly with these rows.
#[tauri::command]
pub fn spotlight_index(items: Vec<SpotlightItem>) -> Result<usize, String> {
    let rows = admit(items);
    #[cfg(target_os = "macos")]
    mac::replace(&rows);
    Ok(rows.len())
}

/// Remove everything Lolly listed in the system search.
#[tauri::command]
pub fn spotlight_clear() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    mac::replace(&[]);
    Ok(())
}

/// Teach the running app to answer a chosen Spotlight result. Call once at setup.
pub fn install(app: &tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    mac::install(app);
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

#[cfg(target_os = "macos")]
mod mac {
    use std::ffi::c_void;
    use std::sync::OnceLock;

    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool, Imp, Sel};
    use objc2::{sel, AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::NSApplication;
    use objc2_core_spotlight::{
        CSSearchableIndex, CSSearchableItem, CSSearchableItemActionType, CSSearchableItemActivityIdentifier,
        CSSearchableItemAttributeSet,
    };
    use objc2_foundation::{NSArray, NSDate, NSString, NSUserActivity};
    use tauri::AppHandle;

    use super::{domain, is_route, SpotlightItem};

    static APP: OnceLock<AppHandle> = OnceLock::new();
    const DOMAINS: [&str; 3] = ["tools.lolly.tools", "tools.lolly.documents", "tools.lolly.folders"];

    /// Clear Lolly's three domains, then list the rows. CoreSpotlight queues both
    /// in order on its own thread, so nothing here waits.
    pub fn replace(rows: &[SpotlightItem]) {
        unsafe {
            if !CSSearchableIndex::isIndexingAvailable() {
                return;
            }
            let index = CSSearchableIndex::defaultSearchableIndex();
            let domains: Vec<Retained<NSString>> = DOMAINS.iter().map(|name| NSString::from_str(name)).collect();
            index.deleteSearchableItemsWithDomainIdentifiers_completionHandler(&NSArray::from_retained_slice(&domains), None);
            if rows.is_empty() {
                return;
            }
            let items: Vec<Retained<CSSearchableItem>> = rows.iter().map(|row| item(row)).collect();
            index.indexSearchableItems_completionHandler(&NSArray::from_retained_slice(&items), None);
        }
    }

    // The replacement initialiser takes a UTType, which needs one more framework
    // binding for a type this module only ever names as `public.item`.
    #[allow(deprecated)]
    unsafe fn item(row: &SpotlightItem) -> Retained<CSSearchableItem> {
        // `public.item` is the plainest type there is: the row is a name that
        // opens a place in the app, never a file the system could preview.
        let attributes = CSSearchableItemAttributeSet::initWithItemContentType(
            CSSearchableItemAttributeSet::alloc(),
            &NSString::from_str("public.item"),
        );
        attributes.setTitle(Some(&NSString::from_str(&row.title)));
        attributes.setDisplayName(Some(&NSString::from_str(&row.title)));
        if !row.detail.is_empty() {
            attributes.setContentDescription(Some(&NSString::from_str(&row.detail)));
        }
        if let Some(ms) = row.updated_at.filter(|ms| ms.is_finite() && *ms > 0.0) {
            attributes.setContentModificationDate(Some(&NSDate::dateWithTimeIntervalSince1970(ms / 1000.0)));
        }
        CSSearchableItem::initWithUniqueIdentifier_domainIdentifier_attributeSet(
            CSSearchableItem::alloc(),
            Some(&NSString::from_str(&row.route)),
            Some(&NSString::from_str(domain(&row.kind))),
            &attributes,
        )
    }

    type WillContinue = unsafe extern "C-unwind" fn(&AnyObject, Sel, &AnyObject, &NSString) -> Bool;
    type Continue = unsafe extern "C-unwind" fn(&AnyObject, Sel, &AnyObject, &NSUserActivity, *mut c_void) -> Bool;
    static ORIGINAL_HANDLERS: OnceLock<(WillContinue, Continue)> = OnceLock::new();

    unsafe extern "C-unwind" fn will_continue(
        this: &AnyObject, cmd: Sel, application: &AnyObject, kind: &NSString,
    ) -> Bool {
        if kind.isEqualToString(CSSearchableItemActionType) {
            return Bool::YES;
        }
        (ORIGINAL_HANDLERS.get().unwrap().0)(this, cmd, application, kind)
    }

    /// `application:continueUserActivity:restorationHandler:`. AppKit calls this
    /// when a person chooses one of the rows above. The identifier is the route.
    unsafe extern "C-unwind" fn continue_activity(
        this: &AnyObject,
        cmd: Sel,
        application: &AnyObject,
        activity: &NSUserActivity,
        restoration: *mut c_void,
    ) -> Bool {
        if !activity.activityType().isEqualToString(CSSearchableItemActionType) {
            return (ORIGINAL_HANDLERS.get().unwrap().1)(this, cmd, application, activity, restoration);
        }
        let route = activity
            .userInfo()
            .and_then(|info| info.objectForKey(CSSearchableItemActivityIdentifier))
            .and_then(|value| value.downcast::<NSString>().ok())
            .map(|value| value.to_string());
        match (route, APP.get()) {
            (Some(route), Some(app)) if is_route(&route) => {
                crate::desktop_integration::navigate(app, route);
                Bool::YES
            }
            _ => Bool::NO,
        }
    }

    /// Tao handles web browsing activities. Keep both of its handlers for those
    /// activities and recognise a Core Spotlight selection on the same delegate.
    pub fn install(app: &AppHandle) {
        let Some(mtm) = MainThreadMarker::new() else { return };
        let Some(delegate) = NSApplication::sharedApplication(mtm).delegate() else { return };
        let object: &AnyObject = delegate.as_ref();
        let class = object.class();
        let Some(will) = class.instance_method(sel!(application:willContinueUserActivityWithType:)) else { return };
        let Some(open) = class.instance_method(sel!(application:continueUserActivity:restorationHandler:)) else { return };
        if APP.set(app.clone()).is_err() { return }
        // These are Tao's two NSApplicationDelegate methods. The signatures above
        // match their Objective-C ABI, including the opaque restoration block.
        unsafe {
            let original = (std::mem::transmute::<Imp, WillContinue>(will.implementation()),
                            std::mem::transmute::<Imp, Continue>(open.implementation()));
            if ORIGINAL_HANDLERS.set(original).is_err() { return }
            will.set_implementation(std::mem::transmute::<WillContinue, Imp>(will_continue));
            open.set_implementation(std::mem::transmute::<Continue, Imp>(continue_activity));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(route: &str, title: &str) -> SpotlightItem {
        SpotlightItem { route: route.into(), title: title.into(), detail: String::new(), kind: "tool".into(), updated_at: None }
    }

    #[test]
    fn only_the_apps_own_routes_are_admitted() {
        assert!(is_route("#/tool/qr-code"));
        assert!(is_route("#/tool/design?slot=design%3A1"));
        assert!(!is_route("https://example.com"));
        assert!(!is_route("lolly://tool/qr-code"));
        assert!(!is_route("#"));
        assert!(!is_route("#/tool/a\nb"));
        assert!(!is_route(&format!("#/{}", "a".repeat(MAX_ROUTE))));
    }

    #[test]
    fn admit_drops_bad_rows_and_repeats_and_bounds_text() {
        let long = "x".repeat(MAX_TEXT + 50);
        let rows = admit(vec![
            row("#/tool/qr-code", "QR Code"),
            row("#/tool/qr-code", "QR Code again"),
            row("javascript:alert(1)", "Bad route"),
            row("#/tool/chart", "   "),
            row("#/tool/design", &long),
        ]);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].title, "QR Code");
        assert_eq!(rows[1].title.chars().count(), MAX_TEXT);
    }

    #[test]
    fn admit_keeps_at_most_the_bound() {
        let many: Vec<SpotlightItem> = (0..MAX_ITEMS + 10).map(|n| row(&format!("#/tool/t{n}"), "T")).collect();
        assert_eq!(admit(many).len(), MAX_ITEMS);
    }

    #[test]
    fn each_kind_has_its_own_domain() {
        assert_eq!(domain("document"), "tools.lolly.documents");
        assert_eq!(domain("folder"), "tools.lolly.folders");
        assert_eq!(domain("tool"), "tools.lolly.tools");
        assert_eq!(domain("anything else"), "tools.lolly.tools");
    }
}
