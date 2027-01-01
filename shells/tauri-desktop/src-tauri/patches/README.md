# Temporary desktop D-Bus updates

The desktop lock must resolve a single zbus at 6.12 or newer for
[RUSTSEC-2026-0724](https://rustsec.org/advisories/RUSTSEC-2026-0724),
[RUSTSEC-2026-0740](https://rustsec.org/advisories/RUSTSEC-2026-0740) and
[RUSTSEC-2026-0752](https://rustsec.org/advisories/RUSTSEC-2026-0752).
Both released plugins below still depend directly on zbus 5. Updating
notify-rust alone leaves that copy in the Linux application.

These directories contain the desktop build sources from the crates.io
releases, with their original licences. The Rust changes come from the
following pending Tauri patches.

| Plugin | Release | Upstream patch |
| --- | --- | --- |
| tauri-plugin-single-instance | 2.5.5 | [3759](https://github.com/tauri-apps/plugins-workspace/pull/3759) at `f88a7fdae2e6467803a5ac7fd5cc58f066b4eb58` |
| tauri-plugin-notification | 2.8.1 | [3792](https://github.com/tauri-apps/plugins-workspace/pull/3792) at `b5658b33da66493972e5430d80817897aaaa5079` |

Use the published crates' normalized manifests so no dependency is taken
from a fork. They are private to this build. The local manifests set the
zbus floor to 6.12 and select the same Tokio runtime as the host. The build
script generates notification permissions from the command list. The mobile
shell has a separate lock and does not use these sources.

Remove each path patch and directory once the corresponding stable v2
plugin uses a fixed zbus. Update the lock, check the Linux dependency tree
with `cargo tree --locked --target x86_64-unknown-linux-gnu -i zbus`,
and verify a second launch forwards its arguments and notification actions
still work. Regenerate the Cargo licences and SBOM and run `pnpm run audit:all`.
