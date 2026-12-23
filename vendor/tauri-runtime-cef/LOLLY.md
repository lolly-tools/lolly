# Changes to this copy

This is `tauri-runtime-cef` 3.0.0-alpha.8 from crates.io with two changes:

1. [tauri-apps/tauri#16210](https://github.com/tauri-apps/tauri/pull/16210): graphics switches reach
   Chromium's child processes. Without them no WebGPU adapter is found on Linux.
2. `src/cef_impl/request_handler.rs`: startup scripts go only into pages a frame opens. The
   released version also adds them to HTML files that a page fetches, which corrupts tool templates.

Go back to the released crate when both are fixed there.
