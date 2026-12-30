# Adoption & Governance

Start with one team and the files they ask for most. This page covers who uses Lolly, a first rollout, how to measure the result and who decides what the tools allow.

Lolly is working for a team when a person who is not a designer makes a finished, on-brand file without help.

<!--i:eti-info-->
## Status

- **Released.** Lolly has been public under MPL-2.0 since 30 August 2026, with a web app, an App Store app for iPhone and iPad and installers for macOS, Windows, Linux and Android. SUSE runs the same code internally and shares no usage data. Features, defaults and tools still change between releases.
- **Not independently audited.** Content Credentials, certificates and the encryption of PDFs, ZIP files and links use standard algorithms, with fuzz tests and a written [threat model](/info/threat-model.html). No independent party has audited or certified them.
- **Little public evidence of adoption.** We see only the stories people choose to share. [Send us yours](#we-need-your-story).

<!--i:eti-users-->
## Who Lolly is for

Plan the rollout around the **producer**, the person who is not a designer and needs a file today.

| User | What they need | What they use |
|---|---|---|
| **Producer:** marketing, sales, events, operations | A finished file that follows the brand | The app: pick a tool, fill in the fields, get the file |
| **Brand owner or designer** | No more retyping the same layout for each request | A design system, the asset catalog and tools with the brand rules in them |
| **Developer or platform team** | Files made by a build or a server | The CLI, links, MCP endpoints and self-hosting |
| **AI agent** | The same render for the same inputs ([how far that goes](/info/determinism.html#how-far-byte-identical-renders-go)) | The MCP tools |
| **IT and security** | Fewer uploads of sensitive files to outside websites | On-device utilities, air-gapped hosting and policy they can review |

**Urgent notices count too.** Make a tool for incident notices, compliance reports and executive briefings before you need one, so that anyone on duty can produce a correct document.

<!--i:eti-graduation-cap-->
## What onboarding looks like

### The first 15 minutes (any producer)

::: timeline
- <!--i:globe--> **Open Lolly.** The public web app needs no install and no account. Your organisation's own Lolly may ask you to sign in ([Use Lolly at your organisation](/info/organisation.html)).
- <!--i:search--> **Pick a tool**, such as an event agenda, a social link card or a certificate.
- <!--i:pentool--> **Fill in the fields.** The tool sets the fonts, colours and spacing.
- <!--i:download--> **Get the file.** Download it, copy a share link or export a batch.
- <!--i:folder--> **Save your work** as a session, in a project or as a template for next time.
:::

![Deck Studio's title slide, ready for your words](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&css=%23tool-canvas%20.ds-slide~.ds-slide%7Bdisplay%3Anone%7D&cropSelector=%23tool-canvas%20.ds-slide&dark=1&filename=ce-deck-studio-cold)

### The brand owner or designer

1. **Start from a design system.** [Lolly Demo](/info/lolly-demo.html) is a finished one and Lolly Starter is a blank one. [Lolly Design System Setup](/info/brand-studio.html) brings in your own colours, type and logos. [Brand architectures](/info/brand-architectures.html) covers parent brands, sub-brands and companions.
2. **Build the asset catalog:** logos, palettes and fonts.
3. **Make the tools people ask for most.**
4. **Remake one well-known file** and show the old and new versions next to each other.
5. **Lock what must stay the same.** A deployment can supply a managed design system, so people use its colours, type and logos and cannot change them ([managed systems](/info/configuration.html#supplied-and-local-design-systems)).

![The Files room of Lolly Design System Setup](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dcatalogue&width=1440&height=900&dpi=192&waitMs=1800&walker=1&format=svg&dark=1&filename=aud-brand-catalogue)

### The developer or platform team

1. Run a tool from the **CLI**: `lolly qr-code --url=… --output=…`.
2. Add a render to a **build step** or an **MCP endpoint**.
3. **Pick a host** on [Deploy](/info/operate.html), or use the hosted web app.

**Settings → Capabilities** lists every part of Lolly, grouped by what each one makes and where it runs.

![The Capabilities panel in Settings](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dcaps&width=1440&height=900&dpi=192&waitMs=2600&cropSelector=%23dash-caps&walker=1&format=svg&dark=1&filename=ce-capability-map)

### IT and security

1. Check **where data goes** for the workflows you turn on. Editing and verification run on the device. Lolly Work adds sign-in, shared content, server jobs, telemetry and audit records: read [Server surface](/info/server-surface.html) and [Privacy](/info/privacy.html#organisation-services-with-lolly-work).
2. Start with low-risk files, because there is no independent audit yet.
3. Decide who owns [governance](#governance-when-a-team-wants-a-process).

<!--i:eti-gauge-->
## Measuring adoption

The main measure is **self-served requests**: routine requests that people now finish without asking a designer.

| Signal | What to count |
|---|---|
| **Activation** | Invited people who make at least one file they needed |
| **Self-serve rate** | Files people made themselves |
| **Time to file** | Minutes from the brief to the finished file |
| **Tool coverage** | Routine file types that have a tool |
| **Repeat use** | People who come back within 30 days |
| **Self-served requests** | Routine requests that no longer reach the design team |

::: warning Check the last row
If the other numbers rise and self-served requests stay flat, people are trying Lolly and still asking for files.
:::

Standalone Lolly keeps its usage counts on each device. With **Lolly Work**, the web, desktop and mobile apps send counts to your instance, and its [dashboards](/info/work-telemetry.html) chart them. Decide the attribution and consent policy before the pilot.

### The 90-day pilot cycle

::: timeline
- <!--i:people--> **Weeks 1 to 2: bring in one team.** Make the tools they need most and fix what blocks them.
- <!--i:search--> **Weeks 3 to 10: watch and fix.** Follow the numbers and collect stories.
- <!--i:checklist--> **Weeks 11 to 12: decide.** Read the number of self-served requests, then choose the next tools and the next team.
:::

<!--i:eti-shield-check-->
## Governance, when a team wants a process

Most people need no process. They save their work as a session or a template, and share it as a link, a `.lolly` file or a live collaboration.

When a team wants shared rules, pick one of these:

- **A catalog in git.** A maintainer adds templates and tools to the brand pack and commits them. Everyone else can send in work without using git. New tools reach people without a new release of the app ([how](/info/deployment.html#ship-new-tools-without-redeploying)).
- **Lolly Work.** A server you run, with single sign-on, permissions, a shared catalog, projects, approvals and an audit log. Start at [Manage](/info/operators.html).

Then decide:

- **Who reviews catalog changes.** Git has pull requests, and Lolly Work has versions and approvals. A connected DAM stays the source of record for its own files.
- **What is shared.** Personal libraries stay on the device. Team projects and shared assets are on your server and follow its access and retention rules.
- **How much people can change.** A template tool lets people change only the fields it offers. **Lolly Design** also allows colours, fonts and images from outside the design system, and its export panel lists each one before the file goes out.
- **Which features are on.** Whoever runs the deployment sets the feature switches ([what you can govern](/info/configuration.html#curating-what-people-see)).

![Feature switches in Settings](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dfeature-flags&width=1440&height=1800&dpi=192&waitMs=2000&cropSelector=%23feature-flags-section&format=svg&walker=1&dark=1&filename=aud-feature-switches)

People may prefer the way they already make files. Remaking one well-known file gives them something to compare. The [FAQ](/info/faq.html#faq-what-hurdles-could-i-expect-adopting-lolly) has more on this.

<!--i:eti-chat-->
## We need your story

Standalone Lolly sends the project no usage data, and Lolly Work's records stay with the organisation that runs the server. We learn how a pilot went only when someone tells us.

If you are piloting Lolly, [open an issue](https://github.com/lolly-tools/lolly/issues) with a before and after: what you used to do, what you did with Lolly, how long it took and what did not work.

<!--i:eti-clock-->
## What Lolly is not yet

- **Independently audited.** See [Status](#status).
- **Finished.** Expect rough edges and changes between releases.
- **Set up with your templates.** Someone has to set up the design system and make the tools first.
- **Right for every workflow.** Check the features your team needs in the [comparisons](/info/compare.html).
