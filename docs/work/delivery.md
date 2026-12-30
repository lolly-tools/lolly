# Organisation delivery destinations

Let people send a finished file from Lolly to your organisation's storage, DAM, website or social channels. The passwords stay on your server.

::: try doors-post radio-clip festival-poster
:::

<!--i:eti-sliders-->
## Configure a destination

::: steps
- <!--i:eti-lock--> **Make a write credential.** Use one for this destination only, limited to its bucket, folder or section.
- <!--i:eti-file--> **Add the destination.** The setting is `delivery.destinations` in the [instance configuration](configuration.md#delivery).
- <!--i:eti-refresh--> **Set the secret and redeploy.** The secret goes in the environment variable from `credentialRef`.
- <!--i:eti-external-link--> **Send a file.** The destination appears under **Send to** in the export panel.
:::

This example sends to a bucket on S3-compatible storage:

```json
"delivery": {
  "destinations": [{
    "id": "campaign-archive",
    "kind": "s3",
    "label": "Campaign archive",
    "credentialRef": "LW_DESTINATION_CAMPAIGN_ARCHIVE",
    "enabled": true,
    "groups": ["marketing", "brand"],
    "formats": ["svg", "png", "jpg", "pdf"],
    "options": {
      "endpoint": "https://minio.example.org",
      "bucket": "approved-output",
      "prefix": "campaigns"
    }
  }]
}
```

```bash
LW_DESTINATION_CAMPAIGN_ARCHIVE='<accessKeyId>:<secretAccessKey>'
```

Nothing is sent until you add a destination, and a person chooses each send. Files over 64 MiB are refused unless you change `delivery.maxBytes`.

::: warning Do not reuse another credential
Keep it separate from the credential of an asset source, the instance's own file storage and your release keys.
:::

<!--i:eti-grid-->
## Pick an adapter

| `kind` | Sends to |
|---|---|
| `s3` | Ceph RGW, MinIO, Garage, AWS S3 and other S3-compatible storage |
| `webdav` | Nextcloud, ownCloud and other WebDAV folders |
| `https` | your own publishing service |
| `brandfolder`, `cloudinary`, `optimizely-cmp` | a DAM |
| `git-pr` | a pull request on GitHub or a merge request on GitLab |
| [Social channels](#publish-to-social-channels) | Mastodon, PeerTube, Instagram, YouTube, LinkedIn and more |

[Configuration](configuration.md#delivery) lists the options and the credential format for each one. Test each destination with a test folder on your own account first.

::: details How each adapter checks and undoes a send
| Adapter | Check after sending | To undo |
|---|---|---|
| `s3` | size | delete the object in your storage |
| `webdav` | size and SHA-256 | delete the file in the folder |
| `https` | the SHA-256 that the receiver returns, if any | use the receiver's own controls |
| `brandfolder`, `cloudinary` | the original is read back and its SHA-256 compared | delete the asset in the DAM |
| `optimizely-cmp` | the asset is created, with its task link if you set one | delete the asset in the CMP |
| `git-pr` | the commit, branch and `prUrl` are recorded | close the request and delete the branch |
| social channels | the post id, and its address where there is one | delete the post on the platform |

Lolly Work never deletes, replaces or moves a file at a destination, except that a retry to S3 or WebDAV writes over its own file. Redirects are refused by `s3`, `webdav` and `https`.
:::

::: details Configure a fixed S3 destination
The example above is complete. Leave out `endpoint` to use AWS. Set `publicBaseUrl` only if the bucket is public: the receipt then has a public address, and a long random address does not protect the file.
:::

::: details Configure a fixed WebDAV destination
```json
{
  "id": "team-files", "kind": "webdav", "label": "Approved team files",
  "credentialRef": "LW_DESTINATION_TEAM_FILES", "enabled": true,
  "groups": ["brand"], "formats": ["svg", "png", "pdf"],
  "options": { "url": "https://cloud.example/remote.php/dav/files/team/outgoing", "prefix": "approved" }
}
```

The folder and the `prefix` subfolder must exist already. The secret is `<username>:<app-password>` or `bearer:<token>`. For Nextcloud, use an app password that you can revoke.
:::

::: details Configure a signed-HTTPS destination
```json
{
  "id": "press-publisher", "kind": "https", "label": "Press publisher",
  "credentialRef": "LW_DESTINATION_PRESS_PUBLISHER", "enabled": true,
  "groups": ["communications"], "formats": ["png", "jpg", "pdf"],
  "options": { "url": "https://publisher.example/lolly-delivery" }
}
```

The secret is a random HMAC key. Lolly Work sends the file as the request body with these headers: `x-lolly-delivery-id`, `x-lolly-format`, `x-lolly-name` (base64url), `x-lolly-content-sha256`, `x-lolly-timestamp` and `x-lolly-signature: v1=<hex-hmac-sha256>`. The signature covers this text:

```text
lolly-delivery-v1\n<timestamp>\n<delivery-id>\n<format>\n<base64url-name>\n<content-type>\n<size>\n<sha256>
```

Your receiver should refuse old timestamps and repeated delivery ids. It may answer with JSON of at most 64 KiB: `{ "id": "…", "url": "https://…", "sha256": "…" }`. The receipt records `transformation` as `none` when the digest matches, `provider-managed` when it differs and `unknown` without one.
:::

::: details Configure Brandfolder writes
Set `brandfolderId`, `sectionId`, `visibility`, `uploadOrigins` and `downloadOrigins`. Use a separate write token, even if Brandfolder is already an asset source.

- Give the exact HTTPS storage addresses that you see on your own account.
- `visibility` records the access setting that the Brandfolder already has. It does not change the setting.
- If the answer to a create request is lost, the delivery stops with an uncertain result. Look for the asset in Brandfolder before you send the file again.
- Assets are not added to a collection.

[Brandfolder Binary Upload](https://developers.smartsheet.com/api/brandfolder/openapi/binary_upload) describes the vendor's side.
:::

::: details Configure Cloudinary writes
Files are stored as authenticated **raw** originals, with no renditions and no public address. Set `cloudName`, `region` (`us`, `eu` or `ap`), `folderMode: "dynamic"`, `assetFolder` and `publicIdPrefix`. The secret is `{ "apiKey": "...", "apiSecret": "..." }`.

- Fixed-folder accounts are not supported.
- Keep the limit at 64 MiB or less, because files are not sent in parts.
- Only the delivery id and SHA-256 are added to the asset. No tags, notes or prompts are sent.
- Check your account's own processing settings. See the [Upload API](https://cloudinary.com/documentation/image_upload_api_reference) and [folder modes](https://cloudinary.com/documentation/folder_modes).
:::

::: details Configure Optimizely CMP writes
Set `folderId`, and add `taskId` to attach the file to a task or `labels` to label the asset. The secret is `{ "clientId": "...", "clientSecret": "..." }` or `bearer:<token>`. Upload addresses must be Optimizely's own, or be listed in `uploadOrigins`.
:::

::: details Configure Git pull-request delivery
```json
{
  "id": "site-assets-pr", "kind": "git-pr", "label": "Website assets PR",
  "credentialRef": "LW_DESTINATION_SITE_GIT", "enabled": true,
  "groups": ["marketing", "web"], "formats": ["svg", "png", "webp", "pdf"],
  "options": {
    "forge": "github", "repository": "acme/website", "baseBranch": "main",
    "pathPrefix": "public/campaigns", "branchPrefix": "lolly/delivery"
  }
}
```

For GitLab, set `forge` to `"gitlab"` with `repository` or `projectId`. Set `apiBaseUrl` for a self-hosted server. A retry uses the branch that was already pushed.
:::

<a id="configure-governed-social-media-destinations"></a>

<!--i:eti-megaphone-->
## Publish to social channels

A team can publish from one shared account without sharing its password. Personal accounts stay separate.

| `kind` | Takes | Before the first post |
|---|---|---|
| `mastodon` | images, `mp4`, `webm`, `mp3` | an access token. Pixelfed and GoToSocial work too |
| `peertube` | `mp4`, `webm` | an account on the server |
| `misskey` | images, `mp4`, `webm`, `mp3` | an access token |
| `lemmy` | images | an account on the server |
| `bluesky` | `png`, `jpg`, `webp`, up to 1 MB | an app password |
| `linkedin` | `png`, `jpg`, `gif`, `pdf`, `mp4` | the Community Management API for a company page |
| `instagram` | `jpg`, `mp4` | a professional account and Meta app review |
| `facebook` | images, `mp4` | a Page token, and Meta app review for other people's Pages |
| `threads` | `png`, `jpg`, `mp4` | a token and Meta app review |
| `youtube` | `mp4`, `webm` | the `youtube.upload` and `youtube.readonly` scopes. Google audits apps that need more than the default quota |
| `tiktok` | `mp4`, `webm`, `jpg`, `webp` | an app that TikTok has audited. Until then every post is private |
| `discord` | images, `mp4`, `webm`, `pdf` | a channel webhook |

::: details Example: a LinkedIn page with approval
```json
{
  "id": "linkedin-main", "kind": "linkedin", "label": "Company LinkedIn",
  "credentialRef": "LW_DESTINATION_LINKEDIN_MAIN", "enabled": true,
  "groups": ["marketing"], "formats": ["png", "jpg", "gif", "pdf"],
  "approvalChain": "social-signoff",
  "options": { "authorUrn": "urn:li:organization:123456", "visibility": "PUBLIC" }
}
```
:::

::: details Limits, labels and tokens
- **Long posts** are cut to the platform's limit.
- **AI label.** `aiGenerated` sets the platform's own label on Instagram, Threads, TikTok, YouTube and PeerTube.
- **Content warning.** `contentWarning` uses the platform's setting, or starts the text of the post where there is none.
- **Public address.** Instagram, Threads, Facebook video and TikTok photos fetch the file from Lolly Work, so `instance.baseUrl` must be a public HTTPS address.
- **Slow videos.** A video that is still processing stays `queued`. Lolly Work checks every 30 seconds and stops after two hours.
- **Changing tokens.** TikTok, Instagram and Threads replace a token when it is used. Set `LW_CREDENTIAL_SECRET` so the new one can be stored. TikTok does not work without this secret.
- **Right account.** TikTok and YouTube credentials must match `openId` or `channelId`.
:::

::: details See how a post did
Lolly Work reads the public totals of each post for 30 days: views, likes, comments, shares, saves and clicks, where the platform has them. They appear on the campaign calendar and in Batch. No names or audiences are kept. LinkedIn has totals for company pages only, with `rw_organization_admin`. To turn this off, set `delivery.results` to `false`.
:::

::: details Editorial sidecars, scheduled publishing and Content Calendar coordination
- **Words for the post.** Send title, copy, alt text, hashtags and links in the `x-lolly-editorial` header, as base64url JSON of at most 8 KiB. The fields are `title`, `postCopy`, `altText`, `ctaLabel`, `utmUrl`, `hashtags`, `aiGenerated`, `contentWarning`, `channel`, `publishAt`, `timezone` and `embargoUntil`. They are kept with the file's digest in a `lolly/release-packet-v1` record.
- **Scheduled sends.** Add `?deliverNotBefore=<ISO-8601>`. The file waits on the server and is sent at that time, with no browser open.
- **Calendar.** Batch has a calendar of the same posts. A change there updates the campaign, and the other way round. [Campaigns](automation-api.md#campaigns-and-inbound-triggers) has the routes and the `.ics` feed.
:::

<!--i:eti-upload-->
## What happens when you send

An export needs Lolly's Content Credential. Lolly Work records the file's SHA-256, keeps a private copy and sends exactly that copy.

::: figure work-delivery-lifecycle
A delivery waits for approval when its destination has a chain, then is queued, delivered or failed. A retry sends the same staged bytes again; a reject or a withdrawal ends the delivery.
:::

::: details Retries, history and expiry
- A retry sends the same copy. If the destination's settings have changed, the answer is `409 DESTINATION_CHANGED` and you start a new delivery. A new password does not count as a change.
- From the release after %work{version}, a delivery whose server stopped while sending becomes `unresolved` after ten minutes, and the sender is told. Check the destination, because the file may have arrived.
- From the same release, [`policy.retention.deliveryFileDays`](configuration.md#telemetry-activity-and-retention) deletes the copy after that many days. A retry then answers `410 DELIVERY_FILE_REMOVED`. The record stays.
- Each person sees their own deliveries. The audit log records `delivery.created`, `delivery.delivered` and `delivery.failed`, and never a credential.
- Creating and retrying count against the automation rate limit.
- If you remove a destination, new sends and retries stop. Files already sent stay where they are.
:::

::: details Optional human approval
Set `approvalChain` on the destination. The file is not sent until the last approval, and the answer is `202` with `state: "awaiting-approval"`.

The reviewer sees the picture, the words, the destination, the time and the file details, and can download the exact file. None of these can change during review. A rejected or withdrawn delivery is final (`rejected` or `cancelled`).

A script that approves must send back `deliveryReview.digest` as `deliveryDigest`, or it gets `409 DELIVERY_SUBJECT_CHANGED`. Service tokens cannot ask for a review. If the chain does not exist, the send is refused. [Approvals](approvals.md) covers chains.
:::

::: details Send a shared original
Set `projectFiles: true` on a DAM destination to let people send an original file from a shared project, from **Assets**. The file is checked against its digest and goes through your [scan hook](operations.md#pre-store-scan-hook-for-submissions), if you have one. The sender's access is checked again before the file leaves.

The original stays in the project. Its permissions and approvals are not copied to the DAM. Catalog assets are never sent, and service tokens cannot send originals.
:::

::: details Delivering an automation output
A script can send its own finished render without downloading the file:

```
POST /api/v1/renders/:id/deliveries     { "destinationId": "campaign-archive", "name": "Launch poster" }
POST /api/v1/jobs/:id/deliveries        the same, for a job
```

The token must own the render and have `delivery.create`. The file's digest and Content Credential are checked first. While a delivery uses the output, the job cannot be deleted (`409 JOB_OUTPUT_IN_USE`) and the file does not expire.
:::

::: details API example
```bash
curl -X POST \
  -H 'Cookie: lw_session=…' \
  -H 'Content-Type: image/png' \
  -H 'Idempotency-Key: campaign-42-poster-v1' \
  --data-binary @poster.png \
  'https://work.example.com/api/v1/destinations/campaign-archive/deliveries?name=Launch%20poster&format=png'
```

The [API reference](api.md#outbound-delivery) lists every route.
:::

<!--i:eti-user-check-->
## Who may send

Members can send to any destination their groups can see. The permission is `delivery.create`, and you can change it for one destination:

```bash
lw grants add group:contractors delivery.create 'destination:campaign-archive' --effect deny
```

A deny hides the destination and stops retries. An allow can add a person or token outside the destination's groups. People who lose the permission still see their own receipts. See [Roles and grants](permissions.md).

<!--i:eti-info-->
## Good to know

::: details How delivery differs from a source
A [source](providers/README.md) brings files into Lolly, and Lolly Work only reads there. A destination receives finished files. Each has its own settings and its own secret.

People can also connect their own destinations in the app. Those stay on their device, and Lolly Work cannot see, change or turn them off.
:::

::: details Check a destination against a live system
The S3 adapter has been checked against a live S3-compatible host. WebDAV and signed HTTPS have not been checked against a live system yet. The Lolly Work repository has a test for each, which you turn on with a switch:

| Test | Switch | Settings, after the switch name |
|---|---|---|
| `tests/s3-upcloud-canary.test.ts` | `LW_S3_CANARY=1` | `_ENDPOINT`, `_REGION`, `_BUCKET`, `_ACCESS_KEY`, `_SECRET_KEY` |
| `tests/webdav-delivery-canary.test.ts` | `LW_WEBDAV_CANARY=1` | `_URL`, `_CREDENTIAL`, optional `_PREFIX` |
| `tests/https-delivery-canary.test.ts` | `LW_HTTPS_CANARY=1` | `_URL`, `_SECRET`, `_CLEANUP_URL`, optional `_CLEANUP_CREDENTIAL` |

Each test sends a small text file and deletes the file afterwards, or fails with the id of anything left behind. Use a folder set aside for the test. `_CLEANUP_URL` is your receiver's own delete address, with `{id}` in place of the file's id.
:::

::: details Not built yet
Destinations can only be set up in the configuration file. There is no console page or CLI command for this.
:::
