# Lolly Work API reference

The routes the Lolly Work console, the `lw` CLI and the Lolly apps call, grouped by job, with the
permission each one needs. To render files from a script, start with
[Automate with the Lolly Work API](automation-api.md). That page covers discovery, schemas, the
document verbs, jobs and batches.

Errors are `{ error: { code, message } }` with a matching HTTP status. In the tables, "Action" is the permission the caller must hold ([permissions](permissions.md)),
*member* means any signed-in member and *public* means no session is needed.

A few routes are on the page of their feature: personal data export and
offboarding in [account lifecycle](account-lifecycle.md) and [data lifecycle](data-lifecycle.md),
reverse-proxy sign-in and SCIM ownership in [identity](identity.md), back-channel logout in
[enterprise identity](enterprise-identity.md), the AI policy read in [managed AI](ai-policy.md),
catalog sources and file previews in [file previews](file-preview.md) and the transfer
inventory in [project portability](project-portability.md).

<!--i:eti-user-check-->
## Who can call what

A caller's credential decides which routes the caller can reach. The action in each table then
decides what the caller may do there.

| Caller | How it identifies itself | What it can reach |
|---|---|---|
| A person | the `lw_session` cookie, from signing in on the instance or approving a device sign-in | every route their role and grants allow |
| A service token | `Authorization: Bearer lwt_…` ([service tokens](#service-tokens)) | a scoped token reaches only the routes its scopes open and the action there allows; a token with no scopes reaches routes gated by an action its role holds: automation (but not `GET /render/…`), uploads and file references, catalog submissions of bytes or uploads, fleet, providers, governance export and apply, audit and the telemetry summary. Refused where a person decides or acts: approvals and deliveries to a destination that needs approval (a token holding `approvals.request` may ask for review of its own renders, and such a delivery then waits for a person), live collaboration, telemetry consent, comments, versions, history, access requests, project file uploads and submitting a project file to the catalog |
| A guest | the `lw_guest` cookie, from joining through a guest-edit link | only what the link grants: the document and tool it opens (that tool's files under `/tools/*`, a catalog that lists only that tool and `GET /render/…` for it), its own session and telemetry |
| An agent | `Authorization: Bearer <key>` on `/api/workspace/mcp` only: `POST` for MCP calls, `DELETE` to disconnect ([agent invitations](#project-agent-invitations)) | one project or document, through MCP tools; never the REST API. A service token uses [`/api/v1/mcp`](#organisation-mcp) instead |
| An identity provider | a SCIM bearer on `/scim/v2/*` only ([SCIM](#scim-provisioning)) | the SCIM protocol routes |
| A signed link | the `?s=` signature on `/l/:id`, plus the `lw_link_<id>` cookie for a password link | that link's target |
| A job receiver | the `x-lw-job-token` header on `GET /api/v1/jobs/:id/result` | that one job's result, for 24 hours |
| A metrics scraper | the bearer token in `LW_METRICS_TOKEN` | `GET /metrics` |
| Nobody signed in | no credential | the public routes; on an `open` instance, also the catalog and any tool that no visibility rule hides |

Per-IP rate limits apply to sign-in, signed links, telemetry and automation. Some routes add a
per-person limit, given in their rows. The sizes are in
[configuration](configuration.md#ratelimit).

<!--i:eti-warning-->
## Common error codes

| Code | Status | Meaning |
|---|---|---|
| `UNAUTHORIZED` | 401 | no session, or this deployment is sign-in gated |
| `FORBIDDEN` | 403 | the required action is missing |
| `TOKEN_SCOPE` | 403 | a scoped service token called a route its scopes do not open |
| `OWNER_ONLY_ACTION` | 403 | an owner-only escalation was attempted |
| `GUEST_LINKS_DISABLED` | 403 | guest links are off on this deployment |
| `BAD_SIGNATURE` | 403 | link signature invalid |
| `CONFIG_MANAGED` | 409 | the target is owned by `instance.json` |
| `CONFLICT` | 409 | stale session `rev` - the body's `current` is the server session to rebase on |
| `LINK_EXPIRED` / `LINK_REVOKED` | 410 | the link has passed its expiry, or has been revoked |
| `FORMAT_NOT_ALLOWED` | 415 | from an outbound delivery: the destination does not accept that format |
| `RATE_LIMITED` | 429 | too many requests of one kind from one person; `retry-after` gives the seconds to wait |
| `INVALID_INPUT` | 400 | a required field is missing or malformed |

Render, schema and batch codes, such as `INPUT_LOCKED`, `BRAND_RULE_VIOLATION` and
`RENDER_BUSY`, are in [limits and errors](automation-api.md#limits-and-errors). Each section
below lists the codes of its own routes.

<!--i:eti-link-->
## Connecting apps

A downloaded Lolly app learns about the instance before anyone signs in, then polls one document
while a person works.

### Instance manifest and the connect surface

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/instance` | public | the card a fresh shell reads before sign-in |
| `GET /connect/pack.lolly` | open: public · else member | the hosted signed instance pack; `404` when none is hosted; `ETag` + `If-None-Match` → `304` |
| `GET /api/v1/instance-pack` | `fleet.view` | the hosted pack's metadata (name, version, signed, checksum), or null |
| `PUT /api/v1/instance-pack` | `instance.config` (**owner**) | host a pack cut by the OSS builder; refused unless its instance base is this deployment |
| `DELETE /api/v1/instance-pack` | `instance.config` (**owner**) | stop hosting |

The manifest's shape is
`{ name, accessMode, provider, providerName, loginPath, engineVersion, capabilities, providers,
brand, branding, connect? }`.

- `engineVersion` is the vendored engine pin this deploy serves tools against.
- `capabilities` lists the surfaces the server ships (`catalog`, `collab`, `submit`, `scim`).
- `providers` lists the sign-ins on offer as `[{ id, name, kind, loginPath }]`.
- `branding` is described under [Catalog](#catalog).
- `connect.packUrl` appears exactly while a pack is hosted.

The manifest carries no secrets and no user data. It shares the auth rate-limit bucket. Any
origin may read the manifest (`Access-Control-Allow-Origin: *`, with `OPTIONS` answering the
preflight). A client that adds this deployment's design system by URL fetches this card from its
own page before anyone signs in. The pack is never built here: `build-instance-pack.ts` in the
open-source repository owns the signed format, and the finished pack publishes to this instance.
See "Connecting apps to this instance" in [operations](operations.md).

`brand` is the design system this deployment hosts, for a client that adds one
by URL and keeps it on the device for offline use:

```json
"brand": {
  "profile": "lolly-demo",
  "label": "Lolly Demo",
  "version": "1.2.0",
  "checksum": "sha256-QOn2…",
  "locked": false,
  "packUrl": "https://brand.example/connect/pack.lolly"
}
```

Every field comes from the mounted pack, never from a second copy:

- `profile` is the active brand profile on a profile-aware pack (the one
  `GET /api/v1/brand/profiles` lists), and `null` on a single-brand one;
- `label` is the tokens asset's name;
- `checksum` is that asset's integrity checksum; a client compares the checksum to learn,
  with no download, whether the brand changed since the client copied the brand;
- `locked` mirrors the tokens asset's `brandLock`: a locked brand is authoritative, and a
  client must not offer to customise the brand;
- `version` is the hosted pack's version when one is hosted;
- `packUrl` repeats `connect.packUrl`, so one block gives the brand and where to download the
  pack.

The block is `null` when the pack ships no tokens asset. It changes as soon as an admin switches
brand profile. It states no colours and no font files; those are at `GET /api/brand`.

`GET /connect/pack.lolly` sends a strong `ETag` (the hosted pack's checksum, the same one
`GET /api/v1/instance-pack` reports) with `cache-control: private, no-cache`, so a client
re-checks a pack it holds with one header. The access gate runs first: on a
gated instance an unauthenticated conditional request gets `401` and no tag.

::: details Cross-origin reads of the pack
Cross-origin reads follow the same gate. An **open** instance sends
`Access-Control-Allow-Origin: *` and `Access-Control-Expose-Headers: ETag` (otherwise a browser
hides the tag from script). It answers the `OPTIONS` preflight a conditional GET triggers with
`Allow-Methods: GET`, `Allow-Headers: If-None-Match` and a day of `Max-Age`.

A **gated** instance sends no CORS header on the download or the preflight. A page on another
origin cannot present the session cookie, and browsers refuse a wildcard with credentials. On a
gated instance, sign in on the instance and export the pack, or connect from the desktop app.
:::

### The polled document

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/org-config` | member | the one document a shell polls; ETag'd on policy version and `inboxUnread`, the same count `GET /api/v1/inbox` answers as `unread` for the same `X-Lolly-Client` (its shell and engine selectors apply to both) |
| `GET /api/v1/org-config/preview?groups=a,b` | `policy.edit` | what a member in those groups would receive |

### Client identification

Shells send `X-Lolly-Client` (shell, shell version, engine, platform). The header feeds the
fleet histogram and message targeting and is never trusted for authorization. The OSS shells
add an `install/<id>` token only while their person is signed in. On a request with a live
member session, the token registers the install in the fleet registry. Anonymous and guest
traffic with the same token feeds only the histogram. There is no heartbeat: an install is
seen only when its person uses the instance. Leaving the instance client-side deletes the id.

<!--i:eti-users-->
## People and access

Sign-in, the people on the instance, how new people are invited or ask to join and the machine
credentials that act without a person.

### Sign-in and sessions

| Route | Action | Notes |
|---|---|---|
| `GET /api/auth/config` | public | what the sign-in screen needs (mode, IdP display name, and `providers: [{ id, name, kind, loginPath }]` with `kind` `oidc`, `github` or `password`), plus `instanceName` (`instance.name`), `inviteOnly` (`true` while `idp.admission` is set) and `joinRequests` (`policy.requests.join`: the refusal page offers Ask to join) |
| `GET /api/auth/login` | public | starts sign-in with PKCE: OIDC, or GitHub OAuth 2.0 for `?idp=` naming a `kind: "github"` entry; for a `kind: "password"` entry, the email and password form. With several entries and no `?idp=`, the chooser; `404 NO_IDP` with no sign-in configured |
| `POST /api/auth/password/login` | public | the form (`email`, `password`, `returnTo`, `csrf`) answers `303` to `returnTo` with `lw_session`, or the form again with `400` and one message for an unknown email, a wrong password and a locked address. A JSON body `{ email, password, returnTo? }` answers `{ ok, returnTo }` or `400 INVALID_CREDENTIALS`. A refused admission is `403`; an owner's account reached with a password not set from an owner's link is `403 OWNER_LINK_REQUIRED`. `503 BUSY` with `Retry-After` while too many password checks wait. See [identity](identity.md#email-and-password) |
| `GET /api/auth/password/set?token=…` | public | the page a one-time link opens: the address, read-only, an optional name, and a new password twice. A used, expired or unknown link, or one its issuer may no longer issue, is a `410` page |
| `POST /api/auth/password/set` | public | the form (`token`, `name`, `password`, `confirm`, `returnTo`, `csrf`): spends the link once, sets the password, ends the account's other sessions, signs the person in and answers `303` to `returnTo`. `name` is optional, 1 to 80 characters once trimmed, and becomes the account's display name. `returnTo` is set only by the [invite page](#invite-links-and-access-requests); a value that is not a path on this origin, or none, is `/` |
| `GET /api/auth/callback` | public | verifies the `id_token` (OIDC) or reads the GitHub profile and emails, then mints `lw_session`. A failure a browser sees is an HTML page with a way to start again; an API caller without `Accept: text/html` keeps the JSON error, except GitHub failures, which are always the page |
| `GET /api/auth/link?idp=<id>&returnTo=<path>` | member (cookie) | runs that IdP and links the identity it returns to the current user, then redirects to `returnTo`; no new session. An identity that belongs to someone else is a `409` HTML page. A `password` entry is not linked from here: a `400` HTML page says to ask an admin for a sign-in link, with a link back to `returnTo`. See [identity](identity.md#one-person-several-sign-ins) |
| `GET /api/v1/me/identities` | member | the person's linked sign-ins: `{ identities: [{ idp, subjectHash, displayName, email, emailVerified, linkedAt, lastLoginAt, canUnlink, unlinkBlocked? }], available: [{ id, name, kind, linkPath }] }` |
| `DELETE /api/v1/me/identities/:idp/:subjectHash` | member | `204`: the removal ends every session of the account, and the browser that asked gets a fresh session cookie in the same chain (the same `authAt` and sign-in time, cut at `authAt + sessionMaxHours`; see [identity](identity.md#session-length-and-renewal)). No cookie when the request carried no session cookie of the person's or that chain has reached its cap, and the person signs in again. `409 ACCOUNT_SIGN_IN` for the sign-in the account was created with, `409 LAST_SIGN_IN` for the last one |
| `POST /api/v1/me/revoke-sessions` | member (own session cookie) | sign out on all devices: bumps the caller's own session epoch, so every session they hold ends on its next request, and clears `lw_session` and `lw_guest` on this browser. `204` with `cache-control: no-store`. A service token, a bearer caller or an agent acting for someone gets `401`. Five calls an hour per person, then `429 RATE_LIMITED` with `retry-after: 3600`. Audited `user.sessions.revoked` with `{ self: true }` |
| `GET /api/auth/security` | member (page) | Account security: the person's passkeys, and Add a passkey and Remove when they signed in within the last 10 minutes. Signed out, it redirects to sign-in |
| `GET /api/auth/passkeys/login`, `GET /api/auth/passkeys/client.js` | public (page) | the passkey sign-in page and the script both passkey pages load |
| `POST /api/auth/passkeys/register/options`, `POST /api/auth/passkeys/register/verify` | member, signed in within the last 10 minutes | add a passkey: ask for options, then send the authenticator's `response` with a `label` of 1 to 80 characters. `201 { ok: true }`; `401 REAUTH_REQUIRED` once the 10 minutes have passed, `409 PASSKEY_LIMIT` at 10 passkeys, `400 PASSKEY_REFUSED` when the response does not verify |
| `POST /api/auth/passkeys/authenticate/options`, `POST /api/auth/passkeys/authenticate/verify` | public | sign in with a passkey: options (body `{ returnTo? }`), then the `response`. `200 { ok, returnTo }` with `lw_session`; `400 PASSKEY_REFUSED` for an unknown passkey, a disabled account or a failed check, `400 PASSKEY_EXPIRED` for a used or expired challenge |
| `POST /api/auth/passkeys/:id/remove` | member, signed in within the last 10 minutes | `200 { ok: true }`; `404` when the passkey is not on the account |
| `GET /api/auth/dev?email=…` | public | dev provider only; `404` when `dev.enabled` is false |
| `GET /api/auth/session` | member/guest | the current principal |
| `POST /api/auth/logout` | any | clears both cookies |
| `GET/POST /api/auth/logout-provider` | member signed in through an OIDC provider | sign out of the identity provider as well: the `GET` page asks to confirm, and its form's `POST` ends this browser's Lolly Work sessions and answers `303` to the provider's end-session endpoint. `401 NO_OIDC_SESSION` without an OIDC sign-in, `409 NO_PROVIDER_LOGOUT` when the provider offers no end-session endpoint. See [enterprise identity](enterprise-identity.md) |
| `POST /api/v1/auth/device` | public | start device sign-in: `{deviceCode, userCode, verificationUri, interval, expiresIn}` |
| `POST /api/v1/auth/device/token` | public | the device's poll: `{status}` of `pending`/`denied`/`expired`, or `approved` + the session cookie (single read). The cookie continues the approving browser's chain and ends no later than its `authAt + sessionMaxHours` (`sessionTtlHours` from that sign-in while renewal is off); once that chain has ended the answer is `denied`, audited `auth.denied` with `reason: 'session-max'` |
| `GET/POST /activate` | member (page) | where a person types and confirms a device code - approval binds the approver's identity, so it lives here and nowhere else |
| `GET /api/v1/auth/device/pending` | `fleet.view` | pending codes, oldest first |
| `POST /api/v1/auth/device/deny` | `fleet.manage` | refuse a pending code from the console |

The passkey routes exist only while `instance.baseUrl` is HTTPS on a host name, or
`http://localhost`; a bare IP address gets none. Every passkey `POST` must come from this
instance's origin (`403 ORIGIN_REQUIRED`). A challenge lasts five minutes. The routes share
the `auth` rate-limit bucket.

### People and groups

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/users`, `GET /api/v1/users/:id` | admin/owner role | |
| `POST /api/v1/users/:id/revoke-sessions` | `grant.edit` | sign-out-everywhere: bumps the user's session epoch, every prior cookie and token fails its next request |
| `DELETE /api/v1/users/:id` | `instance.config` (**owner**) | erasure: deletes the row + de-attributes telemetry; `409` while they own unarchived projects, and `409 ERASE_UPLOADS_REMAIN` when some of their [uploads](#uploads) could not be removed first (run it again) |
| `POST /api/v1/retention/run` | `instance.config` (**owner**) | apply the stated retention policy now, including the purge of documents deleted longer ago than `policy.retention.deletedDocumentsDays` (`documentsPurged`, present when that is set), and remove expired unfinished project-file uploads (`projectFilesSwept`), expired [scoped uploads](#uploads) (`uploadsSwept`) and the files of decided approval requests past their retention (`approvalArtifactsRemoved`). With `policy.retention.renderOutputDays` set, it also runs one pass of [output retention](renders.md#hosting-and-recovery) (`renderOutputsExpired`, `renderOutputsRemoved`) |
| `GET/POST /api/v1/groups`, `DELETE /api/v1/groups/:name` | `grant.edit` | |
| `PUT /api/v1/users/:id/local-groups` | `grant.edit` | |
| `POST /api/v1/users/:id/disabled` | `grant.edit` | |
| `GET /api/v1/users/:id/identities` | admin/owner role | that person's linked sign-ins, the same rows as `/api/v1/me/identities`. With a `password` entry configured, also `password: { set, email, lockedUntil? }`: whether the person has a password, the address a new link would be for, and until when it is locked |
| `DELETE /api/v1/users/:id/identities/:idp/:subjectHash` | `grant.edit` | `204`, and every session of that person ends; the same two refusals; an owner's sign-ins are owner-only. Removing a `password` sign-in deletes the password (also from `DELETE /api/v1/me/identities/...`) |
| `POST /api/v1/users/:id/password/unlock` | `grant.edit` | `204`: lifts a lock that wrong passwords set, keeping the password. `404 NO_PASSWORD` when the person has none; an owner's is owner-only |

### Invitations

Who may sign in when `idp.admission` is set, one email address at a time. See
[identity](identity.md#who-may-sign-in) for how sign-in uses an invitation.

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/invitations` | `user.invite` (admin, owner) | every invitation, newest first, revoked ones included; plus `signInUrl`, `admission: { policy, invitations }`, and what an invite message needs: `providers` (the names of the sign-ins on offer), `passwordSignIn` (a `password` entry is configured), `passwordDomains` (`policy.invites.passwordDomains`) and `inviteNote` (`instance.inviteNote`, or `null`). A pending invitation that gives owner access has `link: null` for anyone but an owner |
| `POST /api/v1/invitations` | `user.invite` | body `{ emails: string[], groups?: string[], expiresAt?, passwordSetup?: boolean }`; `201` when anything was created, `200` otherwise. With `groups`, an address that already belongs to an account joins them now (`status: "applied"`) or is left alone (`status: "refused"`, `reason`: `self`, `account-disabled`, `owner-only`). Without `groups`, such an address is `status: "already"` and no invitation is written. A new address follows `policy.invites`: `reason` `invites-not-allowed` or `domain-not-allowed`. Each invitation in the answer carries its `link` and `expiresAt` |
| `POST /api/v1/invitations/:id/link` | `user.invite` | New link: `200 { invitation }` with a new `link`. Every link copied earlier for this invitation, from the console or a project, stops working, and `openedAt` is cleared. Refused for an accepted or revoked invitation, and with `403 OWNER_ONLY` for an admin when the invitation gives owner access; 10 a day per invitation, then `429 RATE_LIMITED` |
| `POST /api/v1/invitations/:id/reinvite` | `user.invite`, with the same group controls as `POST` | Invite again, for an expired or revoked invitation: body `{ expiresAt? }`; `201 { invitation }`, a new invitation with the same address, groups and projects and a new link. `409 ACTIVE_INVITATION { invitation }` when the address already has a live one |
| `DELETE /api/v1/invitations/:id` | `user.invite` | revoke; `404` when the id is unknown or already revoked |
| `POST /api/v1/admin/password-links` | admin or owner session with `user.invite` | body `{ email, purpose: "setup" \| "reset" }`; `201 { url, expiresAt }`: a one-time link to set a password, valid 7 days, which cancels the address's earlier unused links. `404 NO_PASSWORD_SIGN_IN` without a `password` entry, `409 NOT_ADMITTED` for an address admission refuses, `409 ACCOUNT_DISABLED`, `403 OWNER_ONLY` unless an owner asks for an owner's address or for an account that already signs in another way (an admin's own account excepted). The same rules are asked again when the link is used. Service tokens are refused |

::: details What an invitation record holds
```ts
{
  id, email, groups, invitedBy, inviter: { name } | null,
  createdAt, expiresAt, acceptedAt, acceptedUserId, acceptedUser: { name, email } | null, revokedAt,
  status: 'pending' | 'accepted' | 'expired' | 'revoked',
  projects: [{ projectId, name, role, invitedBy: { name } | null }],
  createdVia: 'console' | 'project' | 'request',
  link,                      // the address's personal link; only while pending, else null
  linkVersion, openedAt,     // openedAt: the first sign-in started from a link, or null
  passwordSetup,             // the link may set a password for the address
  password: 'none' | 'set',  // whether the address already has a password
}
```

Absent dates are `null`. `projects` are the projects the person joins on acceptance (empty
for an invitation that only admits and groups), each with the name of the person who added
that project. `createdVia` is `console` (this route), `project` (a project invite) or `request` (an
approved [request](#invite-links-and-access-requests)). `inviter` and `acceptedUser` carry
names for the console; `acceptedUser.email` is the address the account signed in with,
which can differ from the invited one (a GitHub account with the invited address as a
secondary one). POST answers `{ invitations: [...], signInUrl, admission }`: an invitation
carries `created: boolean`, and an address handled without one reads
`{ email, status: "applied" | "refused" | "already", reason?, userIds, groups, created: false }`.
:::

- `emails`: 1 to 200 addresses, trimmed, lowercased and deduplicated. Each must look
  like `local@domain` with no spaces.
- `groups`: local group names, the same slug rule as `POST /api/v1/groups` (letters,
  digits, `.`, `_`, `-`, 64 characters at most), at most 50. Attaching groups carries the
  controls of `PUT /api/v1/users/:id/local-groups`, listed below.
- `policy.invites` applies to each address that gets an invitation: the `allow` tier
  (`invites-not-allowed`) and the `domains` list (`domain-not-allowed`). It does not
  apply to the `applied` branch. `maxTtlHours` is for in-app invites; this route takes
  its own `expiresAt`.
- `expiresAt`: optional ISO 8601 date-time, in the future and within 366 days. It bounds
  acceptance only; an accepted invitation keeps admitting until someone revokes the
  invitation.
- One active (unrevoked) invitation per email. Inviting an address that has one returns
  the existing invitation unchanged with `created: false`. A pending invitation that has
  expired is revoked and replaced.
- `passwordSetup`: the personal link may also set a password for the address, once, while
  it has none (see [setting a password from the link](invitations.md#setting-a-password-from-the-link)). Honoured only
  for an admin or owner while a `password` entry is configured.
  Whoever holds such a link can set the password, so send the link privately.
- Revoking an accepted invitation that belongs to an owner needs the owner role
  (`403 OWNER_ONLY`).
- Inviting an address closes its open request to join, if it has one.

::: note Nothing is emailed
Send each person their `link`, which opens the
[invite page](invitations.md#personal-links) for that invitation.
:::

`signInUrl` is `instance.baseUrl`. Audit actions: `invite.create` (with `via`: `console`, `project`,
`request` or `reinvite`, plus `from` for an invitation made again and `passwordSetup`),
`invite.link` (a new link), `invite.open` (the first sign-in started from a link),
`invite.wrong-account`, `invite.revoke` and `invite.accept` (with `via`: `sign-in`,
`join` or `link`).

::: details The controls on attaching groups
- the caller also needs `grant.edit` (`403 FORBIDDEN`);
- a group that maps to the owner role needs the owner role (`403 OWNER_ONLY`);
- a group that maps to any role above the caller's is refused (`403 ROLE_ESCALATION`);
- a group holding a grant for an owner-only action needs the owner role
  (`403 OWNER_ONLY_ACTION`);
- each group must be in the local registry (`400 UNKNOWN_GROUP`). An owner may also name an IdP
  group or a role group, which the first admitted sign-in adds to the registry;
- an address that already belongs to an account gets the groups at once (`status: "applied"`,
  with the `userIds` changed), under the same controls, and is refused for your own account
  (`self`), a disabled one (`account-disabled`) and an owner's unless an owner is inviting
  (`owner-only`). Only an account that has shown it holds the address counts: a sign-in whose
  IdP verified the address, a trusted source (the reverse proxy, an IdP set to
  `emailVerification: "trusted"`), an accepted invitation for the address, or an account provisioned with
  no sign-in yet. An account that only claims the address gets an invitation, which a verified
  sign-in has to accept.
:::

### Workspace invite links

One address that many people create an account through ([how they work](invitations.md#one-link-for-many-people)).
These routes take a person's session. Someone who holds `user.invite` manages every link, and anyone
else who may invite new people manages only their own.

| Route | Who | Notes |
|---|---|---|
| `GET /api/v1/invite-links` | anyone who may invite new people | `{ available, groups, signIns, links }`: whether this person can make a link here, the groups they can give, the sign-ins the page offers and the links, newest first |
| `POST /api/v1/invite-links` | the same | body `{ name?, maxPeople?, expiresAt?, groups?, opens? }`; `201 { link }`. `maxPeople` is 1 to 10000, or `null` for no maximum. `expiresAt` is at most 366 days away, and 7 days when left out. `opens` is `{ toolId, params? }`, the tool a new person sees first. `403 INVITES_NOT_ALLOWED`, `403 GROUP_NOT_FOR_LINKS`, `403 LINK_TOO_LONG` (past `invites.linkMaxHours` in `GET /api/v1/org-config`), `409 TOOL_NOT_FOR_NEW_PEOPLE`, and after 50 new links in a day `429 RATE_LIMITED` |
| `PATCH /api/v1/invite-links/:id` | the same | body `{ name?, maxPeople?, expiresAt? }`; `200 { link }`. Asks for the same rights as making the link. The address does not change |
| `DELETE /api/v1/invite-links/:id` | the same | turn the link off; `204` |
| `GET /l/team/:token` | public | the page. Opening the page writes nothing |
| `POST /api/auth/join` | public form | the page's form: `token`, `csrf` and `idp`. Starts that sign-in |

A link reads `{ id, name, url, groups, maxPeople, joined, expiresAt, createdAt, createdBy, status, pause?, opens }`.
`status` is `live`, `full`, `ended`, `off` or `paused`, and `pause` says why: `inviter`, `groups` or
`invitations`. The token is signed over the link's id and is never stored.

A guest link to a tool takes `"accounts": true` or `"accounts": { "maxPeople": 25 }` in
`POST /api/v1/links`, which adds the workspace's sign-ins to its landing page.

### Invite links and access requests

Every pending invitation has a personal link, `<baseUrl>/l/invite/<token>`, and each project
on it has a link of its own. The token is signed with `LW_LINK_SECRET` (the previous key
still verifies during a rotation) over the invitation id, the project id (none for the
workspace link) and the invitation's link version. The token is never stored. A token
identifies an invitation and never admits anyone: the person still signs in with the invited
address.
New link raises the version, so every earlier link stops working. See
[personal links](invitations.md#personal-links) for the pages and the sign-in they start.

**Pages and forms.** Server-rendered HTML in English, with no script.

| Route | Who | Notes |
|---|---|---|
| `GET /l/invite/:token` | public; reads the session cookie when there is one | the invite page. `200` while the invitation is pending or accepted, `410` once it has ended. Unknown, malformed, revoked and replaced tokens all get the same `410` "This link no longer works" page. Reading it changes nothing, so a chat preview or a mail scanner leaves no trace. `link` rate-limit bucket |
| `POST /api/auth/invite` | public; `join` needs a session | the invite page's forms: `token`, `csrf`, `action` (`start`, `password` or `join`), `idp` (for `start`) and `prompt` (`select_account`, optional). `start` records the first opening, then answers `302` to that IdP, or `200` with the email and password form. `password` answers `200` with the set-password form when this invitation may set one, else the invite page again with an error line. `join` accepts the invitation for a signed-in account that holds the address and answers `303` to the project, or `200` with the wrong-account page. A dead or ended token gets its `410` page. `auth` rate-limit bucket |
| `POST /api/auth/request` | public, with a valid `ask` token | the forms on the refusal and wrong-account pages: `ask`, `csrf`, `action` (`join`, `switch` or `withdraw`) and `note` (optional, at most 280 characters). `200` "Request sent" whether the request was created, was already open or was held by a cap; `withdraw` answers "Request withdrawn". An expired `ask` token or form is a `403` "This page expired" page. `auth` rate-limit bucket |

::: details Form checks, page headers and the ask token
Every form carries the `lw_form` double-submit nonce (a cookie on `Path=/api/auth`) and
passes the Origin check. The pages are sent with `cache-control: no-store`,
`x-content-type-options: nosniff`, `referrer-policy: strict-origin`,
`x-robots-tag: noindex, nofollow` and
`content-security-policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'`.
The `ask` token is minted only on a page the server renders after it verified a sign-in
(the refusal and wrong-account pages). It lives 30 minutes, travels in a hidden form field
and carries the verified address, so nobody types the address on a request.
:::

**Project join links.** A manager can also make one reusable link that anyone may open to
join a project, or one document in the project, with a fixed role. Opening the link changes nothing;
joining takes a signed-in account or, when the link allows new people, a personal
invitation for the address the person enters.

| Route | Who | Notes |
|---|---|---|
| `POST /api/v1/projects/:id/invite-links` | manager | body `{ role: "viewer" \| "commenter" \| "editor", sessionId? }`. `201 { id, role, allowNewPeople, url, expiresAt }`, or `200` with the caller's own live link of the same kind. A link lasts 7 days, or `policy.invites.maxTtlHours` when that is shorter. `allowNewPeople` is true when the caller may invite new people. `403 ROLE_NOT_ALLOWED` for a role `policy.invites.projectRoles` leaves out, `409 PROJECT_ARCHIVED`, and after 50 new links in a day `429 RATE_LIMITED` |
| `GET /api/v1/projects/:id/invite-links` | manager | `{ links }`: the project's links that still work |
| `DELETE /api/v1/projects/:id/invite-links/:link` | manager | revoke; `204` |
| `GET /l/join/:id?s=…` | public; reads the session cookie | the join page. A link stops working (`410`) once its maker is disabled or no longer a manager, the project is archived, the document is deleted or the role is no longer allowed |
| `POST /api/auth/project-link` | public form | the join page's form: `id`, `sig`, `csrf`, `action` (`join` or `new`) and `email` (for `new`). `join` adds the signed-in person and answers `303` to the project; `new` makes an invitation for the address and answers `303` to its invite page, at most 50 addresses an hour per link |

**Requests.** JSON routes with the session cookie. Service tokens are refused.

| Route | Who | Notes |
|---|---|---|
| `POST /api/v1/projects/:id/access-requests` | member (no guest) | Ask for access, or Ask to edit: body `{ role: "viewer" \| "editor", note? }`. Always `202 { "ok": true }`: an unknown or archived project, access the caller already has, a request already open and requests switched off all get the same answer, so filing reveals nothing. A note over 280 characters is `400 INVALID_INPUT`. After 20 requests in a day, `429 RATE_LIMITED` with `Retry-After` |
| `POST /api/v1/sessions/:id/access-requests` | member (no guest) | the same for a session link: the server finds the session's project and records the session the request came from. Shares the daily quota |
| `GET /api/v1/access-requests/mine?projectId=…` or `?sessionId=…` | member | `{ requests: MyRequest[] }`: the caller's own requests for that target, open or answered in the last 30 days, newest first |
| `POST /api/v1/access-requests/:id/withdraw` | the requester | body `{}`; `200 { request: MyRequest }`, or `404` for anyone else |
| `GET /api/v1/access-requests?status=open\|answered&since=…` | member | `{ requests: RequestView[] }`: the requests the caller may answer now, and nothing for someone who answers none |
| `POST /api/v1/access-requests/:id/approve` | an approver, checked again now | body `{ role? }` (project requests; the role asked for when absent). `200 { request, outcome, invitation?, link?, message? }`, with `outcome` one of `added`, `already`, `invited` or `moved`. `message.text` is a ready-to-send line for an approved join, for example "You can now sign in to Example Studio. Open https://work.example.com and sign in as sam.k@example.net with GitHub." |
| `POST /api/v1/access-requests/:id/decline` | an approver | body `{}`; `200 { request }` |

::: details The request records
```ts
type MyRequest = { id, status, role, createdAt, answeredAt, answerRole };
type RequestView = {
  id, kind: 'project' | 'join' | 'switch',
  status: 'open' | 'approved' | 'declined' | 'withdrawn' | 'superseded' | 'expired',
  email, name, provider,     // provider: the display name of the sign-in that proved the address
  note, role, currentRole,   // currentRole: the requester's access when they asked
  project: { id, name } | null, session: { id, name } | null,
  invitation: { id, maskedEmail, inviter } | null,   // switch requests only
  createdAt, expiresAt, answeredAt, answeredBy: { name } | null, answerRole,
};
```
:::

Who may answer, what each approval does and how requests close are in
[asking for access](invitations.md#asking-for-access) and [asking to join](invitations.md#asking-to-join). The
race rule: an approver is checked again on every list, approve and decline, against the project
stored on the request, never an id the client sends. Exactly one answer wins, because approve
claims the request first, then acts. If the action then fails on a database error, the answer is
`500`, the request stays approved, the audit row records `effect: "failed"` and a manager adds
the person by hand.

::: details Access request error codes
| Code | Status | Meaning |
|---|---|---|
| `ALREADY_ANSWERED` | 409 | someone answered first; the body's `request` says who and how |
| `FORBIDDEN` | 403 | the caller may not answer this request now, for example a manager since demoted |
| `REQUESTER_UNAVAILABLE` | 409 | the requester's account is disabled; the request closes as `expired` |
| `PROJECT_ARCHIVED` | 409 | the project was archived; the request closes as `expired` |
| `INVITATION_ENDED` | 409 | a switch request whose invitation is no longer pending; the request closes as `expired` |
:::

Audit actions: `access.request`, `access.request.held` (held by a cap; `reason`
`per-email`, `workspace-cap` or `per-invitation`), `access.approve`, `access.decline`,
`access.withdraw` and `access.supersede`, each with subject `request:<id>` (a held request
stores nothing, so its subject is `request`). A note is recorded only as its length
(`noteChars`), never its text, and no payload holds a token.

### Service tokens

| Route | Action | Notes |
|---|---|---|
| `POST /api/v1/tokens` | `token.manage` (**owner**) | mint: body `{ label, role?, scopes?, tools?, ttlDays?, limits? }`. `label` says which automation holds the token (up to 80 characters). `scopes` lists `render`, `documents`, `files`, `delivery`, `catalog.read`, `audit.read` or the opt-in `approvals.request`, and a route no listed scope opens answers `403 TOKEN_SCOPE`. `limits` takes the figures `PUT …/limits` takes. With `scopes` and no `role` the token takes the `automation` role; with no `scopes`, `role` is required and is any role but `guest` or `automation`. `tools` lists up to 64 tool ids and needs the `render` or `documents` scope. `ttlDays` is a whole number from 1 to 365 (90 by default). `201` with the token record and `token`, the secret (`lwt_…`), which appears in this response and never again |
| `GET /api/v1/tokens` | `token.manage` (**owner**) | `{ tokens, legacyUnboundedCount, scopeVocabulary }`: each token's role, `scopes`, `tools` (`null` when it has none), expiry, last-used and revocation state, never secrets, and every scope with a plain-language `label` and `description` |
| `DELETE /api/v1/tokens/:id` | `token.manage` (**owner**) | revoke: `200 { ok: true }`, or `404` for a token that is unknown or already revoked; the very next use gets `401` |
| `PUT /api/v1/tokens/:id/limits` | `token.manage` (**owner**) | body `{ limits }`: `callsPerMinute`, `rendersPerDay` and `rendersPerMonth`, each a whole number or `null` for no cap. A key left out takes the programme's or the instance's figure, and `limits: null` clears the token's own figures. See [limits and usage](partner-agents.md#limits-and-usage) |
| `PUT /api/v1/tokens/:id/programme` | `token.manage` (**owner**) | body `{ programme, company? }` places the token in a partner programme, and optionally one company in it; `{ programme: null }` takes it out. An admin or owner token is never placed (`400 TOKEN_NOT_SCOPED`), and a token minted for a programme stays there (`409 PROGRAMME_TOKEN`) |
| `GET /api/v1/tokens/:id/usage?from=&to=&by=` | `token.manage` (**owner**) | what the token did, as counts only, by day or week. [What agents did](partner-agents.md#limits-and-usage) describes the counts |

A minted token is sent as `Authorization: Bearer lwt_…` and resolves to a synthetic
principal with the token's role and no groups. Permissions, grants and audit treat the token
like any member (`user:svc_<id>` actor). Scopes are checked first and only narrow access: the
route's own action check still runs. [Who can call what](#who-can-call-what) lists where a token
is accepted and refused. [Automate with the Lolly Work API](automation-api.md) lists the scopes
and shows a first call. See [service tokens](enterprise-identity.md#service-tokens).

### Organisation MCP

| Route | Auth | Notes |
|---|---|---|
| `POST /api/v1/mcp` | service token | MCP over Streamable HTTP, with no session. Each tool call runs the route it mirrors as the token |
| `GET /api/v1/mcp` | service token | `405`, because the endpoint has no server-to-client stream |

A person's session gets `401 SERVICE_TOKEN_REQUIRED`, and a request from another origin gets
`403 ORIGIN_REFUSED`. [Connect an agent over MCP](automation-api.md#connect-an-agent-over-mcp) lists the
tools and the route each one runs.

The endpoint serves brand context as `lolly-work://` resources, and the same reads answer over
REST for a service token:

| Route | Scope | Answers |
|---|---|---|
| `GET /api/v1/context`, `/context/me`, `/context/brand` | any | the reads on offer, who the token is and what it may do, and the brand it draws with |
| `GET /api/v1/context/brand/design-md`, `/tokens`, `/agents-md`, `/checks`, `/skills[/:slug/*]` | `catalog.read` | the brand's DESIGN.md, tokens, AGENTS.md, checks and skills |
| `GET /api/v1/context/partner/company[/logo/:surface]`, `/partner/templates`, `/partner/kit[/logo/:surface]` | `catalog.read` | a partner token's own company and logos, its templates and its partner kit |

[What an agent reads](partner-agents.md#what-an-agent-reads) says what each holds.

### SCIM provisioning

An owner mints the bearer with a session cookie. The IdP calls the protocol routes with that bearer.
See [SCIM provisioning](enterprise-identity.md#scim-provisioning).

| Route | Auth |
|---|---|
| `POST/GET /api/v1/scim/tokens`, `DELETE /api/v1/scim/tokens/:id` | `scim.manage` (owner) |
| `GET /scim/v2/ServiceProviderConfig` | SCIM bearer |
| `GET/POST /scim/v2/Users`, `GET/PATCH/DELETE /scim/v2/Users/:id` | SCIM bearer |
| `GET/POST /scim/v2/Groups`, `GET/PATCH/DELETE /scim/v2/Groups/:name` | SCIM bearer |

`GET /scim/v2/Users?filter=userName eq "…"` (and `externalId eq "…"`) is the existence check
an IdP runs before create. `active=false` on a User `PATCH` (or a `DELETE`) deprovisions:
disable + session-epoch bump. Group membership maps to each user's local groups.

<!--i:eti-folder-shared-->
## Projects and documents

Projects, the documents (sessions) inside them, who can open them, their saved versions and
comments and the live room where people and agents edit together.

### Projects and sessions

| Route | Action |
|---|---|
| `GET /api/v1/projects` | member: every project they can open (admins all), including projects shared with everyone on the instance. Archived projects are left out unless you pass `?archived=1`. Rows carry `myRole`, `updatedAt`, `updatedByName`, `via` (why they can open it: `owner`, `member`, `group`, `custom-group`, `everyone` or `admin`), `audience` (`restricted` or `instance`), and their own `listed` (`pinned` or `hidden`) and `lastOpenedAt`. A shell lists a project as the person's own when `via` is a relationship, or when they pinned it or opened it recently and did not hide it; the rest is found by browsing |
| `POST /api/v1/projects/:id/opened` | viewer - records that the caller opened the project, for their own recent list; `200 { lastOpenedAt, listed? }`. Visible to nobody else and never used for who viewed what |
| `PUT /api/v1/projects/:id/listing` | viewer - body `{ listed: "pinned" \| "hidden" \| null }`: keep the project in the caller's own list, keep it out, or follow the default |
| `POST /api/v1/projects` | `project.create` |
| `PATCH /api/v1/projects/:id` | manager of the project or `project.manage` - name, visibility, archive; `ownerId` (transfer to an enabled member; audited `project.transfer`) needs the owner or `project.manage`, and keeps the previous owner on the project as a manager (audited `project.member.add` with `via: 'transfer'`) unless their account is disabled. A directory group taken out of `visibility` loses its sharing role too, so adding it back starts at editor |
| `GET /api/v1/projects/:id/folders` | viewer; `{ folders: [{ id, projectId, parentId, name, createdAt, createdBy, items: [{ kind, ref }] }] }` |
| `POST /api/v1/projects/:id/folders` | editor and `session.edit`, project not archived; `{ name, parentId? }`; `201 { folder }`. An omitted or null parent creates a folder at the project root |
| `PATCH /api/v1/projects/:id/folders/:folderId` | editor and `session.edit`; `{ name }` renames a folder |
| `PUT /api/v1/projects/:id/folders/:folderId/parent` | editor and `session.edit`; `{ parentId }`, a folder in this project or `null` for the root, moves the folder. `200 { parentId }`; `400 INVALID_INPUT` for a parent outside the project or inside the folder itself |
| `DELETE /api/v1/projects/:id/folders/:folderId` | editor and `session.edit`; `204`. The folder's documents, files and subfolders move up to its parent folder, or to the project root |
| `PUT /api/v1/projects/:id/folders/items/:kind/:ref` | editor and `session.edit`; `{ folderId }` moves a session or finished file into a folder in this project. Null returns it to the project root. Changes no document content or file bytes |
| `GET/POST /api/v1/projects/:id/sessions` | viewer / editor and `session.create`. List rows carry `updatedByName` |
| `GET /api/v1/sessions/:id`, `GET …/revisions` | viewer. The full session carries `myRole`, the caller's effective project role; workspace capabilities still apply |
| `PUT /api/v1/sessions/:id` | editor and `session.edit`. Session bodies (this and the `POST` above) may be up to 4 MiB; other routes take 512 KiB |
| `DELETE /api/v1/sessions/:id` | `session.delete`, editor, and the caller must be the session's creator or a manager of the project (its owner, a manager member, or a holder of `project.manage`; admins and owners hold it by default and a deny grant applies to them too) |
| `GET /api/v1/projects/:id/members` | viewer - who is on the project, with more for managers; the shape is [below](#the-members-answer) |
| `POST /api/v1/projects/:id/invite` | manager - body `{ emails, role, passwordSetup? }`; `200 { results: [{ email, status: added \| invited \| already \| refused, reason?, invitationId?, link?, expiresAt? }], link, message }`. A result's `link` is that address's own invite link for this project; the top-level `link` is `<appUrl or baseUrl>/#/team/project/<id>`. `message: { workspace, inviter, providers, note? }` is what Lolly needs to compose an invite message. `passwordSetup` is honoured only for an admin or owner with `user.invite` while a `password` entry is configured. New addresses follow `policy.invites`. A caller without `user.invite` may send 100 addresses an hour (`429 RATE_LIMITED`). Reasons are listed in [inviting people to a project](invitations.md#invite-people-to-a-project) |
| `PATCH /api/v1/projects/:id/members/:userId` | manager - body `{ role }`; `409` for the owner |
| `PUT /api/v1/projects/:id/members/:userId/expiry` | manager - body `{ expiresAt }`, an ISO time in the future or `null` to clear; within `policy.sharing.maxGrantDays`. A membership past its end date gives no access and stays listed so it can be extended; sharing with the person again, an accepted invitation or an approved request also restores it, with no end date. Editors who may share cannot set end dates: an end date a minute away is a removal, and removal is for managers. `409` for the owner |
| `GET /api/v1/projects/:id/sharing` | viewer - `{ general: { audience: restricted \| instance, role }, grants: [{ principal: { kind: group, name } \| { kind: custom-group, id, name, memberCount }, role, expiresAt? }], expiries, settings: { viewersCanComment, viewersCanExport, editorsCanShare }, policy: { audiences, instanceMaxRole, roles, customGroups, maxGrantDays? }, canManage }`. `expiries` maps member ids to end dates, for managers only. `viewersCanComment: false` stops viewers creating comments and replies (`403`). `viewersCanExport` is advice to shells only: a viewer can render on their own device, so the server cannot enforce that restriction. Read by `@lolly-tools/core/sharing-v1` `readShareState` |
| `PUT /api/v1/projects/:id/sharing` | manager, or an editor when `settings.editorsCanShare` is on - any of `{ general, grants, settings }`. `grants` replaces every group grant; a directory group leaves the project's visibility when it leaves `grants`. Only a manager gives or takes manager access or changes `editorsCanShare`. `403 AUDIENCE_NOT_ALLOWED` / `ROLE_NOT_ALLOWED` / `GROUPS_OFF` follow `policy.sharing` and `policy.invites.projectRoles`; audited `project.sharing` |
| `GET /api/v1/share-groups` | member - the groups the caller owns, manages or belongs to: `{ groups: [{ id, name, description?, memberCount, myRole: owner \| manager \| member }], enabled }` |
| `POST /api/v1/share-groups` | `group.create` - body `{ name, description?, add?: [userId \| email] }`; the caller becomes the owner. People must be ones the caller already shares a project or group with, or an exact address of an enabled member. At most 100 owned groups and 500 people a group |
| `GET /api/v1/share-groups/people?q=…` | member of the instance (not a guest or a service token), while `policy.sharing.customGroups` is on (`403 GROUPS_OFF`) - suggestions for adding people: `{ people: [{ id, name }], truncated }`, drawn only from the caller's projects and groups (an exact address also matches). Never carries an address. At most 60 lookups a minute per person (`429 RATE_LIMITED`) |
| `GET/PATCH/DELETE /api/v1/share-groups/:id` | members read `{ …summary, members: [{ id, name, role }] }`; the owner and managers `PATCH { name?, description?, add?, remove? }`, the owner also `{ managers }`, and any member may `PATCH { remove: [own id] }` to leave; the owner or an admin deletes. Audited `share-group.*` |
| `DELETE /api/v1/projects/:id/members/:userId` | manager, or the member themselves; `204` |
| `DELETE /api/v1/projects/:id/invitations/:invitationId` | manager - takes the project off the invitation; a project-made invitation (`createdVia: "project"`) left with no project is revoked, a console invitation never is; `204` |
| `POST /api/v1/projects/:id/invitations/:invitationId/link` | manager, for an invitation that carries this project - New link: `200 { link, expiresAt }`. Every earlier link for the invitation stops working, the console's included. 10 a day per invitation, then `429 RATE_LIMITED` |
| `POST /api/v1/projects/:id/invitations/:invitationId/reinvite` | manager who may invite new people - Invite again, for an expired entry: `200` with one result row, the same shape as `invite`. Counts toward the hourly invite quota |
| `POST /api/v1/projects/:id/access-requests` | member - Ask for access or Ask to edit; see [access requests](#invite-links-and-access-requests) |
| `POST /api/v1/sessions/bulk` | `session.edit` and `project.manage`; only sessions in projects where the caller is an editor |
| `GET /api/v1/collab/invitees?sessionId=…&q=…` | member with read access to the session |
| `POST /api/v1/collab/invites` | `collab.edit` (= `session.edit`) |
| `POST /api/v1/collab/sessions/:id/socket-ticket` | signed-in member (session cookie) with read access to the session and `collab.join` - a one-use ticket for [the collab socket](#the-collab-socket): `200 { ticket }` |
| `GET /api/v1/collab/rooms` | `telemetry.view` - live room census for the console |
| `GET/POST /api/v1/collab/nearby` | `collab.join` - the nearby-discovery handover lane |

Roles on a project (viewer, commenter, editor, manager, owner) are in
[people and roles](team-projects.md#people-and-roles). A commenter reads and comments like a viewer and
never changes artwork. A viewer or commenter asked to write gets `403 READ_ONLY`;
someone who cannot see the project gets `403 FORBIDDEN`.

**Session writes are compare-and-set, never last-writer-wins.** `PUT` requires the `rev`
you read. A stale `rev` answers `409 CONFLICT` with the **full current server session** in
`current`; the client keeps the local edit and rebases, and nothing is silently overwritten.
`bulk` applies per-session CAS over a matched snapshot: a session someone edited between
preview and apply is **skipped, not stomped**, and reported as `skipped: [{ sessionId, rev }]`
in the response (re-run to retry). Every refused write is audited as `session.conflict` (ids
and revs only, never input values) and counted in `GET /api/v1/stats/overview`'s
`sessions.conflicts30d`.

Each accepted `PUT`, and each session a `bulk` apply changes, is stored as one commit: the
new document, its entry in `GET /api/v1/sessions/:id/revisions` and a `save` version. A
`PUT` also carries its `session.update` audit entry when
`policy.activity.auditSessionUpdates` is on. A write that fails stores none of them. A
restore on a host without a collaboration gateway, and the recovery of a live room's
unsaved work after a crash, are stored the same way. A live room's own edits reach the
revisions list when the room closes.

While a live collab room holds a session, no `rev` can be written: `PUT` and `DELETE`
answer `409 COLLAB_ACTIVE` (no `current`, and not audited as a conflict), and `bulk` skips
the session with `reason: "collab-active"` in its `skipped` entry. Save again once the room
closes.

`invitees` autocompletes over **eligible principals only**: project members with
`collab.join`, never the directory. The admin/owner "sees every project" bypass does not make
someone invitable. It matches a prefix of the display name, is capped, leaves out the caller and
returns no email addresses: a person is named by first and last name, or by the part of their
address before the "@". `invites` enforces the same rule on the server and delivers through the
inbox (`kind: "collab"`, `data.sessionId` for the deep link); re-inviting refreshes the pending
message instead of adding a second.

#### The members answer

`GET /api/v1/projects/:id/members` answers:

```ts
{
  myRole, canTransfer,
  members: [{ userId, name, email?, role, via, addedAt, isMe? }],
  effective?, effectiveTruncated?, adminAccess?, invitations?, requests?,
}
```

- `email`, `effective`, `adminAccess`, `invitations` and `requests` are for managers only.
  `isMe: true` marks the caller's own row, and `via` is `owner` or `member`.
- `canTransfer` says whether the caller may hand the project on, by the test `PATCH` applies to
  `ownerId`.
- `effective` lists the people who can open the project without a member row:
  `[{ userId, name, role, via: group | admin, group?, isMe? }]`, no email, disabled accounts left
  out, sorted by name and capped at 200 (`effectiveTruncated: true`). Group rows cover only the
  groups the caller is in, unless the caller is an admin or owner.
- `adminAccess` is `listed` for an admin or owner caller, who also gets the `admin` rows, and
  `note` for any other manager, who gets no `admin` rows and sees group rows at the level the
  group gives; see [who can see who has access](team-projects.md#who-can-see-who-has-access).
- `invitations` lists the pending invitations that carry the project and those that expired in
  the last 30 days: `{ id, email, role, createdAt, expiresAt?, status: pending | expired,
  openedAt?, invitedByName?, passwordSetup, link? }`, where `link` is the personal link for this
  project's entry, while pending.
- `requests` lists the open requests for the project:
  `{ id, userId, name, email, role, currentRole, note?, createdAt, viaSession?: { id, name } }`.

### Share links

| Route | Action |
|---|---|
| `POST /api/v1/links` | `link.create` (`link.create-guest` for `guest-edit`) |
| `GET /api/v1/links[?all=1]` | member (own links; `all=1` needs the admin view) |
| `POST /api/v1/links/:id/revoke` | own link, or `link.revoke` |
| `GET /l/:id?s=…[&name=…]` | public (the signature *is* the authorization); a password link also needs its cookie. A browser opening a guest link gets its landing page, which admits nobody |
| `POST /l/:id?s=…[&name=…]` | public: checks a password link's password and sets its cookie; the guest landing's form joins here (`name`, `password`) and is answered with `303` into the app |
| `GET /l/:id?s=…&zip=1`, `…&asset=<id>[&dl=1]` | public - a collection link's zip-all, and one member of that set (an id it does not name is `404 NOT_IN_COLLECTION`) |

**Open links.** A `share`, `embed` or `download` link to a tool can let its recipients change
the render. Mint it with `"open": true` in the target:

```json
POST /api/v1/links
{ "kind": "embed", "target": { "toolId": "battlecards", "params": { "t": "Competitor,Strength~VMware,Price" }, "format": "svg", "open": true } }
```

The recipient then adds the tool's own URL params to the link, as a share link carries them
(`…?s=…&t=…&format=png`). Each param they set replaces the baked one, and each new set renders
a new asset with its own `ETag`. They can also change `format` and the size (`w`, `h`, `unit`,
`dpi`). The tool's policy still applies: a locked, hidden or disallowed input answers `422`
(`INPUT_LOCKED`, `INPUT_HIDDEN` or `INPUT_NOT_ALLOWED`). The link's signature, expiry,
revocation and password work as on any link. Opening a link needs `export.server` for the tool as well as `link.create`,
because a link only hands on what its maker can do (`403` otherwise). A guest link, an asset
link or a collection link cannot be open (`400`). Without `open`, a link ignores any params
added to its URL.

**Password links.** The password goes in the body of `POST /l/:id?s=…`, as the form field
`password` or as JSON `{"password": "…"}`. The answer sets an HttpOnly cookie, `lw_link_<id>`,
with `Path=/l/<id>`, lasting 12 hours at most and never past the link's expiry. A form gets a
`303` back to the link and JSON gets `200 {"ok": true}`. A browser that opens a password link
without the cookie gets a page with that form. Password links answer `private, no-store`,
because the cookie, not the URL, decides who reads them. See
[password links](sharing.md#password-links).

A wrong password is `401 PASSWORD_INCORRECT`. Ten wrong passwords from one address within 15
minutes lock the link for that address (`429 PASSWORD_LOCKED` with `Retry-After`).

::: warning `&pw=` puts the password in the address, and stops working later
`&pw=…` on the `GET` is deprecated as of Lolly Work 1.1.2. Lolly Work 1.2.0 still accepts the parameter: the
answer carries a `Deprecation` header and sets the same cookie, and the server logs one warning
per link. A later release refuses `&pw=`, so send the password in the body of the `POST`.
:::

`GET /render/<toolId>.<format>`, which renders from the inputs in a URL, is in
[render from a URL](automation-api.md#render-from-a-url).

### Session versions

Saved versions of a document. What is kept, and for how long, is
in [data lifecycle](data-lifecycle.md#session-versions). Every route needs a signed-in
person (a service token gets `401`), current session read access (`404`, `403`, `410`
as for the session) and `session.view`. Saving, naming, pinning and restoring also need
editor access and `session.edit` (`403 READ_ONLY`) and a project that is not archived
(`409 PROJECT_ARCHIVED`). Deleting needs a manager of the project (`403 FORBIDDEN`).

| Route | Result |
|---|---|
| `GET /api/v1/sessions/:id/versions?limit=&before=` | `200 { versions, before? }`, newest first. `limit` is 1 to 100 (30 by default); `before` is a version id to page on from, and the answer carries one when a full page came back. `cache-control: private, no-store` |
| `GET /api/v1/sessions/:id/versions/:versionId` | `200 { version }` with its `inputs` and `meta` |
| `POST /api/v1/sessions/:id/versions` | Save the document as it is stored now, with a name: `{ label, requestId }`, a label of 1 to 120 characters. `201 { version }`; the same `requestId` again answers `200` with the first version. Audited `session.version.save` |
| `PATCH /api/v1/sessions/:id/versions/:versionId` | Name, rename or pin a version: `{ annotationRev, label?, pinned? }`, below. `200 { version }`. Audited `session.version.annotate` |
| `POST /api/v1/sessions/:id/versions/:versionId/restore` | Restore it: `{ requestId }`. `200 { revision, live, restored, before, skipped, vetoed }`, below |
| `DELETE /api/v1/sessions/:id/versions/:versionId` | Delete it, with its restore pair. `200 { deleted: true }`. Audited `session.version.delete` |

A version is `{ id, sessionId, rev, kind, label?, contributors, createdBy?, createdByName?,
restoredFrom?, beforeId?, bytes, at, pinned, annotationRev }`. `kind` is `auto`, `close`,
`save`, `named`, `restore` or `before` (the document a restore replaced). `contributors`
are `{ id, kind, edits, name }` for the people and agents who edited since the previous
version; guests are counted together as one entry named "Guest". Names never carry
an email address.

**Name and pin.** `PATCH` changes only a version's `label` and `pinned`. Send the
`annotationRev` you read with the version, and `label` (1 to 120 characters, or `null` to
remove the name), `pinned` (`true` or `false`) or both; a field you leave out keeps its
value. Each change adds one to `annotationRev`. When someone else changed the name or pin
since you read the version, the answer is `409 VERSION_CHANGED` with the current `version`
in the error. A request for the name and pin the version already has answers `200` and
changes nothing. A version saved with a name can be renamed but keeps a name (`400`). A
named or pinned version is kept: history never removes it for age or space. It counts
against the named limits of the person who first named or pinned the version, until neither
name nor pin is left.

**Restore.** On the long-lived server a restore goes through the document's live room,
opening one when none is open, as one batch that everyone in the room receives. It needs
`collab.join` (`403`). The restoring person's own write checks apply: an input
they may not change keeps its value and is named in `vetoed`, and an input the tool
does not declare, or of the wrong type, is named in `skipped`. On a serverless deploy
a restore is a compare-and-swap on the session row. Two versions record the restore, with the same
`requestId`: the `before` version, the document it replaced, which Undo restores, and
the `restore` version, the document it produced. In the answer, `before` is the id to
restore for Undo, `restored` is the restore version's id (or `null` when history had
no room for it), `revision` is the session's revision after it and `live` says whether
anyone else was in the room. The same `requestId` again answers with the first result.
Comments are never changed. The audit entry `session.restore` holds ids and counts.

Saves, name and pin changes and restores share one limit per person: 10 a minute and
60 an hour (`429 RATE_LIMITED`, `retry-after` in seconds).

::: details Version error codes
| Code | Status | When |
|---|---|---|
| `VERSION_LIMIT` | 409 | a named save, or naming or pinning a version, past 20 kept versions per person or 100 per document |
| `VERSION_CHANGED` | 409 | the version's name or pin changed after the `annotationRev` you sent; the error carries the current `version` |
| `VERSION_SPACE` | 409 | a named save, or the `before` version of a restore, does not fit the space caps (100 MiB per document; `policy.versions.maxBytes` for the instance) |
| `RESTORE_INCOMPLETE` | 409 | the document cannot take every change of the version (a ceiling such as the number of objects); nothing was changed |
| `SESSION_CHANGED` | 409 | the document kept changing while restoring, or it is open on another server; try again |
| `NOT_FOUND` | 404 | the version is not one of this session's |
| `INVALID_INPUT` | 400 | a missing or malformed `label`, `pinned`, `annotationRev`, `requestId`, `limit` or `before`, or removing the name of a version saved with one |
:::

### History across documents

`GET /api/v1/history` lists the versions of every document you can read, newest first,
in one request. It needs a signed-in person: a service token gets `401`, and
a request an agent makes for a person gets `403`, because an agent's access is one
project or one document. The answer is `200 { entries, before? }`, private to you
(`cache-control: private, no-store`).

The server decides what can appear before reading anything, with the rules for reading one
document's versions: access to the project (membership, its end date, groups and sharing)
and `session.view` on the document. A document in a project you cannot see, a deleted
document and a document a grant denies you never appear. Nothing in the answer says they
exist.

Without `project`, the page covers your own projects, as your Projects list shows them:
projects you own or were added to (directly or through a group), projects you pinned,
and projects you opened in the last 30 days. A project you hid never appears, and an
archived project appears only with `archived=1`. A project shared with everyone, or one
an administrator can see only as an administrator, appears once you pin the project, or for
30 days after you open the project.

| Parameter | Meaning |
|---|---|
| `limit` | 1 to 100 entries, 50 by default |
| `before` | the `before` of the page you read last, to read the next one. It identifies the last entry of that page and is otherwise opaque. A page that came back full carries one |
| `project` | one project you can see, including one you hid or archived: `404` when there is none, `403` when you cannot see that project |
| `tool` | one tool id |
| `kind` | one or more of `auto`, `close`, `save`, `named`, `restore` and `before`, separated by commas |
| `kept=1` | only versions kept by a name or a pin |
| `from`, `to` | a date and time; both ends are included |
| `archived=1` | include your archived projects |

An entry is a version as `GET /api/v1/sessions/:id/versions` lists it (above), with
`projectId`, `projectName`, `projectArchived` (only when it is), `toolId`, `toolVersion`
and `sessionLabel` (the document's current name, or `null`). It never carries the
document's content or an email address. Read a version's content with
`GET /api/v1/sessions/:id/versions/:versionId`. A malformed parameter answers
`400 INVALID_INPUT`.

### Canvas comments

Comments outlast the live room and have their own revisions. Every
request requires a signed-in person (a service token gets `401`), current session read
access (`404`, `403`, `410` as for the session) and `session.view` plus `comment.view`
over the session (`403`). That one rule also decides who gets comment notices in the
inbox and who gets live comment events. `policy.comments.enabled: false` disables review
on the instance.

| Route | Result |
|---|---|
| `GET /api/v1/sessions/:id/comments` | `{ enabled, permissions, threads, reads, readFloor, notices, features }`, below. `ETag: "cm-<24 hex>"` and `cache-control: private, no-store`; a matching `If-None-Match` answers `304` |
| `GET /api/v1/sessions/:id/comments/:threadId` | `{ thread, readAt? }`, one thread, for a client that heard a live event. `404` when the thread is not in this session |
| `POST /api/v1/sessions/:id/comments` | Create a thread using `id`, `messageId`, `anchor`, `body` and optional `mentions`; `201 { thread, notified }` |
| `POST /api/v1/sessions/:id/comments/:threadId` | `reply`, `edit`, `delete`, `resolve` or `reopen`, with the current thread `revision`; `reply` and `edit` take optional `mentions`; `200 { thread, notified }` |
| `POST /api/v1/sessions/:id/comment-reads` | Mark threads read for the caller: `{ threadIds?, at? }`, at most 100 ids, every thread in the session when `threadIds` is absent, `at` an ISO time (now by default, never later than now). Deletes the caller's notices for those threads. `200 { readAt, count }`; `404` when an id is not a thread in this session |
| `GET /api/v1/sessions/:id/comment-people?q=` | Who the caller may mention: `200 { people: [{ id, name }], truncated }`, at most 20, prefix match on the name (`q` up to 64 characters), sorted, caller excluded, never an address. Only for someone who may comment here; `403` when commenting or mentions are off |

::: details The listing's fields and read state
- `enabled`: false when comments are off for the instance; `threads` is then empty and
  `readFloor` is absent.
- `reads`: `{ threadId: iso }`, when the caller last read each thread. `readFloor`: when
  the caller first listed this session's comments; messages older than it count as read.
  A thread is unread when it has a message by someone else, not deleted, newer than its
  read time (or the floor), or when its id is in `notices`.
- `notices`: the ids of threads in this session for which the caller has an inbox notice.
- `features`: `{ mentions, reads: true, events, thread: true }`. `mentions` follows
  `policy.comments.mentions`. `events` is true where live comment events run (the
  long-lived server); a client then polls less often. It is false on a serverless deploy.

Read state is private to each person: no route reads or changes anyone else's, and a
thread from another session is `404` on every route that identifies one.
:::

**Mentions.** `mentions` is a list of at most 10 person ids (`400 INVALID_INPUT`
otherwise). The server keeps only the people who can open the session and read its
comments (an owner, an explicit member or a member of one of the project's groups, not
disabled, with `collab.join`, `session.view` and `comment.view`), never the writer and never a service
account, and stores each as `{ id, name }` with the name from its own records. A mention
never grants access. An edit without `mentions` keeps the earlier mentions whose `@Name`
is still in the text. Each person is told about a message once, however often an edit
removes and adds them again. Someone who was not told (over a limit below, or a failure)
is told by a later edit that still mentions them.

**Notices.** After a write is saved, the people it concerns get an inbox notice: the
people mentioned, and for a reply the thread's author and everyone who wrote a message in
it that is not deleted, never the writer. Resolving, reopening and deleting tell nobody.
At most 50 people per message, and one writer causes at most 120 notices in 10 minutes.
`notified` is false when someone who should have been told was not (over either limit,
someone mentioned while notices are off, or a failure, which is audited as
`comment.notice.failed`); the comment itself is saved either way. See
[the inbox](#approvals-and-inbox) for how a notice reads.

**Live events.** Where `features.events` is true, each saved create, reply, edit,
delete, resolve and reopen sends `{ "t": "comment", "threadId": "…", "revision": n }` on
the [collab socket](#the-collab-socket) to every seat of a person in the room who may
read comments, the writer's own tabs included. Guests and agents get none. The frame
carries no text; a client fetches the one thread.

**Limits.** Per person: comment writes (every create and every action) 30 a minute and
300 an hour; `comment-reads` 120 a minute; `comment-people` 60 a minute. Past a limit the
answer is `429 RATE_LIMITED` with `retry-after` in seconds (3600 when the hourly write
limit is the one reached, otherwise 60).

**Policy.** `policy.comments` turns review, mentions, notices and the document title in mention
email on or off; the keys and defaults are in [configuration](configuration.md#comments-and-versions). Mention
email is off in this release. When it is switched on, a new mention is mailed as
"Ana mentioned you on <workspace>" with a link to the thread, never the comment text, and
identifies the document only with `emailTitles: true`. Replies are not mailed.

Viewers may comment when `comment.create` permits, and gain no artwork editing rights. People may edit or delete their own messages with `comment.edit`.
Editors with `comment.resolve` may resolve any thread; managers with
`comment.moderate` may delete other messages. Authors may resolve their own threads.
Archived projects permit reading only. Access removal takes effect on every request.

Point anchors contain `kind: "canvas"`, a surface ID and document-space `x`/`y`.
Object anchors contain `kind: "object"`, a collection, stable object ID, surface ID
and normalised `x`/`y` between zero and one. Deleting the object leaves its thread
findable; restoring that stable ID restores the pin. Creation requires a live object.
Retrying the same accepted thread or reply ID is idempotent, including after its
object is deleted. Conflicting IDs and stale revisions return `409`.

Limits are 100 threads per session, 50 messages per thread, 4,000 characters per
message and 64 KB per stored thread. Message bodies are plain text. Attribution and
timestamps come from the server; audit records contain identifiers, not message text.

### Workspace threads, direct messages and activity

Unified threads cover project general discussion, anchored `folder`, `file`, `session` and
`campaign-cell` threads, and 1:1 direct messages (`dm`) with colleagues or invited agents. All
routes require a signed-in person (or an invited agent dispatching in-process through
`/api/workspace/mcp`).

| Route | Access and response |
|---|---|
| `GET /api/v1/projects/:id/threads` | project viewer; `{ enabled, threads, reads, permissions }` |
| `POST /api/v1/projects/:id/threads` | project commenter or higher (or viewer when viewer comments are on); opens a thread on `project`, `folder`, `file`, `session` or `campaign-cell` |
| `POST /api/v1/projects/:id/threads/:threadId` | reply, edit own message, resolve/reopen or delete under `permissions` |
| `POST /api/v1/projects/:id/thread-reads` | project viewer; records read watermarks for up to 100 thread ids |
| `GET /api/v1/projects/:id/activity` | project viewer (refused `403 ACTIVITY_DISABLED` when `policy.activity.mode` is `off`); project-scoped timeline events |
| `GET /api/v1/me/threads` | signed-in person; `{ threads, reads }` for the caller's 1:1 direct-message threads with colleagues or invited agents |
| `POST /api/v1/me/threads` | signed-in person; creates or appends to a `dm` thread (`dm:users:<a>:<b>` or `dm:agent:<userId>:<agentId>`) |
| `POST /api/v1/me/thread-reads` | signed-in person; records direct-message read watermarks |

### The collab socket

Live co-editing runs over `GET /ws/collab/:sessionId`, a WebSocket upgrade. A browser
upgrade carries the same session cookie an HTTP call would, and must come from this
instance's origin (`403 FORBIDDEN_ORIGIN` otherwise). The desktop and mobile apps instead
send a one-use ticket from `POST /api/v1/collab/sessions/:id/socket-ticket` as
`Sec-WebSocket-Protocol: lolly-collab-v1, lolly-ticket.<ticket>`. A ticket opens one
session's room once, within 30 seconds of being issued, and stands in for the member's
session. An upgrade that sends `Sec-WebSocket-Protocol` without a valid ticket is refused
`401`. Tickets are held in the memory of the process that issued them, so the ticket
request and the upgrade must reach the same process. The ticket route answers
`501 UNAVAILABLE` where no collaboration gateway runs, such as a serverless deploy, and
`429 BUSY` while too many tickets wait. Authorization happens
**before the handshake completes**, so a refusal is a plain HTTP status: `401`
unauthenticated, `404` no such
session, `403` the project is not visible to you or `collab.join` is denied,
`410` the session is in the bin, `429` too many connections or reconnects, `503`
busy or shutting down. Write access is not a refusal: a member who may read but
not edit is seated as an **observer**.

Optional params on the upgrade URL. A client that omits them is unaffected:

| Param | Meaning |
|---|---|
| `ds` | the brand profile the client is rendering with |
| `dsi` | the instance base that design system came from |

A room hosted here runs under one design system: the one this deployment governs. When a
client gives one, `dsi` must be this instance's `baseUrl` (compared on the origin, ignoring a
trailing slash and letter case) and, on a profile-aware pack, `ds` must be the **active**
brand profile that `GET /api/v1/brand/profiles` reports. A mismatch is refused
`403 DESIGN_SYSTEM_MISMATCH`; the body gives the design system to switch to. On a pack with
no brand profiles, only `dsi` is checked. Sending neither param joins as before; sending one
checks only that one.

::: details Interaction version 1 and asset references
Clients can negotiate `interactionVersion: 1` in their join frame. Transform and
text claims belong to the live room, expire after ten seconds without renewal and
end on disconnect, demotion or object deletion. Acquisition covers all requested
objects atomically. Previews use document coordinates and never write the session.
Durable operations carry their claim ID; conflicting or expired claims are refused.

Canvas asset fields carry bounded `lolly-asset-v1:` references on the scalar lane.
These contain an asset ID, type, format, optional dimensions and an immutable project
file version; local URLs, file bytes and metadata do not travel in room operations.
The session projection stores ordinary asset reference objects so project file usage,
reopening and export keep their existing behaviour. The shell uploads a device image
before sending its reference and restores project bytes before painting a received image.
The interaction-v1 shell understands these references. Older members receive ordinary
fields and retain their already-restored images; extension strings are omitted from
their operations and checkpoints. Live delivery of a newly added image needs the current shell.
Clients that do not negotiate this version continue to use the existing protocol.
:::

### The workspace socket

`GET /ws/workspace` is the instance-wide workspace WebSocket (`Sec-WebSocket-Protocol: lolly-workspace-v1`,
with native-shell one-use tickets issued by `POST /api/v1/collab/workspace/socket-ticket`). It
streams `welcome`, `peer-update`, `peer-leave`, `thread-event`, `activity-event` and `inbox-badge`
frames, fencing peer visibility so each member sees only colleagues from shared projects. Clients
without a live socket can read a snapshot from `GET /api/v1/workspace/presence`.

### Project session presence

`GET /api/v1/projects/:id/presence` requires project viewer access and `session.view`.
It returns private, uncached live session participants: display names, assigned colours,
writer/observer roles and away state. Multiple tabs count as one person. Session deny
grants and deleted sessions are respected; cursor, chat and document fields are omitted.
Hosts without a collaboration gateway return `available: false`. Coverage is capped at
500 live sessions with a `truncated` flag.

### Agent activity

`GET /api/v1/agents/activity?days=30` requires `audit.export`. `days` is an
integer from 1 to 90 (default 30). The private, no-store response includes summary
call/outcome/operation counts, the most recently seen agent invitations with
inviter, scope, role, expiry and live document-room presence, and a metadata-only
recent timeline. No credentials, arguments or document contents are returned.
`truncated` and `inventoryTruncated` report the 10,000-event and 500-agent limits. Room presence is `null` when no room host is wired.
See [Document agents](document-agents.md#admin-visibility) for reporting semantics.

### Project agent invitations

The activity API returns an agent as `actor.kind: "agent"` with, when known, `actor.invitedBy: { id, name }`; [activity attribution](document-agents.md#activity-attribution) explains how agents are attributed and filtered.

These routes require a signed-in person with access to the project. They never return a stored connection key. See [Document and project agent invitations](document-agents.md) for the MCP tools and their scope.

| Route | Access and response |
|---|---|
| `GET /api/v1/projects/:id/agents` | viewer; `{ enabled, canInvite, canEdit, agents }`. Each row includes the inviter's display name, expiry, connection state and `canRevoke`; no key or hash |
| `POST /api/v1/projects/:id/agents` | viewer; `{ label, role, hours? }`, with viewer/editor access and 1 to 168 hours (default 24). Editor access also needs project editor rights. Refused on archived projects. `201 { agent, endpoint, secret }` returns the connection key once |
| `DELETE /api/v1/projects/:id/agents/:agentId` | inviter or project manager; revokes the key and closes its document connections; `204` |

Project keys authenticate only `POST /api/workspace/mcp`, using `Authorization: Bearer <key>`. They do not authenticate the REST API. `DELETE /api/workspace/mcp` disconnects document connections without revoking the key. MCP requests recheck current inviter access. Project tools accept only their declared arguments and never a caller-selected project or HTTP path. Tool failures return `isError: true` with a safe error code and explanation. Document tools require `sessionId` for a project key; a document key remains bound to its original document.

### Document agent invitations

A document key admits an agent to one Lolly Design document. These routes need a signed-in
person who can open the document and holds `collab.join`. A document the caller cannot
open, or one that is not a Lolly Design document, answers `404`.

| Route | Access and response |
|---|---|
| `GET /api/v1/sessions/:id/agents` | `{ enabled, canEdit, agents }`. Each row includes `actingFor` (the inviter's display name), expiry, connection state and `canRevoke`; no key or hash |
| `POST /api/v1/sessions/:id/agents` | `{ label, role, hours? }`, with `viewer` or `editor` access and 1 to 168 hours (default 24). An `editor` agent needs a caller with editor access and edit rights. Refused on archived projects (`403 READ_ONLY`), `409 AGENT_LIMIT` when the caller already has 16 live document and project agent invitations, `503 AGENT_UNAVAILABLE` where no live room host runs. `201 { agent, endpoint, secret }` returns the connection key once |
| `DELETE /api/v1/sessions/:id/agents/:agentId` | inviter or project manager; revokes the key and closes its connection; `204` |

### Whole-account agent invitations

A signed-in member can delegate their current standing across the instance to a named agent when the
`agents-account` feature flag is on ([Invite an agent to your whole account](document-agents.md#invite-an-agent-to-your-whole-account)).
Account keys authenticate only `POST /api/workspace/mcp`, never `/api/v1/mcp` or direct REST calls,
and credentials in tool answers are replaced with `[withheld from agents]`.

| Route | Access and response |
|---|---|
| `GET /api/v1/me/agents` | signed-in person; `{ enabled, agents }`, without secret keys or hashes |
| `POST /api/v1/me/agents` | signed-in person; `{ label, role, hours? }` (`viewer` or `editor`, 1 to 168 hours). `201 { agent, endpoint, secret }` returns the connection key once |
| `DELETE /api/v1/me/agents/:agentId` | the inviting person; revokes the invitation immediately; `204` |

<!--i:eti-upload-->
## Files and uploads

Three ways to keep bytes on the instance. **Project files** are shared inside a team project.
**Uploads** are private, resumable uploads one person or service token makes for a catalog
submission or an automation input. **File references** are finished uploads kept for a week by default, so
a script can inspect, optimize and read back a file without sending it again.

### The parts protocol

Project files and uploads arrive in parts, so a dropped connection costs only the parts that
did not arrive. [Resumable uploads](resumable-uploads.md) explains the protocol and why it was
chosen over tus.

1. **Begin.** Declare the file: `name`, `size`, `contentType`, `checksum` (the hex SHA-256 of
   the whole file) and `parts: [{ size, checksum }]`, one SHA-256 per part. Every part but the
   last is `partBytes` (1 MiB) long. The answer reserves the upload and carries `parts` and
   `expiresAt`.
2. **Send the parts**, in any order: `PUT …/parts/:n` with part `n`'s bytes. Each accepted part
   moves `expiresAt` to 15 minutes after that part, but never past the scope's `uploadTtlHours`
   after the begin.
3. **Ask what is missing** after an interruption: `GET …/parts` answers
   `{ id, ready, size, checksum, expiresAt, partBytes, parts, missing, receivedParts,
   receivedBytes, offset }`. `missing` lists the part numbers not yet stored, in order, and also
   a stored part whose bytes no longer match its digest. `offset` is the bytes in the run of
   stored parts from the start. Asking does not move `expiresAt`.
4. **Finalize**: `POST …/finalize` checks every part and the whole file, and repeating it is
   harmless. A finished file reports `ready: true` and nothing missing, so a client whose
   finalize answer was lost learns the file is complete.

An unfinished upload expires 15 minutes after its begin or its last accepted part, then answers
`410 UPLOAD_EXPIRED` and counts toward no budget. Budgets count each file at its size plus 4096
bytes for its database rows, so many tiny files fill a budget too. One person may hold 16 unfinished uploads of each kind at once. Errors keep the usual `{ "error": { "code", "message" } }` shape.

### Project files

Files shared inside a project ([shared files](team-projects.md#shared-files)). While
`sharing.projectFiles` in org-config is `false` (policy off, or the memory store), every
route here answers `404 NOT_FOUND` with the message `project files are off`.

| Route | Who | Answer |
|---|---|---|
| `GET /api/v1/projects/:id/files` | viewer | `200 { files, limits }` |
| `POST /api/v1/projects/:id/files` | editor and `session.create`, project not archived; a person, so a service token gets `403` | `201 { file, partBytes }`: the upload is reserved |
| `PUT /api/v1/projects/:id/files/:fileId/parts/:n` | the uploader | `204`; the body is part `n`'s bytes |
| `GET /api/v1/projects/:id/files/:fileId/parts` | the uploader | `200`: the [parts report](#the-parts-protocol), so an interrupted upload sends only the rest |
| `POST /api/v1/projects/:id/files/:fileId/finalize` | the uploader | `200 { file }` with `ready: true`; repeating it is harmless |
| `GET /api/v1/projects/:id/files/:fileId` | viewer | the bytes, as an attachment, `private, no-store` |
| `PATCH /api/v1/projects/:id/files/:fileId` | editor and `session.edit`, project not archived; a person, so a service token gets `403` | `200 { name }`; the body is `{ name }`, 1 to 200 characters with no control characters. The bytes, id and checksum do not change, so sessions that use the file keep working. `400 INVALID_INPUT` for a bad name, `403` without editor access, `404` for an unknown or unfinished file or a file in another project |
| `DELETE /api/v1/projects/:id/files/:fileId` | the uploader, or manager and up | `204`; on an unfinished upload this cancels the upload |

The begin body adds `asset` to the [parts protocol](#the-parts-protocol) fields: the shell's
own description of the file. The instance keeps only `type` and `format` (up to 64 characters
each), `width` and `height` (numbers above zero) and `meta.name` (up to 200 characters) from
`asset`, and drops anything else, a credential included. An unfinished project file stays open
at most `policy.projectFiles.uploadTtlHours` after its begin, and a finished one reports no
`expiresAt`.

Each `files` row is `{ id, projectId, name, size, checksum, contentType, ready: true, asset,
createdAt, createdBy, createdByName? }`, newest first. Only finished files are listed.
`createdByName` never falls back to an email address. `limits` is `{ partBytes, maxBytes,
projectBudgetBytes, projectUsedBytes, instanceRemainingBytes }`, where the used and remaining
figures count finished files and unfinished uploads that have not expired, each with the 4096
bytes of overhead.

::: details Project file error codes
| Code | Status | When |
|---|---|---|
| `PROJECT_FILE_TOO_LARGE` | 413 | begin: `size` is over `policy.projectFiles.maxFileBytes` |
| `PROJECT_FILE_BUDGET` | 413 | begin: the project's files would pass `projectBudgetBytes` |
| `INSTANCE_FILE_BUDGET` | 413 | begin: all projects' files would pass `instanceBudgetBytes` |
| `PROJECT_FILE_PENDING` | 413 | begin: the caller already has 16 unfinished uploads, or their declared sizes with this one would pass twice `maxFileBytes` |
| `INVALID_INPUT` / `INVALID_PART` | 400 | malformed metadata, or no such part |
| `CHECKSUM_MISMATCH` | 422 | a part, or the finished file, does not match its declared digest |
| `FILE_READY` | 409 | a part sent to a finished file |
| `UPLOAD_INCOMPLETE` | 409 | finalize before every part arrived |
| `UPLOAD_EXPIRED` | 410 | the upload passed its expiry (15 minutes without an accepted part, or `uploadTtlHours` after the begin) or was cancelled |
| `FILE_IN_USE` | 409 | delete of a file that live sessions in the project use; `sessions: [{ id, title }]` identifies them. A manager may add `?force=1` |
| `RATE_LIMITED` | 429 | download: this person already downloaded twice `instanceBudgetBytes` today, as counted by this server process; `retry-after` gives the seconds to wait |
:::

Finishing an upload is audited as `project.file-upload`, a rename as `project.file-rename`
(with the `fileId`), and a delete or cancel as `project.file-delete` (with `forced: true` and the
session ids when `?force=1` was needed).

An unfinished upload more than an hour past its expiry is removed, parts first, when someone
next begins an upload (up to 50 at a time) and by `POST /api/v1/retention/run` (up to 500),
whose answer then carries `projectFilesSwept`. The long-lived server also sweeps them at boot
and daily, whatever the retention policy says. A serverless deploy has no timer, so parts stay
in storage there until one of those runs. They count toward no budget meanwhile.

### Uploads

Private, resumable uploads that a person or a service token names by reference
([resumable uploads](resumable-uploads.md)), sent with the [parts protocol](#the-parts-protocol).
Each has one of three scopes:

- a `catalog-submission` upload is the original for
  `POST /api/v1/catalog/submit?uploadId=…&checksum=…`, which removes the upload once the
  submission is stored;
- an `automation-input` upload is read by `upload: { id, checksum }` in `/api/v1/inspect` and
  `/api/v1/optimize`, as often as its owner likes until the upload expires;
- a finished `file` upload is a [file reference](#file-references), which its owner can also
  read back.

Nobody downloads an upload in the other two scopes. `policy.uploads.enabled` is `false` by
default, and while uploads are off every route here answers `404 NOT_FOUND` with the message
`uploads are off`.

| Route | Who | Answer |
|---|---|---|
| `GET /api/v1/uploads` | a member or a service token | `200 { uploads, limits }`: the caller's own uploads that have not expired, newest first, at most 50 |
| `POST /api/v1/uploads` | `catalog.submit` for scope `catalog-submission`, `tool.use` for `automation-input` and `file`, `brand.page.publish` for `brand-page`; a member or a service token, never a guest. A token limited to scopes cannot begin a `brand-page` upload | `201 { upload, partBytes }`: the upload is reserved |
| `GET /api/v1/uploads/:id` | the owner | `200 { upload }` |
| `GET /api/v1/uploads/:id/parts` | the owner | `200`: the [parts report](#the-parts-protocol) |
| `PUT /api/v1/uploads/:id/parts/:n` | the owner | `204`; the body is part `n`'s bytes |
| `POST /api/v1/uploads/:id/finalize` | the owner | `200 { upload }` with `ready: true`, and `file` for scope `file`; repeating it is harmless |
| `DELETE /api/v1/uploads/:id` | the owner | `204`; parts first, then the record |

The begin body adds `scope` to the parts protocol fields; scope `file` also takes `role`,
`derivedFrom` and `report` as [below](#file-references). An `upload` is `{ id, scope, name,
size, checksum, contentType, ready, createdAt, expiresAt }`; the begin answer adds `parts`.
`limits` is `{ partBytes, maxBytes, ownerBudgetBytes, ownerUsedBytes, instanceRemainingBytes }`.

An unfinished upload stays open at most `policy.uploads.uploadTtlHours` after its begin. A
finished one expires `policy.uploads.readyTtlHours` after it finished, or
`policy.uploads.fileTtlHours` for scope `file`. Every route but the list and the begin answers
`404 NOT_FOUND` for an upload the caller does not own, so an id reveals nothing.

::: details Upload error codes
| Code | Status | When |
|---|---|---|
| `UPLOAD_TOO_LARGE` | 413 | begin: `size` is over `policy.uploads.maxFileBytes`, or over `policy.submit.maxBytes` for a catalog original; `maxBytes` gives the cap |
| `UPLOAD_BUDGET` | 413 | begin: the owner's uploads would pass `ownerBudgetBytes` |
| `INSTANCE_UPLOAD_BUDGET` | 413 | begin: all owners' uploads would pass `instanceBudgetBytes` |
| `UPLOAD_PENDING` | 413 | begin: the owner already has 16 unfinished uploads |
| `INVALID_INPUT` / `INVALID_PART` | 400 | an unknown scope, malformed metadata, or no such part |
| `CHECKSUM_MISMATCH` | 422 | a part, or the finished upload, does not match its declared digest |
| `UPLOAD_READY` | 409 | a part sent to a finished upload |
| `UPLOAD_INCOMPLETE` | 409 | finalize before every part arrived |
| `UPLOAD_EXPIRED` | 410 | the upload passed its expiry |
:::

A consumer given a reference it cannot use answers `400 INVALID_INPUT` for a malformed one and
`404 NOT_FOUND` for one the caller does not own, in the wrong scope, unfinished, expired or
with another checksum. Finishing an upload is audited as `upload.finish` and a cancel as
`upload.delete`, with the scope, size and checksum but not the name. Expired uploads are swept
like project files. Erasing an account removes every upload the person owns, or answers
`409 ERASE_UPLOADS_REMAIN` and changes nothing else while any remain.

### File references

A file reference is an opaque id for bytes kept on this instance, with their digest, an
expiry and the operations its owner can run on them. Upload once, then inspect, optimize and
read back by reference, without sending the bytes again or getting them back in a JSON body.
A reference is a finished upload in scope `file`, so it shares the [uploads](#uploads)
budgets, caps, sweep, erasure and `policy.uploads.enabled` switch. It lasts
`policy.uploads.fileTtlHours` (a week by default) after it finished, and outlasts a restart.

A reference belongs to the account that made the reference: a person, from any of their sessions, or one
service token. A service token's references are its own, not those of the person who minted
the token, so a new token does not see an old token's references. Nobody else learns that a
reference exists. Every route on one reference, and every request that identifies one, answers
the same `404 NOT_FOUND` for someone else's reference as for an id that was never issued. Two
owners who keep the same bytes get two references.

| Route | Who | Answer |
|---|---|---|
| `GET /api/v1/files?limit=&cursor=` | a member or a service token with `tool.use` | `200 { files, nextCursor }`: the caller's own references, newest first, 50 a page by default and at most 50. `nextCursor` is opaque, or `null` on the last page |
| `POST /api/v1/files` | as above | `201 { file }`: the bytes in the JSON body are kept as a reference |
| `GET /api/v1/files/:id` | the owner | `200 { file, report }` |
| `GET /api/v1/files/:id/content` | the owner | `200` with the bytes |
| `DELETE /api/v1/files/:id` | the owner | `204`; the bytes go first, then the record |

`POST /api/v1/files` takes `{ name, contentType, bytesBase64, checksum?, role?, derivedFrom?,
report? }`, with the bytes as canonical base64, up to 4 MiB or `policy.uploads.maxFileBytes` if
that is smaller. `checksum` is the sha256 you expect; other bytes are refused. Behind a request
cap smaller than the body, such as a serverless host's limit of a few megabytes, or for a larger file, begin an upload with
scope `file` instead and send it in parts; `lw upload <file> --scope file` does that.

`role` is `original` unless the bytes are the `output` of an operation done elsewhere. An
output may name `derivedFrom: { id, checksum }`, one of the caller's own references, and
carry a `report`: a `FileOperationReportV1` from `@lolly-tools/core/file-operation-v1`, at most
64 KiB of JSON, that passes that contract's check. Lolly Work keeps the report the owner supplied
and labels it so; it does not check the claims in the report.

A `file` is `{ id, name, contentType, size, checksum, role, derivedFrom, reportedBy, createdAt,
expiresAt, operations, unavailable }`. `checksum` is the sha256 of the exact bytes.
`reportedBy` is `owner`, `instance` or `null`. `operations` lists what the owner can do with
this reference, each as the request to make: `read`, `inspect`, `optimize` for a PNG, JPEG or
SVG, and `delete`. `unavailable` lists an operation this reference cannot take, with a
`code` and a `reason`.

Reading back streams the bytes as an attachment with `x-content-type-options: nosniff` and a
sandboxing `content-security-policy`, whatever the declared type, so a reference never runs as
a page. `ETag` is the quoted sha256 and `Repr-Digest` carries it as `sha-256=:…:`. Each part is
checked as it streams, and a body that fails its declared digest is cut short. One owner may
read back twice `policy.uploads.instanceBudgetBytes` a day, counted per server process; past
that the answer is `429 RATE_LIMITED` with `retry-after`.

The document verbs take a reference where they take bytes: `file: { id, checksum }` in
`/api/v1/inspect` and `/api/v1/optimize`. `/api/v1/optimize` with `output: "file"` keeps its
output as a new reference of the caller, with `role: "output"`, `derivedFrom` naming the input
reference when there was one, and a report this instance wrote (`reportedBy: "instance"`). It
answers `{ file, bytes, savedBytes, stages }` instead of `bytesBase64`. Queued (`?async=1`)
requests read the reference when they run.

Nothing about a reference or its caller is cached. Every request resolves the caller, checks
`tool.use` against the current grants and loads the reference again, so each of these refuses
the next request:

- the owner deletes the reference: `404`;
- an owner revokes the service token: `401`;
- an admin disables the person, or signs them out everywhere: `401` for the old sessions;
- a grant denies the caller `tool.use`: `403`, and the reference reads again once the grant
  goes;
- the reference expires, or the account is erased: `404`.

A queued (`?async=1`) request is checked again when it runs, against the account that queued
it rather than the session. Deleting the reference, revoking the token, disabling the person,
denying `tool.use`, expiry and erasure each make it a failed job that reads nothing, with the
reason in its `error`; these status codes do not apply to this route.

::: warning Signing out everywhere does not stop queued work
Signing out everywhere ends sessions only, so work already queued for the account still runs. To
stop that work too, disable the person or revoke the token before it runs.
:::

A reference counts toward the budgets at its size plus the 4096 bytes of overhead, plus the size
of its `derivedFrom` and report as JSON, so a report takes room like the bytes do.

Document agents, which act for a person inside one document, cannot use the person's file
references. Making a reference is audited as `file.create` and deleting one through these
routes as `file.delete`, with the size, checksum and role but not the name. Reads are not
audited. [Discovery](automation-api.md#find-out-what-you-can-do) reports `files.references`, which is
`true` while `policy.uploads.enabled` is.

::: details File reference error codes
| Code | Status | When |
|---|---|---|
| `UPLOAD_TOO_LARGE` | 413 | create: the bytes are over 4 MiB or `policy.uploads.maxFileBytes` |
| `PAYLOAD_TOO_LARGE` | 413 | create: the body is too large to read |
| `UPLOAD_BUDGET` / `INSTANCE_UPLOAD_BUDGET` / `UPLOAD_PENDING` | 413 | as for an upload begin |
| `CHECKSUM_MISMATCH` | 422 | create: the bytes are not the `checksum` given |
| `INVALID_INPUT` | 400 | malformed base64, name, media type, role, `derivedFrom`, report, `limit` or `cursor` |
| `RATE_LIMITED` | 429 | read back: the owner's daily amount is used up |
:::

<!--i:eti-palette-->
## Catalog and design system

The assets members browse and place, how new ones are submitted and reviewed, the external
sources Lolly Work federates, the destinations it delivers to and the design-system rules renders are
checked against.

### Catalog

| Route | Action | Notes |
|---|---|---|
| `GET /catalog/*` | per access mode | pack blobs, lifecycle-gated |
| `GET /api/v1/catalog/public-key` | public | the public half of `LW_CATALOG_SIGNING_KEY`: `{ version: 1, alg, keyId, publicKey: { kty, crv, x, y } }`, revalidated on every read; `404 CATALOG_SIGNING_OFF` without a key, `503 CATALOG_SIGNING_UNAVAILABLE` when the key does not load. The web app at `/` reads the route from its own address only ([the catalogue key](operations.md#the-catalogue-key)) |
| `GET /api/v1/catalog/assets` | per access mode | one page of the caller's feed: `q`, `source`, `section`, `collection`, `tag`, `type`, `cursor`, `limit`; returns `{ assets, total, nextCursor, facets, version }` ([large catalogs](catalog.md#large-catalogs)) |
| `GET /api/v1/catalog/assets/*` | member; visible asset | inspect source facts, organisation fields and text-index status without returning extracted words |
| `GET /api/v1/catalog/search` | `catalog.read` | live fan-out to search-capable providers |
| `PUT /api/v1/catalog/assets/<id>/meta` | `catalog.edit` | org-defined field values and `replacedBy` on any asset the caller sees; `name`/`description`/`tags` on `inst/*` only |
| `PUT /api/v1/catalog/text-index/<id>` | `catalog.edit` | explicitly save reviewed text with `sourceRevision`, `fileId` and `method`; `text: null` clears; stale revisions return 409 ([reviewed text](catalog.md#reviewed-text-from-the-assets-inspector)) |
| `GET /api/v1/catalog/assets/<id>/versions` | `catalog.read` | one instance asset's byte history, newest first, with the served version and the retention ceiling |
| `PUT /api/v1/catalog/assets/<id>/head` | `catalog.edit` | roll back: `{ "version": N }` points the head at a version that already exists |
| `DELETE /api/v1/catalog/assets/<id>/versions/<n>` | `catalog.edit` | `409 VERSION_IS_HEAD` for the served version, `409 ASSET_HELD` while a hold is set |
| `GET /catalog/inst/<id>/<format>?v=N` | per access mode | a prior version's bytes, through every gate the head answers to |
| `GET /api/v1/catalog/fields` | `catalog.read` | the org's field definitions, plus a `canEdit` bit so a client offers editing only to someone who may edit |
| `PUT/DELETE /api/v1/catalog/fields/<id>` | `policy.edit` | define or retire one field; the definitions also ride the governance document |
| `GET /api/v1/catalog/tags[?provider=<id>]` | `policy.edit` or `catalog.provider.manage` | every label the catalog carries, counted per source, with the rules hiding each one |
| `PUT /api/v1/catalog/tags/rules` | `policy.edit` (scope `*`), `catalog.provider.manage` (scope `provider:<id>`) | `{ scope, hidden }` replaces a hidden-tag list, `{ scope, hide, show }` edits the list; applied when the index is served |
| `GET /api/v1/catalog/collections` | `catalog.collection.manage` | the curator's view: every set as curated |
| `GET/PUT/DELETE /api/v1/catalog/collections/<id>` | `catalog.collection.manage` | create, edit or remove one set; a `PUT` refuses any member the curator cannot see |
| `GET/POST /api/v1/placements`, `PATCH /api/v1/placements/:id` | `placement.manage` | public addresses that follow their piece ([placements](sharing.md#placements)) |
| `GET /p/:id`, `GET /api/oembed` | none | the picture a placement shows now, and its oEmbed description |
| `GET /api/v1/catalog/lifecycle` | `catalog.expire` | all lifecycle rows |
| `PUT /api/v1/catalog/lifecycle/*` | `catalog.expire` | set/merge a row; `revoke: true` revokes |
| `POST /api/v1/catalog/scan/*` | `catalog.scan` | record a C2PA scan result for one asset ([c2pa](c2pa.md)) |
| `GET/POST /api/v1/injectables`, `DELETE …/:id` | `catalog.injectable.manage` | the assets/tools injected into member shells |
| `GET /api/v1/brand/profiles`, `PUT /api/v1/brand/profile` | member + `catalog.read` / `brand.switch` | inspect sources; compatible profile selection |
| `POST /api/v1/brand/changes/preview`, `POST /api/v1/brand/changes` | `brand.switch` or `instance.config`, action dependent | preview impact; apply against the reviewed revision |
| `GET /api/brand`, `/api/brand/logo/:variant`, `/api/brand/font/:file` | public | brand chrome only (tokens, wordmark, woff2) so the sign-in screen is on-brand |

The [design-system administration contract](design-system-administration.md#review-and-apply) describes additive inventory fields, action permissions, replacement requirements and `409 STALE_PREVIEW`. The public instance descriptor adds `branding: { revision, sourceId }` even when `brand` is null; authenticated org configuration carries the same pair. `X-Lolly-Brand-Revision` reports the request snapshot. A request with a different revision gets `409 BRAND_REVISION_CHANGED`, so a render cannot mix source revisions.

### Catalog submit

| Route | Action | Notes |
|---|---|---|
| `POST /api/v1/catalog/submit?name=…` | `catalog.submit` | raw bytes in the body; `201` for a new asset, `200` with `duplicate: true` for identical bytes |
| `POST /api/v1/catalog/submit?name=…&projectId=…&fileId=…&checksum=…` | `catalog.submit` and current project read access | empty body; admits the verified ready project original through the same scan, quota and review pipeline; project files must be enabled on a durable store; service tokens are refused |
| `POST /api/v1/catalog/submit?name=…&uploadId=…&checksum=…` | `catalog.submit` (`catalog.edit` with `assetId`) | empty body; submits the caller's own finished [`catalog-submission` upload](#uploads) through the same scan, quota and review pipeline, then removes the upload. `404` for any upload the caller cannot name; `413` when it is larger than `policy.submit.maxBytes` |
| `POST /api/v1/catalog/submit?type=template\|user-tool` | `catalog.submit` | a template or user tool as JSON; `toolId=` identifies the tool when the body does not; `422 INVALID_SUBMISSION` when the JSON or its tool is not one this pack can serve; `clientRef=` is echoed on the submission |
| `POST /api/v1/catalog/submit?assetId=inst/…&note=…` | `catalog.edit` | the same pipeline, landing as the next VERSION of an existing asset; `groups`/`type`/`tags`/`description` are refused here and belong to `…/meta` |
| `GET /api/v1/catalog/submissions` | `catalog.read` | the caller's own submissions plus the ones open on a step their groups may act on |
| `GET /api/v1/catalog/submissions/:id/bytes` | `catalog.read` | preview before publication - submitter and reviewer only |
| `PATCH /api/v1/catalog/submissions/:id` | `catalog.read` | correct a pending submission's `name`/`type`/`tags`/`description` and its org `fields`, and (with `catalog.collection.manage`) the `collectionId` it joins on approval; `409` once it has settled |
| `POST /api/v1/catalog/submissions/:id/act` | member (the approvals engine gates it) | `approve` publishes, `reject` returns with the comment |

::: details Submitting a project file
Project-source intake requires the observed whole-file SHA-256. Lolly Work verifies every stored part
and the complete file, then checks source access again after scanning. The source file stays
unchanged. `groups=` selects library exposure independently of project membership; omitted
groups mean every workspace member. Only groups the submitter belongs to are accepted. `type`,
`toolId` and `assetId` cannot be combined with a project source. Source identifiers are kept
privately in the submission and audit event, never in the public catalog entry.

Retries for the same person, project file, checksum and audience return the existing live or
pending submission. Concurrent admissions of the same source are serialised by a transaction
advisory lock in Postgres; contention returns `409 SUBMISSION_BUSY`. A pending record left
without an approval by an interrupted admission returns `503 SUBMISSION_INCOMPLETE` for
administrator inspection instead of creating another asset or claiming review has started. A
changed or inaccessible source returns `404 NOT_FOUND`; verification failures return
`422 SOURCE_UNAVAILABLE`; access lost during scanning returns `403 SOURCE_CHANGED`.
:::

Refusals: `413 PAYLOAD_TOO_LARGE` over `policy.submit.maxBytes`, `409 QUOTA_EXCEEDED`,
`422 SCAN_REJECTED` when the pre-store hook vetoes, `502 SCAN_UNAVAILABLE` when it cannot
answer and `onError` is `reject`, `503 SUBMIT_CHAIN_MISSING` when `policy.submit.chain` names
a chain the instance does not have. The preview route answers `410 ASSET_EXPIRED` once the
published asset's lifecycle stops the asset, like every other surface that hands out bytes. See
[catalog](catalog.md#submitting-an-asset).

### Catalog providers

| Route | Action |
|---|---|
| `GET /api/v1/catalog/providers`, `GET …/setup`, `GET …/:id`, `GET …/:id/health`, `GET …/:id/drift` | `catalog.provider.read` |
| `POST /api/v1/catalog/providers`, `PUT …/:id`, `DELETE …/:id`, `POST …/preview`, `POST …/:id/setup-preview`, `POST …/:id/sync`, `POST …/:id/materialize`, `POST …/:id/import` (one asset) | `catalog.provider.manage` |
| `PUT/DELETE …/:id/credential`, `POST …/:id/oauth/start`, `POST …/:id/enable`, `POST …/:id/disable`, `POST …/:id/cutover` | `catalog.provider.credential` (**owner**) |
| `POST …/:id/publish` | `catalog.provider.publish` (**owner**) |

Config-managed providers reject mutations with `409 CONFIG_MANAGED`.
Cutover returns `422 ORIGINALS_UNAVAILABLE` for a source that explicitly provides renditions
without protected originals. The refusal leaves identities, aliases and activation state unchanged.

::: details Guided setup and browser consent
`GET …/setup` returns versioned public typed-form descriptors (WebDAV and Google Drive),
credential sealing availability and the installed browser-consent redirect URI/scope,
with no secrets. Provider wire records include `guidedSetupAvailable`; advanced settings
outside the guided subset do not receive the guided resume action. `POST …/preview` with `setupVersion: 1`
validates that guided configuration and tests a bounded paged listing plus one streamed
original. The response includes `pages`, `scanned`, `sampleTotal`, `truncated`, exposure and
availability exclusions, mapper notes and `original: {ok,bytes?,sha256?,contentType?,detail?}`.
No source, file or credential is persisted. The guided limits are five pages, 1,000
distinct files, 2 MiB per XML/Drive metadata response, 32 MiB per original and 30 seconds overall. Legacy
preview and exclusive `shape: true` diagnostics retain their existing contracts.
Creation and `PUT …/:id` accept `setupVersion: 1` to validate the guided subset; guided
updates require a disabled source. `POST …/:id/setup-preview` tests a guided DB-managed
Google Drive source using its sealed credential, without returning the credential. Its response adds
`revision`, a digest of the configuration and credential identity. `POST …/:id/enable`
accepts `{setupRevision}` and refuses `409 SETUP_CHANGED` if it no longer matches, including
changes during the health check. This optional guard preserves advanced activation contracts;
creation, credential storage, sync and enabling retain their separate audited permissions.

`POST …/:id/oauth/start` accepts `{clientId,clientSecret}` for a disabled, guided DB-managed
Google Drive source. It requires an owner browser session, credential sealing and a suitable
instance URL. It returns `{authorizeUrl}` plus an encrypted HttpOnly/SameSite state cookie
with a ten-minute lifetime, bound to the member session and source revision. Its client
secret and PKCE verifier are sealed with a separate credential-key context; refresh tokens
are never put in browser cookies or responses. Only the latest consent in a browser is pending.
`GET /api/auth/provider-oauth/callback` checks state, session, current permission and source
revision, exchanges the code on Google's fixed endpoint with PKCE, checks offline read-only
scope and folder access, then seals the credential. JSON replies are capped at 64 KiB with
a 20-second aggregate exchange deadline. Failed/declined consent preserves the old grant.
The callback clears the state cookie and redirects to `/admin#/providers?setup=<id>&oauth=…`
with a safe outcome (`connected`, `denied`, `expired`, `changed`, `failed`); codes, vendor
error descriptions and credentials are not reflected. Reconnecting requires a disabled
source. Google Drive is the only browser-consent kind in this version.
:::

### Outbound delivery

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/destinations` | authenticated; results filtered by `delivery.create` per target | safe fixed-target descriptors visible to this caller; never endpoints, bucket names, prefixes or credential refs |
| `POST /api/v1/destinations/:id/deliveries?name=…&format=…` | `delivery.create` on `destination:<id>` | verified Lolly export as the raw body (optional `?deliverNotBefore=<ISO-8601>` and base64url `x-lolly-editorial` header stored as a `lolly/release-packet-v1` sidecar); `201` after immediate delivery, or `202` when queued for schedule or awaiting an approval chain |
| `POST /api/v1/destinations/:id/deliveries?projectId=…&fileId=…&checksum=…` | signed-in person + current project viewer access + `delivery.create` | empty body; verified shared original, only with explicit `projectFiles` on a DAM destination |
| `POST /api/v1/renders/:id/deliveries` | render owner with the tool and `export.server` + `delivery.create` on the body’s `destinationId` | deliver a succeeded durable render's retained output by reference, under the same rules as the job route below |
| `POST /api/v1/jobs/:id/deliveries` | job owner + `delivery.create` on the body’s `destinationId` | deliver a completed render job’s retained output by reference; JSON `{destinationId,name,format?}` |
| `GET /api/v1/deliveries` | authenticated | caller's own delivery history remains readable after permission loss |
| `GET /api/v1/deliveries/:id` | authenticated | caller's own delivery receipt; another principal receives 404 |
| `POST /api/v1/deliveries/:id/retry` | `delivery.create` on the destination | retry failed work from its immutable staged bytes; refuses a changed destination |

Both create routes accept `Idempotency-Key`. Repeating the same delivery returns its existing
record without another provider write. Reusing the key for different bytes/metadata returns
`409 IDEMPOTENCY_KEY_REUSED`. The raw body, or the referenced job output, must carry Lolly's
C2PA export assertion. See
[outbound delivery](delivery.md).

### Campaigns, social calendars and inbound triggers

See [Campaigns and inbound triggers](automation-api.md#campaigns-and-inbound-triggers) and
[Review a campaign slice](approvals.md#review-a-campaign-slice) for workflows and scopes.

| Route | Access and notes |
|---|---|
| `POST /api/v1/campaigns`, `GET /api/v1/campaigns` | member or scoped token (`render` to create; `render`, `delivery` or `approvals.request` to list caller-owned campaigns) |
| `GET /api/v1/campaigns/calendar`, `POST /api/v1/campaigns/sync-calendar` | calendar query across scheduled cells (`render`, `delivery` or `approvals.request`) and two-way Batch Content Calendar sync (`render`) |
| `GET /api/v1/campaigns/:id` | campaign record, latest edition, cells and slice approvals |
| `POST /api/v1/campaigns/:id/editions`, `GET /api/v1/campaigns/:id/editions/:editionId` | create a new edition (reusing unchanged cell dependency hashes, up to 200 cells; accepts `Idempotency-Key`) or read one edition |
| `GET /api/v1/campaigns/:id/diff` | compare cells, inputs and statuses between two editions |
| `PATCH /api/v1/campaigns/:id/cells/:cellKey` | update a cell's editorial metadata, `scheduleStatus`, `publishAt`, `timezone`, `embargoUntil`, `expiresAt`, `destinationId` or `assignee` |
| `POST /api/v1/campaigns/:id/slices/approve`, `POST /api/v1/campaigns/:id/approvals` | raise a `campaign-slice` approval for cells matching a coordinate selector on a chosen `chainId`; `409 SLICE_NAME_IN_USE` when the name went to a chain for other cells |
| `POST /api/v1/campaigns/:id/deliveries` | deliver or schedule (`deliverNotBefore`) approved cells with `lolly/release-packet-v1` sidecars, enforcing embargo and expiry windows; `409 SLICE_APPROVAL_REQUIRED` when [slice review](approvals.md#review-a-campaign-slice) holds a cell back |
| `POST /api/v1/campaigns/:id/calendar-token`, `GET /api/v1/campaigns/:id/calendar.ics` | mint a revocable HMAC calendar token, and serve the read-only `.ics` calendar feed authenticated by that token |
| `POST /api/v1/triggers`, `GET /api/v1/triggers` | admin; register an inbound webhook trigger (`render`, `render-batch` or `campaign-edition`) bound to a principal, returning the secret once, or list triggers |
| `GET /api/v1/triggers/:id`, `POST /api/v1/triggers/:id/rotate-secret`, `DELETE /api/v1/triggers/:id` | admin; inspect, rotate the sealed HMAC secret or remove a trigger |
| `POST /api/v1/triggers/:id` | external caller signed with `x-lolly-timestamp` and `x-lolly-signature: v1=<hex-hmac-sha256>`, checked against `replayWindowSec` and `inbound_trigger_replays` |

### Managed rule mappings

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/brand/rules` | `catalog.read` | Published guide and source-specific mappings; compatible input inventory is visible to policy editors |
| `POST /api/v1/brand/rules/preview` | `policy.edit` | Validate `{ mappings }`, inspect format coverage, return revision and review token |
| `POST /api/v1/brand/rules` | `policy.edit` | Apply the reviewed mappings with `revision` and `reviewToken`; audited, stale-safe and durable outside development |

See [managed production rules](design-system-administration.md#managed-production-rules) for scope and draft handling. Render input checks do not certify output appearance. Durable output metadata includes `brandRules` with disposition, scope and revision; synchronous and durable downloads expose `x-lolly-brand-check`.

### Brand pages

[Brand pages](design-system-administration.md#host-a-brand-page) are off by default. While `brandPages.enabled` is off, these routes answer `404`, and `/brand/<id>/` goes to the web shell when one is mounted.

To publish, send a ZIP of the folder through [the parts protocol](#the-parts-protocol) in the upload scope `brand-page`, with `brand.json` at its root. Then name the finished upload.

| Route | Who | Answer |
|---|---|---|
| `POST /api/v1/brand-pages` | `brand.page.publish` | Body `{ uploadId, checksum }`. `201 { page }` when live, `202 { page, approvalId }` when a chain is set, `200 { page, unchanged: true }` when this digest is already live. The server removes the upload once the files are stored |
| `GET /api/v1/brand-pages` | `brand.page.publish` | `200 { pages, publicIndex, limits, approvalChain }` |
| `GET /api/v1/brand-pages/:slug/revisions` | `brand.page.publish` | `200 { page, revisions }`, newest first. Each has `n`, `state`, `digest`, `size`, `fileCount`, who published it, and `preview` while it holds its files |
| `GET /api/v1/brand-pages/:slug/revisions/:n` | `brand.page.publish`, or `approval.act` on its request | `200 { revision, held, checks, usage, colourways, files }` |
| `GET /api/v1/brand-pages/:slug/revisions/:n/preview/*` | as above | One revision's files, with the page's headers. Never stored by a shared cache. `410` once its files are removed |
| `POST /api/v1/brand-pages/:slug/unpublish` | `brand.page.publish` | Optional body `{ removeFiles: true }`. `200 { page, changed, removedRevisions }`. Audited |
| `GET`, `HEAD /brand/:slug/`, `/brand/:slug/*` | anyone | The current revision's files. `/brand/:slug` redirects with `308`. `410` once unpublished. The class is `public-revalidate` |
| `POST /brand/:slug/mcp` | anyone | The read-only MCP endpoint. `GET` answers `405` |
| `GET`, `HEAD /api/v1/brand-pages/public`, `/.well-known/lolly-brand.json` | anyone | `200 { convention, version, note, pages, truncated }`. The second address is a Lolly convention |

::: details Bundle refusal codes
A refused bundle answers `422`, or `413` over a limit, with one of these codes: `MANIFEST_INVALID`, `BUNDLE_NOT_A_ZIP`, `BUNDLE_NOT_SUPPORTED`, `BUNDLE_MANIFEST_MISSING`, `BUNDLE_MANIFEST_DIGEST`, `BUNDLE_DIGEST_MISMATCH`, `BUNDLE_FILE_MISSING`, `BUNDLE_UNLISTED_FILE`, `BUNDLE_PATH_REFUSED`, `BUNDLE_ROLE_REFUSED`, `BUNDLE_MEDIA_TYPE_REFUSED`, `BUNDLE_FILE_TOO_LARGE`, `BUNDLE_TOO_LARGE`, `BUNDLE_TOO_MANY_FILES`. `BRAND_PAGE_BUDGET` answers `413` when the instance has no room, `BRAND_PAGE_PENDING` answers `409` while a revision waits for a decision and `CHAIN_NOT_FOUND` answers `409` when the configured chain does not exist.
:::

The public routes accept a token with any scope. The publishing routes are not in the scope table, so a token limited to scopes is refused there. Publishing places files at a public address, so publishing stays with people and unscoped tokens.

With a chain set, a decision on the approval must carry `brandPageDigest`, the `digest` from its `brandPage` block, or it answers `409 BRAND_PAGE_SUBJECT_CHANGED`. `brandPage` appears on the approval with `slug`, `revision`, `digest`, `name`, `files`, `size`, `held` and `preview`. A request cannot be raised by hand for this subject.

`GET /api/v1/org-config` gains `brandPages { maxBundleBytes, maxFileBytes, partBytes, approval }` and `can['brand.page.publish']` for a caller who may publish on an instance with the feature on. `GET /api/v1/discovery` gains `brandPages { enabled, index, convention }`.

<!--i:eti-pen-tool-->
## Design system edits

[An edit from the studio](design-system-administration.md#edit-this-instance-from-the-studio) changes this instance's colours, colour roles and brand page address with no pack rebuild. A service token limited to scopes reaches none of these routes.

| Route | Needs | Answers |
|---|---|---|
| `GET /api/v1/brand/edits` | `brand.edit` | `200 { available, sourceId, baseChecksum, edit, pending, revisions, settings, connect }` |
| `GET /api/v1/brand/edits/document` | `brand.edit` | `200 { sourceId, label, baseChecksum, base, served, live }`: the mounted document and the served one, as text |
| `POST /api/v1/brand/edits/preview` | `brand.edit` | Body `{ document, digest, base }`. `200 { lines, outOfScope, invalid, unchanged, approval, connect, digest, revision, reviewToken }`. Saves nothing |
| `POST /api/v1/brand/edits` | `brand.edit` | Body as preview, plus `revision` and `reviewToken`. `201` when live, `202 { approvalId }` when waiting on a chain, `200 { unchanged }`. `422 BRAND_EDIT_OUT_OF_SCOPE` lists what changed. `409 STALE_PREVIEW` and `409 BRAND_EDIT_BASE_MOVED` ask you to review again |
| `POST /api/v1/brand/edits/rollback` | `brand.edit` | Empty body drops the edit. `{ to: n }` sends revision `n` again as a new revision |
| `POST /api/v1/brand/edits/keep` | `brand.edit` | Keeps an edit after a new image |
| `PUT /api/v1/brand/edits/settings` | `policy.edit` | Body `{ approvalChain, lookAfterImage }`. Both start off |
| `GET /api/v1/brand/edits/revisions/:n` | `brand.edit`, or `approval.act` on its request | `200 { revision, lines }` |
| `GET /api/v1/brand/edits/revisions/:n/document` | as above | The document as sent. Its SHA-256 is the revision's digest |

`document` is the token document as text, and `digest` is the SHA-256 of those bytes. `base` is the mounted document's checksum, from the document route. `connect` says what becomes of the connect download: `none`, `derived`, `withdrawn` or `stopped`. `GET /api/v1/org-config` gains `brandEdits { maxDocumentBytes, approval }` and `can['brand.edit']` for someone who may send one.

<!--i:eti-stamp-->
## Governance, approvals and inbox

Tool policy, grants and approval chains, the approvals people act on and the inbox where
messages and comment notices arrive.

### Policy and governance

| Route | Action |
|---|---|
| `GET /api/v1/policy/tools` | `policy.edit` |
| `PUT /api/v1/policy/overlays/:toolId` | `policy.edit` |
| `GET /api/v1/policy/flags`, `PUT /api/v1/policy/flags/:flagId` | `policy.edit` |
| `GET /api/v1/policy/first-experience`, `PUT /api/v1/policy/first-experience` | `policy.edit` - instance first-use experience defaults projected into `org-config`: featured tools and utilities before a person's first favourite, starting or locked theme and browse view, and the first-visit welcome notice |
| `GET /api/v1/grants` | `grant.edit` |
| `POST /api/v1/grants`, `DELETE /api/v1/grants` | `grant.edit` + owner for owner-only actions |
| `GET /api/v1/config/export` | `policy.edit` |
| `POST /api/v1/config/apply?dryRun=1&prune=1` | `policy.edit` (+ owner for owner-only grants) |
| `GET /api/v1/chains`, `PUT /api/v1/chains/:id` | member / `policy.edit` |
| `POST /api/v1/chains/preview` | `policy.edit` - checks a draft chain before saving: `{ steps: [{ name, eligibleCount, otherEligibleCount, required, viable }], viable }`, where a step is viable when enough people other than the caller may act on that step |

### Approvals and inbox

| Route | Action |
|---|---|
| `GET/POST /api/v1/approvals` | member, or a service token holding `approvals.request` for export reviews of its own renders |
| `GET /api/v1/approvals/approvers` | member |
| `POST /api/v1/approvals/:id/act` | `approval.act`; a delivery also needs its [`deliveryDigest`](delivery.md#optional-human-approval) |
| `GET /api/v1/approvals/:id/delivery-file` | an eligible reviewer, someone who acted or the requester; the exact file a waiting delivery would send |
| `POST /api/v1/approvals/:id/withdraw` | member (submitter), or the token that asked |
| `GET /api/v1/approvals/:id/artifact` | an eligible reviewer or someone who acted; the requester once approved. An approved request answers with the approved file and `x-lolly-approval-record`; `?file=reviewed` answers with the bytes as reviewed |
| `POST /api/v1/approvals/match` | member; the [state of a request](approvals.md#check-the-state-of-a-request) for these inputs |
| `GET /api/v1/inbox` | member - `{ messages, unread }` with `ETag: "ib-<16 hex>"` and `cache-control: private, no-cache`; a matching `If-None-Match` answers `304`, so a shell can check often for one header. `messages` holds the caller's messages and comment notices; `unread` counts both, and the tag moves when either changes |
| `POST /api/v1/inbox/:id/ack` | member - dismisses the message for the caller. For a comment notice (`cn_…`) it deletes the caller's own notice row and nothing else, so the next reply in that thread shows a notice again |
| `GET/POST /api/v1/messages` | `message.send` |

Message targeting is groups × shell selectors × engine-version range. Besides the
console's messages, the server writes `approval`, `expiry`, `collab` and `share` messages,
`request` (someone asks for access and you may answer) and `notice` (an answer to your request,
an accepted invitation, a welcome, an invitation entry that no longer works). `data.kind`
identifies which, and `data.at` is when it happened; [notices](invitations.md#notices) lists the
kinds.

The inbox hides a message whose subject the caller can no longer reach: a project share
or a live-collab invite once they cannot see the project, an invite also once its session
is deleted, and an access request for a project once they no longer manage the project. Hidden is
not deleted: the message comes back if the access does.

Each person has one comment notice per thread. It updates as replies arrive and is built
when the inbox is read.

::: details How a comment notice reads
```json
{ "id": "cn_<24 hex>", "kind": "comment", "severity": "info",
  "title": "Ana mentioned you in Spring poster",
  "body": "<the first 140 characters of the newest message someone else wrote and nobody deleted>",
  "cta": { "label": "Open thread", "url": "<appUrl>/#/team/<sessionId>?thread=<threadId>" },
  "data": { "kind": "comment-mention", "sessionId": "...", "projectId": "...", "threadId": "...",
            "actorName": "Ana", "label": "Spring poster", "count": "1", "at": "<iso>" },
  "dismissible": true }
```

`data.kind` is `comment-mention` or `comment-reply`. A reply notice that counts several
replies is titled "New replies in Spring poster: 3". `actorName` is the person's name,
never an address, and `Member` when the account is gone. With no message by someone else
left, `body` is "This comment is no longer available." `appUrl` is `instance.appUrl`, or
empty when the app is served from this origin. The text is English; a client should build
its own title from `data` and its own link from `data.sessionId` and `data.threadId`.
:::

Each notice is checked again on every read with the rule the
[comments routes](#canvas-comments) use: the caller can still open the session, `session.view`
and `comment.view` hold, and `policy.comments.enabled` and `policy.comments.notices` are not
`false`. A notice that fails a grant or the policy is hidden and kept until it is 30 days old.
After that, the next read of the inbox (or of org-config) removes the notice, as does the next
notice written for the person. A notice whose session is deleted, or whose project the caller
can no longer reach, is deleted. Notices are never emailed today; see `policy.comments` under
[Canvas comments](#canvas-comments).

<!--i:eti-gauge-->
## Administration and health

The routes an operator and the monitoring stack read: health probes, metrics, telemetry and
audit, the fleet of installed apps, setup checks and the static files the server hands out.

### Health and metrics

| Route | Action | Notes |
|---|---|---|
| `GET /healthz` | public | `{ ok, name, accessMode, appUrl? }` - liveness |
| `GET /readyz` | public | `{ ok, store, checks }` - readiness. `503` while the store cannot answer or the mounted catalog is not prepared yet, and in production also while migrations are pending or the setup checks fail. `checks` gives each condition as a fixed word, with no error text: `store` (`ok`, `unreachable`), `catalog` (`ok`, `preparing`, `failed`), `licenceGate` (`ok`, or `deciding` while the [licence gate](partner-programmes.md#licences)'s mode is still being read at startup) and, in production, `migrations` (`ok`, `pending`, `unknown`) and `setup` (`ok`, `incomplete`, `unknown`). A `failed` catalog does not recover without a restart; the server log says why. While the licence gate is `deciding`, every other request waits up to 5 seconds for the mode and, if the mode is still unknown, answers `503 STARTING` with `Retry-After`; `/healthz` and `/readyz` answer meanwhile |
| `GET /metrics` | token | Prometheus. With `LW_METRICS_TOKEN` set, the bearer token is required. Without one, only loopback may read it, and only on an evaluation instance with no proxy: in production, behind `proxyAuth` or with `rateLimit.trustedProxyHops` above `0`, a request without the token gets `404`, from loopback too |
| `GET /api/v1/alerts` | `telemetry.view` | `{ alerts: [{ id, kind, level, month, value, threshold, title, detail, href }] }`: alerts the server raises for administrators, shown as the console banner. Today only the [blob offload trigger](operations.md#blob-offload-trigger) |

### Telemetry, activity, audit, fleet and setup

| Route | Action |
|---|---|
| `POST /api/v1/telemetry` | member or guest session; attribution per level/consent |
| `POST /api/v1/telemetry/consent` | member |
| `GET /api/v1/telemetry/summary` | `telemetry.view` |
| `GET /api/v1/stats/overview` | `telemetry.view` |
| `GET /api/v1/stats/series?days=N` | `telemetry.view` - day-bucketed audit-action counts (counts only), the console's per-view activity headers; `days` clamps 7–90 |
| `GET /api/v1/activity` | `audit.export` |
| `GET /api/v1/audit?limit=&before=` (paged: the `limit` newest events, or those older than the `before` seq; `nextBefore` is the cursor while older rows exist), `GET /api/v1/audit/head` | `audit.export` |
| `GET /api/v1/fleet` | `fleet.view` - the version histogram, plus `engineVersion` (this deploy's vendored pin) |
| `GET /api/v1/fleet/installs` | `fleet.view` - registered installs, newest activity first |
| `PATCH /api/v1/fleet/installs/:id` | `fleet.manage` - set or clear the operator name |
| `DELETE /api/v1/fleet/installs/:id` | `fleet.manage` - forget the row (bookkeeping; the device is untouched) |
| `GET /api/v1/system/setup` | `instance.config`: safe running checks, pack, store and schema |
| `GET /api/v1/system/setup/configuration` | `instance.config`: non-secret settings, callback, environment presence and retained account/test evidence |
| `POST /api/v1/system/setup/configuration` | `instance.config`: validate a setup draft and return deployment/Helm files; never saves live deployment settings |
| `POST /api/v1/system/setup/identity-test` | `instance.config`: bounded installed-issuer discovery, audited result |
| `POST /api/v1/system/setup/account-test` | `instance.config`: exact `{sub}` lookup and retained SCIM/sign-in correlation; no email merge |
| `GET /api/v1/system/setup/tools/:id` | `instance.config` plus current tool use/export permission: sample input metadata and governed checked formats |
| `GET /api/v1/system/migrations` | `instance.config` (**owner**) |

### Release notice

Whether a newer Lolly Work release is published, read from the chart repository index the server
checks once a day ([`updates`](configuration.md#updates)), with the upgrade steps for this
instance's [`install.route`](configuration.md#install). Owners and admins hold `fleet.view`;
members have `fleet.view` only through a grant. The index is not signed, so the answer is
information only. Nothing here changes the deployment.

| Route | Action | Notes |
|---|---|---|
| `GET /api/v1/admin/updates` | `fleet.view` | the last check, from memory: it never reaches the network. `{ check, channel, feedUrl, status, checkedAt, attemptedAt, error, current: { version, chartVersion }, latest, releases, security, migrates, install: { route, release, namespace, deployment, repository }, steps }`. `status` is `off`, `never`, `ok` or `failed`; `error` is a fixed word such as `unreachable`, `refused`, `redirect` or `invalid`, and a failure keeps the last good answer. `releases` lists the newer releases on the channel, newest first, each `{ version, appVersion, created, prerelease, security, migrations, migrationClasses, notesUrl, changes }`; `migrations` is `null` when the release does not say. `steps` is the ordered list for `latest`, each `{ id, title, detail, command?, doc?, optional? }` |
| `POST /api/v1/admin/updates/check` | `fleet.view` | read the index now and answer as above; within 30 seconds of the last check the answer comes from memory. `409 UPDATES_OFF` when `updates.check` is `false` |

### Static files

| Route | Notes |
|---|---|
| `GET /admin`, `GET /admin/*` | the admin console (static; every call it makes is auth-enforced) |
| `GET /info/*`, `GET /docs/*` | the signed public documentation and its Markdown twins from `instance.shellDir`, served unauthenticated ahead of the SPA fallback |
| `GET /tools/*` | a tool's files (`tool.json`, `template.html`, `hooks.js`, ...) from the pack's `tools/<id>/`, never from the shell dist. Gated like `/catalog/*`, and a tool the caller's groups cannot see answers 404, the same absence the tool index shows. A guest may fetch the tool its link opens |
| `GET /models/*` | the shell's on-device model files, when `instance.shellDir` is set: from the shell dist when it carries them, otherwise passed through to `instance.modelOrigin` (see [configuration](configuration.md#instance)) |
| `GET /`, `GET /*` | the Lolly web shell, when `instance.shellDir` is set. Registered last, so API/console/catalog/render/link routes always win; `api`, `catalog`, `tools`, `render`, `l`, `e`, `o`, `admin`, `scim`, `healthz`, `activate` and `connect` are reserved prefixes |
