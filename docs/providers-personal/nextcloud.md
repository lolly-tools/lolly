# Nextcloud / WebDAV (kind: `webdav`)

No app registration: the USER brings their own server in /profile → Connected
services → Storage and sync. The deploy or app build must approve the server's
address first ([README](README.md#approved-addresses)); until then there is no
row. Built for Nextcloud (ownCloud and
plain WebDAV servers work the same way); the sovereignty fit is the point -
this is the provider for people who host their own files.

## What the user sets up (once)

1. An **app password**, never the account password - Nextcloud: Settings →
   Security → Devices & sessions → "Create new app password" (name it Lolly).
   Revoking it there kills the connection server-side any time.
2. The /profile form: server URL (`https://cloud.example.org`), username, the
   app password, and an optional folder (created on first send). Everything
   stays on the device - never in backups, wiped by Disconnect and Clear-all.

**Save & test** runs a `PROPFIND` on the folder: 401 = wrong username/app
password; a missing folder is fine (created on first send).

## CORS and approved addresses

Browsers require the SERVER's CORS blessing for cross-origin WebDAV, and
Nextcloud does not send CORS headers by default. Three working shapes:

- **Same-origin / reverse-proxied**: the Lolly deploy and the Nextcloud live
  behind the same origin, or the proxy adds the CORS headers. The deploy still
  lists that origin in `VITE_CONNECTOR_ORIGINS`, its own origin included: the
  check reads exact origins and does not count `'self'`.
- **Self-hosted Lolly**: the instance owner allows their own cloud host in
  both the Nextcloud CORS config and the deploy's `connect-src` CSP.
- **Desktop and mobile apps**: requests go through the apps' native request
  command, so CORS does not apply. The server's origin must be in
  `VITE_CONNECTOR_ORIGINS` when the app is built. That command also accepts
  HTTPS servers on public addresses only: a Nextcloud reachable only on a home
  network (a private address) is refused there. (Before 2026-09-16 the
  WebDAV calls used the webview's own fetch and needed CORS in the apps too;
  plans/138 Tier D, WP-P4, moved them.)

The in-app error names this exact situation when the server is unreachable.

Uploads land at `remote.php/dav/files/<user>/<folder>/<name>` with the file's
real MIME type, and the outcome link opens the folder in the Nextcloud Files
app.

## Share links

**Create a share link** calls the OCS Share API
(`POST /ocs/v2.php/apps/files_sharing/api/v1/shares`, public link, read-only)
with the same app password, optionally with a password and an expiry date.
Your server decides the final expiry, and Lolly shows what it returned. **Stop
sharing** deletes the share. On the web the `OCS-APIRequest` header starts a
CORS preflight, so the server must answer it for this origin; the desktop apps
need nothing extra. An administrator can turn public links off, and Lolly says
so when that happens.
