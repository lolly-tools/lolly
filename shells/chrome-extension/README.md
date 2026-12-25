# Lolly URL Screenshot

This Chrome extension supplies screenshots and website readings to the Lolly web shell. Each request opens an extension approval window showing the requesting site and the target URL. The extension reads the page only after the person clicks **Approve once** and grants access to the target site.

Readings use the browser session, so signed-in pages can contain private information. The result goes back to the requesting Lolly page. Approval applies to one request, even when Chrome already remembers access to that site. Closing the approval window, leaving the requesting Lolly page (loading another page or moving to another site), or moving the target to another origin cancels the request. Lolly updating its own address as it runs stays the same page, so that does not. Approval expires after 30 seconds; a reading is bounded to 55 seconds. Only one request can wait or run at a time.

The production relay accepts the exact `https://lolly.tools` origin, plus workspace origins the person adds on the **Lolly workspaces** page (the toolbar button, or the extension's options). Adding one asks Chrome for that site, then registers the relay there. The worker checks the list on every request, and an added workspace needs **Approve once** for each reading like the built-in origin. The approval page is extension-owned and is never a web-accessible resource.

## Load and package

The source directory is the production extension, less its page walk. Load `shells/chrome-extension` through Chrome's **Load unpacked** option to use it on `https://lolly.tools` for PNG screenshots; for vector SVG screenshots, run `pnpm run pack:chrome-extension` and load `dist/chrome-extension` instead, which carries the built `page-walk.js`.

For local development, run `pnpm run pack:chrome-extension:dev`, then load `dist/chrome-extension-dev`. This package adds the exact `http://localhost:5173` origin and has **Development** in its name.

For a store package, run `pnpm run pack:chrome-extension`. The script verifies the production origin and permission policy before producing `dist/chrome-extension.zip`. Development matches are generated into their own output directory; no manual manifest editing is needed.

## Files

| File | Role |
|---|---|
| `manifest.json` | Chrome MV3 configuration and optional HTTP host access |
| `policy.js` | The built-in requesting origin |
| `workspace-origin.js` | Address rules for a workspace: HTTPS, or HTTP on loopback; one exact origin |
| `workspaces.js` | The approved workspace list, its content script registrations and the check on each request |
| `workspace-relay.js` | Marks the relay as running in an approved workspace |
| `workspaces.html`, `workspaces-page.js`, `workspaces.css` | The page that adds and removes workspaces |
| `background.js` | Bounded screenshot and page-reading operations |
| `consent-flow.js` | Request authentication, approval and cleanup |
| `consent.html`, `consent.js`, `consent.css` | Protected approval window |
| `content.js` | Isolated relay between Lolly and the extension |
| `inpage.js` | Synchronous capability announcement |
| `page-walk.js` | Built into the package by `pack:chrome-extension`, not kept here: the Lolly app's page walk (`shells/web/src/capture/page-walk.ts`), which turns the approved page into SVG geometry for a vector screenshot. A copy loaded unpacked from this folder has none, and its vector requests fall back to the PNG screenshot |

Temporary reading tabs are closed after completion. Their IDs are kept in session storage so the next worker start can close a tab left behind by worker shutdown. No page contents are stored by the extension.
