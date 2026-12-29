# Lolly Work instance configuration

<a id="work-instance-configuration"></a>

A Lolly Work server takes its settings from three places. Knowing which one has a setting tells you
whether changing it needs a restart, and whether the value is safe to keep in version control.

::: figure work-configuration-layers
The file and the environment are read when the server starts; governance changes while it runs.
:::

- **`instance.json`** shapes the deployment: who can sign in, storage, limits and the render
  worker. Helm, Compose and the standalone server read `./instance.json`, or the path in
  `LW_CONFIG`, when the server starts. Edit the file and restart; on Helm, update the ConfigMap
  and roll the pods. The serverless function entrypoint reads the whole configuration from the
  `LW_CONFIG_JSON` string instead ([environment variables](#serverless-entrypoint)).
- **Environment variables** hold every secret: session and link keys, provider credentials,
  mail, webhook and signing keys. Secrets are never in the configuration file, so the file is
  safe to keep in version control.
- **Governance** holds what changes day to day: grants, tool overlays, approval chains, feature
  flags and provider exposure. Change it live in the console, or export and apply it as a
  document; see [governance](governance.md).

![Feature-flag governance in the console: each flag's default state and whether people may change it](shots/feature-flags.svg)

Unset keys take the defaults on this page. `instance.example.json` in the Lolly Work repository is a
working starting point, and `server/src/config/instance.ts` is the authority. On a running
instance, the console's **Limits and quotas** tab, and `GET /api/v1/limits` (`policy.edit`), list
each limit the instance enforces with its value and its source: configuration, environment or a
built-in default.

## A starting file

A production instance needs a handful of keys, and the rest can keep their defaults:

```json
{
  "deployment": { "mode": "production" },
  "instance": {
    "name": "Example Studio",
    "baseUrl": "https://work.example.com",
    "pack": "/srv/lolly-work/pack",
    "catalogPublicationGeneration": 1
  },
  "idp": {
    "issuer": "https://sso.example.com/realms/example",
    "clientId": "lolly-work",
    "displayName": "Example SSO"
  }
}
```

Set `DATABASE_URL`, `LW_SESSION_SECRET` and `LW_LINK_SECRET` in the environment (signing secrets
of at least 32 bytes), plus `LW_IDP_CLIENT_SECRET` if the identity provider issues one. Add
`idp.admission` to limit who may sign in: without it every verified sign-in is admitted, and
setup warns. Map `idp.roleGroups` too: setup also warns for each of owner, admin, approver and
author left unmapped, because a group with exactly that name at the identity provider would grant
the role.

Run `pnpm run check:setup` with the deployment's configuration and environment to read the same
local checks as startup. It exits 1 for failed production checks and 0 otherwise; a zero exit
does not turn `not-tested` integrations into acceptance evidence. It neither connects to the
database nor calls identity, renderer or asset providers. The owner console's
**Customer setup** page also checks the running store and pending migrations, and generates
deployment files for a staged owner cutover ([Customer setup](customer-setup.md)).

## `deployment`

| Key | Default | What it does |
|---|---|---|
| `mode` | `auto` | `production` enforces production checks regardless of NODE_ENV. `evaluation` permits memory storage and ephemeral secrets, including inside a production container. `auto` inherits production from NODE_ENV for existing installations. |
| `application` | `api` | `api` serves the console and API without requiring an employee shell. `web` requires a governed shellDir or external appUrl. A configured shellDir is checked in either profile. |
| `requireServerRendering` | `false` | Require every advertised tool to have at least one configured server format. Hooked and HTML-layout tools need a worker URL and secret. This checks configuration, not a successful worker render. |

::: note What production refuses
Production refuses memory storage, development login, open access, missing identity,
an unsafe public base URL, signing secrets shorter than 32 bytes, inconsistent worker
or signer configuration, and an incompatible active pack.
:::

Helm defaults to production; the evaluation overlay and example JSON select evaluation.

## `instance`

| Key | Default | What it does |
|---|---|---|
| `name` | `Lolly Work` | the deploy's display name, also called the workspace name: console rail, sign-in card, `/healthz`, `instanceName` in `/api/auth/config`, and the invite, refusal and request pages, notices and copied invite messages ("Ana invited you to Example Studio"). Use the name people already know |
| `baseUrl` | `http://localhost:8787` | the URL this deploy answers on. Drives OIDC redirect URIs and the `Secure` cookie flag - **must** match reality. Passkeys are offered only when this is HTTPS on a host name, or `http://localhost`; never on a bare IP address |
| `pack` | `./packs/demo` | the brand pack mount: catalog, tools, design tokens, fonts, logos. The default is the small demo pack committed at `packs/demo`; the server warns at boot if the path does not exist, and the catalog is empty until it does |
| `catalogPublicationGeneration` | *unset* | operator-provisioned, positive safe integer identifying an immutable mounted release; `0` and negative numbers are refused. Production requires a generation, supplied here or by a verified signed source envelope. Advance the number when changing an unsigned pack or its engine pin; never decrease a generation or reuse one for different bytes. |
| `catalogPublicKey` | *unset* | a public P-256 key as a JWK (`kty: "EC"`, `crv: "P-256"`, no private `d`) that verifies a mounted catalog's signed publication sequence |
| `shellDir` | *unset* | path to a built Lolly `shells/web/dist`. Set ⇒ the shell is served at `/` on one origin (session cookies work, the shell's `org/` governance seam activates) |
| `shellReleasePointer` | *unset* | `true` serves immutable shell releases instead of one dist: `shellDir/current.json` selects the current release under `shellDir/releases/`, and the previous and retained releases keep answering for clients still on them. Needs an absolute `shellDir` |
| `appUrl` | *unset* | where the Lolly app lives when it is *not* same-origin (a Vite dev server, a split deploy). The console sends "Open Lolly" and deep links to this address |
| `modelOrigin` | `https://lolli.li` | where the served shell's on-device models come from when the shell dist does not carry them. The public shell build does not: its model files live on the project's release host. A request for `/models/...` that `shellDir` cannot answer is passed to this exact origin, so the browser stays on one origin and an interrupted download resumes (Range, If-Range and the validators go through). `null` keeps every model request on this server, for a dist built with its models or a deployment that offers none. HTTPS only, without a path (a loopback `http://` origin is accepted for local testing) |
| `connectorOrigins` | *unset* | exact HTTPS origins (no paths, wildcards or credentials; at most 32) that the served shell's custom connectors may reach. Added to the shell's `connect-src` only; every other directive and header is unchanged. Use it where the ingress cannot replace response headers, for example a shared cluster with snippet annotations disabled. The shell build's `VITE_CONNECTOR_ORIGINS` must list the same origins, and each provider's CORS must allow the workspace origin |
| `brandTokens` | *unset* | map source IDs (`mounted` or `profile:<name>`) to explicit tokens asset IDs; required when a source has multiple independent heads |
| `connectPack` | *unset* | a `.lolly` instance pack to HOST from boot - a path relative to `pack` (or absolute). Seeded only before any durable branding decision, while no download is suppressed or hosted, so an ephemeral deploy offers `/connect/pack.lolly` without an owner ever uploading; an owner's own upload always wins, and a file naming a different instance base is refused loudly at seed time |
| `inviteNote` | *unset* | one plain-text line shown on the invite page and at the end of copied invite messages, such as which sign-in to use when an organisation blocks one. Trimmed, at most 240 characters, no line breaks; an empty line is the same as unset. See [invite links](invitations.md#invite-links) |
| `homeView` | *unset* | the view a signed-in member's Lolly opens on when they arrive at the bare address: `tools` (the tools gallery) or `projects` (their Projects). Unset means tools. A link to a tool, a team project or a view still opens where it points, and choosing Tools later still shows the tools. Sent to members' shells in `GET /api/v1/org-config` as `home`; a shell that predates the setting ignores `home` |
| `homeUrl` | *unset* | optional destination for the Home button and arrival at the bare address, overriding `homeView`. A root-relative URL such as `/#/p?team=project-id`, or an HTTPS URL for an organisation's own landing page. Credentials, protocol-relative URLs and executable schemes are refused. Explicit document and view links keep their destinations |

`pack` supports materialized trees, modern `profiles.json` roots and legacy brand layouts. Selection is kept in the Store; mounted files are never rewritten. See [Design-system administration](design-system-administration.md) for persistence requirements and explicit tokens selection.

The publication fence records both the generation and the mounted release digest. Startup
verifies this identity before `/readyz` succeeds; `/healthz` remains a liveness check.
The engine pin is normalized as canonical JSON in both source and bundled servers.
When upgrading a server that recorded the earlier raw-file pin identity, provision a
higher positive `catalogPublicationGeneration` for the reviewed release once. Keep the
existing fence and sequence history; deleting them would remove rollback protection.

**What production mode needs from a pack.** A positive generation, from one of two places: set
`catalogPublicationGeneration`, or mount a pack whose `catalog/tools/index.sig.json` has a
signed sequence and set `catalogPublicKey` to the key that verifies the signature. The demo pack in the
image is unsigned, so production with the demo pack needs `catalogPublicationGeneration: 1`.
Without either, `/readyz` answers `503` with `"catalog": "failed"` and the log says which
condition failed; restart after fixing the configuration.

Under a non-`open` access mode, a `shellDir` that is missing or predates the `org/`
governance module **stops boot**. `LW_ALLOW_STALE_SHELL=1` downgrades that refusal to a warning
in evaluation only; production still refuses the old shell.

## `idp`

| Key | Default | What it does |
|---|---|---|
| `issuer` | `""` | Exact OIDC issuer URL; see the supported profile in the enterprise identity guide |
| `clientId` | `""` | the client this deploy authenticates as |
| `displayName` | `""` | human name on the sign-in button ("Keycloak", "Company SSO", "ZITADEL"). Empty ⇒ "SSO" |
| `groupsClaim` | `groups` | the claim carrying group membership |
| `claimMap` | `given_name` / `family_name` / `email` / `title` | which claims fill firstname, lastname, email, title. `email_verified` vouches only for the `email` claim: a remapped email counts as verified only when it equals `email`, otherwise only under `emailVerification: trusted` |
| `roleGroups` | `{}` | exact groups for owner/admin/brand-manager/approver/author/member/viewer. Highest match wins; unmatched accounts are members. Omitted owner/admin/approver/author retain literal legacy names; omitted brand-manager/member/viewer have no mapping, so `brand-manager` is held only through this mapping ([roles](permissions.md#roles)). An explicit empty array disables that role mapping. Each group can appear once. Applies to IdP and local groups, including existing accounts after restart. |
| `additional` | `[]` | further IdPs beside the primary - each `{ id, kind?, issuer, clientId, displayName, groupsClaim?, claimMap?, clientSecretRef? }`. `kind` is `oidc` (default), `github` or `password`. A GitHub entry takes no `issuer`, needs `clientSecretRef`, refuses `scopes`, `authParams`, `hostedDomain` and `tenantId`, and accepts only `emailVerification: "claim"` (see the [GitHub recipe](identity-providers.md#github)). A `password` entry is described below. Unset claims inherit the primary's; the secret rides the env var `clientSecretRef` names; subs store namespaced `<id>:<sub>`. With several houses, plain `/api/auth/login` serves a chooser. Each entry may also set the per-IdP keys below (`hostedDomain`, `tenantId`, `emailVerification`, `scopes`, `authParams`); those are never inherited from the primary. See [more than one IdP](identity-providers.md#more-than-one-idp) |
| `admission` | absent | who may sign in, checked on every OIDC, GitHub, password and proxy sign-in before a user row is written: `{ emails?: string[], domains?: string[], invitations?: boolean (default true) }`. Absent = every verified sign-in is admitted (production setup warns). `{}` admits invitations only. Admission by email, domain or invitation needs a verified email (see `emailVerification`). See [who may sign in](identity.md#who-may-sign-in) |
| `linkedStandingDays` | `30` | whole days, 1-365. How long one sign-in's IdP groups, and the account's own sign-in's standing under `admission`, carry over to the person's other linked sign-ins. See [one person, several sign-ins](identity.md#one-person-several-sign-ins) |
| `bootstrapOwners` | `[]` | emails that get the owner group (first `roleGroups.owner` name, else `owner`) on first account creation once admitted with a verified email. The group remains in local membership until an owner removes the group. Audited as `auth.bootstrap-owner`. Each must be admitted by `admission.emails` or `admission.domains`; refused when `roleGroups.owner` is `[]` |
| `pending` | absent | up to eight provider names (each up to 80 characters) shown as disabled choices, such as **Company SSO (pending)**, on the sign-in and invitation pages. Adds no sign-in route. See [planned sign-ins](identity-providers.md#planned-sign-ins) |
| `hostedDomain` | absent | per IdP. Google Workspace domain: the `hd` claim must equal it (a mismatch or missing claim refuses), and it is sent as the `hd` authorization parameter |
| `tenantId` | absent | per IdP. Microsoft Entra directory id (GUID): the `tid` claim must equal this id |
| `emailVerification` | `claim` | per IdP. `claim`: email-based admission needs `email_verified: true`. `trusted`: every email this IdP sends counts as verified (tenant-pinned IdPs that omit the claim) |
| `linkByEmail` | primary: `true` under `claim`; additional: `false` | per IdP. Whether a sign-in from this IdP may join an existing person whose email matches. Additional providers require an explicit choice. Owner and admin accounts never join by email. The primary default requires a verified address; set `true` to link from a `trusted` IdP (refused unless that IdP has a `hostedDomain` or `tenantId` pin), or `false` to never link from this one |
| `scopes` | `["openid", "profile", "email"]` | per IdP. Requested scopes, a list or a space-separated string; must include `openid` |
| `authParams` | `{}` | per IdP. Extra authorization request parameters, allowlisted: `prompt`, `hd`, `domain_hint`, `login_hint`, `acr_values`. Any other key is refused; `hd` must equal `hostedDomain` when both are set |

::: details Advanced keys for each OIDC provider
These settings apply to each OIDC provider independently and are not inherited by `additional`
entries. GitHub and password entries refuse them. See
[Enterprise identity deployment](enterprise-identity.md) for registration, claim semantics,
acceptance checks and lifecycle procedures.

| Key | Default | What it does |
|---|---|---|
| `tokenEndpointAuthMethod` | `client_secret_post` with a secret, otherwise `none` | `client_secret_basic`, `client_secret_post` or `none`; must match provider registration and advertised metadata |
| `signingAlgorithm` | `RS256` | Exactly one of `RS256`, `ES256`, `PS256`; other algorithms are refused |
| `trustedAudiences` | absent | Explicit additional audience strings; the Lolly Work client must still be present and `azp`, when present, must match the Lolly Work client |
| `assurance.acrValues` | absent | Nonempty string list; returned `acr` must equal one entry |
| `assurance.amrValues` | absent | Nonempty string list; returned `amr` must include every entry |
| `assurance.maxAgeSeconds` | absent | Integer 0-86400; requires `auth_time` within this age, with sixty seconds of tolerance |
:::

::: note Gated access needs a sign-in
Gated access needs `idp.issuer`, `proxyAuth.enabled` or a `password` entry, or `dev.enabled`
for local work. The server refuses to start otherwise. See [identity](identity.md).
:::

### Email and password (`kind: "password"`)

For people who cannot use the instance's other sign-ins. Add one entry to `idp.additional`:

```json
{ "id": "email", "kind": "password", "label": "Email and password" }
```

| Key | Default | What it does |
|---|---|---|
| `id` | - | the slug in `/api/auth/login?idp=<id>`. `password` is reserved for this kind |
| `kind` | - | `password` |
| `label` | `Email and password` | the chooser button and the sign-in list in a person's Lolly Settings; `displayName` is accepted instead |
| `linkByEmail` | `false` | as for every `additional` entry, unset means no. `true` lets a password sign-in join the existing person who holds the same verified email. The other way round never happens: a password sign-in is stored unverified (an admin typed the address, no mailbox proved it), so no later sign-in through another provider joins an account by it |

- At most one `password` entry. It takes no `issuer`, `clientId`, `clientSecretRef`,
  `groupsClaim`, `claimMap`, `hostedDomain`, `tenantId`, `scopes` or `authParams`, and
  `emailVerification` can only be `claim`. It needs no secret, so setup counts it as complete.
- It can be the only sign-in: then no `issuer` is needed and `/api/auth/login` is the form
  itself. The first owner then gets a link from the operator: list them in `bootstrapOwners`
  and run `node scripts/password-link.ts --email <their address>` where the server runs (it
  needs the server's `LW_CONFIG`, `DATABASE_URL` and `LW_SESSION_SECRET`). During restricted
  evaluation (`dev.enabled` on), a dev-login admin can issue links instead, and the console's
  sign-in screen offers the dev sign-in beside the password form.
- Passwords are 12 to 256 characters and not the email address, stored as scrypt hashes
  (N 2^15, r 8, p 1). At most two hashes are computed at once and 32 wait; past that a sign-in
  gets `503` with `Retry-After` at once.
- The sign-in and link routes use the `auth` [rate-limit bucket](#ratelimit), per client IP, on
  top of the lockout. A browser that runs out gets a page saying to wait a minute.
- The forms are served with `Referrer-Policy: strict-origin`, not `no-referrer`: a form post
  from a `no-referrer` page has `Origin: null`, which the CSRF check refuses. A proxy in
  front must not replace that header on `/api/auth/`. The YunoHost package's nginx set
  `no-referrer` on `/api/` up to `1.2.0~ynh1`, which broke email and password sign-in,
  invitation joins and password-protected share links there; from `1.2.0~ynh2` it keeps the
  server's own policy.

How people get and reset a password, who may issue a link, the lockout and what each sign-in
checks are in [email and password](identity.md#email-and-password).

## `policy`

What members may do, how long things last and how much they may store. Lolly reads the limits it
needs from org-config.

### Access, sessions and AI

| Key | Default | What it does |
|---|---|---|
| `defaultAccessMode` | `gated` | `open` (anonymous catalog), `gated` (sign-in required), `per-tool` |
| `sessionTtlHours` | `12` | member session lifetime (token `exp` and cookie `Max-Age`); must be > 0 and ≤ 720 |
| `sessionMaxHours` | *unset* | the longest a session chain may run after the sign-in that started it, with sliding renewal on. Unset equals `sessionTtlHours`, which turns renewal off. When set it must be ≥ `sessionTtlHours` and ≤ 720. A session past half its TTL gets a fresh cookie on the next API write or poll of the session, org-config or inbox, never past `authAt + sessionMaxHours`. A device approved at `/activate`, and the browser kept signed in after removing a sign-in, continue the approving chain under the same cap; with renewal off that cap is `sessionTtlHours` from the sign-in, so a device approved late in a browser session gets only that session's remaining time. See [identity](identity.md#session-length-and-renewal) |
| `serviceTokens.allowLegacyUnbounded` | `true` | keep accepting service tokens minted before tokens had an expiry. New tokens always expire. Rotate those integrations, then set `false` |
| `ai.enabled` | `false` | approval ceiling for managed AI; the audited `ai` flag must also be explicitly On. See [managed AI](ai-policy.md). |
| `ai.capabilities` | `[]` | explicit capability list; required and nonempty when enabling AI. Unknown or duplicate capabilities are rejected. |

A shorter `sessionTtlHours` bounds token lifetime while a directory change has not yet reached
Lolly Work. With `sessionMaxHours` set, a cookie in use is renewed up to that cap, but each renewal
checks the account, its session epoch and admission again first, so a person who left the lists
stops at the end of their current cookie. Once Lolly Work receives a group or role change,
authorization uses the live record on each request. Disabling an account or bumping its session
epoch revokes existing member tokens on their next authenticated request. Token expiry does not
replace the offboarding integration.

### Invitations, requests and sharing

| Key | Default | What it does |
|---|---|---|
| `guestLinks.enabled` | `true` | whether guest-edit links may be minted at all |
| `guestLinks.maxTtlHours` | `168` | hard cap on any guest link's lifetime |
| `guestLinks.defaultTtlHours` | `72` | the default offered when minting |
| `invites.allow` | `admins` | who may invite **new** people, by email or with an [invite link](invitations.md#one-link-for-many-people), from inside Lolly or from the console and `lw invite`: `owners` (instance owners), `admins` (holders of `user.invite`: admins and owners by default) or `members` (any member not denied `user.invite`). Inviting through a project also needs manager on that project |
| `invites.domains` | `[]` | when not empty, a new address must be at one of these domains, also through an invite link (a leading `@` is dropped, matching is case-insensitive) |
| `invites.maxTtlHours` | `720` | how long an invitation made from a project stays open, and the longest an invite link lasts from someone without `user.invite`; at most 8784 (366 days) |
| `invites.projectRoles` | all four | which project roles may be given by invitation, role change or group grant: any of `viewer`, `commenter`, `editor`, `manager`. A commenter reads and comments but never changes artwork |
| `invites.passwordDomains` | `[]` | domains whose people usually sign in with email and password, the same rule as `domains`. When every address on a console or project invite is at one of them, "Can set a password" starts ticked, so the invite link also sets the password. It only suggests: the tick stays an admin's choice. See [setting a password from the link](invitations.md#setting-a-password-from-the-link) |
| `requests.project` | `true` | members may ask for access to a project or session link they cannot open, and viewers may ask to edit. See [asking for access](invitations.md#asking-for-access) |
| `requests.join` | `false` | a person who signed in but is not admitted may ask the admins to let them in, from the refusal page. Off by default, because it lets anyone who can sign in somewhere reach the admins. See [asking to join](invitations.md#asking-to-join) |
| `requests.ttlDays` | `14` | whole days, 1 to 60. How long a request stays open before it expires, with its notice |
| `requests.joinOpenMax` | `50` | whole number, 1 to 1000. The most requests to join and to use another account for an invitation that may be open at once across the instance; past it, new ones are held (the person sees the same page, nothing is stored) |
| `sharing.instance.enabled` | `true` | whether a project may be shared with everyone signed in to this instance (never guests or service tokens). `false` also stops shares made before the change |
| `sharing.instance.maxRole` | `commenter` | the highest role that audience may get: `viewer`, `commenter` or `editor`. Lowering it lowers existing shares too |
| `sharing.customGroups` | `true` | whether members may make their own groups (`group.create`) and share projects with them. These groups never count as directory groups for grants |
| `sharing.maxGrantDays` | *unset* | the longest end date a membership or group grant may carry, in whole days (1 to 3660). Unset means no limit |
| `nearby.enabled` | `true` | instance-mediated "nearby" presence: the `collab.nearby` capability bit and both `/api/v1/collab/nearby` routes. `false` keeps the whole surface dark fleet-wide |

`policy.invites` is optional; leaving it out keeps the defaults above. Unknown keys and values
outside the lists are refused at startup, here and in `policy.sharing` and `policy.ai`.

The tier and the domain list govern invitations, which let someone new sign in; sharing a project
with someone who already has an account needs manager on the project and an allowed role only.
The console does not edit this block (its configuration document covers grants, overlays, chains,
providers, flags and catalog fields), so change it in the configuration and redeploy. See
[invite policy](invitations.md#invite-policy).

```json
"policy": {
  "invites": { "allow": "members", "domains": ["example.com"], "maxTtlHours": 168, "projectRoles": ["viewer", "editor"] }
}
```

`policy.requests` is optional too, and unknown keys in it are refused at startup. Requests
answer to the same rules as inviting: an approver may only grant what they could grant
directly. This example turns join requests on, keeps the invitation lifetime at its 30-day
default, and suggests the password tick for `example.com` addresses:

```json
"instance": {
  "name": "Example Studio",
  "inviteNote": "If your organisation blocks Google sign-in, use GitHub or email and password."
},
"policy": {
  "invites": { "passwordDomains": ["example.com"] },
  "requests": { "join": true, "project": true, "ttlDays": 14, "joinOpenMax": 50 }
}
```

### Comments and versions

| Key | Default | What it does |
|---|---|---|
| `comments.enabled` | `true` | durable canvas review; `false` disables reading and writing comment threads without changing session access |
| `comments.mentions` | `true` | `@` mentions in comments and the `comment-people` list behind them; `false` stores no mentions and refuses that list. See [canvas comments](api.md#canvas-comments) |
| `comments.notices` | `true` | inbox notices for mentions and replies; `false` writes none and hides the ones already written (they are still removed at 30 days) |
| `comments.emailTitles` | `false` | name the document in mention email. Off, a private document's title is not sent to a mail provider. Mention email itself is a seam that is off in this release |
| `versions.maxBytes` | `1073741824` | bytes of saved-version content all documents together may hold (1 GiB); one document may hold at most 100 MiB. Over it the oldest automatic versions are removed first, then a named save or a restore answers `409 VERSION_SPACE`. See [data lifecycle](data-lifecycle.md#session-versions) |

### Files and uploads

| Key | Default | What it does |
|---|---|---|
| `projectFiles.enabled` | `true` | shared files inside team projects. They also need a durable store: on the memory store they are off whatever this says. See [shared files](team-projects.md#shared-files) |
| `projectFiles.maxFileBytes` | `26214400` | largest single file (25 MiB); at most `4294967296` (4 GiB, migration 0075). Over it: `413 PROJECT_FILE_TOO_LARGE` |
| `projectFiles.projectBudgetBytes` | `134217728` | bytes of files one project may hold (128 MiB). Over it: `413 PROJECT_FILE_BUDGET` |
| `projectFiles.instanceBudgetBytes` | `268435456` | bytes of files all projects together may hold (256 MiB). Over it: `413 INSTANCE_FILE_BUDGET` |
| `projectFiles.uploadTtlHours` | `24` | the longest an unfinished upload stays open; at most 720. It expires sooner, 15 minutes after its begin or its last accepted part. An expired upload counts toward no budget; once it is an hour past expiry it is removed at the next upload or retention run |
| `uploads.enabled` | `false` | scoped uploads: private, resumable uploads a person or a service token names by reference as a catalog submission original, an automation input or a [file reference](api.md#file-references). Off by default, and upgrading leaves them off; turning them on adds `uploads.instanceBudgetBytes` to what the blob store may hold (see below). See [resumable uploads](resumable-uploads.md) |
| `uploads.maxFileBytes` | `67108864` | largest single upload (64 MiB); at most `4294967296` (4 GiB). A catalog original is also capped at `submit.maxBytes`. Over it: `413 UPLOAD_TOO_LARGE` |
| `uploads.ownerBudgetBytes` | `134217728` | bytes one person or service token may hold in uploads that have not expired (128 MiB). Over it: `413 UPLOAD_BUDGET` |
| `uploads.instanceBudgetBytes` | `268435456` | bytes all owners together may hold (256 MiB). Over it: `413 INSTANCE_UPLOAD_BUDGET` |
| `uploads.uploadTtlHours` | `24` | the longest an unfinished upload stays open; at most 720. It expires sooner, 15 minutes after its begin or its last accepted part |
| `uploads.readyTtlHours` | `24` | how long a finished upload can be named after it finished; at most 720. A catalog submission removes its upload sooner |
| `uploads.fileTtlHours` | `168` | how long a finished file reference can be read and named after it finished (a week); at most 720. Its owner can delete it sooner |
| `approvalArtifacts.enabled` | `true` | whether an [approval request can carry its file](approvals.md#review-an-exported-file). Nothing is stored until a chain is bound to a tool and someone asks for a review. Off, shells send a request with the tool's id and no file |
| `approvalArtifacts.maxFileBytes` | `67108864` | largest file one request can carry (64 MiB); at most `536870912` (512 MiB). Over it: `413 UPLOAD_TOO_LARGE` |
| `approvalArtifacts.instanceBudgetBytes` | `1073741824` | bytes all stored request files may hold (1 GiB). Over it: `413 APPROVAL_ARTIFACT_BUDGET` |
| `approvalArtifacts.closedRetentionDays` | `30` | days a rejected request keeps its file; `0` keeps the file with the record. A withdrawn request's file goes at once |
| `approvalArtifacts.approvedRetentionDays` | `0` | days an approved request keeps its file; `0` keeps the file with the record |
| `approvalArtifacts.recordInCredentials` | `true` | whether a request may ask for its [approval to be recorded in the approved file's Content Credentials](approvals.md#review-an-exported-file). It also needs a signing identity. `false` leaves every approved file as reviewed |

Both blocks take whole numbers above zero, and the caps nest:
`maxFileBytes` no larger than `projectBudgetBytes` (or `ownerBudgetBytes`), and that no larger
than `instanceBudgetBytes`. Anything else is refused at startup. Budgets count finished files
and unfinished uploads that have not expired, each at its size plus 4096 bytes for its database
rows, so many tiny files fill a budget too; a file reference also counts the size of its
`derivedFrom` and report as JSON. One person's unfinished project-file uploads may declare twice
`maxFileBytes` in all, one owner may have 16 unfinished uploads at once, and one person may
download twice the project files' `instanceBudgetBytes` a day (counted per server process).

The defaults are sized for a small hosted Postgres that also stores the file bytes (the `pg`
blob driver); a small hosted plan can stop accepting writes once its storage allowance is used.
Raise them only with the storage to match.

Scoped uploads are in the same blob store as project files, under a separate instance
budget, so the two instance budgets add up: with both defaults the blob store may hold 512 MiB
of uploads instead of 256 MiB. A begin needs `tool.use` or `catalog.submit`, and members have
`tool.use` by default, so most members and service tokens can use that room. Size both budgets
against the storage before turning uploads on.

::: details Three budget examples
Tighter project files for a small database:

```json
"policy": {
  "projectFiles": { "maxFileBytes": 10485760, "projectBudgetBytes": 67108864, "instanceBudgetBytes": 268435456 }
}
```

Uploads on, with the blob store still capped at 256 MiB in all:

```json
"policy": {
  "projectFiles": { "instanceBudgetBytes": 134217728 },
  "uploads": { "enabled": true, "ownerBudgetBytes": 67108864, "instanceBudgetBytes": 134217728 }
}
```

Room for a 500 MiB recording in a project, lifting the file cap and its budgets together:

```json
"policy": {
  "projectFiles": { "maxFileBytes": 629145600, "projectBudgetBytes": 1073741824, "instanceBudgetBytes": 2147483648 }
}
```
:::

### Catalog and submissions

| Key | Default | What it does |
|---|---|---|
| `submit.maxBytes` | `67108864` | per-file cap on a catalog submission (64 MiB, matching publish-out). Over it: `413 PAYLOAD_TOO_LARGE` |
| `submit.chain` | *unset* | approval chain id gating submissions. Unset means no review: a submitted asset is live the moment it is stored. Set to a chain that does not exist, submissions are refused (`503 SUBMIT_CHAIN_MISSING`) rather than published unreviewed |
| `submit.quota.bytes` | `0` | cumulative byte ceiling per group; `0` is unlimited |
| `submit.quota.count` | `0` | cumulative submission-count ceiling per group; `0` is unlimited |
| `catalog.versionKeep` | `0` | how many versions of one instance asset to keep, head included. `0` keeps every version; a positive number trims oldest-first and deletes the trimmed bytes. The served version is never trimmed, and a held asset is never trimmed at all |
| `catalog.partnerRights` | *decided once* | `gate` or `report`: whether the licence each file records decides what reaches people in a partner programme. Absent, the instance decides at its first start on the release that added the setting: `gate` with no accounts yet, `report` when upgraded with accounts. The setting always wins. See [partner programmes](partner-programmes.md#licences) |

Submit is **open to authors** by default: anyone with `catalog.submit` may submit. Name a
`submit.chain` when the org wants review. Quota scopes are
group names, and a submission is charged to every group its submitter belongs to, so extra
memberships only tighten a member's budget. See [catalog](catalog.md#submitting-an-asset).

Set a `catalog.versionKeep` ceiling only when you want to bound blob growth - see
[operations](operations.md#blob-growth-and-version-retention) and
[catalog](catalog.md#versions).

### Telemetry, activity and retention

| Key | Default | What it does |
|---|---|---|
| `telemetry` | `standard` | `off`, `aggregate`, `standard` |
| `telemetryAttribution` | `opt-in` | `opt-in` strips the user id until the user consents; `default` attributes at `standard` |
| `activity.mode` | `delegated` | `off` disables the activity timeline and agent activity dashboard; `owner-only` restricts them to owners; `delegated` also admits principals holding `audit.export`. Audit reads of those feeds record the reader and filter names, without query values. Security audit endpoints retain their own permissions |
| `activity.auditSessionUpdates` | `true` | record routine API document saves as `session.update`. Set `false` to omit those new events; other security events and shared document history remain |
| `retention.telemetryDays` | `0` | delete telemetry events older than this; `0` keeps everything |
| `retention.deletedDocumentsDays` | `0` | permanently delete documents deleted more than this many days ago, with their revisions, comments, notices and collaboration state; `0` keeps them. See [data lifecycle](data-lifecycle.md#deleted-documents) |
| `retention.renderOutputDays` | `0` | remove durable render output bytes older than this; `0` keeps everything. The record, receipt and identity stay, and an output a delivery points at is kept ([output retention](renders.md#hosting-and-recovery)). Runs daily on the long-lived server |
| `retention.deliveryFileDays` | `0` | from the release after %work{version}: remove the file a settled delivery kept for a retry, this many days after the delivery settled; `0` keeps everything. The record stays, and a file sent by reference from a render or job is not touched. Runs daily on the long-lived server |
| `retention.auditDays` | `0` | trim audit rows older than this. The chain stays verifiable (the boundary's seq + hash are anchored before anything is deleted, and the head row is never trimmed), and a trim never passes the SIEM delivery cursor - an unreachable receiver pauses audit retention rather than losing events. See [operations](operations.md#retention-and-erasure) |
| `fleet.minEngine` | *unset* | advisory engine version floor (dotted, e.g. `"1.140.0"`): below-floor engines are highlighted in the Fleet view with an upgrade nudge; nothing is blocked or force-upgraded |

What each telemetry level stores, and what is never recorded, is in [telemetry](telemetry.md).

## `render`

| Key | Default | What it does |
|---|---|---|
| `allowHooksInFastPath` | `false` | whether the in-process jsdom path may run a tool's `hooks.js`. Default refuses hooked tools with `501 HOOKED_TOOL_NEEDS_CHROMIUM`. When on, a tool whose manifest `requires` identifies a `host.*` API the in-process host lacks is refused with `501 TOOL_REQUIRES_UNMET` before any hook runs. Hooks run in a `node:vm` context with the DOM and host bridge but no `process`, `require` or `fetch` - contained, not isolated. Turn on only for a pack you curate end to end; the server warns at boot when it is on for any pack other than the bundled `packs/demo` |
| `worker.url` | `""` | the Chromium render worker. Set (with `LW_RENDER_WORKER_SECRET`) ⇒ hooked/HTML-heavy tools dispatch there instead of `501`. **This pair is the render-topology switch** - the deployment's capability set is advertised to shells via org_config's `render` block either way ([deployment](deployment.md)) |
| `worker.timeoutMs` | `20000` | per-job timeout |
| `worker.dispatch` | `push` | how jobs reach the worker. `push` posts each job to `worker.url`. `pull` holds each job in Lolly Work until a worker leases it and reports the answer back; start the workers with `LW_RENDER_PULL_URL` set to this instance. `worker.url` is still required and still serves file previews |
| `worker.pull.leaseMs` | `15000` | pull dispatch: how long a lease lasts without renewal, from 1000 to 120000 milliseconds |
| `worker.pull.queueTimeoutMs` | `30000` | pull dispatch: how long a job waits for a worker before it fails as `503 RENDER_BUSY`, from 1000 to 600000 milliseconds |
| `worker.connectRetryMs` | `30000` | how long a job keeps trying a worker that refuses the connection, from 0 to 120000 milliseconds. A worker that is restarting, or out of its Service while its slots are full, counts as busy: the job tries again with a short backoff and, when the time is up, fails as `503 RENDER_BUSY` with `Retry-After`. Any other worker failure is returned at once. Push dispatch only |
| `c2pa.certFile` | `""` | signing-cert chain PEM (leaf first), public |
| `c2pa.claimGenerator` | `""` | producer label in the signed manifest |

**Worker and SIEM addresses.** Production worker and SIEM service URLs require HTTPS with verified server
certificates. Requests cannot follow redirects or include URL credentials, query
strings or fragments. HTTP is accepted only for explicit loopback evaluation
fixtures. For an internal CA, mount its public PEM read-only and set
`NODE_EXTRA_CA_CERTS` before starting Node. Keep hostname verification enabled;
`NODE_TLS_REJECT_UNAUTHORIZED=0` is refused in production. The worker request HMAC
continues to authenticate the control plane. TLS certificates and trust mounts
need their own deployment qualification.

**Hooks in the demo pack.** Every tool in the committed `packs/demo` ships hooks, so `instance.example.json` and
`values-eval.yaml` both set `allowHooksInFastPath: true`: that pack is curated in the Lolly Work
repository end to end. If you point `instance.pack` at a pack you do not fully control, set it
back to `false` and add a Chromium worker for the hooked tools.

**The browser sandbox.** The Chromium worker always runs its browser sandbox. A bounded launch begins at startup, and the
worker's `/readyz` is unavailable until the browser connects; failed startup or recovery
stops the worker, with no unsandboxed fallback. Qualify the exact Linux image and target runtime
with the existing non-root, seccomp and container permissions before rollout, and keep a host
that refuses the sandbox out of service until its runtime is qualified.

**At capacity.** The worker answers `503 RENDER_BUSY` with `Retry-After` at once, with no internal
queue, so saturation is visible to the autoscaler. Readiness follows the browser, not capacity:
a full worker is still ready, its `/readyz` reports `atCapacity: true`, and a job already under way
can still make its next call, such as the raster of the SVG it has just rendered. Its concurrency, timeouts and startup budget are set in its own environment (see
[Render worker](#render-worker)); on Helm, `renderWorker.maxConcurrent` and
`renderWorker.browserStartupTimeoutMs` set the first and the last. The worker HMAC key and the C2PA private key are secrets; see
[Secrets](#secrets) and [c2pa](c2pa.md).

## `audit`

| Key | Default | What it does |
|---|---|---|
| `headLog.onBoot` | `true` | print the audit-chain head hash at boot |
| `headLog.intervalMinutes` | `60` | print it periodically (0 = off). The timer is unref'd, so it never holds the process open |

The defaults print the head; operators must forward and retain it outside this
deployment's control to establish an external anchor. Verify collection, retention and
restricted deletion access in the receiving system - see [audit](audit.md).

## `dev`

| Key | Default | What it does |
|---|---|---|
| `enabled` | `false` | enables `/api/auth/dev?email=…`, a passwordless local provider |
| `users` | `[]` | `{ email, name?, groups? }` entries the dev provider will admit |

::: warning Keep `dev` off in production
It bypasses OIDC entirely, and setting `idp.issuer` does not turn it off: the two run side by
side and the passwordless route stays live. The server warns at boot when it finds both.
:::

## `proxyAuth`

Reverse-proxy sign-in: an authenticating proxy in front of the instance (YunoHost's SSOwat,
Authelia, oauth2-proxy) states who the person is in request headers. See
[reverse-proxy sign-in](identity-providers.md#reverse-proxy-sign-in) for the contract and the security posture.

| Key | Default | What it does |
|---|---|---|
| `enabled` | `false` | enables `GET /api/auth/proxy?returnTo=…`. Satisfies the gated-access requirement on its own (no `idp.issuer` needed) |
| `displayName` | `""` | the sign-in button copy ("YunoHost"). Required when enabled |
| `secretRef` | `LW_PROXY_AUTH_SECRET` | env var NAME holding the shared secret; the header `x-lw-proxy-auth` must equal its value or the sign-in is `403` |
| `headers.user` | `ynh_user` | header carrying the stable login (required). Names are matched case-insensitively |
| `headers.email` | `ynh_user_email` | header carrying the mail address |
| `headers.name` | `ynh_user_fullname` | header carrying the display name; split into first and last name when the directory gives neither |
| `headers.groups` | `""` | header carrying a comma-separated group list; empty = the proxy sends none |
| `groups` | `{}` | static grants unioned in at sign-in: `{ "<login>": ["owner"] }` |
| `directory` | `null` | optional LDAP read of the person's own entry, once per sign-in. Fail-closed: configured but unreachable means `502` and no session |
| `directory.url` | `ldap://127.0.0.1:389` | plain `ldap://` over TCP; `ldaps` is refused |
| `directory.bindDn` | `""` | simple-bind DN; empty = anonymous |
| `directory.bindPasswordRef` | `""` | env var NAME holding the bind password |
| `directory.userDn` | `uid={user},ou=users,dc=yunohost,dc=org` | DN template; `{user}` is the RFC 4514-escaped login |
| `directory.attributes` | `mail` / `givenName` / `sn` / `cn` | which attributes fill email, firstname, lastname, name when the headers left them blank (empty string skips one) |
| `directory.groupMap` | `[]` | `{ attribute, pattern }` rules: every value of `attribute` matching `pattern` contributes its first capture group as a group name |
| `directory.timeoutMs` | `5000` | the whole bind + search must finish inside this |

## `rateLimit`

| Key | Default | What it does |
|---|---|---|
| `enabled` | `true` | per-IP token buckets on the auth, telemetry, link, automation and brand page surfaces; other routes are not throttled here |
| `trustedProxyHops` | `0` | how many reverse proxies to trust in `X-Forwarded-For`. `0` reads only the socket peer. Behind one ingress, set `1` |
| `maxBuckets` | `50000` | bucket table cap |
| `auth` | `capacity 10, refillPerSec 0.2` | sign-in attempts (`/api/auth/login`, the callback, linking a sign-in, passkeys, proxy sign-in, device sign-in and provider logout), including each email and password guess and each use of a password link, the invite page's and refusal page's forms (`/api/auth/invite`, `/api/auth/request`), and the instance card (`GET /api/v1/instance`) |
| `telemetry` | `capacity 120, refillPerSec 4` | event ingest |
| `link` | `capacity 30, refillPerSec 1` | signed-link resolution, including invite and join pages (`/l/invite/`, `/l/join/`), and the instance pack download (`/connect/pack.lolly`) |
| `automation` | `capacity 120, refillPerSec 2` | the automation API (discovery, schemas, the document verbs, `/api/v1/render`, durable renders, render batches, `/api/v1/batch` and jobs), `GET /render/…`, agent connections (`/api/workspace/mcp`) and the outbound delivery `POST`s |
| `brandPage` | `capacity 240, refillPerSec 8` | a published brand page's files and the list of pages. One view asks for many files. The read-only MCP endpoint at `/brand/<id>/mcp` uses `automation` |

## `blobs`

Where instance-owned catalog bytes live (materialized copies, published assets).

| Key | Default | What it does |
|---|---|---|
| `driver` | `pg` | `pg` (bytes in Postgres, zero extra moving parts) or `s3` (any S3-compatible store: AWS, MinIO, Ceph RGW). Any other value is a startup error |
| `s3.bucket` | - | **required** when `driver` is `s3` |
| `s3.region` | *unset* | AWS region, when the endpoint needs one |
| `s3.endpoint` | *unset* | for a non-AWS S3-compatible store |
| `s3.prefix` | *unset* | key prefix inside the bucket |

With no database at all, `pg` falls back to a memory blob store (evaluation only). The S3
credential is a secret, `LW_BLOBS_S3_CREDENTIAL`, formatted `<accessKeyId>:<secretAccessKey>`.
This is the exit route for media-sized estates and the air-gap story: see
[off-boarding](offboarding.md).

With `pg`, the server compares the bytes stored and read each month against the offload
thresholds and alerts administrators when one is reached: see
[blob offload trigger](operations.md#blob-offload-trigger).

### Blob limits and integrity

| Driver | How a blob is written and read | Limits |
|---|---|---|
| `pg` | One `bytea` value per blob. Every write and read holds the whole blob in Lolly Work's memory, and a read briefly needs several times the blob's size because PostgreSQL returns `bytea` as hex text. | At most 500 MiB per blob, because PostgreSQL could store a larger value but not return a blob of that size. Blobs share the database's storage, backups and a pool of four connections, so large files slow the database for everyone. |
| `s3` | Streams in 8 MiB parts. A blob that fits in one part is a single `PUT`; a larger one is a multipart upload. A failed or refused upload is aborted, and the object already under that key stays until an upload completes. Reads stream from the store. | 10,000 parts per upload. When the caller gives the length in advance, parts grow past 8 MiB so the blob still fits. A part that fails with a server error or a dropped connection is retried twice. |

::: details How S3 uploads are checked, and the permissions to grant
Each S3 request signs the SHA-256 of its own body, so the store refuses a part that changed in
transit. Lolly Work also computes the SHA-256 of the whole blob as the parts go out, and records it on
the object as `x-amz-meta-sha256` when it is known before the object is created: always for a
single `PUT` or a blob already in memory, and for a streamed multipart upload whose caller
declared the digest, which Lolly Work checks before completing the upload. Objects written by earlier
versions have no recorded digest. For those, Lolly Work reports the S3 ETag, which is not a content
digest, and reads the bytes back wherever it needs the SHA-256.

Every caller in this release hands the driver a file it already holds in memory, within that
path's own byte cap: catalog submission, materialization, render and automation outputs,
design-system pack downloads, staged deliveries and project file parts. The S3 driver sends such
a file in parts without copying it again, but an upload streams from the client to the bucket
only once those paths stream too.

For `s3`, give the blob credential `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` and
`s3:AbortMultipartUpload` on the prefix, and `s3:ListBucket` on the bucket so that a missing blob
reads as missing rather than refused. Where the store supports it, add a lifecycle rule
(`AbortIncompleteMultipartUpload`) that removes incomplete multipart uploads after a day: a
server that stops during an upload leaves its parts behind, and the store keeps them, and bills
for them, until they are removed.

**Stores that drop object metadata**

Some S3-compatible stores keep neither an object's content type nor its `x-amz-meta-*` headers,
and serve every object as `application/octet-stream`; Predastore releases before v1.21 are one
example. Browsers then refuse to display uploaded images. When it starts, Lolly Work writes a small
object under the prefix (`<prefix>/.lolly-probe-<uuid>`), reads the object back, deletes the probe
and logs the result; if that probe cannot run, the first write tries again. On such a store each blob gets a small JSON record
beside the blob, at `<prefix>/.lolly-meta/<blobId>`, holding its size, SHA-256, content type and ETag.
Reads use the record whenever the object's own headers carry no digest, and ignore a record whose
ETag no longer matches the object, so a record left from earlier bytes is never applied to newer
ones. Deleting a blob deletes its record. The records sit under the same prefix, so the
permissions above cover them.
:::

## `delivery`

Fixed organization-owned destinations for intentional outbound delivery. This is separate
from `catalogProviders` (assets coming in) and from a person's device-owned send targets.
No destination exists by default, so an unconfigured instance sends nothing anywhere.

| Key | Default | What it does |
|---|---|---|
| `maxBytes` | `67108864` | instance-wide per-delivery cap (64 MiB) |
| `results` | `true` | read public totals back for published posts; `false` turns the reads off |
| `destinations` | `[]` | fixed, config-managed outbound targets |
| `destinations[].id` | - | stable lowercase/dash id; also the `destination:<id>` RBAC resource |
| `destinations[].kind` | - | `s3`, `webdav`, `https`, `brandfolder`, `cloudinary`, `optimizely-cmp`, `git-pr`, `facebook`, `instagram`, `threads`, `tiktok`, `youtube`, `linkedin`, `bluesky`, `mastodon`, `peertube`, `misskey`, `lemmy` or `discord` |
| `destinations[].label` | - | member-visible name |
| `destinations[].credentialRef` | - | environment variable containing the write credential; never sent to a shell |
| `destinations[].enabled` | `false` | kill switch; only explicitly enabled targets are visible or writable |
| `destinations[].groups` | `*` | `*`/absent for all members, or an array of groups |
| `destinations[].formats` | - | required non-empty format allowlist |
| `destinations[].maxBytes` | global cap | narrower target-specific byte ceiling |
| `destinations[].approvalChain` | *unset* | optional existing approval-chain id; stages bytes and withholds provider egress until approved |
| `destinations[].projectFiles` | `false` | on DAM destinations (`brandfolder`, `cloudinary`, `optimizely-cmp`), allow sending verified shared-project originals |
| `destinations[].options` | - | provider-specific fixed-target options below; never sent to a shell |

Provider options and credential forms:

| Kind | Options | Credential in `credentialRef` |
|---|---|---|
| `s3` | `bucket` (required), `region`, `endpoint`, `prefix`, `publicBaseUrl` | `<accessKeyId>:<secretAccessKey>` |
| `webdav` | `url` (required existing writable collection), `prefix` (existing subdirectory), `publicBaseUrl` | `<username>:<password>` or `bearer:<token>` |
| `https` | `url` (required exact HTTPS receiver; query allowed, redirects refused) | non-empty HMAC secret |
| `brandfolder` | `brandfolderId` (required), `sectionId` (required), `visibility`, `uploadOrigins`, `downloadOrigins` | Brandfolder API token |
| `cloudinary` | `cloudName` (required), `region`, `folderMode` (`"dynamic"`), `assetFolder`, `publicIdPrefix` | JSON `{ "apiKey", "apiSecret" }` |
| `optimizely-cmp` | `baseUrl` (default `https://api.cmp.optimizely.com`), `tokenUrl`, `uploadOrigins`, `folderId`, `taskId`, `labels` | OAuth client JSON or bearer token |
| `git-pr` | `forge` (`"github"` or `"gitlab"`), `repository` (`"owner/repo"` or GitLab path), `projectId`, `baseBranch`, `pathPrefix`, `branchPrefix`, `apiBaseUrl`, `commitTitle`, `prTitle`, `prBody` | forge personal/project access token |
| `facebook` | `pageId` (required), `videoAs` (`"reel"` or `"video"`), `graphVersion` | Page access token |
| `instagram` | `userId` (required), `login` (`"instagram"` or `"facebook"`), `graphVersion` | long-lived access token |
| `threads` | `userId` (required) | long-lived access token |
| `tiktok` | `openId` (required), `privacy` (default `"SELF_ONLY"`), `allowComments`, `allowDuet`, `allowStitch`, `ownBrand`, `paidPartnership` | JSON `{ "clientKey", "clientSecret", "refreshToken" }` |
| `youtube` | `channelId` (required), `madeForKids` (required), `privacy` (default `"public"`), `categoryId`, `notifySubscribers` | OAuth client JSON `{ "clientId", "clientSecret", "refreshToken" }` |
| `linkedin` | `authorUrn` (required), `visibility` (`"PUBLIC"` or `"CONNECTIONS"`) | access token or OAuth client JSON |
| `bluesky` | `handle`, `serviceUrl` (default `https://bsky.social`), `maxBytes` | JSON `{ "identifier", "appPassword" }` |
| `mastodon` | `instanceUrl` (required), `visibility` (`"public"`, `"unlisted"`, `"private"`), `maxChars` | access token |
| `peertube` | `instanceUrl` (required), `channelId` (required), `privacy`, `licence`, `category` | JSON `{ "username", "password" }` |
| `misskey` | `instanceUrl` (required), `visibility` (`"public"`, `"home"`, `"followers"`), `localOnly` | access token |
| `lemmy` | `instanceUrl` (required), `community` (required) | JSON `{ "username", "password" }` |
| `discord` | `username` (optional webhook display override) | HTTPS Discord webhook URL |

For S3, `endpoint` selects MinIO, Ceph, Garage, UpCloud or another compatible store;
omitting it uses AWS. For S3 and WebDAV, `publicBaseUrl` means the resulting object has a
public URL; omit it for private storage. WebDAV permits HTTP for an explicitly private/air-gap
deployment, but credentials then depend entirely on that network boundary - use HTTPS anywhere
else. The signed-HTTPS adapter always requires TLS.

Give every destination its own write-limited credential even when the same service is already
configured as a read-only catalog provider or as `blobs.driver`. Restrict it to the configured
bucket, collection or receiver. A destination credential is not a person's connected-service
credential and must not be reused as one.

See [outbound delivery](delivery.md) for the lifecycle, API and freedom boundaries.

## `dataSources`

Live tabular data sources that batch renders (`POST /api/v1/render-batches`), background batches
(`POST /api/v1/batch`) and campaigns (`POST /api/v1/campaigns/:id/editions`) can bind via
`sheets://<id>/<range>` or `airtable://<id>/<table>`. Empty (`[]`) by default.

| Key | Default | What it does |
|---|---|---|
| `dataSources` | `[]` | config-managed tabular sources |
| `dataSources[].id` | - | stable lowercase/dash id used in `sheets://<id>/...` or `airtable://<id>/...` |
| `dataSources[].kind` | - | `google-sheets` or `airtable` |
| `dataSources[].label` | - | human-readable name |
| `dataSources[].credentialRef` | - | environment variable holding the API credential; never sent to a shell |
| `dataSources[].enabled` | `true` | set `false` to disable reads and writebacks without removing the entry |
| `dataSources[].groups` | `*` | `*`/absent for all authorized callers, or an array of allowed groups |
| `dataSources[].options` | - | provider-specific options below |

| Kind | Options | Credential in `credentialRef` |
|---|---|---|
| `google-sheets` | `spreadsheetId` (required), `defaultRange`, `baseUrl`, `tokenUrl`, optional `writeback: { sheet?, statusColumn?, urlColumn?, sha256Column? }` (A1 column letters `A`–`ZZZ`) | Google OAuth refresh-token JSON or bearer token |
| `airtable` | `baseId` (required), `view`, `baseUrl`, optional `writeback: { statusField?, urlField?, sha256Field? }` | Airtable personal access token (raw or `bearer:<token>`) |

When `writeback` is configured, campaigns and bound workflows can write delivery status, published
URL and output SHA-256 back to the matching spreadsheet row or Airtable record.

## `edge`

CDN providers in front of this instance's hostnames. No provider exists by default, and an
instance without one sends no purge tags and makes no provider calls.

| Key | Default | What it does |
|---|---|---|
| `jurisdiction` | `"eu-only"` | decided per hostname. Under `eu-only` a provider whose company, edge locations or logs are not EU may front only a hostname marked `publicOnly`; `"any"` lifts that |
| `providers` | `[]` | the providers, one per set of hostnames |
| `providers[].id` | - | stable lowercase/dash id, used in purges and the audit log |
| `providers[].kind` | - | `bunny` or `cloudflare` |
| `providers[].hostnames` | - | lower-case hostnames whose DNS points at the provider; one hostname has one provider |
| `providers[].publicOnly` | `false` | the hostname answers public reads only; the instance's own hostnames cannot be `publicOnly` |
| `providers[].credentialRef` | *unset* | environment variable holding the API key or token; unset means a sealed credential stored with `lw edge credential` |
| `providers[].options` | - | Bunny: `pullZoneId`, `regions` (`["europe"]` or absent). Cloudflare: `zoneId`, `plan` (`free` default, `pro`, `business`, `enterprise`) |
| `providers[].jurisdiction` | - | facts you state about the provider; they fill what Lolly Work cannot know and never contradict what it does know |

A configuration that breaks the jurisdiction rule, has an unknown key or marks the
instance's own hostname `publicOnly` stops the server at boot. See [Put a CDN in front of Lolly Work](edge-cdn.md)
for the rule, the settings that must stay off on each provider, purges and the probe.

## `renderApi`

The migration API for people moving off a hosted render API. Off by default, and every `/compat/`
route then answers `404`. [Move from a hosted render API](move-from-render-api.md) is the guide.

| Key | Default | What it does |
|---|---|---|
| `enabled` | `false` | turn on the `/compat/` routes |
| `mappingsFile` | *unset* | a JSON file of template mappings, read at boot. A bad file stops the server starting |
| `templates` | `[]` | the same mappings inline |
| `resultUrls.signedDays` | `30` | how long a result URL works after its render finished, 0 to 3650. `0` means result URLs need the bearer token. Above `0` needs `LW_RENDER_API_URL_SECRET` |
| `urlApi.actAs` | *unset* | the service token Placid URL API renders act as |

## `brandPages`

[Brand pages](design-system-administration.md#host-a-brand-page). Off by default. A published page is public, even on a sign-in gated instance.

| Key | Default | What it does |
|---|---|---|
| `enabled` | `false` | turn on the routes. While off, `/brand/<id>/` goes to the web shell if one is mounted, and every other route answers `404` |
| `maxBundleBytes` | `67108864` (64 MiB) | the largest bundle, and the most that its files may add up to |
| `maxFileBytes` | `33554432` (32 MiB) | the largest single file, at most `maxBundleBytes` |
| `instanceBudgetBytes` | `1073741824` (1 GiB) | what all revisions of all pages may hold, at least `maxBundleBytes` |
| `keepRevisions` | `10` | how many revisions of each page keep their files, from 1 to 1000. Older ones stay in the history with their digests |
| `approvalChain` | *unset* | a chain id. Set, each revision waits for that chain, and a publish is refused if the chain does not exist |

An unknown key or an impossible limit stops the server at boot.

## `submit`

The instance-side half of catalog submit: a single optional pre-store scan hook. Everything an
*org* tunes about submit is under `policy.submit` above; this block is operator-only and
never reaches the policy-as-code document or any shell.

| Key | Default | What it does |
|---|---|---|
| `scanHook` | *unset* | no hook, and no bundled antivirus - an unconfigured deploy stores what it is sent |
| `scanHook.kind` | - | `exec` (bytes on stdin, exit code is the verdict) or `http` (bytes POSTed, status is the verdict) |
| `scanHook.target` | - | executable path for `exec`; an `http(s)` URL for `http` |
| `scanHook.args` | `[]` | extra argv for `exec` |
| `scanHook.timeoutMs` | `10000` | wall-clock budget for one scan |
| `scanHook.onError` | `reject` | what an *unanswered* scan means; `allow` opts out of failing closed |

Wiring ClamAV or an ICAP gateway is written up in
[operations](operations.md#pre-store-scan-hook-for-submissions).

## `automation`

Where automation may call back to. Absent (the default) leaves callbacks with the one endpoint in
`notify.webhook.url`.

| Key | Default | What it does |
|---|---|---|
| `callbacks.allowedOrigins` | `[]` | exact HTTPS origins a job, durable render or render batch may name as its callback URL, such as `https://hooks.example.com`. A path or a plain `http` origin is refused at boot, and so is a list without `LW_WEBHOOK_SECRET`, because a callback is always signed |
| `tokenLimits` | `{ "callsPerMinute": 120, "rendersPerDay": 2000, "rendersPerMonth": null }` | the instance default for service tokens placed in a partner programme: calls a minute, renders a UTC day and renders a UTC month, `null` for no cap. A programme's limits and a token's own limits come first. See [partner programmes](partner-programmes.md#limits-and-usage) |

A durable render or batch that asks for any other URL is refused at submission. Every send checks the
list again, so removing an origin stops callbacks still waiting. See [be told when a render
finishes](renders.md#be-told-when-a-render-finishes).

## `notify`

Notification egress. Absent (the default) means zero egress. Sends only to
endpoints you configure, never phone-home; delivery is fire-and-forget, so an unreachable
relay never fails or slows a request. What gets sent, and to whom, is written up in
[operations](operations.md#notifications).

| Key | Default | What it does |
|---|---|---|
| `smtp.host` | - | the org's SMTP relay |
| `smtp.port` | `587` | submission port; `465`-style implicit TLS wants `secure: true` |
| `smtp.secure` | `false` | implicit TLS from the first byte. Off, STARTTLS is taken whenever the relay offers it |
| `smtp.from` | - | the From address on every notification |
| `smtp.user` | *unset* | AUTH PLAIN user; the password rides `LW_SMTP_PASSWORD`, never this file |
| `webhook.url` | *unset* | one JSON POST per event, signed with `LW_WEBHOOK_SECRET` (required - an unsigned webhook is refused at boot) |
| `people.email` | `false` | also email people notices: access requests and their answers and accepted invitations, which always reach the inbox of anyone with an account, and invitations and approved requests to join, for addresses with no account yet. Needs `smtp`. See below |
| `people.fromName` | `instance.name` | the sender's display name on those emails, 1 to 60 characters on one line |

### Emailing people notices

People notices, listed under `people.email` above, go through one function
(`server/src/notify/people.ts`), which writes the inbox message and, once email is on, also
mails each recipient's verified address, or the address of an invitee or a person asking to join
who has no account yet.

::: note People notices stay in the inbox in this release
Every page and answer says so: the request page says the instance does not send email yet, and
the console never shows "Emailed" for a mail that did not go.
:::

Email turns on only when all three are true: `people.email` is `true`, `smtp` is set, and the
server's mail sender can confirm that the relay accepted each message. This release's sender
sends and forgets, so it cannot confirm.

Still to be built: that confirming sender; plain-text mails sent as "Ana via Example Studio"
from the `smtp.from` address, which never include text a person wrote (such as a request note) and
end with "Not expecting this? You can ignore this email." and a link to stop emails from the
instance; and caps of 50 invitation emails a day per inviter, one email per address a day, and
one per request to each approver.

Keep using **Copy invite message** after email is on: a message sent from your own account is
the one a new person is most likely to trust.

::: details Switching email on, once a release sends people notices

1. **Pick a provider** that gives you an SMTP relay on port 587 with STARTTLS and its own
   DNS records, such as Postmark, or Amazon SES. The sender address needs no mailbox.
2. **Configure** the relay in `instance.json`, deploy the file the way you deploy any other
   configuration change, and restart the server, which reads the file only at start:

   ```json
   "notify": {
     "smtp": { "host": "<relay host>", "port": 587, "secure": false, "from": "no-reply@example.com", "user": "<relay user or API token name>" },
     "people": { "email": true, "fromName": "Example Studio" }
   }
   ```

   Put the relay password or token in `LW_SMTP_PASSWORD` in the server's environment
   through your deployment's secret store, never in the configuration file.
   `secure: false` with port 587 takes STARTTLS when the relay offers it; use
   `secure: true` only for port 465.
3. **Publish the DNS records** the provider shows, in the DNS zone of the sending domain
   (`example.com` here):

   | Record | Host | Value |
   |---|---|---|
   | SPF (TXT) | `@` | `v=spf1 include:<provider SPF host> ~all`. A domain has one SPF record: if a `v=spf1` record exists already, for example from a mail-forwarding service, add the provider's `include:` to that record, never publish a second |
   | DKIM (TXT or CNAME) | `<selector>._domainkey` | exactly what the provider shows |
   | Bounce domain | the provider's return-path host, for example `pm-bounces` (Postmark, a CNAME) or `mail` (SES custom MAIL FROM, an MX and a TXT) | what the provider shows; it lets SPF align with the From domain |
   | DMARC (TXT) | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc-reports@example.com; adkim=s; aspf=r`, with `rua` set to a mailbox you read. Move to `p=quarantine` after a clean week of reports |

   No MX record is needed to send from `no-reply@`.
4. **Check.** Wait until the provider shows the domain as verified. Then approve a request
   to join from a spare address, or invite one, and read the delivered mail's headers:
   they should show `spf=pass`, `dkim=pass` and `dmarc=pass`.
:::

## `siem`

Audit events pushed to the org's own receiver in signed batches. `url` absent
(the default) means off. Nothing is lost: the audit log is the outbox, a durable
cursor records the highest seq the receiver confirmed, and a refused batch replays whole.
Long-lived server only - on a serverless deploy, poll `GET /api/v1/audit` with a service
token instead. Delivery lag is the `lw_siem_lag` gauge on `/metrics`.

Batches use `lolly.audit-projection.v1` with privacy-filtered bodies, original
source hash references and separate projection proofs. Qualify the receiver's
adapter before rollout. Original rows and their retention policy remain unchanged;
see [account lifecycle operations](account-lifecycle.md#siem-projection-format).

| Key | Default | What it does |
|---|---|---|
| `url` | *unset* | the receiver; batches POST as JSON signed with `LW_SIEM_SECRET` (same header scheme as notify webhooks) |
| `batchSize` | `200` | events per POST (1-1000) |
| `intervalSeconds` | `30` | forwarding cadence (>= 5) |

## `featureFlags`

Unset by default. Lolly Work's own governance then decides every feature flag
([feature flags](governance.md#feature-flags)), and nothing about flags leaves the instance.
`ofrep` connects your organisation's flag service through the OpenFeature Remote Evaluation
Protocol (OFREP). That service then decides the default of the flags it lists, person by
person, and Lolly Work's own settings become the fallback. The web app still reads one resolved
value per flag from Lolly Work and never contacts the flag service, so the app needs no vendor
software.

```json
"featureFlags": {
  "ofrep": {
    "url": "https://flags.example.org",
    "flags": ["export-preflight", "private-collab"],
    "keyPrefix": "lolly.",
    "timeoutMs": 500,
    "cacheSeconds": 30
  }
}
```

| Key | Default | What it does |
|---|---|---|
| `url` | required | the service's base URL; Lolly Work posts to `<url>/ofrep/v1/evaluate/flags/<key>`. HTTPS in production; plain HTTP only to a loopback address on an evaluation instance |
| `flags` | every flag but `ai` | the governed flag ids the service decides. Managed AI is never offered to a flag service |
| `keyPrefix` | none | text put before the flag id to form the service's flag key: with `lolly.`, Lolly Work asks for `lolly.export-preflight` |
| `timeoutMs` | `500` | time allowed for one request, from 50 to 5000 milliseconds |
| `cacheSeconds` | `30` | how long one answer is reused for the same flag, groups and role, from 1 to 3600 |
| `contextGroups` | every group | when set, only these group names are sent; a person's other groups stay in Lolly Work |
| `targetingKey` | `"none"` | `"cohort"` adds a `targetingKey` for a service that requires one; **What Lolly Work sends** explains the key |
| `auth` | `"bearer"` | how `LW_OFREP_TOKEN` travels: `Authorization: Bearer`, or `X-API-Key` with `"api-key"` |

An unknown key, a flag id Lolly Work does not govern or a value out of range stops the server at
start, so a typo cannot leave a flag quietly ungoverned.

**What Lolly Work sends.** One `POST` per flag, with this body and nothing else about the person:

```json
{ "context": { "groups": ["design", "pilot"], "role": "author" } }
```

`groups` are the person's groups, sorted and narrowed by `contextGroups`; `role` is their
Lolly Work role. No email address, name, account id or session travels. Some services refuse an
evaluation without a `targetingKey`. With `targetingKey: "cohort"`, Lolly Work sends a key made
from a hash of the same groups and role. Everyone with that combination shares the key, so
the key identifies no person, and a percentage rollout splits people by combination rather
than one by one.

**When the service fails.** Each of these leaves the flag on Lolly Work's own setting: a timeout,
a refused connection, an error status, an unknown flag, a refused credential, an answer that
is not `true` or `false`, and an answer that cannot be read. Lolly Work's setting means the
person's group rules, then the setting for everyone, then the app's built-in default. An
answer with no value, or with reason `DISABLED`, also keeps Lolly Work's setting without counting
as an error. After a timeout, a connection failure or a server error Lolly Work asks again in 5
seconds, or after the service's `Retry-After` up to one minute; every other answer is reused
for `cacheSeconds`. `lw_ofrep_evaluation_errors_total{flag,reason}` counts each fallback and
`lw_ofrep_requests_total{flag}` counts requests ([monitoring](operations.md#monitoring)). The
console's Feature flags page shows the service, the flags it decides and its last answer.

**Which services.** flagd and GO Feature Flag support OFREP. For another service, check that
the service, or a relay in front of the service, answers
`POST /ofrep/v1/evaluate/flags/{key}`. The Lolly Work test suite includes a check against flagd
0.18.1.

## `updates`

The release notice. Owners and admins see one in the console when a newer Lolly Work release is
published, with the upgrade steps for how this instance was installed
([upgrade](platform-deployment.md#upgrade)). For it, the server reads the published chart
repository index once a day, at a random time, and when an admin presses **Check now** on
**Settings**. It is the same plain request any `helm repo update` makes, and it includes nothing
about this instance or its people. The index is not signed, so the notice is information only; the
upgrade steps check the chart's own signature. Lolly Work never upgrades itself.

| Key | Default | What it does |
|---|---|---|
| `check` | `true` | read the index daily and when asked. `false` sends no request and shows no notice |
| `channel` | `stable` | `stable` offers releases only; `preview` includes pre-releases |
| `feedUrl` | `https://github.com/lolly-tools/lolly-work/releases/download/helm-index/index.yaml` | the chart repository index. Point it at an internal mirror for an air-gapped or sovereign installation. HTTPS, or HTTP on a loopback address for testing, without credentials |

The request goes through the same guard as catalog providers: public addresses only, each hop
checked and its DNS answer pinned, at most 4 MiB. The configured feed's own address may be
private, for an internal mirror. A redirect may leave it only for GitHub's release download hosts
(with the default feed) or an origin in `network.providers.redirectOrigins`. A failed check is
logged once, keeps the last answer and changes nothing else: readiness never depends on the check. With a
NetworkPolicy that restricts egress, allow the feed's host on port 443.

Owners and admins read the result with `GET /api/v1/admin/updates` and ask for a check with
`POST /api/v1/admin/updates/check`, both under `fleet.view` ([API](api.md#release-notice)).

## `install`

| Key | Default | What it does |
|---|---|---|
| `route` | `other` | how this instance was installed, so the release notice shows that route's upgrade steps: `helm`, `rancher`, `fleet`, `argocd` or `other`. The Helm chart sets `helm`, and Rancher's install form sets `rancher`; set `fleet` or `argocd` in the chart's `install.route` when Git manages the release |

## `catalogProviders`

Server-side catalog connectors use `network.providers` for outbound requests.

| Key | Default | What it does |
|---|---|---|
| `network.providers.allowedPrivateOrigins` | `[]` | exact origins (scheme, host and port) a connector may reach although they resolve to private addresses |
| `network.providers.redirectOrigins` | `[]` | exact origins a GET or HEAD read may be redirected to from another origin |
| `network.providers.maxBytes` | `67108864` | largest request and decoded response (64 MiB), from 1 byte to 1 GiB |

**Private addresses.** Initial destinations must resolve entirely to public addresses unless their exact
origin appears in `allowedPrivateOrigins`. Private deployments list only reviewed
origins, including the intended scheme and port; paths and wildcards are refused.
Native connections use a checked DNS answer while retaining the original Host and
TLS hostname. For internal HTTPS services, use the same read-only CA trust setup
described for other service connections.

**Redirects and limits.** Cross-origin redirects require `redirectOrigins`, and only GET/HEAD reads may
follow them. Credential and custom headers are removed on a cross-origin hop.
Every hop is checked again, with at most three redirects. Explicit error/manual
redirect modes retain their stricter caller behavior. Review the required media
sizes before changing `maxBytes`. Requests have a 30-second budget. These controls apply to
catalog federation, setup/consent checks, preview, hosted catalog bytes and publish
requests. They do not define the identity provider or delivery destination policy.

**Config-managed entries.** Deploy-time (GitOps / air-gap) provider entries, upserted at boot as `managedBy: 'config'`
and read-only in the API. Each entry: `id` (lowercase, dash-separated), `kind`, `label`,
optional `credentialRef` (the *name* of the env var with the secret), `enabled`,
`options`, `mapping`, `exposure`, `sync`. Duplicate ids, unknown kinds and missing labels
are startup errors. A provider's `sync.maxAssets` (a whole number) caps how many assets one
sync federates from that provider. See [catalog](catalog.md).

## `catalogServing`

Sizing for catalogs with tens of thousands of assets. Every key has a working default.

| Key | Default | What |
|---|---|---|
| `maxProviderAssets` | `100000` | most assets one provider sync federates, unless the provider sets `sync.maxAssets`. A walk that stops here is marked truncated |
| `pagedProviderThreshold` | `2000` | providers larger than this leave `assets/index.json?paged=1` and are listed under `pagedProviders` |
| `extCache.maxBytes` | `67108864` (64 MiB) | memory for cached federated bytes; `0` turns the cache off |
| `extCache.maxItemBytes` | `2097152` (2 MiB) | larger files stream through uncached |

See [large catalogs](catalog.md#large-catalogs).

`mapping.hiddenTags` lists labels this provider's assets never show: exact tags or prefixes
ending in `*`, matched without regard to case. It is applied when the index is served, so a
change takes effect at the next restart with no re-sync; the console's Tags panel shows these
as set in instance.json. A database-managed provider takes the same list from the console
instead ([hiding tags](catalog.md#hiding-tags)).

## Environment variables

### Secrets

| Var | When | What |
|---|---|---|
| `LW_SESSION_SECRET` | required in prod | member/guest/state token HMAC key; the audit log's MAC key is derived from it |
| `LW_SESSION_SECRET_PREVIOUS` | during a rotation | verification accepts it beside the current key; minting never uses the previous key. Drop after the longest session TTL. The audit MAC does not use it: run `lw audit retire-key` after a rotation, with or without the old value ([audit](audit.md#rotating-the-session-secret)) |
| `LW_LINK_SECRET` | required in prod | link signature key |
| `LW_LINK_SECRET_PREVIOUS` | during a rotation | same window contract for outstanding signed links |
| `LW_IDP_CLIENT_SECRET` | if your IdP issues one | OIDC confidential client secret |
| `LW_PROXY_AUTH_SECRET` | with `proxyAuth.enabled` | the shared secret the reverse proxy injects as `x-lw-proxy-auth`. The name is `proxyAuth.secretRef`; `proxyAuth.directory.bindPasswordRef` identifies the LDAP bind password the same way |
| `LW_CREDENTIAL_SECRET` | once a provider credential is stored | master key sealing credentials at rest (AES-256-GCM) |
| `LW_METRICS_TOKEN` | to scrape remotely | bearer token for `/metrics`. Required in production and proxied deployments; unset permits loopback only in an unproxied evaluation instance |
| `LW_SMTP_PASSWORD` | with `notify.smtp.user` | the relay password (AUTH PLAIN) |
| `LW_WEBHOOK_SECRET` | with `notify.webhook` or `automation.callbacks.allowedOrigins` | HMAC key signing every outbound webhook event and callback |
| `LW_RENDER_API_URL_SECRET` | with `renderApi.resultUrls.signedDays` above `0` | HMAC key signing migration API result URLs. Rotating it ends every URL already handed out |
| `LW_SIEM_SECRET` | with `siem.url` | HMAC key signing every forwarded audit batch |
| `LW_OFREP_TOKEN` | with `featureFlags.ofrep`, when the flag service asks for a credential | sent to the flag service as a bearer token, or as `X-API-Key` with `featureFlags.ofrep.auth: "api-key"`. The Helm chart reads it from `secrets.ofrepToken` or from the same key in `existingSecret` |
| `LW_RENDER_WORKER_SECRET` | with a render worker | shared HMAC key; must match the worker |
| `LW_C2PA_SIGNING_KEY` | to sign exports | PKCS#8 private-key PEM |
| `LW_CATALOG_SIGNING_KEY` | when the shell pins a catalog key | ECDSA P-256 private key (PKCS#8 PEM or private JWK JSON) that signs each caller's tool index, tool file digests and verified optional media resources at `/catalog/tools/index.sig.json`. Its public half is served at `GET /api/v1/catalog/public-key`, so a web app from Lolly 1.1.3 served at `/` accepts the catalogue without a rebuild ([the catalogue key](operations.md#the-catalogue-key)). Unset: the catalog is served unsigned, both paths answer 404, and the signature path does so even when the pack carries a build-time signature, because that envelope can never match the index served per caller |
| `LW_BLOBS_S3_CREDENTIAL` | with `blobs.driver: s3` | `<accessKeyId>:<secretAccessKey>` for the blob bucket |
| `<credentialRef>` | per config-managed provider, delivery destination or edge provider | resolved at boot, never persisted |

In development, `LW_SESSION_SECRET` and `LW_LINK_SECRET` fall back to ephemeral randoms, so
sessions die on restart. In production (`NODE_ENV=production`) their absence throws.

::: details Optional media proofs
Optional media proofs come from the mounted publisher's verified catalog
envelope. Original bytes must match its full SHA-256 digest before Lolly Work signs a
caller-scoped resource map. Visible tool and asset entries and the verified,
deterministically filtered preview bundle select that map. Hidden entries never
enter its bundle or tool file map; guest tool metadata is limited to the shared
tool while the public asset feed retains its normal visibility.
`/info/shots/` and fallback share cards can use exact verified bytes from the
mounted `instance.shellDir`. Absent proofs, missing files or changed original
bytes omit the optional resource and require the shell's safe preview fallback.
Resource work is bounded to 4,096 referenced paths, 64 MiB per file and 256 MiB
of checked bytes per view. A source pack without signed media proofs still
supports tool rendering; qualify preview behavior with the paired shell release.
:::

### Server

| Var | Default | What |
|---|---|---|
| `LW_CONFIG` | `./instance.json` | config file **path**. The one Helm, Compose and the standalone server read |
| `DATABASE_URL` | - | Postgres. Unset ⇒ in-memory store (evaluation only) |
| `DATABASE_URL_UNPOOLED` | - | a direct (unpooled) Postgres URL that migrations run over when set; otherwise they use `DATABASE_URL` |
| `LW_AUTO_MIGRATE` | `true` when unset | boot-time DDL. `false`/`0`/`off`/`no`/empty ⇒ no DDL and refuse to start on a pending schema (the HA invariant) |
| `LW_ADMISSION_REPORT_FILE` | unset | path of a Kubewarden preflight record (`scripts/kubewarden-preflight.ts --report`). Setup shows the record as one check, with its date and the Kubewarden version; unset shows nothing. The chart sets the path when `admissionReport.existingConfigMap` is set. See [Admission policy with Kubewarden](admission-policy.md#show-kubewarden-s-answers-to-administrators) |
| `LW_SEED_CONFIG` | - | path to a governance document applied at boot; trusted and idempotent ([governance](governance.md)) |
| `LW_ALLOW_DEV_LOGIN` | - | `1` lets an evaluation instance start with `dev.enabled` beside a real sign-in method at an address other than loopback. Without it the server refuses to start. Production ignores this variable and always refuses. See [the dev provider](identity-providers.md#the-dev-provider) |
| `LW_ALLOW_STALE_SHELL` | - | `1` downgrades the stale-shell boot refusal to a warning |
| `LW_BACKGROUND_POLL_MS` | `1000` | how often the durable render and automation runners look for queued work. `0` sets no timer: work still runs at boot and on submission, so a database that scales to zero can sleep. See [deployment](deployment.md) |
| `LW_LIVE_RELAY_ORIGIN` | - | the bare HTTPS origin of a live-session relay on another origin; added, with its `wss://` form, to the served shell's `connect-src` |
| `LW_RENDER_LEGACY_RESVG` | - | `1` forces the in-process resvg raster path even when a Chromium worker is configured, as a fallback if the worker's raster path misbehaves |
| `PORT` | `8787` | listen port |
| `NODE_ENV` | - | `production` makes secret checks fail-closed |
| `LW_LOG_FORMAT` | `text` | `json` writes one JSON object per log line (and turns the http access line on) for a log pipeline |
| `LW_LOG_HTTP` | off | `1` writes an access line per request in text mode: request id, method, route label, status, ms |
| `LW_UPDATES_CHECK` | `true` | [`updates.check`](#updates). `false` here or in `instance.json` turns the check off |
| `LW_UPDATES_CHANNEL` | `stable` | [`updates.channel`](#updates), over `instance.json` |
| `LW_UPDATES_FEED_URL` | the published chart index | [`updates.feedUrl`](#updates), over `instance.json` |
| `LW_INSTALL_ROUTE` | `other` | [`install.route`](#install), over `instance.json` |
| `LW_RELEASE_NAME`, `LW_RELEASE_NAMESPACE`, `LW_RELEASE_FULLNAME`, `LW_CHART_VERSION` | - | set by the Helm chart: the release, its namespace, its Deployment and the chart version, which the release notice's upgrade commands fill in |

### OpenTelemetry

The standard OpenTelemetry variables turn on OTLP export of traces, metrics and logs.
Nothing is exported until `OTEL_EXPORTER_OTLP_ENDPOINT` (or a per-signal endpoint) is
set. The full list, what is sent and what never is are in
[OpenTelemetry export](operations.md#opentelemetry-export).

| Var | Default | What |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | - | the collector's OTLP/HTTP base URL, usually port 4318 |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` | or `http/json`; gRPC is not supported |
| `OTEL_EXPORTER_OTLP_HEADERS` | - | `key=value` pairs sent with each export, often an API key |
| `OTEL_SERVICE_NAME` | `lolly-work` | the `service.name` resource attribute |
| `OTEL_SDK_DISABLED` | `false` | `true` turns every signal off |

### Serverless entrypoint

| Var | Default | What |
|---|---|---|
| `LW_CONFIG_JSON` | - | the whole config as a **string**. Read only by the serverless function entrypoint (`api/_lib/bootstrap.ts`); the standalone server ignores it |
| `LW_BASE_URL` | - | serverless entrypoint only, with no `LW_CONFIG_JSON`: the `instance.baseUrl` of the inert fallback configuration |
| `LW_BOOT_TIMEOUT_MS` | `30000` | serverless entrypoint only: how long requests wait for a boot before they fail and the next request starts a fresh one |

### Tests and the demo

| Var | Default | What |
|---|---|---|
| `LW_TEST_DATABASE_URL` | - | enables the Postgres conformance leg in `pnpm test` |
| `LW_TEST_S3_ENDPOINT`, `LW_TEST_S3_CREDENTIAL` | - | with `LW_TEST_DATABASE_URL`, run the process-level automation lease acceptance (`tests/automation-leases-process.test.ts`) against a disposable S3-compatible store. The credential is `<accessKeyId>:<secretAccessKey>`; the bucket is `LW_TEST_S3_BUCKET` (default `lolly-work-test`) and is created when missing |
| `LOLLY_OSS_DIR` | `../lolly` | where `pnpm run demo` finds the built OSS web shell |
| `LW_DEMO_MOCK_ASSETS` | - | `pnpm run demo` only: also seeds a mock provider, `demo-dam-large`, with this many synthetic assets (half SVG, half PNG, up to 200000) for checking the shell against a large catalog |

### Render worker

The Chromium render worker is a separate process with its own environment.

| Var | Default | What |
|---|---|---|
| `LW_RENDER_WORKER_SECRET` | - | required: the shared HMAC key, the same value as on the server |
| `LOLLY_WEB_BASE` | - | required: the HTTPS address of the Lolly shell the worker drives (HTTP only for localhost development) |
| `LW_RENDER_TLS_CERT_FILE`, `LW_RENDER_TLS_KEY_FILE` | - | the worker's certificate chain and matching key, read-only files. Required in production |
| `LW_RENDER_TLS_SERVER_NAME`, `LW_RENDER_TLS_CA_FILE` | - | the service name and private CA bundle the worker's own TLS health check uses |
| `LW_RENDER_DEPLOYMENT_MODE` | - | `production` requires TLS; `evaluation` listens over HTTP on loopback only. Unset follows `NODE_ENV` |
| `LW_RENDER_ALLOWED_ORIGINS` | - | comma-separated origins a rendered page may reach even on a private address, such as an internal asset host; plain origins, no paths |
| `LW_RENDER_REQUIRE_USER_NAMESPACE` | - | `1` stops the worker before Chromium starts unless it runs in its own user namespace; Helm sets it when it grants the sandbox capabilities |
| `LW_RENDER_MAX_CONCURRENT` | `4` | renders at once per worker |
| `LW_RENDER_NAV_TIMEOUT_MS`, `LW_RENDER_EXPORT_TIMEOUT_MS` | `30000`, `20000` | per-render timeouts |
| `LW_RENDER_TS_SKEW_MS` | `300000` | the clock skew the request HMAC tolerates between server and worker |
| `LW_RENDER_BROWSER_STARTUP_TIMEOUT_MS` | `30000` | browser startup and recovery budget, from 1000 to 120000 |
| `LW_RENDER_PULL_URL` | - | turns on pull dispatch on the worker side: this instance's HTTPS address (HTTP only for explicit loopback evaluation), with no credentials, query or fragment. The server needs `render.worker.dispatch: "pull"` too |
| `PORT` | `8791` | listen port |
