# Browser extension

A web page cannot read the pixels of another website. In a Chromium-based browser (Chrome, Edge, Brave, Arc or Opera, from Chrome 111), the free **Lolly URL Screenshot** extension lets the Lolly web app screenshot a page with the same capture the desktop app uses. With the extension installed:

- **[Lolly URL Screenshot](/t/url-shot)** saves the page you composed as a file;
- a web address pasted into an image slot can become a screenshot of that page, with **Screenshot this page**;
- the **Website** source in [Lolly Design System Setup](/info/brand-studio.html) can read one page to start a design system.

You approve every request, and the desktop app does the same jobs without the extension.

<!--i:eti-checklist-->
## Before you install

Without the extension, **Lolly URL Screenshot** still opens and you can compose a shot. A note at the top of the tool's controls says what is missing.

![The URL Screenshot tool's note offering the extension, shown when capture to file has no host to run on](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Every control works without the extension: the target URL, the scroll depth, the settle delay, the crop insets and the recolour. Only the capture needs the extension.

![The Lolly URL Screenshot controls with a target URL, scroll depth, settle delay and crop insets, all usable before the extension exists](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Install

**From the Chrome Web Store:** coming soon. Once published, the extension installs in one click.

**Load it yourself (developers).** The extension's source is in the repository at `shells/chrome-extension/`. The packaging step builds the production package from that folder. That package works with Lolly at `https://lolly.tools`, and at any [workspace address you add](#use-the-extension-with-your-own-lolly).

1. Run `pnpm run pack:chrome-extension`. It builds the package into `dist/chrome-extension/`.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `dist/chrome-extension/` folder.
5. Reload the Lolly tab. Lolly detects the extension when the page loads, and the "Get the extension" prompt disappears. **Lolly URL Screenshot** (under Utilities) can then save captures to a file and works in Lolly Batch mode.

::: details For a local development server, or the source folder
For a local development server, run `pnpm run pack:chrome-extension:dev` and load `dist/chrome-extension-dev` instead. That package also accepts `http://localhost:5173` and has **Development** in its name.

Loading the `shells/chrome-extension/` folder itself also works for PNG screenshots. That folder has no page walk, which the packaging step builds in. An SVG from that folder holds a screenshot, not shapes.
:::

<!--i:eti-link-->
## Use the extension with your own Lolly

If your organisation runs its own Lolly, such as `https://brand.example.com`, add that address once. You need version 0.6.0 or later of the extension.

1. Open your organisation's Lolly in a tab.
2. Click the **Lolly URL Screenshot** button in the browser's toolbar. The **Lolly workspaces** page opens with the address filled in.
3. Press **Add workspace**. Chrome asks whether the extension may access that site. Choose **Allow**.
4. Reload the Lolly tab.

An address is exact: `https://brand.example.com` does not cover a subdomain or another port. Use an `https://` address. Plain `http://` works only for a server on your own computer, such as `http://localhost:8787`.

Adding an address lets that site ask. Every request still opens the approval window and still needs its own **Approve once**. Press **Remove** on the same page to stop an address asking. Chrome's access to that site is given back at the same time.

<!--i:eti-user-check-->
## What happens when Lolly asks

![The Lolly tab asks for one page and you press Approve once in the extension's approval window. A background tab opens, reads the page and closes. Then the Lolly tab gets the result.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly asks.** A small script tells Lolly the extension is present, so a capture or a page reading can start with no further setup.
2. **You approve.** The extension opens its own **Approve page request** window. It shows the requesting site, whether it wants a screenshot or the page contents, and the page address. Nothing is read until you press **Approve once**. **Cancel**, or closing the window, ends the request.
3. **Chrome asks once per site.** The first time you approve a request for a site, Chrome also asks whether the extension may access that site. Chrome keeps that access once you allow it, but every later request still needs its own **Approve once**.
4. **The page is read in a background tab.** The extension opens the target page in a background tab, captures it through the DevTools Protocol (the same `Page.captureScreenshot` the desktop app uses), closes the tab and hands the result back to the Lolly tab that asked.

::: details How an SVG capture works
For an **SVG**, the extension walks the page instead of taking a picture of the screen. A script packaged with the extension reads the page's layout in the background tab and turns the page into shapes and outlined text. The file stays sharp at any size and every part stays editable. Pictures on the page stay pictures. Anything the page draws with a canvas, a video or an effect SVG cannot express is copied from a screenshot of the same moment. Lolly checks the result against that screenshot. When the two differ too much, the SVG holds the screenshot instead.

To outline the text in the page's own typeface, the extension hands Lolly the font files the page loaded. Chrome does not keep a font's bytes where an extension can read them, so the extension asks the page for each font again. Your browser usually answers from its cache, and the page's own security policy still applies to that request.
:::

An approval covers one request and expires after 30 seconds. Only one request can wait or run at a time, and an approved request stops after 55 seconds. If the Lolly page closes or changes, or the target page moves to another site, the request is cancelled.

::: warning Captures use your browser session
The page loads with your browser session, so a page you are signed in to can show private information in the result.
:::

The capture runs in your browser on your network, so `localhost` and internal sites work. The capture is not uploaded. The only network traffic is your browser loading the page you asked for and, for an SVG, that page's font files a second time.

While a capture runs you may briefly see a *"…started debugging this browser"* banner on the temporary tab. The banner comes from the DevTools Protocol and clears when the shot is done.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Reading a site for Lolly Design System Setup

The **Website** source in Lolly Design System Setup starts a design system from a site you already have. In a Chromium browser the extension reads the page. In the desktop app, the app fetches the page itself. In a browser with no extension, the Website tile is not offered.

- **One address, one page.** After you approve, the extension opens the page in the same kind of background tab, reads the rendered markup, the stylesheet text and a few icon and logo images, then closes the tab. The extension does not follow links or crawl.
- **Stylesheets hosted elsewhere** (a CDN or a font service) are fetched too, because they have the page's colours and type. Cross-origin requests go without your cookies. Same-origin requests use your cookies, as the page would.
- **Everything is capped**, with a limit on the number of stylesheets and images and on bytes, so a hostile or half-broken page returns partial material rather than hanging.
- **Parsing happens on your device.** The bytes go straight back to the Lolly tab that asked, which turns them into colours, type and logos.

Pasting an address only fills in the field. Nothing is read until you start the reading and press **Approve once**.

<!--i:eti-lock-->
## Permissions

The extension's `manifest.json` declares four permissions, plus site access that it asks for one site at a time. It sets `minimum_chrome_version: 111`, and the current version is 0.6.0.

| Permission | What it is for | When it is granted |
|---|---|---|
| `debugger` | Drives the background tab through the DevTools Protocol, which takes the screenshot and, for an SVG, runs the page walk. | At install |
| `tabs` | Opens the temporary background tab and closes it afterwards, and checks that neither the Lolly page nor the target page has moved since you approved. | At install |
| `scripting` | Runs the one-page reader inside the site you named, for the Website source, and lets the extension answer Lolly at the workspace addresses you add. | At install |
| `storage` | Notes the id of a tab it opened, in session storage only, so the tab still closes if the browser suspends the extension mid-read. Cleared on the next start. It also keeps the workspace addresses you add, on this device only. | At install |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Site access, not granted at install. When you press **Approve once**, the extension asks Chrome for access to the one site in that request. Adding a workspace asks for access to that address. | The first time you approve a request for that site or add that workspace, after Chrome asks you |

The extension reads only the page you approve. It does not read or send your browsing data.

<!--i:eti-help-->
## Troubleshooting

- **Still seeing "Get the extension"?** Reload the Lolly tab.
- **Nothing happens on this site?** The extension works on `https://lolly.tools` and on the workspace addresses you added. For a self-hosted Lolly, [add its address](#use-the-extension-with-your-own-lolly), then reload the tab. The development package also accepts `http://localhost:5173`.
- **A capture fails?** Check that the URL is reachable and starts with `http://` or `https://`. Some pages block automated capture. If you pressed **Cancel**, closed the approval window or waited longer than 30 seconds, start the capture again.
