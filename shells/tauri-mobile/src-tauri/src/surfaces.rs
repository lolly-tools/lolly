// SPDX-License-Identifier: MPL-2.0
//! Bounded native store for iOS and Android home-screen widgets, quick controls
//! and message sticker drawers.
//!
//! All reads and writes stay inside an application-owned `surfaces/` folder:
//!   - iOS: the `group.tools.lolly.mobile` shared container's
//!     `Library/Application Support/surfaces` (resolved via `SurfacesBridge.swift`),
//!     falling back to `<app_data_dir>/surfaces` when the group container is absent.
//!   - Android and host tests: `<app_data_dir>/surfaces` (`Context.filesDir/surfaces`).
//!
//! The webview never receives a raw filesystem grant for this folder; every payload
//! passes schema, count, basename, magic-byte, deep-link and byte-size checks here.

use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::Manager;

pub const SURFACES_SCHEMA: &str = "lolly/mobile-surfaces-v1";
pub const SURFACES_VERSION: u32 = 1;

pub const MAX_STATE_JSON_BYTES: usize = 128 * 1024;
pub const MAX_PINNED_CARD_BYTES: usize = 2 * 1024 * 1024;
pub const MAX_STICKER_BYTES: usize = 500 * 1024;
pub const MAX_STICKERS: usize = 24;
pub const MAX_QUICK_CREATE_ITEMS: usize = 8;
pub const MAX_SCHEDULE_ITEMS: usize = 12;

const MAX_DEEP_LINK_LEN: usize = 4096;
const MAX_TITLE_LEN: usize = 120;
const MAX_SUBTITLE_LEN: usize = 160;
const MAX_ID_LEN: usize = 64;
const MAX_STICKER_ID_LEN: usize = 48;
const IMAGES_SUBDIR: &str = "images";
const STATE_FILE_NAME: &str = "state.json";

static STORE_LOCK: Mutex<()> = Mutex::new(());

#[cfg(target_os = "ios")]
extern "C" {
    fn lolly_ios_surfaces_dir(buf: *mut u8, cap: usize) -> usize;
    fn lolly_ios_surfaces_reload();
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ImageFormat {
    Png,
    Webp,
}

impl ImageFormat {
    pub fn extension(self) -> &'static str {
        match self {
            ImageFormat::Png => "png",
            ImageFormat::Webp => "webp",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedCardV1 {
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    pub image_file: String,
    pub deep_link: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub web_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tool_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    pub pinned_at: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickCreateItemV1 {
    pub id: String,
    pub label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    pub deep_link: String,
    #[serde(default)]
    pub favourite: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleItemV1 {
    pub id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tool_id: Option<String>,
    pub channel: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    pub publish_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub format: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size: Option<String>,
    #[serde(default)]
    pub has_warning: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub warning_text: Option<String>,
    pub deep_link: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StickerItemV1 {
    pub id: String,
    pub label: String,
    pub image_file: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub deep_link: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub web_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    pub added_at: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SurfacesStateV1 {
    pub schema: String,
    pub version: u32,
    pub updated_at: u64,
    #[serde(default)]
    pub pinned_card: Option<PinnedCardV1>,
    #[serde(default)]
    pub quick_create: Vec<QuickCreateItemV1>,
    #[serde(default)]
    pub schedule: Vec<ScheduleItemV1>,
    #[serde(default)]
    pub stickers: Vec<StickerItemV1>,
}

impl SurfacesStateV1 {
    pub fn empty() -> Self {
        Self {
            schema: SURFACES_SCHEMA.to_string(),
            version: SURFACES_VERSION,
            updated_at: now_unix_ms(),
            pinned_card: None,
            quick_create: Vec::new(),
            schedule: Vec::new(),
            stickers: Vec::new(),
        }
    }
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinCardInput {
    pub title: String,
    #[serde(default)]
    pub subtitle: Option<String>,
    pub deep_link: String,
    #[serde(default)]
    pub web_url: Option<String>,
    #[serde(default)]
    pub tool_id: Option<String>,
    #[serde(default)]
    pub image_base64: Option<String>,
    #[serde(default)]
    pub image_bytes: Option<Vec<u8>>,
    #[serde(default)]
    pub width: Option<u32>,
    #[serde(default)]
    pub height: Option<u32>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickCreateInput {
    pub id: String,
    pub label: String,
    #[serde(default)]
    pub subtitle: Option<String>,
    #[serde(default)]
    pub icon: Option<String>,
    pub deep_link: String,
    #[serde(default)]
    pub favourite: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleItemInput {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub tool_id: Option<String>,
    pub channel: String,
    #[serde(default)]
    pub locale: Option<String>,
    pub publish_at: String,
    #[serde(default)]
    pub format: Option<String>,
    #[serde(default)]
    pub size: Option<String>,
    #[serde(default)]
    pub has_warning: bool,
    #[serde(default)]
    pub warning_text: Option<String>,
    pub deep_link: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddStickerInput {
    pub id: String,
    pub label: String,
    #[serde(default)]
    pub deep_link: Option<String>,
    #[serde(default)]
    pub web_url: Option<String>,
    #[serde(default)]
    pub image_base64: Option<String>,
    #[serde(default)]
    pub image_bytes: Option<Vec<u8>>,
    #[serde(default)]
    pub width: Option<u32>,
    #[serde(default)]
    pub height: Option<u32>,
}

fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn clean_text(raw: &str, max_chars: usize, field: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(format!("{field} must not be empty."));
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err(format!("{field} contains control characters."));
    }
    let count = trimmed.chars().count();
    if count > max_chars {
        return Err(format!("{field} exceeds {max_chars} characters."));
    }
    Ok(trimmed.to_string())
}

fn clean_optional_text(raw: Option<String>, max_chars: usize, field: &str) -> Result<Option<String>, String> {
    let Some(value) = raw else { return Ok(None) };
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err(format!("{field} contains control characters."));
    }
    if trimmed.chars().count() > max_chars {
        return Err(format!("{field} exceeds {max_chars} characters."));
    }
    Ok(Some(trimmed.to_string()))
}

pub fn validate_item_id(raw: &str, max_len: usize, field: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > max_len {
        return Err(format!("{field} must be 1..={max_len} ASCII characters."));
    }
    if !trimmed
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b':'))
    {
        return Err(format!("{field} contains invalid characters."));
    }
    if trimmed.starts_with('.') || trimmed.contains("..") {
        return Err(format!("{field} cannot start with a dot or contain '..'."));
    }
    Ok(trimmed.to_string())
}

pub fn validate_sticker_id(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > MAX_STICKER_ID_LEN {
        return Err(format!("Sticker id must be 1..={MAX_STICKER_ID_LEN} characters."));
    }
    let mut bytes = trimmed.bytes();
    let Some(first) = bytes.next() else {
        return Err("Sticker id must not be empty.".into());
    };
    if !(first.is_ascii_lowercase() || first.is_ascii_digit()) {
        return Err("Sticker id must start with a lowercase ASCII letter or digit.".into());
    }
    if !bytes.all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_') {
        return Err("Sticker id may contain only lowercase ASCII letters, digits, '-' and '_'.".into());
    }
    Ok(trimmed.to_string())
}

pub fn validate_basename_image(name: &str) -> Result<(), String> {
    if name.is_empty() || name.len() > 96 {
        return Err("Surface image filename length is invalid.".into());
    }
    if name.starts_with('.')
        || name.ends_with(".tmp")
        || name.contains(['/', '\\', ':', '\0'])
        || name.chars().any(|c| c.is_control())
    {
        return Err("Surface image filename must be a plain basename.".into());
    }
    let mut components = Path::new(name).components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => {}
        _ => return Err("Surface image filename must be a single path component.".into()),
    }
    let valid_pinned = name == "pinned-card.png" || name == "pinned-card.webp";
    let valid_sticker = name
        .strip_prefix("sticker-")
        .and_then(|rest| rest.strip_suffix(".png").or_else(|| rest.strip_suffix(".webp")))
        .is_some_and(|id| validate_sticker_id(id).is_ok());
    if !valid_pinned && !valid_sticker {
        return Err("Surface image filename does not match an allowed surface slot.".into());
    }
    Ok(())
}

pub fn validate_deep_link(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > MAX_DEEP_LINK_LEN {
        return Err("Surface deep link is empty or exceeds the length limit.".into());
    }
    if trimmed
        .chars()
        .any(|c| c.is_control() || c.is_whitespace() || matches!(c, '<' | '>' | '"' | '\'' | '\\'))
    {
        return Err("Surface deep link contains disallowed characters.".into());
    }
    let parsed = url::Url::parse(trimmed).map_err(|_| "Surface deep link is not a valid URL.".to_string())?;
    if parsed.scheme() != "lolly" {
        return Err("Surface deep link must use the lolly:// scheme.".into());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Surface deep link must not carry credentials.".into());
    }
    let has_target = parsed.host_str().is_some_and(|h| !h.is_empty())
        || parsed.path().trim_matches('/').len() > 0;
    if !has_target {
        return Err("Surface deep link must name a target route.".into());
    }
    Ok(trimmed.to_string())
}

pub fn validate_web_url(raw: Option<String>) -> Result<Option<String>, String> {
    let Some(candidate) = raw else { return Ok(None) };
    let trimmed = candidate.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    if trimmed.len() > MAX_DEEP_LINK_LEN
        || trimmed
            .chars()
            .any(|c| c.is_control() || c.is_whitespace() || matches!(c, '<' | '>' | '"' | '\'' | '\\'))
    {
        return Err("Surface web URL is invalid.".into());
    }
    let parsed = url::Url::parse(trimmed).map_err(|_| "Surface web URL is malformed.".to_string())?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("lolly.tools") {
        return Err("Surface web URL must be an https://lolly.tools link.".into());
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Surface web URL must not carry credentials.".into());
    }
    Ok(Some(trimmed.to_string()))
}

pub fn validate_iso_timestamp(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.len() < 10 || trimmed.len() > 40 {
        return Err("Schedule publishAt must be an ISO-8601 date or timestamp.".into());
    }
    let bytes = trimmed.as_bytes();
    let date_ok = bytes[0..4].iter().all(u8::is_ascii_digit)
        && bytes[4] == b'-'
        && bytes[5..7].iter().all(u8::is_ascii_digit)
        && bytes[7] == b'-'
        && bytes[8..10].iter().all(u8::is_ascii_digit);
    if !date_ok {
        return Err("Schedule publishAt must start with YYYY-MM-DD.".into());
    }
    if !bytes[10..]
        .iter()
        .all(|b| b.is_ascii_digit() || matches!(b, b'T' | b':' | b'.' | b'Z' | b'+' | b'-'))
    {
        return Err("Schedule publishAt contains invalid characters.".into());
    }
    Ok(trimmed.to_string())
}

pub fn decode_base64_capped(encoded: &str, max_decoded_bytes: usize) -> Result<Vec<u8>, String> {
    let trimmed = encoded.trim();
    if trimmed.is_empty() {
        return Err("Encoded image bytes are empty.".into());
    }
    let max_encoded = ((max_decoded_bytes + 2) / 3)
        .saturating_mul(4)
        .saturating_add(16);
    if trimmed.len() > max_encoded {
        return Err(format!("Image exceeds the {max_decoded_bytes}-byte limit."));
    }
    let mut out = Vec::with_capacity((trimmed.len() / 4) * 3);
    let mut quad = [0u8; 4];
    let mut qlen = 0usize;
    let mut pad = 0usize;

    for b in trimmed.bytes() {
        if matches!(b, b' ' | b'\n' | b'\r' | b'\t') {
            continue;
        }
        let val = if b == b'=' {
            pad += 1;
            if pad > 2 {
                return Err("Invalid base64 padding.".into());
            }
            0u8
        } else {
            if pad > 0 {
                return Err("Invalid base64 character after padding.".into());
            }
            match b {
                b'A'..=b'Z' => b - b'A',
                b'a'..=b'z' => b - b'a' + 26,
                b'0'..=b'9' => b - b'0' + 52,
                b'+' | b'-' => 62,
                b'/' | b'_' => 63,
                _ => return Err("Invalid base64 character.".into()),
            }
        };
        quad[qlen] = val;
        qlen += 1;
        if qlen == 4 {
            let n = ((quad[0] as u32) << 18)
                | ((quad[1] as u32) << 12)
                | ((quad[2] as u32) << 6)
                | (quad[3] as u32);
            out.push(((n >> 16) & 0xff) as u8);
            if pad < 2 {
                out.push(((n >> 8) & 0xff) as u8);
            }
            if pad == 0 {
                out.push((n & 0xff) as u8);
            }
            if out.len() > max_decoded_bytes {
                return Err(format!("Image exceeds the {max_decoded_bytes}-byte limit."));
            }
            qlen = 0;
        }
    }
    if qlen != 0 {
        if pad > 0 || qlen == 1 {
            return Err("Truncated base64 input.".into());
        }
        let n = ((quad[0] as u32) << 18)
            | ((quad[1] as u32) << 12)
            | (if qlen == 3 { (quad[2] as u32) << 6 } else { 0 });
        out.push(((n >> 16) & 0xff) as u8);
        if qlen == 3 {
            out.push(((n >> 8) & 0xff) as u8);
        }
        if out.len() > max_decoded_bytes {
            return Err(format!("Image exceeds the {max_decoded_bytes}-byte limit."));
        }
    }
    Ok(out)
}

fn extract_image_payload(
    image_base64: Option<String>,
    image_bytes: Option<Vec<u8>>,
    max_bytes: usize,
) -> Result<Vec<u8>, String> {
    if let Some(b64) = image_base64 {
        return decode_base64_capped(&b64, max_bytes);
    }
    if let Some(bytes) = image_bytes {
        if bytes.is_empty() || bytes.len() > max_bytes {
            return Err(format!("Image must be 1..={max_bytes} bytes."));
        }
        return Ok(bytes);
    }
    Err("Image payload is required.".into())
}

pub fn verify_image_bytes(bytes: &[u8], max_bytes: usize) -> Result<ImageFormat, String> {
    if bytes.is_empty() {
        return Err("Surface image must not be empty.".into());
    }
    if bytes.len() > max_bytes {
        return Err(format!("Surface image exceeds the {max_bytes}-byte cap."));
    }
    if bytes.len() >= 24 && bytes.starts_with(b"\x89PNG\r\n\x1a\n") && &bytes[12..16] == b"IHDR" {
        let width = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let height = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        if width == 0 || height == 0 || width > 8192 || height > 8192 {
            return Err("PNG dimensions are invalid or exceed 8192px.".into());
        }
        return Ok(ImageFormat::Png);
    }
    if bytes.len() >= 16
        && &bytes[0..4] == b"RIFF"
        && &bytes[8..12] == b"WEBP"
        && matches!(&bytes[12..16], b"VP8 " | b"VP8L" | b"VP8X")
    {
        return Ok(ImageFormat::Webp);
    }
    Err("Surface image must be a valid PNG or WebP.".into())
}

fn ensure_real_dir(path: &Path) -> Result<(), String> {
    if let Ok(meta) = fs::symlink_metadata(path) {
        if meta.file_type().is_symlink() || !meta.is_dir() {
            return Err("Surface storage path is not a regular directory.".into());
        }
        return Ok(());
    }
    if let Some(parent) = path.parent() {
        if let Ok(pmeta) = fs::symlink_metadata(parent) {
            if pmeta.file_type().is_symlink() {
                return Err("Surface parent path must not be a symlink.".into());
            }
        }
    }
    fs::create_dir_all(path).map_err(|e| format!("Could not create surfaces directory: {e}"))?;
    let meta = fs::symlink_metadata(path).map_err(|e| e.to_string())?;
    if meta.file_type().is_symlink() || !meta.is_dir() {
        return Err("Surface storage path is not a regular directory.".into());
    }
    Ok(())
}

fn validate_state_invariants(state: &SurfacesStateV1) -> Result<(), String> {
    if state.schema != SURFACES_SCHEMA || state.version != SURFACES_VERSION {
        return Err("Surface state schema or version is unsupported.".into());
    }
    if state.quick_create.len() > MAX_QUICK_CREATE_ITEMS {
        return Err(format!("Quick Create exceeds {MAX_QUICK_CREATE_ITEMS} items."));
    }
    if state.schedule.len() > MAX_SCHEDULE_ITEMS {
        return Err(format!("Schedule exceeds {MAX_SCHEDULE_ITEMS} items."));
    }
    if state.stickers.len() > MAX_STICKERS {
        return Err(format!("Stickers exceed {MAX_STICKERS} items."));
    }
    if let Some(card) = &state.pinned_card {
        clean_text(&card.title, MAX_TITLE_LEN, "Pinned card title")?;
        clean_optional_text(card.subtitle.clone(), MAX_SUBTITLE_LEN, "Pinned card subtitle")?;
        validate_basename_image(&card.image_file)?;
        if !card.image_file.starts_with("pinned-card.") {
            return Err("Pinned card image must use a pinned-card basename.".into());
        }
        validate_deep_link(&card.deep_link)?;
        validate_web_url(card.web_url.clone())?;
    }
    for item in &state.quick_create {
        validate_item_id(&item.id, MAX_ID_LEN, "Quick Create id")?;
        clean_text(&item.label, 80, "Quick Create label")?;
        clean_optional_text(item.subtitle.clone(), 120, "Quick Create subtitle")?;
        validate_deep_link(&item.deep_link)?;
    }
    for item in &state.schedule {
        validate_item_id(&item.id, 80, "Schedule id")?;
        clean_text(&item.title, MAX_TITLE_LEN, "Schedule title")?;
        clean_text(&item.channel, 48, "Schedule channel")?;
        validate_iso_timestamp(&item.publish_at)?;
        validate_deep_link(&item.deep_link)?;
    }
    for sticker in &state.stickers {
        validate_sticker_id(&sticker.id)?;
        clean_text(&sticker.label, 80, "Sticker label")?;
        validate_basename_image(&sticker.image_file)?;
        if !sticker.image_file.starts_with(&format!("sticker-{}.", sticker.id)) {
            return Err("Sticker filename does not match its id.".into());
        }
        if let Some(dl) = &sticker.deep_link {
            validate_deep_link(dl)?;
        }
        validate_web_url(sticker.web_url.clone())?;
    }
    Ok(())
}

pub fn read_state_in(dir: &Path) -> Result<SurfacesStateV1, String> {
    let state_path = dir.join(STATE_FILE_NAME);
    let meta = match fs::symlink_metadata(&state_path) {
        Ok(m) => m,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(SurfacesStateV1::empty()),
        Err(e) => return Err(format!("Could not inspect surfaces state: {e}")),
    };
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err("Surfaces state.json is not a regular file.".into());
    }
    if meta.len() > MAX_STATE_JSON_BYTES as u64 {
        return Err("Surfaces state.json exceeds the 128 KiB cap.".into());
    }
    let file = fs::File::open(&state_path).map_err(|e| format!("Could not open state.json: {e}"))?;
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    file.take(MAX_STATE_JSON_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Could not read state.json: {e}"))?;
    if bytes.len() > MAX_STATE_JSON_BYTES {
        return Err("Surfaces state.json exceeds the 128 KiB cap.".into());
    }
    let parsed: SurfacesStateV1 =
        serde_json::from_slice(&bytes).map_err(|e| format!("Invalid surfaces state.json: {e}"))?;
    validate_state_invariants(&parsed)?;
    Ok(parsed)
}

pub fn write_state_in(dir: &Path, state: &mut SurfacesStateV1) -> Result<(), String> {
    state.schema = SURFACES_SCHEMA.to_string();
    state.version = SURFACES_VERSION;
    state.updated_at = now_unix_ms();
    validate_state_invariants(state)?;
    let bytes = serde_json::to_vec_pretty(state).map_err(|e| e.to_string())?;
    if bytes.len() > MAX_STATE_JSON_BYTES {
        return Err("Serialized surfaces state exceeds the 128 KiB cap.".into());
    }
    ensure_real_dir(dir)?;
    crate::atomic_write::write_atomic(&dir.join(STATE_FILE_NAME), &bytes)
        .map_err(|e| format!("Could not write surfaces state: {e}"))
}

fn write_surface_image(dir: &Path, filename: &str, bytes: &[u8]) -> Result<(), String> {
    validate_basename_image(filename)?;
    ensure_real_dir(dir)?;
    let images_dir = dir.join(IMAGES_SUBDIR);
    ensure_real_dir(&images_dir)?;
    let target = images_dir.join(filename);
    crate::atomic_write::write_atomic(&target, bytes)
        .map_err(|e| format!("Could not write surface image: {e}"))
}

fn remove_surface_image_if_present(dir: &Path, filename: &str) {
    if validate_basename_image(filename).is_err() {
        return;
    }
    let target = dir.join(IMAGES_SUBDIR).join(filename);
    if let Ok(meta) = fs::symlink_metadata(&target) {
        if meta.is_file() && !meta.file_type().is_symlink() {
            let _ = fs::remove_file(&target);
        }
    }
}

pub fn pin_card_in(dir: &Path, input: Option<PinCardInput>) -> Result<SurfacesStateV1, String> {
    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    let mut state = read_state_in(dir).unwrap_or_else(|_| SurfacesStateV1::empty());
    let Some(pin) = input else {
        state.pinned_card = None;
        write_state_in(dir, &mut state)?;
        remove_surface_image_if_present(dir, "pinned-card.png");
        remove_surface_image_if_present(dir, "pinned-card.webp");
        return Ok(state);
    };
    let title = clean_text(&pin.title, MAX_TITLE_LEN, "Pinned card title")?;
    let subtitle = clean_optional_text(pin.subtitle, MAX_SUBTITLE_LEN, "Pinned card subtitle")?;
    let deep_link = validate_deep_link(&pin.deep_link)?;
    let web_url = validate_web_url(pin.web_url)?;
    let tool_id = match pin.tool_id {
        Some(ref raw) if !raw.trim().is_empty() => {
            Some(validate_item_id(raw, MAX_ID_LEN, "Pinned card toolId")?)
        }
        _ => None,
    };
    let bytes = extract_image_payload(pin.image_base64, pin.image_bytes, MAX_PINNED_CARD_BYTES)?;
    let fmt = verify_image_bytes(&bytes, MAX_PINNED_CARD_BYTES)?;
    let image_file = format!("pinned-card.{}", fmt.extension());
    let stale_file = match fmt {
        ImageFormat::Png => "pinned-card.webp",
        ImageFormat::Webp => "pinned-card.png",
    };
    write_surface_image(dir, &image_file, &bytes)?;
    state.pinned_card = Some(PinnedCardV1 {
        title,
        subtitle,
        image_file,
        deep_link,
        web_url,
        tool_id,
        width: pin.width.filter(|&w| w > 0 && w <= 8192),
        height: pin.height.filter(|&h| h > 0 && h <= 8192),
        pinned_at: now_unix_ms(),
    });
    write_state_in(dir, &mut state)?;
    remove_surface_image_if_present(dir, stale_file);
    Ok(state)
}

pub fn sync_quick_create_in(
    dir: &Path,
    items: Vec<QuickCreateInput>,
) -> Result<SurfacesStateV1, String> {
    if items.len() > MAX_QUICK_CREATE_ITEMS {
        return Err(format!("Quick Create accepts at most {MAX_QUICK_CREATE_ITEMS} items."));
    }
    let mut validated = Vec::with_capacity(items.len());
    for item in items {
        let id = validate_item_id(&item.id, MAX_ID_LEN, "Quick Create id")?;
        let label = clean_text(&item.label, 80, "Quick Create label")?;
        let subtitle = clean_optional_text(item.subtitle, 120, "Quick Create subtitle")?;
        let icon = match item.icon {
            Some(ref raw) if !raw.trim().is_empty() => {
                Some(validate_item_id(raw, 40, "Quick Create icon")?)
            }
            _ => None,
        };
        let deep_link = validate_deep_link(&item.deep_link)?;
        validated.push(QuickCreateItemV1 {
            id,
            label,
            subtitle,
            icon,
            deep_link,
            favourite: item.favourite,
        });
    }
    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    let mut state = read_state_in(dir).unwrap_or_else(|_| SurfacesStateV1::empty());
    state.quick_create = validated;
    write_state_in(dir, &mut state)?;
    Ok(state)
}

pub fn sync_schedule_in(
    dir: &Path,
    items: Vec<ScheduleItemInput>,
) -> Result<SurfacesStateV1, String> {
    if items.len() > MAX_SCHEDULE_ITEMS {
        return Err(format!("Schedule accepts at most {MAX_SCHEDULE_ITEMS} items."));
    }
    let mut validated = Vec::with_capacity(items.len());
    for item in items {
        let id = validate_item_id(&item.id, 80, "Schedule id")?;
        let title = clean_text(&item.title, MAX_TITLE_LEN, "Schedule title")?;
        let tool_id = match item.tool_id {
            Some(ref raw) if !raw.trim().is_empty() => {
                Some(validate_item_id(raw, MAX_ID_LEN, "Schedule toolId")?)
            }
            _ => None,
        };
        let channel = clean_text(&item.channel, 48, "Schedule channel")?;
        let locale = clean_optional_text(item.locale, 32, "Schedule locale")?;
        let publish_at = validate_iso_timestamp(&item.publish_at)?;
        let format = clean_optional_text(item.format, 24, "Schedule format")?;
        let size = clean_optional_text(item.size, 40, "Schedule size")?;
        let warning_text = clean_optional_text(item.warning_text, MAX_SUBTITLE_LEN, "Schedule warning")?;
        let deep_link = validate_deep_link(&item.deep_link)?;
        validated.push(ScheduleItemV1 {
            id,
            title,
            tool_id,
            channel,
            locale,
            publish_at,
            format,
            size,
            has_warning: item.has_warning,
            warning_text,
            deep_link,
        });
    }
    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    let mut state = read_state_in(dir).unwrap_or_else(|_| SurfacesStateV1::empty());
    state.schedule = validated;
    write_state_in(dir, &mut state)?;
    Ok(state)
}

pub fn add_sticker_in(dir: &Path, input: AddStickerInput) -> Result<SurfacesStateV1, String> {
    let id = validate_sticker_id(&input.id)?;
    let label = clean_text(&input.label, 80, "Sticker label")?;
    let deep_link = match input.deep_link {
        Some(ref raw) if !raw.trim().is_empty() => Some(validate_deep_link(raw)?),
        _ => None,
    };
    let web_url = validate_web_url(input.web_url)?;
    let bytes = extract_image_payload(input.image_base64, input.image_bytes, MAX_STICKER_BYTES)?;
    let fmt = verify_image_bytes(&bytes, MAX_STICKER_BYTES)?;
    let image_file = format!("sticker-{id}.{}", fmt.extension());
    let stale_ext = match fmt {
        ImageFormat::Png => "webp",
        ImageFormat::Webp => "png",
    };
    let stale_file = format!("sticker-{id}.{stale_ext}");

    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    let mut state = read_state_in(dir).unwrap_or_else(|_| SurfacesStateV1::empty());
    let existing_idx = state.stickers.iter().position(|s| s.id == id);
    if existing_idx.is_none() && state.stickers.len() >= MAX_STICKERS {
        return Err(format!("Sticker drawer is full (maximum {MAX_STICKERS} stickers)."));
    }

    write_surface_image(dir, &image_file, &bytes)?;
    let entry = StickerItemV1 {
        id,
        label,
        image_file,
        deep_link,
        web_url,
        width: input.width.filter(|&w| w > 0 && w <= 4096),
        height: input.height.filter(|&h| h > 0 && h <= 4096),
        added_at: now_unix_ms(),
    };
    if let Some(idx) = existing_idx {
        state.stickers[idx] = entry;
    } else {
        state.stickers.insert(0, entry);
    }
    write_state_in(dir, &mut state)?;
    remove_surface_image_if_present(dir, &stale_file);
    Ok(state)
}

pub fn remove_sticker_in(dir: &Path, raw_id: &str) -> Result<SurfacesStateV1, String> {
    let id = validate_sticker_id(raw_id)?;
    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    let mut state = read_state_in(dir).unwrap_or_else(|_| SurfacesStateV1::empty());
    state.stickers.retain(|s| s.id != id);
    write_state_in(dir, &mut state)?;
    remove_surface_image_if_present(dir, &format!("sticker-{id}.png"));
    remove_surface_image_if_present(dir, &format!("sticker-{id}.webp"));
    Ok(state)
}

pub fn clear_all_in(dir: &Path) -> Result<(), String> {
    let _guard = STORE_LOCK.lock().map_err(|_| "Surface store lock poisoned.".to_string())?;
    match fs::symlink_metadata(dir) {
        Ok(meta) => {
            if meta.file_type().is_symlink() {
                return Err("Refusing to clear a symlinked surfaces directory.".into());
            }
            if meta.is_dir() {
                fs::remove_dir_all(dir)
                    .map_err(|e| format!("Could not remove surfaces directory: {e}"))?;
            }
            Ok(())
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Could not inspect surfaces directory: {e}")),
    }
}

#[cfg(target_os = "ios")]
fn ios_group_surfaces_dir() -> Option<PathBuf> {
    let mut buf = vec![0u8; 2048];
    let written = unsafe { lolly_ios_surfaces_dir(buf.as_mut_ptr(), buf.len()) };
    if written == 0 || written > buf.len() {
        return None;
    }
    let path_str = std::str::from_utf8(&buf[..written]).ok()?;
    if !path_str.starts_with('/') {
        return None;
    }
    Some(PathBuf::from(path_str))
}

fn resolve_surfaces_dir<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> Result<PathBuf, String> {
    #[cfg(target_os = "ios")]
    if let Some(group_dir) = ios_group_surfaces_dir() {
        return Ok(group_dir);
    }
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("No app data directory: {e}"))?;
    Ok(base.join("surfaces"))
}

fn notify_native_surfaces() {
    #[cfg(target_os = "ios")]
    unsafe {
        lolly_ios_surfaces_reload();
    }
}

#[tauri::command]
pub async fn mobile_surfaces_get_state<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || read_state_in(&dir))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn mobile_surfaces_pin_card<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    input: Option<PinCardInput>,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    let state = tauri::async_runtime::spawn_blocking(move || pin_card_in(&dir, input))
        .await
        .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(state)
}

#[tauri::command]
pub async fn mobile_surfaces_sync_quick_create<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    items: Vec<QuickCreateInput>,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    let state = tauri::async_runtime::spawn_blocking(move || sync_quick_create_in(&dir, items))
        .await
        .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(state)
}

#[tauri::command]
pub async fn mobile_surfaces_sync_schedule<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    items: Vec<ScheduleItemInput>,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    let state = tauri::async_runtime::spawn_blocking(move || sync_schedule_in(&dir, items))
        .await
        .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(state)
}

#[tauri::command]
pub async fn mobile_surfaces_add_sticker<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    input: AddStickerInput,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    let state = tauri::async_runtime::spawn_blocking(move || add_sticker_in(&dir, input))
        .await
        .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(state)
}

#[tauri::command]
pub async fn mobile_surfaces_remove_sticker<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    id: String,
) -> Result<SurfacesStateV1, String> {
    let dir = resolve_surfaces_dir(&app)?;
    let state = tauri::async_runtime::spawn_blocking(move || remove_sticker_in(&dir, &id))
        .await
        .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(state)
}

#[tauri::command]
pub async fn mobile_surfaces_clear_all<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
) -> Result<(), String> {
    let primary = resolve_surfaces_dir(&app)?;
    let fallback = app.path().app_data_dir().ok().map(|d| d.join("surfaces"));
    tauri::async_runtime::spawn_blocking(move || {
        clear_all_in(&primary)?;
        if let Some(other) = fallback {
            if other != primary {
                clear_all_in(&other)?;
            }
        }
        Ok::<(), String>(())
    })
    .await
    .map_err(|e| e.to_string())??;
    notify_native_surfaces();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TestDir(PathBuf);
    impl TestDir {
        fn new() -> Self {
            let dir = std::env::temp_dir().join(format!(
                "lolly-surfaces-{}-{}",
                std::process::id(),
                TEST_COUNTER.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }
        fn surfaces(&self) -> PathBuf {
            self.0.join("surfaces")
        }
    }
    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn tiny_png() -> Vec<u8> {
        // Valid 1x1 RGBA PNG header + IHDR + minimal payload bytes.
        let mut out = Vec::new();
        out.extend_from_slice(b"\x89PNG\r\n\x1a\n");
        out.extend_from_slice(&13u32.to_be_bytes());
        out.extend_from_slice(b"IHDR");
        out.extend_from_slice(&64u32.to_be_bytes());
        out.extend_from_slice(&64u32.to_be_bytes());
        out.extend_from_slice(&[8, 6, 0, 0, 0, 0, 0, 0, 0]);
        out
    }

    fn tiny_webp() -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(b"RIFF");
        out.extend_from_slice(&20u32.to_le_bytes());
        out.extend_from_slice(b"WEBP");
        out.extend_from_slice(b"VP8L");
        out.extend_from_slice(&[0u8; 12]);
        out
    }

    #[test]
    fn empty_directory_returns_default_v1_state() {
        let td = TestDir::new();
        let state = read_state_in(&td.surfaces()).unwrap();
        assert_eq!(state.schema, SURFACES_SCHEMA);
        assert_eq!(state.version, 1);
        assert!(state.pinned_card.is_none());
        assert!(state.quick_create.is_empty());
        assert!(state.schedule.is_empty());
        assert!(state.stickers.is_empty());
    }

    #[test]
    fn validates_png_and_webp_magic_bytes_and_size_caps() {
        assert_eq!(
            verify_image_bytes(&tiny_png(), MAX_STICKER_BYTES).unwrap(),
            ImageFormat::Png
        );
        assert_eq!(
            verify_image_bytes(&tiny_webp(), MAX_STICKER_BYTES).unwrap(),
            ImageFormat::Webp
        );
        assert!(verify_image_bytes(b"", MAX_STICKER_BYTES).is_err());
        assert!(verify_image_bytes(b"<svg xmlns='http://www.w3.org/2000/svg'></svg>", MAX_STICKER_BYTES).is_err());
        assert!(verify_image_bytes(b"\xff\xd8\xff\xe0jpeg-not-accepted", MAX_STICKER_BYTES).is_err());

        let mut oversized_sticker = tiny_png();
        oversized_sticker.resize(MAX_STICKER_BYTES + 1, 0);
        assert!(verify_image_bytes(&oversized_sticker, MAX_STICKER_BYTES).is_err());
        assert!(verify_image_bytes(&oversized_sticker, MAX_PINNED_CARD_BYTES).is_ok());

        let mut oversized_pin = tiny_png();
        oversized_pin.resize(MAX_PINNED_CARD_BYTES + 1, 0);
        assert!(verify_image_bytes(&oversized_pin, MAX_PINNED_CARD_BYTES).is_err());
    }

    #[test]
    fn enforces_basename_only_filenames_and_sticker_ids() {
        assert!(validate_basename_image("pinned-card.png").is_ok());
        assert!(validate_basename_image("pinned-card.webp").is_ok());
        assert!(validate_basename_image("sticker-badge_01.png").is_ok());
        assert!(validate_basename_image("sticker-qr-card.webp").is_ok());

        for bad in [
            "",
            "../pinned-card.png",
            "images/pinned-card.png",
            "sticker-../escape.png",
            "sticker-.hidden.png",
            "sticker-UPPER.png",
            "pinned-card.png.tmp",
            "arbitrary.png",
            "pinned-card.jpg",
        ] {
            assert!(validate_basename_image(bad).is_err(), "expected rejection for {bad}");
        }
    }

    #[test]
    fn enforces_lolly_deep_link_and_first_party_web_url() {
        assert!(validate_deep_link("lolly://design").is_ok());
        assert!(validate_deep_link("lolly://tool/qr-code?value=hello").is_ok());
        assert!(validate_deep_link("lolly://batch").is_ok());

        for bad in [
            "",
            "lolly://",
            "https://lolly.tools/design",
            "javascript:alert(1)",
            "file:///etc/passwd",
            "lolly://tool/qr-code with space",
            "lolly://user:pass@design",
        ] {
            assert!(validate_deep_link(bad).is_err(), "expected deep-link rejection for {bad}");
        }

        assert!(validate_web_url(Some("https://lolly.tools/t/qr-code".into())).is_ok());
        assert!(validate_web_url(None).is_ok());
        assert!(validate_web_url(Some("http://lolly.tools/t/qr-code".into())).is_err());
        assert!(validate_web_url(Some("https://evil.example/t/qr-code".into())).is_err());
    }

    #[test]
    fn pins_replaces_and_unpins_card_atomically() {
        let td = TestDir::new();
        let dir = td.surfaces();

        let state = pin_card_in(
            &dir,
            Some(PinCardInput {
                title: "Event Pass QR".into(),
                subtitle: Some("Hall 4 Booth".into()),
                deep_link: "lolly://tool/qr-code?slot=booth".into(),
                web_url: Some("https://lolly.tools/t/qr-code".into()),
                tool_id: Some("qr-code".into()),
                image_base64: None,
                image_bytes: Some(tiny_png()),
                width: Some(600),
                height: Some(600),
            }),
        )
        .unwrap();
        assert_eq!(state.pinned_card.as_ref().unwrap().image_file, "pinned-card.png");
        assert!(dir.join("images/pinned-card.png").is_file());

        // Replacing with WebP cleans up the old PNG so stale bytes do not linger.
        let state2 = pin_card_in(
            &dir,
            Some(PinCardInput {
                title: "Updated Pass".into(),
                subtitle: None,
                deep_link: "lolly://design".into(),
                web_url: None,
                tool_id: Some("design".into()),
                image_base64: None,
                image_bytes: Some(tiny_webp()),
                width: Some(800),
                height: Some(400),
            }),
        )
        .unwrap();
        assert_eq!(state2.pinned_card.as_ref().unwrap().image_file, "pinned-card.webp");
        assert!(dir.join("images/pinned-card.webp").is_file());
        assert!(!dir.join("images/pinned-card.png").exists());

        // Unpinning removes both the state entry and the image file.
        let unpinned = pin_card_in(&dir, None).unwrap();
        assert!(unpinned.pinned_card.is_none());
        assert!(!dir.join("images/pinned-card.webp").exists());
    }

    #[test]
    fn enforces_collection_caps_for_quick_create_schedule_and_stickers() {
        let td = TestDir::new();
        let dir = td.surfaces();

        let too_many_qc: Vec<QuickCreateInput> = (0..=MAX_QUICK_CREATE_ITEMS)
            .map(|i| QuickCreateInput {
                id: format!("qc-{i}"),
                label: format!("Tool {i}"),
                subtitle: None,
                icon: Some("star".into()),
                deep_link: format!("lolly://tool/t-{i}"),
                favourite: true,
            })
            .collect();
        assert!(sync_quick_create_in(&dir, too_many_qc).is_err());

        let valid_qc: Vec<QuickCreateInput> = (0..MAX_QUICK_CREATE_ITEMS)
            .map(|i| QuickCreateInput {
                id: format!("qc-{i}"),
                label: format!("Tool {i}"),
                subtitle: None,
                icon: Some("star".into()),
                deep_link: format!("lolly://tool/t-{i}"),
                favourite: i >= 3,
            })
            .collect();
        assert_eq!(
            sync_quick_create_in(&dir, valid_qc).unwrap().quick_create.len(),
            MAX_QUICK_CREATE_ITEMS
        );

        let too_many_sched: Vec<ScheduleItemInput> = (0..=MAX_SCHEDULE_ITEMS)
            .map(|i| ScheduleItemInput {
                id: format!("row-{i}"),
                title: format!("Launch {i}"),
                tool_id: Some("announcement-card".into()),
                channel: "linkedin".into(),
                locale: Some("en-US".into()),
                publish_at: "2027-06-12T09:00:00Z".into(),
                format: Some("png".into()),
                size: Some("1200x628 px".into()),
                has_warning: false,
                warning_text: None,
                deep_link: "lolly://batch".into(),
            })
            .collect();
        assert!(sync_schedule_in(&dir, too_many_sched).is_err());

        for i in 0..MAX_STICKERS {
            add_sticker_in(
                &dir,
                AddStickerInput {
                    id: format!("s{i:02}"),
                    label: format!("Sticker {i}"),
                    deep_link: Some("lolly://design".into()),
                    web_url: None,
                    image_base64: None,
                    image_bytes: Some(tiny_png()),
                    width: Some(256),
                    height: Some(256),
                },
            )
            .unwrap();
        }
        // Adding a 25th distinct sticker fails closed.
        let overflow = add_sticker_in(
            &dir,
            AddStickerInput {
                id: "s99".into(),
                label: "Overflow".into(),
                deep_link: None,
                web_url: None,
                image_base64: None,
                image_bytes: Some(tiny_png()),
                width: None,
                height: None,
            },
        );
        assert!(overflow.is_err());

        // Removing one frees a slot and deletes its image file.
        let after_remove = remove_sticker_in(&dir, "s00").unwrap();
        assert_eq!(after_remove.stickers.len(), MAX_STICKERS - 1);
        assert!(!dir.join("images/sticker-s00.png").exists());
    }

    #[test]
    fn base64_payload_roundtrips_and_clear_all_wipes_directory() {
        let td = TestDir::new();
        let dir = td.surfaces();
        // Base64 of tiny_png()
        const ALPHABET: &[u8; 64] =
            b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let raw = tiny_png();
        let mut b64 = String::new();
        for chunk in raw.chunks(3) {
            let b0 = chunk[0] as u32;
            let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
            let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
            let n = (b0 << 16) | (b1 << 8) | b2;
            b64.push(ALPHABET[((n >> 18) & 0x3f) as usize] as char);
            b64.push(ALPHABET[((n >> 12) & 0x3f) as usize] as char);
            b64.push(if chunk.len() > 1 {
                ALPHABET[((n >> 6) & 0x3f) as usize] as char
            } else {
                '='
            });
            b64.push(if chunk.len() > 2 {
                ALPHABET[(n & 0x3f) as usize] as char
            } else {
                '='
            });
        }
        assert_eq!(decode_base64_capped(&b64, MAX_STICKER_BYTES).unwrap(), raw);

        add_sticker_in(
            &dir,
            AddStickerInput {
                id: "chameleon".into(),
                label: "Chameleon".into(),
                deep_link: Some("lolly://assets".into()),
                web_url: Some("https://lolly.tools/t/qr-code".into()),
                image_base64: Some(b64),
                image_bytes: None,
                width: Some(64),
                height: Some(64),
            },
        )
        .unwrap();
        assert!(dir.join("state.json").is_file());
        assert!(dir.join("images/sticker-chameleon.png").is_file());

        clear_all_in(&dir).unwrap();
        assert!(!dir.exists());
        assert!(read_state_in(&dir).unwrap().stickers.is_empty());
    }

    #[test]
    fn oversized_state_json_is_rejected_on_read() {
        let td = TestDir::new();
        let dir = td.surfaces();
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("state.json"), vec![b' '; MAX_STATE_JSON_BYTES + 1]).unwrap();
        assert!(read_state_in(&dir).is_err());
    }
}
