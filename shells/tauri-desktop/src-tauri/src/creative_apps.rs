// SPDX-License-Identifier: MPL-2.0
//! Creative apps on this computer: find them and give them the brand's colours, logos
//! and icons (plan 443). Three commands, main window only (presentation_windows.rs):
//!
//!   - `creative_apps_detect` looks for a fixed list of apps. It runs when the person
//!     opens the list in Settings, and afterwards only while an app is switched on
//!     there. It sends nothing anywhere.
//!   - `creative_app_add` puts the brand's files in one app's own folders.
//!   - `creative_app_remove` takes those files away again.
//!
//! The page names an app and hands over a palette and a drawing of symbols. It never
//! names a path, and it never supplies code: the folders come from `apps.json`, the
//! drawing may hold plain shapes only and the Blender script is built into this binary.
//! A copy of every file written is kept in Lolly's own data folder, so a file the person
//! has since changed is neither replaced nor deleted.

use std::ffi::OsString;
use std::io::{ErrorKind, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use quick_xml::events::Event;
use serde::{Deserialize, Serialize};
use tauri::Manager;

use crate::atomic_write::write_atomic;

const REGISTRY: &str = include_str!("../../../tauri-shared/creative-apps/apps.json");
const BLENDER_SCRIPT: &str = include_str!("../../../tauri-shared/creative-apps/lolly_brand.py");
const MAX_PALETTE: usize = 256 * 1024;
const MAX_SYMBOLS: usize = 8 * 1024 * 1024;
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
    /// The folder for symbol libraries, beside the palettes, when the app has one.
    #[serde(default)]
    symbols: Option<String>,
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

/// What the page hands over: one design system's short name, colours, logos and icons.
#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Brand {
    slug: String,
    palette: String,
    #[serde(default)]
    symbols: Option<String>,
    /// The page could not read the logos this time, so a library already there stays.
    #[serde(default)]
    keep_symbols: bool,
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
    /// `new-app` (the app has not made its folders yet), `none`, `current`, `older`,
    /// `gone` (the person deleted a file) or `edited` (they changed one).
    state: &'static str,
    /// The person switched this app on, for this design system or another.
    follows: bool,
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

/// Shapes, paint and a blur. No script, stylesheet, picture, link or text.
const SYMBOL_TAGS: [&str; 22] = [
    "svg", "title", "defs", "symbol", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
    "linearGradient", "radialGradient", "stop", "clipPath", "mask", "pattern", "filter", "feGaussianBlur", "use", "desc",
];

/// A drawing of plain symbols and nothing else. The page builds these files, and this is
/// the check that a damaged page could not put anything livelier in another app's folder.
fn check_symbols(text: &str) -> Result<(), String> {
    let bad = || "This is not a symbol library.".to_string();
    if text.len() > MAX_SYMBOLS {
        return Err("There are too many logos and icons to add.".into());
    }
    let mut reader = quick_xml::Reader::from_str(text);
    let (mut depth, mut symbols, mut roots) = (0usize, 0usize, 0usize);
    loop {
        match reader.read_event().map_err(|_| bad())? {
            Event::Eof => break,
            Event::End(_) => depth = depth.checked_sub(1).ok_or_else(bad)?,
            Event::Text(_) | Event::GeneralRef(_) => {}
            ref event @ (Event::Start(ref tag) | Event::Empty(ref tag)) => {
                let name = tag.name();
                let name = name.as_ref();
                if !SYMBOL_TAGS.contains(&name) || (depth == 0) != (name == "svg") || depth > 60 {
                    return Err(bad());
                }
                roots += usize::from(depth == 0);
                symbols += usize::from(name == "symbol");
                for attribute in tag.attributes() {
                    let attribute = attribute.map_err(|_| bad())?;
                    check_attribute(attribute.key.as_ref(), &attribute.value).ok_or_else(bad)?;
                }
                depth += usize::from(matches!(event, Event::Start(_)));
            }
            // A declaration, a document type, an instruction, a comment or raw text.
            _ => return Err(bad()),
        }
    }
    if depth == 0 && roots == 1 && symbols > 0 { Ok(()) } else { Err(bad()) }
}

fn check_attribute(key: &str, value: &str) -> Option<()> {
    let lower = value.to_ascii_lowercase();
    let known = match key {
        "xmlns" => value == "http://www.w3.org/2000/svg",
        "href" => value.starts_with('#'),
        // One blend mode, which SVG has no attribute for.
        "style" => value.strip_prefix("mix-blend-mode:").is_some_and(|v| v.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')),
        _ => !key.contains(':') && !key.to_ascii_lowercase().starts_with("on"),
    };
    // Paint may point inside the file only. An escape could hide another address.
    let inside = !lower.contains("url(") || (lower.starts_with("url(#") && lower.matches("url(").count() == 1);
    let plain = !lower.contains("javascript:") && !lower.contains('\\') && (!lower.contains("//") || key == "xmlns");
    let escaped = lower.contains('&') && key != "id";
    (known && inside && plain && !escaped).then_some(())
}

/// Only what this app is given is checked: a drawing GIMP never sees cannot stop its palette.
fn check_brand(app: &App, brand: &Brand) -> Result<(), String> {
    check_slug(&brand.slug)?;
    check_palette(&brand.palette)?;
    brand.symbols.as_deref().filter(|_| app.symbols.is_some()).map_or(Ok(()), check_symbols)
}

/// The files one app gets: where each goes below the app's own folder, and its contents.
fn files_for(app: &App, sub: &str, brand: &Brand) -> Vec<(String, Vec<u8>)> {
    let palette = brand.palette.as_bytes().to_vec();
    if app.file == "blender" {
        // Blender runs every script in this folder, so there is one, whatever the brand.
        return vec![
            (format!("{sub}/lolly_brand.gpl"), palette),
            (format!("{sub}/lolly_brand.py"), BLENDER_SCRIPT.as_bytes().to_vec()),
        ];
    }
    let mut files = vec![(format!("{sub}/lolly-{}.gpl", brand.slug), palette)];
    if let (Some(folder), Some(symbols)) = (&app.symbols, &brand.symbols) {
        files.push((format!("{folder}/lolly-{}.svg", brand.slug), symbols.as_bytes().to_vec()));
    }
    files
}

/// `files_for`, with the symbol library written before when the page could not read one.
fn wanted_files(app: &App, sub: &str, brand: &Brand, receipt: &Receipt) -> Vec<(String, Vec<u8>)> {
    let mut files = files_for(app, sub, brand);
    if let (Some(folder), true, None) = (&app.symbols, brand.keep_symbols, &brand.symbols) {
        files.extend(receipt.files().into_iter().filter(|(name, _)| name.strip_prefix(folder.as_str()).is_some_and(|rest| rest.starts_with('/'))));
    }
    files
}

fn sub_for(app: &App, system: System) -> &str {
    match system {
        System::Mac => &app.mac.sub,
        System::Windows => &app.windows.sub,
        System::Linux => &app.linux.sub,
    }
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

/// The app's own settings folder, or `None` when it has not run yet.
fn base_for(app: &App, system: System, home: &Path, env: &dyn Fn(&str) -> Option<OsString>, flatpak_only: bool) -> Option<PathBuf> {
    match system {
        System::Mac => resolve_base(home, &app.mac.base),
        System::Windows => {
            let root = env(&app.windows.root).map(PathBuf::from).filter(|p| p.is_absolute())?;
            resolve_base(&root, &app.windows.base)
        }
        System::Linux => {
            let native = || {
                let (root, base) = xdg_root(home, &app.linux.base, env);
                resolve_base(&root, base)
            };
            let flatpak = || resolve_base(&home.join(".var/app").join(&app.linux.flatpak), &app.linux.flatpak_base);
            // A package that was removed leaves its settings behind, so the one that is
            // installed now is asked first.
            if flatpak_only { flatpak().or_else(native) } else { native().or_else(flatpak) }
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
            Ok(_) => return Err("The app's folder is a link, so Lolly left it alone.".into()),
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
    /// One for each design system this app has been given.
    fn all(data: &Path, app: &App) -> Vec<Self> {
        let Ok(entries) = std::fs::read_dir(data.join("creative-apps").join(&app.id)) else { return Vec::new() };
        // A design system's short name has no dot; a half-made record's folder has one.
        entries
            .flatten()
            .filter(|entry| entry.file_name().to_str().is_some_and(|name| !name.contains('.')))
            .map(|entry| Receipt { dir: entry.path() })
            .filter(|receipt| receipt.index().is_some())
            .collect()
    }
    /// The app folder on the first line, then one written file on each line.
    fn index(&self) -> Option<(PathBuf, Vec<String>)> {
        let text = std::fs::read_to_string(self.dir.join("index")).ok()?;
        let mut lines = text.lines();
        let base = PathBuf::from(lines.next()?);
        let names: Vec<String> = lines.map(str::to_string).collect();
        let inside = |name: &String| Path::new(name).components().all(|c| matches!(c, Component::Normal(_)));
        (base.is_absolute() && names.iter().all(inside)).then_some((base, names))
    }
    fn base(&self) -> Option<PathBuf> {
        self.index().map(|(base, _)| base)
    }
    /// The files written, with the bytes they held.
    fn files(&self) -> Vec<(String, Vec<u8>)> {
        let names = self.index().map(|(_, names)| names).unwrap_or_default();
        names.into_iter().filter_map(|name| { let bytes = std::fs::read(self.copy_of(&name)).ok()?; Some((name, bytes)) }).collect()
    }
    fn copy_of(&self, name: &str) -> PathBuf {
        self.dir.join(name.rsplit('/').next().unwrap_or(name))
    }
    fn beside(&self, end: &str) -> Receipt {
        Receipt { dir: self.dir.with_extension(end) }
    }
    /// The next record, made beside the old one before any file is written. While it is
    /// there, `recover` can undo what an interrupted run left behind.
    fn stage(&self, base: &Path, files: &[(String, Vec<u8>)]) -> Result<(), String> {
        let text = |e: std::io::Error| e.to_string();
        let next = self.beside("new");
        std::fs::create_dir_all(&next.dir).map_err(text)?;
        for (name, bytes) in files {
            write_atomic(&next.copy_of(name), bytes).map_err(text)?;
        }
        write_atomic(&next.dir.join("index"), index_text(base, files.iter().map(|(name, _)| name.as_str())).as_bytes()).map_err(text)
    }
    fn commit(&self) -> Result<(), String> {
        let (next, old) = (self.beside("new"), self.beside("old"));
        let had = self.dir.exists();
        if had {
            std::fs::rename(&self.dir, &old.dir).map_err(|e| e.to_string())?;
        }
        if let Err(e) = std::fs::rename(&next.dir, &self.dir) {
            if had {
                let _ = std::fs::rename(&old.dir, &self.dir);
            }
            return Err(e.to_string());
        }
        let _ = std::fs::remove_dir_all(&old.dir);
        Ok(())
    }
    /// Undo a run that stopped half way, so the files match the record again.
    fn recover(&self) {
        let (next, old) = (self.beside("new"), self.beside("old"));
        if old.dir.exists() {
            if self.dir.exists() {
                let _ = std::fs::remove_dir_all(&old.dir);
            } else {
                let _ = std::fs::rename(&old.dir, &self.dir);
            }
        }
        if let Some((base, _)) = next.index() {
            let written = self.files();
            let made: Vec<_> = next.files().into_iter().filter(|file| self.base().as_deref() != Some(&base) || !written.contains(file)).collect();
            if remove_untouched(&base, &made) == Removed::Failed {
                return; // Something holds the file open; the next run tries again.
            }
            for (name, bytes) in &written {
                let from = base.join(name);
                let left = aside_names(&from).find(|at| missing(&from) && untouched(at, bytes));
                if let Some(at) = left {
                    Aside { from, at }.put_back();
                }
            }
        }
        let _ = std::fs::remove_dir_all(&next.dir);
    }
    /// The records of one app, with any half-done run undone first.
    fn recover_all(data: &Path, app: &App) {
        let Ok(entries) = std::fs::read_dir(data.join("creative-apps").join(&app.id)) else { return };
        let mut names: Vec<PathBuf> = entries.flatten().map(|entry| entry.path().with_extension("")).collect();
        names.sort();
        names.dedup();
        names.into_iter().for_each(|dir| Receipt { dir }.recover());
    }
}

fn index_text<'a>(base: &Path, names: impl Iterator<Item = &'a str>) -> String {
    let mut text = format!("{}\n", base.to_string_lossy());
    for name in names {
        text.push_str(name);
        text.push('\n');
    }
    text
}

/// Whether the file on disk is still the one Lolly wrote, or an error when it cannot be read.
fn compare(path: &Path, written: &[u8]) -> std::io::Result<bool> {
    let meta = std::fs::symlink_metadata(path)?;
    Ok(meta.is_file() && meta.len() == written.len() as u64 && std::fs::read(path)? == written)
}

fn untouched(path: &Path, written: &[u8]) -> bool {
    compare(path, written).unwrap_or(false)
}

fn state_of(base: Option<&Path>, receipt: &Receipt, wanted: &[(String, Vec<u8>)]) -> &'static str {
    let Some(base) = base else { return "new-app" };
    let written = receipt.files();
    let Some(at) = receipt.base().filter(|_| !written.is_empty()) else { return "none" };
    // An old version's folder that is gone took its files along, and nobody deleted them.
    if at != base && !at.is_dir() {
        return "older";
    }
    if written.iter().any(|(name, _)| missing(&at.join(name))) {
        return "gone";
    }
    if written.iter().any(|(name, bytes)| !untouched(&at.join(name), bytes)) {
        return "edited";
    }
    // An app that moved to a new version's folder needs its files there.
    let same = at == base && written.len() == wanted.len() && wanted.iter().all(|file| written.contains(file));
    if same { "current" } else { "older" }
}

fn missing(path: &Path) -> bool {
    matches!(std::fs::symlink_metadata(path), Err(e) if e.kind() == ErrorKind::NotFound)
}

/// Whether every folder from the app's own down to this file is a real one. A link would
/// lead a write or a deletion somewhere else.
fn plain_path(base: &Path, name: &str) -> bool {
    let mut at = base.to_path_buf();
    let folders = Path::new(name).parent().into_iter().flat_map(Path::components);
    std::fs::canonicalize(base).is_ok_and(|real| real == base)
        && folders.into_iter().all(|part| {
            at.push(part);
            std::fs::symlink_metadata(&at).is_ok_and(|m| m.is_dir())
        })
}

/// Write a file that must not be there yet.
fn create(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut file = std::fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|e| e.to_string())?;
    if let Err(e) = file.write_all(bytes).and_then(|()| file.sync_all()) {
        drop(file);
        let _ = std::fs::remove_file(path);
        return Err(e.to_string());
    }
    Ok(())
}

/// A file moved out of the way under a name no app reads. Whoever saves to the first name
/// meanwhile keeps what they saved.
struct Aside {
    from: PathBuf,
    at: PathBuf,
}

fn aside_names(from: &Path) -> impl Iterator<Item = PathBuf> + use<> {
    let from = from.to_path_buf();
    let name = from.file_name().unwrap_or_default().to_string_lossy().into_owned();
    (0..100).map(move |n| from.with_file_name(format!("{name}.lolly-{n}")))
}

impl Aside {
    fn take(from: PathBuf) -> std::io::Result<Self> {
        let at = aside_names(&from).find(|at| missing(at)).ok_or(ErrorKind::AlreadyExists)?;
        std::fs::rename(&from, &at)?;
        Ok(Aside { from, at })
    }
    /// A file saved under the first name meanwhile wins, and this one stays beside it.
    fn put_back(self) {
        // A second name for the same file never replaces one. Some disks have no such thing.
        let linked = std::fs::hard_link(&self.at, &self.from);
        if linked.is_ok() {
            let _ = std::fs::remove_file(&self.at);
        } else if missing(&self.from) {
            let _ = std::fs::rename(&self.at, &self.from);
        }
    }
    /// Delete it, unless it changed after all.
    fn discard(self, written: &[u8]) -> Removed {
        let same = compare(&self.at, written);
        if same.as_ref().is_ok_and(|same| *same) && std::fs::remove_file(&self.at).is_ok() {
            return Removed::All;
        }
        self.put_back();
        if matches!(same, Ok(false)) { Removed::KeptEdits } else { Removed::Failed }
    }
}

/// All or nothing. A file is replaced only while it still holds what Lolly wrote.
fn add_files(app: &App, base: &Path, receipt: &Receipt, files: &[(String, Vec<u8>)]) -> Result<(), String> {
    let written = receipt.files();
    let old = receipt.base();
    if let Some(at) = old.as_deref().filter(|at| at.is_dir()) {
        if written.iter().any(|(name, _)| missing(&at.join(name))) {
            return Err(format!("You deleted a file of Lolly's in {}, so Lolly left the rest alone.", app.name));
        }
    }
    let mine = |name: &str| {
        let name = name.rsplit('/').next().unwrap_or(name);
        format!("{} has its own changes to {name}, so Lolly left it alone.", app.name)
    };
    // The bytes each file holds now, or none for a new one.
    let mut before: Vec<Option<&[u8]>> = Vec::new();
    for (name, _) in files {
        let path = base.join(name);
        if missing(&path) {
            before.push(None);
            continue;
        }
        // A new version of an app can bring its own copy of the old version's folder.
        let recorded = written.iter().find(|(n, old)| n == name && untouched(&path, old)).map(|(_, old)| old.as_slice());
        before.push(Some(recorded.ok_or_else(|| mine(name))?));
    }
    for (name, _) in files {
        make_folder(base.join(name).parent().ok_or("The app's folder was not found.")?, base)?;
        if !plain_path(base, name) {
            return Err("The app's folder is a link, so Lolly left it alone.".into());
        }
    }
    if let Err(e) = receipt.stage(base, files) {
        let _ = std::fs::remove_dir_all(receipt.beside("new").dir);
        return Err(e);
    }

    let mut asides: Vec<(Aside, &[u8])> = Vec::new();
    let mut made: Vec<(String, Vec<u8>)> = Vec::new();
    let mut write = || -> Result<(), String> {
        for ((name, bytes), was) in files.iter().zip(&before) {
            if *was == Some(bytes.as_slice()) {
                continue;
            }
            let path = base.join(name);
            if let Some(was) = was {
                let aside = Aside::take(path.clone()).map_err(|e| e.to_string())?;
                let same = untouched(&aside.at, was);
                asides.push((aside, was));
                if !same {
                    return Err(mine(name));
                }
            }
            create(&path, bytes)?;
            made.push((name.clone(), bytes.clone()));
        }
        receipt.commit()
    };
    if let Err(e) = write() {
        remove_untouched(base, &made);
        asides.into_iter().for_each(|(aside, _)| aside.put_back());
        let _ = std::fs::remove_dir_all(receipt.beside("new").dir);
        return Err(e);
    }
    for (aside, was) in asides {
        // Changed at the very last moment: the new file has the name, and theirs stays beside it.
        aside.discard(was);
    }
    // Leave nothing behind: a new version of the app has its own folder, and a design
    // system can lose its last logo.
    if let Some(old) = old {
        let gone: Vec<_> = written.into_iter().filter(|(name, _)| old != base || !files.iter().any(|(kept, _)| kept == name)).collect();
        // One that could not be deleted stays on the record, so the next run tries again.
        let held: Vec<_> = gone.into_iter().filter(|file| remove_untouched(&old, std::slice::from_ref(file)) == Removed::Failed).collect();
        if !held.is_empty() && old == base {
            receipt.stage(base, &[files, &held].concat())?;
            receipt.commit()?;
        }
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
        let one = if missing(&path) {
            Removed::All
        } else if !plain_path(folder, name) {
            Removed::KeptEdits
        } else {
            match compare(&path, bytes) {
                Ok(true) => Aside::take(path).map_or(Removed::Failed, |aside| aside.discard(bytes)),
                Ok(false) => Removed::KeptEdits,
                Err(_) => Removed::Failed,
            }
        };
        worst = worst.max(one);
    }
    worst
}

fn remove_files(app: &App, receipts: &[Receipt]) -> Result<(), String> {
    let mut worst = Removed::All;
    for receipt in receipts {
        let result = receipt.base().map_or(Removed::All, |base| remove_untouched(&base, &receipt.files()));
        if result != Removed::Failed {
            // Forget an edited file too: once it holds the person's own changes it is theirs.
            let _ = std::fs::remove_dir_all(&receipt.dir);
        }
        worst = worst.max(result);
    }
    match worst {
        Removed::All => Ok(()),
        // The record stays, so this can be tried again.
        Removed::Failed => Err(format!("Lolly could not delete its files in {}. Close the app and try again.", app.name)),
        Removed::KeptEdits => Err(format!("Some files in {} have your own changes, so Lolly left them there.", app.name)),
    }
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

/// The app's own folder with links resolved, so the record can tell when one appears.
fn base_here(app: &App, home: &Path) -> Option<PathBuf> {
    std::fs::canonicalize(base_for(app, HERE, home, &env, flatpak_only(app, home))?).ok()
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
pub async fn creative_apps_detect<R: tauri::Runtime>(app: tauri::AppHandle<R>, brand: Brand) -> Result<Vec<Found>, String> {
    check_slug(&brand.slug)?;
    let (home, data) = (home()?, data_dir(&app)?);
    tauri::async_runtime::spawn_blocking(move || {
        let _one = BUSY.lock();
        installed(&home)
            .into_iter()
            .map(|app| {
                Receipt::recover_all(&data, app);
                let receipt = Receipt::new(&data, app, &brand.slug);
                let wanted = wanted_files(app, sub_for(app, HERE), &brand, &receipt);
                let state = state_of(base_here(app, &home).as_deref(), &receipt, &wanted);
                Found { id: &app.id, name: &app.name, state, follows: !Receipt::all(&data, app).is_empty() }
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}

/// `update` is Lolly keeping an app current by itself. It writes only while the app is
/// still switched on, whatever the page last read.
#[tauri::command]
pub async fn creative_app_add<R: tauri::Runtime>(app: tauri::AppHandle<R>, app_id: String, brand: Brand, update: bool) -> Result<(), String> {
    let target = app_named(&app_id)?;
    let (home, data) = (home()?, data_dir(&app)?);
    tauri::async_runtime::spawn_blocking(move || {
        check_brand(target, &brand)?;
        let _one = BUSY.lock();
        Receipt::recover_all(&data, target);
        if update && Receipt::all(&data, target).is_empty() {
            return Ok(());
        }
        let base = base_here(target, &home).ok_or_else(|| format!("Open {} once, then try again.", target.name))?;
        let receipt = Receipt::new(&data, target, &brand.slug);
        add_files(target, &base, &receipt, &wanted_files(target, sub_for(target, HERE), &brand, &receipt))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn creative_app_remove<R: tauri::Runtime>(app: tauri::AppHandle<R>, app_id: String) -> Result<(), String> {
    let target = app_named(&app_id)?;
    let data = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let _one = BUSY.lock();
        Receipt::recover_all(&data, target);
        remove_files(target, &Receipt::all(&data, target))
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

    fn brand(palette: &str) -> Brand {
        Brand { slug: "demo".into(), palette: palette.into(), symbols: None, keep_symbols: false }
    }

    /// The wanted files on a Mac.
    fn files(app: &App, palette: &str) -> Vec<(String, Vec<u8>)> {
        files_for(app, &app.mac.sub, &brand(palette))
    }

    fn folder_for(app: &App, system: System, home: &Path, env: &dyn Fn(&str) -> Option<OsString>, flatpak: bool) -> Option<PathBuf> {
        Some(base_for(app, system, home, env, flatpak)?.join(sub_for(app, system)))
    }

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
        let home = fs::canonicalize(tmp.path()).unwrap().join("home");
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
        let state = |palette: &str| state_of(Some(&r.base), &receipt, &files(app, palette));
        assert_eq!(state(PALETTE), "none");
        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        assert_eq!(fs::read_to_string(r.folder.join("lolly-demo.gpl")).unwrap(), PALETTE);
        assert_eq!(state(PALETTE), "current");
        assert_eq!(state(NEWER), "older");
        add_files(app, &r.base, &receipt, &files(app, NEWER)).unwrap();
        assert_eq!(state(NEWER), "current");
        remove_files(app, &Receipt::all(&r.data, app)).unwrap();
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
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "mine");
        fs::remove_file(&path).unwrap();

        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        fs::write(&path, "edited").unwrap();
        assert_eq!(state_of(Some(&r.base), &receipt, &files(app, PALETTE)), "edited");
        assert!(add_files(app, &r.base, &receipt, &files(app, NEWER)).is_err());
        assert!(remove_files(app, &Receipt::all(&r.data, app)).is_err());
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
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 0);
        fs::remove_file(r.data.join("creative-apps/blender")).unwrap();
        // The same bytes with no record are the person's own.
        fs::write(r.folder.join("lolly_brand.gpl"), PALETTE).unwrap();
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert!(r.folder.join("lolly_brand.gpl").exists());
    }

    /// Everything below `dir`, as text.
    fn tree(dir: &Path) -> Vec<String> {
        let mut all: Vec<String> = Vec::new();
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            let path = entry.path();
            if path.is_dir() { all.extend(tree(&path)) } else { all.push(format!("{} {}", path.display(), fs::read_to_string(&path).unwrap())) }
        }
        all.sort();
        all
    }

    #[test]
    fn a_run_that_stopped_at_any_step_is_undone_by_the_next() {
        let app = app_named("blender").unwrap();
        // First time: the script and the palette are there, and the record is not.
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let first = files(app, PALETTE);
        receipt.stage(&r.base, &first).unwrap();
        fs::create_dir_all(&r.folder).unwrap();
        for (name, bytes) in &first {
            fs::write(r.base.join(name), bytes).unwrap();
        }
        Receipt::recover_all(&r.data, app);
        assert!(tree(&r.base).is_empty(), "{:?}", tree(&r.base));
        assert!(tree(&r.data).is_empty());

        add_files(app, &r.base, &receipt, &first).unwrap();
        let (app_before, data_before) = (tree(&r.base), tree(&r.data));
        let newer = files(app, NEWER);
        let palette = r.folder.join("lolly_brand.gpl");
        for step in 0..4 {
            receipt.stage(&r.base, &newer).unwrap();
            if step > 0 {
                Aside::take(palette.clone()).unwrap();
            }
            if step > 1 {
                fs::write(&palette, NEWER).unwrap();
            }
            if step > 2 {
                fs::rename(&receipt.dir, receipt.beside("old").dir).unwrap();
            }
            Receipt::recover_all(&r.data, app);
            assert_eq!(tree(&r.base), app_before, "step {step}");
            assert_eq!(tree(&r.data), data_before, "step {step}");
        }
        add_files(app, &r.base, &receipt, &newer).unwrap();
        assert_eq!(state_of(Some(&r.base), &receipt, &newer), "current");
    }

    #[cfg(unix)]
    #[test]
    fn a_file_that_cannot_be_read_or_deleted_yet_is_not_forgotten() {
        use std::os::unix::fs::PermissionsExt;
        let app = app_named("inkscape").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let mode = |path: &Path, mode: u32| fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        add_files(app, &r.base, &receipt, &files_for(app, &app.mac.sub, &Brand { symbols: Some(SYMBOLS.into()), ..brand(PALETTE) })).unwrap();
        let library = r.base.join("symbols/lolly-demo.svg");
        mode(&library, 0o000);
        if fs::read(&library).is_ok() {
            return; // root reads everything
        }
        // The brand lost its logos, and the library could not be deleted.
        let one = files(app, NEWER);
        add_files(app, &r.base, &receipt, &one).unwrap();
        assert!(library.exists());
        assert!(remove_files(app, &Receipt::all(&r.data, app)).is_err());
        assert!(receipt.index().is_some());
        mode(&library, 0o644);
        remove_files(app, &Receipt::all(&r.data, app)).unwrap();
        assert!(!library.exists());
    }

    #[cfg(unix)]
    #[test]
    fn a_file_that_cannot_be_deleted_keeps_its_record() {
        use std::os::unix::fs::PermissionsExt;
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        fs::set_permissions(&r.folder, fs::Permissions::from_mode(0o555)).unwrap();
        let probe = fs::write(r.folder.join("probe"), "").is_ok(); // root ignores the mode
        let first = remove_files(app, &Receipt::all(&r.data, app));
        fs::set_permissions(&r.folder, fs::Permissions::from_mode(0o755)).unwrap();
        if !probe {
            assert!(first.is_err());
            assert!(receipt.dir.exists());
            remove_files(app, &Receipt::all(&r.data, app)).unwrap();
        }
        assert!(!r.folder.join("lolly-demo.gpl").exists());
    }

    #[test]
    fn a_new_app_version_takes_the_palette_with_it() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        let next = r.base.with_file_name("3.4");
        fs::create_dir_all(&next).unwrap();
        let folder = next.join("palettes");
        assert_eq!(state_of(Some(&next), &receipt, &files(app, PALETTE)), "older");
        add_files(app, &next, &receipt, &files(app, PALETTE)).unwrap();
        assert!(folder.join("lolly-demo.gpl").exists());
        assert!(!r.folder.join("lolly-demo.gpl").exists());
    }

    #[test]
    fn blender_gets_the_built_in_script_whatever_the_page_sends() {
        let app = app_named("blender").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        assert_eq!(fs::read_to_string(r.folder.join("lolly_brand.py")).unwrap(), BLENDER_SCRIPT);
        assert_eq!(fs::read_to_string(r.folder.join("lolly_brand.gpl")).unwrap(), PALETTE);
        remove_files(app, &Receipt::all(&r.data, app)).unwrap();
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
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert_eq!(fs::read_dir(elsewhere.path()).unwrap().count(), 0);
        fs::remove_file(&r.folder).unwrap();
        fs::create_dir(&r.folder).unwrap();
        fs::write(elsewhere.path().join("target"), "safe").unwrap();
        std::os::unix::fs::symlink(elsewhere.path().join("target"), r.folder.join("lolly-demo.gpl")).unwrap();
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert_eq!(fs::read_to_string(elsewhere.path().join("target")).unwrap(), "safe");
    }

    const SYMBOLS: &str = r##"<svg xmlns="http://www.w3.org/2000/svg"><title>Demo</title><defs><symbol id="lolly-mark" viewBox="0 0 24 24"><title>Mark &amp; name</title><path fill="url(#a)" d="M0 0h24v24z"/></symbol></defs></svg>"##;

    #[test]
    fn a_symbol_library_holds_plain_shapes_only() {
        assert_eq!(check_symbols(SYMBOLS), Ok(()));
        let shape = r##"<path fill="url(#a)" d="M0 0h24v24z"/>"##;
        for bad in [
            "<script>x()</script>", "<style>*{}</style>", "<image href=\"x.png\"/>", "<foreignObject/>", "<a/>", "<text>x</text>",
            "<path onclick=\"x\"/>", "<path fill=\"url(https://x.y)\"/>", "<path fill=\"url(#a) url(x)\"/>", "<use href=\"x.svg#a\"/>",
            "<use xlink:href=\"#a\"/>", "<path style=\"fill:red\"/>", "<path style=\"mix-blend-mode:url(x)\"/>", "<!-- x -->", "<?x y?>", "<![CDATA[x]]>", "<svg/>",
            "<path fill=\"&#117;rl(x)\"/>", "<path fill=\"u\\72l(x)\"/>", "<g>",
        ] {
            assert!(check_symbols(&SYMBOLS.replace(shape, bad)).is_err(), "{bad}");
        }
        for bad in ["", "<svg/>", "<g><symbol/></g>", "<!DOCTYPE svg><svg><symbol/></svg>", "<svg><symbol/></svg><svg/>"] {
            assert!(check_symbols(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn inkscape_gets_symbols_beside_the_palette_and_loses_them_with_the_logos() {
        let app = app_named("inkscape").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let both = files_for(app, &app.mac.sub, &Brand { symbols: Some(SYMBOLS.into()), ..brand(PALETTE) });
        add_files(app, &r.base, &receipt, &both).unwrap();
        assert_eq!(fs::read_to_string(r.base.join("symbols/lolly-demo.svg")).unwrap(), SYMBOLS);
        assert!(r.base.join("palettes/lolly-demo.gpl").exists());
        assert_eq!(state_of(Some(&r.base), &receipt, &both), "current");
        // The brand has no logos any more: the library goes and the palette stays.
        let one = files(app, PALETTE);
        assert_eq!(state_of(Some(&r.base), &receipt, &one), "older");
        add_files(app, &r.base, &receipt, &one).unwrap();
        assert!(!r.base.join("symbols/lolly-demo.svg").exists());
        assert_eq!(state_of(Some(&r.base), &receipt, &one), "current");
        // Lolly can tell a file the person deleted from one that was never there.
        fs::remove_file(r.base.join("palettes/lolly-demo.gpl")).unwrap();
        assert_eq!(state_of(Some(&r.base), &receipt, &both), "gone");
    }

    #[test]
    fn switching_an_app_off_takes_every_design_system_out() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        for slug in ["demo", "other"] {
            let files = files_for(app, &app.mac.sub, &Brand { slug: slug.into(), ..brand(PALETTE) });
            add_files(app, &r.base, &Receipt::new(&r.data, app, slug), &files).unwrap();
        }
        assert_eq!(Receipt::all(&r.data, app).len(), 2);
        remove_files(app, &Receipt::all(&r.data, app)).unwrap();
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 0);
        assert!(Receipt::all(&r.data, app).is_empty());
    }

    #[test]
    fn a_failed_update_puts_the_old_files_back() {
        let app = app_named("inkscape").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let with = |palette: &str, symbols: &str| files_for(app, &app.mac.sub, &Brand { symbols: Some(symbols.into()), ..brand(palette) });
        add_files(app, &r.base, &receipt, &with(PALETTE, SYMBOLS)).unwrap();
        // The library is the person's now, so the palette may not move on without it.
        let library = r.base.join("symbols/lolly-demo.svg");
        fs::write(&library, "mine").unwrap();
        let newer = with(NEWER, &SYMBOLS.replace("Mark", "Sign"));
        assert!(add_files(app, &r.base, &receipt, &newer).is_err());
        assert_eq!(fs::read_to_string(&library).unwrap(), "mine");
        assert_eq!(fs::read_to_string(r.folder.join("lolly-demo.gpl")).unwrap(), PALETTE);
        // The same when the last step fails: a folder stands where the old record goes.
        fs::write(&library, SYMBOLS).unwrap();
        fs::create_dir_all(receipt.beside("old").dir.join("x")).unwrap();
        assert!(add_files(app, &r.base, &receipt, &newer).is_err());
        assert_eq!(fs::read_to_string(r.folder.join("lolly-demo.gpl")).unwrap(), PALETTE);
        assert_eq!(state_of(Some(&r.base), &receipt, &with(PALETTE, SYMBOLS)), "current");
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 1);
        fs::remove_dir_all(receipt.beside("old").dir).unwrap();
        add_files(app, &r.base, &receipt, &newer).unwrap();
        assert_eq!(state_of(Some(&r.base), &receipt, &newer), "current");
        assert_eq!(fs::read_dir(&r.folder).unwrap().count(), 1);
    }

    #[test]
    fn a_deleted_file_stays_deleted_and_an_unread_library_stays_put() {
        let app = app_named("inkscape").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        let both = Brand { symbols: Some(SYMBOLS.into()), ..brand(PALETTE) };
        add_files(app, &r.base, &receipt, &files_for(app, &app.mac.sub, &both)).unwrap();
        let unread = Brand { keep_symbols: true, ..brand(NEWER) };
        add_files(app, &r.base, &receipt, &wanted_files(app, &app.mac.sub, &unread, &receipt)).unwrap();
        assert_eq!(fs::read_to_string(r.base.join("symbols/lolly-demo.svg")).unwrap(), SYMBOLS);
        assert_eq!(fs::read_to_string(r.folder.join("lolly-demo.gpl")).unwrap(), NEWER);
        fs::remove_file(r.folder.join("lolly-demo.gpl")).unwrap();
        assert!(add_files(app, &r.base, &receipt, &files(app, PALETTE)).is_err());
        assert!(!r.folder.join("lolly-demo.gpl").exists());
    }

    #[cfg(unix)]
    #[test]
    fn a_folder_that_became_a_link_is_not_followed_on_the_way_out() {
        let app = app_named("gimp").unwrap();
        let r = rig(app);
        let receipt = Receipt::new(&r.data, app, "demo");
        add_files(app, &r.base, &receipt, &files(app, PALETTE)).unwrap();
        let kept = r.base.join("kept");
        fs::rename(&r.folder, &kept).unwrap();
        std::os::unix::fs::symlink(&kept, &r.folder).unwrap();
        assert!(remove_files(app, &Receipt::all(&r.data, app)).is_err());
        assert_eq!(fs::read_to_string(kept.join("lolly-demo.gpl")).unwrap(), PALETTE);
    }

    #[test]
    fn a_drawing_stops_only_the_apps_that_take_one() {
        let odd = Brand { symbols: Some("<svg/>".into()), ..brand(PALETTE) };
        assert!(check_brand(app_named("gimp").unwrap(), &odd).is_ok());
        assert!(check_brand(app_named("inkscape").unwrap(), &odd).is_err());
    }

    #[test]
    fn shortcuts_match_whole_names() {
        assert!(shortcut_is("GIMP 3.2.lnk", "GIMP"));
        assert!(shortcut_is("Inkscape.lnk", "Inkscape"));
        assert!(!shortcut_is("GIMPshop.lnk", "GIMP"));
        assert!(!shortcut_is("Uninstall Blender.lnk", "Blender"));
    }
}
