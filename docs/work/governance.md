# Policy and governance

Decide which parts of a tool people can change. For example, sales can change the headline, and the logo stays
locked.

![The Tools page: each tool with its groups, governed inputs and watermark](shots/tool-policy.svg)

::: steps
- <!--i:eti-sliders--> **Open a tool.** In the console, open **Tools** and choose **Edit**.
- <!--i:eti-lock--> **Add a rule.** Press **Govern** beside an input. Choose the groups and the access.
- <!--i:eti-circle-check--> **Save policy.** Connected apps get the change at their next check.
- <!--i:eti-eye--> **Preview.** Press **Preview what a group sees**.
:::

You need `policy.edit`, which admins have. [Grant the permission](permissions.md#grants) to let a brand team edit
policy. Each save is in the audit log, and the tool's own `tool.json` never changes.

<a id="tool-overlays"></a>

<!--i:eti-lock-->
## Per-input access

Each input of a tool can have its own rules. Open a piece to see its inputs.

::: try pull-quote studio-door-sign arrival-donut
:::

| Access | What the person gets |
|---|---|
| `editable` | a normal input. This is the default |
| `choice` | only the choices you list |
| `locked` | your value, which they cannot change |
| `hidden` | no input at all |

::: figure work-governance-rule-order
The first rule that matches the person applies
:::

The server checks each render too, so a request cannot get past a lock.

::: details Rules as JSON
Save the policy with `PUT /api/v1/policy/overlays/:toolId`. In `inputAccess`, the key is an input id, or `*` for
every input without its own rules.

```json
"inputAccess": {
  "logo": [
    { "groups": ["brand-team"], "level": "editable" },
    { "groups": ["*"], "level": "locked", "value": "lolly/logo/primary" }
  ],
  "discount": [
    { "groups": ["sales-managers"], "level": "editable" },
    { "groups": ["*"], "level": "hidden" }
  ]
}
```
:::

::: details Rules for partners and guests
**Partners.** Order never decides. A rule for the company comes before its programme's rule, and a programme or
company rule comes before a rule for everyone. Across programmes, the stricter rule wins ([input rules for
partners](partner-programmes.md#input-rules-for-partners)). An input can also take the company's own logo or contact
line under **Takes from the company** ([company details in
templates](partner-programmes.md#company-details-in-templates)).

**Guests.** Any rule on an input locks that input for guests ([guest write
authority](permissions.md#guest-write-authority)).
:::

::: details Policy names, reasons and refusals
A locked input shows its value in Lolly, with no text about the rule. Give the policy a `name` and a rule a
`reason` to explain the rule to administrators and agents. The console shows both, and so does a refusal:

`{ "error": { "code": "INPUT_LOCKED", "input": "bg", "by": "...", "reason": "..." } }`

A refusal is a `422` with `INPUT_LOCKED`, `INPUT_HIDDEN` or `INPUT_NOT_ALLOWED`. An [open
link](sharing.md#signed-links) follows the same rules.
:::

::: details Using the policy editor
- **Move up** and **Move down** change the order. A new rule goes above the first rule for everyone, and the
  editor warns when an earlier rule covers the same groups.
- To remove a rule, press **Remove**. A rule with no groups cannot be saved.
- A preset that you clear locks the input to an empty value.
- For choices or group names with commas, enter a JSON array, such as `["Sales, EMEA", "brand"]`.
- Closing with unsaved changes offers **Keep editing** or **Discard changes**. A failed save keeps your draft.
- Two administrators can overwrite each other's changes to one tool, because each save replaces the whole policy.
:::

<!--i:eti-eye-->
## Visibility

Under **Visible to groups**, choose who can see a tool. Leave the field empty for everyone. Other people do not get
the tool in Lolly at all.

A `tool.use` grant works on the same list. A deny removes the tool for a group, and an allow adds the tool for
someone outside the groups ([explicit allow and the role
default](permissions.md#explicit-allow-and-the-role-default)). In JSON the key is
`"visibility": { "groups": ["brand-team", "marketing"] }`.

<!--i:eti-watermark-->
## A watermark that follows approval

Set **Watermark** to **Until approved**, and choose an **Approval chain for exports**. Server renders then have a
PREVIEW pattern until someone approves an [export review](approvals.md) for the same tool version, format and
inputs. The next render has no pattern, on share links too.

::: warning Choose a chain as well
Without a chain nobody can approve the tool, so its renders stay marked. The console warns you.
:::

::: details What the watermark covers
- The rule covers renders that Lolly Work makes. Exports on a person's own device follow **Approval chain for
  exports** and the `export.download` permission.
- The mark is a preview signal and does not protect a file. The match uses the input values that the app sends, and
  a member could send values that do not match the file.
- A different value, tool version or format needs its own approval.
- The answer has an `x-lolly-watermark` header, `Marked until approved` or `Approved, not marked`. Browsers and
  shared caches do not store these renders. A render job's receipt has the approval id.
- Older versions stored `until-approved` without applying the rule. After an upgrade, those tools start to show
  PREVIEW.
:::

<!--i:eti-file-->
## The enforce block

The `enforce` part of a policy has the rules for a tool's files:

| Key | What it does |
|---|---|
| `formats` | limits the output formats, for example `["svg","png"]` |
| `watermark` | `always`, `never` or `until-approved`. With no rule, renders have no mark |
| `escalation` | the [approval chain](approvals.md#review-an-exported-file) for the tool's exports |
| `approvalCovers` | `file`, or `template-variants` to approve [every variant of a template](partner-approvals.md#one-approval-for-a-template-s-variants) at once |
| `defaults` | starting values for groups |
| `c2pa` | `org-identity` or `off`, from the release after %work{version} |

::: details Notes on escalation, defaults and c2pa
- **`escalation`.** The chain must exist, or the save answers `400 CHAIN_NOT_BOUND`. Deny a group
  `export.download` to send its exports through review.
- **`defaults`.** The form is `[{ groups, values }]`. New work starts from the values for the person's groups, and
  the most specific group wins. A template's own values and the person's own entries come first. Defaults saved in
  the older flat form do not apply until you save them again. The editor marks them.
- **`c2pa`.** With `org-identity`, a server render without your organisation's Content Credential is refused
  (`CREDENTIAL_REQUIRED`). With `off`, this tool's files are not signed. With no rule, files are signed when the
  instance has a [signing identity](c2pa.md). Release %work{version} refuses this key.
:::

<!--i:eti-flask-->
## Feature flags

Turn a Lolly feature on or off for everyone, or for one group. Open **Settings**, then **Feature flags**.

- **Default state** is what people get until they choose for themselves.
- **User toggle** shows or hides the switch in their profile.

| Flag | Default | What it turns on |
|---|---|---|
| `neurospicy` | on | a calmer interface with optional focus music |
| `jelly-effects` | on | a soft squish on buttons |
| `private-collab` | on | editing together from device to device |
| `nearby-discovery` | on | finding nearby Lolly devices, in the native apps |
| `colourway-asset-treatments` | on | colour choices for icons and photos |
| `strip-upload-metadata` | off | removing EXIF and GPS from uploaded images. Content Credentials stay |
| `export-preflight` | off | print checks in the export panel |

<a id="group-rules"></a>

To let one team try a feature, set the flag to off and hidden for everyone. Then press **Add group rule** and set
the flag to on and shown for that team.

To allow editing together through Lolly Work only, set `private-collab` to off and hidden. **Managed AI** has its
own switch and no group rules ([AI policy](ai-policy.md)).

::: details How group rules combine
- A rule for one of the person's groups comes before the setting for everyone.
- When several groups have rules, off wins over on, and hidden wins over shown.
- A group's name must match exactly, with the same capital letters. `*` is not a group.
- A flag can have 100 rules, one for each group.
:::

::: details Flags over the API
`GET /api/v1/policy/flags` and `PUT /api/v1/policy/flags/:flagId` need `policy.edit`. Send rules in `groups`, such
as `{ "group": "pilot", "default": "on", "visibility": "show" }`. Without `groups`, the saved rules stay.
`"groups": []` removes them all. A second rule for one group, or a rule on `ai`, answers `400`. Each save is
`policy.flag.edit` in the audit log.
:::

::: details Your own flag service
With `featureFlags.ofrep` in `instance.json`, your own OpenFeature (OFREP) service sets the default for the flags it
lists. The service gets only the person's groups and role. When it does not answer, the settings here apply. Apps
never contact the service, and the console shows its status in **Flag service**
([configuration](configuration.md#featureflags)).
:::

<!--i:eti-sparkles-->
## First-use experience

**Settings → First-use experience** sets the theme, the first tab, the featured tools and utilities, and a welcome
notice for people who are new to your workspace.

::: details Every first-use setting
- **Theme** (`theme`): `user`, or `default` or `locked` with `light`, `dark` or `brand`.
- **Starting view** (`defaultView`): `user`, or `default` or `locked` with `tools`, `utilities`, `assets` or
  `projects`.
- **Featured tools** (`featuredTools`): `pack`, `none`, or `custom` with up to 24 tool ids.
- **Featured utilities** (`featuredUtilities`): `default`, `none`, or `custom` with up to 24 ids or `view:*`
  destinations.
- **Welcome notice** (`welcome`): `default`, `none`, or `custom` with a title, text and a button.
- `user` leaves the choice to each person. `default` applies until they choose. `locked` keeps your setting.
- A title can have 120 characters and the text 600. The button's `ctaHref` is a path that starts with `/`, a hash
  route or an HTTPS address.
- People never see a featured tool that their groups cannot use.
- The API is `GET` and `PUT /api/v1/policy/first-experience`, with `policy.edit`. Each save is
  `policy.first-experience.edit` in the audit log.
:::

<!--i:eti-palette-->
## Design systems and injectables

- **Settings → Design system** chooses the design system that people use, and connects its rules to tool inputs. The
  locks on this page still apply ([Design-system
  administration](design-system-administration.md#managed-production-rules)).
- **Settings → App additions** adds assets and tools to people's apps. You need `catalog.injectable.manage`.

::: details Profile governance
Your identity provider can fill a person's first name, last name, email and title. `claimMap` chooses the claims.
Those fields have a padlock in the person's profile, and the person can edit all the others.
:::

<!--i:eti-code-->
## Policy-as-code

Export the whole policy as one document, keep it in version control and apply it to another instance:

```bash
lw export --out governance.json
# Show the changes, then apply them
lw apply governance.json --dry-run
lw apply governance.json
# Also delete what the document leaves out
lw apply governance.json --prune
```

::: warning `--prune` deletes what the document leaves out
Run `lw apply governance.json --dry-run --prune` first and read the deletes. A catalog provider is deleted only
while it is turned off.
:::

::: details What the document has, and what it refuses
- The document has grants, tool policies, approval chains, feature flags with their group rules, first-use settings,
  catalog field definitions (`catalogFields`), hidden tags (`tagRules`) and catalog provider settings.
- It never has credentials, a provider's on switch or the values filed under catalog fields.
- Only an owner can apply a document that changes a grant for an owner-only action (`403 OWNER_ONLY_ACTION`). See
  [the escalation guard](permissions.md#the-escalation-guard).
- Settings that `instance.json` manages answer `409 CONFIG_MANAGED`. Edit that file and redeploy.
- Removing a catalog field hides its values. They come back when the field does.
- The API is `GET /api/v1/config/export` and `POST /api/v1/config/apply`, with `?dryRun=1` for a trial. Equal policies
  give the same document hash.
:::

::: details Seeding at boot
```bash
LW_SEED_CONFIG=./governance.json npm start
```

The server applies the document each time it starts, so a new deployment has your policy from the first start. The
file can include owner-only grants, because whoever sets it already has access to the server. Seeding never turns on
a provider or stores a credential.
:::

<a id="related"></a>
