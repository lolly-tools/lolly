# Catalog and content

The catalog is the shared library: the tools, logos, photos, fonts and colours that your people see in Lolly. Assets come from your brand pack, from people who submit files and from libraries you connect.

::: figure work-catalog-sources
The pack, connected providers and member submissions pass through exposure, lifecycle and tag rules into each person's feed.
:::

<!--i:eti-upload-->
## Submitting an asset

::: steps
- <!--i:eti-upload--> **Choose Submit an asset.** The button is on the console's **Assets** page.
- <!--i:eti-tag--> **Add a name and tags.** Pick the groups who may see the file, or leave the asset open to every member.
- <!--i:eti-stamp--> **Wait for review.** A reviewer approves the file or returns it with a comment.
- <!--i:eti-folder-shared--> **Share the asset.** Make a link, or add the asset to a [collection](#collections).
:::

A person needs the author role, or the `catalog.submit` permission.

::: note Staff uploads go live without review by default
To review every upload, set `policy.submit.chain` to an [approval chain](approvals.md). Until someone approves the file, nobody can find, open or share the file. If the chain does not exist, submissions are refused with `503 SUBMIT_CHAIN_MISSING`.
:::

::: details Partner contributions and sharing audiences
Three kinds of upload always need review: a file with a sharing audience, a proposed variation and a file from a partner programme. A person with `catalog.submit.direct` can publish without review. No role has that permission at first. An administrator adds it in **Permissions**, a deny wins, and each direct publish is audited.

| Audience | Who can open a link |
|---|---|
| Anyone with the link | Any recipient, without signing in |
| Link and password | Anyone who also has the link password |
| Selected people or groups | A signed-in, active account named in the audience or in a named group |

The file, its details and its audience are fixed during review. To change them, withdraw the request and submit again.

**Propose variation** submits a separate file based on an existing asset. The original keeps its id and file. The variation takes the source's type, visibility, licence and attribution, and its audience cannot be wider than the source's.

After approval, **Share asset** makes a link for the approved audience or a narrower one. You choose the password then. Never put a password in a submission URL. A restricted link checks the recipient's account, groups and catalog access for each file. A replacement file needs a new review before those links serve the new file.

In the API, `sharing` takes `{"mode":"public"}`, `{"mode":"password"}` or `{"mode":"restricted","users":["alex@example.com"],"groups":["design"]}`, and `variationOf` takes an asset id. `POST /api/v1/links` takes the same object as `audience`.
:::

::: details Reviewing what was submitted
The queue is above the served assets on **Assets**. You see your own submissions and the ones that wait for a step your groups may act on.

- **Correct the details.** A reviewer, or the submitter, can change the name, type, tags, description, [custom fields](#org-defined-metadata) and extracted text while the file waits. The file and its groups stay as submitted.
- **Choose a collection.** With `catalog.collection.manage`, a reviewer can pick a collection that the asset joins on approval.
- **Approve or return.** Approving also saves your unsaved corrections. The submitter gets the answer in the inbox.

The rules of the [approval chain](approvals.md) apply, separation of duties included.

```bash
lw catalog submit ./hero.png --name "Campaign Hero" --tags campaign,hero --groups design
lw catalog queue                                  # --all to include settled ones
lw catalog edit    inst/ab12cd34 --name "Campaign Hero 2026"
lw catalog approve inst/ab12cd34
lw catalog return  inst/ab12cd34 --body "wrong logo lockup"
```

The audit log records `catalog.submit`, `catalog.edit-submission`, `catalog.approve-submission` and `catalog.return-submission`. Refused submissions are recorded too.
:::

::: details Templates and user tools
A saved template, or a tool someone built on another tool, enters the catalog the same way. Both are JSON data and contain no code.

```
POST /api/v1/catalog/submit?type=template&toolId=design&tags=launch      # body: the template JSON
POST /api/v1/catalog/submit?type=user-tool                               # body: the user tool JSON
```

- A template is `{ "toolId", "name", "description"?, "values" }`, the file that **Export as file** writes in Lolly.
- A user tool is `{ "baseToolId", "title", "description"?, "icon"?, "formats"?, "values" }`. The icon can only be a short glyph, such as an emoji.

The body is one JSON object of at most 4 MiB, and its tool must be in this instance's pack. Anything else is refused with `422 INVALID_SUBMISSION`. The reviewer sees the exact document that the feed will serve.
:::

::: details What happens to a submitted file
| Step | What happens |
|---|---|
| Size | At most `policy.submit.maxBytes`, 64 MiB by default |
| Quota | Counted against every group the submitter is in (`policy.submit.quota`, unlimited by default). A refused file is refunded. A returned file is not. |
| Duplicate check | An exact copy of an asset you can see returns that asset. A copy of an asset you cannot see is stored again, so nothing hidden is revealed. |
| Scan | Your scanner runs first, if you [connected one](operations.md#pre-store-scan-hook-for-submissions) |
| Type | Read from the file itself, whatever its name is |
| Content Credentials | Detected and shown. A file without them is accepted. |

You can only submit into groups you belong to. An asset with no group reaches every member, except people in a [partner programme](partner-programmes.md#what-a-programme-does). Submitted files are served in a sandbox that runs no script, SVG files included.

[API reference](api.md#catalog-submit) lists the routes, parameters and refusal codes.
:::

<!--i:eti-folder-shared-->
## Collections

A collection is a named, ordered set of assets for a launch, a lookbook or an agency. Each collection has its own groups. Curators need `catalog.collection.manage`, which [administrators have by default](permissions.md#curating-a-shareable-set-catalogcollectionmanage).

A collection is a list, so deleting one deletes no files. An asset that expires or is revoked leaves the collection by itself.

::: details Collection links
Point a [signed link](sharing.md) at a collection to share the whole set:

- **`share`** opens a page with previews, a download for each asset and **Download all**.
- **`download`** serves a ZIP. Each ZIP starts with `CREDITS.txt` and `credits.json`.
- **`embed`** is refused, because a collection is not one file.

To make the link you must be able to see every asset in the set. If you cannot, the answer is `403 MEMBER_NOT_VISIBLE` with a count. Each visit checks every asset again, and the page shows how many were left out. Visitors see that collection only, with no search and no way to register. A set too large to zip is refused before the download starts.
:::

::: details Create a collection with the API
```bash
curl -X PUT https://work.example.com/api/v1/catalog/collections/launch-kit \
  -H 'content-type: application/json' -b lw_session=... -d '{
    "name": "Launch kit",
    "members": ["inst/hero", "ext/brandfolder/a1", "lolly/logo/primary"],
    "groups": ["design", "sales"]
  }'
```

Members can come from any source, and their order is kept. A save is refused if the curator cannot see one of them. The feed lists collections under `collections`, and each person gets only the members they may see. Changes are audited as `catalog.collection.edit` and `catalog.collection.delete`.
:::

<!--i:eti-history-->
## Versions

Replace the file of a published asset and its id, address and links stay the same. The new file becomes the next version. You need `catalog.edit`.

::: timeline
- <!--i:upload--> **Version 1.** `inst/hero` is published at `/catalog/inst/hero/png`.
- <!--i:upload--> **Version 2.** A new file for the same id is served at the same address.
- <!--i:clock--> **Roll back to version 1.** Version 1 is served again, and version 2 stays in the history.
- <!--i:lock--> **Delete version 2.** You can delete version 2 now that it is not served. The number 2 is never reused.
:::

::: details Rollback
```bash
curl -X POST 'https://work.example.com/api/v1/catalog/submit?assetId=inst/hero&note=reshot%20in%20studio' \
  -H 'content-type: image/png' -b lw_session=... --data-binary @hero-2027.png
lw catalog versions inst/hero          # newest first, * marks the served version
lw catalog rollback inst/hero 1        # serve version 1 again
```

- A new version passes the same size, quota, type and scan checks as a new asset. The review chain does not apply.
- An older version stays readable at `?v=N`, under the same access rules and expiry.
- A version replaces every format of the asset. If version 1 had a PNG and an SVG and you upload a PNG, version 2 has only the PNG. A rollback restores both.
- A [pinned](#leaving-a-dam) copy of a connected asset has no versions (`409 ASSET_IS_PINNED`).
- Saved renders that used the asset are made again after a change.
:::

::: details Deleting a version, and retention
`lw catalog version-rm inst/hero 2` deletes one version. The served version cannot be deleted, and an asset on [hold](#holds) refuses with `409 ASSET_HELD`.

Lolly Work keeps every version by default. To limit storage, set `policy.catalog.versionKeep` to the number to keep for each asset. The oldest are deleted first, never the served version and never an asset on hold. [File storage](operations.md#blob-growth-and-version-retention) has sizing advice.

The audit log records `catalog.version`, `catalog.rollback` and `catalog.version.delete`.
:::

::: details Supersession
To point people from an old asset to a new one, supersede the old one:

```bash
lw catalog supersede inst/hero-2026 inst/hero-2027    # or: lw catalog supersede inst/… --rm
```

This adds `replacedBy` to the asset. It works for an asset from any source. The old asset is still served, so set an end date as well.
:::

<!--i:eti-calendar-->
## Content lifecycle

Give an asset a start date and an end date, or revoke the asset at once. An asset that is not live leaves the feed, and its file is no longer served.

::: figure work-catalog-lifecycle
An asset is scheduled, live, expired or revoked, and revoked always wins. A hold blocks only the changes that would remove the asset now.
:::

::: warning Revoking an asset is for good
A revoked asset never serves again. To take an asset out of use for a while, set an end date.
:::

In the console, dates are whole days in your own time zone. An asset that ends on 31 December is live until that day is over.

::: details Lifecycle fields in the API
`PUT /api/v1/catalog/lifecycle/<assetId>` needs `catalog.expire`.

| Field | Meaning |
|---|---|
| `validFrom` | not live before this instant |
| `validUntil` | expired at or after this instant |
| `revokedAt` | revoked for good, whatever the dates are |
| `onExpiry` | `hide` (default), or `warn` to keep the asset in the feed marked `expired: true` |
:::

::: details Holds
A hold keeps an asset available, for a legal review for example. Setting and ending one both need `catalog.hold`.

```
PUT /api/v1/catalog/lifecycle/<assetId>   { "hold": { "note": "legal review" } }
PUT /api/v1/catalog/lifecycle/<assetId>   { "hold": null }
```

While the hold is set, a change that would remove the asset now is refused with `409 ASSET_HELD` and the note. You can still set a future end date. The audit log records `catalog.hold` and `catalog.hold.release`.

A hold on an asset from a connected library also copies the file into your own store. If the copy fails, the hold still applies and the row reads `pinned: false` until a later copy succeeds.
:::

::: details Imported availability windows
Some libraries have their own start and end dates. Lolly Work reads them from `brandfolder`, `acquia-dam`, `intelligencebank` and `optimizely-cmp`, and from custom fields you map with `mapping.availabilityFields` on `imagerelay`, `canto` and `webdav`.

The stricter date wins. You can shorten the window here, and you cannot extend the window. An asset that has expired in its own library is always hidden, even with `onExpiry: "warn"`. The asset's API record shows the local dates and the imported dates separately.
:::

<!--i:eti-tag-->
## Org-defined metadata

Add your own fields, such as region or campaign, and fill them in on any asset. Search finds the values. Defining a field needs `policy.edit`, and filling one in needs `catalog.edit`.

```json
"catalogFields": [
  { "id": "region", "label": "Region", "kind": "select",
    "options": ["EMEA", "AMER"], "required": true },
  { "id": "campaign", "label": "Campaign", "kind": "text" },
  { "id": "shot-on", "label": "Shot on", "kind": "date" }
]
```

The fields are part of the [governance document](governance.md#policy-as-code), so `lw export` and `lw apply` include them.

::: details How fields and values behave
- A `select` needs `options`. The other kinds are `text`, `date` (YYYY-MM-DD) and `url`.
- `required` applies when someone edits an asset. An asset without a value is still served.
- `PUT /api/v1/catalog/assets/<id>/meta` changes only the fields you send. An empty value or `null` clears a field.
- The name, description and tags can change on your own `inst/*` assets only. An asset from a connected library keeps the name it has there.
- If you delete a field, its values leave the feed. Add the field again and they return.
- Changes are audited as `catalog.edit`, `catalog.field.edit` and `catalog.field.delete`.
:::

::: details Reviewed text from the Assets inspector
People can find an asset by the words in the picture. The inspector in Lolly reads the text from an image, SVG or PDF on the device. The server runs no text recognition. A curator with `catalog.edit` reviews the words, then saves at most 8192 characters.

- This works for connected (`ext/*`) and submitted (`inst/*`) assets.
- The saved text belongs to one version of one file. If the file changes, the words leave the search, and a late save gets `409 SOURCE_CHANGED`.
- The words never appear in the feed or the audit log.
- To clear the text, send `text: null` to `PUT /api/v1/catalog/text-index/<assetId>`.

An older field, `extractedText`, is still searched. It is not tied to a file version, and the inspector shows it as unverified.
:::

::: details Hiding tags
Hide labels that mean nothing to your people, such as "approved-2019", and keep the assets. On **Assets**, open **Tags**. **Asset sources** has the same list for one source.

A rule is an exact tag or a prefix ending in `*`, such as `internal:*`. Upper and lower case count as the same. Rules take effect at the next catalog read, and you can show a tag again at any time. The audit log records `catalog.tags.update`. The rule for the whole instance needs `policy.edit`, and a rule for one source needs `catalog.provider.manage`.

```
GET /api/v1/catalog/tags[?provider=<id>]
PUT /api/v1/catalog/tags/rules  { "scope": "*", "hide": ["approved-*"], "show": ["Internal"] }
PUT /api/v1/catalog/tags/rules  { "scope": "provider:brand-dam", "hidden": ["legal:*"] }
```

`hide` and `show` edit the list, and `hidden` replaces the whole list. A source set in `instance.json` can list `mapping.hiddenTags` there.
:::

<!--i:eti-globe-->
## Catalog providers

Connect a library you already have, such as Nextcloud, S3 storage, Google Drive or a DAM. Lolly Work only reads the files and never changes them. [Connect an asset source](providers/README.md) has the steps for each one.

![Federated catalog providers: external sources read without changing them, credentials sealed](shots/catalog-providers.svg)

You can keep the library as your source of record. [Use Lolly with your existing DAM](/info/use-with-dam.html) explains who looks after what, and [SUSE's Brandfolder experience](/info/suse-brandfolder.html) is a worked example.

::: details Commands for a connected library
```bash
lw providers list
lw providers add acme-bf --kind brandfolder --label "Acme Brandfolder" \
  --options '{"brandfolderId":"…"}' \
  --exposure '{"groups":["marketing"],"requireApproved":true,"tier":"reference"}'
lw providers credential acme-bf     # asks for the key at a prompt
lw providers sync acme-bf
lw providers health acme-bf
lw providers enable acme-bf         # owner only
```

For `dropbox`, `gdrive` and `o365`, `lw providers auth <id>` opens a consent page in place of the prompt. An asset from a source has an id like `ext/acme-bf/<remote id>`. Deleting the source here changes nothing in the library itself.
:::

::: details Exposure governance
Choose which files and people a source reaches:

| Field | Effect |
|---|---|
| `groups` | the member groups that see these assets (`*` or absent means all members) |
| `requireApproved` | only assets the library marks as approved |
| `includeSections` | only these folders or sections |
| `excludeTags` | no asset with one of these tags |
| `tier` | the catalog tier on the entries |

A file that the filters leave out never enters the feed or the store. `requireApproved` reads the library's own flag. It does not check territory or channel, and it is not proof that an older file was approved.

People in a [partner programme](partner-programmes.md#what-a-programme-does) see a source only through their programme's group. To give them one folder, use [provider folders](partner-programmes.md#provider-folders). The [licence gate](partner-programmes.md#licences) controls which files may reach them.
:::

::: details Credentials
A stored credential is encrypted with `LW_CREDENTIAL_SECRET` (AES-256-GCM). Nobody can read it back. The API shows only a short fingerprint. Only an owner can store a credential or enable a source.

A source set in `instance.json` reads its secret from the environment variable in `credentialRef`. It is read-only in the console (`409 CONFIG_MANAGED`), which suits GitOps and air-gapped installs.
:::

::: details Sync and resilience
A source refreshes when someone reads the catalog and its last sync is older than `sync.ttlSeconds` (300 by default). If the library is down, people see the last good listing, marked as stale.

One sync reads at most 100,000 assets. Change that with `sync.maxAssets` on the source or `catalogServing.maxProviderAssets` for the instance. A sync that stops at the limit is marked `truncated`.
:::

::: details Publishing lolly exports out
Optimizely CMP can also receive files you made in Lolly:

```bash
lw providers publish web-cmp --in ./summit-badge.png --name "Summit Badge"
```

Set `options.publish: true` on the source and grant `catalog.provider.publish`. Only a file with Lolly's Content Credential is accepted, and each publish is audited. For other places, use [delivery destinations](delivery.md).
:::

::: details Leaving a DAM
`lw providers materialize <id>` copies a source's files into your own store. `lw providers cutover <id>` then makes the copies the catalog's own assets, and every old address still works. Read [Plan a DAM transition](/info/dam-transition.html) first, then [Leave a DAM](offboarding.md).
:::

::: details Third-party terms
You bring your own API tokens and OAuth apps. Lolly Work includes an integration for each named service and is not affiliated with any of them.
:::

### Rotate a provider credential

Run `lw providers credential <id>` as an owner and enter the new key. Check `lw providers health <id>` before you retire the old key. For a source set in `instance.json`, change the secret that `credentialRef` names and redeploy.

Add `--expires 2026-12-01` to get a warning before the vendor's date. The key that encrypts stored credentials has [its own rotation steps](operations.md#secret-rotation).

<!--i:eti-package-->
## The pack

`instance.pack` is the path to your brand pack: a folder with your tools, assets, fonts and design systems. The console and the sign-in page use its colours, fonts and logo.

```
catalog/tools/index.json      the tools this deployment offers
catalog/assets/index.json     assets, with a formats list per asset
catalog/fonts/webfonts/       self-hosted woff2
tools/<id>/tool.json          per-tool input definitions
```

To change the pack, publish a new one and restart. [Design-system administration](design-system-administration.md) covers which design system people get and the download for connected apps.

The tools behind these pieces are in the Lolly Demo pack:

::: try photo-poster business-card studio-door-sign
:::

<!--i:eti-lock-->
## Access modes

`policy.defaultAccessMode` sets who may read the catalog:

| Mode | Who can read |
|---|---|
| `open` | anyone, without signing in |
| `gated` | signed-in people only |
| `per-tool` | decided for each tool and asset by grants |

To hide a tool from some groups, use [visibility rules](governance.md#visibility). The sign-in page shows your logo, colours and fonts to everyone, and never the catalog.

<!--i:eti-info-->
## Reference

::: details Large catalogs
The feed at `/catalog/assets/index.json` has an `ETag`, so an unchanged catalog costs one `304`. For a very large library, clients read the feed in pages.

**Paging.** With `index.json?paged=1`, a source with more than `catalogServing.pagedProviderThreshold` assets (default 2000) moves to `pagedProviders` with a count. A source that has not synced yet is listed in `pendingProviders`.

**Browsing.** `GET /api/v1/catalog/assets` returns one page:

| Param | Meaning |
|---|---|
| `q` | text in the id, name, description, tags, field values and extracted text |
| `source` | a provider id, `pack` or `instance` |
| `scope` | `shared` leaves out pack entries |
| `types` | a comma-separated list of catalog types |
| `taxonomyKind`, `taxonomyId` | one taxonomy node; send both |
| `section`, `collection` | a provider section or collection name |
| `tag`, `type` | one exact tag or type |
| `limit` | page size, default 100, at most 500 |
| `cursor` | the `nextCursor` of the previous page |

The answer has `assets`, `total`, `nextCursor`, `facets`, `version`, `sources`, `complete`, `countsScope` and `capabilities`. `complete` is false when a source is pending, stale, unavailable or incomplete. Entries that change during a walk can move, so refresh for the current list.

**Live search.** `GET /api/v1/catalog/search` asks the connected libraries that support search. It takes text, source and shared scope. For exact filters and paging, use browse.

**Cached files.** Files from connected libraries stay in a memory cache (`catalogServing.extCache`, 64 MiB in total and 2 MiB a file by default). Access is checked before each read. A browser keeps them for five minutes, then checks again.

**Ranges.** A `Range` request gets `206 Partial Content` where the source supports parts, and each part is checked again. An invalid range gets `416`. Pinned copies, previews and other sources return the whole file.
:::

::: details Cache versions and exact source references
A connected asset's `version` is made from the library's update time and file details. It is not a hash of the file. The library can change a file and leave those details unchanged, or change the details of an unchanged file.

So the `version` and the `ETag` do not prove that you have the same file as before. To keep an exact file, copy it into your own store and record its SHA-256. If a library cannot return an exact older file, Lolly Work reports that and does not substitute another one.

An asset can have several files, even two in one format. Lolly Work picks a file by its attachment id, never by its position in the list.
:::

::: details Byte history and attribute history
A library may keep old files and still show only today's details. If you need a record of what was approved at the time, store the details with a date and their source. A matching hash does not show that a file is still approved or that you may still use the file.
:::

::: details Where instance bytes live
Submitted files, copies, versions, project files and finished renders are kept in the store you set with `blobs.driver`:

| Driver | When to use |
|---|---|
| `pg` (default) | No extra service. Files are in PostgreSQL, at most 500 MiB each. |
| `s3` | Any S3-compatible store, such as Ceph RGW, MinIO or AWS, for large libraries and air-gapped installs. |

```jsonc
// instance.json
"blobs": { "driver": "s3", "s3": { "bucket": "lolly-assets", "endpoint": "https://minio.internal:9000", "prefix": "inst" } }
```

Set the credential in `LW_BLOBS_S3_CREDENTIAL="<accessKeyId>:<secretAccessKey>"`. [Blob limits and integrity](configuration.md#blob-limits-and-integrity) has the size limits, the checksums and the S3 permissions.
:::

<!--i:eti-link-->
## Related

- [Connect an asset source](providers/README.md), one guide for each platform
- [Share renders and links](sharing.md)
- [Leave a DAM](offboarding.md)
- [Governance](governance.md), to restrict tools and inputs
- [Provenance](sharing.md#provenance) and [export signing](c2pa.md)
