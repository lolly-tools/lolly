# Questions & answers

Frequently asked questions, rendered as the accordion on `/info/start/faq.html`.

**How to maintain:** each `##` heading below is a question. Everything beneath the heading,
up to the next `##`, is the answer. Answers use the site's lightweight markdown:
separate paragraphs with a blank line. Add, remove or reorder questions here and
re-run `pnpm run build:info` (or `pnpm run dev:web`).
The build ignores everything above the first `##` (this title and these notes).

The order is a first-timer's order: the catch first, then your files, then getting
and running Lolly, then organisations, then how it was made. Each question's anchor
is built from the English question at the same position, so a translation keeps the
English order.

## Why is it free? What's the catch?

**We built Lolly for ourselves.** SUSE needed thousands of on-brand files, made without handing anything to outside services. So we built a tool that does all of it on the device, and released it as open source, like everything else we make. We keep maintaining it because we use it every day. **There is no obligation:** everything here works with or without us.

Every released version keeps its open-source licence, so no one can take back a copy you already use.

## How much is SUSE keeping private? (aka when is the rug-pull)

The engine, the apps, the schemas and the general tools are open source. SUSE keeps its trademarks, its branded tools and the work that connects Lolly to SUSE's own IT systems private.

When another company closed its enterprise Linux sources in 2023, SUSE co-founded [OpenELA](https://openela.org) to keep that code open.

## Why the name "Lolly Tools"?

In Australia, New Zealand and Britain, a lolly is a sweet. A tool waits until you pick it up, and Lolly does not run or watch you between uses.

## Why is everything green?

lolly.tools opens in [Lolly Demo](/info/lolly-demo.html), a sample design system whose lead colour is green. Pick another [colourway](/info/colourways.html), or switch to your own design system in [Settings → Design systems](/#/settings?focus=design-systems-section).

## Can I use my own brand?

Yes. **Lolly Design System Setup** (`#/start`) builds a design system from one colour, a design tokens file or a finished design. Every tool then uses that design system. [Put your brand in](/info/quickstart.html#put-your-brand-in) shows the steps.

A design system from your organisation has a lock and is read-only. Make an editable copy to change one.

## Where is the thing I made yesterday?

- **You pressed Save or Save as:** open **Projects** on the home screen, in the same browser or app.
- **You only pressed Download:** look in your downloads folder, then in **Assets**.

[Find and recover your work](/info/find-your-work.html) covers every case.

## I closed the tab. Is my work gone?

Saved work is in **Projects**. Some tools [save as you work](/info/find-your-work.html#which-tools-save-as-you-work), and their unsaved work is in **Projects** too. In the other tools, unsaved work is lost when you close the tab, so press **Save as** first.

## How do I change the language?

Open the menu in the top corner of the home screen and choose **Language**. Lolly has 27. These guides have their own language button beside the search box.

## How do I remove a photo's background?

Add the photo to **Assets**, open the photo and choose **Remove background…**. Lolly saves a cut-out copy, and the photo stays on your device. For a plain backdrop, choose **Colour key**. That method needs no download.

## Can I share my work as a file instead of a link?

Yes. Choose a **.lolly** file in the Share dialog when the piece has your own photos or a lot of text. One file has the design, its images and, if you choose, the tool.

Your name goes in only if your profile allows that. Licensed art is left out unless you include the art yourself. [Sharing your work](/info/using.html#sharing-your-work) explains each choice.

## What do my profile details do?

They fill in tools that ask for them, such as the name on a badge. They stay on your device and are left out of your files unless you turn on that option. [Privacy](/info/privacy.html) lists what Sync and Lolly Work send.

## How do I get the mobile or desktop apps?

[Lolly on your device](/info/install.html) has a guide and a download for each phone, tablet and computer.

Your organisation can also build its own copy of the app: see the [Build Guide](/info/build-guide.html).

## Lolly says it requires WebGPU. What can I do?

Lolly draws with WebGPU, a graphics feature of current browsers. Try these in order:

1. Update your browser.
2. Turn on graphics or hardware acceleration in the browser's settings, then restart the browser.
3. Use a [tested browser](/info/supported-environments.html).
4. On a Mac, iPhone or iPad, [install the app](/info/install.html).

## Can Lolly edit and render my Figma, Penpot, Illustrator or InDesign files?

Yes. In **Lolly Design**, choose **Import a design** and pick the file: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** or **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, an Affinity document or **any SVG**. You need no account, plugin or design app licence.

Text stays editable and images join your library. [Import a design](/info/design-import.html) lists what comes in from each app.

## Can two people work on the same design without the internet?

Yes, on the same network, including a phone hotspot. One person shares an invite as a link, a QR code or a short code, and the other accepts. For people on different networks, use Lolly Work. See [Working together](/info/collaborate.html).

## How do I turn a feature on or off?

Open [Settings → Additional options](/#/settings?focus=feature-flags-section) and use the switches. Your organisation can set some of them for you, and those are labelled.

## What makes utilities different from tools?

A tool makes something new. A utility does one job on a file you already have, such as compressing a PDF, converting a photo or removing hidden data. Your file stays on your device, so a contract or a family photo does not go to a website you do not know. [See the utilities](/info/utilities.html).

![The Utilities tab, with cards for Lolly Compare, Lolly Convert, Prepare for sharing and Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Can our organisation use SSO, shared projects and approvals?

Yes, with **Lolly Work**, an open-source server your organisation runs. It adds single sign-on, shared projects and assets, approvals and audit records.

If your organisation already has Lolly Work, read [Use Lolly at your organisation](/info/organisation.html). To set up a server, start with [Deploy Lolly Work](/info/work-deployment.html).

## What hurdles could I expect adopting Lolly?

Changing how a team works takes longer than the installation. Someone needs to set up the design system and the first templates. Start with one piece your team makes often, and compare the old version with the new one.

[Adoption and governance](/info/adoption-governance.html) covers roles, pilots and what to measure.

## Was Lolly "vibe coded"?

People and AI models built Lolly together. A person created the architecture, reviewed the code and directed the art. Several models from different companies helped with code, research and, in many places, the content.

A high or critical advisory in Lolly's dependencies blocks a release. An exception needs approval and a written reason. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) lists the current ones and explains how to report a vulnerability.

The build also rejects wording that reads as machine-made in the code comments, the app and these docs, to keep the text plain. A side effect is that a detector may find it harder to tell which text a model wrote. We did not set out to cause that.

**Generative AI disclosure:**

- **LLM-written code:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (this list may expand)
- **LLM discovery:** Gemini 3.1, Fable, Codex Astra
- **Documentation:** Sonnet 5
- **Open source libraries:** Their respective authors, expressed in the SBOM, comments and file headers

This list does not include models vendored into Lolly.

**Human claims:**
- **Ideation, review and feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, the Penpot Community, Tim Hildred (list not exhaustive)
- **Architecture, art direction & slop janitor:** [Andy Fitzsimon](https://andyfitzsimon.com/)

## Where did the SUSE-branded tools go?

They are in a private repository, because they contain SUSE's trademarks. A public copy of Lolly has the general tools and a blank design system for you to fill in.

## What flavour is that Lolly logo?

Lime, mint or apple, depending on who you ask.

[The Lolly mark](/info/lolly-demo.html#the-mark) · Hand crafted by [Andy Fitzsimon](https://andyfitzsimon.com/), permutations built with AI.

## What does Lolly mean by content sovereignty?

You control how your content is made, stored and moved, and which systems it goes through. [Content sovereignty](/info/content-sovereignty.html) explains each control and its limits.

## Can we keep our existing DAM?

Yes. A supported DAM can remain the source of record while Lolly Work connects selected assets to Lolly tools. Source access, permitted edits, use rights and approval of the finished output are separate decisions. [Use Lolly with your existing DAM](/info/use-with-dam.html) explains the arrangement, and [SUSE's Brandfolder experience](/info/suse-brandfolder.html) records successful use during adoption.
