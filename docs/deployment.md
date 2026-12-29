# Host the Lolly web app

The Lolly web app is a folder of static files, and any web server or CDN can serve them. People's work stays in their browsers.

::: figure deployment-three-ways
Host the web app, hand out the installers or add Lolly Work.
:::

This page covers the web app. To choose between Kubernetes, one server, a cloud account and YunoHost, start at [Deploy](/info/operate.html).

::: steps
- <!--i:eti-hammer--> **[Build the files](#build-the-files)** One command, with the design system you want to ship.
- <!--i:eti-map-pin--> **[Set the routes](#the-routes)** Unknown paths open the app, and missing files return 404.
- <!--i:eti-lock--> **[Send the headers](#the-headers-you-must-serve)** Six headers on every response.
- <!--i:eti-badge-check--> **[Check the site](#check-the-site)** Three requests and one line in the browser console.
:::

People need [a browser with WebGPU](/info/supported-environments.html).

<!--i:eti-hammer-->
## Build the files

[Get the source](/info/contributing-setup.html), then build with the design system you want to ship:

```bash
LOLLY_PROFILE=lolly-demo pnpm run build:web    # output: shells/web/dist/
```

Copy `shells/web/dist/` to your web server. The [Build Guide](/info/build-guide.html#build-the-web-app) lists what the command runs.

On Kubernetes, use the signed image and chart instead. [Lolly web app on Kubernetes](/info/build-kubernetes.html) has the steps.

### Any static host, including air-gapped

Once loaded, the web app works offline. **Settings → Available offline** downloads the app, its tools, the catalog and these docs ahead of a disconnection.

Put the files behind your firewall and the app makes no requests outside your network, except for the optional features a person uses. Keep `dist/precache.json` and `/info/manifest.json` in the copy, because the download manager reads both.

<!--i:eti-map-pin-->
## The routes

Copy the routes from `deploy/docker/public.nginx.conf`. A test keeps that file up to date with the app.

::: figure deployment-route-map
How one origin answers each kind of address.
:::

::: details Routes to handle in your own configuration
- **The app.** A catch-all rewrite sends unknown paths to `index.html`, so links inside the app work.
- **Clean routes.** Point each one at the page the build writes for it, so a shared link shows its own preview card: `/d` to `/view/d.html`, `/t/:id` to `/t/:id.html` and the rest. In nginx, `try_files $uri $uri.html …` covers most of them. Copy the full set from `public.nginx.conf`; `tests/deployment-public-vm.test.ts` fails when that file misses one.
- **Documentation.** Resolve `/info/` before the app fallback: `index.html` for `/info/`, each directory's own index and the real file for articles and Markdown twins. Keep the manifest, search indexes, styles, scripts and fonts together. A missing documentation file must return 404.
- **Discovery.** Keep the `/docs` aliases and the machine-readable routes in `public.nginx.conf`. Map `/robots.txt` to your crawl policy and `/sitemap.xml` to `/info/sitemap.xml`, and serve Markdown and discovery files with their correct content types. The built pages keep their public canonical addresses, and publishing the documentation does not open workspace records, uploads or private APIs.
:::

<!--i:eti-lock-->
## The headers you must serve

Send these six headers on every response. A proxy that ends TLS must keep them.

- `Content-Security-Policy`: the policy string in the `$lolly_csp` map at the top of `deploy/docker/nginx.conf`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: credentialless`
- `Permissions-Policy: camera=(self), microphone=(self), display-capture=(self), geolocation=(self)`

With nginx, use the project's own configuration for the routes and the headers. Before you copy `dist/`, run this to add compressed copies and `.delivery-etags.conf`:

```bash
node scripts/build-delivery.ts --root shells/web/dist
```

Then put each file in its place on the server:

| File | Place |
|---|---|
| `shells/web/dist/` | `/usr/share/nginx/html/` |
| `shells/web/dist/.delivery-etags.conf` | `/etc/nginx/delivery-etags.conf` |
| `delivery-maps.conf`, `delivery-headers.conf` and `security-headers.conf` in `deploy/docker/` | `/etc/nginx/` |
| `deploy/docker/public.nginx.conf` | `/etc/nginx/conf.d/lolly.conf` |

nginx then listens on port 8080. Put TLS in front of that port.

::: warning nginx drops inherited headers
A location with an `add_header` line of its own loses every inherited one. Repeat the `include` in each such location.
:::

::: details What each header does
**Content-Security-Policy.** Tool hooks run through `new Function`, so `script-src` keeps `'unsafe-eval'`. `connect-src` limits where a script can send data to a fixed list of hosts. `tests/security-headers.test.ts` fails the build if the shipped copies differ, and the [threat model](/info/threat-model.html) sets out what the policy contains.

**The two Cross-Origin headers** keep the app cross-origin isolated. Browsers give shared memory (`SharedArrayBuffer`) only to an isolated page, and some on-device models need shared memory to run on several threads. The app still loads without the pair, so check for them yourself.

**Permissions-Policy.** `geolocation=(self)` lets Lolly's own pages ask for a location, and no page framed inside Lolly can. Only Street Map's My location button asks, and the browser still asks the person. With `geolocation=()`, the value before 26 December 2026, Chromium browsers refuse and the app hides the button.
:::

::: details The second policy at /any-site/
`/any-site/` serves the app under the same policy with one change: `frame-src` admits any `https:` page and the loopback. A person who turns on **Allow pages from any site** (Settings, Trusted sites) reloads the app at that path, so Lolly Design can show pages beyond the few video and map players the base policy allows.

The reference nginx configurations express this as a second entry in the `$lolly_csp` map keyed on `$request_uri`. Serve the pair together. To withdraw the option, give `/any-site/` the base policy: the app reads the policy of that path and offers the setting only where `frame-src` admits `https:`.

::: warning Never leave `/any-site/` without a policy
A path with no Content-Security-Policy restricts nothing, and the app treats the option as offered.
:::
:::

To let the app reach your own storage, such as SharePoint or S3, add those origins to the policy with [Configure connector origins](/info/connector-origins.html).

<!--i:eti-badge-check-->
## Check the site

```bash
curl -sI https://lolly.example.com/ | grep -i -E 'content-security|cross-origin|permissions-policy'
curl -s -o /dev/null -w '%{http_code}\n' https://lolly.example.com/info/               # 200
curl -s -o /dev/null -w '%{http_code}\n' https://lolly.example.com/info/no-such-page.html   # 404
```

Then open the app and type `crossOriginIsolated` in the browser console. The answer is `true` when both `Cross-Origin-*` headers arrive.

<!--i:eti-palette-->
## Choose which design system ships

`LOLLY_PROFILE` picks the design system and tools that go into `dist/`. The build writes both as plain files. A smaller instance build can ship its `/info` guides in English only with `LOLLY_INFO_LOCALES=en`; [Delivery deployment](/info/deploy-delivery.html#build-and-retain-actual-files) covers that and the other size options.

The MCP service reads tools when a request arrives, so its image needs the packs and the same `LOLLY_PROFILE` in its runtime environment. [Profiles, brands and tool configuration](/info/configuration.html) covers the resolver, and how to change or remove a design system the deployment supplies (see [Removing a catalogue design system](/info/configuration.html#removing-a-catalogue-design-system)).

<!--i:eti-download-->
## Hand out the app

The desktop and mobile apps use the same engine and web code. Take the published installers from [Lolly on your device](/info/install.html), or build and sign your own for [desktop](/info/build-desktop.html), [Android](/info/build-mobile.html) and [iOS](/info/ios-build.html). Device management such as Intune, Jamf or Munki can deliver them.

<!--i:eti-layers-->
## Add the optional services

Making and downloading a file needs none of these. [Server surface](/info/server-surface.html) lists every service and network pass-through.

| Service | What it powers | How to run it |
|---|---|---|
| **MCP server** (`services/mcp`) | The AI-agent endpoint, which lets a model find and run tools over MCP, plus the public render route and the image pass-through behind **Add from URL** | The published `lolly-mcp` image (or `lolly-mcp-browser` for browser formats), or `services/mcp` as a Node process |
| **CA service** (`services/ca`) | Content Credentials **identity**: short-lived signing certificates for verified C2PA | The published `lolly-ca` image, or `services/ca` as a Node process with `services/ca/.env` |
| **Penpot pass-through** (`services/penpot`) | **Send to Penpot**, which forwards two Penpot API calls the browser cannot make itself | The published `lolly-penpot` image, or `services/penpot` as a Node process |

::: details Route the services
Route the app's `/api/mcp`, `/api/ca` and `/api/penpot` paths to them. MCP also answers the two `/.well-known/oauth-*` discovery paths, `/api/fetch-image` and the public `GET /tool/<id>.<ext>` render route, so route those to the same service. List the app's catch-all last and **exclude the API prefix** from its pattern. `deploy/docker/public.caddy` is a working example.

The CA keeps its limits on the server and never receives a signing key. Each person's device makes and keeps its own key. [Content Credentials identity](/info/content-credentials-identity.html) covers running the CA, and [MCP server](/info/mcp.html) covers the endpoint and its access rules.
:::

<!--i:eti-building-->
## Organisation services with Lolly Work

[Lolly Work](/info/work-overview.html) serves the same web app and adds single sign-on, shared projects, a brand library, approvals and delivery. It has [its own repository](https://github.com/lolly-tools/lolly-work), server and Helm chart, and needs PostgreSQL.

- [Pick how to run Lolly Work](/info/operate.html): Kubernetes, one server, a cloud account or YunoHost.
- [Set up enterprise identity](/info/work-enterprise-identity.html): serve the web app and Lolly Work on one HTTPS origin, with the sign-in routes ahead of the app's catch-all.
- [What Lolly Work does today](/info/work-status.html): current features and what to check on your own systems.

For the people you serve, link to [Use Lolly at your organisation](/info/organisation.html). For the changes in data handling, read [Server surface](/info/server-surface.html#organisation-services-with-lolly-work) and [Privacy](/info/privacy.html#organisation-services-with-lolly-work).

<!--lb:yunohost-->

## YunoHost

On YunoHost, install [Lolly Work](/info/work-install.html#7-yunohost). Its package, `lolly-work_ynh`, includes this web app.

::: warning Do not upgrade the static package in place
The static `lolly_ynh` package gets no further releases, and Lolly Work is a different app. Install Lolly Work on its own domain. Work saved in a browser stays with the old address, so [move saved work](/info/data-transfer.html) before you remove the old app.
:::

<!--i:eti-sparkles-->
## Ship new tools without redeploying

A tool is a directory with a manifest, a template and optional hooks. To ship one, merge the directory into the packs your instance reads, rebuild the catalog with the `:all` commands in [Publish and localize a tool](/info/tool-publishing.html), and clients load the tool on their next sync.

Most people share their work as a session, a link or a collab and never need this step. [Configuration](/info/configuration.html) covers which tools an instance shows, and [Adoption and governance](/info/adoption-governance.html#governance-when-a-team-wants-a-process) covers who decides.
