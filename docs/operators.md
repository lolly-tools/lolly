# Manage

Lolly runs on each person's device. These pages are for whoever runs **Lolly Work**, the project's open-source organisation server for sign-in, shared projects, governed assets, reviews and server jobs.

Start with [Use Lolly at your organisation](/info/organisation.html) to see what members get, or [Lolly Work architecture](/info/work-overview.html) for what the server does.

<!--i:eti-lock-->
## Set access and policy

- [Adoption & Governance](/info/adoption-governance.html) covers the rollout and the role of brand rules.
- [Identity and sessions](/info/work-identity.html) covers sign-in and group mapping. [Roles and grants](/info/work-permissions.html) explains roles, grants and the owner guard.
- [Policy and governance](/info/work-governance.html) covers tool overlays, locked inputs, first-use defaults (`/api/v1/policy/first-experience`) and policy as code. [Manage organisation AI policy](/info/work-ai-policy.html) covers approvals and execution limits.
- [Account data controls](/info/work-account-lifecycle.html) and [Lolly Work storage and data lifecycle](/info/work-data-lifecycle.html) cover exports, offboarding, retention and their limits.
- [Profiles, brands and tool configuration](/info/configuration.html) covers which tools and design systems a build of Lolly carries.

<!--i:eti-link-->
## Connect assets and review work

- [Use Lolly with your existing DAM](/info/use-with-dam.html) explains source authority and connected production. [The SUSE Brandfolder account](/info/suse-brandfolder.html) records one adoption. [Plan a DAM transition](/info/dam-transition.html) covers an optional later move.

- [Design-system administration](/info/work-design-system-administration.html) covers source inventory, reviewed changes and rollback.
- [Catalog and content](/info/work-catalog.html) covers shared assets and exposure rules. [Provider guides](/info/work-provider-guides.html) gives each source platform's setup and verification requirements.
- [Approvals](/info/work-approvals.html) covers review chains, campaign slice approvals and separation of duties. [Rendering and sharing](/info/work-sharing.html), [Render jobs and batches](/info/work-renders.html) and [Automate with the Lolly Work API](/info/work-automation-api.html) cover server output, multi-edition campaigns (`#/campaigns`, `.ics` calendars), HMAC inbound triggers (`/api/v1/triggers*`) and [organisation delivery destinations](/info/work-delivery.html).
- [Invite an agent](/info/work-document-agents.html) covers scoped document, project and whole-account (`/api/v1/me/agents`) invitations, expiry and revocation. An invitation never grants deployment or infrastructure access.

<!--i:eti-search-->
## Find the next task

- [Create](/info/creators.html) has the creative tasks and team playbooks.
- [Deploy](/info/operate.html) covers installing and maintaining Lolly and a Lolly Work server. An instance's configuration is separate from a person's content profile.
- [Trust](/info/trust.html) explains data flows, signatures and security boundaries.
