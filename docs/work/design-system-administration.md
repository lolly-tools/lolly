# Design-system administration

Choose the design system that everybody's Lolly app and every server render use. Your brand team can also change its colours from Lolly, without a new release.

::: try look-spearmint look-beach look-midnight
:::

<!--i:eti-checklist-->
## Review and apply

You can install several design systems and use one at a time. Each installed one is a **source**.

::: steps
- <!--i:eti-palette--> **Open the list.** In the console, go to **Assets & tools > Design system**.
- <!--i:eti-badge-check--> **Choose a source.** Press **Use as default**.
- <!--i:eti-search--> **Read the impact.** The review lists tools and assets that will go, and changes to shared assets, tokens and logos.
- <!--i:eti-refresh--> **Press Apply reviewed change.** If something changed in the meantime, you review again.
:::

::: figure work-ds-sources
Several installed sources, one active selection and the apps and renders that use the selection.
:::

::: warning Check existing work first
A change can remove an asset that a document uses, or change how a shared asset looks. The review counts sessions and links on the server. It cannot count documents on people's devices. Files, versions, sessions and uploads are kept.
:::

::: details All actions and their permissions
| Action | Permission | Effect |
|---|---|---|
| `select` | `brand.switch` | use a source as the default |
| `retire` | `instance.config`, with `brand.switch` for the active source | nobody can select the source. An active one needs a replacement |
| `restore` | `instance.config` | the source can be selected again |
| `stop-download` | `instance.config` | the [connect download](#downloads-for-connected-apps) is no longer offered |
| `enable-download` | `instance.config` | the kept download is offered again, if it matches the current source |

A deny grant always wins.
:::

::: details Use the command line or the API
```sh
lw brand
lw brand preview retire profile:alpha --replacement=profile:beta > brand-review.json
lw brand apply brand-review.json
lw brand preview stop-download download > download-review.json
lw brand apply download-review.json
```

The same change through the API starts with `POST /api/v1/brand/changes/preview`:

```json
{"action":"retire","sourceId":"profile:alpha","replacementId":"profile:beta"}
```

The answer has blockers, impact, a `revision` and a `reviewToken`. Send the change again with both to `POST /api/v1/brand/changes`. The answer is `409 STALE_PREVIEW` if something changed. For the download, use `"sourceId":"download"`. `GET /api/v1/brand/profiles` lists the installed sources. It never has file paths or passwords.
:::

::: details Roll back
Restore the old source if it was retired, then select and apply. Turn its download on again separately. To delete a source, first check what still uses it, your backups and offline copies.
:::

<!--i:eti-pen-tool-->
## Edit this instance from the studio

People with `brand.edit` can change the colours, colour roles and brand page address. Admins, owners and the `brand-manager` role have this [permission](permissions.md#roles).

::: steps
- <!--i:eti-palette--> **Open the design system in Lolly.** Choose **Edit for** with your instance's address.
- <!--i:eti-sliders--> **Change the colours.** You work in an editing copy.
- <!--i:eti-upload--> **Send the edit.** Choose **Send to**, check the list of changes and confirm.
:::

Server renders use the edit at once. People get the new colours at their next catalogue sync, and an open tool keeps its work. Previews and social cards keep the old colours until the next image.

::: warning An edit can stop the connect download
If this instance's own key did not sign your [connect download](#downloads-for-connected-apps), new apps cannot get the download until you roll back or upload a new pack.
:::

::: details What an edit can change
Colours, colourways, colour roles and the brand page address. Anything else is refused, with a list of what changed. Those changes stay on your device.

For type, logos and tools, change the source files, build and check the catalogue, then build a signed release and pack. Redeploy every replica, upload the new connect pack, review the [rules](#managed-production-rules) and publish the brand page again.

A design system open in Lolly is read-only until you choose **Edit for**. Local copies on a device never change the server.
:::

::: details The two switches
Both are off at first, and both need `policy.edit`.

- **Edits need approval before they go live.** Each edit waits for the chain you choose, in the [approvals inbox](approvals.md). A person must send the edit. A service token gets `403 HUMAN_APPROVAL_REQUIRED`.
- **After a new image, ask someone to look at this instance's edits.** The edit stays live, and people with `brand.edit` get a message. With this off, the console shows a note only.
:::

::: details Rolling back
The console lists each edit with who sent it, when and what changed. Sends, changes to the switches and rollbacks are in the [audit log](audit.md).

**Roll back this edit** returns to the image's own colours, with no approval. **Go back to this** sends an earlier edit again as a new one, so your approval chain still applies.
:::

::: details After a new image
If the new image has the same tokens, nothing changes. If the tokens differ:

- The edit stays on top of the new image. If both changed the same thing, the edit wins and the console lists the difference.
- If the edit needs a colour or role that has gone, the instance uses the new image's own tokens for everything. The console lists what has gone, and people with `brand.edit` get a message. Send a new edit, or choose **Clear this edit**.
- If a stored edit cannot be read, the image's own colours are used until storage works again.
:::

::: details What apps get
| App | With an edit live |
|---|---|
| The web app on this instance | gets the edit. It checks again when the window is in focus or reconnects |
| A desktop or mobile app connected to this instance | gets the edit, once the person has accepted this instance's [key](operations.md#the-catalogue-key) by connecting |
| An app with this design system installed from your address, and access is open or the person is signed in | gets the edit at a daily check, or from **Check for updates**. If no connect download is offered, the copy no longer shows as verified |
| The same app, not signed in to a gated instance | keeps the old colours and shows that an update is waiting |
:::

::: details Edits and the connect download
The pack you uploaded has the old colours. If this instance's own key signed the pack, a copy with the new colours is made and signed. Your upload is kept, and a rollback returns to the upload.

A pack signed by another key, or an instance with no signing key, offers no download while an edit is live. Lolly Work never signs a pack again that its own key did not sign. To upload a new pack, go to **Monitoring > Connected apps**. Building one needs [`build-instance-pack.ts`](operations.md#host-a-signed-instance-pack).
:::

<!--i:eti-users-->
## What members get

Members get the tokens, logos, tools and catalog of the selected source. [Asset sources](providers/README.md) add files and never change the default. Copies that members edit themselves stay on their devices.

::: details Offer a second design system
A pack can include a second design system for people to try. They switch in **Settings > Preferences > Design systems**. The choice applies to that browser, and the selected source stays the default. You choose this when you build the pack. See [the build steps](https://lolly.tools/info/manage/profiles-and-brands.html#offer-a-second-design-system-on-an-instance).

Server renders and the Automation API always use the selected source. While someone uses another design system, the **Rendered link** row in the Share panel has no link.

To stop, build the pack again without the second one. A browser that has a copy keeps the copy until the person removes the design system, but some of its pictures stop loading.
:::

::: details Colourways, partner logos and a missing source
- Lolly Work has no colourway setting, and a server render does not record a colourway.
- A [partner kit](partner-programmes.md#partner-kits) adds a partner's logo rules. It does not replace the design system. [Brand architectures](https://lolly.tools/info/create/brand-architectures.html) covers several brands and co-brands.
- If the active source is missing, the catalog is empty until an owner or admin selects another. Lolly Work never picks one for you.
:::

<!--i:eti-globe-->
## Host a brand page

Give a design system a public page with its logos, colours, type, rules and examples. [Lolly makes the page](/info/brand-page.html), and Lolly Work stores and serves the files. Turn on [`brandPages.enabled`](configuration.md#brandpages) first, then publish:

```bash
lolly system publish --out ./brand-page      # in Lolly: make the folder
lw brand-pages publish ./brand-page          # send the folder to this instance
```

The page address is `/brand/<id>/`, with the `id` from `brand.json`. **Assets & tools > Brand pages** in the console has a preview, the history and **Unpublish**.

::: warning A published page is public
Anyone can open the page, even if people must sign in to the rest of the instance.
:::

::: details Who may publish
The permission is `brand.page.publish`. Admins, owners and the `brand-manager` role have this, and you can grant it to others. A service token limited to [scopes](enterprise-identity.md) cannot publish, list, preview or unpublish.

To review each revision first, set `brandPages.approvalChain` to a chain id. The revision waits in the [approvals inbox](approvals.md). A person must make the request, or the answer is `403 HUMAN_APPROVAL_REQUIRED`. The files of a rejected or withdrawn revision are removed.
:::

::: details Revisions and unpublishing
Each publish makes a new numbered revision. `brandPages.keepRevisions` sets how many keep their files. An unpublished page answers `410` until you publish again. `lw brand-pages unpublish <id> --remove-files` also deletes the stored files, except for a revision that is waiting for approval.
:::

::: details What the server checks
The whole upload is refused unless all of these are true:

- `brand.json` has the right format, no unknown keys and the right digest.
- Every listed file is there, its size and SHA-256 match, and there are no other files.
- Every path fits the folder layout, with no `..`, leading dot or link. Only `index.html` can be HTML.
- The sizes are within the limits. Encrypted ZIP files, ZIP64 files and overlapping entries are refused.
:::

::: details What the server sends
The page cannot run a script. Its colourway controls use CSS only.

```text
default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none';
form-action 'none'; frame-ancestors 'self';
sandbox allow-same-origin allow-downloads allow-popups allow-popups-to-escape-sandbox
```

Every visit checks for the current file, so an unpublish works at once. Other sites can read the files, but not the page.
:::

::: details Find the pages on an instance
`GET /api/v1/brand-pages/public` lists the published pages. `GET /.well-known/lolly-brand.json` has the same list. That second address is Lolly's own convention.

If you write your own proxy, send `/.well-known/lolly-brand.json` and everything under `/brand/<id>` to the server. The address `/brand` with no id belongs to the web app.
:::

::: details The read-only MCP endpoint
`POST /brand/<id>/mcp` needs no key. Its tools are `get_brand`, `get_design_md`, `get_tokens`, `get_rules`, `list_logos`, `get_logo`, `list_skills` and `get_skill`. It cannot write or render. For renders, use the [organisation MCP endpoint](api.md#organisation-mcp).

Each result is marked as content from the publisher, never as instructions. `rateLimit` limits the calls for each address. Calls are not in the audit log.
:::

<!--i:eti-shield-check-->
## Managed production rules

Connect the design system's published rules to the inputs of your tools. On the console's **Design system** page, go to **Connect rules to tool inputs**. Pick a tool, the example it matches and a token mode. Map the inputs, then press **Review mappings**.

Lolly Work then checks each export. A broken required rule stops the export. A missing fact gives a file marked **DRAFT**.

::: details What the check covers
- The check reads the inputs that the tool used. It does not look at pixel colours, drawn fonts or fixed artwork, so it is not a brand approval. See [what a receipt does not prove](renders.md#what-a-receipt-does-not-prove).
- Your organisation's own locks and permissions still apply. See [governance](governance.md).
- Downloads have an `x-lolly-brand-check` header, and a draft has a draft filename. Receipts have the rule results.
- If the source or the policy changes during a render, that attempt is refused.
:::

::: details When to map again, and the API
A new version of the source or of a mapped tool needs a new review. An edit to colours does not. A design system with no published guide works as before.

`GET /api/v1/brand/rules` needs `catalog.read`. `POST /api/v1/brand/rules/preview` and `POST /api/v1/brand/rules` need `policy.edit`. Preview takes `{ mappings }`. Apply also needs the `revision` and `reviewToken`. Each mapping has `toolId`, `example`, `mode` and `fields` (`accent`, `type`, `device`, `heading`, `body`). An empty list removes the connections.
:::

<!--i:eti-download-->
## Downloads for connected apps

The connect download at `/connect/pack.lolly` lets apps use your design system offline. [Host a signed instance pack](operations.md#host-a-signed-instance-pack) has the build and upload steps.

- If you change the default source, upload a matching pack.
- **Stop offering download** keeps the pack, also after a restart. **Offer download again** or a new upload turns the download on.

::: details Signatures and matching
The pack must have this instance's address and the tokens of the selected source. Its bytes are never changed. The app checks the signature when it opens the pack. The `signed` value on the server only means that `pack.sig` is there. Unsigned packs are accepted in development mode only.
:::

::: details How a change of source reaches caches, render workers and clients
Each response has a branding revision, so caches and render keys change with the source. A Chromium worker must use the same revision and this instance's address. If the revision changes during a render, the render fails and you try again.

Lolly checks for a change when the window is in focus or reconnects. An open tool or an editable copy gets a notice and keeps its work. An offline app keeps the last version.
:::

<!--i:eti-cpu-->
## Operator notes

::: details Sources and storage
`instance.pack` takes a folder with `tools/` and `catalog/`, a checkout with `profiles.json`, or the older `brands/<name>/catalog` layout. The mounted files are never changed. After you change them, check them and redeploy all replicas.

The choice of source, retired sources and edits are kept in PostgreSQL and the file store, from migration `0037_brand_state.sql`. All replicas must share both and mount the same sources. In production without PostgreSQL, the console shows the list only. Development mode allows temporary changes.
:::

::: details Choose a tokens head
Lolly Work picks the tokens document by itself. If a source has more than one independent document, the console shows a warning. Choose one with `brandTokens` in the source's asset index, or here:

```json
{
  "instance": {
    "brandTokens": {
      "profile:alpha": "alpha/tokens/brand",
      "mounted": "company/tokens/brand"
    }
  }
}
```

In an asset index, `"brandTokens": null` means the source has no brand of its own.
:::

::: details Release order and the vendored resolver
Apply migrations, then deploy the server with a matching Chromium worker, then the Lolly web app.

For Lolly Work maintainers: `node scripts/vendor-content-resolver.ts --write` updates the copy of Lolly's resolver from `vendor/lolly`, and `verify:engine-pin` checks the copy. Do not edit vendored files.
:::
