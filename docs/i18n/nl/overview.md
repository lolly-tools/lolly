# De architectuur van Lolly

![Lolly-pictogram - Grote groene en witte lolly](/info/icon.svg)

Lolly heeft één engine, meerdere shells en pakketten met tools. De engine tekent elk bestand, een shell draait de engine op één platform, en een tool is een map met gegevens die elke shell kan laden. Wil je weten wat Lolly doet en wie het gebruikt, lees dan eerst [Hoe Lolly werkt](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) brengt de engine module voor module in kaart en wordt uit de code gegenereerd. [Dreigingsmodel & vertrouwensgrenzen](/info/threat-model.html) beschrijft dezelfde architectuur aan de hand van vertrouwensgrenzen en noemt wat de engine als onvertrouwd behandelt.

<!--i:eti-layers-->
## Het totaalbeeld

Bovenaan zijn tools gegevens. De engine in het midden hangt van geen enkel platform af. De shells onderaan implementeren één contract, en de catalogi leveren de inhoud.

![Tools leveren een manifest, sjabloon en hooks aan de gedeelde engine. Web-, Tauri- en terminalshells implementeren de HostV1-brug voor functionaliteit en lezen tools en assets uit catalogi.](/info/diagrams/concepts/platform-layers.svg)

Alles wat je in pure gegevens en Handlebars kunt beschrijven, hoort in de **engine**. Alles wat de DOM, het bestandssysteem, het netwerk of een API van de browser of het besturingssysteem aanspreekt, hoort in de **host**, de kant van de shell in de bridge. De engine is open source. Niets wat bij één merk hoort, komt in de engine.

<!--i:eti-folder-shared-->
## Indeling van de repository

Lolly is één repository. Elke map hieronder is een gewone map, behalve `brands/suse`: een **private** git-submodule met het SUSE-toolpakket en de catalogus, die een publieke kloon niet ophaalt. Een inhoudsprofiel (`profiles.json`) bepaalt welke pakketten een build leest. Elk proces bepaalt zijn eigen profiel en er is geen globale schakelaar. De [Buildgids](/info/build-guide.html) bevat het klooncommando en legt uit hoe je een wijziging binnen het private pakket commit.

| Map | Inhoud |
|---|---|
| `engine/` | De platformonafhankelijke kern: loader, runtime, invoer, sjablonen, URL-modus, eenheden en de formaatmodules |
| `shells/` | De webapp, de desktop- en mobiele apps met Tauri, de CLI, de TUI en de browserextensie |
| `packages/` | Onder andere de SDK voor toolmakers (`@lolly-tools/core`), de gedeelde onderdelen van de Node-shells en de renderer voor de documentatie |
| `community/` | De merkonafhankelijke tools en de gedeelde emojipakketten |
| `brands/` | Merkpakketten: `lolly-demo` (Lolly Demo, het design system waarop lolly.tools draait), `lolly-start` (het lege startpunt) en het besloten `suse` |
| `services/` | De optionele MCP-, certificaat- en Penpot-diensten en de servercode die ze delen |
| `schemas/` | JSON Schema voor toolmanifesten, assetvermeldingen en assetverwijzingen |
| `scripts/`, `tests/`, `docs/`, `api/` | Build- en catalogusscripts, de testsuite van de engine, deze documentatie en de gegenereerde serverless bundels |

::: details De engine- en shellbestanden die je als eerste tegenkomt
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

::: note De hoofdmap van de repository heeft geen map `tools/` of `catalog/`
`packages/node-shell/src/content-roots.ts` vindt elke tool en de catalogus via `profiles.json`. Een echt paar `tools/` en `catalog/` komt alleen in build-uitvoer terecht, zoals `dist/`, een RPM-payload of een containerimage, omdat een browser die twee paden via HTTP ophaalt.
:::

<!--i:eti-monitor-->
## Waar Lolly draait

Elke app gebruikt dezelfde engine en dezelfde toolbestanden.

- **De webapp.** Een progressive web app. Hij werkt offline zodra de serviceworker de tools en assets heeft gecachet. Je hebt geen account nodig, en de status staat op elk apparaat in IndexedDB. Eén responsieve lay-out dient voor computer en telefoon. Op een telefoon wordt de bediening een paneel en open je de exportbediening met een zwevende knop.
- **De desktop- en mobiele apps.** Tauri-pakketten van dezelfde webapp, met de bestandsvensters van het systeem, status in het bestandssysteem en volledig offline gebruik.
- **De CLI.** `lolly <tool-id> --input=value --output=file.png` laadt dezelfde engine in een headless DOM en schrijft het bestand. Het is de URL-modus via een ander transport. Zie [CLI](/info/cli.html).
- **De TUI.** Een terminalapp op volledig scherm die je met het toetsenbord bedient. Hij gebruikt de bridge van de CLI en bewaart sessies op schijf: in de map van de desktopapp als die is geïnstalleerd, anders onder `~/.lolly`. Alleen als een formaat dat nodig heeft, start hij een afgebakende headless browser. Zie [TUI](/info/tui.html).

![De gesplitste desktopweergave: links bediening gegenereerd uit het manifest, rechts het live canvas](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Op telefoonbreedte staat het bedieningspaneel bovenaan en vult het voorbeeld het scherm.

![Een audiogram op een scherm van 430px breed: het bedieningspaneel bovenaan, het afgewerkte vierkante ontwerp eronder en de zwevende exportpil](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

De webapp bevat ook **Batch** (`#/batch`, `shells/web/src/pro/`), een raster zoals een spreadsheet dat veel rijen tegelijk rendert met een of meer tools. Zie [Batch en Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). In **Instellingen → Mogelijkheden** staat alles wat Lolly kan.

![Het raster van Batch met vier zaalborden, één per rij](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Architectuurprincipes

Deze beslissingen staan vast. Elke andere beslissing in de codebase hangt ervan af, dus er één wijzigen is een grote onderneming.

### 1. Declaratieve tools, met een imperatieve uitweg

Een tool bestaat uit een manifest (`tool.json`), een sjabloon (`template.html`) en optioneel `hooks.js`. **Het manifest declareert de invoer**. Invoer wordt nooit afgeleid van de Handlebars-tokens van het sjabloon. De meeste tools bestaan alleen uit een manifest en een sjabloon, zodat ook niet-ontwikkelaars ze kunnen maken.

![De zijbalk van Street Map: het onderdeel voor de plaats staat open met het stadsveld en de opgeslagen weergave, met daaronder vijf ingeklapte onderdelen, allemaal getekend vanuit het manifest](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Tools die waarden berekenen, zoals QR-codes of grafieken, voegen hooks toe: functies met een vaste naam die de runtime op vaste momenten aanroept en waaraan hij de capability bridge meegeeft. Hooks zijn een afspraak over overdraagbaarheid, geen beveiligingssandbox. Ze draaien binnen een tijdsbudget. Tools waarvan is aangetoond dat hun hooks geen globale variabelen van de pagina gebruiken, zetten `isolate: true` en draaien in een Worker. [Toolhooks](/info/tool-hooks.html) beschrijft de levenscyclus en de budgetten. Het [Dreigingsmodel](/info/threat-model.html) legt uit wat de executor in de pagina wel en niet afschermt.

### 2. Tools en assets zijn gegevens, geen gebundelde code

De web- en Tauri-apps halen bij het opstarten de tool- en assetcatalogi op, cachen ze en werken met wat gecachet is. Een nieuwe tool of asset vereist geen apprelease. Assetbytes worden gecontroleerd met SHA-256-checksums. De `id` en `version` van een asset bepalen wanneer de cache ongeldig wordt.

### 3. De brug voor functionaliteit is de enige API die tools zien

Tools raken de DOM buiten hun sjabloon nooit aan, roepen `fetch` nooit direct aan en lezen het bestandssysteem nooit. Ze roepen `host.*`-methoden met versienummers aan. Het contract is gedefinieerd in `packages/core/src/host-v1.ts`, in de SDK voor toolmakers `@lolly-tools/core`. Een derde partij kan op de SDK bouwen zonder afhankelijk te zijn van de engine. `engine/src/bridge/host-v1.ts` exporteert de typen ervan opnieuw.

| Vereiste API | Wat die doet |
|---|---|
| `host.profile` | De gegevens van de gebruiker; vult invoer vooraf in via `bindToProfile` |
| `host.assets` | Catalogusquery's, het opzoeken van assets en de kiezer van de host |
| `host.state` | Invoerslots opslaan en laden: IndexedDB op het web, het bestandssysteem in Tauri, geheugen in de CLI |
| `host.clipboard` | Tekst of een afbeelding naar het klembord schrijven, met terugvalopties per platform |
| `host.export` | Het renderdoel rasteren of serialiseren en het pad voor bestandstransformatie op het apparaat |
| `host.log` | Logregistratie met niveaus naar de host |

Elke andere API is optioneel en komt er alleen bij: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` en nog veel meer. In `requires` van een manifest staan de optionele API's die de hooks aanroepen zonder eerst te controleren of ze er zijn. Mist een host er een, dan laadt hij de tool niet. Voor de rest controleren hooks dat zelf. Een paar, zoals `recorder`, hebben ook een apparaatfunctie nodig die de tool declareert. `packages/core/src/host-v1/apis.ts` noemt ze allemaal en [Host-API](/info/host-api.html) beschrijft ze stuk voor stuk. Een methode toevoegen is een minor-versie. Een methode verwijderen of wijzigen is een major-versie, en v1 blijft werken als v2 verschijnt.

### 4. Asset-id's blijven voor altijd

`lolly/logo/primary` is een contract. Eenmaal gepubliceerd verandert een id nooit en wordt het nooit hergebruikt. Een wijziging van de bytes verhoogt `version` in de assetvermelding. Bij vervanging worden `deprecated: true` en optioneel `replacedBy` ingesteld. Bestaande verwijzingen blijven altijd werken, zodat opgeslagen sessies en gedeelde links jarenlang blijven werken.

### 5. URL-modus is volwaardig

Elke invoer kan als URL-parameter worden uitgedrukt, dus een link is een afgerond bestand:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Een citaatkaart in grote letters: Zes stemmen, één zaal, geen versterking, van Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Wijzig een parameter en je krijgt een ander bestand. Dit palet bestaat uit één basiskleur, een harmonie en een aantal stappen:

![Negen stappen in vier tinten, allemaal gemaakt van één basiskleur](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

De CLI bouwt uit zijn argumenten dezelfde URL-status op en doorloopt dezelfde pijplijn, dus de CLI kan niet van de app gaan afwijken. `engine/src/url-mode.ts` leest en schrijft de URL-status. Gereserveerde namen (`format`, `width`, `dpi`, `c2pa`, `z` en andere) worden nooit aan een tool doorgegeven. In [Gereserveerde URL-parameters](/info/url-parameters.html) staan ze allemaal. Assets worden doorgegeven met hun `id` en via `host.assets.get()` opgezocht voordat het sjabloon wordt ingevuld.

### 6. Opslag verloopt via de brug

De webapp gebruikt IndexedDB, Tauri het bestandssysteem en de CLI het geheugen. Tools zien alleen `host.state.save(slot, data)` en `host.state.load(slot)`, nooit `localStorage`. Je kunt zonder account per tool meerdere sessies met een naam bewaren. Omdat alle opslag via de bridge loopt, is die status ook over te zetten. `shells/web/src/data-transfer.ts` exporteert de status als één `lolly-backup`-bestand dat je in elke andere installatie kunt importeren ([Gegevensoverdracht](/info/data-transfer.html)). [Sync](/info/sync.html) stuurt dezelfde bundel naar opslag die je zelf kiest.

### 7. Volwassenheidslabels geven aan wat een tool is

Elk manifest bevat `status: official | community | experimental`. De galerij sorteert op status. Experimentele tools zetten standaard een watermerk op hun exports: de runtime doet dat, tenzij de aanroeper `watermark: false` meegeeft. Tools die op het apparaat werken, zijn uitgezonderd. Het catalogusproces van een team zelf komt boven op deze labels.

### 8. Invoer krijgt een type in het manifest

Invoer heeft een `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` of `file`. De host rendert voor elk type de bediening, dus tools schrijven daar geen code voor. Elke invoer kan `bindToProfile` hebben. Drie types zijn het belangrijkst:

- **`asset`**, met `filter` en `allowUpload`, is de verbinding met het assetsysteem. `allowUpload: false` beperkt een veld tot assets uit de bibliotheek. Uploads van gebruikers hebben hetzelfde type `AssetRef` als de bibliotheek.
- **`blocks`** is een herhaalbare groep velden die je in een zijpaneel bewerkt, onder andere in Agenda, Wayfinding en Diagrams. Klik op een gerenderd blok om naar de rij ervan te gaan.
- **`file`** houdt het eigen bestand van de gebruiker in het geheugen voor hulpprogramma's op het apparaat, zoals Lolly Clean en Lolly Pages, en **`vector`** bundelt een vast aantal getallen in één bedieningselement.

### 9. Sjablonen bevatten geen logica

Sjablonen gebruiken Handlebars, zodat ook niet-ontwikkelaars ze kunnen schrijven. `{{x}}` escapet, en `{{{x}}}` is een bewuste keuze. Logica hoort in `hooks.js`, waar iemand die kan beoordelen. Veel sjablonen gebruiken `{{{` voor markup die een hook heeft berekend, dus elke hook moet escapen wat hij doorgeeft. De helpers zijn `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` en `media`, plus `icsStamp`, `rfcText`, `csvCell` en `arrow` voor bijbehorende `.ics`-, `.vcf`- en `.csv`-sjablonen. [Sjablonen en renderen](/info/tool-rendering.html) beschrijft ze.

### 10. Tools combineren tools

Een tool kan de render van een andere tool insluiten zonder imports tussen tools. De engine handelt de compositie af. Een manifest kan `composes: [{ id, tool, inputs }]` declareren en het onderliggende onderdeel plaatsen met `{{asset <id>}}`. Een overdraagbare insluit-URL (`https://lolly.tools/tool/<id>.svg?…`) rendert het onderdeel lokaal; Lolly Design plaatst zo een live QR-code of diagram. Een ingesloten SVG blijft vector in een bovenliggende SVG of PDF. Ingesloten onderdelen zijn tussenresultaten en krijgen nooit een watermerk of stempel. Een shell die een onderdeel niet kan renderen, laat het slot leeg en de bovenliggende tool rendert nog steeds. [Compositie en merkoverlays](/info/tool-composition.html) geeft de details.

<!--i:eti-scissors-->
## Wat we bewust niet doen

- **Geen willekeurige JavaScript in sjablonen.** Logica hoort in `hooks.js`.
- **Geen verplichte assetserver.** Mensen voegen in de app hun eigen bestanden toe aan Assets en geven werk door als sessie: een deellink voor invoer en instellingen, een `.lolly`-bestand als er uploads bij horen. Een gedeelde sessie kan een sjabloon worden in de kiezer van een tool. Wil een organisatie een beheerde catalogus, dan gebruikt ze de catalogus, goedkeuringen en het beleid van Lolly Work, of beheert ze het merkpakket in git en beoordeelt ze wijzigingen daar.
- **Geen verplicht toegangsbeheer.** De open app is standaard openbaar. Labels voor volwassenheid en watermerken vangen het risico voor het merk op. Aanmelden bij de organisatie, rollen en beleid komen van Lolly Work als een team dat wil.
- **Geen centrale database.** De status van gebruikers blijft op elk apparaat. Met Sync, dat optioneel is, gaat er een kopie naar opslag die de persoon kiest, nooit naar een database van Lolly.
- **Geen gedeelde code tussen tools en de engine.** De engine en de communitytools zijn open source. Een merkpakket zoals het besloten `brands/suse/` heeft eigen tools en een eigen catalogus onder eigen voorwaarden. Geen enkele tool importeert uit `engine/`.

<!--i:eti-refresh-->
## De levenscyclus van één render

Iemand opent `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Opstarten.** De webapp opent IndexedDB, bouwt de capability bridge op en synchroniseert de catalogi met tools en assets, of laadt ze offline uit de cache.
2. **Route.** Het pad kiest de toolweergave voor `qr-code`, met de query als beginwaarden.
3. **Laden.** `loadTool` haalt `tool.json` op, valideert het tegen het schema en haalt het sjabloon, de stijlen en de hooks op.
4. **De link lezen.** `parseUrlState` maakt van de parameters invoerwaarden. Een assetverwijzing zoals `?logo=lolly/logo/primary` wordt een `{ id }` die nog moet worden opgezocht.
5. **De runtime starten.** `createRuntime(tool, host, initialValues)` bouwt het invoermodel op uit profielgegevens, standaardwaarden en de link, zoekt assetverwijzingen op, laadt de hooks en roept `onInit` aan.
6. **Renderen.** De shell abonneert zich op de runtime, tekent de bediening vanuit het model en schrijft het ingevulde sjabloon in `#tool-canvas`.
7. **Bedienen.** Typen roept `runtime.setInput` aan. Die past beperkingen toe, roept `onInput` aan, vult het sjabloon opnieuw in en tekent opnieuw.
8. **Exporteren.** **Downloaden** roept `runtime.export(node, format)` aan, en `host.export` van de shell maakt het bestand: een rasterafbeelding, een vector uit de DOM-walker, een PDF, een document of een van de andere formaten in `schemas/tool.schema.json`. Fysieke eenheden worden per formaat omgerekend. Metadata en Content Credentials worden ingesloten als het formaat dat ondersteunt. Experimentele tools krijgen hun watermerk van de host, niet van de tool. [Sjablonen en renderen](/info/tool-rendering.html) en [Een bestand exporteren](/info/exporting.html) gaan over het exporteren.

![Het exportpaneel dat ?options opent: bestandsnaam en formaat, afmetingen en de knoppen die het bestand schrijven](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Dezelfde levenscyclus draait in Tauri en in de CLI met een headless DOM, waar de uitvoer naar een bestand of stdout gaat.

<!--i:eti-stamp-->
## Licenties

Code, waaronder `engine/`, `shells/`, `services/`, `schemas/` en de documentatiegenerator, valt onder MPL-2.0 en staat in één openbare repository, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). De documentatieteksten vallen onder CC BY-SA 4.0. Elk merkpakket heeft eigen voorwaarden in zijn `NOTICE.md`: de communitytools vallen onder MPL-2.0, en het besloten SUSE-pakket is eigendom van SUSE. In [Over](/info/about.html) staat de volledige toelichting op de licenties.
