# Esporta un file

Premi **Esporta**, scegli un formato e premi **Scarica**. Lolly crea il file sul tuo dispositivo.

![Un poster con la mappa stradale di Brisbane nel colourway Beach, con il pannello di esportazione aperto accanto: nome del file, formato, dimensione e il colourway registrato](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Esporta in quattro passi

::: steps
- <!--i:eti-upload--> **Premi Esporta** È la metà sinistra del pulsante doppio **Esporta | Salva**. Su un telefono, è il pulsante **Esporta**.
- <!--i:eti-file--> **[Scegli un formato](#pick-a-format)** Il menu è accanto al nome del file.
- <!--i:eti-crop--> **[Imposta la dimensione](#size-and-print-units)** Usa i pixel per uno schermo e i millimetri per la stampa.
- <!--i:eti-download--> **Premi Scarica** Poi [trova il file](/info/find-your-work.html#find-a-file-you-downloaded) nei tuoi download.
:::

Apri uno di questi ed esportane una copia.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Scegli un formato

| Per | Scegli |
|---|---|
| Uno schermo, un messaggio o una slide | **PNG** |
| Una pagina, o qualsiasi cosa da stampare | **PDF** |
| Un logo che deve restare nitido a ogni dimensione | **SVG** |

::: figure exporting-format-chooser
I formati per ogni tipo di uso.
:::

::: details Tutti i formati e a cosa servono
- **PNG**, **JPG**: un'immagine per qualsiasi app. I file JPG sono più piccoli, e PNG non perde qualità
- **WebP**, **AVIF**: un'immagine più leggera per un sito web
- **SVG**: un logo o un disegno a qualsiasi dimensione. Un effetto che SVG non può disegnare entra come immagine
- **EMF**: un disegno per PowerPoint, Word o Google Drawings, con testo che puoi modificare
- **EPS**, **EPS (CMYK)**: un disegno per Illustrator o per una tipografia
- **DXF**: linee di taglio per una taglierina laser, un plotter per vinile o una macchina CNC
- **PDF**: una pagina che si stampa alla sua dimensione reale
- **Print PDF**, **Print TIFF**: file CMYK per la stampa professionale
- **PowerPoint**, **Word**, **OpenDocument**: slide e documenti che altre persone possono modificare
- **Penpot**, **InDesign IDML (static subset)**: un layout da aprire in Penpot o InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **WebP animato**: un'immagine in movimento senza audio
- **SVG animato**: un disegno in movimento che si ripete a qualsiasi dimensione (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: una timeline di Lolly Design per strumenti Lottie o Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: audio senza immagine
- **SRT**, **VTT**: sottotitoli per un lettore video
- **TTML**, **SCC**: [sottotitoli per la televisione](#broadcast-captions)
- **HTML**: un'email, una firma email, una pagina web o un'animazione da riprodurre in un browser
- **MD**, **TXT**: testo semplice
- **ICS**, **VCF**: un evento del calendario o un contatto
- **CSV**, **JSON**: dati da riutilizzare
- **SCORM (LMS)**: [un corso di formazione](#scorm-course-packages)
- **ICO**: una favicon o un'icona di app in più dimensioni
- **ZIP**: più file insieme, come un'[email con le sue immagini](/info/create/email.html)

[Tutti i formati che Lolly può aprire e creare](/info/formats.html) ha una scheda per ognuno.
:::

::: details Testo in un'altra lingua
Quando un font del tuo design system ha le lettere, SVG e PDF le disegnano come contorni. Quando nessun font le ha, Lolly usa un [font di riserva](/info/fallback-fonts.html), e il pannello di esportazione mostra quale.

Il testo che nessun font copre diventa un'immagine in un PDF, EPS o WMF, e quelle parole non si possono selezionare o cercare. In un SVG le parole restano testo vivo. Il pannello di esportazione elenca i sistemi di scrittura. Aggiungi un font con quelle lettere per tenere le parole come testo vettoriale.
:::

::: details Uno strumento dentro un design
Un riquadro immagine in Lolly Design può mostrare un altro strumento, come un grafico. Il grafico resta vettoriale in SVG e PDF e diventa pixel in PNG, JPG e WebP. I file HTML, Markdown e TXT lasciano fuori lo strumento incorporato.
:::

### Trasparenza

Spunta **Sfondo trasparente** nel pannello di esportazione. PNG, WebP, AVIF, SVG, APNG e WebP animato conservano la trasparenza, e GIF conserva un bordo netto. JPG e PDF hanno sempre uno sfondo.

<!--i:eti-crop-->
## Dimensioni e unità di stampa

Imposta larghezza, altezza e unità. In `mm`, `cm`, `in`, `pt` o `pc` imposti anche i **DPI**, che partono da 300. Questa è una pagina A4:

![La riga delle dimensioni impostata su 210 per 297 mm, con il campo DPI visibile perché l'unità è fisica](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Per un'immagine con più dettagli, usa larghezza e altezza maggiori o un valore DPI più alto.

::: details Cosa fa ogni formato con una dimensione di stampa
- **PDF:** una pagina esattamente di quella dimensione.
- **PNG, JPG, WebP e TIFF:** i pixel per quella dimensione ai DPI che imposti, con la risoluzione registrata nel file.
- **SVG:** l'unità di stampa, con un viewBox in pixel.

Uno strumento senza campi per la dimensione esporta alla propria dimensione in pixel.
:::

<!--i:eti-stamp-->
## Stampa

Per una stampante da ufficio serve un **PDF**. Per una tipografia serve un **Print PDF**, che è in CMYK. Spunta **Marks & bleed** per aggiungere abbondanza, crocini di taglio e una barra dei colori, e imposta l'abbondanza in millimetri.

::: details Profili di stampa, inchiostro nero e segni di stampa
**Profilo** imposta lo standard di stampa. Quello predefinito è **Coated FOGRA39**, e FOGRA51, SWOP e GRACoL sono nello stesso menu. Un colore del design system con i propri valori di inchiostro li conserva. Gli altri colori vengono convertiti con il profilo FOGRA39 di Lolly, o con il tuo profilo quando scegli la sua riga **Embed**. FOGRA51, SWOP e GRACoL usano una conversione standard.

Grigi e nero si stampano solo con la lastra del nero, quindi il testo piccolo viene pulito. Il testo nero va in sovrastampa sul colore sotto, quindi un piccolo spostamento in macchina non lascia un bordo bianco.

**Print TIFF** è in pixel CMYK, per una tipografia che chiede un TIFF. Print TIFF ed **EPS (CMYK)** usano lo stesso profilo di stampa.

**Dettagli del timbro** stampa nel margine la data, lo strumento e il tuo nome. Un nome in lettere che il font del margine non ha, come arabo o cinese, viene disegnato come immagine.
:::

::: details PDF con più pagine e dispense con note
Booklet e strumenti simili creano un PDF con una copertina, le pagine che servono al contenuto e un retro, in A4, US Letter o A5. Questi file sono RGB e non hanno crocini di taglio o abbondanza. In Lolly Design, spunta **Dispensa delle note** per avere una pagina verticale per ogni slide con le sue note del relatore.
:::

::: details Inchiostri piatti in quadricromia
Un design system può dare a un colore un inchiostro piatto, come un colore Pantone o HLC. Il **Print PDF** stampa quel colore con una lastra propria. In Lolly Demo, tutti i colori hanno un inchiostro piatto tranne Sugar, Daylight e Void.

Per un file in quadricromia, spunta **Stampa gli inchiostri piatti come quadricromia** nella scheda **Profilo**. Ogni inchiostro piatto si stampa allora con ciano, magenta, giallo e nero, usando i valori CMYK del design system. Un colore senza valori CMYK viene convertito con il profilo di stampa. La casella è disattivata per impostazione predefinita. Appare solo per **Print PDF**, e solo quando il design system ha un inchiostro piatto.

Una finitura, come lamina, rilievo, vernice selettiva o fustellatura, conserva la sua lastra anche con la casella spuntata.

**Print TIFF** ed **EPS (CMYK)** non hanno lastre per tinte piatte, quindi ogni inchiostro si stampa in quadricromia. In quei file una finitura si stampa come una forma nera, e la scheda **Prima di esportare** segnala un errore.

In un link, usa `_spots=process`. Dalla riga di comando, usa `--spots=process`. [Altro su _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Una finitura a partire dalla grafica
La scheda **Finitura** aggiunge al **Print PDF** una lastra per lamina, vernice UV selettiva, rilievo, incavo o soft touch. Scegli la finitura, poi tutta la grafica, le sue zone chiare, le sue zone scure o un colore. **Soglia** imposta la luminosità da cui parte la lastra, da 0 (nero) a 100 (bianco). Per un colore, una soglia più alta include più colori simili.

La grafica si stampa invariata e la lastra va in sovrastampa. Uno stampatore che non può usare la lastra vede al suo posto un nero pieno. La lastra arriva fino all'abbondanza, e lascia fuori le parti trasparenti della grafica. Quando nessuna parte della grafica corrisponde, il file non ha la lastra della finitura.

La scheda parte da **Nessuno**. Anche un design system può segnare un colore come finitura, e un file può avere entrambe. Lo strumento Finish Preview mostra una finitura su un'immagine prima che tu ordini la stampa.

In un link, usa `_finish=foil:dark:50`. [File pronti per la stampa](/info/url-export.html#print-ready-output) ha tutte le opzioni.
:::

::: details Controlli prima e dopo l'esportazione
**Prima di esportare** è una scheda in fondo al pannello. Mostra dimensione e abbondanza, copertura d'inchiostro, numero di lastre e numero di pagine. Non blocca mai un'esportazione. Lolly Design mostra sempre la scheda, con [controlli propri](/info/design.html#before-you-export). Per i controlli di stampa, attiva **Preflight di stampa** in **Impostazioni → Opzioni aggiuntive**. Il preflight è disattivato per impostazione predefinita, e un'installazione di Lolly Work può attivarlo per i suoi membri.

**Dopo l'esportazione**, Lolly legge il file finito e lo confronta con le tue scelte: formato, dimensione, durata, trasparenza, CMYK, HDR, Content Credentials e password. Il pannello elenca ogni differenza. La riga di comando scrive l'elenco completo con [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [conta le lastre e controlla un lavoro di stampa](/info/cli-automation.html#preflight-an-export-lolly-preflight) in un terminale.
:::

::: details Controlli di accessibilità dei PDF dalla riga di comando
Per un PDF, `--export-report` elenca anche 32 controlli di accessibilità. L'esito è superato, non superato, non applicabile o da verificare di persona. Sei controlli vanno sempre fatti da una persona: ordine di lettura, contrasto dei colori, lampeggiamenti, script, limiti di tempo e link ripetuti.

L'elenco non dimostra che un PDF rispetti PDF/UA o che si possa usare con le tecnologie assistive. Prova il file con un lettore di schermo. Un file che richiede una password è elencato come non controllato. Per controllare un PDF che hai ricevuto, rilascialo in [Lolly Verify](/#/verify).
:::

::: details Costo da un listino
Una scheda dei costi può calcolare il prezzo di un lavoro di stampa da un **listino**, un file JSON con i prezzi della tua tipografia. L'app non ha un pulsante per caricarne uno. Il listino arriva dal catalogo di un'installazione, o da un'estensione facoltativa attivata da chi ospita Lolly in proprio. Senza listino, non viene mostrato nessun prezzo. Dalla riga di comando, usa `--rate-card=<file.json>`.

Ogni riga è la tariffa della tua tipografia moltiplicata per una quantità contata da Lolly, come `4 plate × €35.00`. Il totale mostra chi ha emesso le tariffe e la loro data.

- Quando una riga non ha un prezzo, non c'è **nessun totale**.
- Quando una quantità è un massimo, il subtotale indica **fino a**.
- Quando le tariffe sono scadute, vedi solo le quantità finché non premi **Usa comunque queste tariffe**.
- Quando apri un **link**, i prezzi restano nascosti finché non li chiedi su quel dispositivo.

La scheda non fa parte del file, e solo la tua tipografia può fare un preventivo.
:::

<!--i:eti-pen-->
## File che restano modificabili altrove

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda e altri strumenti esportano in PowerPoint, con una slide per ogni pagina. Un collega può modificare testo e forme ed estrarre le immagini.

![Il pannello di esportazione con PowerPoint selezionato: una slide per pagina, testo e forme mantenuti modificabili](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Cosa resta modificabile in PowerPoint
- **Il testo** diventa caselle di testo con lo stesso font, dimensione, colore, peso e allineamento.
- **Loghi e icone** sono immagini SVG. In PowerPoint, scegli **Converti in forma** per modificarne una.
- **Le immagini** restano separate, a piena risoluzione. Un'immagine ritagliata conserva la parte nascosta. Un filtro o una fusione entra a far parte dell'immagine.
- **Sfondi, bordi e linee** diventano forme. Cerchi, ellissi e pillole di Lolly Design restano forme.

Il layout è approssimato. Un filtro complesso o una maschera diventa un'immagine. Tutte le slide prendono la dimensione della prima pagina.

Per portare una presentazione in Lolly, leggi [Rebrand di una presentazione](/info/rebrand.html) o [Importa un design](/info/design-import.html).
:::

::: details Penpot
La maggior parte degli strumenti che esportano SVG esporta anche un file **Penpot** (`.penpot`). In Penpot, scegli un progetto e **Importa**. Se connetti Penpot a Lolly, **Invia a Penpot** importa il file per te.

- Testo, forme, tracciati, gradienti e immagini restano modificabili.
- Un colore o un font del tuo design system è un token collegato. Cambia il token e cambiano tutte le forme che lo usano.
- Tutto il design è un componente nel pannello Assets.
- Un'illustrazione complessa o una tela live diventa un'immagine.

Ogni frame di Lolly Design diventa una tavola. Entrano anche i colori, gli stili di testo e i token del design system. Per riportare indietro un token modificato, importa il file in [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument e InDesign
**Lolly Doc Studio** esporta in **Word** (DOCX) e **OpenDocument** (ODT) con paragrafi e titoli che puoi modificare. Il file Word usa i font e il colore del testo del design system e la dimensione di pagina che scegli.

**Lolly Design** esporta in **InDesign IDML (static subset)**: testo, rettangoli, ovali e immagini PNG o JPEG, con una coppia di pagine per ogni tavola da disegno. In InDesign, controlla i collegamenti alle immagini, i font e gli a capo. Effetti, animazioni, testi composti e forme non supportate fermano l'esportazione, e un resoconto li elenca. Per la grafica finita, invia un PDF.
:::

::: details Timeline: dotLottie e Premiere
Da una timeline di Lolly Design, **dotLottie** crea un'animazione che puoi modificare negli strumenti Lottie. [Animazioni Lottie](/info/sequence-editor.html#lottie-animations) elenca cosa conserva il file. **Premiere XML + media** raccoglie le clip e i loro media originali per Premiere. Leggi [Scambio XML con Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (pacchetti di corsi)
Attiva **Formazione e corsi** in **Impostazioni → Opzioni aggiuntive**. Poi scegli **Esporta corso** in uno strumento, o in Progetti per una cartella o una selezione. In Lolly Design, scegli **SCORM (LMS)** e premi **Scarica**.

1. Controlla i contenuti e l'ordine.
2. Per ogni fonte scegli pagine fisse, video, audio o un download, e aggiungi il testo delle lezioni e le descrizioni.
3. Guarda l'anteprima del corso.
4. Scegli Website, SCORM 1.2, SCORM 2004 4th Edition o una destinazione xAPI sperimentale, e scarica lo ZIP.

Chi segue il corso deve confermare ogni lezione obbligatoria e scegliere Finish. Per il pacchetto non serve un account Lolly. Metti uno ZIP di tipo Website su un hosting web, o importa uno ZIP per LMS così com'è, e provalo lì prima di condividere il corso. [Crea un corso](/info/training-creators.html) ha la guida completa.
:::

### DXF (file di taglio)

Taglierine laser, plotter per vinile e macchine CNC leggono il DXF. Un design di Street Map è fatto solo di tratti, quindi ogni strada diventa un tracciato di taglio.

::: showcase
![Un rendering Street Map di Parigi a inchiostro su fondo crema - pura grafica al tratto, quindi ogni tratto si conserva nel passaggio a una macchina da taglio](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Parigi in sette tracciati di taglio.
:::

::: details Cosa lascia fuori un file DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map e Wordmark esportano DXF nel formato AutoCAD R12, con contorni in millimetri. Il testo diventa contorni. Ogni colore diventa il più vicino dell'AutoCAD Color Index, che spesso decide l'operazione della taglierina.

Una foto o una zona con un filtro non ha un tracciato di taglio, quindi l'esportazione la lascia fuori e ti avvisa. Usa SVG o PDF per conservare le immagini. Il testo che nessun font copre, nemmeno un [font di riserva](/info/fallback-fonts.html), ferma l'esportazione con un messaggio che riporta quel testo.
:::

<!--i:eti-film-->
## Movimento e suono

### Video

Scegli **MP4** o **WebM**, poi imposta la **Durata**. **Inizia dopo** aspetta un momento prima di registrare, così font e animazioni si assestano.

![Le impostazioni dei tempi per un'esportazione animata: Start after, Duration, Motion blur con il suo Shutter angle e Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Per una presentazione, apri il menu Presenta in Lolly Design e scegli **Esporta slide come video**.

::: details Qualità, codec, sottotitoli e musica
- **Qualità** ha File più piccolo, Bilanciato e Qualità migliore. **Avanzate** ha **Codec**, **Frame rate**, **Modalità tasso** e **Codificatore**.
- **Motion blur** (Disattivato, Qualità bozza, Standard o Alto) sfoca i movimenti veloci e rende l'esportazione più lenta. **Angolo di otturazione** decide quanto.
- **Registra dal vivo** registra l'anteprima sullo schermo in tempo reale, se il browser lo permette.
- **Sottotitoli** aggiunge una **Traccia incorporata**, o dei file **Sidecar .vtt + .srt** accanto al video.
- **Audio track** aggiunge una musica che si ripete o si ferma con la clip, con dissolvenze e un livello. **Duck to** abbassa la musica mentre la clip ha un suono.
- **Le slide** durano ognuna il proprio tempo, o la **Durata** quando non ne hanno uno. La transizione tra le slide si riproduce come una dissolvenza.

Quando un browser non può creare MP4 o WebM, un link che chiede uno dei due ti dà l'altro. Quando una registrazione lunga perde fotogrammi o durata, il pannello di esportazione mostra la differenza. In un link, usa `vq`, `codec`, `fps`, `seconds` e `wait` ([Parametri URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Un'animazione da riprodurre in un browser
**HTML**, da un documento Lolly Design con una timeline o da Snippet, è un solo file con i controlli per riprodurre, spostarsi e regolare l'audio. Font, immagini e audio sono all'interno, e il file funziona offline. Un filmato con delle scene ha anche un menu. Una sequenza con una clip video, Lottie o 3D non si può ancora esportare in HTML, quindi esporta un video.
:::

::: details Immagini fisse da una composizione con timeline
Un'immagine fissa da una timeline di [Sequence](/info/sequence-editor.html) è il fotogramma sotto l'indicatore di riproduzione. Sposta l'indicatore sul momento che vuoi, poi esporta.

Per più immagini fisse, imposta **Fotogrammi** accanto alla dimensione, fino a 64. Lolly divide la sequenza in parti uguali e prende il centro di ognuna.

::: figure exporting-contact-sheet
Quattro fotogrammi da una sola sequenza.
:::

PNG, JPG, WebP e SVG arrivano in uno ZIP: `<name>-01.png`, `-02.png` e così via. Il PDF ha una pagina per ogni immagine fissa. In un link, usa [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Sottotitoli per la televisione
Sottotitoli esporta anche **TTML** e **SCC**, con le stesse parole e gli stessi tempi dei file SRT e VTT.

- **TTML** è il profilo di testo IMSC1.1 con una sola regione in basso al centro. Non ha colore, font o posizione per ogni sottotitolo.
- **SCC** ha sottotitoli CEA-608 pop-on sul canale 1, a 29,97 fotogrammi al secondo con timecode drop-frame. Ogni sottotitolo va a capo a 32 colonne e ha al massimo 15 righe. Un carattere fuori dai set CEA-608 ferma l'esportazione, e il messaggio mostra il carattere. Un sottotitolo che non può caricarsi in tempo parte qualche fotogramma in ritardo.

Lolly non scrive sottotitoli roll-up o paint-on. SCC non è stato verificato in uno strumento per la televisione o su un decoder hardware, quindi prova prima un file nel tuo sistema.
:::

### Immagini animate

**GIF** si riproduce ovunque ed è adatto a chat ed email, ma ha pochi colori. **APNG** e **WebP animato** hanno il colore pieno e la trasparenza. Nessuno di questi ha l'audio.

### Audio

Lolly Audiogram registra la tua voce, o prende una clip che aggiungi, e salva in **MP3**, **WAV**, **M4A** o **Opus**. Se tagli un WAV non compresso senza cambiare il volume e senza dissolvenze, restano i campioni originali.

<!--i:eti-copy-->
## Più file alla volta

| Hai | Usa |
|---|---|
| Una tabella con una riga per ogni file | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crea uno ZIP di file finiti |
| Lavoro salvato in Progetti | **Renderizza selezione** o **Renderizza cartella** |
| Una sola modifica per più design | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) li apre uno accanto all'altro |

::: details Strumenti con più pagine
Booklet, Print Sheet, Lolly Doc Studio e Lolly Markdown Slides esportano PNG, JPG, WebP e SVG con un file per ogni pagina, in uno ZIP. Print Sheet conserva il foglio intero e i suoi segni di taglio ai DPI che imposti. Battlecards, nella cartella open source `community`, trasforma ogni riga di una tabella in una pagina di un solo PDF.
:::

<!--i:eti-palette-->
## Colore e HDR

I file per lo schermo usano sRGB e quelli per la stampa usano CMYK. La scheda **HDR** rende più luminosi i colori del tuo brand e il testo bianco su uno schermo HDR, e le zone scure restano scure. È disattivata per impostazione predefinita.

::: details HDR (colori luminosi)
La scheda appare per PNG, JPG, AVIF, TIFF, MP4 e WebM. Ha quattro cursori: **Bianco** (il punto più luminoso, da 400 a 2000 nit), **Reach** (fin dove arriva il bagliore nei toni), **Dark lift** (`0` tiene scuri gli scuri) e **Focus** (la ricchezza dei colori).

Vedi il bagliore in Anteprima, Visualizzazione rapida e Safari sui dispositivi Apple, o in Chrome su un monitor HDR. Su uno schermo SDR il file ha un aspetto normale.

::: warning Molte piattaforme rimuovono l'HDR
Una piattaforma che salva una nuova copia del tuo file può rendere l'immagine scura o slavata. Usa l'HDR dove controlli lo schermo o il sito.
:::

In un link, usa `hdr=1`, o `hdr=1600-60-0-50` per Bianco, Reach, Dark lift e Focus. Dalla [riga di comando](/info/cli.html), `--hdr=1` funziona per PNG e JPG. Per conservare gli originali HDR mentre li modifichi, leggi [Colore esteso e modifica HDR](/info/hdr-editing.html). [Altro su hdr](/info/url-parameters.html#more-on-hdr) elenca cosa contiene ogni file.
:::

::: details Profili colore
- **PNG e JPG:** sRGB, con un profilo incorporato.
- **TIFF:** sRGB non compresso.
- **Print PDF:** CMYK, con lo standard di stampa nell'intento di output.
- **Print TIFF:** pixel CMYK, con lo standard di stampa nei metadati e senza profilo incorporato.
- **SVG:** sRGB.
- **EMF ed EPS:** RGB del dispositivo. **EPS (CMYK)** è CMYK del dispositivo.
- **DXF:** l'AutoCAD Color Index.

Per entrambi i formati TIFF serve un computer, perché il browser di un telefono non può mostrarli.

SVG, EPS e DXF trasformano il testo in contorni. EMF conserva il testo che Office e Google Slides possono modificare, a meno che tu non spunti **Font in contorno**. In un PDF vettoriale, il testo convertito in contorni si può ancora cercare e copiare. In un link, scegli con [`_text`](/info/url-parameters.html#the-file). [Il colore nel motore](/info/colour-engine.html) spiega come Lolly lavora con il colore.
:::

::: details PDF/X-4 e il tuo profilo di stampa
Per un Print PDF conforme a PDF/X-4, carica un tuo profilo CMYK e scegli la sua riga **Embed** nella scheda **Profilo**. Il profilo FOGRA39 integrato converte i colori ma non viene incorporato, perché è di una versione più recente di quella ammessa da PDF/X-4. Anche una grafica RGB che non è stato possibile convertire, **Dettagli del timbro** o una password **Strong** impediscono di dichiarare PDF/X-4. [Quando un Print PDF dichiara PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) ha i dettagli.
:::

<!--i:eti-badge-check-->
## Cosa viene registrato nel file

Lolly aggiunge al file delle informazioni su come è stato creato. Apri **Dichiarazioni sul contenuto** nel pannello di esportazione per vederle, e togli la spunta a quelle che non vuoi.

::: figure exporting-what-travels
Ogni informazione, il suo valore predefinito e il suo parametro nel link.
:::

::: details Scegliere una licenza per il tuo lavoro
**Licenza** parte da *Nessuna (tutti i diritti riservati)*. Puoi scegliere CC0 1.0, il Public Domain Mark 1.0 o una licenza Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND o BY-NC-ND). Il nome della licenza e un link al suo testo vanno nei metadati del file e nella sua Content Credential. Lolly non controlla le condizioni e non le fa rispettare. La scelta viene salvata con il documento. In un link, usa `licence=`. Lo strumento Claim ha un proprio campo per la licenza.
:::

::: details Provenienza e filigrana
**Metadati.** Dove il formato ha i campi, il file contiene il software, la fonte, il nome dello strumento e la tua riga di credito. Non viene caricato nulla.

**Timbro DRAFT.** Uno strumento sperimentale stampa un timbro visibile. Togli la spunta a **Include DRAFT stamp** per lasciarlo fuori.

**Lolly Imprint.** Questa filigrana invisibile è attiva per impostazione predefinita in PNG, JPG, JPEG XL, WebP, AVIF, TIFF e BMP, e nelle immagini che Lolly disegna in un file PDF o PowerPoint. Non viene mai aggiunta a un'immagine tua. Resiste a una nuova compressione, quindi [Lolly Verify](/#/verify) può ancora riconoscere una copia. È un indizio e non dimostra da dove viene un'immagine. Non contiene dati personali. Togli la spunta a **Lolly Imprint**, o usa `imprint=0`. Non è stato misurato se resiste in un AVIF ricodificato. [Come funziona Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Credenziale durevole.** Questa seconda filigrana usa il formato TrustMark, che altri strumenti possono leggere. È disattivata per impostazione predefinita, perché scarica un modello una volta e rende più lenta ogni esportazione. Funziona per PNG, JPG, WebP, AVIF e TIFF nell'app web. In un link, usa `durable=1`.
:::

::: details I dati sul design system
Il file registra il design system, la sua versione pubblicata e il [colourway](/info/colourways.html), per esempio *Registra: Acme · Colourway: Beach*. La scheda **Sistema di design** in **Dichiarazioni sul contenuto** mostra le parole esatte prima dell'esportazione, e Lolly Design le elenca sotto *Incorporato negli export*. Togli la spunta alla scheda per lasciare fuori questi dati. Il nome di un design system può essere quello di un cliente, quindi leggi prima quelle parole.

Anche la descrizione contiene il colourway: *“Made with https://lolly.tools : Chart (Beach colourway)”*. La scelta tra chiaro e scuro non viene registrata.

[Lolly Verify](/#/verify) mostra questi dati come **Sistema di design**. *Ricrea con queste impostazioni* apre di nuovo lo strumento con la stessa versione e lo stesso colourway. Se questo dispositivo non ha quel design system, lo strumento si apre con quello attivo.

Questi casi lasciano fuori i dati: Lolly Batch, una cartella esportata da Progetti e una collezione 3D, e nell'app per terminale un batch CSV, un'esportazione di Progetti e la vista che renderizza tutto. Per registrare il design system, esporta un solo file dallo strumento.

In un link, usa `_madewith=0` per lasciare fuori i dati. Dalla riga di comando, usa `--no-madewith`. Per il server MCP, usa `madeWith: false`.
:::

::: details Skill del brand, pagine del brand e aziende partner nei dati
**Skill del brand.** Quando un agente elenca le [skill del brand](/info/brand-skills.html) che ha seguito, i dati le riportano una per una con la loro revisione, per esempio *Guidato da: acme-brand 1.0*. Lolly non confronta la creazione con una skill. L'elenco viene solo dall'argomento `brandSkills` del [server MCP](/info/mcp.html), quindi un lavoro creato nell'app non ne ha. Il testo di una skill interna non viene mai registrato. Un PDF o un JPEG del server MCP conserva l'elenco solo nella sua Content Credential, quindi per quei file passa `c2pa`.

**Pagina del brand.** Chi pubblica un design system può aggiungere ai dati l'indirizzo della sua [pagina del brand](/info/brand-page.html#lead-back-from-your-files). L'impostazione è disattivata per impostazione predefinita, e resta disattivata in un design system copiato o importato. Un design system gestito conserva l'indirizzo impostato da chi lo gestisce.

**Azienda partner.** Un lavoro di un programma per i partner di Lolly Work registra l'azienda, il programma e la revisione dei dati dell'azienda, per esempio *Partner: Northwind IT (Resellers, EMEA)*, e la revisione del suo kit per i partner. Non registra persone, contatti, indirizzi o valute. Leggi [I dati sul partner nei file](/info/manage/partner-programmes.html#the-partner-record-in-files).

Togli la spunta alla scheda **Sistema di design** per lasciare fuori tutto questo.
:::

::: details Dove ogni formato conserva i dati sul design system
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` e `brandPage` nell'asserzione `tools.lolly.export`.
- **PNG, JPEG, WebP e JXL:** gli stessi valori come proprietà `lolly:` nel pacchetto XMP, nello spazio dei nomi `https://lolly.tools/ns/export/1.0/`.
- **SVG:** le stesse proprietà `lolly:` nel blocco `<metadata>`.
- **PDF:** parole chiave, come *Design system: Acme* e *Colourway: Beach*.

HTML, Markdown e CSS conservano i dati solo nella loro Content Credential. CSV, JSON, file di calendario, EPS, EMF, DXF e BMP non possono conservarli, quindi la scheda non appare. Un PNG disegnato dalla riga di comando senza un browser conserva i dati solo nella sua credenziale.
:::

::: details Content Credentials (C2PA)
Una Content Credential è un documento [C2PA](https://c2pa.org) firmato che dice con cosa e quando è stato creato il file. Una modifica successiva al file si vede, perché la firma non corrisponde più. La scheda **C2PA** è spuntata per quasi tutti gli strumenti. Togli la spunta alla scheda, o usa `c2pa=off` in un link, per lasciare fuori la credenziale. Un SVG perde allora anche la credenziale di qualsiasi opera al suo interno. Lolly firma sul tuo dispositivo, e la chiave non lascia mai il dispositivo.

**Formati.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus e FLAC, e ognuno di questi dentro uno ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, i formati Office e gli altri formati di testo e di dati non possono averne una. Solo Lolly Verify può leggere la credenziale nei file WebM, OGG e Opus. Per altri lettori, un file SVGZ va prima decompresso.

**Cosa registra una credenziale**

- Lo strumento, l'app e l'ora, e quale renderer ha disegnato una pagina di Lolly Design.
- Il [design system e il colourway](#the-design-system-record).
- Le tue impostazioni. Scelte dei menu, numeri, interruttori e colori sono registrati così come sono. Titoli, nomi, note, link e date che scrivi sono registrati solo come impronte digitali, quindi nessuno può leggere le parole nel file.
- Il tuo nome e la tua email come autore, solo quando **Usa i miei dati per creare** è attivo in **Impostazioni → Preferenze → I tuoi dati**.
- Le immagini sulla pagina che hanno una propria credenziale, e qualsiasi origine AI registrata al loro interno. Per Darkroom, Filter e Lolly Asset Export, l'immagine viene registrata come originale.
- Le [opere con crediti](#source-credits), come le emoji, e i [brani salvati](/info/generated-music.html#what-a-track-records) in un'esportazione video o audio. L'autore di un brano viene registrato solo quando **Usa i miei dati per creare** è attivo.
- Per una clip tagliata da [una registrazione](/info/batch.html#start-from-a-recording): il nome del file e l'impronta della registrazione, e l'inizio e la fine del taglio. Le parole, chi parla e la cartella restano fuori.
- [Un'approvazione](/info/work-approvals.html#review-an-exported-file) di Lolly Work, quando ne è stata registrata una: il suo ID, la data e l'impronta del file esaminato. Non contiene nomi, email o commenti.
- Per un file creato da un'[intenzione](/info/visual-intent.html#what-goes-in-the-file): lo scopo, lo strumento e la lingua. La richiesta è un'impronta, a meno che la persona o l'agente che avvia il rendering non chieda di registrare le parole.

**Cosa vedono gli altri.** Le app Adobe, `c2patool` e contentcredentials.org/verify possono leggere la credenziale. Mostrano il firmatario come *non verificato*, perché la chiave è stata creata sul tuo dispositivo. Per firmare con un'[identità verificata](/info/content-credentials-identity.html), registrati in **Impostazioni → Preferenze → Content Credentials**.

Per controllare un file, rilascialo su [Lolly Verify](/#/verify) o esegui `lolly validate <file>`. Un PDF con una password non può avere una credenziale. Le utility che modificano un file tuo non aggiungono nessuna credenziale.
:::

::: details Crediti delle fonti
Quando un design usa l'opera di qualcun altro, come un set di emoji, la credenziale registra l'opera, il suo autore, la licenza e cosa è cambiato. La riga **Crediti delle fonti** in **Dichiarazioni sul contenuto** mostra cosa chiede ogni fonte prima che tu scarichi. Dopo il download, Lolly legge il file per confermare i crediti. Quando una licenza ti dà una scelta, una scheda mostra le opzioni. Lolly non blocca mai il download. In uno strumento disegnato come un solo SVG, le emoji vengono dal tuo dispositivo e non hanno crediti. [Diritti creativi e crediti](/info/creative-rights.html) elenca le licenze.
:::

<!--i:eti-lock-->
## Protezione con password

Per un PDF o uno ZIP, apri **Password** in **Dichiarazioni sul contenuto** e scrivi una password. Per un file riservato, scegli **Strong: Encrypted AES-256**. **Weak: Simple Password** ferma solo chi apre il file per caso.

::: details Cosa protegge ogni blocco
- **PDF debole:** RC4 a 40 bit, per un PDF RGB senza segni di stampa o abbondanza. La password deve essere in semplice ASCII, e contano solo i primi 32 caratteri.
- **PDF forte:** AES-256 (PDF 2.0), per qualsiasi PDF, compresi i Print PDF e i PDF in uno ZIP di Batch. Un Print PDF conserva CMYK, segni e intento di output, ma non può dichiarare PDF/X-4.
- **ZIP:** un'esportazione ZIP, una cartella di Progetti o un batch. La password blocca ogni file all'interno, con ZipCrypto (Weak) o AES-256 (Strong). Anche un PDF all'interno viene bloccato con AES-256.

Una password vuota significa nessun blocco. Lolly non scrive mai in un link una password che hai digitato. Un link con `?password=` funziona una volta, e Lolly rimuove la password dall'indirizzo ([altro su password](/info/url-parameters.html#more-on-password)).

Per mettere una password su un link di condivisione, leggi [Condividere un link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copia, condividi o invia

- <!--i:photos--> **Copia** mette il file negli appunti. Se un browser non può copiare le immagini, Lolly scarica il file.
- <!--i:folder--> **Keep editable** salva il design in Progetti, così puoi cambiarlo più avanti.
- <!--i:link--> **Condividi** crea [un link o un file .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Invia a** mette il file in un servizio che hai connesso, come Google Drive.
- <!--i:layers--> **More ways to save and reuse** ha **Save to Projects folder…**, **Save output to Assets** e **Make many versions**.

::: details Link di condivisione da Google Drive, Nextcloud, S3, Dropbox e OneDrive
Dopo che hai inviato un file, **Crea un link di condivisione** crea un link in quel servizio senza caricarlo una seconda volta. **Condividi tramite il tuo cloud**, nella finestra di condivisione, invia un file `.lolly` e ne crea il link in una volta sola. Il pannello mostra chi può aprire il link e quando scade.

Per interrompere la condivisione, apri **Link che hai condiviso** nella finestra di condivisione. Un link di Nextcloud può avere una password e una data di scadenza. Un link S3 dura da 1 a 7 giorni, e non puoi fermarlo prima. Lolly non conserva su un server nessuna copia del file o del tuo accesso. [Privacy](/info/privacy.html#every-network-request-the-app-can-make) elenca cosa riceve ogni servizio.
:::

::: details Approvazioni e consegna con Lolly Work (facoltativo)
Un'[organizzazione che usa Lolly Work](/info/organisation.html) può scegliere quali formati e impostazioni vedono i suoi membri. Dove un file richiede un'approvazione, **Richiedi approvazione** sostituisce **Scarica**.

Lolly Work può anche consegnare un file a destinazioni S3, WebDAV e HTTP, con passaggi di approvazione, ricevute e un registro di audit. Quella consegna invia il file al servizio dell'organizzazione. Un normale download resta sul tuo dispositivo. Chi gestisce un'istanza può leggere la [guida alla consegna](/info/work-delivery.html) e [Batch e automazione della CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details ID dei formati per i link e la CLI
In un link, usa `format=png`. Dalla [riga di comando](/info/cli.html), usa `--export=png`. [Link che fanno qualcosa all'apertura](/info/url-export.html#every-format-value) elenca tutti i valori. La riga di comando accetta anche `svgz`, `wmf`, `bmp`, `aac`, `ogg` e `flac`, e i formati di pacchetto `rpm` e `tar.gz` mettono il file in un pacchetto Linux.
:::
