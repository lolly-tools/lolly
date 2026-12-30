// SPDX-License-Identifier: MPL-2.0
//! The OS owns the launcher preference across scenes and launches.
use tauri::plugin::{Builder, TauriPlugin};

#[cfg(target_os = "android")]
struct Icons(tauri::plugin::PluginHandle<tauri::Wry>);

pub fn init() -> TauriPlugin<tauri::Wry> {
    Builder::new("app-icon")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                use tauri::Manager;
                _app.manage(Icons(
                    _api.register_android_plugin("tools.lolly.mobile", "AppIconPlugin")?,
                ));
            }
            Ok(())
        })
        .build()
}

#[cfg(target_os = "ios")]
async fn select(_app: tauri::AppHandle, choice: i32) -> Result<i32, String> {
    use tokio::sync::oneshot;
    extern "C" {
        fn lolly_app_icon(choice: i32, context: usize, done: extern "C" fn(usize, i32));
    }
    extern "C" fn done(context: usize, result: i32) {
        // SAFETY: Swift calls exactly once with the token from Box::into_raw.
        let tx = unsafe { Box::from_raw(context as *mut oneshot::Sender<i32>) };
        let _ = tx.send(result);
    }
    let (tx, rx) = oneshot::channel::<i32>();
    // SAFETY: no borrowed data crosses into the asynchronous UIKit callback.
    unsafe {
        lolly_app_icon(choice, Box::into_raw(Box::new(tx)) as usize, done);
    }
    rx.await.map_err(|e| e.to_string())
}

#[cfg(target_os = "android")]
async fn select(app: tauri::AppHandle, choice: i32) -> Result<i32, String> {
    use tauri::Manager;
    #[derive(serde::Deserialize)]
    struct Answer {
        choice: i32,
    }
    let icons = app.state::<Icons>();
    icons
        .0
        .run_mobile_plugin_async::<Answer>("appIcon", serde_json::json!({"choice":choice}))
        .await
        .map(|reply| reply.choice)
        .map_err(|e| e.to_string())
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
async fn select(_app: tauri::AppHandle, _choice: i32) -> Result<i32, String> {
    Err("Unavailable".into())
}

#[tauri::command]
pub async fn app_icon(app: tauri::AppHandle, choice: Option<String>) -> Result<String, String> {
    const NAMES: [&str; 3] = ["spearmint", "spring", "beach"];
    let index = match choice {
        Some(name) => NAMES
            .iter()
            .position(|&n| n == name)
            .ok_or("Unknown icon")? as i32,
        None => -1,
    };
    let result = select(app, index).await?;
    NAMES
        .get(result as usize)
        .map(|s| s.to_string())
        .ok_or_else(|| "Icon unavailable".into())
}
