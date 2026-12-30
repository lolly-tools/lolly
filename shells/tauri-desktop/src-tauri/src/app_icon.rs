// SPDX-License-Identifier: MPL-2.0
//! Local to this installation. Restore when the main window is ready.
use tauri::{AppHandle, Manager};

fn preference(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|p| p.join("app-icon"))
        .map_err(|e| e.to_string())
}

fn saved(app: &AppHandle) -> String {
    preference(app)
        .ok()
        .and_then(|path| std::fs::read_to_string(path).ok())
        .filter(|v| matches!(v.as_str(), "spring" | "beach"))
        .unwrap_or_else(|| "spearmint".into())
}

#[cfg(target_os = "macos")]
fn apply(_app: &AppHandle, choice: &str) -> Result<(), String> {
    use objc2::{AnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;
    let mtm = MainThreadMarker::new().ok_or("Dock icon must change on the main thread")?;
    let bytes: Option<&[u8]> = match choice {
        "spring" => Some(include_bytes!("../icons/spring.png")),
        "beach" => Some(include_bytes!("../icons/beach.png")),
        "spearmint" => None,
        _ => return Err("Unknown icon".into()),
    };
    let icon = bytes
        .map(|data| {
            NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(data))
                .ok_or("Unreadable icon")
        })
        .transpose()?;
    // SAFETY: main-thread application, retained image or nil to restore the bundle icon.
    unsafe {
        NSApplication::sharedApplication(mtm).setApplicationIconImage(icon.as_deref());
    }
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn apply(app: &AppHandle, choice: &str) -> Result<(), String> {
    let icon = match choice {
        "spring" => tauri::include_image!("./icons/spring.png"),
        "beach" => tauri::include_image!("./icons/beach.png"),
        "spearmint" => tauri::include_image!("./icons/spearmint.png"),
        _ => return Err("Unknown icon".into()),
    };
    app.get_webview_window("main")
        .ok_or("No main window")?
        .set_icon(icon)
        .map_err(|e| e.to_string())
}

pub fn restore(app: &AppHandle) {
    let choice = saved(app);
    if choice != "spearmint" {
        if let Err(error) = apply(app, &choice) {
            eprintln!("Cannot restore app icon: {error}");
        }
    }
}

// Synchronous commands run on the UI thread, as required by AppKit.
#[tauri::command]
pub fn app_icon(app: AppHandle, choice: Option<String>) -> Result<String, String> {
    let previous = saved(&app);
    let Some(next) = choice else {
        return Ok(previous);
    };
    let path = preference(&app)?;
    std::fs::create_dir_all(path.parent().ok_or("Missing settings directory")?)
        .map_err(|e| e.to_string())?;
    apply(&app, &next)?;
    if let Err(error) = std::fs::write(path, &next) {
        let _ = apply(&app, &previous);
        return Err(error.to_string());
    }
    Ok(next)
}
