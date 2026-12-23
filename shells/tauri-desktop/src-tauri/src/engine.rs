// SPDX-License-Identifier: MPL-2.0
//! The web engine behind every window: Chromium on Linux, the system web view elsewhere.

#[cfg(target_os = "linux")]
pub fn selected() -> tauri_runtime_cef::Cef {
    // Chromium holds WebGPU back on some Linux drivers. Lolly cannot start without WebGPU
    // and only ever loads its own page here, so ask for every adapter the driver offers.
    // A switch with no value is ignored without its leading dashes.
    let engine = tauri_runtime_cef::Cef::default()
        .enable_features(["Vulkan"])
        .command_line_arg("--enable-unsafe-webgpu", None::<String>)
        .child_process_command_line_arg("--enable-unsafe-webgpu", None::<String>);
    #[cfg(feature = "linux-engine-probe")]
    let engine = probe(engine);
    engine
}

#[cfg(not(target_os = "linux"))]
pub fn selected() -> tauri_runtime_wry::Wry {
    tauri_runtime_wry::Wry::default()
}

/// The launch test (linux/engine-probe.mjs): an open debugging port, and any graphics
/// switches from the environment, for a machine with no graphics card.
#[cfg(all(target_os = "linux", feature = "linux-engine-probe"))]
fn probe(mut engine: tauri_runtime_cef::Cef) -> tauri_runtime_cef::Cef {
    for switch in std::env::var("LOLLY_ENGINE_SWITCHES").unwrap_or_default().split_whitespace() {
        let (key, value) = match switch.split_once('=') {
            Some((key, value)) => (key.to_string(), Some(value.to_string())),
            None => (switch.to_string(), None),
        };
        engine = engine.command_line_arg(key.clone(), value.clone()).child_process_command_line_arg(key, value);
    }
    engine
        .secret_storage(tauri_runtime_cef::SecretStorage::Mock)
        .remote_debugging(tauri_runtime_cef::RemoteDebugging::Port { port: 9333, allowed_origins: Vec::new() })
}
