# Architettura di Lolly

![Icona di Lolly - Un grande lecca-lecca verde e bianco](/info/icon.svg)

Lolly ha un motore, più shell e pacchetti di strumenti. Il motore disegna ogni file, una shell fa girare il motore su una piattaforma, e uno strumento è una cartella di dati che qualsiasi shell può caricare. Per sapere cosa fa Lolly e chi lo usa, leggi prima [Come funziona Lolly](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) descrive il motore modulo per modulo ed è generato dal codice. [Modello delle minacce e confini di fiducia](/info/threat-model.html) descrive la stessa architettura in termini di confini di fiducia ed elenca ciò che il motore considera non attendibile.

<!--i:eti-layers-->
## Il quadro generale

In alto, gli strumenti sono dati. Al centro, il motore non dipende da nessuna piattaforma. In basso, le shell implementano un unico contratto, e i cataloghi forniscono i contenuti.

![Gli strumenti forniscono un manifest, un template e hook al motore condiviso. Le shell web, Tauri e terminale implementano il bridge delle funzionalità HostV1 e leggono strumenti e risorse dai cataloghi.](/info/diagrams/concepts/platform-layers.svg)

Tutto ciò che puoi descrivere con dati puri e Handlebars appartiene al **motore**. Tutto ciò che tocca il DOM, il filesystem, la rete o qualsiasi API del browser o del sistema operativo appartiene all'**host**, il lato del bridge gestito dalla shell. Il motore è open source. Nulla di specifico di un brand entra nel motore.

<!--i:eti-folder-shared-->
## Struttura del repository

Lolly è un unico repository. Ogni directory qui sotto è una directory normale, tranne `brands/suse`: un sottomodulo git **privato** con il pacchetto di strumenti e il catalogo SUSE, che un clone pubblico non scarica. Un profilo dei contenuti (`profiles.json`) stabilisce quali pacchetti legge una build. Ogni processo risolve il proprio profilo e non esiste un interruttore globale. La [Guida alla build](/info/build-guide.html) contiene il comando di clonazione e spiega come registrare una modifica nel pacchetto privato.

| Directory | Contenuto |
|---|---|
| `engine/` | Il nucleo indipendente dalla piattaforma: caricatore, runtime, input, modelli, modalità URL, unità e moduli dei formati |
| `shells/` | L'app web, le app Tauri per desktop e dispositivi mobili, la CLI, la TUI e l'estensione del browser |
| `packages/` | L'SDK per gli autori di strumenti (`@lolly-tools/core`), i componenti condivisi delle shell Node e il renderer della documentazione, tra gli altri |
| `community/` | Gli strumenti indipendenti dal brand e i pacchetti di emoji condivisi |
| `brands/` | I pacchetti di brand: `lolly-demo` (Lolly Demo, il design system usato da lolly.tools), `lolly-start` (la base vuota) e il pacchetto privato `suse` |
| `services/` | I servizi facoltativi MCP, certificati e Penpot, e il codice server che condividono |
| `schemas/` | JSON Schema per i manifest degli strumenti, le voci delle risorse e i riferimenti alle risorse |
| `scripts/`, `tests/`, `docs/`, `api/` | Script di build e di catalogo, i test del motore, questa documentazione e i bundle serverless generati |

::: details I primi file del motore e delle shell che incontri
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

::: note Non esiste una directory `tools/` o `catalog/` alla radice del repository
`packages/node-shell/src/content-roots.ts` usa `profiles.json` per trovare ogni strumento e il catalogo. Una vera coppia `tools/` e `catalog/` viene scritta solo nell'output di una build, come `dist/`, il contenuto di un RPM o un'immagine container, perché un browser recupera quei due percorsi via HTTP.
:::

<!--i:eti-monitor-->
## Dove funziona Lolly

Ogni app usa lo stesso motore e gli stessi file degli strumenti.

- **L'app web.** Una progressive web app. Funziona offline quando il suo service worker ha messo in cache strumenti e risorse. Non richiede un account, e lo stato è salvato in IndexedDB su ogni dispositivo. Un unico layout responsive serve desktop e telefono. Su un telefono i controlli diventano un pannello a comparsa e quelli di esportazione si aprono da un pulsante fluttuante.
- **Le app desktop e mobili.** Pacchetti Tauri della stessa app web, con finestre native per i file, stato nel filesystem e uso offline completo.
- **La CLI.** `lolly <tool-id> --input=value --output=file.png` carica lo stesso motore in un DOM headless e scrive il file. È la modalità URL su un trasporto diverso. Vedi [CLI](/info/cli.html).
- **La TUI.** Un'app per terminale a schermo intero, pensata per la tastiera. Riusa il bridge della CLI e conserva le sessioni salvate su disco: nella cartella dell'app desktop quando è installata, altrimenti in `~/.lolly`. Avvia un browser headless con ambito limitato solo quando un formato ne ha bisogno. Vedi [TUI](/info/tui.html).

![La vista divisa su desktop: controlli generati dal manifest a sinistra, tela live a destra](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Alla larghezza di un telefono, il pannello dei controlli è in alto e l'anteprima riempie lo schermo.

![Un audiogramma su uno schermo largo 430px: il pannello dei controlli sopra, la grafica quadrata finita sotto e la pillola mobile di esportazione](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

L'app web include anche **Batch** (`#/batch`, `shells/web/src/pro/`), una griglia simile a un foglio di calcolo che renderizza molte righe insieme, con uno o più strumenti. Vedi [Batch e Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Impostazioni → Funzionalità** elenca tutto ciò che Lolly sa fare.

![La griglia di Batch con quattro cartelli per le sale, uno per riga](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Impegni architetturali

Queste decisioni sono definitive. Ogni altra decisione nel codice dipende da esse, quindi cambiarne una è un intervento importante.

### 1. Strumenti dichiarativi, con la possibilità di usare codice imperativo

Uno strumento è un manifest (`tool.json`), un template (`template.html`) e un file `hooks.js` facoltativo. **Il manifest dichiara gli input**. Gli input non vengono mai dedotti dai token Handlebars del template. La maggior parte degli strumenti è composta solo da un manifest e un template, quindi può crearli anche chi non sviluppa software.

![La barra laterale di Street Map: la sezione del luogo aperta sul campo della città e sulla vista salvata, con altre cinque sezioni chiuse sotto, tutte ricavate dal manifest](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Gli strumenti che calcolano valori, come la codifica QR o la costruzione di grafici, aggiungono hook: funzioni del ciclo di vita con un nome, che il runtime chiama iniettando il bridge delle funzionalità. Gli hook sono un contratto di portabilità, non una sandbox di sicurezza. Vengono eseguiti entro un limite di tempo. Gli strumenti i cui hook risultano privi di variabili globali della pagina impostano `isolate: true` e vengono eseguiti in un Worker. [Hook degli strumenti](/info/tool-hooks.html) descrive il ciclo di vita e i limiti di tempo. Il [Modello delle minacce](/info/threat-model.html) spiega cosa l'esecutore nella pagina contiene e cosa no.

### 2. Strumenti e risorse sono dati, non codice incluso nel bundle

Le app web e Tauri recuperano i cataloghi di strumenti e risorse all'avvio, li memorizzano nella cache e lavorano con ciò che è nella cache. Un nuovo strumento o una nuova risorsa non richiede una nuova versione dell'app. I byte delle risorse vengono verificati con checksum SHA-256. L'`id` e la `version` di una risorsa determinano l'invalidazione della cache.

### 3. Il bridge delle funzionalità è l'unica API visibile agli strumenti

Gli strumenti non toccano mai il DOM al di fuori del proprio template, non chiamano mai `fetch` direttamente e non leggono mai il filesystem. Chiamano metodi `host.*` con versione. Il contratto è definito in `packages/core/src/host-v1.ts`, nell'SDK per gli autori di strumenti `@lolly-tools/core`. Una terza parte può sviluppare usando l'SDK senza dipendere dal motore. `engine/src/bridge/host-v1.ts` ne riesporta i tipi.

| API obbligatoria | Cosa fa |
|---|---|
| `host.profile` | I dati dell'utente; precompila gli input tramite `bindToProfile` |
| `host.assets` | Query al catalogo, risoluzione delle risorse e selettore dell'host |
| `host.state` | Salva e carica gli slot di input: IndexedDB sul web, il filesystem in Tauri, la memoria nella CLI |
| `host.clipboard` | Scrive testo o un'immagine negli appunti, con alternative per le diverse piattaforme |
| `host.export` | Rasterizza o serializza l'oggetto da renderizzare e gestisce il percorso di trasformazione dei file sul dispositivo |
| `host.log` | Logging con livelli verso l'host |

Tutte le altre API sono facoltative e aggiuntive: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` e molte altre. Il campo `requires` di un manifest elenca le API facoltative che i suoi hook chiamano senza controllarne prima la presenza. Un host a cui ne manca una non monta lo strumento. Per le altre, sono gli hook a verificarne la disponibilità. Alcune, come `recorder`, richiedono anche una funzionalità del dispositivo dichiarata dallo strumento. `packages/core/src/host-v1/apis.ts` le elenca tutte e [API dell'host](/info/host-api.html) le documenta una per una. Aggiungere un metodo comporta una versione minore. Rimuoverne o modificarne uno comporta una versione maggiore, e v1 continua a funzionare quando esce v2.

### 4. Gli id delle risorse sono permanenti

`lolly/logo/primary` è un contratto. Una volta pubblicato, un id non cambia mai e non viene mai riutilizzato. Una modifica ai byte incrementa `version` nella voce della risorsa. Una sostituzione imposta `deprecated: true` e, facoltativamente, `replacedBy`. I riferimenti esistenti si risolvono sempre, quindi le sessioni salvate e i link condivisi continuano a funzionare per anni.

### 5. La modalità URL è una funzionalità di primo livello

Ogni input può essere espresso come parametro URL, quindi un link è un file finito:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Una card con una citazione a caratteri grandi: “Six voices, one room, no amplification”, attribuita a Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Cambia un parametro e ottieni un file diverso. Questa palette nasce da un colore di partenza, un'armonia e un numero di gradazioni:

![Nove gradazioni su quattro tonalità, tutte create da un solo colore di partenza](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

La CLI costruisce lo stesso stato URL a partire dai suoi argomenti ed esegue la stessa pipeline, quindi non può divergere dall'app. `engine/src/url-mode.ts` analizza e serializza lo stato URL. I nomi riservati (`format`, `width`, `dpi`, `c2pa`, `z` e altri) non vengono mai passati a uno strumento. [Parametri URL riservati](/info/url-parameters.html) li elenca tutti. Gli input delle risorse vengono passati per `id` e risolti con `host.assets.get()` prima che il modello venga compilato.

### 6. L'archiviazione passa dal bridge

L'app web usa IndexedDB, Tauri il filesystem e la CLI la memoria. Gli strumenti vedono solo `host.state.save(slot, data)` e `host.state.load(slot)`, mai `localStorage`. Puoi conservare più sessioni con nome per ogni strumento, senza un account. Poiché tutto passa dal bridge, anche quello stato è portabile. `shells/web/src/data-transfer.ts` esporta lo stato in un unico file `lolly-backup` importabile in qualsiasi altra installazione ([Trasferimento dati](/info/data-transfer.html)). [Sync](/info/sync.html) invia lo stesso pacchetto allo spazio di archiviazione che scegli.

### 7. I tag di maturità indicano cos'è uno strumento

Ogni manifest imposta `status: official | community | experimental`. La galleria ordina gli strumenti per stato. Gli strumenti sperimentali mettono una filigrana sulle esportazioni per impostazione predefinita: il runtime la attiva a meno che il chiamante non passi `watermark: false`. Gli strumenti che lavorano sul dispositivo sono esenti. Il processo di catalogo di un team si aggiunge a questi tag.

### 8. Gli input hanno un tipo nel manifest

Un input ha un `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` o `file`. L'host renderizza un controllo per ogni tipo, quindi gli strumenti non scrivono codice per i controlli. Qualsiasi input può avere `bindToProfile`. Tre tipi contano più degli altri:

- **`asset`**, con `filter` e `allowUpload`, è il ponte verso il sistema delle risorse. `allowUpload: false` limita uno slot alle risorse della libreria. I file caricati dall'utente usano lo stesso tipo `AssetRef` della libreria.
- **`blocks`** è un gruppo di campi ripetuti che si modifica in un pannello laterale, usato da Agenda, Wayfinding, Diagrams e altri. Un clic su un blocco renderizzato porta il focus sulla sua riga.
- **`file`** tiene in memoria il file dell'utente per le utility che lavorano sul dispositivo, come Lolly Clean e Lolly Pages, e **`vector`** raggruppa un insieme fisso di numeri in un unico controllo.

### 9. I template non contengono logica

I modelli sono in Handlebars, quindi può scriverli anche chi non sviluppa software. `{{x}}` esegue l'escape, e `{{{x}}}` è una scelta esplicita. La logica va in `hooks.js`, dove si può controllare. Molti modelli usano `{{{` per markup calcolato da un hook, quindi ogni hook deve eseguire l'escape di ciò che passa. Gli helper sono `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` e `media`, più `icsStamp`, `rfcText`, `csvCell` e `arrow` per i modelli associati `.ics`, `.vcf` e `.csv`. [Modelli e rendering](/info/tool-rendering.html) li descrive.

### 10. Gli strumenti compongono altri strumenti

Uno strumento può incorporare il rendering di un altro strumento senza importazioni tra strumenti. Il motore risolve la composizione. Un manifest può dichiarare `composes: [{ id, tool, inputs }]` e posizionare l'elemento figlio con `{{asset <id>}}`. Un URL di incorporamento portabile (`https://lolly.tools/tool/<id>.svg?…`) renderizza l'elemento figlio localmente; Lolly Design inserisce così un codice QR o un grafico live. Un elemento figlio SVG resta vettoriale in un elemento genitore SVG o PDF. Gli elementi figli sono intermedi e non ricevono mai filigrane o attestazioni. Una shell che non può renderizzare un elemento figlio lascia lo slot vuoto e il genitore viene comunque renderizzato. [Composizione e sovrapposizioni del marchio](/info/tool-composition.html) contiene i dettagli.

<!--i:eti-scissors-->
## Cosa abbiamo scelto di non fare

- **Nessun JavaScript arbitrario nei modelli.** La logica va in `hooks.js`.
- **Nessun server obbligatorio per le risorse.** Aggiungi i tuoi file a Risorse nell'app e passi il lavoro come sessione: un link di condivisione per dati e impostazioni, un file `.lolly` quando include i file caricati. Una sessione condivisa può diventare un modello nel selettore di uno strumento. Un'organizzazione che vuole un catalogo governato può usare il catalogo, le approvazioni e le policy di Lolly Work, oppure gestire il pacchetto di brand in git e rivedere lì le modifiche.
- **Nessun controllo degli accessi imposto.** L'app aperta è pubblica per impostazione predefinita. I tag di maturità e le filigrane coprono il rischio per il brand. L'accesso dell'organizzazione, i ruoli e le policy arrivano da Lolly Work quando un team li vuole.
- **Nessun database centrale.** Lo stato dell'utente resta su ogni dispositivo, e Sync, facoltativo, lo copia nello spazio di archiviazione scelto dalla persona, mai in un database di Lolly.
- **Nessun codice condiviso tra strumenti e motore.** Il motore e gli strumenti della community sono open source. Un pacchetto di brand, come quello privato `brands/suse/`, ha strumenti e catalogo propri, alle proprie condizioni. Nessuno strumento importa da `engine/`.

<!--i:eti-refresh-->
## Il ciclo di vita di un rendering

Qualcuno apre `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Avvio.** L'app web apre IndexedDB, costruisce il bridge delle funzionalità e sincronizza i cataloghi di strumenti e risorse, oppure li carica dalla cache quando è offline.
2. **Instradamento.** Il percorso seleziona la vista dello strumento `qr-code`, con la query come valori iniziali.
3. **Caricamento.** `loadTool` recupera `tool.json`, lo convalida rispetto allo schema e recupera modello, stili e hook.
4. **Lettura del link.** `parseUrlState` trasforma i parametri in valori di input. Un riferimento a una risorsa come `?logo=lolly/logo/primary` diventa un `{ id }` non risolto.
5. **Avvio del runtime.** `createRuntime(tool, host, initialValues)` costruisce il modello degli input dai dati del profilo, dai valori predefiniti e dal link, risolve i riferimenti alle risorse, carica gli hook e chiama `onInit`.
6. **Rendering.** La shell si iscrive al runtime, disegna i controlli dal modello degli input e scrive il risultato in `#tool-canvas`.
7. **Interazione.** La digitazione chiama `runtime.setInput`, che applica i vincoli, chiama `onInput`, compila di nuovo il modello e ridisegna.
8. **Esportazione.** **Scarica** chiama `runtime.export(node, format)`, e `host.export` della shell produce il file: un raster, un vettoriale dal DOM walker, un PDF, un documento o uno degli altri formati in `schemas/tool.schema.json`. Le unità fisiche vengono convertite per ogni formato. Metadati e Content Credentials vengono incorporati dove il formato li supporta. Gli strumenti sperimentali ricevono la filigrana dall'host, non dallo strumento. [Modelli e rendering](/info/tool-rendering.html) ed [Esporta un file](/info/exporting.html) descrivono l'esportazione.

![Il pannello di esportazione aperto da ?options: nome e formato del file, dimensioni e i pulsanti che scrivono il file](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Lo stesso ciclo di vita viene eseguito in Tauri e nella CLI con un DOM headless, dove l'output va in un file o su stdout.

<!--i:eti-stamp-->
## Licenze

Il codice, inclusi `engine/`, `shells/`, `services/`, `schemas/` e il generatore della documentazione, è sotto licenza MPL-2.0, in un unico repository pubblico, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). I testi della documentazione sono sotto licenza CC BY-SA 4.0. Ogni pacchetto di brand ha le proprie condizioni nel suo `NOTICE.md`: gli strumenti della community sono sotto licenza MPL-2.0, e il pacchetto privato di SUSE è proprietà di SUSE. [Informazioni](/info/about.html) contiene la nota completa sulle licenze.
