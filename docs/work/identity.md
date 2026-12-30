# Sign-in and sessions

Choose how people sign in to Lolly Work, who gets in and how long they stay signed in. To stop someone's access, press **Disable access** on the console's **People** page.

![The People directory: every signed-in member with role, groups and instant lockout](shots/people-directory.svg)

<!--i:eti-checklist-->
## Set up sign-in

::: steps
- <!--i:eti-sliders--> **Choose a method.** Most organisations use the sign-in they already have.
- <!--i:eti-shield-check--> **Decide who gets in.** List domains or addresses in [`idp.admission`](#who-may-sign-in), or invite people.
- <!--i:eti-user-check--> **Add the first owner.** Put the address in [`bootstrapOwners`](#bootstrap-owners).
- <!--i:eti-users--> **Match your groups to roles.** Set [`roleGroups`](#groups-role) once groups arrive from your provider.
- <!--i:eti-clock--> **Set the session length.** The default is [12 hours](#session-length-and-renewal).
:::

<!--i:eti-sliders-->
## Choose how people sign in

| Method | Suits | Set it up |
|---|---|---|
| OpenID Connect, such as Keycloak, Entra ID, Okta, Auth0 or Google | most organisations | [Set up enterprise identity](enterprise-identity.md) |
| Several providers | a migration, or a subsidiary with its own directory | [More than one IdP](identity-providers.md#more-than-one-idp) |
| GitHub | teams that already work there | [The GitHub recipe](identity-providers.md#github) |
| Email and password | people your provider cannot reach | [Email and password](#email-and-password) |
| Passkey | a second way in, after a first sign-in | [Passkeys](#passkeys) |
| Reverse proxy | hosts that already sign people in, such as YunoHost | [Reverse-proxy sign-in](identity-providers.md#reverse-proxy-sign-in) |
| Device code | the CLI and the apps | [Device-code sign-in](#device-code-sign-in) |
| Dev provider | local development, demos and tests only | [The dev provider](identity-providers.md#the-dev-provider) |

### Email and password

Add one `kind: "password"` entry to `idp.additional`:

```json
"additional": [{ "id": "email", "kind": "password", "label": "Email and password" }]
```

There is no sign-up page, and Lolly Work sends no email. An administrator sends each person a link:

::: timeline
- <!--i:link--> On **People**, press **Copy sign-in link** on an invitation or **Copy password link** on a person.
- <!--i:mail--> Send the link yourself. It works once, for 7 days, and a new link cancels the old one.
- <!--i:lock--> The person opens the link and chooses a password of 12 to 256 characters.
:::

::: warning A password link signs in whoever has the link
Send the link in private. Only an owner can make one for another owner, for a `bootstrapOwners` address, for an owner group or for an account that already signs in another way.
:::

For a forgotten password, send a new link. The old password works until the new one is set, and setting the new one ends every session.

::: details Password links in detail
- An owner signs in with a password only if an owner made the link. You can make a link for your own account.
- A link stops working if its maker is disabled or is no longer an administrator. The audit log records `auth.password.link.refused`.
- With **Let them set a password from the invite link** ticked on an invitation, the personal link itself offers **Set a password**. See [Setting a password from the link](invitations.md#setting-a-password-from-the-link).
- A password sign-in counts as unverified, because no mailbox proved the address. Another sign-in never joins the account by that address. The person can add the other sign-in from their own profile.
- Removing a person's password sign-in deletes the password. The sign-in an account was created with cannot be removed. Use **Disable access** in that case.

If email and password is the only sign-in, print the first owner's link on the server. The same command lets a locked-out bootstrap owner back in:

```sh
docker compose exec server node scripts/password-link.ts --email ana@example.com
```

[Configuration](configuration.md#email-and-password-kind-password) lists every setting.
:::

::: details How password guessing is slowed, and how passwords are stored
Ten failed attempts in a row lock the address for 15 minutes. Attempts also count against the `auth` rate limit. Anyone can lock an address by guessing, so an administrator can **Unlock** a person without a new password.

An unknown address, a wrong password and a locked address all get the same answer. Passwords are stored as scrypt hashes. Passwords and link tokens never reach a log or the audit log.
:::

### Passkeys

A person adds a passkey in Lolly under **Settings → Workspace → Account security**, then uses **Sign in with a passkey**. A person can have 10 passkeys. Adding or removing one needs a sign-in within the last 10 minutes.

Passkeys need `instance.baseUrl` to be `https` with a host name, or `http://localhost`. An IP address turns passkeys off.

::: warning Signing out everywhere leaves a passkey working
A sign-out at your identity provider does not remove a passkey either. To stop passkey sign-in, disable the account or send SCIM `active=false`.
:::

### Device-code sign-in

The CLI and the apps sign in with a short code:

::: timeline
- <!--i:code--> The device shows a code.
- <!--i:globe--> The person opens `/activate` in a browser where they are signed in, and enters the code.
- <!--i:check--> The device is signed in as that person.
:::

A code lasts ten minutes and works once. Administrators see waiting codes in the console under **Monitoring > Connected apps**. They can deny a code but cannot approve one.

<!--i:eti-shield-check-->
## Who may sign in

`idp.admission` is checked at every sign-in, before an account is made. An admitted person's email address is on the list, is in a listed domain or has an open invitation.

```json
"idp": {
  "issuer": "https://accounts.google.com", "clientId": "…", "displayName": "Google",
  "hostedDomain": "example.com",
  "admission": { "domains": ["example.com"], "invitations": true },
  "bootstrapOwners": ["ana@example.com"]
}
```

::: warning Without idp.admission, everyone your provider verifies gets in
An empty `{}` admits invited people only. Domains match exactly, so `example.com` does not admit `sub.example.com`.
:::

[Invite people and handle requests](invitations.md) covers invitations and requests to join.

::: details The order of the checks
The first check that applies decides:

1. **Disabled.** A person disabled under one provider cannot get in through another. Re-enable each of their accounts to let them back in.
2. **Directory pins.** With `hostedDomain` set, Google's `hd` claim must match. With `tenantId` set, Entra's `tid` claim must match. A missing claim is refused, whatever is in the lists.
3. **No admission rules.** Every verified sign-in is admitted, and setup shows a warning.
4. **Unverified email.** Refused before the lists are read, so the answer never reveals who is listed.
5. **The lists.** An open invitation, an address in `emails` or a domain in `domains`.
6. **Partner programmes.** A proved partner domain admits new accounts and partner accounts. See [Add people by domain](partner-programmes.md#add-people-by-domain).

A `hostedDomain` pin also refuses invited people outside that Google Workspace. To admit them, add a second Google entry without the pin and list exact `emails` or send invitations. Do not use `domains` there.

A refused person sees the workspace name and the account they used, and can choose another account or [ask to join](invitations.md#asking-to-join). The page never shows who is listed. The audit log records `auth.denied`.
:::

::: details Verified email
Admission by address needs an email that the provider confirms. `emailVerification` has two settings for each provider:

- **`claim`** (default): the ID token must have `email_verified: true` as a boolean. The text `"true"` and a missing claim both count as unverified.
- **`trusted`**: every address from this provider counts as verified. Use this only for a provider pinned to your own directory, such as Entra with `tenantId` set.

If `claimMap.email` points at another claim, such as `upn`, the address counts as verified only when it equals the `email` claim. Addresses from a reverse proxy count as verified.
:::

::: details Bootstrap owners
`idp.bootstrapOwners` lists the addresses that become owners when their account is first made. Use this when your provider sends no groups, as with Google.

- The person must have a verified email and be admitted by `emails` or `domains`. The server refuses a configuration where one is not.
- A `hostedDomain` or `tenantId` pin can still refuse an owner, so check that the address passes.
- An owner can remove the group later, and later sign-ins do not restore the group.
- Empty the list once you have other owners.
:::

::: details Audit actions for sign-in and admission
- `auth.login` records the method, and in `admittedVia` whether an address, a domain, an invitation or a linked sign-in admitted the person.
- `auth.denied` records the email and a reason: `not-invited`, `email-unverified`, `hosted-domain`, `tenant`, `disabled`, `not-admitted` or `session-max`.
- `auth.failed` is a [GitHub](identity-providers.md#github) sign-in that could not finish.
- `auth.bootstrap-owner` records the group that was given.
- `auth.password.link.issue`, `auth.password.link.refused`, `auth.password.set`, `auth.password.fail`, `auth.password.locked`, `auth.password.unlock` and `auth.password.remove`.
- `auth.passkey.add` and `auth.passkey.remove`.
- [Invitations and requests](invitations.md#audit-actions-for-invitations-and-requests) have their own actions.
:::

<!--i:eti-clock-->
## Session length and renewal

A session lasts `policy.sessionTtlHours`, 12 hours by default. To keep active people signed in for longer, set `policy.sessionMaxHours` too. For example, 12 and 72 let someone who keeps working stay signed in for three days.

::: details The renewal rules in detail
- `sessionMaxHours` must be at least `sessionTtlHours` and at most 720. Without this setting, sessions are never renewed.
- Past half its lifetime, a session in use gets a fresh cookie. No renewal goes past `sessionMaxHours` after the sign-in.
- Every API write renews a session, and so do the three reads the apps repeat: `GET /api/auth/session`, `GET /api/v1/org-config` and `GET /api/v1/inbox`. Opening a page or an asset does not.
- Each renewal checks again that the account is enabled and still admitted.
- A device approved at `/activate` ends no later than the browser session that approved the code. Sign in again in the browser first to give the device the full time.
:::

::: details Cookies and tokens
| Person | Cookie | Lasts |
|---|---|---|
| Member | `lw_session` | `policy.sessionTtlHours`, renewed up to `policy.sessionMaxHours` |
| Guest | `lw_guest` | the time left on the guest link |

Cookies are `HttpOnly` and `SameSite=Lax`, and `Secure` when `instance.baseUrl` uses https. A member session wins when a browser has both. A session is a signed token. Lolly Work keeps no list of live sessions, only a list of revoked ones.
:::

<!--i:eti-link-->
## One person, several sign-ins

One account can have several sign-ins, such as Google and GitHub, with the same projects, groups and role. People add another sign-in from their profile. An administrator can see and remove sign-ins on the person's page in **People**.

::: figure work-identity-two-questions
The provider proves who someone is; Lolly Work decides whether they belong, then links the account and starts a session.
:::

::: details How a sign-in finds its account
Lolly Work stops at the first match:

1. The sign-in is already linked to an account.
2. An older account was made with this sign-in.
3. The provider links by email, and one account already has the same confirmed address. The audit log records `identity.link`.
4. Otherwise a new account is made.

If two accounts have the same address, nothing is linked and the audit log records `identity.link-ambiguous`. An account pinned by `hostedDomain` or `tenantId` accepts only a provider with the same pin, and a refusal is recorded as `identity.link-held`. The person can still link the sign-in from their profile.

`linkByEmail` turns email linking on or off for each provider. The default is off for additional providers, on for the main provider with `claim` and off with `trusted`. Owner and administrator accounts never join by email. A `trusted` provider also needs a pin.
:::

::: details How long a linked sign-in keeps working
A linked sign-in keeps working while the account's main sign-in was used within `idp.linkedStandingDays`, 30 by default. After that, a person removed at your identity provider cannot get in through a personal account they linked earlier.

Groups are kept for each sign-in. The account has the groups of every sign-in used within the same number of days. A linked sign-in never changes the account's name or email.
:::

::: details Removing a sign-in
- Two sign-ins cannot be removed: the one the account was made with (`409 ACCOUNT_SIGN_IN`) and the last one (`409 LAST_SIGN_IN`).
- Removing one ends every session of the account. A person who removes their own stays signed in on the device they used.
- An administrator needs `grant.edit`, and only an owner can remove an owner's sign-in.
- If the provider links by email, the same sign-in joins the account again next time. To prevent that, set `linkByEmail: false` or disable the account.
- The audit log records `identity.unlink`. A sign-in that belongs to someone else is refused with `409` and recorded as `identity.link-refused`.

[API reference](api.md#sign-in-and-sessions) lists the routes.
:::

::: details Accounts from before migration 0039
The upgrade links each existing account to the sign-in it was made with, and marks the email as unconfirmed. Nothing joins that account by email until the person signs in again and the provider confirms the address.
:::

<a id="groups-role"></a>

<!--i:eti-users-->
## Groups and roles

A person's groups decide their role. Groups come from your provider's `groupsClaim`, and you can add **local groups** in the console. Map your own group names in `idp.roleGroups`:

```json
"idp": {
  "roleGroups": {
    "owner": ["Work Owners"],
    "admin": ["IT Administrators"],
    "approver": ["Legal, EMEA"],
    "author": [],
    "viewer": ["Read Only"]
  }
}
```

The highest match wins, in this order: owner, admin, approver, author, member, viewer. Someone with no match is a member. [Roles and grants](permissions.md) lists what each role can do.

::: details Rules for group names
- Without a mapping, groups called `owner`, `admin`, `approver` and `author` give those roles. An empty list turns that role's mapping off.
- Names are exact and case sensitive, and may contain commas. Duplicates and wildcards are refused.
- A changed mapping applies to existing accounts at their next request.
- Anyone who can edit local groups can give any mapped role. Each change is audited.
- Groups with the same name from two providers count as one group. Use different names if they should have different access.

[Customer setup](customer-setup.md) checks a mapping and shows the intended owner before you deploy.
:::

<!--i:eti-lock-->
## Offboarding, disable and revocation

**Disable access** stops a person at once. Every session ends on its next request, and links they shared stop working (`410 LINK_MAKER_DISABLED`). Enable the account again and the links work again. SCIM `active=false` does the same.

To revoke a person's links and tokens for good, use the offboarding step in [Account data controls](account-lifecycle.md). Project transfer and personal data are covered there too. The last active owner cannot be disabled.

::: details Every way a session can end
| Action | Ends | Who |
|---|---|---|
| **Disable access**, or SCIM `active=false` | every session of the person | administrator or your provider |
| **Sign out everywhere** on a person in the console | every session of the person, who may sign in again | administrator with `grant.edit` |
| **Sign out everywhere** in Lolly, under **Settings → Workspace** | every session of your own | the person |
| **Signed in on**, in the console, or `lw users end-session` | one browser or app, from the release after %work{version} | the person, or an administrator |
| **Sign out** | this browser's session | the person |
| Provider back-channel logout | the sessions from one provider sign-in | your provider ([setup](enterprise-identity.md#2-register-the-client)) |
| Expiry | the session | automatic |

The routes for one browser or app are `POST /api/v1/me/sessions/:id/end` and `POST /api/v1/users/:id/sessions/:session/end`.

A person can use **Sign out everywhere** five times an hour. Agents and service tokens cannot use that route. Copying an old cookie back does not restore access.

A changed group or role applies to the next API request. The role shown in an open app can be out of date until its session renews.
:::

<!--i:eti-user-check-->
## Guest sessions

A guest link admits someone without an account to one tool or document, until the link expires. `policy.guestLinks.maxTtlHours` limits how long, and `guestLinks.enabled: false` refuses new guest links. The guest role gives no other access.

[Guest links in a browser](sharing.md#guest-links-in-a-browser) covers how a guest joins, and [Guest write authority](permissions.md#guest-write-authority) covers what they can do.

<!--i:eti-cpu-->
## Machine credentials

SCIM connectors and automation use bearer tokens. An owner makes each token. It is shown once and stored as a hash. [SCIM provisioning and service tokens](enterprise-identity.md#machine-credentials) covers expiry, rotation and scope.
