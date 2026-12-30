# Arhitectura Lolly

![Pictograma Lolly - o acadea mare verde și albă](/info/icon.svg)

Lolly are un motor, mai multe shell-uri și pachete de instrumente. Motorul desenează fiecare fișier, un shell rulează motorul pe o platformă, iar un instrument este un folder cu date pe care orice shell îl poate încărca. Ca să afli ce face Lolly și cine îl folosește, citește mai întâi [Cum funcționează Lolly](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) descrie motorul modul cu modul și este generat din cod. [Model de amenințări și limite de încredere](/info/threat-model.html) prezintă aceeași arhitectură prin prisma limitelor de încredere și arată ce consideră motorul ca fiind de neîncredere.

<!--i:eti-layers-->
## Imaginea de ansamblu

Sus sunt instrumentele, care sunt date. Motorul din mijloc nu depinde de nicio platformă. Shell-urile de la bază implementează un singur contract, iar cataloagele furnizează conținutul.

![Instrumentele furnizează un manifest, un șablon și hook-uri motorului comun. Shell-urile web, Tauri și de terminal implementează puntea de capabilități HostV1 și citesc instrumentele și resursele din cataloage.](/info/diagrams/concepts/platform-layers.svg)

Tot ce poți descrie în date pure și Handlebars ține de **motor**. Tot ce atinge DOM-ul, sistemul de fișiere, rețeaua sau orice API al browserului sau al sistemului de operare ține de **gazdă**, partea de punte a shell-ului. Motorul este open source. Nimic specific unui singur brand nu intră în motor.

<!--i:eti-folder-shared-->
## Structura depozitului

Lolly este un singur depozit. Fiecare director de mai jos este un director obișnuit, cu excepția `brands/suse`: un submodul git **privat** cu pachetul de instrumente și catalogul SUSE, pe care o clonă publică nu îl descarcă. Un profil de conținut (`profiles.json`) stabilește ce pachete citește o compilare. Fiecare proces își determină propriul profil și nu există un comutator global. [Ghidul de compilare](/info/build-guide.html) conține comanda de clonare și explică cum să faci commit unei modificări în pachetul privat.

| Director | Conținut |
|---|---|
| `engine/` | Nucleul independent de platformă: încărcătorul, mediul de execuție, intrările, șabloanele, modul URL, unitățile și modulele de format |
| `shells/` | Aplicația web, aplicațiile Tauri pentru desktop și mobil, CLI, TUI și extensia de browser |
| `packages/` | SDK-ul pentru autorii de instrumente (`@lolly-tools/core`), piesele comune ale shell-ului Node și motorul de randare a documentației, printre altele |
| `community/` | Instrumentele fără brand propriu și pachetele emoji comune |
| `brands/` | Pachete de brand: `lolly-demo` (Lolly Demo, sistemul de design folosit de lolly.tools), `lolly-start` (punctul de pornire gol) și `suse`, care este privat |
| `services/` | Serviciile opționale MCP, de certificate și Penpot și codul de server pe care îl au în comun |
| `schemas/` | JSON Schema pentru manifestele instrumentelor, intrările de resurse și referințele la resurse |
| `scripts/`, `tests/`, `docs/`, `api/` | Scripturile de compilare și de catalog, suita de teste a motorului, această documentație și pachetele serverless generate |

::: details Primele fișiere ale motorului și shell-ului pe care le întâlnești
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

::: note Nu există un director `tools/` sau `catalog/` la rădăcina depozitului
`packages/node-shell/src/content-roots.ts` folosește `profiles.json` ca să găsească fiecare instrument și catalogul. O pereche reală `tools/` și `catalog/` se scrie doar în rezultatul unei compilări, precum `dist/`, conținutul unui RPM sau o imagine de container, pentru că un browser cere acele două căi prin HTTP.
:::

<!--i:eti-monitor-->
## Unde rulează Lolly

Fiecare aplicație folosește același motor și aceleași fișiere de instrumente.

- **Aplicația web.** O aplicație web progresivă. Merge offline după ce service worker-ul ei a pus în cache instrumentele și resursele. Nu are nevoie de cont, iar starea se păstrează în IndexedDB pe fiecare dispozitiv. Un singur aspect adaptiv servește desktopul și telefonul. Pe telefon, controalele devin un panou glisant, iar controalele de export se deschid dintr-o pastilă plutitoare.
- **Aplicațiile desktop și mobile.** Pachete Tauri ale aceleiași aplicații web, cu dialoguri native pentru fișiere, stare păstrată în sistemul de fișiere și utilizare completă offline.
- **CLI.** `lolly <tool-id> --input=value --output=file.png` încarcă același motor într-un DOM fără interfață grafică și scrie fișierul. Este modul URL prin alt mecanism de transport. Vezi [CLI](/info/cli.html).
- **TUI.** O aplicație de terminal pe tot ecranul, gândită pentru tastatură. Refolosește puntea CLI și ține sesiunile salvate pe disc: în folderul aplicației desktop, dacă este instalată, altfel în `~/.lolly`. Pornește un browser fără interfață, cu acces limitat, doar când un format are nevoie de unul. Vezi [TUI](/info/tui.html).

![Vizualizarea împărțită pe desktop: controale generate din manifest în stânga, canvasul live în dreapta](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

La lățimea unui telefon, panoul de controale este sus, iar previzualizarea umple ecranul.

![O audiogramă pe un ecran lat de 430px: panoul de controale deasupra, grafica pătrată finalizată dedesubt și pastila plutitoare de export](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Aplicația web include și modul **Lot** (`#/batch`, `shells/web/src/pro/`), o grilă ca o foaie de calcul care randează multe rânduri deodată, cu unul sau mai multe instrumente. Vezi [Lolly Batch și Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Setări → Capabilități** arată tot ce poate face Lolly.

![Grila modului Lot cu patru indicatoare de sală, câte unul pe fiecare rând](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Angajamente arhitecturale

Aceste decizii sunt stabilite. Orice altă decizie din baza de cod depinde de ele, așa că schimbarea uneia este un efort major.

### 1. Instrumente declarative, cu o cale de extindere imperativă

Un instrument este alcătuit dintr-un manifest (`tool.json`), un șablon (`template.html`) și, opțional, `hooks.js`. **Manifestul declară intrările**. Intrările nu sunt niciodată deduse din tokenurile Handlebars ale șablonului. Majoritatea instrumentelor au doar un manifest și un șablon, așa că le pot crea și persoane care nu sunt dezvoltatori.

![Bara laterală din Street Map: secțiunea Place deschisă la câmpul de oraș și la vederea salvată, cu alte cinci secțiuni pliate dedesubt, toate desenate din manifest](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Instrumentele care calculează valori, precum codificarea QR sau construirea graficelor, adaugă hook-uri: funcții cu nume ale ciclului de viață, pe care mediul de execuție le apelează cu puntea de capabilități injectată. Hook-urile sunt un contract de portabilitate, nu un sandbox de securitate. Rulează într-un buget de timp. Instrumentele ale căror hook-uri s-au dovedit independente de variabilele globale ale paginii au `isolate: true` și rulează într-un Worker. [Hook-uri de instrumente](/info/tool-hooks.html) descrie ciclul de viață și bugetele. [Modelul de amenințări](/info/threat-model.html) explică ce izolează și ce nu izolează executorul din pagină.

### 2. Instrumentele și resursele sunt date, nu cod inclus în pachet

Aplicațiile web și Tauri descarcă la pornire cataloagele de instrumente și resurse, le stochează în cache și lucrează cu ce se află în cache. Un instrument sau o resursă nouă nu necesită o nouă versiune a aplicației. Octeții resurselor sunt verificați prin sume de control SHA-256. `id` și `version` ale unei resurse determină invalidarea cache-ului.

### 3. Puntea de capabilități este singurul API pe care îl văd instrumentele

Instrumentele nu accesează niciodată DOM-ul în afara șablonului lor, nu apelează niciodată direct `fetch` și nu citesc niciodată sistemul de fișiere. Apelează metode `host.*` cu versiuni. Contractul este definit în `packages/core/src/host-v1.ts`, în SDK-ul pentru autorii de instrumente `@lolly-tools/core`. O terță parte poate dezvolta pe baza SDK-ului fără să depindă de motor. `engine/src/bridge/host-v1.ts` îi reexportă tipurile.

| API obligatoriu | Ce face |
|---|---|
| `host.profile` | Detaliile utilizatorului; precompletează intrările prin `bindToProfile` |
| `host.assets` | Interogări în catalog, rezolvarea resurselor și selectorul gazdei |
| `host.state` | Salvează și încarcă sloturile de intrare: IndexedDB pe web, sistemul de fișiere în Tauri, memoria în CLI |
| `host.clipboard` | Scrie text sau o imagine în clipboard, cu soluții alternative în funcție de platformă |
| `host.export` | Rasterizează sau serializează ținta randării și gestionează calea de transformare a fișierelor pe dispozitiv |
| `host.log` | Jurnalizare pe niveluri către gazdă |

Orice alt API este opțional și aditiv: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` și multe altele. `requires` dintr-un manifest enumeră API-urile opționale pe care hook-urile lui le apelează fără să verifice întâi. O gazdă căreia îi lipsește unul nu montează instrumentul. Pentru celelalte, hook-urile verifică dacă există. Câteva, precum `recorder`, au nevoie și de o capabilitate a dispozitivului pe care instrumentul o declară. `packages/core/src/host-v1/apis.ts` le enumeră pe toate, iar [API-ul gazdei](/info/host-api.html) îl documentează pe fiecare. Adăugarea unei metode înseamnă o versiune minoră. Eliminarea sau schimbarea uneia înseamnă o versiune majoră, iar v1 merge în continuare când apare v2.

### 4. ID-urile resurselor sunt permanente

`lolly/logo/primary` este un contract. Odată publicat, un ID nu se schimbă niciodată și nu este refolosit niciodată. O modificare a octeților crește `version` în intrarea resursei. O înlocuire setează `deprecated: true` și, opțional, `replacedBy`. Referințele existente se rezolvă întotdeauna, așa că sesiunile salvate și linkurile partajate continuă să funcționeze ani de zile.

### 5. Modul URL este o funcționalitate de bază

Fiecare intrare poate fi exprimată ca parametru URL, așa că un link este un fișier finalizat:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Un card cu citat cu litere mari: șase voci, o sală, fără amplificare, atribuit formației Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Schimbă un parametru și obții un fișier diferit. Această paletă înseamnă o culoare de pornire, o armonie și un număr de trepte:

![Nouă trepte în patru nuanțe, toate făcute dintr-o singură culoare de pornire](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI construiește aceeași stare URL din argumentele sale și rulează același flux, deci nu se poate abate de la aplicație. `engine/src/url-mode.ts` parsează și serializează starea URL. Numele rezervate (`format`, `width`, `dpi`, `c2pa`, `z` și altele) nu ajung niciodată la un instrument. [Parametri URL rezervați](/info/url-parameters.html) le enumeră pe toate. Intrările de resurse se transmit prin `id` și se rezolvă prin `host.assets.get()` înainte de completarea șablonului.

### 6. Stocarea trece prin punte

Aplicația web folosește IndexedDB, Tauri sistemul de fișiere, iar CLI memoria. Instrumentele văd doar `host.state.save(slot, data)` și `host.state.load(slot)`, niciodată `localStorage`. Poți păstra mai multe sesiuni cu nume pentru fiecare instrument, fără cont. Pentru că toată stocarea trece prin punte, starea este și portabilă. `shells/web/src/data-transfer.ts` exportă starea ca un singur fișier `lolly-backup`, care se importă în orice altă instalare ([Transfer de date](/info/data-transfer.html)). [Sync](/info/sync.html) trimite același pachet către spațiul de stocare pe care îl alegi.

### 7. Etichetele de maturitate arată ce este un instrument

Fiecare manifest setează `status: official | community | experimental`. Galeria sortează după stare. Instrumentele experimentale pun implicit un filigran pe exporturi: mediul de execuție activează filigranul dacă apelantul nu transmite `watermark: false`. Instrumentele care lucrează pe dispozitiv sunt exceptate. Procesul de catalog al fiecărei echipe se adaugă peste aceste etichete.

### 8. Intrările au tipuri definite în manifest

O intrare are un `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` sau `file`. Gazda randează un control pentru fiecare tip, așa că instrumentele nu scriu cod pentru controale. Orice intrare poate avea `bindToProfile`. Trei tipuri contează cel mai mult:

- **`asset`**, cu `filter` și `allowUpload`, este puntea către sistemul de resurse. `allowUpload: false` limitează un câmp la resursele din bibliotecă. Fișierele încărcate de utilizator folosesc același tip `AssetRef` ca biblioteca.
- **`blocks`** este un grup de câmpuri care se repetă, editat într-un panou lateral și folosit de Agenda, Wayfinding, Diagrams și altele. Un clic pe un bloc randat duce la rândul lui.
- **`file`** ține în memorie fișierul utilizatorului pentru utilitare de pe dispozitiv, precum Lolly Clean și Lolly Pages, iar **`vector`** grupează un set fix de numere într-un singur control.

### 9. Șabloanele nu conțin logică

Șabloanele sunt scrise în Handlebars, așa că le poate scrie și cine nu este dezvoltator. `{{x}}` escapează conținutul, iar `{{{x}}}` este o alegere explicită. Logica stă în `hooks.js`, unde poate fi revizuită. Multe șabloane folosesc `{{{` pentru marcajul calculat de un hook, deci fiecare hook trebuie să escapeze ce predă. Funcțiile ajutătoare sunt `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` și `media`, plus `icsStamp`, `rfcText`, `csvCell` și `arrow` pentru șabloanele însoțitoare `.ics`, `.vcf` și `.csv`. [Șabloane și randare](/info/tool-rendering.html) le descrie.

### 10. Instrumentele compun alte instrumente

Un instrument poate încorpora randarea altui instrument fără importuri între instrumente. Motorul rezolvă compoziția. Un manifest poate declara `composes: [{ id, tool, inputs }]` și poate plasa elementul copil cu `{{asset <id>}}`. Un URL de încorporare portabil (`https://lolly.tools/tool/<id>.svg?…`) randează elementul copil local; Lolly Design plasează astfel un cod QR sau un grafic live. Un element copil SVG rămâne vectorial într-un părinte SVG sau PDF. Elementele copil sunt intermediare și nu primesc niciodată filigran sau ștampilă. Un shell care nu poate randa un element copil lasă slotul gol, iar părintele este randat în continuare. [Compoziție și suprapuneri de brand](/info/tool-composition.html) oferă detaliile.

<!--i:eti-scissors-->
## Ce am ales să nu facem

- **Fără JavaScript arbitrar în șabloane.** Logica stă în `hooks.js`.
- **Fără server de resurse obligatoriu.** Fiecare își adaugă propriile fișiere în Resurse, în aplicație, și dă munca mai departe ca sesiune: un link de partajare pentru câmpuri și setări, un fișier `.lolly` când sunt incluse și fișiere încărcate. O sesiune partajată poate deveni șablon în selectorul unui instrument. O organizație care vrea un catalog supus unor reguli poate folosi catalogul, aprobările și politicile Lolly Work sau poate ține pachetul de brand în git și revizui modificările acolo.
- **Fără control de acces impus.** Aplicația deschisă este publică implicit. Etichetele de maturitate și filigranele acoperă riscul pentru brand. Autentificarea în organizație, rolurile și politica vin din Lolly Work, când o echipă le vrea.
- **Fără bază de date centrală.** Starea utilizatorului rămâne pe fiecare dispozitiv, iar Sync, opțional, o copiază în spațiul de stocare ales de el, niciodată într-o bază de date Lolly.
- **Fără cod comun între instrumente și motor.** Motorul și instrumentele comunității sunt open source. Un pachet de brand, precum cel privat `brands/suse/`, are propriile instrumente și propriul catalog, cu termenii lui. Niciun instrument nu importă din `engine/`.

<!--i:eti-refresh-->
## Ciclul de viață al unei randări

Cineva deschide `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Pornire.** Aplicația web deschide IndexedDB, construiește puntea de capabilități și sincronizează cataloagele de instrumente și de resurse sau le încarcă din cache când este offline.
2. **Rutare.** Calea alege vizualizarea instrumentului `qr-code`, cu parametrii de interogare ca valori inițiale.
3. **Încărcare.** `loadTool` descarcă `tool.json`, îl validează după schemă și descarcă șablonul, stilurile și hook-urile.
4. **Parsarea linkului.** `parseUrlState` transformă parametrii în valori de intrare. O referință la o resursă, precum `?logo=lolly/logo/primary`, devine un `{ id }` nerezolvat.
5. **Pornirea mediului de execuție.** `createRuntime(tool, host, initialValues)` construiește modelul de intrări din datele profilului, valorile implicite și link, rezolvă referințele la resurse, încarcă hook-urile și apelează `onInit`.
6. **Randare.** Shell-ul se abonează la mediul de execuție, desenează controalele după model și scrie șablonul completat în `#tool-canvas`.
7. **Interacțiune.** Când scrii, se apelează `runtime.setInput`, care aplică restricțiile, apelează `onInput`, completează din nou șablonul și redesenează.
8. **Export.** **Descarcă** apelează `runtime.export(node, format)`, iar `host.export` al shell-ului produce fișierul: un raster, un vector din parcurgerea DOM-ului, un PDF, un document sau unul dintre celelalte formate din `schemas/tool.schema.json`. Unitățile fizice se convertesc după format. Metadatele și Content Credentials se încorporează acolo unde formatul le acceptă. Instrumentele experimentale primesc filigranul de la gazdă, nu de la instrument. [Șabloane și randare](/info/tool-rendering.html) și [Exportă un fișier](/info/exporting.html) descriu pasul de export.

![Panoul de export deschis de ?options: numele și formatul fișierului, dimensiunea și butoanele care scriu fișierul](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Același ciclu de viață rulează în Tauri și în CLI cu un DOM fără interfață grafică, unde rezultatul ajunge într-un fișier sau în stdout.

<!--i:eti-stamp-->
## Licențe

Codul, inclusiv `engine/`, `shells/`, `services/`, `schemas/` și generatorul documentației, este sub licența MPL-2.0, într-un singur depozit public, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). Textul documentației este sub licența CC BY-SA 4.0. Fiecare pachet de brand are propriii termeni în `NOTICE.md`: instrumentele comunității sunt sub MPL-2.0, iar pachetul privat SUSE este proprietatea SUSE. [Despre](/info/about.html) conține nota completă de licențiere.
