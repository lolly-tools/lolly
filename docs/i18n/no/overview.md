# Lollys arkitektur

![Lolly-ikon - stor grønn og hvit kjærlighet på pinne](/info/icon.svg)

Lolly har én motor, flere skall og pakker med verktøy. Motoren tegner hver fil, et skall kjører motoren på én plattform, og et verktøy er en mappe med data som alle skall kan laste. Vil du vite hva Lolly gjør og hvem som bruker det, leser du [Slik fungerer Lolly](/info/how-lolly-works.html) først.

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) kartlegger motoren modul for modul og genereres fra koden. [Trusselmodell og tillitsgrenser](/info/threat-model.html) beskriver den samme arkitekturen som tillitsgrenser og lister det motoren behandler som ikke til å stole på.

<!--i:eti-layers-->
## Det store bildet

Verktøyene er data og ligger øverst. Motoren i midten er ikke avhengig av noen plattform. Skallene nederst implementerer én kontrakt, og katalogene leverer innholdet.

![Verktøyene leverer et manifest, en mal og hooks til den delte motoren. Web-, Tauri- og terminalskall implementerer funksjonalitetsbroen HostV1 og leser verktøy og ressurser fra kataloger.](/info/diagrams/concepts/platform-layers.svg)

Alt du kan beskrive med rene data og Handlebars, hører hjemme i **motoren**. Alt som berører DOM, filsystemet, nettverket eller et API i nettleseren eller operativsystemet, hører hjemme i **verten**, skallets side av broen. Motoren har åpen kildekode. Ingenting som gjelder én bestemt merkevare, går inn i motoren.

<!--i:eti-folder-shared-->
## Kodelagerets struktur

Lolly er ett kodelager. Hver mappe nedenfor er en vanlig mappe, unntatt `brands/suse`: en **privat** git-undermodul med SUSE-verktøypakken og katalogen, som en offentlig klone ikke henter. En innholdsprofil (`profiles.json`) bestemmer hvilke pakker en byggversjon leser. Hver prosess finner sin egen profil, og det finnes ingen global bryter. [Byggeveiledningen](/info/build-guide.html) har klonekommandoen og forklarer hvordan du sjekker inn en endring i den private pakken.

| Mappe | Innhold |
|---|---|
| `engine/` | Den plattformuavhengige kjernen: innlaster, kjøretidsmiljø, felt, maler, URL-modus, enheter og formatmodulene |
| `shells/` | Nettappen, Tauri-appene for datamaskin og mobil, CLI-en, TUI-en og nettleserutvidelsen |
| `packages/` | Blant annet SDK-en for verktøymakere (`@lolly-tools/core`), de felles delene av Node-skallet og gjengivelsen av dokumentasjonen |
| `community/` | Verktøyene uten egen merkevare og de felles emojipakkene |
| `brands/` | Merkevarepakker: `lolly-demo` (Lolly Demo, designsystemet lolly.tools bruker), `lolly-start` (det tomme utgangspunktet) og den private `suse` |
| `services/` | De valgfrie MCP-, sertifikat- og Penpot-tjenestene og serverkoden de deler |
| `schemas/` | JSON Schema for verktøymanifester, ressursoppføringer og ressursreferanser |
| `scripts/`, `tests/`, `docs/`, `api/` | Bygge- og katalogskript, testene for motoren, denne dokumentasjonen og de genererte serverløse pakkene |

::: details Motor- og skallfilene du møter først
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

::: note Det finnes ingen `tools/`- eller `catalog/`-mappe i roten av repositoriet
`packages/node-shell/src/content-roots.ts` bruker `profiles.json` til å finne hvert verktøy og katalogen. Et virkelig par med `tools/` og `catalog/` skrives bare til et byggeresultat, som `dist/`, innholdet i en RPM eller et containerbilde, fordi en nettleser henter de to stiene over HTTP.
:::

<!--i:eti-monitor-->
## Hvor Lolly kjører

Alle appene bruker den samme motoren og de samme verktøyfilene.

- **Nettappen.** En progressiv nettapp. Den virker uten nett når service workeren har mellomlagret verktøyene og ressursene. Den trenger ingen konto, og tilstanden lagres i IndexedDB på hver enhet. Ett responsivt oppsett brukes på både datamaskin og telefon. På en telefon blir kontrollene til et panel, og eksportkontrollene åpnes fra en flytende knapp.
- **Appene for datamaskin og mobil.** Tauri-pakker av den samme nettappen, med systemets egne fildialoger, tilstand i filsystemet og full bruk uten nett.
- **CLI-en.** `lolly <tool-id> --input=value --output=file.png` laster den samme motoren i en DOM uten grensesnitt og skriver filen. Det er URL-modus med en annen transport. Se [CLI](/info/cli.html).
- **TUI-en.** En terminalapp i fullskjerm, laget for tastaturet. Den bruker broen fra CLI-en og lagrer økter på disk: i mappen til skrivebordsappen når den er installert, ellers under `~/.lolly`. Den starter en avgrenset nettleser uten grensesnitt bare når et format trenger en. Se [TUI](/info/tui.html).

![Den delte visningen på datamaskin: kontroller generert fra manifestet til venstre, det levende lerretet til høyre](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Ved telefonbredde ligger kontrollpanelet øverst, og forhåndsvisningen fyller skjermen.

![Et audiogram på en 430px bred skjerm: kontrollpanelet over, den ferdige kvadratiske grafikken under og den flytende eksportpillen](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Nettappen har også **Batch** (`#/batch`, `shells/web/src/pro/`), et rutenett som et regneark, som gjengir mange rader på én gang med ett eller flere verktøy. Se [Lolly Batch og Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Innstillinger → Funksjoner** viser alt Lolly kan gjøre.

![Rutenettet i Batch med fire romskilt, ett på hver rad](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Arkitektoniske føringer

Disse beslutningene er fastlagt. Alle andre beslutninger i kodebasen avhenger av dem, så å endre en av dem er et stort arbeid.

### 1. Deklarative verktøy, med en imperativ utvei

Et verktøy består av et manifest (`tool.json`), en mal (`template.html`) og eventuelt `hooks.js`. **Manifestet deklarerer inndataene**. Inndata utledes aldri fra malens Handlebars-tokener. De fleste verktøy består bare av et manifest og en mal, så også de som ikke er utviklere, kan lage dem.

![Sidepanelet i Street Map: Place-delen er åpen ved byfeltet og den lagrede visningen, med fem andre deler brettet sammen under, alle tegnet fra manifestet](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Verktøy som beregner verdier, for eksempel QR-koding eller formen på et diagram, legger til hooker: navngitte livssyklusfunksjoner som kjøretidsmiljøet kaller med broen satt inn. Hooker er en kontrakt for flyttbarhet, ikke en sikkerhetssandkasse. De kjører innenfor et tidsbudsjett. Verktøy der det er bevist at hookene ikke bruker sidens globale variabler, har `isolate: true` og kjører i en Worker. [Verktøyhooker](/info/tool-hooks.html) beskriver livssyklusen og budsjettene. [Trusselmodellen](/info/threat-model.html) forklarer hva kjøringen i siden avgrenser og ikke.

### 2. Verktøy og ressurser er data, ikke kode i apppakken

Nettappen og Tauri-appene henter verktøy- og ressurskatalogene ved oppstart, mellomlagrer dem og arbeider med det som er mellomlagret. Et nytt verktøy eller en ny ressurs krever ingen ny appversjon. Ressursbytene kontrolleres med SHA-256-sjekksummer. En ressurs sin `id` og `version` styrer ugyldiggjøring av mellomlageret.

### 3. Funksjonalitetsbroen er det eneste API-et verktøyene ser

Verktøy berører aldri DOM utenfor sin egen mal, kaller aldri `fetch` direkte og leser aldri filsystemet. De kaller versjonerte `host.*`-metoder. Kontrakten er definert i `packages/core/src/host-v1.ts`, i SDK-et for verktøyforfattere, `@lolly-tools/core`. En tredjepart kan bygge mot SDK-et uten å være avhengig av motoren. `engine/src/bridge/host-v1.ts` eksporterer typene videre.

| Påkrevd API | Hva det gjør |
|---|---|
| `host.profile` | Brukerens opplysninger; forhåndsutfyller inndata gjennom `bindToProfile` |
| `host.assets` | Katalogspørringer, oppslag av ressurser og vertens velger |
| `host.state` | Lagrer og laster inndataplasser: IndexedDB på nettet, filsystemet i Tauri, minnet i CLI |
| `host.clipboard` | Skriver tekst eller et bilde til utklippstavlen, med plattformtilpassede reserveløsninger |
| `host.export` | Rasteriserer eller serialiserer gjengivelsesmålet og håndterer filtransformasjon på enheten |
| `host.log` | Logging til verten med loggnivåer |

Alle de andre API-ene er valgfrie tillegg: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` og mange flere. `requires` i et manifest lister de valgfrie API-ene hookene kaller uten å sjekke først. En vert som mangler et av dem, monterer ikke verktøyet. For resten sjekker hookene om funksjonen finnes. Noen få, som `recorder`, trenger også en enhetsfunksjon som verktøyet deklarerer. `packages/core/src/host-v1/apis.ts` lister dem alle, og [Host-API](/info/host-api.html) dokumenterer hver av dem. Å legge til en metode er en mindre versjon. Å fjerne eller endre en er en ny hovedversjon, og v1 virker fortsatt når v2 kommer.

### 4. Ressurs-ID-er varer evig

`lolly/logo/primary` er en kontrakt. Når en ID er publisert, endres den aldri og gjenbrukes aldri. En endring i bytene øker `version` i ressursoppføringen. Ved erstatning settes `deprecated: true` og eventuelt `replacedBy`. Eksisterende referanser kan alltid slås opp, så lagrede økter og delte lenker fortsetter å fungere i årevis.

### 5. URL-modus er fullt integrert

Alle inndata kan uttrykkes som URL-parametere, så en lenke er en ferdig fil:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Et sitatkort med stor skrift: seks stemmer, ett rom, ingen forsterkning, kreditert Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Endre en parameter, så får du en annen fil. Denne paletten består av én utgangsfarge, en harmoni og et antall trinn:

![Ni trinn i fire fargetoner, alle laget av én utgangsfarge](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI-en bygger den samme URL-tilstanden fra argumentene sine og kjører de samme trinnene, så den kan ikke skille lag med appen. `engine/src/url-mode.ts` tolker og skriver URL-tilstanden. Reserverte navn (`format`, `width`, `dpi`, `c2pa`, `z` og andre) sendes aldri videre til et verktøy. [Reserverte URL-parametere](/info/url-parameters.html) lister dem alle. Ressursfelt overføres med `id` og slås opp med `host.assets.get()` før malen fylles ut.

### 6. Lagring går gjennom broen

Nettappen bruker IndexedDB, Tauri bruker filsystemet og CLI-en bruker minnet. Verktøy ser bare `host.state.save(slot, data)` og `host.state.load(slot)`, aldri `localStorage`. Du kan ha flere navngitte økter per verktøy uten konto. Fordi all lagring går gjennom broen, kan tilstanden også flyttes. `shells/web/src/data-transfer.ts` eksporterer tilstanden som én `lolly-backup`-fil som kan importeres i en hvilken som helst annen installasjon ([Dataoverføring](/info/data-transfer.html)). [Sync](/info/sync.html) sender den samme pakken til lagringen du velger.

### 7. Modenhetsmerker sier hva et verktøy er

Hvert manifest angir `status: official | community | experimental`. Galleriet sorterer etter status. Eksperimentelle verktøy setter vannmerke på eksportene som standard: kjøretidsmiljøet slår på vannmerket med mindre den som kaller, sender `watermark: false`. Verktøy som arbeider på enheten, er unntatt. Teamets egen katalogprosess kommer i tillegg til disse merkene.

### 8. Inndata får typer i manifestet

Et felt har en `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` eller `file`. Verten gjengir en kontroll for hver type, så verktøyene trenger ingen kode for kontroller. Alle felt kan ha `bindToProfile`. Tre typer er viktigst:

- **`asset`**, med `filter` og `allowUpload`, er broen til ressurssystemet. `allowUpload: false` begrenser et felt til ressurser fra biblioteket. Brukerens opplastinger har den samme `AssetRef`-typen som biblioteket.
- **`blocks`** er en gruppe felt som gjentas og redigeres i et sidepanel, brukt av Agenda, Wayfinding, Diagrams og andre. Klikker du på en gjengitt blokk, går du til raden den hører til.
- **`file`** holder brukerens egen fil i minnet for hjelpeverktøy på enheten, som Lolly Clean og Lolly Pages, og **`vector`** samler et fast sett med tall i én kontroll.

### 9. Maler er uten logikk

Maler bruker Handlebars, så også de som ikke er utviklere, kan skrive dem. `{{x}}` escaper innholdet, og `{{{x}}}` er et uttrykkelig valg om å la være. Logikken ligger i `hooks.js`, der den kan gjennomgås. Mange maler bruker `{{{` for markup som en hook har beregnet, så hver hook må escape det den leverer. Hjelpefunksjonene er `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` og `media`, pluss `icsStamp`, `rfcText`, `csvCell` og `arrow` for tilhørende `.ics`-, `.vcf`- og `.csv`-maler. [Maler og gjengivelse](/info/tool-rendering.html) beskriver dem.

### 10. Verktøy setter sammen verktøy

Et verktøy kan bygge inn gjengivelsen til et annet verktøy uten importer mellom verktøyene. Motoren håndterer sammensetningen. Et manifest kan deklarere `composes: [{ id, tool, inputs }]` og plassere barnet med `{{asset <id>}}`. En flyttbar innbyggings-URL (`https://lolly.tools/tool/<id>.svg?…`) gjengir barnet lokalt; Lolly Design plasserer en levende QR-kode eller et diagram på denne måten. Et SVG-barn forblir vektor i en SVG- eller PDF-forelder. Barna er mellomresultater og får aldri vannmerke eller stempel. Et skall som ikke kan gjengi et barn, lar plassen stå tom, og forelderen gjengis likevel. [Sammensetning og merkevareoverlegg](/info/tool-composition.html) har detaljene.

<!--i:eti-scissors-->
## Hva vi valgte bort

- **Ingen vilkårlig JavaScript i maler.** Logikken ligger i `hooks.js`.
- **Ingen påkrevd ressursserver.** Folk legger til egne filer i Ressurser i appen og sender arbeid videre som en økt: en delingslenke for felt og innstillinger, en `.lolly`-fil når opplastinger skal følge med. En delt økt kan bli en mal i verktøyets velger. En organisasjon som vil ha en styrt katalog, kan bruke katalogen, godkjenningene og policyene i Lolly Work, eller forvalte merkevarepakken i git og gjennomgå endringer der.
- **Ingen påtvungen tilgangskontroll.** Den åpne appen er offentlig som standard. Merker for modenhet og vannmerker tar seg av risikoen for merkevaren. Innlogging i organisasjonen, roller og policy kommer fra Lolly Work når et team ønsker det.
- **Ingen sentral database.** Brukerens tilstand blir på hver enhet, og Sync, som er valgfritt, kopierer den til lagringen brukeren velger, aldri til en Lolly-database.
- **Ingen felles kode mellom verktøyene og motoren.** Motoren og fellesverktøyene har åpen kildekode. En merkevarepakke som den private `brands/suse/` har egne verktøy og egen katalog med egne vilkår. Ingen verktøy importerer fra `engine/`.

<!--i:eti-refresh-->
## Livssyklusen til én gjengivelse

Noen åpner `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Oppstart.** Nettappen åpner IndexedDB, bygger broen og synkroniserer katalogene med verktøy og ressurser, eller laster dem fra mellomlageret når den er uten nett.
2. **Ruting.** Stien velger verktøyvisningen for `qr-code`, med spørringen som startverdier.
3. **Innlasting.** `loadTool` henter `tool.json`, validerer den mot skjemaet og henter malen, stilene og hookene.
4. **Tolking av lenken.** `parseUrlState` gjør parameterne om til feltverdier. En ressursreferanse som `?logo=lolly/logo/primary` blir til en `{ id }` som ikke er slått opp ennå.
5. **Start av kjøretidsmiljøet.** `createRuntime(tool, host, initialValues)` bygger feltmodellen fra profildata, standardverdier og lenken, slår opp ressursreferanser, laster hookene og kaller `onInit`.
6. **Gjengivelse.** Skallet abonnerer på kjøretidsmiljøet, tegner kontrollene ut fra modellen og skriver den utfylte malen inn i `#tool-canvas`.
7. **Samhandling.** Når du skriver, kalles `runtime.setInput`, som håndhever begrensninger, kaller `onInput`, fyller ut malen igjen og tegner på nytt.
8. **Eksport.** **Last ned** kaller `runtime.export(node, format)`, og `host.export` i skallet lager filen: raster, vektor fra DOM-gjennomgangen, en PDF, et dokument eller et av de andre formatene i `schemas/tool.schema.json`. Fysiske enheter konverteres for hvert format. Metadata og Content Credentials bygges inn der formatet støtter det. Eksperimentelle verktøy får vannmerket fra verten, ikke fra verktøyet. [Maler og gjengivelse](/info/tool-rendering.html) og [Eksporter en fil](/info/exporting.html) beskriver eksporten.

![Eksportpanelet som ?options åpner: filnavn og format, størrelse og knappene som skriver filen](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Den samme livssyklusen kjører i Tauri og i CLI med en DOM uten grafisk grensesnitt, der resultatet går til en fil eller stdout.

<!--i:eti-stamp-->
## Lisenser

Koden, også `engine/`, `shells/`, `services/`, `schemas/` og generatoren for dokumentasjonen, er lisensiert under MPL-2.0 og ligger i ett offentlig repositorium, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). Teksten i dokumentasjonen er lisensiert under CC BY-SA 4.0. Hver merkevarepakke har egne vilkår i sin `NOTICE.md`: fellesverktøyene er under MPL-2.0, og den private SUSE-pakken tilhører SUSE og er proprietær. [Om](/info/about.html) har hele lisensmerknaden.
