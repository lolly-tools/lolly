# Brandfolder integration with Lolly (kind: `brandfolder`)

Connect Brandfolder to make approved assets available in Lolly tools. Work reads current attachments from Brandfolder when someone opens a file.

<!--i:eti-file-->
## Deployment evidence

A read-only check of the v4 asset list on 8 December 2026 confirmed both availability field names and found populated start dates. Every returned end date was null. See [SUSE’s adoption report](/info/suse-brandfolder.html) for the deployment history.

<!--i:eti-checklist-->
## Onboarding

Connect Brandfolder to Lolly Work with a Brandfolder ID and API key. Choose the sections and groups for one production task, then [connect the source](README.md#connect-a-source-in-four-steps). Before enabling access, follow the [tenant check](tenant-check.md) with a multi-attachment asset and a file with a known expiry.

<!--i:eti-clipboard-->
## What you need from Brandfolder

- **A Brandfolder API key**, from *My Profile > Integrations > API key*.
- **The Brandfolder id**: the `…/brandfolders/<id>` part of the admin URL, or from the v4 API.

::: warning An admin key can read the whole Brandfolder
Use the source’s exposure settings to limit which files each group sees.
:::

<!--i:eti-lock-->
## Credential format

A single bearer token string: the API key itself.

```bash
lw providers credential acme-bf     # prompts; never argv, never shell history
```

<!--i:eti-code-->
## instance.json / `lw providers add`

```json
{
  "id": "acme-bf",
  "kind": "brandfolder",
  "label": "Acme Brandfolder",
  "options": { "brandfolderId": "tc3wvjm7jnpppp62k57qhrp" },
  "exposure": { "groups": ["marketing"], "requireApproved": true, "tier": "reference" }
}
```

- `options.brandfolderId` (required) is the Brandfolder id. `options.baseUrl` is for tests only.
- `exposure.requireApproved: true` federates only assets Brandfolder marks **approved**.
- Brandfolder's `availability_start` and `availability_end` import as an
  [availability window](../catalog.md#imported-availability-windows) with no mapping. A null value leaves that side of the window open.

<!--i:eti-shield-check-->
## Verify

To verify the Brandfolder connection, run a preview. Look for `health ok - brandfolder` and a sample of files from the first page.

```bash
lw providers preview  --kind brandfolder --options '{"brandfolderId":"…"}'   # dry run, nothing stored
lw providers health acme-bf
```

If the sample is empty, check the exposure exclusion count and any listing error before changing approval settings. A 401 or 403 from Brandfolder calls for checking the key and its access to this library.

<!--i:eti-info-->
## Notes / limits

- **Signed, short-lived file links.** Lolly Work fetches each storage or thumbnail link again on every
  request and streams the file. No upstream link is stored, and fetches are pinned to the
  `brandfolder.com` and `bfldr.com` hosts.
- **Several files per asset.** An asset with several attachments appears as one asset with a
  file count. The preview and picker show each file's name, format, dimensions and size, and a
  chosen file keeps its own identity in the document, even when two files share an extension.
  Attachment previews use Brandfolder's thumbnail and never download the original instead. An
  attachment must still belong to the visible asset before it can be read.
- **Current variations, not history.** These are the asset's current files, not a revision
  timeline. Other DAM sources that expose several formats or renditions use the same file
  choice; historical revisions are a separate capability.

<!--i:eti-folder-move-->
## Off-boarding

Compare every attachment of a multi-file asset with a direct Brandfolder download. Export any history, rights evidence and metadata your mapping leaves behind. Follow [Leave a DAM](../offboarding.md) to materialize files, check drift and cut over.
