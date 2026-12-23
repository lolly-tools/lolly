// SPDX-License-Identifier: MPL-2.0
//! Creative apps on this computer: find them and give them the brand's colours
//! (plan 443). Three commands, main window only (presentation_windows.rs):
//!
//!   - `creative_apps_detect` looks for a fixed list of apps. It runs when the person
//!     opens the list in Settings, and sends nothing anywhere.
//!   - `creative_app_add` puts one palette file in one app's own palettes folder.
//!   - `creative_app_remove` takes that file away again.
//!
//! The page names an app and hands over a palette. It never names a path, and it never
//! supplies code: the folders come from `apps.json` and the Blender script is built
//! into this binary. A copy of every file written is kept in Lolly's own data folder,
//! so a file the person has since changed is neither replaced nor deleted.

use std::ffi::OsString;
use std::io::ErrorKind;
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use serde::{Deserialize, Serialize};
use tauri::Manager;

use crate::atomic_write::write_atomic;

const REGISTRY: &str = include_str!("../../../tauri-shared/creative-apps/apps.json");
const BLENDER_SCRIPT: &str = include_str!("../../../tauri-shared/creative-apps/lolly_brand.py");
const MAX_PALETTE: usize = 256 * 1024;
static BUSY: Mutex<()> = Mutex::new(());

#[derive(Deserialize)]
struct Registry {
    apps: Vec<App>,
}

#[derive(Deserialize)]
struct App {
    id: String,
    name: String,
    /// `gpl` for a palette file, `blender` for the palette with the script that reads it.
    file: String,
    mac: Mac,
    windows: Windows,
    linux: Linux,
}

#[derive(Deserialize)]
struct Mac {
    bundles: Vec<String>,
    base: String,
    sub: String,
}

#[derive(Deserialize)]
struct Windows {
    /// How the app's Start menu shortcut begins.
    #[cfg_attr(not(windows), allow(dead_code))]
    menu: String,
    /// The environment variable that holds the folder `base` starts from.
    root: String,
    base: String,
    sub: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Linux {
    #[cfg_attr(any(windows, target_os = "macos"), allow(dead_code))]
    desktop: Vec<String>,
    base: String,
    sub: String,
    flatpak: String,
    flatpak_base: String,
}

fn registry() -> &'static [App] {
    static APPS: OnceLock<Vec<App>> = OnceLock::new();
    APPS.get_or_init(|| serde_json::from_str::<Registry>(REGISTRY).map(|r| r.apps).unwrap_or_default())
}

/// One app found on this computer, as the page sees it.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Found {
    id: &'static str,
    name: &'static str,
    /// `new-app` (the app has not made its folders yet), `none`, `current`, `older` or
    /// `edited` (the person changed the file since).
    state: &'static str,
}

/// Which system's rules apply. A value rather than `cfg!`, so every rule is tested on
/// every system.
#[derive(Clone, Copy, PartialEq, Debug)]
enum System {
    Mac,
    Windows,
    Linux,
}

const HERE: System = if cfg!(target_os = "macos") {
    System::Mac
} else if cfg!(windows) {
    System::Windows
} else {
    System::Linux
};

// ── the pure parts ────────────────────────────────────────────────────────────

/// A palette file and nothing else: the exact shape `paletteGpl` writes.
fn check_palette(text: &str) -> Result<(), String> {
    let bad = || Err("This is not a palette.".to_string());
    if text.len() > MAX_PALETTE || text.chars().any(|c| c.is_control() && c != '\n' && c != '\t') {
        return bad();
    }
    let mut lines = text.lines();
    if lines.next() != Some("GIMP Palette") {
        return bad();
    }
    let mut colours = 0;
    for line in lines {
        if line.is_empty() || line.starts_with('#') || line.starts_with("Name:") || line.starts_with("Columns:") {
            continue;
        }
        let mut parts = line.split_whitespace();
        if !(0..3).all(|_| parts.next().is_some_and(|p| p.parse::<u8>().is_ok())) {
            return bad();
        }
        colours += 1;
    }
    if colours == 0 {
        return Err("There are no colours to add.".into());
    }
    Ok(())
}

/// A design system's short name, as it appears in a file name.
fn check_slug(slug: &str) -> Result<(), String> {
    let plain = !slug.is_empty()
        && slug.len() <= 60
        && slug.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-');
    if plain { Ok(()) } else { Err("This name cannot be used for a file.".into()) }
}

/// The files one app gets: name and contents.
fn files_for(app: &App, slug: &str, palette: &str) -> Vec<(String, Vec<u8>)> {
    if app.file == "blender" {
        // Blender runs every script in this folder, so there is one, whatever the brand.
        return vec![
            ("lolly_brand.gpl".into(), palette.as_bytes().to_vec()),
            ("lolly_brand.py".into(), BLENDER_SCRIPT.as_bytes().to_vec()),
        ];
    }
    vec![(format!("lolly-{slug}.gpl"), palette.as_bytes().to_vec())]
}

/// `3.2` as (3, 2). Anything else in the folder ("backup", "3.2-old") is not a version.
fn version_of(name: &str) -> Option<Vec<u32>> {
    name.split('.').map(|part| part.parse().ok()).collect()
}

/// Follow `base` below `root`, taking the newest numbered folder for `{version}`. Every
/// part must already exist: the app makes these folders the first time it runs.
fn resolve_base(root: &Path, base: &str) -> Option<PathBuf> {
    let mut at = root.to_path_buf();
    for part in base.split('/') {
        if part == "{version}" {
            let newest = std::fs::read_dir(&at)
                .ok()?
                .flatten()
                .take(1000)
                .filter(|entry| entry.path().is_dir())
                .filter_map(|entry| Some((version_of(entry.file_name().to_str()?)?, entry.path())))
                .max_by(|a, b| a.0.cmp(&b.0))?;
            at = newest.1;
        } else {
            at = at.join(part);
            if !at.is_dir() {
                return None;
            }
        }
    }
    Some(at)
}

/// The folder a Linux path starts from, and the rest of the path. A person can move
/// `.config` and `.local/share` with the XDG variables.
fn xdg_root<'a>(home: &Path, base: &'a str, env: &dyn Fn(&str) -> Option<OsString>) -> (PathBuf, &'a str) {
    for (prefix, key) in [(".config/", "XDG_CONFIG_HOME"), (".local/share/", "XDG_DATA_HOME")] {
        if let Some(rest) = base.strip_prefix(prefix) {
            if let Some(root) = env(key).map(PathBuf::from).filter(|p| p.is_absolute()) {
                return (root, rest);
            }
        }
    }
    (home.to_path_buf(), base)
}

/// Where an app keeps its palettes, or `None` when it has not run yet.
fn folder_for(app: &App, system: System, home: &Path, env: &dyn Fn(&str) -> Option<OsString>, flatpak_only: bool) -> Option<PathBuf> {
    match system {
        System::Mac => Some(resolve_base(home, &app.mac.base)?.join(&app.mac.sub)),
        System::Windows => {
            let root = env(&app.windows.root).map(PathBuf::from).filter(|p| p.is_absolute())?;
            Some(resolve_base(&root, &app.windows.base)?.join(&app.windows.sub))
        }
        System::Linux => {
            let native = || {
                let (root, base) = xdg_root(home, &app.linux.base, env);
                resolve_base(&root, base)
            };
            let flatpak = || resolve_base(&home.join(".var/app").join(&app.linux.flatpak), &app.linux.flatpak_base);
            // A package that was removed leaves its settings behind, so the one that is
            // installed now is asked first.
            let base = if flatpak_only { flatpak().or_else(native) } else { native().or_else(flatpak) }?;
            Some(base.join(&app.linux.sub))
        }
    }
}

/// Make `sub` below an existing folder. A link on the way is refused, so a write cannot
/// be led somewhere else.
fn make_folder(folder: &Path, base: &Path) -> Result<(), String> {
    let rest = folder.strip_prefix(base).map_err(|_| "The folder is outside the app's own.".to_string())?;
    let mut at = base.to_path_buf();
    for part in rest.components() {
        let Component::Normal(part) = part else { return Err("The folder is outside the app's own.".into()) };
        at.push(part);
        match std::fs::symlink_metadata(&at) {
            Ok(meta) if meta.is_dir() => {}
            Ok(_) => return Err("The app's palettes folder is a link, so Lolly left it alone.".into()),
            Err(_) => std::fs::create_dir(&at).map_err(|e| e.to_string())?,
        }
    }
    Ok(())
}

/// What Lolly wrote for one app and design system: copies of the files, and where they went.
struct Receipt {
    dir: PathBuf,
}

impl Receipt {
    fn new(data: &Path, app: &App, slug: &str) -> Self {
        let slug = if app.file == "blender" { "brand" } else { slug };
        Receipt { dir: data.join("creative-apps").join(&app.id).join(slug) }
    }
    fn folder(&self) -> Option<PathBuf> {
        std::fs::read_to_string(self.dir.join("folder")).ok().map(PathBuf::from).filter(|p| p.is_absolute())
    }
    /// The files written, with the bytes they held.
    fn files(&self) -> Vec<(String, Vec<u8>)> {
        let Ok(entries) = std::fs::read_dir(&self.dir) else { return Vec::new() };
        entries
            .flatten()
            .filter_map(|entry| {
                let name = entry.file_name().into_string().ok()?;
                if !name.starts_with("lolly") {
                    return None;
                }
                Some((name, std::fs::read(entry.path()).ok()?))
            })
            .collect()
    }
    fn save(&self, folder: &Path, files: &[(String, Vec<u8>)]) -> Result<(), String> {
        std::fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        for (name, bytes) in files {
            write_atomic(&self.dir.join(name), bytes).map_err(|e| e.to_string())?;
        }
        write_atomic(&self.dir.join("folder"), folder.to_string_lossy().as_bytes()).map_err(|e| e.to_string())
    }
}

/// Whether the file on disk is still the one Lolly wrote.
fn untouched(path: &Path, written: &[u8]) -> bool {
    std::fs::symlink_metadata(path).map(|m| m.is_file() && m.len() == written.len() as u64).unwrap_or(false)
        && std::fs::read(path).map(|bytes| bytes == written).unwrap_or(false)
}

fn state_of(app: &App, folder: Option<&Path>, receipt: &Receipt, slug: &str, palette: &str) -> &'static str {
    let Some(folder) = folder else { return "new-app" };
    let written = receipt.files();
    // An app that moved to a new version's folder starts there with nothing.
    if written.is_empty() || receipt.folder().as_deref() != Some(folder) {
        return "none";
    }
    if written.iter().any(|(name, _)| !folder.join(name).exists()) {
        return "none";
    }
    if written.iter().any(|(name, bytes)| !untouched(&folder.join(name), bytes)) {
        return "edited";
    }
    let wanted = files_for(app, slug, palette);
    let same = wanted.iter().all(|file| written.contains(file));
    if same { "current" } else { "older" }
}

fn add_files(app: &App, folder: &Path, base: &Path, receipt: &Receipt, slug: &str, palette: &str) -> Result<(), String> {
    let files = files_for(app, slug, palette);
    let written = receipt.files();
    let mut fresh = Vec::new();
    for (name, bytes) in &files {
        let path = folder.join(name);
        match std::fs::symlink_metadata(&path) {
            Ok(_) => {}
            Err(e) if e.kind() == ErrorKind::NotFound => {
                fresh.push(path);
                continue;
            }
            Err(e) => return Err(e.to_string()),
        }
        // The same bytes are Lolly's too: an earlier try can have stopped half way.
        let ours = untouched(&path, bytes) || written.iter().any(|(n, old)| n == name && untouched(&path, old));
        if !ours {
            return Err(format!("{} has its own changes to {name}, so Lolly left it alone.", app.name));
        }
    }
    make_folder(folder, base)?;
    let old = receipt.folder().filter(|old| old != folder);
    let done = files
        .iter()
        .try_for_each(|(name, bytes)| write_atomic(&folder.join(name), bytes).map_err(|e| e.to_string()))
        .and_then(|()| receipt.save(folder, &files));
    if done.is_err() {
        // All or nothing: no script stays behind without a record of where it is.
        for (name, bytes) in files.iter().filter(|(name, _)| fresh.contains(&folder.join(name))) {
            remove_untouched(folder, std::slice::from_ref(&(name.clone(), bytes.clone())));
        }
        return done;
    }
    // A new version of the app has its own folder; leave nothing behind in the old one.
    if let Some(old) = old {
        remove_untouched(&old, &written);
    }
    Ok(())
}

/// What became of the files Lolly was asked to take away.
#[derive(PartialEq, Debug, Clone, Copy, PartialOrd, Eq, Ord)]
enum Removed {
    All,
    /// A file holds the person's own changes, so it stays.
    KeptEdits,
    /// A file is still Lolly's and could not be deleted.
    Failed,
}

fn remove_untouched(folder: &Path, written: &[(String, Vec<u8>)]) -> Removed {
    let mut worst = Removed::All;
    for (name, bytes) in written {
        let path = folder.join(name);
        let one = match std::fs::symlink_metadata(&path) {
            Err(e) if e.kind() == ErrorKind::NotFound => Removed::All,
            Err(_) => Removed::Failed,
            Ok(_) if !untouched(&path, bytes) => Removed::KeptEdits,
            Ok(_) if std::fs::remove_file(&path).is_ok() => Removed::All,
            Ok(_) => Removed::Failed,
        };
        worst = worst.max(one);
    }
    worst
}

fn remove_files(app: &App, receipt: &Receipt) -> Result<(), String> {
    let written = receipt.files();
    let result = receipt.folder().map_or(Removed::All, |folder| remove_untouched(&folder, &written));
    if result == Removed::Failed {
        // Keep the record, so Remove can be tried again.
        return Err(format!("Lolly could not delete the palette in {}. Close the app and try again.", app.name));
    }
    // Forget an edited file too: once it holds the person's own changes it is theirs.
    let _ = std::fs::remove_dir_all(&receipt.dir);
    if result == Removed::All { Ok(()) } else { Err(format!("The palette in {} has your own changes, so Lolly left it there.", app.name)) }
}

// ── finding the apps ──────────────────────────────────────────────────────────

#[cfg(target_os = "macos")]
fn installed(home: &Path) -> Vec<&'static App> {
    let mut found: Vec<&'static App> = Vec::new();
    for dir in [PathBuf::from("/Applications"), home.join("Applications")] {
        let Ok(entries) = std::fs::read_dir(&dir) else { continue };
        for entry in entries.flatten().take(4000) {
            if entry.path().extension().and_then(|e| e.to_str()) != Some("app") {
                continue;
            }
            let info = entry.path().join("Contents/Info.plist");
            if std::fs::metadata(&info).map(|m| !m.is_file() || m.len() > 1024 * 1024).unwrap_or(true) {
                continue;
            }
            let Ok(value) = plist::Value::from_file(&info) else { continue };
            let Some(id) = value.as_dictionary().and_then(|d| d.get("CFBundleIdentifier")).and_then(|v| v.as_string()) else { continue };
            if let Some(app) = registry().iter().find(|app| app.mac.bundles.iter().any(|b| b == id)) {
                if !found.iter().any(|seen| seen.id == app.id) {
                    found.push(app);
                }
            }
        }
    }
    found
}

/// Start menu shortcuts whose name begins with the app's own, one folder deep.
#[cfg(windows)]
fn installed(_home: &Path) -> Vec<&'static App> {
    let mut names: Vec<String> = Vec::new();
    for key in ["ProgramData", "APPDATA"] {
        let Some(root) = std::env::var_os(key) else { continue };
        let menu = PathBuf::from(root).join("Microsoft\\Windows\\Start Menu\\Programs");
        let mut dirs = vec![menu.clone()];
        if let Ok(entries) = std::fs::read_dir(&menu) {
            dirs.extend(entries.flatten().take(2000).map(|e| e.path()).filter(|p| p.is_dir()));
        }
        for dir in dirs {
            let Ok(entries) = std::fs::read_dir(&dir) else { continue };
            names.extend(
                entries.flatten().take(500).filter_map(|e| e.file_name().into_string().ok()).filter(|n| n.to_lowercase().ends_with(".lnk")),
            );
        }
    }
    registry().iter().filter(|app| names.iter().any(|name| shortcut_is(name, &app.windows.menu))).collect()
}

#[cfg(not(any(windows, target_os = "macos")))]
fn desktop_dirs(home: &Path) -> Vec<PathBuf> {
    let xdg = std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).filter(|p| p.is_absolute());
    crate::agents::linux_desktop_dirs(Some(home), xdg.as_deref())
}

/// Whether the app is here as a Flatpak and in no other form. Some apps use one name
/// for both, and only the folder it was found in tells them apart.
#[cfg(not(any(windows, target_os = "macos")))]
fn flatpak_only(app: &App, home: &Path) -> bool {
    let id = format!("{}.desktop", app.linux.flatpak);
    let (flatpak, native): (Vec<PathBuf>, Vec<PathBuf>) =
        desktop_dirs(home).into_iter().partition(|dir| dir.components().any(|c| c.as_os_str() == "flatpak"));
    flatpak.iter().any(|dir| dir.join(&id).is_file())
        && !native.iter().any(|dir| app.linux.desktop.iter().any(|name| dir.join(name).is_file()))
}

#[cfg(any(windows, target_os = "macos"))]
fn flatpak_only(_app: &App, _home: &Path) -> bool {
    false
}

#[cfg(not(any(windows, target_os = "macos")))]
fn installed(home: &Path) -> Vec<&'static App> {
    let dirs = desktop_dirs(home);
    registry()
        .iter()
        .filter(|app| {
            let flatpak = format!("{}.desktop", app.linux.flatpak);
            app.linux.desktop.iter().chain(std::iter::once(&flatpak)).any(|id| dirs.iter().any(|dir| dir.join(id).is_file()))
        })
        .collect()
}

/// `GIMP 3.2.lnk` is GIMP; `Blender Launcher Guide.lnk` still counts, `GIMPshop.lnk` does not.
#[cfg_attr(not(windows), allow(dead_code))]
fn shortcut_is(file: &str, menu: &str) -> bool {
    file.to_lowercase().strip_prefix(&menu.to_lowercase()).is_some_and(|rest| !rest.starts_with(|c: char| c.is_alphanumeric()))
}

// ── commands ──────────────────────────────────────────────────────────────────

fn home() -> Result<PathBuf, String> {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" })
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or_else(|| "Lolly could not find your home folder.".into())
}

fn data_dir<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn app_named(id: &str) -> Result<&'static App, String> {
    registry().iter().find(|app| app.id == id).ok_or_else(|| "Lolly does not know that app.".into())
}

fn env(key: &str) -> Option<OsString> {
    std::env::var_os(key)
}

#[tauri::command]
pub async fn creative_apps_detect<R: tauri::Runtime>(app: tauri::AppHandle<R>, slug: String, palette: String) -> Result<Vec<Found>, String> {
    check_slug(&slug)?;
    let (home, data) = (home()?, data_dir(&app)?);
    tauri::async_runtime::spawn_blocking(move || {
        let _one = BUSY.lock();
        installed(&home)
            .into_iter()
            .map(|app| {
                let folder = folder_for(app, HERE, &home, &env, flatpak_only(app, &home));
                let receipt = Receipt::new(&data, app, &slug);
                Found { id: &app.id, name: &app.name, state: state_of(app, folder.as_deref(), &receipt, &slug, &palette) }
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn creative_app_add<R: tauri::Runtime>(app: tauri::AppHandle<R>, app_id: String, slug: String, palette: String) -> Result<(), String> {
    check_slug(&slug)?;
    check_palette(&palette)?;
    let target = app_named(&app_id)?;
    let (home, data) = (home()?, data_dir(&app)?);
    tauri::async_runtime::spawn_blocking(move || {
        let _one = BUSY.lock();
        let folder = folder_for(target, HERE, &home, &env, flatpak_only(target, &home)).ok_or_else(|| format!("Open {} once, then try again.", target.name))?;
        let sub = match HERE {
            System::Mac => &target.mac.sub,
            System::Windows => &target.windows.sub,
            System::Linux => &target.linux.sub,
        };
        let base = folder.ancestors().nth(sub.split('/').count()).ok_or("The app's folder was not found.")?.to_path_buf();
        add_files(target, &folder, &base, &Receipt::new(&data, target, &slug), &slug, &palette)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn creative_app_remove<R: tauri::Runtime>(app: tauri::AppHandle<R>, app_id: String, slug: String) -> Result<(), String> {
    check_slug(&slug)?;
    let target = app_named(&app_id)?;
    let data = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let _one = BUSY.lock();
        remove_files(target, &Receipt::new(&data, target, &slug))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    const PALETTE: &str = "GIMP Palette\nName: Demo\nColumns: 0\n#\n255 128   0\tBrand Orange\n  0   0   0\tBrand Ink\n";
    const NEWER: &str = "GIMP Palette\nName: Demo\nColumns: 0\n#\n  1   2   3\tBrand New\n";

    fn no_env(_: &str) -> Option<OsString> {
        None
    }

    struct Rig {
        _tmp: tempfile::TempDir,
        base: PathBuf,
        folder: PathBuf,
        data: PathBuf,
    }

    fn rig(app: &App) -> Rig {
        let tmp = tempfile::tempdir().unwrap();
        let home = tmp.path().join("home");
        fs::create_dir_all(home.join(app.mac.base.replace("{version}", "3.2"))).unwrap();
        let folder = folder_for(app, System::Mac, &home, &no_env, false).unwrap();
        Rig { base: home.join(app.mac.base.replace("{version}", "3.2")), folder, data: tmp.path().join("data"), _tmp: tmp }
    }

    #[test]
    fn the_registry_reads_and_every_folder_stays_below_its_root() {
        assert!(registry().len() >= 5);
        for app in registry() {
            for path in [&app.mac.base, &app.mac.sub, &app.windows.base, &app.windows.sub, &app.linux.base, &app.linux.sub, &app.linux.flatpak_base] {
                assert!(Path::new(path).components().all(|c| matches!(c, Component::Normal(_))), "{}: {path}", app.id);
            }
            assert!(["gpl", "blender"].contains(&app.file.as_str()));
        }
    }

    #[test]
    fn only_a_palette_is_accepted() {
        assert!(check_palette(PALETTE).is_ok());
        for bad in ["", "import os", "GIMP Palette\n", "GIMP Palette\nimport os\n", "GIMP Palette\n256 0 0\tx\n", "GIMP Palette\n1 2 3\tx\u{0}\n"] {
            assert!(check_palette(bad).is_err(), "{bad:?}");
        }
        assert!(check_palette(&format!("GIMP Palette\n1 2 3\t{}", "x".repeat(MAX_PALETTE))).is_err());
        for bad in ["", "../x", "a/b", "A", "a.b", "a\\b"] {
            assert!(check_slug(bad).is_err(), "{bad:?}");
        }
        assert!(check_slug("lolly-demo-2").is_ok());
    }

    #[test]
    fn the_newest_version_folder_is_used_and_an_unopened_app_has_none() {
        let tmp = tempfile::tempdir().unwrap();
        let gimp = app_named("gimp").unwrap();
        assert_eq!(folder_for(gimp, System::Mac, tmp.path(), &no_env, false), None);
        let root = tmp.path().join("Library/Application Support/GIMP");
        for name in ["2.10", "3.0", "3.2", "3.2-backup", "old"] {
            fs::create_dir_all(root.join(name)).unwrap();
        }
        assert_eq!(folder_for(gimp, System::Mac, tmp.path(), &no_env, false), Some(root.join("3.2/palettes")));
        // 2.10 is newer than 2.8, though it sorts before it as text.
        assert!(version_of("2.10") > version_of("2.8"));
    }

    #[test]
    fn windows_and_flatpak_folders_resolve() {
        let tmp = tempfile::tempdir().unwrap();
        let blender = app_named("blender").unwrap();
        fs::create_dir_all(tmp.path().join("Blender Foundation/Blender/5.3")).unwrap();
        let root = tmp.path().as_os_str().to_os_string();
        let found = folder_for(blender, System::Windows, Path::new("/none"), &|key| (key == "APPDATA").then(|| root.clone()), false);
        assert_eq!(found, Some(tmp.path().join("Blender Foundation/Blender/5.3/scripts/startup")));
        fs::create_dir_all(tmp.path().join(".var/app/org.gimp.GIMP/config/GIMP/3.2")).unwrap();
        let gimp = folder_for(app_named("gimp").unwrap(), System::Linux, tmp.path(), &no_env, false);
        assert_eq!(gimp, Some(tmp.path().join(".var/app/org.gimp.GIMP/config/GIMP/3.2/palettes")));
    }

    #[test]
    fn a_palette_is_added_updated_and_removed() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let state = |palette: &str| state_of(app, Some(&r.folder), &receipt, "demo", palette);
        assert_eq!(state(PALETTE), "none");
        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        assert_eq!(fs::read_to_string(r.folder.join("lolly-demo.gpl")).unwrap(), PALETTE);
        assert_eq!(state(PALETTE), "current");
        assert_eq!(state(NEWER), "older");
        add_files(app, &r.folder, &r.base, &receipt, "demo", NEWER).unwrap();
        assert_eq!(state(NEWER), "current");
        remove_files(app, &receipt).unwrap();
        assert!(!r.folder.join("lolly-demo.gpl").exists());
        assert!(!receipt.dir.exists());
        assert_eq!(state(NEWER), "none");
    }

    #[test]
    fn a_file_the_person_owns_or_edited_is_never_touched() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let path = r.folder.join("lolly-demo.gpl");
        fs::create_dir_all(&r.folder).unwrap();
        fs::write(&path, "mine").unwrap();
        assert!(add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "mine");
        fs::remove_file(&path).unwrap();

        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        fs::write(&path, "edited").unwrap();
        assert_eq!(state_of(app, Some(&r.folder), &receipt, "demo", PALETTE), "edited");
        assert!(add_files(app, &r.folder, &r.base, &receipt, "demo", NEWER).is_err());
        assert!(remove_files(app, &receipt).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "edited");
    }

    #[test]
    fn linux_follows_the_xdg_folders_and_the_kind_that_is_installed() {
        let tmp = tempfile::tempdir().unwrap();
        let gimp = app_named("gimp").unwrap();
        for at in [".config/GIMP/3.0", ".var/app/org.gimp.GIMP/config/GIMP/3.2", "moved/GIMP/3.2"] {
            fs::create_dir_all(tmp.path().join(at)).unwrap();
        }
        let native = tmp.path().join(".config/GIMP/3.0/palettes");
        let flatpak = tmp.path().join(".var/app/org.gimp.GIMP/config/GIMP/3.2/palettes");
        assert_eq!(folder_for(gimp, System::Linux, tmp.path(), &no_env, false), Some(native));
        assert_eq!(folder_for(gimp, System::Linux, tmp.path(), &no_env, true), Some(flatpak));
        let moved = tmp.path().join("moved").into_os_string();
        let env = |key: &str| (key == "XDG_CONFIG_HOME").then(|| moved.clone());
        assert_eq!(folder_for(gimp, System::Linux, tmp.path(), &env, false), Some(tmp.path().join("moved/GIMP/3.2/palettes")));
    }

    #[test]
    fn an_add_that_fails_leaves_nothing_and_can_be_tried_again() {
        let app = app_named("blender").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        // A file where the record's folder belongs makes the last step fail.
        fs::create_dir_all(r.data.join("creative-apps")).unwrap();
        fs::write(r.data.join("creative-apps/blender"), "in the way").unwrap();
        assert!(add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).is_err());
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 0);
        fs::remove_file(r.data.join("creative-apps/blender")).unwrap();
        // The same bytes with no record are taken as Lolly's own.
        fs::write(r.folder.join("lolly_brand.gpl"), PALETTE).unwrap();
        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        assert_eq!(state_of(app, Some(&r.folder), &receipt, "demo", PALETTE), "current");
    }

    #[cfg(unix)]
    #[test]
    fn a_file_that_cannot_be_deleted_keeps_its_record() {
        use std::os::unix::fs::PermissionsExt;
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        fs::set_permissions(&r.folder, fs::Permissions::from_mode(0o555)).unwrap();
        let probe = fs::write(r.folder.join("probe"), "").is_ok(); // root ignores the mode
        let first = remove_files(app, &receipt);
        fs::set_permissions(&r.folder, fs::Permissions::from_mode(0o755)).unwrap();
        if !probe {
            assert!(first.is_err());
            assert!(receipt.dir.exists());
            remove_files(app, &receipt).unwrap();
        }
        assert!(!r.folder.join("lolly-demo.gpl").exists());
    }

    #[test]
    fn a_new_app_version_takes_the_palette_with_it() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        let next = r.base.with_file_name("3.4");
        fs::create_dir_all(&next).unwrap();
        let folder = next.join("palettes");
        assert_eq!(state_of(app, Some(&folder), &receipt, "demo", PALETTE), "none");
        add_files(app, &folder, &next, &receipt, "demo", PALETTE).unwrap();
        assert!(folder.join("lolly-demo.gpl").exists());
        assert!(!r.folder.join("lolly-demo.gpl").exists());
    }

    #[test]
    fn blender_gets_the_built_in_script_whatever_the_page_sends() {
        let app = app_named("blender").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).unwrap();
        assert_eq!(fs::read_to_string(r.folder.join("lolly_brand.py")).unwrap(), BLENDER_SCRIPT);
        assert_eq!(fs::read_to_string(r.folder.join("lolly_brand.gpl")).unwrap(), PALETTE);
        remove_files(app, &receipt).unwrap();
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 0);
    }

    #[cfg(unix)]
    #[test]
    fn a_linked_folder_or_file_is_refused() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let elsewhere = tempfile::tempdir().unwrap();
        std::os::unix::fs::symlink(elsewhere.path(), &r.folder).unwrap();
        assert!(add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).is_err());
        assert_eq!(fs::read_dir(elsewhere.path()).unwrap().count(), 0);
        fs::remove_file(&r.folder).unwrap();
        fs::create_dir(&r.folder).unwrap();
        fs::write(elsewhere.path().join("target"), "safe").unwrap();
        std::os::unix::fs::symlink(elsewhere.path().join("target"), r.folder.join("lolly-demo.gpl")).unwrap();
        assert!(add_files(app, &r.folder, &r.base, &receipt, "demo", PALETTE).is_err());
        assert_eq!(fs::read_to_string(elsewhere.path().join("target")).unwrap(), "safe");
    }

    #[test]
    fn shortcuts_match_whole_names() {
        assert!(shortcut_is("GIMP 3.2.lnk", "GIMP"));
        assert!(shortcut_is("Inkscape.lnk", "Inkscape"));
        assert!(!shortcut_is("GIMPshop.lnk", "GIMP"));
        assert!(!shortcut_is("Uninstall Blender.lnk", "Blender"));
    }
}
