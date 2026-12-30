mod public_network;
#[path = "../../../tauri-shared/native/atomic_write.rs"]
mod atomic_write;
#[path = "../../../tauri-shared/tauri-embedded-assets.rs"]
mod embedded_assets;
mod page_scroll;
mod photos;
mod app_icon;
mod icloud;
mod native_view_tabs;
#[cfg(target_os = "ios")]
mod editor_scene;
mod remote_fetch;
mod site_fetch;
mod surfaces;
#[cfg(feature = "webgpu-probe")]
#[path = "../../../tauri-shared/webgpu-product-broker.rs"]
mod webgpu_qualification;

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{Manager, State};

const LOLLY_MIME: &str = "application/vnd.lolly+zip";
const MAX_OPEN_FILE_BYTES: u64 = 48 * 1024 * 1024;
const MAX_PENDING_FILES: usize = 4;

fn mime_for_path(path: &std::path::Path) -> &'static str {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return "application/octet-stream";
    };
    match ext.to_ascii_lowercase().as_str() {
        "lolly" => LOLLY_MIME,
        "penpot" => "application/x-penpot",
        "fig" => "application/x-figma",
        "idml" => "application/vnd.adobe.indesign-idml-package",
        "ai" => "application/illustrator",
        "svg" | "svgz" => "image/svg+xml",
        "pdf" => "application/pdf",
        "xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "csv" => "text/csv",
        "tsv" => "text/tab-separated-values",
        "pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "psd" | "psb" => "image/vnd.adobe.photoshop",
        "xcf" => "image/x-xcf",
        "gif" => "image/gif",
        "png" | "apng" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "heic" => "image/heic",
        "heif" => "image/heif",
        "avif" => "image/avif",
        "jxl" => "image/jxl",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        "mp4" | "m4v" => "video/mp4",
        "mov" => "video/quicktime",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "flac" => "audio/flac",
        "ogg" | "oga" => "audio/ogg",
        "opus" => "audio/opus",
        _ => "application/octet-stream",
    }
}

fn read_file_capped(path: &std::path::Path) -> std::io::Result<Vec<u8>> {
    use std::io::{Error, ErrorKind, Read};

    let file = std::fs::File::open(path)?;
    let meta = file.metadata()?;
    if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_OPEN_FILE_BYTES {
        return Err(Error::new(
            ErrorKind::InvalidData,
            "opened file is empty or too large",
        ));
    }
    // Keep the stream cap as well as the metadata check: a provider-backed file
    // can change between the stat and read, and must never grow the in-memory slot.
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    file.take(MAX_OPEN_FILE_BYTES + 1).read_to_end(&mut bytes)?;
    if bytes.is_empty() || bytes.len() as u64 > MAX_OPEN_FILE_BYTES {
        return Err(Error::new(
            ErrorKind::InvalidData,
            "opened file is empty or too large",
        ));
    }
    Ok(bytes)
}

#[cfg(target_os = "ios")]
fn read_opened_file(url: &tauri::Url, path: &std::path::Path) -> std::io::Result<Vec<u8>> {
    use objc2_foundation::{NSString, NSURL};

    // Files outside the app container arrive as security-scoped URLs. Take the
    // scope only for the synchronous read and release it before returning; files
    // copied into the app's own Inbox remain readable even when this returns false.
    let ns_url = NSURL::URLWithString(&NSString::from_str(url.as_str()));
    let scoped = ns_url
        .as_ref()
        .is_some_and(|url| unsafe { url.startAccessingSecurityScopedResource() });
    let result = read_file_capped(path);
    if scoped {
        if let Some(url) = ns_url.as_ref() {
            unsafe { url.stopAccessingSecurityScopedResource() };
        }
    }
    result
}

#[cfg(not(target_os = "ios"))]
fn read_opened_file(_url: &tauri::Url, path: &std::path::Path) -> std::io::Result<Vec<u8>> {
    read_file_capped(path)
}

/// One queued native happening, in the desktop shell's vocabulary
/// (desktop_integration.rs): `kind` is "deepLink" or "openFile" here.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MobileEvent {
    pub kind: String,
    pub value: String,
}

/// One file captured while iOS still grants access to the URL delivered by its
/// document-open callback. The browser takes it exactly once through
/// `mobile_take_open_file`; the bytes never become a broad filesystem grant.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MobileOpenedFile {
    pub name: String,
    pub mime: String,
    pub bytes: Vec<u8>,
}

/// The URLs iOS hands the running app (RunEvent::Opened): lolly:// links from
/// CFBundleURLTypes and file:// document opens from CFBundleDocumentTypes.
/// Android never reaches this queue: MainActivity stashes ACTION_VIEW links and
/// content documents on the LollyShare bridge, and the JS intake prefers that
/// bridge when it exists. Poll, not push - the house Rust->JS pattern, so an
/// event that arrives before the web shell boots is not lost.
pub struct MobileEvents {
    queue: Mutex<Vec<MobileEvent>>,
    files: Mutex<BTreeMap<u64, MobileOpenedFile>>,
    next_file: AtomicU64,
}

impl Default for MobileEvents {
    fn default() -> Self {
        Self {
            queue: Mutex::new(Vec::new()),
            files: Mutex::new(BTreeMap::new()),
            next_file: AtomicU64::new(1),
        }
    }
}

impl MobileEvents {
    fn push(&self, kind: &str, value: String) {
        if let Ok(mut q) = self.queue.lock() {
            // A never-polling webview must not grow this without bound.
            if q.len() > 64 {
                q.drain(0..32);
            }
            q.push(MobileEvent {
                kind: kind.into(),
                value,
            });
        }
    }

    /// Read an iOS-opened file immediately. With documents opened in place the
    /// URL may be security-scoped, so postponing the filesystem read until the
    /// webview polls can lose the OS-granted access. Only the bounded bytes and a
    /// small opaque token survive the callback.
    fn push_open_file(&self, url: &tauri::Url) {
        let Ok(path) = url.to_file_path() else { return };
        let Ok(bytes) = read_opened_file(url, &path) else {
            eprintln!(
                "[mobile] refusing unreadable, empty or oversized opened file: {}",
                path.display()
            );
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("shared file")
                .chars()
                .filter(|c| !c.is_control() && *c != '/' && *c != '\\')
                .take(160)
                .collect();
            self.push("openFileError", name);
            return;
        };
        let raw_name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("shared.lolly");
        let name: String = raw_name
            .chars()
            .filter(|c| !c.is_control() && *c != '/' && *c != '\\')
            .take(160)
            .collect();
        let name = if name.is_empty() {
            "shared.lolly".into()
        } else {
            name
        };
        let mime = mime_for_path(&path);
        let token = self.next_file.fetch_add(1, Ordering::Relaxed);
        if let Ok(mut files) = self.files.lock() {
            while files.len() >= MAX_PENDING_FILES {
                let Some(oldest) = files.keys().next().copied() else {
                    break;
                };
                files.remove(&oldest);
            }
            files.insert(
                token,
                MobileOpenedFile {
                    name,
                    mime: mime.into(),
                    bytes,
                },
            );
        } else {
            return;
        }
        self.push("openFile", token.to_string());
    }
}

#[tauri::command]
fn mobile_poll_events(events: State<'_, MobileEvents>) -> Vec<MobileEvent> {
    events
        .queue
        .lock()
        .map(|mut q| std::mem::take(&mut *q))
        .unwrap_or_default()
}

/// Take bytes for one OS-delivered document. Tokens only come from the native
/// event queue and are consumed on read, so this is not a general path reader.
#[tauri::command]
fn mobile_take_open_file(
    events: State<'_, MobileEvents>,
    token: String,
) -> Option<MobileOpenedFile> {
    let token = token.parse::<u64>().ok()?;
    events.files.lock().ok()?.remove(&token)
}

fn mobile_commands<R: tauri::Runtime>(
    normal: impl Fn(tauri::ipc::Invoke<R>) -> bool + Send + Sync + 'static,
) -> impl Fn(tauri::ipc::Invoke<R>) -> bool + Send + Sync + 'static {
    move |invoke| {
        #[cfg(feature = "webgpu-probe")]
        if invoke
            .message
            .command()
            .starts_with("webgpu_qualification_")
        {
            return webgpu_qualification::route(invoke);
        }
        normal(invoke)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context = tauri::generate_context!();
    #[cfg(feature = "webgpu-probe")]
    webgpu_qualification::prepare(&context.config().identifier, false);
    let windows = context.config().app.windows.clone();
    for window in &mut context.config_mut().app.windows {
        window.create = false;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(app_icon::init())
        .plugin(tauri_plugin_lolly_auth::init())
        .plugin(tauri_plugin_lolly_fold::init())
        .plugin(native_view_tabs::init())
        .manage(MobileEvents::default())
        // The website source for Design System Setup (plans/97 section 9)
        // was the first command of this shell's own, because it has to enforce
        // the first-party redirect rule and the byte caps itself; the deep-link
        // queue is the second. Remote HTTP is a bounded command rather than a
        // webview-visible plugin; everything else is fs or the shared bridge.
        .invoke_handler(mobile_commands(tauri::generate_handler![
            app_icon::app_icon,
            atomic_write::write_document_atomic,
            site_fetch::site_fetch,
            remote_fetch::remote_fetch,
            page_scroll::page_scroll_settle,
            photos::save_export_to_photos,
            icloud::icloud_status,
            icloud::icloud_account,
            icloud::icloud_head,
            icloud::icloud_get,
            icloud::icloud_put,
            icloud::icloud_remove,
            native_view_tabs::mobile_sync_view_tabs,
            native_view_tabs::mobile_set_full_screen,
            mobile_poll_events,
            mobile_take_open_file,
            surfaces::mobile_surfaces_get_state,
            surfaces::mobile_surfaces_pin_card,
            surfaces::mobile_surfaces_sync_quick_create,
            surfaces::mobile_surfaces_sync_schedule,
            surfaces::mobile_surfaces_add_sticker,
            surfaces::mobile_surfaces_remove_sticker,
            surfaces::mobile_surfaces_clear_all
        ]))
        .setup(move |app| {
            #[cfg(feature = "webgpu-probe")]
            webgpu_qualification::setup(app)?;
            for config in windows.iter().filter(|window| window.create) {
                tauri::WebviewWindowBuilder::from_config(app, config)?
                    .on_web_resource_request(embedded_assets::correct)
                    .build()?;
            }
            // Leftovers of an interrupted save. setup() returns before the page can
            // invoke a command, so this still runs before its first state read.
            atomic_write::sweep_stale_temps(app.handle());
            Ok(())
        })
        .build(context)
        .expect("error while building Lolly mobile")
        .run(|app, event| {
            #[cfg(target_os = "ios")]
            if let tauri::RunEvent::SceneRequested { scene, .. } = &event {
                if let Err(error) = editor_scene::connect(app, scene) {
                    eprintln!("Could not open another editor window: {error}");
                }
            }
            // iOS delivers both a lolly:// link and a .lolly document open as
            // RunEvent::Opened. Capture document bytes inside this callback while
            // the security-scoped URL is live, then let the web shell take them
            // through the same chooser as a drop or Android content intent.
            // The cfg names macOS too so `cargo check` on a Mac compiles this arm;
            // the macOS app itself is the desktop shell, with its own handler.
            #[cfg(any(target_os = "ios", target_os = "macos"))]
            if let tauri::RunEvent::Opened { urls } = &event {
                let events: State<'_, MobileEvents> = app.state();
                for u in urls {
                    match u.scheme() {
                        "lolly" => events.push("deepLink", u.as_str().to_string()),
                        "file" => events.push_open_file(u),
                        _ => {}
                    }
                }
            }
            // Tell the page when the app goes to the background or comes back, so
            // device sync can push waiting changes while it still may (plans/138
            // Tier D, WP-M2). A polled queue cannot do this: the page's timers stop
            // with the app. Android sends these from onPause/onResume, iOS from
            // applicationWillResignActive/DidBecomeActive. iOS may still stop the
            // page a few seconds after it leaves the screen.
            #[cfg(mobile)]
            if let tauri::RunEvent::WindowEvent {
                label,
                event: window_event,
                ..
            } = &event
            {
                let name = match window_event {
                    tauri::WindowEvent::Suspended => Some("lolly:app-suspended"),
                    tauri::WindowEvent::Resumed => Some("lolly:app-resumed"),
                    _ => None,
                };
                if let (Some(name), Some(webview)) = (name, app.get_webview_window(label)) {
                    let _ = webview.eval(format!("window.dispatchEvent(new Event('{name}'))"));
                }
            }
            #[cfg(not(any(target_os = "ios", target_os = "macos")))]
            let _ = (app, &event);
        });
}
