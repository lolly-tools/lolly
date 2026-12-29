# Approvals

Ask someone to approve a file, an asset or a change before other people use the work. An approval chain sets who approves
and in which order.

::: try city-guangzhou doors-post beach-slide
:::

::: steps
- <!--i:eti-link--> **Make a chain.** In the console, open **Settings**, then **Approval chains**, and choose **New chain**.
- <!--i:eti-sliders--> **Give the chain to a tool.** Under **Tools**, choose **Edit** and set **Approval chain for exports**.
- <!--i:eti-file--> **Ask for a review.** In Lolly, press **Request approval** on the export bar.
- <!--i:eti-stamp--> **Decide.** A reviewer opens the file and chooses **Approve** or **Reject**.
- <!--i:eti-download--> **Get the file.** Press **Download approved file**.
:::

<!--i:eti-link-->
## Build a chain

::: figure work-approvals-chain
Each step finishes before the next one starts
:::

Each step has the groups that may approve and a rule for when the step is done:

| Rule | The step is done when |
|---|---|
| `any` | one person approves |
| `{ quorum: n }` | `n` different people approve |
| `all` | every person chosen in the request approves. With nobody chosen, one approval is enough |

A change to a chain applies to new requests. A request that is already open keeps the chain it started with.

::: details Edit chains in the console
**Approval chains** lets you add, move and remove steps, and shows how many reviewers each step has. You need
`policy.edit`. The count leaves out disabled accounts and you, because nobody can review their own work. A grant
for one subject or a later nomination can still change who is able to act.
:::

::: details Chains as JSON
```
GET /api/v1/chains
PUT /api/v1/chains/:id        # policy.edit
```

```json
{
  "id": "brand-review",
  "name": "Brand review",
  "version": 1,
  "steps": [
    { "name": "Design",   "approvers": { "groups": ["design-leads"] }, "rule": "any" },
    { "name": "Sign-off", "approvers": { "groups": ["sign-off"] },     "rule": { "quorum": 2 } }
  ],
  "onReject": "return-to-submitter"
}
```

A chain with no steps approves at once. [Policy-as-code](governance.md#policy-as-code) exports and imports chains.
:::

::: details Work that can go through a chain
- **Exports from a tool**, with `enforce.escalation` in the tool's policy.
- **Catalog submissions**, with `policy.submit.chain` ([catalog](catalog.md#submitting-an-asset)).
- **Brand pages**, with `brandPages.approvalChain` ([who may
  publish](design-system-administration.md#who-may-publish)).
- **Studio edits to the design system**, with **Edits need approval before they go live** ([the two
  switches](design-system-administration.md#the-two-switches)).
- **Partner programmes**: contact edits, kit changes and agents' requests ([Partner
  approvals](partner-approvals.md)).
- **Deliveries** to a destination with a chain ([delivery](delivery.md#optional-human-approval)).
- **Campaign slices**, with the chain sent in [the request](#review-a-campaign-slice).

Any other approval sets its `chainId` in the request.
:::

<a id="rules-the-engine-enforces"></a>

<a id="notification"></a>

<!--i:eti-users-->
## Who may act

A reviewer needs the `approval.act` permission and must belong to one of the step's groups. The `approver` role
has the permission. Give any other group a grant, for example on `chain:brand-review` ([Roles and
grants](permissions.md)).

- Nobody can approve their own request (`SEPARATION_OF_DUTIES`).
- No step can be skipped.
- Anyone in the step's groups may act. Choosing a person in the request only sends that person a notice.
- A reject ends the request. The requester makes a new one.

Requests appear in the reviewer's inbox in Lolly and on the console's **Approvals** page.

<!--i:eti-file-->
## Review an exported file

The reviewer sees the exact file, and the approved download is the same file. To send a group's exports through
review, deny the group `export.download`. Its members then see **Request approval** in place of **Download**.

::: note A review does not stop someone copying their screen
The file is made on the person's own device. The review guides the work and cannot block other copies.
:::

After you ask, the export bar shows **In review**, then **Download approved file**. If you change an input, the
format or the size, the button goes back to **Request approval**. **See request** still has the approved file.

::: details What the reviewer sees
The card shows the picture, the format, the size and the digest above **Approve** and **Reject**. **Approve** stays
off until the file has loaded and matches its digest. A PDF opens in a new tab, and you choose when to load a
large file. A reject needs a reason.

A request from an older app can have no file. The card then shows "No file is attached to this request." and
**Return for a preview**, which sends the request back.

In Lolly, **Review** in a notification opens the same file and buttons. The queue is there for anyone with
`export.request` or `approval.act`. A saved session shows **In review** or **Approved** on its card in Projects.
:::

::: details Getting and keeping the approved file
- The requester gets the file from the card, or with `lw approvals artifact <id> --out <file>`. A rejected or
  withdrawn request never gives out the file.
- **Add to project** puts the file in a project. It does not go to the organisation's catalog.
- `policy.approvalArtifacts` sets the largest file, the total stored and how long a file is kept
  ([configuration](configuration.md#files-and-uploads)). Withdrawing a request removes its file at once. The
  record and digest stay, and the file's address answers `410`.
:::

::: details Changes the export bar cannot see
The app compares the format, the width and the height. Marks, bleed, transparency and text handling are not on
the record, so changing one of them does not change the button. A PDF compares on format only.
:::

::: details Record the approval in the file
On a server with a [signing identity](c2pa.md), the request has **Record this approval in the file's Content
Credentials**, ticked. The approved file is then the reviewed file with a signed record added. The record has the
approval id, the date and the reviewed file's SHA-256, with the signer and signing time. It has no names, emails,
groups, comments or chain names. The artwork does not change.

- Untick the box for one request, or set `policy.approvalArtifacts.recordInCredentials` to `false` for everyone.
- `lw approvals artifact <id> --out <file> --reviewed` gets the file without the record.
- The card shows **recorded** only after Lolly Work has read the record back and checked the file.
- [Lolly Verify](/info/what-verify-checks.html#approval-and-intent-records),
  [Assets](/info/authoring-assets.html#approval-and-intent-in-details), `lolly validate`, the terminal app and
  `lolly_verify` show the record, and report a file that changed later.
:::

::: details Every reason the card can give
When the record is not written, the approved file is the reviewed file, and the card shows the reason:

- `opted-out`: the requester unticked the box.
- `not-offered`: the app or the instance did not offer the choice.
- `instance-off`: `recordInCredentials` is `false`.
- `no-signing-identity`: this server has no signing identity.
- `engine-unsupported`: this server's engine cannot write the record yet.
- `too-large`: the file is over 128 MiB.
- `no-route`: only PNG, JPEG, SVG and PDF can have the record.
- `no-credential`: the reviewed file has no Content Credentials to update.
- `write-failed`, `readback-failed` or `artwork-changed`: the update did not pass its checks. This includes a PDF
  with other attachments.
:::

::: details What the record contains
- The file's SHA-256, size, name, format and media type.
- The tool and its version on this instance.
- A digest of the input values. The values themselves are not stored. The digest is empty when the tool is not on
  this instance or the values were too large.
- The people who acted, and their decisions.

Asking for a review does not change the file, and Work adds no watermark. An experimental tool keeps its
usual mark.
:::

::: note Limits of an approval
- An approval records that a person approved this file. It does not show that the file meets a brand rule, a
  licence or a law.
- The input values come from the app that asked. They do not prove how the file was made.
- A changed file needs a new request, except for [variants of a published
  template](partner-approvals.md#one-approval-for-a-template-s-variants). [Sending the file](delivery.md) is a
  separate step.
:::

::: details Refusals, with their codes and statuses
- `403 ARTIFACT_NOT_RELEASED`: the requester asked for the file before approval.
- `409 ARTIFACT_NOT_LOADED`: the approval came without the token from the file's own response.
- `409 ARTIFACT_SUBJECT_CHANGED`: the action did not send the fingerprint of the file under review.
- `410 ARTIFACT_REMOVED`: the request no longer has its file.
- `422 ARTIFACT_FORMAT_MISMATCH`: the file's first bytes do not match its format.
- `413 APPROVAL_ARTIFACT_BUDGET`: the instance has no room for another file.
- `400 CHAIN_NOT_BOUND`: the tool's policy has a different chain.
:::

<!--i:eti-images-->
## Review a set of source files

A source review approves an exact set of original files for one purpose and one target. In Assets, the source
history asks for a review of one file. The API takes up to 32.

::: details Source review rules and API
`POST /api/v1/approvals` takes `subjectType: "source-review"` and a `sourceReview` with a `purpose`, a `target` and
the files. Each file has an `assetId`, a `version`, a `format`, a `sha256` and `representation: "original"`. Only
`inst/*` originals are accepted, up to 64 MiB for each file and 128 MiB in all.

- Lolly Work checks the bytes and freezes the purpose, the target and the files under one fingerprint. An action must
  send that `sourceFingerprint`.
- Changing a file, the purpose or the target needs a new review. A replaced file does not keep the approval.
- Someone who cannot see one of the files cannot see the review.
- The record shows whether a person or an agent made the request.
- The review does not admit a file to the catalog or approve a final delivery.
:::

<!--i:eti-calendar-->
## Review a campaign slice

A campaign edition has many files, for example one for each channel and language. Ask for one approval of a
slice, such as every file in German.

::: details Campaign slice rules and API
```
POST /api/v1/campaigns/:id/slices/approve
POST /api/v1/campaigns/:id/approvals          # the same action
```

- The slice is `pending`, then `approved` or `rejected`. The person who made the work or asked for the review
  cannot approve alone (`403 SEPARATION_OF_DUTIES`).
- A new edition keeps the decision while its files and copy are the same. When one changes, an approved slice
  becomes `stale` and needs a new review.
- Once a campaign has an `approvalChain` or any slice, every selected file needs an approved slice before
  delivery. Without one, the delivery answers `409 SLICE_APPROVAL_REQUIRED`.
- A delivery also checks each file's `embargoUntil` and `expiresAt`.
:::

<!--i:eti-code-->
## Raise and act

Use the API to make, decide or withdraw a request from your own software.

::: details Approval routes
```
POST /api/v1/approvals              # subjectType, subjectRef, title, chainId, nominees?
GET  /api/v1/approvals              # the requests you may see
GET  /api/v1/approvals/approvers    # who can approve a step
POST /api/v1/approvals/:id/act      # { action: 'approve' | 'reject', comment? }
POST /api/v1/approvals/:id/withdraw
GET  /api/v1/approvals/:id/artifact # the file under review
GET  /api/v1/approvals/:id/delivery-file # the file a waiting delivery would send
```

You can raise `asset`, `tool-change`, `config`, `guest-link`, `source-review` and `export-review`. The server raises
`delivery`, `campaign-slice`, `brand-page`, `brand-edit`, `company-profile` and `partner-kit`. The states are
`in_review`, `approved`, `rejected` and `withdrawn`.
:::

::: details Check the state of a request
`POST /api/v1/approvals/match` with `{ toolId, format, query }` gives the state for a tool, a format and a set of
inputs. The inputs are a URL-mode query, and Lolly Work does not keep them. A person must be signed in.

- `none`: no request that you may read covers this.
- `in_review`, `approved` or `rejected`: a request for these inputs has this state.
- `changed`: you have a request for this tool and format, with other inputs or an older tool version.

The answer also has `approvalId`, `fingerprint`, `title` and `decidedAt`.
:::

::: details Watermarking preview output
With `enforce.watermark: 'until-approved'` and a chain, server renders show the PREVIEW pattern until the same tool
version, format and inputs are approved. The file under review has no pattern. See [a watermark that follows
approval](governance.md#a-watermark-that-follows-approval).
:::

<a id="related"></a>
