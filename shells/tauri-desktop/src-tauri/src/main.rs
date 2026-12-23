#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// Chromium starts this same program again for its helper processes; they return here.
#[cfg_attr(target_os = "linux", tauri_runtime_cef::cef_entry_point)]
fn main() {
    lolly_desktop_lib::run()
}
