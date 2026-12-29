# Share renders and links

Lolly Work can render a tool on the server, then wrap the result, a library asset or a whole
collection in a signed link that expires and that you can turn off at any time. Your
organisation's input locks apply before anything renders, so a locked logo stays locked in
every shared file.

![Signed, expiring, revocable links: share, embed and download, revoked at once](shots/share-links.svg)

Sharing a team project with colleagues, rather than a file, is on [Team
projects](team-projects.md). A file sent from the Lolly app to a connected storage service can
also be shared through that service: after **Send**, the Share dialog can make the service's own
link, and **Links you've shared** stops sharing where the service allows that. Lolly keeps no copy
of that file on a server.

<!--i:eti-folder-shared-->
## What you can share

| Link | The person who opens it gets | Who can make it |
|---|---|---|
| `share` | the file, shown in the browser; for a collection, a listing page | every member (`link.create`) |
| `download` | the file as a download; for a collection, a zip | every member |
| `embed` | the file, for a web page's image tag | every member |
| `guest-edit` | a seat in the tool or session, with no account | admins (`link.create-guest`) |

A link points at one target: a tool render (a `toolId` with its inputs), a saved session (a
`sessionId`), a catalog asset (an `assetId`) or a [collection](catalog.md#collection-links)
(a `collectionId`).

::: figure work-sharing-two-checks
A link to library content is checked twice: once when it is made, and again on every visit.
:::

<!--i:eti-lock-->
## Signed links

```
POST /api/v1/links      { kind, target, ttlHours?, password?, projectId? }
GET  /l/:id?s=<sig>
POST /l/:id?s=<sig>     { password } or, on a guest link's landing, { name, password? }
POST /api/v1/links/:id/revoke
GET  /api/v1/links[?all=1]
```

The signature covers the link id, kind, expiry and a digest of the resolved target. Nobody can
change what a link points at, or when it ends, by editing the address, and the parameters
fixed when the link was made are what gets rendered: the caller's query on `/l/:id` is
ignored. An [open link](api.md#share-links) to a tool is the exception: its recipients may set
the tool's own inputs, and the tool's policy still refuses a locked, hidden or disallowed one.

Failures are distinct: `403 BAD_SIGNATURE`, `410 LINK_EXPIRED`, `410 LINK_REVOKED`,
`401 PASSWORD_REQUIRED`, `401 PASSWORD_INCORRECT` and `429 PASSWORD_LOCKED`. An API client gets
them as JSON. A browser (a request that accepts `text/html`) gets a short page that says what
happened in words: the link does not work, has ended, was turned off by the person who shared
the link, or has had too many wrong passwords.

### Guest links in a browser

A browser that opens a `guest-edit` link gets a landing page, not JSON. It says who invited
them, to which tool and when the link ends (in UTC, since the page runs no script). It asks
for their name, and for the password when the link has one. When you mint a guest or partner field-edit link, the console and Share dialog show a preview of that guest landing card together with a **Copy invite message** button so the recipient receives context, expiry and instructions alongside the URL. Opening the page admits nobody, so
a chat preview or a mail scanner that fetches the link is not counted as a guest.

**Join as a guest** posts the form to the link's own address. The server checks the password,
sets the `lw_guest` cookie, records one `guest.admit` audit entry and answers `303` into the
app at the link's tool, with the inputs the link was made with (`/#/tool/<toolId>?…`, under
`instance.appUrl` on a split deployment). The app lets a guest past its sign-in screen. When a partner or guest submits field changes for review, Lolly Work returns and displays a durable submission receipt recording the response id, submitted field summary and timestamp so the guest has a clear record that their review submission arrived. A
wrong password shows the landing again with the reason and keeps the typed name. When guest
links are switched off (`policy.guestLinks.enabled: false`), or the link's maker
can no longer share the link, the page states that refusal and admits nobody.

**Let visitors create an account.** A person who may [invite new people](invitations.md#one-link-for-many-people)
can also tick **Allow visitors to create an account** when they make a guest link to a tool, with a
maximum number of accounts if they want one. The landing then shows the workspace's sign-ins above
the guest form. A link with a password asks for the password first.

An API client that sends no `Accept: text/html` gets the older answer: `GET /l/:id` with an
optional `&name=` sets the cookie and returns `{ kind, toolId, sessionRef, guest }` as JSON.
What a guest session can do is on [Sign-in and sessions](identity.md#guest-sessions).

### Password links

A link made with a `password` asks for the password, which never has to be in the link's
address:

- A browser that opens the link gets a short page with a password field, which posts to the
  link's own address.
- `POST /l/:id?s=<sig>` takes the password as the form field `password` or as JSON
  `{"password": "…"}`. The right password sets an HttpOnly cookie, `lw_link_<id>`, scoped to
  that link's path (`Path=/l/<id>`), for 12 hours at most and never past the link's expiry. A
  form gets a `303` back to the link; JSON gets `200 {"ok": true}`.
- The cookie stands in for the password and nothing else. The signature, the expiry and
  revocation are still checked on every request, and one link's cookie never opens another.
- A collection link's item and **Download all** addresses have no password: the cookie opens
  them.
- A password link answers `private, no-store`, because the cookie, not the address, decides
  who reads the file.
- The server keeps only an scrypt hash of a link's password.
- Ten wrong passwords from one address within 15 minutes lock the link for that address
  (`429 PASSWORD_LOCKED`, with `Retry-After`).

::: warning Keep a link's password out of its address
Adding `&pw=<password>` to the link is deprecated. A password in an address stays in browser
history and in server, proxy and CDN logs. It still opens the link for one more release: the
answer has a `Deprecation` header and sets the same cookie, and the server logs one warning
per link. Move anything that builds `&pw=` links to the form or the `POST`.
:::

### Linking a catalog asset

`share`, `embed` and `download` also take a catalog asset as their target: an instance asset
(`inst/…`), a federated one (`ext/<provider>/<remoteId>`) or a pack asset id, with an optional
`format` choosing which of the asset's formats to serve (the first, otherwise):

```
POST /api/v1/links   { "kind": "download", "target": { "assetId": "inst/hero", "format": "png" } }
```

Two checks, at two times:

- **Exposure, when the link is made.** The person making it must be able to see the asset:
  instance-asset groups, provider group visibility and the provider's exposure slice, exactly
  as the catalog routes apply them. Nobody can make a link to a file they could not fetch
  themselves (`403`).
- **Lifecycle, on every visit.** The link asks the same question the feed and the file routes
  ask, so an expired, not-yet-published or revoked asset stops serving on a link that is still
  live (`410 ASSET_EXPIRED`). A hold is not a refusal: it only ever keeps an asset available,
  so a held asset keeps serving.

`download` sets `Content-Disposition: attachment`; `share` and `embed` serve inline. Either way
the file has the same private, no-CDN cache headers as `/catalog/*`, plus a
content-security policy that sandboxes it and allows no script, so a shared SVG cannot run as
the person who opens the link. An old federated id keeps resolving after [leaving a
DAM](offboarding.md) through its alias. Expiry, passwords, revocation, audit and `link.visit`
telemetry work as for any link, and the console's Links view lists it like any other.

### Linking a collection

`share` and `download` also take a [collection](catalog.md#collections) as their target:

```
POST /api/v1/links   { "kind": "share", "target": { "collectionId": "launch-kit" } }
```

`share` opens a listing page with a download per asset and **Download all**, `download` serves
the zip, and `embed` is refused (`400`). The same two checks apply to every member of the set.
What the page shows and how members drop out are on [collection
links](catalog.md#collection-links).

With the [licence gate](partner-programmes.md#licences) on, a link a partner makes includes only
what their gated feed has. A link your own people make leaves held files out unless its maker
chooses to include them, with a note ([links, ZIPs and
credits](partner-programmes.md#links-zips-and-credits)).

### Turning a link off

- **Expiry is enforced from the signature alone**, so a link outlives a lost database row only
  until its own expiry.
- **Revocation is immediate** and ends live guest sessions that use the link. A member can
  always revoke their own link; revoking someone else's needs `link.revoke`.
- **A link stops while the person who made it is disabled.** It answers `410
  LINK_MAKER_DISABLED`, and a browser reads "This link stopped working". Re-enabling the
  account restores the link. A link made by a service token has no person behind the link and is not
  affected.
- Guest links are also capped by `policy.guestLinks.maxTtlHours`, and can be switched off
  outright (`403 GUEST_LINKS_DISABLED`).

The console's **Links** view lists every link the deployment has made, with its full signed
address, a one-click copy, its status and its expiry.

<!--i:eti-link-->
## Placements

A placement is one public address for a picture in your library. Put its embed on a website once.
The address then always shows the current approved version, and you can show a different piece
there without editing the site.

In the console, open **Placements** and choose **New placement**. Give a name and a piece, then
**Copy embed**. The embed is an `<img>` tag with the alt text and the size.

| Change | What the address shows |
|---|---|
| A new version of the piece is approved | the new version |
| You choose another piece | the other piece |
| The end date passes | the replacement, or a plain "No longer available" picture |
| You withdraw the placement | the same |
| The piece expires, is revoked or is held by its licence | the same |

A change can take a minute to show, because a browser may reuse a picture for 60 seconds. A
withdrawn placement can be restored, and an address is never reused.

```
GET   /api/v1/placements
POST  /api/v1/placements       { name, assetId, alt, format?, endsAt?, replacementAssetId? }
PATCH /api/v1/placements/:id   { revision, ...the fields to change, withdrawn? }
GET   /p/:id
GET   /api/oembed?url=<address>
```

- **Who can place.** `placement.manage`, held by admins and grantable to a group. Partner
  programme members cannot hold the permission. A placement belongs to the organisation, so it
  stays up when the person who made it leaves.
- **What can be placed.** A picture of at most 32 MB that the person can see and that is approved
  for a public audience. Pin a [federated](catalog.md) file first. Video and PDF files are not
  supported.
- **Alt text.** The API requires `alt`; an empty value marks the picture as decoration.
- **Edits.** Send the `revision` you read. A change made since then answers
  `409 PLACEMENT_CHANGED`.
- **Loads.** The console shows how often each address was loaded and by which sites. Only the
  site's host name and a total are kept, for up to 50 sites per
  placement. A browser that reuses a picture is not counted, and a restart can lose the last ten seconds.
- **oEmbed.** `/api/oembed` answers an oEmbed 1.0 `photo` for a live placement, and each
  address gives the endpoint in its `Link` header.

Each change is in the [audit log](audit.md) as `placement.create`, `placement.move`,
`placement.edit`, `placement.withdraw` or `placement.restore`.

<!--i:eti-cpu-->
## Server renders

```
GET /render/<toolId>.<format>?<tool inputs>
```

Formats are `svg` and `png` (rasterised with resvg) always, and `jpg` and `pdf` too when a
Chromium render worker is configured ([deployment](deployment.md)). Each render loads the tool
through the real engine, resolves overlays for the caller's groups, refuses or fixes locked
inputs, renders, optionally watermarks, optionally embeds provenance or signs, then caches.

- **Who may render.** A signed-in caller needs `export.server` (admin by default, grantable). A
  guest admitted to *that tool* may render that tool. Under any access mode other than `open`
  (`gated` or `per-tool`), a request with no principal at all gets `401`.
- **Policy first.** A caller-supplied value for a `locked` input is a `422 INPUT_LOCKED`, and
  the locked value is used whatever the query says. `hidden` inputs are absent from the schema
  the shell ever saw.
- **Caching.** An in-process LRU keyed by the render cache-key contract, plus an `ETag` with
  `Cache-Control: private, no-cache, no-transform`, so a client revalidates before reusing a
  copy. A render that ran brand rules answers `private, no-store` and is never answered from
  the `ETag`. The key includes the pack version, the overlay state, provider fragment hashes
  and a fingerprint of the instance's own assets, so a policy edit, a catalog refresh or a
  [new asset version](catalog.md#versions) invalidates exactly the affected renders.
- **Hooked tools.** A tool with `hooks.js` does not run in the in-process jsdom fast path
  unless `render.allowHooksInFastPath` is on. With a Chromium worker configured it goes there;
  without one it is refused with `501 HOOKED_TOOL_NEEDS_CHROMIUM`. Policy stays in Lolly Work either
  way: the worker returns SVG, and watermarking, provenance and rasterisation happen in Lolly Work.
- The engine, jsdom and resvg load only when needed, so a deployment that never renders never
  loads them.

Renders you want to keep, retry or run in batches are on [Render jobs and
batches](renders.md).

<!--i:eti-watermark-->
## Preview watermarking

`enforce.watermark` on a tool overlay adds a diagonal, tiling **PREVIEW** brick pattern to the
SVG root before any rasterisation, so both `svg` and `png` have the pattern. Alternating brick rows
use `#0002` and `#fff2`, so the watermark reads on light and dark artwork alike. Each setting is in
[the enforce block](governance.md#the-enforce-block). `until-approved` lifts the pattern everywhere,
share links included, once [a matching request is approved](governance.md#a-watermark-that-follows-approval).

<!--i:eti-badge-check-->
## Provenance

Every server render that used catalog assets has a machine-readable ingredients list in
the C2PA shape, embedded with no extra dependencies:

- SVG: a `<metadata>` JSON island.
- PNG: an `iTXt` chunk (keyword `lolly:provenance`) placed after `IHDR`.
- HTTP: an `x-lolly-provenance` response header.

Both survive ordinary copying and can be read with `exiftool` or `pngcheck`. Each ingredient's
`c2pa` field is the upstream manifest when the source supplied one, and `null` when it did not,
so "«filename» from «provider» was used" still travels with the export, labelled as unsigned.

With a signing identity configured, exports have a real, signed C2PA Content Credential
instead of the unsigned island. Setting one up is one command: [Configure Lolly Work export
signing](c2pa.md).

<!--i:eti-link-->
## Related

- Restricting formats and inputs: [governance](governance.md)
- What renders are recorded as: [telemetry](telemetry.md), [audit](audit.md)
- Worker deployment: [deployment](deployment.md)
