# Casting, streaming and dual-display output

Lolly keeps audience output clean by separating private controls from the display surface. Scoreboards, Design templates, decks and overlays send small validated state updates whenever possible, and composite video plus audio only when pixels are needed (such as MilkDrop with a logo overlay or camera scenes).

## Clean output parameters

Reserved URL parameters select a chromeless receiver without colliding with tool inputs:

- `_output=clean`: strips app chrome for external displays, OBS browser sources and cast receivers.
- `_bg=transparent` or a hex colour (for example `#00ff00`): sets the output background safely. Invalid values are ignored.
- `_channel=<id>`: pairs an operator surface with a receiver using a validated channel name.

## State-sync protocol

`engine/src/output-sync.ts` defines the pure version-1 message format shared across every transport:

- `hello`, `snapshot`, `patch`, `cue`, `hold`, `scene`, `bye`, `ping` and `pong`.
- Live cues (scores, clocks, round labels) send immediately while staged edits wait for **Apply**.
- Receivers start held to black and return to black on `hold` or disconnect (`bye`).
- Sequence numbers detect gaps and trigger a fresh snapshot automatically.
- `parseOutputMessage` validates every untrusted payload, bounds sizes and rejects unsafe URLs or prototype keys.

## iPhone Duo and external displays

`shells/tauri-mobile/src-tauri/gen/apple/Sources/lolly-mobile/OutputSceneBridge.swift` adds native iOS support:

- **External display scene**: registers `UISceneAccessory.externalNonInteractive` on iOS 27.0+ with `UIWindowSceneSessionRoleExternalDisplayNonInteractive` in `Info.ios.plist` for HDMI, USB-C and AirPlay displays. The output `WKWebView` carries no privileged IPC grants and uses a non-persistent data store.
- **Camera-capture accessory**: registers `UISceneAccessory.cameraCapture` on iOS 27.1+, disabled by default and enabled only while camera presentation is active. Apple decides where a scene accessory appears, so outer-screen placement on iPhone Duo requires physical device verification on `FITZYDUO`.
- **Hinge posture**: registers `UIHingeInteraction` on iOS 27.1+ and emits the same `lolly:fold` payload (`state`, `orientation`, `bounds`, `isSeparating`, `occlusion`, plus `angle`) that `layout-posture.ts` already consumes.
- **AirPlay audio picker**: exposes `window.__lollyPickAudioRoute()` backed by `AVRoutePickerView`, keeping bare `<audio>` output untouched so iOS background radio keeps playing.

## OBS browser source, LAN cast and live push

- **Desktop loopback overlay server** (`shells/tauri-desktop/src-tauri/src/output_server.rs`): binds strictly to `127.0.0.1:0` with a random per-session path token and serves `/overlay`, `/state` and `/events` (Server-Sent Events). Non-loopback peers are dropped before reading a byte.
- **LAN casting** (`native_transport.rs`, `native-transport.ts`, `native-wire.ts`): adds an encrypted `output` lane (`Lane::Output = 4`) inside the existing Noise `XX_25519_ChaChaPoly_BLAKE2s` session. Output frames stay separate from collaborative editing ops.
- **MilkDrop + logo compositor** (`shells/web/src/lib/viz-compositor.ts`): layers a visualiser canvas, aspect-preserving brand logo, lower third and attribution into a single `MediaStream` with an optional parallel `MediaStreamAudioDestinationNode` tap.
- **Audio output routing** (`shells/web/src/lib/audio-output-route.ts`): picks native AirPlay, Safari `webkitShowPlaybackTargetPicker` or `setSinkId` without breaking iOS background playback.
- **WHIP live push** (`shells/web/src/lib/whip-sender.ts`): sends WebRTC offers to a user-supplied HTTPS (or loopback HTTP) WHIP endpoint and deletes the session resource on stop. Bearer tokens are never saved in documents or URLs.
- **Controller cues** (`shells/web/src/lib/output-cues.ts`): edge-triggered gamepad bindings for hold, lower third, scene stepping, score increments and visualiser preset changes.
- **Opt-in Chromecast adapter** (`shells/web/src/lib/cast-sender.ts`): loads zero external scripts or Google endpoints unless the user explicitly enables Cast.

## Verification boundaries

Unit tests cover state ordering, validation, BroadcastChannel operator/receiver separation, compositor geometry, audio routing, WHIP URL/teardown guards, gamepad debouncing, Cast consent gating and Rust route/SSE helpers. `OutputSceneBridge.swift` typechecks cleanly against `iPhoneOS27.3.sdk`. Physical checks remain pending for HDMI/AirPlay output, iPhone Duo `cameraCapture` outer-screen placement, live OBS intake, WHIP ingest servers and real Cast hardware. The `HostV1` engine contract remains at 1.409.0 until native capture and sink experiments stabilize.
