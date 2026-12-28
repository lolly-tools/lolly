// SPDX-License-Identifier: MPL-2.0
//! iOS asks for another instance when the user opens Lolly again in Split View.
//! Tao has already connected the scene. Build the editor in this callback so
//! Tao can attach its window to the empty scene before another request arrives.

use objc2_ui_kit::{UIScene, UIWindowScene, UIWindowSceneSessionRoleApplication};
use tauri::{AppHandle, Manager, Runtime, WebviewWindowBuilder};

pub fn connect<R: Runtime>(app: &AppHandle<R>, scene: &UIScene) -> tauri::Result<()> {
    let Some(window_scene) = scene.downcast_ref::<UIWindowScene>() else {
        return Ok(());
    };
    let session = scene.session();
    // SAFETY: UIKit exports the application role as an immutable string constant.
    let application = unsafe { UIWindowSceneSessionRoleApplication };
    if &*session.role() != application || !window_scene.windows().is_empty() {
        return Ok(());
    }
    // UIKit identifiers are opaque. Encode the whole identifier so labels
    // remain distinct and contain only characters accepted by Tauri.
    let id = session.persistentIdentifier().to_string();
    let label = format!(
        "ios-editor-{}",
        id.bytes().map(|b| format!("{b:02x}")).collect::<String>()
    );
    if app.get_webview_window(&label).is_some() {
        return Ok(());
    }
    let Some(mut config) = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == "main")
        .cloned()
    else {
        return Ok(());
    };
    config.label = label;
    WebviewWindowBuilder::from_config(app, &config)?
        .on_web_resource_request(crate::embedded_assets::correct)
        .build()?;
    Ok(())
}
