// SPDX-License-Identifier: MPL-2.0
//! Device sync through the person's own iCloud account on iPhone and iPad.
//!
//! The page (lib/icloud-sync.ts) sends and receives whole snapshots, encrypted first when the person set a passphrase;
//! ICloudBridge.swift keeps each one as a record in CloudKit's private database. Bytes
//! cross to Swift as a file in the app's cache folder, which this module removes again.
//!
//! `icloud_status` answers `unsupported` in every build without the iCloud entitlement,
//! and on every other platform, and the page then offers nothing.

use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request, Response};

/// As remote_fetch.rs: no snapshot larger than this is synced.
const MAX_BYTES: usize = 256 * 1024 * 1024;
const MAX_PATH: usize = 200;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    rev: String,
    updated_at: f64,
    size: u64,
}

#[derive(Serialize, Default, Debug)]
struct Ask {
    op: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    file: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    when: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    rev: Option<String>,
}

#[derive(Deserialize, Default, Debug)]
struct Answer {
    status: Option<String>,
    meta: Option<Meta>,
    error: Option<String>,
}

/// A record name for a store path: ASCII, and never two paths with one name.
fn record_name(path: &str) -> Result<String, String> {
    if path.is_empty() || path.len() > MAX_PATH {
        return Err("failed".into());
    }
    let mut name = String::from("p.");
    for byte in path.bytes() {
        match byte {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'.' => name.push(byte as char),
            _ => name.push_str(&format!("_{byte:02x}")),
        }
    }
    // CloudKit allows 255 characters.
    if name.len() > 255 {
        return Err("failed".into());
    }
    Ok(name)
}

/// What a conditional write asks for: a rev, "nothing stored yet", or neither.
fn condition(header: Option<&str>) -> (&'static str, Option<String>) {
    match header {
        None => ("any", None),
        Some("") => ("none", None),
        Some(rev) => ("match", Some(rev.to_string())),
    }
}

/// `[meta length, big endian u32][meta JSON][bytes]`, or empty when nothing is stored.
fn frame(meta: Option<&Meta>, bytes: &[u8]) -> Result<Vec<u8>, String> {
    let Some(meta) = meta else {
        return Ok(Vec::new());
    };
    let head = serde_json::to_vec(meta).map_err(|_| "failed".to_string())?;
    let mut out = Vec::with_capacity(4 + head.len() + bytes.len());
    out.extend_from_slice(&(head.len() as u32).to_be_bytes());
    out.extend_from_slice(&head);
    out.extend_from_slice(bytes);
    Ok(out)
}

fn settle(answer: Answer) -> Result<Answer, String> {
    match answer.error {
        Some(error) => Err(error),
        None => Ok(answer),
    }
}

#[tauri::command]
pub async fn icloud_status() -> String {
    ask(Ask {
        op: "status",
        ..Default::default()
    })
    .await
    .status
    .unwrap_or_else(|| "unavailable".into())
}

/// Which Apple Account is signed in: iCloud's own id for this app and account, which names
/// nobody. The page keeps the id beside its sync record, because a copy synced under one
/// account is no history for another. Empty when iCloud cannot say.
#[tauri::command]
pub async fn icloud_account() -> String {
    settle(
        ask(Ask {
            op: "account",
            ..Default::default()
        })
        .await,
    )
    .ok()
    .and_then(|answer| answer.status)
    .unwrap_or_default()
}

#[tauri::command]
pub async fn icloud_head(path: String) -> Result<Option<Meta>, String> {
    let name = Some(record_name(&path)?);
    Ok(settle(
        ask(Ask {
            op: "head",
            name,
            ..Default::default()
        })
        .await,
    )?
    .meta)
}

#[tauri::command]
pub async fn icloud_get<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    path: String,
) -> Result<Response, String> {
    let file = Scratch::new(&app)?;
    let answer = settle(
        ask(Ask {
            op: "get",
            name: Some(record_name(&path)?),
            file: Some(file.text()?),
            ..Default::default()
        })
        .await,
    )?;
    let bytes = match &answer.meta {
        Some(_) => std::fs::read(&file.0).map_err(|_| "failed")?,
        None => Vec::new(),
    };
    Ok(Response::new(frame(answer.meta.as_ref(), &bytes)?))
}

/// The bytes are the request body. `x-path` is the store path, percent-encoded, and
/// `x-if-rev` the condition: absent for any, empty for nothing stored yet, else a rev.
#[tauri::command]
pub async fn icloud_put<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    request: Request<'_>,
) -> Result<Meta, String> {
    let header = |name: &str| {
        request
            .headers()
            .get(name)
            .and_then(|value| value.to_str().ok())
    };
    let path = header("x-path").ok_or("failed")?;
    let path = url::form_urlencoded::parse(format!("p={}", path.replace('+', "%2B")).as_bytes())
        .next()
        .map(|(_, value)| value.into_owned())
        .ok_or("failed")?;
    let (when, rev) = condition(header("x-if-rev"));
    let listed;
    let bytes: &[u8] = match request.body() {
        InvokeBody::Raw(bytes) => bytes,
        // Tauri's fallback transport sends the same bytes as a list of numbers.
        InvokeBody::Json(value) => {
            listed = serde_json::from_value::<Vec<u8>>(value.clone()).map_err(|_| "failed")?;
            &listed
        }
    };
    if bytes.len() > MAX_BYTES {
        return Err("too-large".into());
    }
    let name = Some(record_name(&path)?);
    let file = Scratch::new(&app)?;
    std::fs::write(&file.0, bytes).map_err(|_| "failed")?;
    let file_text = Some(file.text()?);
    settle(
        ask(Ask {
            op: "put",
            name,
            file: file_text,
            when: Some(when),
            rev,
        })
        .await,
    )?
    .meta
    .ok_or_else(|| "failed".into())
}

#[tauri::command]
pub async fn icloud_remove(path: String) -> Result<(), String> {
    let name = Some(record_name(&path)?);
    settle(
        ask(Ask {
            op: "remove",
            name,
            ..Default::default()
        })
        .await,
    )
    .map(|_| ())
}

/// A file of this app's own that goes away with its command, however that ends.
struct Scratch(std::path::PathBuf);

impl Scratch {
    fn new<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> Result<Self, String> {
        use std::sync::atomic::{AtomicU64, Ordering};
        use tauri::Manager;
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let folder = app
            .path()
            .app_cache_dir()
            .map_err(|_| "failed")?
            .join("icloud");
        std::fs::create_dir_all(&folder).map_err(|_| "failed")?;
        let n = NEXT.fetch_add(1, Ordering::Relaxed);
        Ok(Self(
            folder.join(format!("{}-{n}.part", std::process::id())),
        ))
    }

    fn text(&self) -> Result<String, String> {
        self.0
            .to_str()
            .map(str::to_string)
            .ok_or_else(|| "failed".into())
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

#[cfg(not(target_os = "ios"))]
async fn ask(_ask: Ask) -> Answer {
    Answer {
        status: Some("unsupported".into()),
        error: Some("unsupported".into()),
        ..Default::default()
    }
}

#[cfg(target_os = "ios")]
async fn ask(ask: Ask) -> Answer {
    use std::ffi::c_void;
    use tokio::sync::oneshot;

    extern "C" {
        fn lolly_ios_icloud(
            json: *const u8,
            length: usize,
            context: *mut c_void,
            done: extern "C" fn(*mut c_void, *const u8, usize),
        );
    }
    /// Swift calls this exactly once, which gives the sender back to Rust.
    extern "C" fn done(context: *mut c_void, bytes: *const u8, length: usize) {
        let sender = unsafe { Box::from_raw(context.cast::<oneshot::Sender<Vec<u8>>>()) };
        let _ = sender.send(unsafe { std::slice::from_raw_parts(bytes, length) }.to_vec());
    }

    let failed = || Answer {
        error: Some("failed".into()),
        ..Default::default()
    };
    let Ok(json) = serde_json::to_vec(&ask) else {
        return failed();
    };
    let answered = {
        let (sender, answered) = oneshot::channel::<Vec<u8>>();
        let context = Box::into_raw(Box::new(sender)).cast::<c_void>();
        unsafe { lolly_ios_icloud(json.as_ptr(), json.len(), context, done) };
        answered
    };
    match answered.await {
        Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or_else(|_| failed()),
        Err(_) => failed(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn record_names_are_ascii_and_distinct() {
        assert_eq!(
            record_name("lolly-sync/snapshot.lolly").unwrap(),
            "p.lolly-sync_2fsnapshot.lolly"
        );
        assert_ne!(record_name("a_b").unwrap(), record_name("a/b").unwrap());
        assert_ne!(record_name("a_2fb").unwrap(), record_name("a/b").unwrap());
        assert!(record_name("lolly-backup/Café day 2.lolly")
            .unwrap()
            .is_ascii());
        assert!(record_name("").is_err());
        assert!(record_name(&"a".repeat(MAX_PATH + 1)).is_err());
        assert!(record_name(&"/".repeat(MAX_PATH)).is_err());
    }

    #[test]
    fn a_missing_header_an_empty_one_and_a_rev_are_three_conditions() {
        assert_eq!(condition(None), ("any", None));
        assert_eq!(condition(Some("")), ("none", None));
        assert_eq!(condition(Some("k1")), ("match", Some("k1".into())));
    }

    #[test]
    fn a_frame_holds_the_meta_and_the_bytes() {
        assert!(frame(None, b"x").unwrap().is_empty());
        let meta = Meta {
            rev: "k1".into(),
            updated_at: 5.0,
            size: 3,
        };
        let out = frame(Some(&meta), b"abc").unwrap();
        let head = u32::from_be_bytes(out[..4].try_into().unwrap()) as usize;
        assert_eq!(
            serde_json::from_slice::<Meta>(&out[4..4 + head]).unwrap(),
            meta
        );
        assert_eq!(&out[4 + head..], b"abc");
    }

    #[test]
    fn an_answer_with_an_error_is_an_error() {
        let answer: Answer = serde_json::from_str(r#"{"error":"conflict"}"#).unwrap();
        assert_eq!(settle(answer).unwrap_err(), "conflict");
        let answer: Answer =
            serde_json::from_str(r#"{"meta":{"rev":"k","updatedAt":1.5,"size":2}}"#).unwrap();
        assert_eq!(settle(answer).unwrap().meta.unwrap().size, 2);
    }
}
