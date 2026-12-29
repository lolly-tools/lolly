# Use Lolly at your organisation

Your organisation can run its own Lolly: the same app, with the tools and design systems it chose. Find out how to reach it, sign in and what changes.

For planning the organisation's setup, [Use Lolly with your existing DAM](/info/use-with-dam.html) explains how an approved library can stay in place while people make content in Lolly. [Content sovereignty](/info/content-sovereignty.html) describes the wider control over creation, governance, storage and portability.

::: note What you need from your organisation
The web address of its Lolly, or a `.lolly` setup file your organisation made. lolly.tools on its own does not connect to an organisation.
:::

<!--i:eti-globe-->
## In a browser

Open the address your organisation gave you. If the page asks you to sign in, press **Sign in** and follow the sign-in page it opens. After that, Lolly works as usual, with your organisation's tools and design systems.

You can also start from lolly.tools: open **Settings → Workspace**, enter the address and press **Connect**. The browser goes to your organisation's own address, because a browser cannot load another Lolly's tools from lolly.tools.

![The Workspace tab in Settings, with the field for your organisation's address](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dinstance-section&width=1440&height=1400&dpi=192&waitMs=2000&format=svg&cropSelector=%23instance-section&walker=1&dark=1&filename=org-instance-card)

<!--i:eti-monitor-->
## In the desktop or mobile app

The app starts with its bundled tools. To connect:

1. Open **Settings → Workspace**.
2. Enter your organisation's web address, such as `lolly.example.com`, and press **Connect**. You can leave out `https://`, or paste an invite link.
3. The app shows who runs the address. Press **Continue to sign in**, or **Use this instance** where there is no sign-in.
4. Sign in on the page that opens and approve the code. The app then loads your shared projects, files and design system.

Tools from a connected instance run with the same trust as the app's own, and while you are signed in the instance receives what you save or share there and counts of the tools you use and the files you export. Connect only to one you trust. Your organisation may instead send you a `.lolly` setup file that connects the app for you.

**On iPhone and iPad,** tools always come from the app itself, so connect with the address rather than a setup file. Your organisation decides which tools you see. A tool that only your organisation has is listed on the Workspace tab and opens in a browser.

To switch later, use **Change** on the same tab, or **Leave**.

### Signing in with a code

In the desktop and mobile apps, the sign-in screen also offers a short code when your organisation's Lolly supports code sign-in. Press **Open sign-in in browser**, sign in and approve the code there. Or open the address the screen shows on a phone or computer where you are already signed in, and enter the code. The code lasts about ten minutes.

<!--i:eti-sliders-->
## What is different there

- **Some controls are set for you.** A control your organisation governs shows **Managed by** and the organisation's name, or **Managed by your organisation**. A fixed control cannot be changed, and a menu may offer only some of its choices. Some controls are hidden. Your organisation's console records which rule fixed a control and why. Ask whoever runs your organisation's Lolly.
- **Some design systems are locked.** A design system your organisation supplies shows a lock and stays read-only. To try changes, make an editable copy in **Settings → Preferences → Design systems**.
- **Only its tools are listed.** A tool your organisation does not offer is not shown.
- **Shared projects.** If your organisation shares projects with you, **Projects** shows a **Team projects** tile. These sessions live on the organisation's server. Open one to work on it, or start a [work collab](/info/collaborate.html#collabs-through-lolly-work-optional) from **Share** when available.
- **Some exports may need approval.** Where your organisation asks for approval, **Request approval** takes the place of **Download**, and a tool may offer fewer formats.
- **Your home may open on templates.** If your organisation publishes templates to you, as it might for a partner company, your home opens on them instead of the first-visit greeting. Each template is one card, with **Your copy** to carry on and **New version** when the template changes. See [Partner templates](/info/work-partner-templates.html).

### What stays where

::: cols
## On this device

- Your own saves, unless you turn on [Sync](/info/sync.html)
- Design systems you made yourself
- Anything you make and download

## On your organisation's server

- Your sign-in identity and device information
- Team projects, shared sessions and live edits in a work collab
- Assets you upload to the shared library
- Approval requests and approved deliveries
- A log of your sign-ins and what you do there
:::

With a workspace connected, the privacy line on the app's first screen says the same. Lolly's own apps send the workspace no usage events. [Privacy](/info/privacy.html#organisation-services-with-lolly-work) lists what the server stores and who controls that data.

<!--i:eti-building-->
## What Lolly Work adds

Your organisation's server runs **Lolly Work**, the organisation software of the same open-source project. The app needs neither a work account nor Lolly Work when you use it on your own.

::: details What Lolly Work can add
Your organisation hosts [Lolly Work](https://github.com/lolly-tools/lolly-work) alongside Lolly and chooses which features to turn on:

- **Sign-in and access.** Organisation single sign-on, group-based permissions and managed profile fields. Administrators can provision and deactivate accounts through SCIM.
- **Shared work.** Team projects, shared sessions and [work collabs](/info/collaborate.html#collabs-through-lolly-work-optional), with live editing through the organisation's server.
- **A shared asset library.** Uploaded assets, collections and connected libraries, with access rules, versions and review.
- **Review and delivery.** Approval steps, managed links with expiry or revocation, and delivery to destinations the organisation permits.
- **Administration.** An audit record of governed actions, and usage reporting under the instance's telemetry policy for clients that send usage events. Lolly's own apps send none today.
:::

To set up the service, start with [Deployment](/info/deployment.html#organisation-services-with-lolly-work). The [public demo](/info/start/what-lolly-work-does-today.html#try-the-demo) resets periodically. Use your organisation's own address for work you need to keep.

<!--i:eti-palette-->
## Another organisation's brand

A partner, client or sponsor may send you their brand as a design-system file (`.lolly`) instead of an address. Opening that file connects the app to nothing. The file adds their design system beside your own on this device. A setup file from your own organisation connects the app to the organisation's Lolly. Before anything changes, the preview shows what opening a file will do. [Working with partners](/info/partners.html) covers both sides of working in another organisation's brand.

<!--i:eti-unlink-->
## Leaving

**Leave**, in **Settings → Workspace**, removes your organisation's design system, tools and catalogue. Your own work stays. Anything you made with its tools will not open again until you reconnect. Where your organisation's Lolly offers it, **Sign out everywhere** on the same tab ends your sessions on every device, this one included.

Anything you saved to the organisation stays with the organisation, under its access and retention policies. Leaving or clearing this device does not delete that server copy. In a browser at your organisation's own address there is nothing to leave: open a different address instead.

<!--i:eti-help-->
## Who to ask

What reaches your organisation's server, who can see its shared projects and which settings are fixed are your organisation's decisions. Ask whoever runs your organisation's Lolly. [Privacy](/info/privacy.html) covers what Lolly itself does with your data.
