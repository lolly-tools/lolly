# Share renders and links

Share a finished picture, a library file or a collection with a link that has an end date. You can turn the
link off at any time. Inputs that your organisation locked stay locked in the shared file.

![The Share links page: each link with its status and end date](shots/share-links.svg)

::: steps
- <!--i:eti-external-link--> **Open Share.** In Lolly, open a piece and choose **Share**.
- <!--i:eti-link--> **Make the link.** Under your workspace's heading, press **Get link** beside **Rendered link**.
- <!--i:eti-copy--> **Send the link.** The picture opens in the browser, with no sign-in.
:::

::: try afternoon-poster prague-map code-card
:::

To share a project with colleagues, see [Team projects](team-projects.md).

<!--i:eti-folder-shared-->
## What you can share

| Link | What opens | Who can make one |
|---|---|---|
| `share` | the file in the browser, or a collection's listing page | every member |
| `download` | a download, or a zip of a collection | every member |
| `embed` | the file, for an image tag on a web page | every member |
| `guest-edit` | the tool or session, with no account | admins |

A link can point at a tool render, a saved session, a library asset or a collection.

::: details Permissions and targets
`share`, `download` and `embed` need `link.create`. `guest-edit` needs `link.create-guest`. The target is a
`toolId` with its inputs, a `sessionId`, an `assetId` or a `collectionId`.

Without `ttlHours`, a `share` link lasts 7 days, `download` 24 hours, `embed` 90 days and `guest-edit` 72
hours. The longest is a year, and guest links have their own limit.
:::

::: details Links from a connected storage service
After **Send** puts a file in a connected storage service, the Share dialog can make that service's own link.
**Links you've shared** stops the sharing where the service allows this. Lolly keeps no copy of the file on a
server.
:::

<a id="linking-a-catalog-asset"></a>

<!--i:eti-images-->
## Links to library files

::: figure work-sharing-two-checks
Library files are checked twice
:::

You can only make a link to a file that you can see (`403`). An expired or revoked file stops opening, even when the
link is still live (`410 ASSET_EXPIRED`). A file on hold keeps opening.

::: details Asset ids and headers
```
POST /api/v1/links   { "kind": "download", "target": { "assetId": "inst/hero", "format": "png" } }
```

- The target is an instance asset (`inst/…`), a federated asset (`ext/<provider>/<remoteId>`) or a pack asset
  id. Without `format`, the link serves the asset's first format.
- The file has private cache headers, and no script can run in a shared SVG.
- An old federated id keeps working after you [leave a DAM](offboarding.md).
:::

::: details Linking a collection
`share` opens a listing page with **Download all**, `download` sends the zip, and `embed` is refused (`400`).
Both checks apply to each file ([collection links](catalog.md#collection-links)).

```
POST /api/v1/links   { "kind": "share", "target": { "collectionId": "launch-kit" } }
```

With the [licence gate](partner-programmes.md#licences) on, a partner's link has only the files in their own
feed. A link from your own people leaves held files out, unless its maker includes them with a note ([links,
ZIPs and credits](partner-programmes.md#links-zips-and-credits)).
:::

<!--i:eti-user-check-->
## Guest links in a browser

A guest link lets someone without an account use one tool or session. In the Share dialog, choose when the
link ends and press **Create guest link**. **Contractors** in the console also makes guest links, with a
message to send.

The guest sees who invited them, enters a name and presses **Join as a guest**. Opening the page does not
let anyone in, so a chat preview is not counted as a guest.

Tick **Allow visitors to create an account** to show the workspace's sign-ins too. You need the right to
[invite new people](invitations.md#one-link-for-many-people).

::: details What a guest link does
- A guest link lasts 72 hours unless you choose another time, and at most `policy.guestLinks.maxTtlHours`
  (168 by default).
- The page shows the end time in UTC. **Join as a guest** sets the `lw_guest` cookie, records `guest.admit` in
  the audit log and opens the tool with the link's inputs.
- When a guest or partner sends field changes for review, they see a receipt with the response id, the fields
  and the time.
- With `policy.guestLinks.enabled: false`, or when the link's maker may no longer share, the page refuses and
  lets nobody in.
- An API client gets JSON: `GET /l/:id`, with an optional `&name=`, sets the cookie and returns
  `{ kind, toolId, sessionRef, guest }`.

[Sign-in and sessions](identity.md#guest-sessions) covers what a guest can do.
:::

<!--i:eti-lock-->
## Password links

A link with a password asks for the password before anything opens. Ten wrong passwords from one address in 15
minutes lock the link for that address.

::: warning Keep a link's password out of its address
Adding `&pw=<password>` to a link is deprecated, because the password stays in browser history and in server
logs. Move anything that builds these links to the form or the `POST`.
:::

::: details How a password link works
- A browser gets a page with a password field. An API client sends `POST /l/:id?s=<sig>` with the form field
  `password`, or JSON `{"password": "…"}`.
- The right password sets an HttpOnly cookie, `lw_link_<id>`, for that link only. The cookie lasts 12 hours at
  most and never past the link's end. A form gets a `303` back to the link, and JSON gets `200 {"ok": true}`.
- The end date and revocation are still checked on every request.
- The cookie also opens a collection link's files and **Download all**.
- A password link answers `private, no-store`. The server keeps only an scrypt hash of the password.
- Too many wrong passwords answer `429 PASSWORD_LOCKED` with `Retry-After`.
- `&pw=` still opens a link for one more release. The answer has a `Deprecation` header and sets the same
  cookie, and the server logs one warning for each link.
:::

<!--i:eti-unlink-->
## Turning a link off

**Share links** in the console lists every link from the workspace, with its address, status and end date.
Choose **Revoke** to turn one off. The link stops at once, and any guest using it loses access.

- You can always revoke your own link. Revoking someone else's needs `link.revoke`.
- A link stops while its maker's account is disabled (`410 LINK_MAKER_DISABLED`), and works again when the
  account is enabled. This does not affect links from a service token.
- `policy.guestLinks.enabled: false` turns every guest link off (`403 GUEST_LINKS_DISABLED`).

<!--i:eti-pin-->
## Placements

A placement is one public address for a picture in your library. Put its embed on a website once, and the
address always shows the current approved version.

In the console, open **Placements** and choose **New placement**. Give a name and a piece, then press **Copy
embed**.

| Change | What the address shows |
|---|---|
| A new version is approved | the new version, within a minute |
| You choose another piece | the other piece |
| The end date passes, or you withdraw the placement | the replacement, or a plain "No longer available" picture |
| The piece expires, is revoked or is held by its licence | the same |

::: details Placement rules and API
- **Who can place.** `placement.manage`: admins, and any group you grant. Partners cannot. A placement belongs
  to the organisation and stays up when its maker leaves.
- **What can be placed.** A picture of at most 32 MB that you can see and that is approved for a public
  audience. Pin a [federated](catalog.md) file first. Video and PDF files are not supported.
- **Alt text.** The API requires `alt`. An empty value marks the picture as decoration.
- **Edits.** Send the `revision` you read. A newer change answers `409 PLACEMENT_CHANGED`.
- **Restore.** A withdrawn placement can be restored, and an address is never reused.
- **Loads.** The console shows how often an address was loaded and by which sites. Only the host name and a
  total are kept, for up to 50 sites. A picture that a browser reuses is not counted.
- **oEmbed.** `/api/oembed` answers an oEmbed 1.0 `photo` for a live placement. Each address gives the
  endpoint in its `Link` header.
- **Audit.** `placement.create`, `placement.move`, `placement.edit`, `placement.withdraw` and
  `placement.restore`.

```
GET   /api/v1/placements
POST  /api/v1/placements       { name, assetId, alt, format?, endsAt?, replacementAssetId? }
PATCH /api/v1/placements/:id   { revision, ...the fields to change, withdrawn? }
GET   /p/:id
GET   /api/oembed?url=<address>
```
:::

<!--i:eti-cpu-->
## Server renders

Lolly Work can draw a file from an address, with no app open:

```
GET /render/<toolId>.<format>?<tool inputs>
```

The formats are `svg` and `png`, and `jpg` and `pdf` with a [render worker](deployment.md). To keep, retry or
batch renders, use [Render jobs and batches](renders.md).

::: details Who may render, caching and tools with hooks
- **Who.** A signed-in person needs `export.server` (admins by default). A guest may render the tool their
  link opens. With any access mode except `open`, a request without a sign-in gets `401`.
- **Locked inputs.** Sending a value for a `locked` input answers `422 INPUT_LOCKED`.
- **Caching.** The answer has an `ETag` and `Cache-Control: private, no-cache, no-transform`. A policy edit, a
  catalog refresh or a [new asset version](catalog.md#versions) draws the affected files again. A render that
  ran brand rules is never cached (`private, no-store`).
- **Tools with `hooks.js`** need the Chromium worker, or `render.allowHooksInFastPath`. Without them the answer
  is `501 HOOKED_TOOL_NEEDS_CHROMIUM`.
:::

::: details Preview watermarking
With `enforce.watermark` on a tool, server renders have a diagonal **PREVIEW** pattern that shows on light and
dark artwork. See [the enforce block](governance.md#the-enforce-block). `until-approved`
removes the pattern, on share links too, once [a matching request is
approved](governance.md#a-watermark-that-follows-approval).
:::

::: details Provenance
A server render that used catalog assets has a list of those assets inside the file: a `<metadata>` element in
SVG, an `iTXt` chunk (`lolly:provenance`) in PNG and an `x-lolly-provenance` response header. Each entry has the source's own C2PA record in `c2pa`, or `null` when the
source had none.

With a [signing identity](c2pa.md), the file has a signed C2PA Content Credential in place of this list.
:::

<!--i:eti-stamp-->
## Signed links

Every link has a signature that covers its target and its end date. Nobody can change what a link opens by
editing the address.

::: details Link API and error codes
```
POST /api/v1/links      { kind, target, ttlHours?, password?, projectId? }
GET  /l/:id?s=<sig>
POST /l/:id?s=<sig>     { password } or, for a guest link, { name, password? }
POST /api/v1/links/:id/revoke
GET  /api/v1/links[?all=1]
```

- The inputs set when the link was made are used, and other values in the address are ignored. An [open
  link](api.md#share-links) lets people change the tool's inputs, and locked inputs still stay as set.
- Errors: `403 BAD_SIGNATURE`, `410 LINK_EXPIRED`, `410 LINK_REVOKED`, `401 PASSWORD_REQUIRED`,
  `401 PASSWORD_INCORRECT` and `429 PASSWORD_LOCKED`. An API client gets JSON, and a browser gets a short page
  with the reason.
:::

<a id="related"></a>
