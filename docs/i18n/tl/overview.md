# Arkitektura ng Lolly

![Lolly Icon - Malaking berde at puting lollipop na kendi](/info/icon.svg)

May isang engine, ilang shell at mga pack ng tool ang Lolly. Iginuguhit ng engine ang bawat file, pinapatakbo ng shell ang engine sa isang platform, at ang tool ay folder ng data na kayang i-load ng kahit anong shell. Para malaman kung ano ang ginagawa ng Lolly at kung sino ang gumagamit nito, basahin muna ang [Paano gumagana ang Lolly](/info/how-lolly-works.html).

Inilalarawan ng [`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) ang bawat module ng engine at binubuo ito mula sa code. Inilalarawan ng [Threat model at mga hangganan ng tiwala](/info/threat-model.html) ang parehong architecture bilang mga hangganan ng tiwala at inililista kung ano ang hindi pinagkakatiwalaan ng engine.

<!--i:eti-layers-->
## Ang kabuuang larawan

Data ang mga tool sa itaas. Hindi nakadepende sa anumang platform ang engine sa gitna. Iisang kontrata ang sinusunod ng mga shell sa ibaba, at galing sa mga catalog ang content.

![Nagbibigay ang mga tool ng manifest, template at mga hook sa pinagsasaluhang engine. Ipinapatupad ng mga web, Tauri at terminal shell ang HostV1 capability bridge at binabasa ang mga tool at asset mula sa mga catalog.](/info/diagrams/concepts/platform-layers.svg)

Para sa **engine** ang anumang mailalarawan mo sa purong data at Handlebars. Para sa **host**, ang panig ng shell sa bridge, ang anumang gumagamit ng DOM, filesystem, network o anumang API ng browser o operating system. Open source ang engine. Walang anumang para sa iisang brand ang inilalagay sa engine.

<!--i:eti-folder-shared-->
## Ayos ng repository

Iisang repository ang Lolly. Karaniwang directory ang bawat directory sa ibaba, maliban sa `brands/suse`: isang **pribadong** git submodule na may SUSE tool pack at catalog, na hindi kinukuha ng pampublikong clone. Itinatakda ng content profile (`profiles.json`) kung aling mga pack ang binabasa ng build. Tinutukoy ng bawat proseso ang sarili nitong profile, at walang pangkalahatang switch. Nasa [Gabay sa Build](/info/build-guide.html) ang clone command at kung paano mag-commit ng pagbabago sa loob ng pribadong pack.

| Directory | Laman |
|---|---|
| `engine/` | Ang core na hindi nakadepende sa platform: loader, runtime, mga input, template, URL mode, yunit at format module |
| `shells/` | Ang web app, mga Tauri desktop at mobile app, CLI, TUI at browser extension |
| `packages/` | Ang SDK para sa mga gumagawa ng tool (`@lolly-tools/core`), mga shared na bahagi ng Node shell at ang docs renderer, bukod sa iba pa |
| `community/` | Ang mga tool na hindi para sa iisang brand, kasama ang mga shared na emoji pack |
| `brands/` | Mga brand pack: `lolly-demo` (Lolly Demo, ang design system na gamit ng lolly.tools), `lolly-start` (ang blangkong panimula) at ang pribadong `suse` |
| `services/` | Ang mga opsyonal na serbisyo para sa MCP, certificate at Penpot, at ang server code na pinagsasaluhan ng mga ito |
| `schemas/` | JSON Schema para sa mga manifest ng tool, asset entry at asset reference |
| `scripts/`, `tests/`, `docs/`, `api/` | Mga build at catalog script, test suite ng engine, ang docs na ito at ang mga binuong serverless bundle |

::: details Mga file ng engine at shell na una mong makikita
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note Walang `tools/` o `catalog/` na directory sa root ng repository
Ginagamit ng `packages/node-shell/src/content-roots.ts` ang `profiles.json` para hanapin ang bawat tool at ang catalog. Sa build output lang isinusulat ang totoong pares ng `tools/` at `catalog/`, tulad ng `dist/`, RPM payload o container image, dahil kinukuha ng browser ang dalawang path na iyon sa HTTP.
:::

<!--i:eti-monitor-->
## Saan tumatakbo ang Lolly

Pareho ang engine at mga file ng tool na ginagamit ng bawat app.

- **Ang web app.** Isang progressive web app. Gumagana ito offline kapag na-cache na ng service worker nito ang mga tool at asset. Hindi nito kailangan ng account, at nasa IndexedDB ng bawat device ang state. Iisang responsive na layout ang para sa desktop at phone. Sa phone, nagiging sheet ang mga control at bumubukas ang mga control sa export mula sa nakalutang na pill.
- **Ang mga desktop at mobile app.** Mga Tauri package ng parehong web app, na may mga native na file dialog, state sa filesystem at buong gamit offline.
- **Ang CLI.** Nilo-load ng `lolly <tool-id> --input=value --output=file.png` ang parehong engine sa headless DOM at isinusulat ang file. URL mode ito sa ibang paraan ng paghahatid. Tingnan ang [CLI](/info/cli.html).
- **Ang TUI.** Isang full-screen na terminal app na inuuna ang keyboard. Ginagamit nito ang bridge ng CLI at nasa disk ang mga na-save na session: sa folder ng desktop app kapag naka-install iyon, o sa `~/.lolly` kung hindi. Nagsisimula lang ito ng limitadong headless browser kapag kailangan ng format. Tingnan ang [TUI](/info/tui.html).

![Ang split view sa desktop: mga kontrol na binuo mula sa manifest sa kaliwa, ang live na canvas sa kanan](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Sa lapad ng phone, nasa itaas ang sheet ng mga kontrol at pinupuno ng preview ang screen.

![Isang audiogram sa screen na 430px ang lapad: ang sheet ng mga kontrol sa itaas, ang tapos na parisukat na artwork sa ibaba at ang lumulutang na export pill](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Kasama rin sa web app ang **Batch** (`#/batch`, `shells/web/src/pro/`), isang parang spreadsheet na grid na sabay-sabay na nagre-render ng maraming row sa isa o maraming tool. Tingnan ang [Batch at Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). Inililista ng **Mga Setting → Mga kakayahan** ang lahat ng kayang gawin ng Lolly.

![Ang Batch grid na may apat na karatula ng silid, isa sa bawat row](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Mga prinsipyong sinusunod ng arkitektura

Napagpasyahan na ang mga ito. Nakadepende sa mga ito ang bawat ibang desisyon sa codebase, kaya malaking gawain ang baguhin ang isa.

### 1. Mga declarative na tool, na may opsyon para sa imperative na code

Ang tool ay isang manifest (`tool.json`), isang template (`template.html`) at opsyonal na `hooks.js`. **Ang manifest ang nagdedeklara ng mga input**. Hindi kailanman hinuhulaan ang mga input mula sa mga Handlebars token ng template. Manifest at template lang ang karamihan ng tool, kaya puwedeng gumawa ng mga ito kahit hindi developer.

![Ang sidebar ng Street Map: nakabukas ang seksyong Place sa field ng lungsod at na-save na view nito, na may lima pang seksyong nakatupi sa ibaba, lahat iginuhit mula sa manifest](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Nagdaragdag ng mga hook ang mga tool na nagkukuwenta ng value, tulad ng QR encoding o paghubog ng chart: mga pinangalanang lifecycle function na tinatawag ng runtime at binibigyan ng capability bridge. Kontrata para sa portability ang mga hook, hindi security sandbox. May takdang oras ang takbo ng mga ito. Itinatakda ng mga tool na napatunayang walang page global ang mga hook ang `isolate: true` at tumatakbo ang mga ito sa Worker. Nasa [Mga tool hook](/info/tool-hooks.html) ang lifecycle at mga takdang oras. Ipinapaliwanag ng [Threat model](/info/threat-model.html) kung ano ang napipigilan at hindi napipigilan ng executor sa loob ng pahina.

### 2. Data ang mga tool at asset, hindi naka-bundle na code

Kinukuha ng mga web at Tauri app ang mga catalog ng tool at asset sa pagsisimula, kina-cache ang mga ito at ginagamit ang naka-cache. Hindi kailangan ng app release para sa bagong tool o asset. Sinusuri gamit ang SHA-256 checksum ang mga byte ng asset. Ang `id` at `version` ng asset ang batayan ng pag-invalidate ng cache.

### 3. Ang capability bridge lang ang API na nakikita ng mga tool

Hindi kailanman ginagamit ng mga tool ang DOM sa labas ng template nila, direktang tumatawag ng `fetch` o nagbabasa ng filesystem. Tumatawag sila ng mga may-bersyong `host.*` method. Nakadefine ang kontrata sa `packages/core/src/host-v1.ts`, sa SDK ng may-akda ng tool na `@lolly-tools/core`. Puwedeng bumuo ang third party gamit ang SDK nang hindi nakadepende sa engine. Muling ine-export ng `engine/src/bridge/host-v1.ts` ang mga type nito.

| Kinakailangang API | Ginagawa nito |
|---|---|
| `host.profile` | Ang mga detalye ng user; paunang pinupunan ang mga input gamit ang `bindToProfile` |
| `host.assets` | Mga catalog query, pagtukoy ng asset at picker ng host |
| `host.state` | Mag-save at mag-load ng mga input slot: IndexedDB sa web, filesystem sa Tauri, memory sa CLI |
| `host.clipboard` | Magsulat ng text o larawan sa clipboard, na may mga fallback para sa platform |
| `host.export` | I-rasterise o i-serialise ang render target, at ang path para sa pagbabago ng file sa device |
| `host.log` | Pag-log sa host ayon sa antas |

Opsyonal at dagdag ang lahat ng iba pang API: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` at marami pa. Inililista ng `requires` ng manifest ang mga opsyonal na API na tinatawag ng mga hook nito nang hindi muna nagche-check. Hindi mina-mount ng host na kulang ng isa ang tool. Tsine-check muna ng mga hook kung mayroon ang iba. Ang ilan, tulad ng `recorder`, ay nangangailangan din ng kakayahan ng device na idinedeklara ng tool. Nakalista ang lahat sa `packages/core/src/host-v1/apis.ts` at inilalarawan ng [Host API](/info/host-api.html) ang bawat isa. Minor version ang pagdaragdag ng method. Major version ang pag-alis o pagbago nito, at patuloy na gumagana ang v1 kapag lumabas ang v2.

### 4. Permanente ang mga asset id

Kontrata ang `lolly/logo/primary`. Kapag nailathala na, hindi kailanman nagbabago o muling ginagamit ang id. Pinapataas ng pagbabago sa byte ang `version` sa asset entry. Itinatakda ng pagpapalit ang `deprecated: true` at, kung gusto, ang `replacedBy`. Laging natutukoy ang mga umiiral na reference, kaya patuloy na gumagana nang maraming taon ang mga naka-save na session at ibinahaging link.

### 5. Ganap na sinusuportahan ang URL mode

Maipapahayag bilang URL parameter ang bawat input, kaya ang link ay isang tapos na file:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Quote card na may malalaking letra: Anim na boses, isang silid, walang amplifier, may credit sa Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Baguhin ang parameter at makakakuha ka ng ibang file. Ang palette na ito ay isang seed colour, isang harmony at bilang ng hakbang:

![Siyam na hakbang sa apat na hue, lahat ay gawa mula sa iisang seed colour](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

Binubuo ng CLI ang parehong URL state mula sa mga argument nito at pinapatakbo ang parehong pipeline, kaya hindi naiiba ang CLI sa app. Ang `engine/src/url-mode.ts` ang nagpa-parse at nagse-serialise ng URL state. Hindi kailanman ipinapasa sa tool ang mga nakareserbang pangalan (`format`, `width`, `dpi`, `c2pa`, `z` at iba pa). Nakalista ang lahat sa [Mga nakareserbang URL parameter](/info/url-parameters.html). Ipinapasa ang mga asset input ayon sa `id` at kinukuha gamit ang `host.assets.get()` bago mapunan ang template.

### 6. Dumadaan sa bridge ang storage

IndexedDB ang gamit ng web app, filesystem ang sa Tauri at memory ang sa CLI. Ang nakikita lang ng mga tool ay ang `host.state.save(slot, data)` at `host.state.load(slot)`, hindi kailanman ang `localStorage`. Puwedeng magtabi ang mga tao ng ilang pinangalanang session bawat tool nang walang account. Dahil dumadaan sa bridge ang lahat ng storage, naililipat din ang state na iyon. Ine-export ng `shells/web/src/data-transfer.ts` ang state bilang isang `lolly-backup` file na puwedeng i-import sa ibang install ([Paglilipat ng data](/info/data-transfer.html)). Ipinapadala ng [Sync](/info/sync.html) ang parehong bundle sa storage na pinili ng tao.

### 7. Sinasabi ng mga maturity tag kung ano ang tool

Itinatakda ng bawat manifest ang `status: official | community | experimental`. Inaayos ng gallery ang mga tool ayon sa status. Naglalagay ng watermark sa mga export ang mga experimental na tool bilang default: ino-on ito ng runtime maliban kung `watermark: false` ang ipinasa ng tumatawag. Hindi kasama rito ang mga on-device na tool. Nakapatong sa mga tag na ito ang sariling proseso ng catalog ng isang team.

### 8. Itinatakda sa manifest ang type ng mga input

May `type` ang bawat input: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` o `file`. Ang host ang nagre-render ng control para sa bawat type, kaya walang isinusulat na code ng control ang mga tool. Puwedeng magkaroon ng `bindToProfile` ang anumang input. Tatlong type ang pinakamahalaga:

- Ang **`asset`**, na may `filter` at `allowUpload`, ang tulay papunta sa asset system. Nililimitahan ng `allowUpload: false` ang slot sa mga asset ng library. Pareho ang `AssetRef` type na gamit ng mga upload ng user at ng library.
- Ang **`blocks`** ay umuulit na grupo ng mga field na ine-edit sa side panel, at gamit ng Agenda, Wayfinding, Diagrams at iba pa. Kapag nag-click ka ng na-render na block, napupunta ka sa row nito.
- Pinapanatili ng **`file`** sa memory ang sariling file ng user para sa mga on-device na utility tulad ng Lolly Clean at Lolly Pages, at pinagsasama ng **`vector`** ang takdang bilang ng mga numero sa isang control.

### 9. Walang logic ang mga template

Handlebars ang mga template, kaya kayang isulat ng mga hindi developer. Nag-e-escape ang `{{x}}`, at kailangan mong sadyang piliin ang `{{{x}}}`. Nasa `hooks.js` ang logic, kung saan puwede itong i-review. Maraming template ang gumagamit ng `{{{` para sa markup na kinuwenta ng hook, kaya dapat i-escape ng bawat hook ang ipinapasa nito. Ang mga helper ay `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` at `media`, kasama ang `icsStamp`, `rfcText`, `csvCell` at `arrow` para sa mga katabing template na `.ics`, `.vcf` at `.csv`. Tinatalakay ang mga ito ng [Mga template at pag-render](/info/tool-rendering.html).

### 10. Pinagsasama ng mga tool ang ibang tool

Puwedeng mag-embed ang tool ng render ng ibang tool nang walang mga import sa pagitan ng mga tool. Ang engine ang nag-aayos ng komposisyon. Puwedeng magdeklara ang manifest ng `composes: [{ id, tool, inputs }]` at ilagay ang child gamit ang `{{asset <id>}}`. Lokal na nire-render ng portable na embed URL (`https://lolly.tools/tool/<id>.svg?…`) ang child; ganito naglalagay ang Lolly Design ng live na QR code o chart. Nananatiling vector ang SVG child sa SVG o PDF parent. Mga intermediate lang ang mga child at hindi kailanman nilalagyan ng watermark o stamp. Iniiwang walang laman ng shell na hindi kayang mag-render ng child ang slot, at nagre-render pa rin ang parent. Nasa [Komposisyon at mga brand overlay](/info/tool-composition.html) ang mga detalye.

<!--i:eti-scissors-->
## Ang mga pinili naming hindi gawin

- **Walang basta-bastang JavaScript sa mga template.** Nasa `hooks.js` ang logic.
- **Walang sapilitang asset server.** Idinaragdag ng mga tao ang sarili nilang mga file sa Mga asset sa app at ipinapasa ang gawa bilang session: share link para sa mga input at setting, `.lolly` file kapag kasama ang mga upload. Puwedeng maging template sa chooser ng tool ang ibinahaging session. Ang organisasyong gusto ng pinamamahalaang catalog ay puwedeng gumamit ng catalog, mga approval at patakaran ng Lolly Work, o pamahalaan ang brand pack sa git at doon i-review ang mga pagbabago.
- **Walang sapilitang kontrol sa access.** Pampubliko ang open app bilang default. Mga maturity tag at watermark ang bahala sa panganib sa brand. Galing sa Lolly Work ang pag-sign in, mga role at patakaran ng organisasyon kapag gusto ng team ang mga ito.
- **Walang sentral na database.** Nananatili sa bawat device ang state ng user, at kinokopya ito ng opsyonal na Sync sa storage na pinili ng tao, hindi kailanman sa database ng Lolly.
- **Walang pinagsasaluhang code path ang mga tool at ang engine.** Open source ang engine at ang mga community tool. Ang brand pack, tulad ng pribadong `brands/suse/`, ay may sariling mga tool at catalog sa sarili nitong mga tuntunin. Walang tool na nag-i-import mula sa `engine/`.

<!--i:eti-refresh-->
## Ang lifecycle ng isang render

May nagbubukas ng `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Pag-boot.** Binubuksan ng web app ang IndexedDB, binubuo ang capability bridge at sini-sync ang mga catalog ng tool at asset, o nilo-load ang mga ito mula sa cache kapag offline.
2. **Pag-route.** Pinipili ng path ang tool view para sa `qr-code`, at ang query ang mga unang value nito.
3. **Pag-load.** Kinukuha ng `loadTool` ang `tool.json`, bina-validate ito laban sa schema at kinukuha ang template, mga style at hook.
4. **Pagbasa ng link.** Ginagawang mga value ng input ng `parseUrlState` ang mga parameter. Nagiging hindi pa nakukuhang `{ id }` ang asset reference tulad ng `?logo=lolly/logo/primary`.
5. **Pagsisimula ng runtime.** Binubuo ng `createRuntime(tool, host, initialValues)` ang input model mula sa data ng profile, mga default at ang link, kinukuha ang mga asset reference, nilo-load ang mga hook at tinatawag ang `onInit`.
6. **Pag-render.** Nagsu-subscribe ang shell sa runtime, iginuguhit ang mga control mula sa model at isinusulat ang napunang template sa `#tool-canvas`.
7. **Paggamit.** Tinatawag ng pag-type ang `runtime.setInput`, na nagpapatupad ng mga constraint, tumatawag sa `onInput`, muling pinupunan ang template at iginuguhit ulit ito.
8. **Pag-export.** Tinatawag ng **I-download** ang `runtime.export(node, format)`, at ang `host.export` ng shell ang gumagawa ng file: raster, vector mula sa DOM walker, PDF, dokumento o isa sa iba pang format sa `schemas/tool.schema.json`. Kino-convert ang mga pisikal na yunit ayon sa format. Naka-embed ang metadata at Content Credentials kung suportado ng format. Galing sa host, hindi sa tool, ang watermark ng mga experimental na tool. Saklaw ng [Mga template at pag-render](/info/tool-rendering.html) at [Mag-export ng file](/info/exporting.html) ang hakbang ng pag-export.

![Ang export panel na binubuksan ng ?options: pangalan at format ng file, laki, at ang mga button na nagsusulat ng file](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Tumatakbo ang parehong lifecycle sa Tauri at sa CLI na may headless DOM, kung saan napupunta ang output sa file o stdout.

<!--i:eti-stamp-->
## Mga lisensya

MPL-2.0 ang code, kasama ang `engine/`, `shells/`, `services/`, `schemas/` at ang documentation generator, sa isang pampublikong repository, ang [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). CC BY-SA 4.0 ang teksto ng dokumentasyon. May sariling mga tuntunin ang bawat brand pack sa `NOTICE.md` nito: MPL-2.0 ang mga community tool, at pag-aari ng SUSE ang pribadong SUSE pack. Nasa [Tungkol sa Lolly](/info/about.html) ang buong tala tungkol sa lisensya.
