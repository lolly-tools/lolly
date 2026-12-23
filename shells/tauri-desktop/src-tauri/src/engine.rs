// SPDX-License-Identifier: MPL-2.0
//! The web engine behind every window: Chromium on Linux, the system web view elsewhere.

#[cfg(target_os = "linux")]
pub fn selected() -> tauri_runtime_cef::Cef {
    // Chromium holds WebGPU back on some Linux drivers. Lolly cannot start without WebGPU
    // and only ever loads its own page here, so ask for every adapter the driver offers.
    let engine = tauri_runtime_cef::Cef::default().command_line_arg("enable-unsafe-webgpu", None::<String>);
    #[cfg(feature = "linux-engine-probe")]
    let engine = engine
        .command_line_arg("use-webgpu-adapter", Some("swiftshader"))
        .secret_storage(tauri_runtime_cef::SecretStorage::Mock)
        .remote_debugging(tauri_runtime_cef::RemoteDebugging::Port { port: 9333, allowed_origins: Vec::new() });
    engine
}

#[cfg(not(target_os = "linux"))]
pub fn selected() -> tauri_runtime_wry::Wry {
    tauri_runtime_wry::Wry::default()
}
