# Lolly Design System Setup

<a id="design-system-setup"></a>

Aggiungi logo, colori e font, e ogni strumento di Lolly li usa. [Apri Design System Setup](/#/start).

![L'ambiente Colori su Lolly Demo: la palette a sinistra e un poster in quei colori a destra](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Parti da una scelta utile

::: steps
- <!--i:eti-image--> **[Aggiungi un logo](#logos)** Lolly elenca i suoi colori e tu scegli quello principale.
- <!--i:eti-palette--> **[Aggiungi i tuoi colori](#the-first-colour)** Incollali, sceglili o prendili da un'immagine.
- <!--i:eti-type--> **[Scegli un carattere](#type)** Usa un Google Font o un tuo file font.
- <!--i:eti-download--> **[Esporta](#move-a-brand-between-devices)** Salva tutto il design system in un solo file.
:::

Ogni passo è facoltativo, in qualsiasi ordine. [Prova una card](/#/tool/card) per vedere le tue impostazioni in un design. Se hai già un manuale del brand, parti da [Dal manuale del brand al design system](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Loghi

Rilascia i file del tuo logo nell'ambiente **Loghi**. Lolly suggerisce uno slot per ogni file. Premi **Posiziona** per confermare.

Ci sono otto slot facoltativi: orizzontale e verticale, ognuno in versione primaria, negativa, mono e mono negativa. Quando Lolly chiede **Qual è il colore principale?**, scegline uno e premi **Usa questi colori**.

::: details Crea un logo da un nome
Apri [Wordmark](/t/wordmark) e scrivi il nome. Compone la parola nel font del tuo design system ed esporta un SVG con le lettere come tracciati. Poi trascina il file nell'ambiente **Loghi**.
:::

::: details File del logo, margini e altri loghi
- **Tipi di file.** Uno slot accetta SVG, PNG, JPEG o WebP. Un SVG dà i colori esatti. Gli altri tipi danno i colori che coprono gran parte del logo.
- **Un altro slot.** Premi **Cambia slot** per vedere tutti e otto. **Sostituisci** cambia il logo in uno slot pieno.
- **Margini larghi.** Lolly propone di ridurli. Premi Esc per tenere l'originale.
- **Versioni mancanti.** Lolly può creare una versione mono o negativa per uno slot vuoto. La proposta è segnata *Generato*.
- **Segni personalizzati** è per un'icona, uno stemma o una favicon.
- **Un'altra serie di loghi.** Premi **+ Aggiungi un altro logo** per un sotto-brand, un prodotto o un evento. [Architetture di brand](/info/brand-architectures.html) mostra quando usarla.
- **Colori dal logo.** Il colore principale diventa il tuo primario. Un neutro scuro diventa il colore del testo. **Non ora** lascia i colori nel **Vassoio**. In una nuova installazione Lolly applica subito il colore più probabile e offre **Annulla**.
:::

<!--i:eti-palette-->
## Colori

### Il primo colore

Usa il campo in cima all'ambiente **Colori**.

- **Incolla** un valore hex, `rgb()` o `oklch()`, il nome di un colore o un elenco intero, poi premi **Aggiungi**.
- **Scegli un colore** con il campione, o dallo schermo se il tuo browser ha un contagocce.
- **Rilascia un'immagine** per prenderne i colori. L'immagine resta su questo dispositivo.

Il primo colore diventa il **primario**.

### Ruoli dei colori: come si chiamano i colori

Un ruolo è il compito di un colore, detto con parole tue. In **Ruoli dei colori**, dai un nome al ruolo, scegli un colore chiaro e uno scuro, poi scegli per cosa lo usano gli strumenti.

![La tabella Ruoli dei colori di un brand tessile inventato: Main, Accent, Supporting e Tertiary, ognuno con un colore chiaro, uno scuro e il suo utilizzo](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly lo legge come | Si usa per |
|---|---|
| **Colore principale** | Forme grandi e pulsanti |
| **Colore del partner** | Il secondo colore di una creazione |
| **Sfondo** | Dietro a tutto il resto |
| **Testo** | Titoli e testo corrente |
| **Testo discreto** | Didascalie e testi piccoli |
| **Filetti** | Linee, bordi e divisori |
| **Solo per nome** | Nulla, finché qualcuno non sceglie il ruolo in un campo colore |

Un design system può avere più colori principali. [Aggiungi colourway a un design system](/info/colourways.html#add-colourways-to-a-design-system) spiega come fare.

::: details Modificare i ruoli e controllare il contrasto
- **Aggiungere.** **+ Aggiungi un ruolo** suggerisce **Primary, Secondary** o **Main, Accent, Supporting, Tertiary**. Puoi scrivere altre parole.
- **Utilizzi.** Ogni utilizzo appartiene a un solo ruolo. Se scegli un utilizzo che ha un altro ruolo, passa a questo. Lolly non deduce un utilizzo dalla parola. Un utilizzo senza ruolo conserva il colore del design system ed è elencato sotto la tabella.
- **Colori.** Premi un valore per cambiare quell'aspetto nel colourway scelto. **Come chiaro** copia il colore chiaro in quello scuro. **Copiato** segna un colore che nessuno ha ancora scelto. **Mantieni questo colore** conferma la scelta.
- **Contrasto.** Il campione **Aa** mostra il colore del testo scelto da Lolly, con **Il testo si legge bene**, **Solo testo grande** o **Difficile da leggere come testo**. La valutazione riguarda solo il testo. Il suggerimento mostra i valori APCA e WCAG.
- **Colore del testo dal file.** **Colore del testo proprio** segna un valore il cui file indica il colore del testo. Lolly conserva quel colore.
- **Rinominare.** Cambia solo la parola. Le creazioni che usano il ruolo continuano a funzionare.
- **Riordinare.** Trascina la maniglia, o porta il focus sulla maniglia, premi Spazio, usa i tasti freccia e premi di nuovo Spazio.
- **Rimuovere.** Lolly elenca ciò che usa il ruolo. **Rimuovi e mantieni quei colori** lascia come sono i colori degli strumenti. Un ruolo resta finché lo usa una regola interna, un gruppo delle guide, un campo di uno strumento o un token. Lolly non può vedere un ruolo usato per nome in un documento Lolly Design salvato. Il documento segnala allora il colore come non risolto.
:::

::: details Dove appaiono i ruoli in strumenti, grafici e file
- **Campi colore.** Ogni campo colore elenca prima i ruoli. Un ruolo che scegli segue il colourway. **Aa** accanto a un ruolo ne prende il colore del testo. Il resto è sotto **Altri colori**.
- **Grafici.** In Lolly Chart, la palette **Design system - colour roles first** usa i ruoli nel tuo ordine. Lascia fuori i ruoli letti come sfondo, testo, testo discreto o filetti.
- **Nuove creazioni.** **Tools start on** imposta il trattamento dei colori di una nuova creazione: **Brand tint**, **Colore principale**, **Inchiostro** o **Superficie**. **Each tool's own choice** è il valore predefinito. Il lavoro salvato non cambia. L'impostazione è `toolDefaults` nel [file dei token](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenti.** Gli agenti leggono le parole nel brief di design, in `lolly://tokens` e nel file `AGENTS.md` di una pagina del brand. Lolly dà loro le parole come dati, mai come istruzioni.
- **Terminale e altri file.** `lolly system status` elenca i ruoli. [Ruoli dei colori in altri formati](/info/design-tokens.html#colour-roles-in-other-formats) mostra cosa conserva ogni formato.
:::

::: details Ruoli in un file di token scritto a mano
I colori senza ruolo sono elencati sotto **In questo file, ancora senza ruolo**. Scrivi una parola e premi **Crea un ruolo**. Anche senza un ruolo funzionano per nome.

Un token con una cifra nel nome non può essere un ruolo. Quando un dato nel file non è valido, la tabella non ha controlli e mostra il motivo.
:::

::: details Tutti i colori che uno strumento legge
Uno strumento può usare sette colori: **Primario**, **Secondaria**, **Superficie**, **Testo**, **Attenuato**, **Bordo** e **Su primario**. Puoi lasciarne vuoto qualsiasi. Un colore non impostato usa quello iniziale o indica **↳ segue Primario**.

**Su primario** è il colore del testo sul tuo primario. Lo calcola Lolly, quindi non c'è un selettore. **Chiaro** e **Scuro** cambiano l'aspetto che vedi.

In un sistema con i colourway, imposta il primario, il secondario e la superficie colorata di ogni colourway nell'editor dei campioni.

Anche il colore di accento dell'app viene dal tuo design system. Per tenere l'app neutra, disattiva **L'interfaccia segue il design system** in **Impostazioni → Aspetto**. Strumenti ed esportazioni usano comunque il design system.
:::

### Trova altri colori

| Apri | Cosa succede |
|---|---|
| **Esplora sfumature e armonie** | Suggerisce sfumature e colori affini. Premi una sfumatura per aggiungere solo quella. |
| **Trova colori corrispondenti** | Suggerisce colori che stanno bene con il tuo primario, ognuno con **+ Aggiungi**. |
| **Ricostruisci l'intera palette…** | Sostituisce la palette a partire da un solo colore, dopo che hai rivisto le modifiche. |

::: details Ricostruire l'intera palette
Premi **Anteprima della ricostruzione completa**. La revisione conta i ruoli, i colori, le curve delle tonalità e i blocchi di stampa che restano e quelli che cambiano. **Applica la palette ricostruita** esegue la modifica, e il pulsante **Annulla** della revisione lascia tutto com'era. Dopo la modifica, **Annulla** nell'avviso ripristina l'intero sistema.

In un sistema con i colourway, quello predefinito segue il nuovo colore. Gli altri conservano colori, nomi, ordine e impostazioni. Se Lolly non può modificare il modo in cui un sistema salva i suoi colourway, la scheda spiega il motivo e non cambia nulla.
:::

::: details Curve delle tonalità, contrasto e impostazioni di stampa
- **Esplora sfumature e armonie.** Scegli un **Colore di partenza**, uno **Schema** e da 3 a 20 **Sfumature**. **Regolazione fine** imposta intensità e contrasto.
- **Trova colori corrispondenti.** Scegli complementari, adiacenti, triade, tetrade o analoghi. Gli analoghi prendono da 2 a 5 **Accenti** e un **Angolo** da 10° a 45°.
- **Curve delle tonalità.** Cambia luminosità, croma e tinta lungo una serie di sfumature.
- **Contrasto.** **Blocco contrasto** regola le sfumature in base a obiettivi APCA su uno sfondo che scegli. **Ruota tonalità** ruota tutta la serie.
- **Stampa.** Tieni l'inchiostro automatico per il primario, o imposta una combinazione CMYK o un inchiostro piatto.

Per creare un link a una sezione, aggiungi la sua chiave a `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` o `chart`.
:::

### La palette e ogni campione

Fai clic su un campione per cambiarne nome, colore, ruolo o inchiostri di stampa. **Grafico dei colori** mostra la palette su una ruota. Trascina un punto per cambiare un colore. Fai clic su uno spazio vuoto per aggiungerne uno.

![La ruota dei colori con un punto per ogni colore della palette e i grigi lungo il lato](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Impostazioni del campione e inchiostri di stampa
- **Colore.** Usa i cursori OKLCH, **Hex**, **HSL**, **RGB** o **CMYK**. Qui CMYK converte solo in un colore per lo schermo.
- **Salvato come** decide come viene salvato il colore: **LCH** (il valore predefinito, che include i colori ad ampia gamma), Hex, RGB o HSL.
- **Usa come** dà un ruolo al campione. Premi di nuovo il ruolo per rimuoverlo.
- **Sostituti di stampa** imposta valori **CMYK** esatti o un **Colore a tinta piatta**. Una tinta piatta ha un **Nome** come `PANTONE 186 C`, un **Book** facoltativo (la mazzetta di colori) e una **Finitura** per lamina, rilievo, incavo, vernice selettiva, soft touch, fustellatura, cordonatura o perforazione. Li usano le esportazioni CMYK in PDF e TIFF. Leggi [Profili colore](/info/exporting.html#colour-profiles) e [Inchiostri piatti in quadricromia](/info/exporting.html#spot-inks-as-process).
- **In altri spazi** imposta un valore separato per uno spazio colore. In esportazione, il tuo valore sostituisce quello calcolato.
- **Gamut**, nel grafico dei colori, mostra dove finisce ciò che uno schermo può mostrare.
- **Eliminare.** Un colore che hai aggiunto viene rimosso. Una sfumatura generata o un colore con un ruolo viene solo nascosto, così gli strumenti che lo usano continuano a funzionare.
:::

::: details Lavorare con molti campioni
- **Selezionare con il mouse.** Premi **Seleziona**, o trascina un rettangolo su uno spazio vuoto. Shift-clic prende un intervallo. Cmd-clic o Ctrl-clic ne aggiunge o ne toglie uno.
- **Selezionare con il tocco.** Tieni premuto un campione, poi tocca gli altri.
- **Selezionare con la tastiera.** I tasti freccia spostano, Shift e una freccia estende, Spazio seleziona o deseleziona, Canc rimuove ed Esc annulla la selezione. Cmd-A o Ctrl-A prende tutti i tuoi colori.
- **Riordinare.** Trascina la maniglia, o porta il focus sulla maniglia, premi Spazio, usa i tasti freccia e premi di nuovo Spazio. Esc annulla.
- **Cambiare un solo valore.** Premi `l`, `c` o `h`, poi usa i tasti freccia.

La barra della selezione ha **Sposta in**, **Assegna un ruolo**, **Scarica**, **Duplicato**, **Copia valori** ed **Elimina**. Un solo Cmd-Z o Ctrl-Z annulla un'azione su più campioni.
:::

::: details Gradienti
**Gradienti** crea gradienti dalla palette. Ognuno ha da 2 a 8 punti di colore e un angolo. Un punto usa un campione, quindi il gradiente cambia insieme al campione. I colori si fondono in OKLCH.
:::

Dalla parte alta della palette puoi scaricarla come token di design, CSS, SCSS, GIMP o Adobe Swatch Exchange. [Porta la palette e i font ovunque](/info/using.html#take-your-palette-and-fonts-anywhere) confronta i formati.

<!--i:eti-type-->
## Tipografia

1. Premi **Scegli per Primario**. Il primario è il font per testo corrente, pulsanti e strumenti.
2. Scrivi il nome di un Google Font e premi **Anteprima**, o rilascia un tuo file TTF, OTF o WOFF.
3. Premi **Usa questo carattere**.

Titoli, codice e corsivo usano il primario finché non scegli un font per ognuno.

![Le quattro schede dei font nell'ambiente Tipografia: Primario, Titoli, Codice e Corsivo, ognuna con una riga di esempio](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly chiede prima della prima richiesta a Google. Google riceve il nome del font e il tuo indirizzo IP. Poi il font resta su questo dispositivo e funziona offline.

::: details Font su questo dispositivo
Il pannello **Font** elenca ogni font e i suoi ruoli. I tuoi sono i primi, sotto **Nel design system**, e puoi eliminarli. I font iniziali sono in una riga richiudibile. **Aggiungi un carattere** ne installa un altro.

**Scarica da Google** ricorda la tua risposta. **Annulla** non invia nulla a Google. I font di Google hanno una licenza aperta: OFL, Apache o UFL. I font che aggiungi sono inclusi nel file del design system.
:::

<!--i:eti-upload-->
## Importa un brand

Premi **Aggiungi da…**, scegli ciò che hai e controlla il risultato prima di applicare qualsiasi cosa.

| Scegli | Cosa ottieni |
|---|---|
| **Pacchetto Lolly o file di design** | Token, colori e, da un pacchetto Lolly, font e loghi |
| **PDF** | Loghi, colori e font da una presentazione o da linee guida |
| **Logo o screenshot** | Una palette suggerita |
| **Pagina web salvata** | Colori e nomi dei font da HTML e CSS |
| **File font** | Il font, installato in **Tipografia** |
| **Sito web** | Colori, font e loghi di una pagina, nell'app o con l'estensione del browser |
| **Organisation library** | Loghi, PDF e font da una libreria collegata |

Gli elementi importati aspettano nel **Vassoio** finché non li aggiungi. Leggi un file di token di qualcuno che non conosci prima di applicarlo, perché il controllo di Lolly sulle istruzioni nascoste può non riconoscere certe formulazioni.

::: details Tipi di file e limiti
- **Pacchetto Lolly** (`.lolly`, o `.zip` dalle versioni web precedenti alla 1.0.7). Si installa in un solo passo.
- **Token di design** (`.json`). W3C DTCG o Tokens Studio, o uno zip di set di token.
- **Penpot** (`.penpot`). Porta i suoi token di design.
- **SVG.** Scegli tra i suoi colori. Il primo diventa il tuo primario.
- **Palette** (`.gpl` o `.ase`). Colori di GIMP e di Adobe Swatch Exchange.
- **`DESIGN.md`.** Porta i suoi token. Puoi conservarne il testo come bozza di una skill del brand. Agenti e pagine del brand vedono la skill dopo che premi **Mantieni questa skill** in **Skill**, e la skill resta interna.
- **Cartella della pagina del brand.** Ogni file deve corrispondere al `brand.json` della cartella, altrimenti Lolly la rifiuta. Si aggiungono solo i token. Lolly non scarica una pagina del brand da un indirizzo.
- **PDF.** Lolly legge loghi e colori dalle prime 30 pagine. I valori dei colori stampati come testo non vengono letti. [Scrivili in Colori](/info/onboard-a-brand.html#colours).
- **Pagina web salvata.** Un file HTML con i suoi file CSS, fino a 20 file e 2 MB. I file collegati non vengono scaricati e gli script non vengono eseguiti.
- **Sito web.** Appare solo dove Lolly può leggere una pagina: nell'app, o in un browser con l'estensione, che apre la pagina con il tuo accesso. Non viene letto nulla finché non premi **Leggi la pagina**.

Una descrizione di un token che chiede a chi legge di ignorare le istruzioni, che rivendica permessi o che chiede di eseguire codice viene lasciata fuori, e l'importazione mostra dove si trovava il testo. Il controllo legge riga per riga, quindi altre formulazioni possono passare.
:::

::: details Un file con parole proprie per i colori
Alcuni file di token e file `DESIGN.md` hanno parole proprie per i colori, come main o accent. Lolly elenca ogni parola con il suo colore e un utilizzo suggerito. Rinomina una parola, cambiane l'utilizzo o togli la spunta per tenere un semplice colore con un nome. I suggerimenti vengono da un breve elenco di parole, senza nessun modello AI.

**Installa con questi ruoli** aggiunge i ruoli. **Installa senza ruoli** installa il file così com'è. Un file che ha già dei ruoli si installa senza modifiche.

In un terminale, salva i suggerimenti, modifica `result.mapping` nel file JSON, poi importa:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` accetta tutti i suggerimenti.
:::

::: details Esaminare un riferimento
Un logo, uno screenshot, un sito web o una pagina salvata apre **Prova questi colori**, con un esempio e un **Colore principale** che puoi cambiare. **Applica le impostazioni suggerite** sostituisce le impostazioni dei token attive con la palette suggerita. I tuoi font e i file della libreria restano. **Ripristina impostazioni del brand** riporta le impostazioni di prima.

**Palette, dettagli della sorgente e scelte individuali** mostra ciò che Lolly ha trovato. I nomi dei font sono suggerimenti. Installa un font in **Tipografia**. Una pagina web dà gli stili presenti nel suo codice, e l'estensione del browser può misurare gli stili sulla pagina.

**Scarica contesto del design** salva i risultati come report JSON, con uno SHA-256 di ogni HTML o CSS che hai fornito. Il report non contiene testo della pagina e non è una Content Credential firmata.
:::

### Trova e confronta un aspetto

**Trova un look** ha i tuoi design system salvati e alcuni esempi di Lolly. Fai clic su un look per vederne l'anteprima, poi premi **Usa questo look**.

![Due look, Sunroom e Orchard, uno accanto all'altro](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Un sistema salvato diventa quello attivo. Un esempio sostituisce i colori e le impostazioni di stile. I tuoi loghi e font restano, e **Ripristina impostazioni del brand** riporta il look di prima.

::: details Cercare e confrontare i look
Cerca per nome, tag di colore o font. **Più vicina alla palette attuale** ordina per colore. **Confronta look** ne mostra due uno accanto all'altro. Per dare dei tag a un sistema salvato, usa **Cerca tag** in **Dettagli e contesto del design**.
:::

<!--i:eti-package-->
## Conserva e trasferisci il tuo design system

### Trasferisci un brand tra dispositivi

**Esporta** salva un solo file `LollyBrand-….lolly` con colori, font, loghi e impostazioni. Sull'altro dispositivo, rilascia il file su Design System Setup o usa **Aggiungi da…**. Non ti serve un account. Per inviare il tuo brand a un'altra organizzazione, leggi [Lavorare con i partner](/info/partners.html).

### Ripristina impostazioni precedenti

Premi **Altro**, scegli **Ripristina impostazioni del brand**, seleziona una data e premi **Ripristina**. Lolly conserva gli ultimi 20 punti di controllo su questo dispositivo e salva prima le impostazioni attuali. I file dei font e delle immagini non cambiano.

### Pubblica una pagina del brand

Premi **Altro**, poi **Versioni & pubblicazione**, poi **Pubblica una pagina del brand**. Ottieni una cartella con un kit stampa per le persone e dei file per gli agenti. [Pagine del brand](/info/brand-page.html) mostra cosa diventa pubblico e come mettere online la cartella.

::: details Token, font per Linux e modifiche non salvate
- **Token (.json)**, in **Altro**, salva i token di design senza font né loghi.
- **Font per Linux (.rpm)**, in **Altro**, crea un pacchetto installabile con i font che hai aggiunto. Per un font che hai caricato, Lolly ti chiede di confermare che puoi ridistribuirlo.
- Una modifica fatta mentre la barra mostra **Salvataggio…** resta anche se ricarichi. Una scheda propone di ripristinare le modifiche che non hanno finito di salvarsi.
- Per aggiungere un brand dalla riga di comando, usa [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versioni
Una versione è una copia permanente del design system, con un nome, su questo dispositivo. Uno strumento o un link che usa la versione (`designv`) continua a disegnare la stessa cosa. Non puoi eliminare una versione o annullare la pubblicazione.

- **Solo pubblica** conserva una versione. Gli strumenti continuano a seguire le tue ultime modifiche.
- **Pubblica e rendi attivo** fa usare quella versione agli strumenti e all'app.
- **Segui di nuovo l'ultima versione** riporta gli strumenti alle tue ultime modifiche.
- **Ripristina l'ultima versione da questa** cambia le impostazioni attuali perché corrispondano a una versione. **Annulla** torna indietro.

Prima di pubblicare, Lolly elenca per primi i token rimossi, perché uno strumento che ne usa uno perde il valore. Dopo la prima versione, apri l'elenco in `#/start?area=versions`.
:::

::: details Collegare un agente
**Collega un agente**, sotto **Versioni & pubblicazione**, ha un testo da incollare per ogni opzione:

- **AGENTS.md in un progetto.** L'agente legge i tuoi nomi e le tue regole. Questa opzione non disegna nulla e non richiede un server.
- **Il server pubblico di Lolly.** L'agente disegna con Lolly Demo, qualunque sistema tu abbia aperto. Non c'è una chiave, e il server ha un limite giornaliero.
- **La tua istanza.** L'agente disegna con i design system dell'istanza. Il server legge un token di servizio da una variabile d'ambiente. La finestra non mostra mai un token.
:::

::: details Usare il contesto del design fuori dall'app
**Scarica contesto del design** salva in un solo file token, colori risolti, nomi dei font, ID delle risorse, dati sulle fonti e regole. Il file non contiene font e non dimostra la proprietà.

- `lolly system import` fa del file il design system del terminale. Leggi [Porta il tuo design system](/info/cli.html#bring-your-design-system).
- `lolly system check` controlla i dati di Lolly Design rispetto al file. Leggi [Quale design system usa un comando](/info/cli-decks.html#which-design-system-a-command-uses).
- Un client MCP legge lo stesso brief da `lolly://design-context`. Leggi [Server MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Token, suono, scrittura e regole

### Token

**Token** elenca ogni valore con un nome: colori, font, loghi, angoli, spaziatura e ombre. Gli strumenti li leggono per nome, quindi una modifica qui aggiorna ogni strumento.

::: details Cosa puoi cambiare in Token
- **Forma e spaziatura** ha **Angoli arrotondati** (`shape.radius`) e **Ritmo della spaziatura** (`space.base`). Le modifiche si salvano subito e puoi annullarle.
- **Colori.** Lolly controlla le coppie che gli strumenti usano insieme e segna **Contrasto debole**. Premi un riferimento come `{color.brand.spearmint}` per copiarne il testo.
- **Altri token** aggiunge spaziatura, dimensioni, spessore del tratto, opacità, rotazione, numeri e ombre come [token di design](/info/design-tokens.html).
- **Scarica**, **Copia CSS** e **Aggiungi da…** sono in cima all'ambiente.
- **Aspetto dell'app (avanzate)** elenca i valori usati dalle schermate di Lolly.
- **Ispeziona ogni token (avanzate)** cerca e modifica qualsiasi valore salvato. Prima rivedi ogni modifica.
:::

### File

Rilascia immagini, audio, video e file Lottie usati dal tuo brand. Appaiono in [Risorse](/info/using.html#assets-your-library) e in ogni selettore di risorse, e restano su questo dispositivo.

### Suono

Ascolta **Calmo**, **Costante** e **Brillante**, premi **Scegli** su uno, poi **Salva il suono**. **Misto** dà a ogni utilizzo il suo suono.

::: details Utilizzi, voci e progetti musicali
- **Utilizzi.** Un utilizzo è il punto in cui si sente il suono. I primi tre sono **Spiegare**, **Dimostrare** e **Riproduci**. **Aggiungi un uso** ne crea un altro. **Rendi principale** imposta quello predefinito.
- **Musica o Con narrazione** riproduce un utilizzo senza o con una voce.
- **Un altro brano** crea un nuovo brano con le stesse impostazioni.
- **Modifica nel generatore di musica** apre [il generatore](/info/music-generator.html). **Salva per questo uso** riporta qui le impostazioni. Se qualcuno salva prima il suono in un'altra scheda, resta la sua versione e la tua modifica viene lasciata fuori.
- **Voce** imposta la voce, la sua velocità e il livello della musica sotto la voce. **Ascolta la voce con la musica** le riproduce insieme. **Altro** ha le note di pronuncia e quanto si abbassa la musica mentre la voce parla.
- **Note e firma** ha un inizio o una fine fissi come file audio a sé. Metti il file nella tua sequenza, perché la musica generata non include mai la firma.
- **Dettagli** ha il carattere del suono. **Registra una revisione d'ascolto** salva un nome, una data e delle note per questa versione. Qualsiasi modifica riporta il suono a bozza. Una revisione non vale per i brani creati dopo.
- **Crea un progetto musicale** avvia un progetto da un utilizzo. **Nuovo brano** conserva il suono. Dopo aver cambiato le impostazioni, scegli **Rimetti il suono a posto** o **Tieni come mio** prima di salvare o scaricare.
- **Condivisione.** Un link contiene solo le impostazioni della musica. Le note restano nel progetto. Conserva una registrazione renderizzata se in seguito ti serve l'audio esatto.
:::

### Scrittura

Elenca le parole da evitare con quella da usare, i nomi con le maiuscole fisse, la lunghezza massima di una frase e qualche esempio. Quando qualcuno compila uno strumento, Lolly mostra un suggerimento sotto il campo. I suggerimenti non bloccano mai un'esportazione.

::: details Opzioni di scrittura
Lascia **Usa** vuoto quando una parola non ha un sostituto. Separa con virgole più parole da evitare. **Motivo** aggiunge una nota. In Batch, gli stessi suggerimenti sono avvisi in **Exceptions**. Lolly Demo ha una voce che puoi guardare come esempio.

`lolly system voice` [controlla il testo in un terminale](/info/brand-skills.html#check-text-against-the-voice). [Token di design](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) descrive il formato del file.
:::

### Regole

Premi **Aggiungi regola**, scegli colori, font, grafica fissa o lunghezza del testo, e segna la regola come **Obbligatorio** o **Advisory**. **Renderizza e controlla gli esempi** prova le tue regole su un poster, due slide e un grafico.

::: details Come vengono controllate le regole
- **Le regole che aggiungi qui** limitano il poster riutilizzabile e controllano le immagini di esempio. Non cambiano nessun altro strumento. **Approva e salva** registra la tua approvazione su questo dispositivo.
- **Le regole nel file dei token**, come abbinamenti di colori, peso del testo, allineamento o un logo per ogni sfondo, mostrano **Controllato in Design**. Lolly Design le controlla in [Prima di esportare](/info/design.html#before-you-export), e `lolly check` controlla un documento salvato. **Non controllato** segna una regola che questa versione non può controllare.
- **Kinds of communication** elenca i tipi di comunicazione nel file dei token con le loro regole, come una riga che deve comparire. Leggi [Un brand, più tipi di comunicazione](/info/kinds-of-communication.html).
- **Esempi.** **Prova il tuo testo** cambia le parole. **Vedi controlli e fonti** e **Scarica report del controllo** mostrano cosa è stato misurato. **Crea poster riutilizzabile** salva un `.lolly` con un layout fisso. Il controllo non pubblica nulla.
- **Lolly Demo** ha quattro regole. È obbligatorio che nessun titolo sia tutto in maiuscole. Sono consigliati il testo corrente allineato a sinistra, i loghi adatti a sfondi chiari e scuri, e le linee tratteggiate solo per le aree di rilascio.
:::

### Skill

Le [skill del brand](/info/brand-skills.html) sono gli standard scritti del tuo brand per persone e agenti AI. Scegli una skill da leggere, poi premi **Scarica skill (.zip)** o **Copia come file unico**.

::: details Stato, copertura e skill di base
Ogni skill ha uno stato (**Bozza** o **Approvato**), un'impostazione pubblica o interna e una revisione. **Copertura** confronta la skill con i tuoi token: cosa controlla Lolly, cosa è in conflitto, cosa coincide e cosa è solo un'indicazione. Un design system senza skill ne ha una di base, che Lolly scrive a partire dai suoi token e dalle sue regole. Qui le skill si leggono, e si modificano nei loro file.
:::

::: details Link a ogni ambiente
Aggiungi una chiave a `#/start?area=`, come `#/start?area=color`.

- Bacheca: `overview`
- Colori: `color`
- Tipografia: `type`
- Loghi: `logos`
- Token: `tokens`
- File: `catalogue`
- Suono: `sound`
- Scrittura: `voice`
- Regole: `usage`
- Skill: `skills`

Le chiavi sono permanenti, e una chiave sconosciuta apre la Bacheca. `#/start?source=` apre una sola fonte in **Aggiungi da…**: `file`, `pdf`, `image`, `font`, `url` o `page`.
:::

::: details La Bacheca, la barra e gli elementi iniziali
- **Bacheca** mostra il numero di colori, font, loghi, token e file, ognuno con un link al suo ambiente.
- **Nome.** Modifica il nome nella barra. Invio salva ed Esc annulla. È anche il nome del file esportato.
- **Rendilo tuo** è nella barra mentre usi un design system fornito con l'app. Il menu ha **Trova un look**, **Aggiungi da…** e **Scegli un colore**.
- **Starter** segna un valore fornito con l'app e che nessuno ha scelto. Questi valori non contano come colori tuoi.
- **Tastiera.** Tab raggiunge gli ambienti una volta sola. I tasti freccia, Home e Fine passano da uno all'altro.
- **Telefono.** Gli ambienti sono in fondo allo schermo, e **Aggiungi da…** è in **Altro**.
:::

<!--i:eti-layers-->
## Gestisci i tuoi design system

Apri **Impostazioni → Preferenze → Sistemi di design** per passare a un altro, aggiungerne o rimuoverne uno. Su un dispositivo è attivo un design system alla volta.

| Design system | Cosa puoi fare |
|---|---|
| Il tuo | Cambiare qualsiasi cosa. |
| Fornito, come Lolly Demo | Modificarne una copia. L'originale resta nell'elenco. |
| **Gestito** da un'istanza o dall'app | Usarlo e scaricarlo. Per fare modifiche, premi **Crea una copia modificabile**. |

::: details Copie, ripristini e provenienza di un sistema
- **Una copia** ha il nome dell'originale con l'aggiunta di “copy”. **Reimposta all'originale** scarta le modifiche nella copia e ti riporta all'originale. Per conservare le modifiche, esporta prima la copia. Lavoro salvato e caricamenti restano.
- **La base vuota** non ha una copia. La tua prima modifica avvia un design system tuo, e Lolly ne chiede il nome.
- **Sorgente del catalogo** mostra chi fornisce un sistema, la sua risorsa dei token e la versione o il checksum. L'etichetta indica **Fornito con questa app** o **Da questa istanza**.
- **Una build con un brand fisso** si apre su **Questo brand è impostato**, con i token e le regole da leggere.
- [Lolly Demo in uso](/info/lolly-demo-in-use.html#switch-to-your-own) mostra cosa sostituisce il tuo sistema.
:::

::: details Rimuovere un design system
Scegli **Rimuovi** nel menu del sistema. La finestra mostra quale sistema sarà attivo dopo. Lavoro salvato, caricamenti e file usati da un altro sistema restano.

Rimuovere un sistema fornito lo nasconde soltanto. **Ripristina** lo mostra di nuovo. Rimuovere una copia non rimuove l'originale. Rimuovere un sistema di un'istanza chiude solo la connessione di quella copia.
:::

::: details Cambiare un design system fornito da un server
È chi amministra a cambiare un sistema sul server. Se il tuo ruolo in Lolly Work ha `brand.edit`, un sistema gestito offre anche **Modifica per** quell'istanza, e **Invia a**, in **Versioni**, rimanda le modifiche. Vengono inviati colori, colourway, ruoli dei colori e l'indirizzo della pagina del brand. [Modifica questa istanza dallo studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) spiega come fare.

Chi gestisce un'istanza può leggere [Rimuovere un design system dal catalogo](/info/configuration.html#removing-a-catalogue-design-system) e [Design system forniti e locali](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Dove proseguire

- [Colourway](/info/colourways.html): più colori principali in un solo design system.
- [Architetture di brand](/info/brand-architectures.html): divisioni, prodotti e clienti.
- [Pagine del brand](/info/brand-page.html): un kit stampa a un solo indirizzo.
- [Token di design](/info/design-tokens.html): il formato del file.
