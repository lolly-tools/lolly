// SPDX-License-Identifier: MPL-2.0
use std::path::{Path, PathBuf};

/// The bundled Node CLI (plans/202 WP1.3) is declared in `tauri.conf.json` as
/// `bundle.externalBin` plus a `cli-lib` resource directory, and `tauri_build::build()`
/// copies both on EVERY cargo build. A declared path that does not exist is a hard error
/// there, so without this a plain `cargo check` in a fresh checkout would fail with
/// `ResourcePathNotFound` and nothing would say why.
///
/// The sidecar is about 155 MB per target and is built by
/// `node scripts/build-cli-sidecar.ts --install` in the parent repo as a release step.
/// Nobody should pay that to run the tests. So when it has not been staged, put a
/// placeholder where the config points, and say so.
///
/// The placeholder is not a silent one. On unix it is a shell script that prints how to
/// build the real thing and exits 3 (UNAVAILABLE_HERE, the CLI's own code for "this
/// installation cannot do that"), so a dev build that forwards `Lolly list` gets a
/// sentence rather than a mystery. A real staged sidecar is never touched.
fn stage_sidecar_placeholder() {
    let Ok(target_triple) = std::env::var("TARGET") else { return };
    let src_tauri = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap_or_else(|_| ".".into()));

    // The payload directory. An empty one is fine for the resource walk; the placeholder
    // executable is what refuses, and it refuses before anything reads this.
    let payload = src_tauri.join("cli-lib");
    if !payload.is_dir() {
        let _ = std::fs::create_dir_all(&payload);
    }

    let suffix = if target_triple.contains("windows") { ".exe" } else { "" };
    let bin_dir = src_tauri.join("bin");
    let sidecar = bin_dir.join(format!("lolly-cli-{target_triple}{suffix}"));
    if sidecar.exists() {
        return;
    }
    let _ = std::fs::create_dir_all(&bin_dir);
    println!(
        "cargo:warning=no CLI sidecar staged for {target_triple}; using a placeholder. \
         Run `node scripts/build-cli-sidecar.ts --install` in the parent repo before a release build."
    );
    write_placeholder(&sidecar);
}

#[cfg(unix)]
fn write_placeholder(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    let script = "#!/bin/sh\n\
        echo \"lolly: this build has no bundled CLI. Build it with\" >&2\n\
        echo \"  node scripts/build-cli-sidecar.ts --install\" >&2\n\
        echo \"in the Lolly checkout, then build the app again.\" >&2\n\
        exit 3\n";
    if std::fs::write(path, script).is_ok() {
        let _ = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o755));
    }
}

#[cfg(not(unix))]
fn write_placeholder(path: &Path) {
    // Windows will not run a script named .exe, so the placeholder is only a file that
    // lets the build proceed. The cargo warning above is the signal.
    let _ = std::fs::write(path, b"lolly: placeholder, run scripts/build-cli-sidecar.ts --install\n");
}

fn compile_macos_os_ai_bridge() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("macos") {
        return;
    }
    println!("cargo:rerun-if-changed=src/macos/os_ai_bridge.swift");

    let manifest_dir =
        PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap_or_else(|_| ".".into()));
    let out_dir = PathBuf::from(std::env::var("OUT_DIR").expect("OUT_DIR"));
    let swift_src = manifest_dir.join("src/macos/os_ai_bridge.swift");
    let lib_path = out_dir.join("liblolly_macos_os_ai.a");

    let arch = match std::env::var("CARGO_CFG_TARGET_ARCH").as_deref() {
        Ok("x86_64") => "x86_64",
        _ => "arm64",
    };
    let target = format!("{arch}-apple-macosx14.0");

    let sdk = std::process::Command::new("xcrun")
        .args(["--show-sdk-path", "--sdk", "macosx"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let mut cmd = std::process::Command::new("xcrun");
    cmd.args([
        "swiftc",
        "-emit-library",
        "-static",
        "-parse-as-library",
        "-O",
        "-module-name",
        "LollyMacOsAi",
        "-target",
        &target,
    ]);
    if let Some(ref sdk_path) = sdk {
        cmd.args(["-sdk", sdk_path]);
    }
    cmd.arg(&swift_src).arg("-o").arg(&lib_path);

    let status = cmd
        .status()
        .expect("failed to launch xcrun swiftc for macOS OS AI bridge");
    assert!(status.success(), "swiftc failed compiling src/macos/os_ai_bridge.swift");

    println!("cargo:rustc-link-search=native={}", out_dir.display());
    println!("cargo:rustc-link-lib=static=lolly_macos_os_ai");
    for fw in [
        "Vision",
        "CoreImage",
        "CoreGraphics",
        "CoreVideo",
        "ImageIO",
        "UniformTypeIdentifiers",
    ] {
        println!("cargo:rustc-link-lib=framework={fw}");
    }
    if let Some(ref sdk_path) = sdk {
        let sdk_root = Path::new(sdk_path);
        if sdk_root
            .join("System/Library/Frameworks/FoundationModels.framework")
            .exists()
        {
            println!("cargo:rustc-link-lib=framework=FoundationModels");
        }
        let sdk_swift_dir = sdk_root.join("usr/lib/swift");
        let concurrency_tbd = sdk_swift_dir.join("libswift_Concurrency.tbd");
        if let Ok(raw_tbd) = std::fs::read_to_string(&concurrency_tbd) {
            // macOS 13.5+ ships libswift_Concurrency.dylib in the OS dyld shared
            // cache at /usr/lib/swift/libswift_Concurrency.dylib. Pointing the
            // legacy @rpath back-deploy entries at /usr/lib/swift lets `cargo test`
            // and the app binary resolve it directly without bundling a copy.
            let patched = raw_tbd.replace(
                "@rpath/libswift_Concurrency.dylib",
                "/usr/lib/swift/libswift_Concurrency.dylib",
            );
            let _ = std::fs::write(out_dir.join("libswift_Concurrency.tbd"), patched);
        }
        if sdk_swift_dir.is_dir() {
            println!("cargo:rustc-link-search=native={}", sdk_swift_dir.display());
        }
    }

    println!("cargo:rustc-link-search=native=/usr/lib/swift");
    println!("cargo:rustc-link-arg=-Wl,-rpath,/usr/lib/swift");
}

fn main() {
    stage_sidecar_placeholder();
    compile_macos_os_ai_bridge();
    tauri_build::build()
}
