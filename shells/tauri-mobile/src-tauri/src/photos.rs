// SPDX-License-Identifier: MPL-2.0
//! Put a finished picture or video in the Photos library on iPhone and iPad.
//!
//! The export bridge has already written the file to Documents/Lolly. This
//! command hands Photos that file, not a decoded picture, so the library keeps
//! the original bytes with their metadata and content credentials.
//!
//! Lolly asks for add-only access. It can never read the library.

use serde::Serialize;

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PhotosOutcome {
    Saved,
    /// The person has not allowed Lolly to add to Photos.
    Denied,
    /// Photos did not take the file, or this platform has no Photos library.
    Refused,
}

/// Whether Photos takes this kind of file as a video. `None` is any other file.
fn video_kind(name: &str) -> Option<bool> {
    // One plain file name. A path never reaches the library.
    if name.starts_with('.') || name.contains(['/', '\\', '\0']) {
        return None;
    }
    let (_, extension) = name.rsplit_once('.')?;
    match extension.to_ascii_lowercase().as_str() {
        "png" | "jpg" | "jpeg" | "heic" | "webp" | "gif" => Some(false),
        "mp4" | "mov" => Some(true),
        _ => None,
    }
}

/// Add `Documents/Lolly/<name>` to the Photos library.
#[tauri::command]
pub async fn save_export_to_photos<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    name: String,
) -> Result<PhotosOutcome, String> {
    let Some(video) = video_kind(&name) else {
        return Ok(PhotosOutcome::Refused);
    };
    #[cfg(target_os = "ios")]
    {
        use tauri::Manager;
        let file = app
            .path()
            .document_dir()
            .map_err(|error| error.to_string())?
            .join("Lolly")
            .join(&name);
        if !file.is_file() {
            return Err("the exported file is not there".to_string());
        }
        let path = file
            .to_str()
            .ok_or("the file name is not text")?
            .to_string();
        ios::save(path, video).await
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (app, video);
        Ok(PhotosOutcome::Refused)
    }
}

#[cfg(target_os = "ios")]
mod ios {
    use super::PhotosOutcome;
    use block2::RcBlock;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool};
    use objc2::{class, msg_send};
    use objc2_foundation::{NSString, NSURL};
    use std::sync::Mutex;
    use tokio::sync::oneshot;

    #[link(name = "Photos", kind = "framework")]
    extern "C" {}

    // PHAccessLevel, PHAuthorizationStatus and PHAssetResourceType values.
    const ADD_ONLY: isize = 1;
    const AUTHORIZED: isize = 3;
    const LIMITED: isize = 4;
    const PHOTO: isize = 1;
    const VIDEO: isize = 2;

    pub async fn save(path: String, video: bool) -> Result<PhotosOutcome, String> {
        let status = ask().await.map_err(|error| error.to_string())?;
        if status != AUTHORIZED && status != LIMITED {
            return Ok(PhotosOutcome::Denied);
        }
        let added = add(path, video).await.map_err(|error| error.to_string())?;
        Ok(if added {
            PhotosOutcome::Saved
        } else {
            PhotosOutcome::Refused
        })
    }

    /// iOS shows its question the first time only, then answers at once.
    fn ask() -> oneshot::Receiver<isize> {
        let (tx, rx) = oneshot::channel();
        let tx = Mutex::new(Some(tx));
        let answered = RcBlock::new(move |status: isize| {
            if let Some(tx) = tx.lock().ok().and_then(|mut slot| slot.take()) {
                let _ = tx.send(status);
            }
        });
        unsafe {
            let _: () = msg_send![
                class!(PHPhotoLibrary),
                requestAuthorizationForAccessLevel: ADD_ONLY,
                handler: &*answered
            ];
        }
        rx
    }

    fn add(path: String, video: bool) -> oneshot::Receiver<bool> {
        let (tx, rx) = oneshot::channel();
        let tx = Mutex::new(Some(tx));
        let kind = if video { VIDEO } else { PHOTO };
        let change = RcBlock::new(move || unsafe {
            let url = NSURL::fileURLWithPath(&NSString::from_str(&path));
            let request: Option<Retained<AnyObject>> =
                msg_send![class!(PHAssetCreationRequest), creationRequestForAsset];
            if let Some(request) = request {
                let options: Option<&AnyObject> = None;
                let _: () = msg_send![&*request, addResourceWithType: kind, fileURL: &*url, options: options];
            }
        });
        let finished = RcBlock::new(move |added: Bool, _error: *mut AnyObject| {
            if let Some(tx) = tx.lock().ok().and_then(|mut slot| slot.take()) {
                let _ = tx.send(added.as_bool());
            }
        });
        unsafe {
            let library: Retained<AnyObject> =
                msg_send![class!(PHPhotoLibrary), sharedPhotoLibrary];
            let _: () =
                msg_send![&*library, performChanges: &*change, completionHandler: &*finished];
        }
        rx
    }
}

#[cfg(test)]
mod tests {
    use super::video_kind;

    #[test]
    fn takes_pictures_and_videos_only() {
        assert_eq!(video_kind("qr code.PNG"), Some(false));
        assert_eq!(video_kind("a.b.jpeg"), Some(false));
        assert_eq!(video_kind("reel.mp4"), Some(true));
        for other in ["deck.pdf", "logo.svg", "work.lolly", "png", ""] {
            assert_eq!(video_kind(other), None, "{other}");
        }
    }

    #[test]
    fn refuses_a_path() {
        for path in ["../a.png", "x/a.png", "x\\a.png", ".png"] {
            assert_eq!(video_kind(path), None, "{path}");
        }
    }
}
