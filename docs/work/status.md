# What Lolly Work does today

Lolly Work is a server your organisation runs for its Lolly users. It adds one sign-in, shared projects,
a library of brand assets, server renders, links you can turn off, approvals and an audit log.

One person making files on one device needs only [Lolly](/info/). Add Lolly Work when people share
templates, need managed access or want [on-demand rendering](/info/#on-demand).

## Try the demo

Start as **Marketing** to edit a template. Switch to **Admin** to see who controls the
locked fields. Use sample data only. The sandbox resets and its address can change.

{{WORK_DEMO_LINK}}

To run your own server, start at [Deploy](/info/operate.html).
Check the [release notes](https://github.com/lolly-tools/lolly-work/releases) for the version you deploy.

::: figure work-status-capabilities
What Lolly Work %work{version} does, what to check on your own systems before you rely on it and what is not built.
:::

<!--i:eti-badge-check-->
## Ready to use

- **Sign-in.** Your own OpenID Connect provider (one or several), GitHub, email and password,
  passkeys, a reverse proxy or a short code for the CLI and native apps. SCIM adds, changes
  and disables people from your directory. Back-channel logout from your provider ends the
  Lolly Work sessions that came from one provider session. See [Sign-in and sessions](identity.md).
- **People and access.** Roles that follow your directory groups, allow and deny grants,
  invitations with personal links, requests to join and requests for access. See
  [Roles and grants](permissions.md) and [Invite people and handle requests](invitations.md).
- **Team projects.** A role on each project, shared files and subfolders, canvas and workspace
  threads, direct messages with colleagues or invited agents, live workspace presence over
  `/ws/workspace`, saved versions, live co-editing and a safe choice when two people save the same
  session. See [Team projects](team-projects.md).
- **A governed library.** Your design system, assets members submit with optional review,
  your own metadata fields, collections, versions, expiry and holds, plus 15 kinds of DAM and
  storage source. See [Catalog and content](catalog.md).
- **Rules for tools and first use.** Lock, restrict or hide a tool's inputs per group, and choose the
  values a tool starts from for each group. Configure
  the first-use experience for connected apps: featured tools and utilities, starting or locked
  theme and browse view, and a welcome notice. Govern feature flags and managed AI, and keep the
  policy as one document. See [Policy and governance](governance.md).
- **Renders, campaigns and links.** Server renders in SVG and PNG, and JPG, PDF, MP4 and WebM
  with a render worker, including video Content Credentials when a signing identity is configured.
  Durable render jobs and batches that recover after a restart, with signed callbacks, live
  `google-sheets` and `airtable` data sources, and delivery by reference. Multi-edition campaigns
  (`#/campaigns`, `/api/v1/campaigns`) with cell reuse, slice approvals, embargo and expiry
  windows, `.ics` social calendar feeds and HMAC inbound webhook triggers (`/api/v1/triggers`).
  Signed links that expire and that you can turn off, including guest links. See
  [Share renders and links](sharing.md) and [Render jobs and batches](renders.md).
- **Delivery.** Send finished exports to 19 destination kinds: S3-compatible storage, WebDAV, a
  signed HTTPS receiver, Brandfolder, Cloudinary, Optimizely CMP, Git pull requests on GitHub or
  GitLab, Facebook, Instagram, Threads, TikTok, YouTube, LinkedIn, Bluesky, Mastodon, PeerTube,
  Misskey, Lemmy and Discord. The social adapters are tested against fixtures, not live accounts.
  Supports optional human approval, scheduled
  releases (`deliverNotBefore`) and signed `lolly/release-packet-v1` editorial sidecars. See
  [Organisation delivery destinations](delivery.md).
- **Approvals.** Ordered chains with `any`, quorum and `all` rules. Separation of duties.
  Review of a frozen set of source files, or of one exact exported file. The approved file can
  have a signed record of the approval in its Content Credentials when the requester leaves that
  box ticked and the server can sign. One approval can cover a template's variants. See
  [Approvals](approvals.md).
- **Partner programmes.** Resellers, distributors and other partners each get their own tools,
  templates, files, company details and agent tokens, and files reach them by the licence each
  file records. See [Run a partner programme](run-a-partner-programme.md).
- **Brand pages and colour edits.** Publish a design system's brand page on the instance, off by
  default, and let a brand manager change the instance's colours with no pack rebuild. See
  [Host a brand page](design-system-administration.md#host-a-brand-page) and
  [Edit this instance from the studio](design-system-administration.md#edit-this-instance-from-the-studio).
- **Records.** Content Credentials signing, a hash-chained audit log, SIEM forwarding and
  telemetry with dashboards: the web, desktop and mobile apps send usage counts while a member is
  signed in, unless the policy is `off`. This needs Lolly 2.0. See [Audit log](audit.md) and [Telemetry and dashboards](telemetry.md).
- **Agents.** Invite an MCP agent to one document, one project or your whole account
  (`/api/v1/me/agents`), under your own identity and current permissions. See
  [Invite an agent](document-agents.md). A service token, narrowed to scopes
  and tools, can also connect an agent to the organisation MCP endpoint for renders, batches,
  delivery, catalog search and visual intents. See
  [Connect an agent over MCP](automation-api.md#connect-an-agent-over-mcp).
- **Setup and packaging.** A six-step guided setup in the console, container images, a Helm
  chart (with an optional render-worker tier) and Compose. See
  [Configure your first Lolly Work instance](customer-setup.md) and [Install Lolly Work](install.md).

<!--i:eti-search-->
## Check on your own systems first

Lolly Work's tests check the code against each vendor's published contract, using recorded
fixtures for identity providers and DAMs. They cannot show that your tenant matches that
contract, so run these checks before you rely on an integration.

Brandfolder has successful integration use reported at SUSE, including administrator change management, in [the deployment account](/info/suse-brandfolder.html) recorded on 31 October 2026. That is evidence for the connected workflow. It does not qualify every optional field, another tenant or the separate outbound Brandfolder delivery adapter.

- **Identity.** Check your registered callbacks, real owner groups, SCIM subject correlation,
  denied groups, revocation and source disable. [Customer setup](customer-setup.md) walks
  through each check and shows which integrations it has observed.
- **Sources.** Each [provider guide](providers/README.md) lists what has been confirmed against
  a real tenant and what to verify on yours: field names, approval mapping and original-file
  checksums. [Check a source on your own tenant](providers/tenant-check.md) gives the steps.
- **Delivery.** The S3 adapter has been checked live against an S3-compatible host. WebDAV
  and signed HTTPS have wire tests and opt-in checks that have not yet run against a real
  receiver. Brandfolder, Cloudinary, Optimizely CMP, Git pull requests and the social adapters
  are fixture-tested; test each destination against a dedicated staging target before enabling
  production writes.
- **Release artifacts.** Lolly Work %work{version} ships signed server and render-worker images for Linux
  amd64 and arm64, and its release record does not claim native arm64 runtime
  qualification. Choose and verify the image digests, client and worker versions, registry
  access and any `imagePullSecrets` before you install.
- **Your pack.** `inspect:pack` and Customer setup load your tools through the installed
  engine and report incompatible requirements, missing files and unsupported server formats.
  A passing engine-pin check does not establish that your clients and workers match.
- **Employee clients.** Lolly Work's audits, SBOM and notices cover its own deployment. Review the
  desktop and mobile binaries, their third-party notices and their distribution terms in the
  Lolly release you deliver.
- **Audit anchoring.** Lolly Work logs the audit head at boot and every hour. A database superuser
  can still bypass the append guard or truncate the tail, so collect heads in a store that
  your database administrators cannot change. See [Audit log](audit.md).
- **Brand pages.** A real published folder was served under its policy in Chromium, with no
  blocked request. Other browsers and an instance behind a CDN have not been checked.
- **Moving off a hosted render API.** The Bannerbear V5, Bannerbear V2 and Placid adapters, off
  by default, come from those vendors' public documentation and fixtures and have not run against
  a live account. [The move from a hosted render API](move-from-render-api.md) has a check list
  for anyone who has such an account.
- **Shell and pack on Kubernetes.** Bring a built web shell on a volume you populate; brand
  packs are bring-your-own too (`pack.type` defaults to `none`). A wrong shell path fails at
  boot rather than serving an ungoverned app.

![The client fleet view: which shell and engine versions are talking to this deployment](shots/client-fleet.svg)

The console's **Monitoring → Connected apps** page lists the Lolly versions that talk to your server, for matching
clients to a release.

<!--i:eti-calendar-->
## New in 2.0

Lolly Work 2.0 adds:

- **Event subscriptions.** Send a receiver what happens to deliveries, renders, approvals, the
  library, brand edits, campaigns, projects and templates, in order and signed, and send any part
  again. See [Follow what happens on the instance](automation-api.md#follow-what-happens-on-the-instance).
- **Renders that refuse to change.** Name an earlier render, and the new one fails, with a list of what
  changed, when the tool, engine, design system, policy or a library file is no longer the same.
  See [Lock a render to an earlier one](renders.md#lock-a-render-to-an-earlier-one).
- **What a piece was asked to do.** A server render can record its visual intent in the file.
- **Copying a project to another instance**, with its sessions, files and folders. See
  [Copy a project](project-portability.md#copy-a-project-to-another-instance).
- **Signing out one device**, your own or another person's. See
  [Offboarding, disable and revocation](identity.md#offboarding-disable-and-revocation).
- **Steadier delivery.** A delivery whose server stopped is settled and its owner told, and
  retention can remove the file a finished delivery kept.
- **More of the console.** Starting values for a tool, and limits on a staff token.
- **A rule for Content Credentials on one tool.** See [the enforce block](governance.md#the-enforce-block).

Releases 1.2.1 through 1.3.1 added whole-account agent invitations, first-use experience
policy, multi-edition campaigns with slice approvals and `.ics` social calendars, HMAC inbound
webhook triggers, workspace social threads and direct messages, live `google-sheets` and
`airtable` data sources, Optimizely CMP, Git pull-request and social delivery adapters with
scheduled Release Packets, and server MP4 and WebM rendering with video Content Credentials.

<!--i:eti-hammer-->
## Not built yet

- **Communication kinds on published templates.** A design system can declare its communication kinds and check house rules locally; per-kind governance switches, staff-group template publishing and template receipts for kinds are not built on Lolly Work yet.
- **Deciding approvals over the organisation MCP endpoint.** A token with `approvals.request`
  can ask for a review of its own render. Deciding stays with people.
- **Bringing an old render back.** A locked render refuses change. It cannot fetch an earlier
  version of a tool, font or library file. See
  [Render jobs and batches](renders.md#what-a-receipt-does-not-prove).
- **Destination setup in the console or CLI.** Delivery destinations are configuration only.
- **Several server nodes for live editing.** The live-editing server runs on one node.
- **High availability and central publication.** Trusted central pack publication and
  high availability have no selected deployment contract yet.
- **Direct SAML.** Connect a SAML-only provider through an OpenID Connect broker such as
  Keycloak.

<!--i:eti-history-->
## Release history

::: timeline
- <!--i:sparkle--> **2.0.0, 31 December 2026.** The current release: one invite link for a whole team, event subscriptions, renders locked to an earlier one, copying a project between instances and signing out one device. Four database migrations. [Release notes](https://github.com/lolly-tools/lolly-work/releases/tag/v2.0.0).
- <!--i:box--> **1.3.1, 23 December 2026.** Publish approved work to social networks, one public address that follows the newest approved version, a shorter admin console and a fix for CVE-2026-133245 in the HTML parser. Four database migrations. [Release notes](https://github.com/lolly-tools/lolly-work/releases/tag/v1.3.1).
- <!--i:box--> **1.3.0, 18 December 2026.** Security release: Node.js 26.15.1 in every image, and checks on deeply nested JSON before it is read. [Release notes](https://github.com/lolly-tools/lolly-work/releases/tag/v1.3.0).
- <!--i:box--> **1.2.8, 17 December 2026.** Safer catalog delivery order on PostgreSQL and full-size shader renders.
- <!--i:box--> **1.2.7, 16 December 2026.** Design requests to partners limited to the fields you pick.
- <!--i:box--> **1.2.5, 7 December 2026.** Campaigns, slice approvals, `.ics` social calendars, inbound triggers, scheduled Release Packets and Lolly 1.2.5 shell parity.
- <!--i:box--> **1.2.4, 6 December 2026.** Workspace social threads, direct messages, `/ws/workspace` presence, whole-account agents and server MP4/WebM rendering.
- <!--i:box--> **1.2.2, 24 November 2026.** Matched to Lolly 1.2.2, including YunoHost `1.2.2~ynh1` packaging.
- <!--i:box--> **1.2.1, 19 November 2026.** Matched to Lolly 1.2.1.
- <!--i:box--> **1.2.0, 9 November 2026.** Matched to Lolly 1.2.0. [Release notes](release-1-2-0.md).
- <!--i:box--> **1.1.3, 29 October 2026.** Matched to Lolly 1.1.3. [Release notes](release-1-1-3.md).
- <!--i:box--> **1.1.2, 20 October 2026.** Matched to Lolly 1.1.2. [Release notes](release-1-1-2.md).
- <!--i:box--> **1.1.1, 15 October 2026.** Matched to Lolly 1.1.1.
- <!--i:box--> **1.1.0, 12 October 2026.** Released together with Lolly web 1.1.0.
:::

::: details For contributors
A local `pnpm test` exercises only the memory store. CI runs the PostgreSQL leg with
`LW_TEST_DATABASE_URL` set.
:::
