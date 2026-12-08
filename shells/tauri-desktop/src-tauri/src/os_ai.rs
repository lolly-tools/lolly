// SPDX-License-Identifier: MPL-2.0
//! Native OS-level on-device AI fast-path commands for the desktop shell.
//!
//! On macOS, delegates to `src/macos/os_ai_bridge.swift` for:
//!   - `os_ai_capabilities`: reports `platform: "apple"`, live `FoundationModels`
//!     availability (`reword`, `summarize`, `routeIntent`), and Apple Vision
//!     availability (`ocr`, `matte`).
//!   - `os_ai_reword`, `os_ai_summarize`, `os_ai_route_intent`: runs Apple
//!     Intelligence `SystemLanguageModel.default` on device when available.
//!   - `os_ai_ocr`: runs `VNRecognizeTextRequest` (`.accurate`, language
//!     correction enabled) and returns top-left pixel bounding boxes.
//!   - `os_ai_matte`: runs `VNGenerateForegroundInstanceMaskRequest` and returns
//!     base64 alpha plane bytes (for raw RGBA frames) or base64 PNG bytes.
//!
//! Non-macOS targets expose clean `platform: "none"` no-op stubs so callers fall
//! back immediately to Lolly's Chrome Built-in AI or pinned ONNX workers.

use serde::{Deserialize, Serialize};

/// Upper bound on base64 image payloads accepted over Tauri IPC (64 MiB encoded,
/// ~48 MiB raw RGBA or PNG/JPEG bytes).
const MAX_IMAGE_BASE64_LEN: usize = 64 * 1024 * 1024;
const MAX_TEXT_LEN: usize = 128 * 1024;
const MAX_DIMENSION: u32 = 8192;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OsAiCapabilities {
    pub platform: String,
    pub reword: bool,
    pub summarize: bool,
    pub route_intent: bool,
    pub matte: bool,
    pub ocr: bool,
}

impl OsAiCapabilities {
    pub fn none() -> Self {
        Self {
            platform: "none".to_string(),
            reword: false,
            summarize: false,
            route_intent: false,
            matte: false,
            ocr: false,
        }
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use base64::Engine;

    use super::{OsAiCapabilities, MAX_DIMENSION, MAX_IMAGE_BASE64_LEN, MAX_TEXT_LEN};

    extern "C" {
        fn lolly_macos_os_ai_free(ptr: *mut u8, len: usize);
        fn lolly_macos_os_ai_capabilities_json(out_len: *mut usize) -> *mut u8;
        fn lolly_macos_os_ai_reword_json(
            req_ptr: *const u8,
            req_len: usize,
            out_len: *mut usize,
        ) -> *mut u8;
        fn lolly_macos_os_ai_summarize_json(
            text_ptr: *const u8,
            text_len: usize,
            out_len: *mut usize,
        ) -> *mut u8;
        fn lolly_macos_os_ai_route_intent_json(
            req_ptr: *const u8,
            req_len: usize,
            out_len: *mut usize,
        ) -> *mut u8;
        fn lolly_macos_os_ai_ocr_json(
            img_ptr: *const u8,
            img_len: usize,
            width: usize,
            height: usize,
            lang_ptr: *const u8,
            lang_len: usize,
            single_line: bool,
            out_len: *mut usize,
        ) -> *mut u8;
        fn lolly_macos_os_ai_matte_bytes(
            img_ptr: *const u8,
            img_len: usize,
            width: usize,
            height: usize,
            max_edge: usize,
            out_len: *mut usize,
        ) -> *mut u8;
    }

    unsafe fn take_ffi_bytes(ptr: *mut u8, len: usize) -> Option<Vec<u8>> {
        if ptr.is_null() || len == 0 {
            return None;
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        let owned = slice.to_vec();
        lolly_macos_os_ai_free(ptr, len);
        Some(owned)
    }

    fn decode_image_base64(encoded: &str) -> Result<Vec<u8>, String> {
        let trimmed = encoded.trim();
        if trimmed.is_empty() || trimmed.len() > MAX_IMAGE_BASE64_LEN {
            return Err("image payload is empty or exceeds size limit".into());
        }
        let clean = match trimmed.find(',') {
            Some(idx) if trimmed[..idx].starts_with("data:") => &trimmed[idx + 1..],
            _ => trimmed,
        };
        base64::engine::general_purpose::STANDARD
            .decode(clean)
            .map_err(|e| format!("invalid base64 image payload: {e}"))
    }

    pub fn capabilities() -> OsAiCapabilities {
        let mut len = 0usize;
        let bytes = unsafe {
            let ptr = lolly_macos_os_ai_capabilities_json(&mut len);
            take_ffi_bytes(ptr, len)
        };
        bytes
            .and_then(|b| serde_json::from_slice::<OsAiCapabilities>(&b).ok())
            .unwrap_or_else(|| OsAiCapabilities {
                platform: "apple".to_string(),
                reword: false,
                summarize: false,
                route_intent: false,
                matte: true,
                ocr: true,
            })
    }

    pub fn reword(
        text: String,
        count: Option<usize>,
        system: Option<String>,
        tone: Option<String>,
    ) -> Result<Option<Vec<String>>, String> {
        let trimmed = text.trim();
        if trimmed.is_empty() || trimmed.len() > MAX_TEXT_LEN {
            return Ok(None);
        }
        let payload = serde_json::json!({
            "text": trimmed,
            "count": count.unwrap_or(1).clamp(1, 8),
            "system": system,
            "tone": tone,
        });
        let req = serde_json::to_vec(&payload).map_err(|e| e.to_string())?;
        let mut len = 0usize;
        let out = unsafe {
            let ptr = lolly_macos_os_ai_reword_json(req.as_ptr(), req.len(), &mut len);
            take_ffi_bytes(ptr, len)
        };
        let Some(bytes) = out else {
            return Ok(None);
        };
        let list = serde_json::from_slice::<Vec<String>>(&bytes).map_err(|e| e.to_string())?;
        Ok(if list.is_empty() { None } else { Some(list) })
    }

    pub fn summarize(text: String) -> Result<Option<String>, String> {
        let trimmed = text.trim();
        if trimmed.is_empty() || trimmed.len() > MAX_TEXT_LEN {
            return Ok(None);
        }
        let mut len = 0usize;
        let out = unsafe {
            let ptr = lolly_macos_os_ai_summarize_json(trimmed.as_ptr(), trimmed.len(), &mut len);
            take_ffi_bytes(ptr, len)
        };
        let Some(bytes) = out else {
            return Ok(None);
        };
        let summary = String::from_utf8(bytes).map_err(|e| e.to_string())?;
        let clean = summary.trim().to_string();
        Ok(if clean.is_empty() { None } else { Some(clean) })
    }

    pub fn route_intent(
        prompt: String,
        schema_json: String,
    ) -> Result<Option<serde_json::Value>, String> {
        let trimmed = prompt.trim();
        if trimmed.is_empty() || trimmed.len() > MAX_TEXT_LEN || schema_json.len() > MAX_TEXT_LEN {
            return Ok(None);
        }
        let payload = serde_json::json!({
            "prompt": trimmed,
            "schemaJson": schema_json,
        });
        let req = serde_json::to_vec(&payload).map_err(|e| e.to_string())?;
        let mut len = 0usize;
        let out = unsafe {
            let ptr = lolly_macos_os_ai_route_intent_json(req.as_ptr(), req.len(), &mut len);
            take_ffi_bytes(ptr, len)
        };
        let Some(bytes) = out else {
            return Ok(None);
        };
        let parsed =
            serde_json::from_slice::<serde_json::Value>(&bytes).map_err(|e| e.to_string())?;
        Ok(if parsed.is_object() { Some(parsed) } else { None })
    }

    pub fn ocr(
        image_base64: String,
        width: Option<u32>,
        height: Option<u32>,
        lang: Option<String>,
        single_line: Option<bool>,
    ) -> Result<Option<serde_json::Value>, String> {
        let w = width.unwrap_or(0);
        let h = height.unwrap_or(0);
        if w > MAX_DIMENSION || h > MAX_DIMENSION {
            return Err("image dimensions exceed Vision limit".into());
        }
        let bytes = decode_image_base64(&image_base64)?;
        let lang_str = lang.unwrap_or_default();
        let lang_bytes = lang_str.as_bytes();
        let lang_ptr = if lang_bytes.is_empty() {
            std::ptr::null()
        } else {
            lang_bytes.as_ptr()
        };
        let mut len = 0usize;
        let out = unsafe {
            let ptr = lolly_macos_os_ai_ocr_json(
                bytes.as_ptr(),
                bytes.len(),
                w as usize,
                h as usize,
                lang_ptr,
                lang_bytes.len(),
                single_line.unwrap_or(false),
                &mut len,
            );
            take_ffi_bytes(ptr, len)
        };
        let Some(json_bytes) = out else {
            return Ok(None);
        };
        let val =
            serde_json::from_slice::<serde_json::Value>(&json_bytes).map_err(|e| e.to_string())?;
        Ok(Some(val))
    }

    pub fn matte(
        image_base64: String,
        width: Option<u32>,
        height: Option<u32>,
        max_edge: Option<u32>,
    ) -> Result<Option<String>, String> {
        let w = width.unwrap_or(0);
        let h = height.unwrap_or(0);
        if w > MAX_DIMENSION || h > MAX_DIMENSION {
            return Err("image dimensions exceed Vision limit".into());
        }
        let bytes = decode_image_base64(&image_base64)?;
        let mut len = 0usize;
        let out = unsafe {
            let ptr = lolly_macos_os_ai_matte_bytes(
                bytes.as_ptr(),
                bytes.len(),
                w as usize,
                h as usize,
                max_edge.unwrap_or(0) as usize,
                &mut len,
            );
            take_ffi_bytes(ptr, len)
        };
        Ok(out.map(|raw| base64::engine::general_purpose::STANDARD.encode(raw)))
    }
}

#[tauri::command]
pub async fn os_ai_capabilities() -> OsAiCapabilities {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(macos::capabilities)
            .await
            .unwrap_or_else(|_| OsAiCapabilities::none())
    }
    #[cfg(not(target_os = "macos"))]
    {
        OsAiCapabilities::none()
    }
}

#[tauri::command]
pub async fn os_ai_reword(
    text: String,
    count: Option<usize>,
    system: Option<String>,
    tone: Option<String>,
) -> Result<Option<Vec<String>>, String> {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || macos::reword(text, count, system, tone))
            .await
            .map_err(|e| format!("os_ai_reword task failed: {e}"))?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (text, count, system, tone);
        Ok(None)
    }
}

#[tauri::command]
pub async fn os_ai_summarize(text: String) -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || macos::summarize(text))
            .await
            .map_err(|e| format!("os_ai_summarize task failed: {e}"))?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = text;
        Ok(None)
    }
}

#[tauri::command]
pub async fn os_ai_route_intent(
    prompt: String,
    schema_json: String,
) -> Result<Option<serde_json::Value>, String> {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || macos::route_intent(prompt, schema_json))
            .await
            .map_err(|e| format!("os_ai_route_intent task failed: {e}"))?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (prompt, schema_json);
        Ok(None)
    }
}

#[tauri::command]
pub async fn os_ai_ocr(
    image_base64: String,
    width: Option<u32>,
    height: Option<u32>,
    lang: Option<String>,
    single_line: Option<bool>,
) -> Result<Option<serde_json::Value>, String> {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            macos::ocr(image_base64, width, height, lang, single_line)
        })
        .await
        .map_err(|e| format!("os_ai_ocr task failed: {e}"))?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (image_base64, width, height, lang, single_line);
        Ok(None)
    }
}

#[tauri::command]
pub async fn os_ai_matte(
    image_base64: String,
    width: Option<u32>,
    height: Option<u32>,
    max_edge: Option<u32>,
) -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            macos::matte(image_base64, width, height, max_edge)
        })
        .await
        .map_err(|e| format!("os_ai_matte task failed: {e}"))?
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (image_base64, width, height, max_edge);
        Ok(None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn none_capabilities_serializes_in_camel_case() {
        let caps = OsAiCapabilities::none();
        let json = serde_json::to_value(&caps).expect("serialize");
        assert_eq!(json["platform"], "none");
        assert_eq!(json["routeIntent"], false);
        assert_eq!(json["ocr"], false);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn macos_capabilities_and_vision_ocr_execute_cleanly() {
        use base64::Engine;

        let caps = macos::capabilities();
        assert_eq!(caps.platform, "apple");
        assert!(caps.ocr);
        assert!(caps.matte);

        // Blank 32x16 white RGBA frame executes Vision OCR end-to-end without crashing.
        let rgba = vec![255u8; 32 * 16 * 4];
        let b64 = base64::engine::general_purpose::STANDARD.encode(&rgba);
        let ocr = macos::ocr(b64, Some(32), Some(16), Some("en-US".into()), Some(false))
            .expect("vision ocr succeeds")
            .expect("vision ocr payload");
        assert!(ocr["lines"].is_array());
        assert_eq!(ocr["lang"], "en-US");
    }
}
