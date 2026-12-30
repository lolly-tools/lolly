# Roles and grants

A role sets what a person may do in Lolly Work. A grant then allows or denies one permission for a group, a
person or everyone. A deny always wins.

::: figure work-permissions-ladder
Each role adds to the role below. Grants sit over the roles: any matching deny wins, then any matching allow, then the role default.
:::

::: steps
- <!--i:eti-lock--> **Open Permissions.** In the console, choose **Settings**, then **Permissions**.
- <!--i:eti-sliders--> **Add a grant.** Choose a group, a permission and **Allow** or **Deny**.
- <!--i:eti-eye--> **Check the result.** **Access preview** shows what the group can do.
:::

<!--i:eti-users-->
## Roles

| Role | What it adds to `member` |
|---|---|
| `owner` | everything, with the [owner-only powers](#owner-only-powers) |
| `admin` | the catalog, policy, grants, people, links, audit, server renders and partner programmes, and everything in the rows below |
| `brand-manager` | [this instance's colours](design-system-administration.md#edit-this-instance-from-the-studio), its brand page and its design system |
| `approver` | approving and rejecting requests |
| `author` | submitting assets to the catalog |
| `member` | the default: use tools, save and share sessions, create projects, export and make links |
| `viewer` | less than a member: read the catalog and sessions, join live rooms and comment |

A person's groups give the role, and the highest row that matches wins. Map your own group names with
`idp.roleGroups` ([groups and roles](identity.md#groups-role)). With no mapping, a group called `owner`,
`admin`, `approver` or `author` gives that role.

Each project also has [its own roles](team-projects.md#people-and-roles), such as editor and viewer.

::: details Every action by role
- **`viewer`**: `catalog.read`, `session.view`, `collab.join`, `comment.view`, `comment.create`,
  `comment.edit`.
- **`member`**: viewer, plus `tool.use`, `session.create`, `session.edit`, `session.delete`, `session.share`,
  `comment.resolve`, `comment.moderate`, `project.create`, `group.create`, `export.download`,
  `export.request`, `delivery.create`, `link.create`.
- **`author`**: member, plus `catalog.submit`.
- **`approver`**: member, plus `approval.act`.
- **`brand-manager`**: member, plus `brand.edit`, `brand.page.publish`, `brand.switch`.
- **`admin`**: author, approver and brand manager, plus `catalog.publish`, `catalog.expire`, `catalog.hold`,
  `catalog.scan`, `catalog.edit`, `catalog.collection.manage`, `catalog.provider.read`,
  `catalog.provider.manage`, `catalog.injectable.manage`, `placement.manage`, `policy.edit`, `grant.edit`,
  `link.revoke`, `link.create-guest`, `message.send`, `telemetry.view`, `fleet.view`, `fleet.manage`,
  `audit.export`, `project.manage`, `project.archive`, `approval.assign`, `export.server`, `user.invite`,
  `programme.manage`, `programme.contain`.
- **`owner`**: admin, plus `instance.config`, `catalog.provider.credential`, `catalog.provider.publish`,
  `scim.manage`, `token.manage`.
- **`guest`**: nothing. A guest's access comes from the link.
- **`automation`**: `catalog.read`, `tool.use`, `export.server`, `delivery.create`, `audit.export`, each
  through the matching [token scope](enterprise-identity.md#service-tokens). Only a service token has this
  role.

A person has one role. Someone in both a brand manager group and an approver group is a brand manager, and
needs an `approval.act` grant to approve. A service token made with `--role viewer` has the viewer role.
:::

<!--i:eti-sliders-->
## Grants

![The Permissions page: a list of allow and deny rules for groups](shots/permissions-grants.svg)

```bash
lw grants list
lw grants add group:brand policy.edit '*' --effect allow
lw grants rm  group:brand policy.edit '*'
```

| Field | Form |
|---|---|
| `principal` | `group:<name>`, `user:<id>`, or `*` for everyone |
| `action` | a permission from [the list by role](#every-action-by-role) |
| `resource` | `*`, or one resource such as `tool:<id>` |
| `effect` | `allow` or `deny` |

A change applies to the next request, with no restart, and is in the audit log. The API is
`/api/v1/grants`.

::: warning A deny wins for everyone it matches
A deny overrides every allow and every role, for admins and owners too. A `tool.use` deny hides the tool,
and a deny for `*` also reaches people who are not signed in on an open deployment.
[Preview the group](#checking-your-work) first.
:::

::: details Which permissions narrow to one resource
<a id="which-permissions-narrow"></a>

Every permission works with `*`. These also work with one resource:

- `tool:<id>`: `tool.use`, `export.download`, `export.request`, `export.server`, `link.create` and
  `link.create-guest`.
- `destination:<id>`: `delivery.create`.
- `project:<id>`: `project.manage`.
- `session:<id>` or `project:<id>`: `session.view`, `session.edit`, `comment.view`, `comment.create`,
  `comment.edit`, `comment.resolve` and `comment.moderate`.
- `chain:<id>`, `approval:<id>` or the subject of the request: `approval.act`.
- `programme:<id>`: `programme.manage` and `programme.contain`.

Some rules apply:

- With `programme:<id>`, `programme.manage` covers the programme's agent tokens, its usage report,
  [View as](partner-programmes.md#view-as-partner) and template review. The other programme routes need `*`.
- Tags do not work: list each tool. To keep assets from a group, use [submission
  groups](catalog.md#submitting-an-asset) or [provider exposure](catalog.md#exposure-governance).
- A rule that could never apply is refused with `400 GRANT_NEVER_MATCHES`. The console marks an older rule
  like this, and you can delete the rule safely.
:::

::: details Explicit allow and the role default
<a id="how-evaluation-works"></a>

A tool is hidden when a `tool.use` deny matches. Otherwise the tool shows when its
[visibility](governance.md#visibility) includes the person, or when an allow grant covers them. The `member`
role alone does not show a tool that visibility hides. The catalog, the tool's files, Access preview, server
renders and the organisation MCP all use this rule.
:::

::: details Grants for partners
People and agent tokens in a partner programme can only do a fixed list of things, whatever a role or grant
allows: read the catalog, use tools, work on their own sessions and comments, join live editing, create
projects, export, ask for an export review, make links and submit files. They can never do an admin action. A
grant that cannot apply to partners has a `partnerScope` note. [What partners can never
do](partner-programmes.md#what-partners-can-never-do) has the list.
:::

<!--i:eti-clipboard-->
## Common recipes

Use your own group, tool and destination names.

```bash
# Edit with a tool, but not export
lw grants add group:contractors tool.use        'tool:campaign-banner' --effect allow
lw grants add group:contractors export.download 'tool:campaign-banner' --effect deny

# Submit assets for review
lw grants add group:design catalog.submit '*' --effect allow

# Publish assets without a review (this group also needs catalog.submit)
lw grants add group:trusted-contributors catalog.submit.direct '*' --effect allow

# Edit asset details and versions
lw grants add group:brand catalog.edit '*' --effect allow

# Make collections
lw grants add group:brand catalog.collection.manage '*' --effect allow

# Stop a group sending to one destination
lw grants add group:contractors delivery.create 'destination:campaign-archive' --effect deny
```

::: details Edit but not export
The deny wins over the member default. For that tool only, Lolly shows **Request approval**, or nothing, in
place of **Download**. Add the same pair for each tool. An old app reads only the setting for the whole
workspace, so people need a current app.
:::

::: details Let a team contribute assets
The `author` role has `catalog.submit`. No role has `catalog.submit.direct`. With a chain in
`policy.submit.chain`, a submission waits for [approval](approvals.md) from that chain's groups. See
[reviewing what was submitted](catalog.md#reviewing-what-was-submitted).
:::

::: details Let a team curate metadata and versions
`catalog.edit` covers [your own fields](catalog.md#org-defined-metadata), an asset's name, description and
tags, and its [versions](catalog.md#versions): replace, roll back, delete and retire. It covers only assets
that the person can already see. Defining the fields needs `policy.edit`. A submission still in review is
edited in the review queue. `policy.submit.chain` applies to submissions and does not apply to new versions.
:::

::: details Let a team curate collections
<a id="curating-a-shareable-set-catalogcollectionmanage"></a>

`catalog.collection.manage` lets a group create, change and delete [collections](catalog.md#collections) and
choose who sees them. Two rules protect the assets:

- a person can add only assets they can see;
- a link to a collection is refused when it has an asset that the person making the link cannot see.

Reading a collection needs no extra permission. Each person sees only the assets they already get.
:::

::: details Narrow an organisation destination
Every member may send to an organisation destination, so a deny removes one from a group. [Who may
send](delivery.md#who-may-send) explains how grants, approval chains and automation work together.
:::

<!--i:eti-lock-->
## Owner-only powers

Only an owner can do these five things or grant them:

- **Change the deployment configuration**: `instance.config`.
- **Store a provider credential**, turn the provider on and run the [move off a DAM](offboarding.md):
  `catalog.provider.credential`.
- **Publish Lolly exports to another DAM**: `catalog.provider.publish`.
- **Make a SCIM token** for your identity provider: `scim.manage`.
- **Make a service token** for automation: `token.manage`.

::: details The escalation guard
- Only an owner can create or remove a grant for one of these actions, or apply a [governance
  document](governance.md#policy-as-code) that does. Anyone else gets `403 OWNER_ONLY_ACTION`.
- Only an owner can create, remove or assign a group that gives the owner role or an owner-only grant, or
  change an owner's local groups. Admins manage groups up to their own role.
- Only an owner can copy or renew an invitation that gives owner access, or issue a sign-in link to a person
  with an owner-only permission.
:::

<!--i:eti-user-check-->
## Guest write authority

A guest can edit because their link is a `guest-edit` link. Grants do not apply to guests, so a `session.edit`
deny for everyone stops members and does not stop guests. To limit guests, do one of these:

| To | Do this |
|---|---|
| Lock an input for every guest | Add any [input rule](governance.md#per-input-access) for that input |
| Stop one guest link | [Revoke the link](sharing.md#turning-a-link-off) |
| Stop every guest | Set `guestLinks.enabled` to `false` ([configuration](configuration.md#invitations-requests-and-sharing)) |
| Stop the guests of one person | Deny that person `link.create-guest`, or disable their account |

Guests who are already in a room lose access at their next change, or at the next connection check.

::: details Input rules and guests
Any rule on an input locks that input for guests, even a rule that gives the `guests` group `editable`. An
input with no rules is editable for guests.
:::

<!--i:eti-eye-->
## Checking your work

**Settings → Access preview** shows the role, permissions, tools, inputs and profile fields for the groups you
choose.

```bash
lw preview --groups marketing,contractors
```

For a partner programme, **See what they get** gives the same answer, and **View as partner** opens the app as
one of its partners ([Partner programmes](partner-programmes.md#see-what-they-get)).

::: details What a connected app reads
Each app polls `GET /api/v1/org-config` for the person's identity, role, permissions, tool and input rules,
managed profile fields and feature flags, filtered for their groups. The preview route is
`GET /api/v1/org-config/preview?groups=…`. A profile field with `mode: locked, source: idp` comes from the
identity provider and has a padlock in the profile.
:::

<a id="related"></a>
