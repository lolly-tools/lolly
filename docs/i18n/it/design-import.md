# Importa un design

Apri in Lolly Design un file di Figma, Penpot, Illustrator, InDesign, Photoshop o Affinity e modificane testo, forme e immagini. Il file viene letto sul tuo dispositivo e non viene caricato nulla.

::: steps
- <!--i:eti-lolly--> **Apri l'importazione** In [Lolly Design](/#/tool/design), apri il **menu Lolly** e scegli **Importa un design**.
- <!--i:eti-layers--> **Scegli come** In **Importa come**, sostituisci la tavola, aggiungi tavole o crea un video.
- <!--i:eti-upload--> **Scegli il file** Ogni livello diventa un riquadro che puoi modificare.
- <!--i:eti-eye--> **Confronta** Controlla font e colori rispetto all'originale.
:::

![Lolly Design con un poster sulla tela e il menu Lolly in cima alla barra degli strumenti](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Scegli come importare il file

| Importa come | Cosa ottieni |
|---|---|
| **Sostituisci la tavola** | Una pagina, alla dimensione del file. Per un PDF o una presentazione lunga, Lolly chiede quale pagina. |
| **Come artboard** | Ogni pagina o slide come tavola da disegno |
| **Come scene temporizzate** | Ogni pagina come scena nella timeline |

<!--i:eti-image-upload-->
## Cosa arriva da ogni app

| App | File | Cosa arriva |
|---|---|---|
| **Figma** | `.fig`, da *File → Save local copy* | Livelli modificabili, senza account Figma né plugin |
| **Penpot** | `.penpot` o `.zip` | Tavole, livelli, pagine e gruppi. Un file `.penpot` conserva anche i suoi [layout](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` salvato come *compatibile con PDF*, o `.pdf` | Grafica vettoriale, testo e immagini |
| **InDesign** | `.idml`, o `.indd` e `.indt` in [anteprima](#indesign-files) | Ogni pagina affiancata con i suoi margini |
| **Photoshop** | `.psd` o `.psb` | Testo, forme e tracciati. Gli [altri livelli](#photoshop-files) diventano immagini. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` o `.aftemplate` | [Tavole, forme, testo e immagini](#affinity-files) |
| **PowerPoint** | `.pptx` | Una slide o tutte. [Rebrand di una presentazione](/info/rebrand.html) cambia anche l'aspetto. |
| **AutoCAD e app CAD** | `.dxf` | [Linee, curve e testo](#dxf-drawings-and-floor-plans), in gruppi |
| **Qualsiasi altra app di design** | `.svg` | Forme, testo e immagini. In Figma, togli la spunta a *Outline text* prima di esportare. |

::: details File di Premiere, Final Cut e Bannerbear
- **Premiere** e Final Cut Pro 7: un file `.xml`, o uno ZIP di Lolly con XML e media. [Scambio XML con Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO e Final Cut Pro X**: un file `.edl`, `.otio` o `.fcpxml` (da 1.8 a 1.11). [Scambio EDL, OpenTimelineIO e FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: un modello di immagine V5 in `.json`. [Modelli Bannerbear](#bannerbear-templates)

Per i file di timeline scegli **Sostituisci la tavola**. Le clip si aprono nella timeline e il resoconto dell'importazione elenca cosa non è stato applicato. [Formati](/info/formats.html#bringing-files-in) ha tutti gli altri file che Lolly apre.
:::

Non hai un file a portata di mano? Apri uno di questi design.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Cosa succede ai livelli

- **Il testo** resta testo, con dimensione, peso, allineamento e colori.
- **Rettangoli, cerchi e pillole** restano forme, con riempimento, opacità e rotazione.
- **Le immagini** vanno in **Le mie immagini** sul tuo dispositivo.
- **La grafica complessa** con gradienti o fusioni diventa un'immagine che conserva il suo aspetto.

Confronta il risultato con l'originale prima di condividere. Testo ritagliato, font mancanti e colori CMYK possono apparire diversi.

<!--i:eti-palette-->
## Font e colori nel tuo design system

Un font che non hai viene sostituito con uno del tuo design system. Un avviso elenca ogni sostituzione e ha un pulsante **Aggiungi i font del brand**. Per conservare il font della tua azienda, aggiungilo nell'ambiente **Tipografia** di [Lolly Design System Setup](/info/brand-studio.html) prima di importare. I colori importati restano com'erano finché non ne scegli altri dalla tua palette.

<!--i:eti-info-->
## Note per ogni app

::: details Layout di Penpot: conservati o fissi
Un file `.penpot` conserva i layout flex e a griglia, i gruppi annidati, le pagine con un nome, l'opacità e i metodi di fusione. [Layout in Lolly Design](/info/design-layout.html) spiega i controlli. Un gruppo con una maschera, un'ombra o una sfocatura diventa un'immagine quando l'aspetto si può conservare, e una combinazione non supportata mostra un errore.

La vecchia esportazione ZIP di Penpot ha ogni pagina come SVG, quindi ogni livello ha una posizione fissa. Il messaggio dopo l'importazione dice quanti layout sono diventati fissi. Una singola tavola esportata come SVG si importa allo stesso modo, senza messaggio.
:::

::: details File InDesign
**L'importazione di `.indd` e `.indt` è in anteprima.** Spaziatura, stili ed effetti possono differire da InDesign, e il resoconto dell'importazione elenca gli avvisi. Quando il risultato conta, esporta un file `.idml` da InDesign (*File → Export → InDesign Markup*) e importa quello.

Lolly converte il file sul tuo dispositivo, senza InDesign. Si aprono i file di InDesign 2.0 e successivi, fino a 100 MB nell'app e 128 MB in un terminale. Puoi annullare la conversione.

- **Conservati:** stili di paragrafo e di carattere, elementi delle pagine mastro, tabelle, elenchi, riempimenti, tratti, angoli arrotondati, opacità e metodi di fusione.
- **Approssimati:** il testo giustificato viene allineato a sinistra. Una cornice con più dimensioni o font usa quelli più frequenti. Un gradiente usa il suo primo colore. Il testo che scorre in più cornici è tutto nella prima. Le celle unite perdono i bordi interni, e gli angoli di forma diversa vengono disegnati arrotondati.
- **Escluso:** spazio prima e dopo i paragrafi, rientri, maiuscole, maiuscoletto, apice, pedice, scala orizzontale, inclinazione, contornamento del testo, ombre, altri effetti, allineamento verticale in una cornice, stili di tabella e oggetti ancorati nel testo. Il resoconto li conta uno per uno.
- **Foto mancante:** seleziona il suo nome nel Navigatore, scegli **Imposta immagine** nell'Ispettore e carica l'originale.

In un terminale, `lolly adobe indd document.indd --output=document.idml` converte un file e `lolly adobe idml document.indd` elenca ogni coppia di pagine. Il convertitore è stato scritto a partire da file di esempio. [Fonte e limiti](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details File Photoshop
Lolly apre documenti RGB, in scala di grigi, CMYK e Lab a 8, 16 e 32 bit, e li mostra a 8 bit. Testo, effetti e oggetti avanzati che Lolly non riesce a leggere diventano immagini o approssimazioni. La corrispondenza con Photoshop non è verificata, quindi confronta il risultato.

In un terminale, puoi esaminare un file, tenerne una copia intatta o creare un documento Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

L'ultimo comando scrive ogni livello immagine come PNG in `media`, così `lolly package design.json --asset-dir=media` può creare un file `.lolly`. Anche [Lolly Darkroom](/info/darkroom.html) apre i livelli di Photoshop e GIMP per correggere il colore.
:::

::: details File Affinity
I file di Affinity 1, 2 e 3 si aprono sul tuo dispositivo, senza Affinity.

- **Conservati:** tavole da disegno (o pagine), gruppi e i loro nomi, opacità, metodi di fusione comuni, rettangoli, curve con punti modificabili, riempimenti pieni e sfumati, tratti, ombre esterne, stili di testo, tabelle e immagini.
- **Esclusi o approssimati:** smusso, sfocatura, bagliore e altri effetti, regolazioni, filtri live, maschere, pagine mastro, tratti interni o esterni a una curva e il profilo colore delle immagini CMYK. Il resoconto dell'importazione li elenca uno per uno con il numero.
- **Il testo** viene impaginato di nuovo, quindi gli a capo possono spostarsi. Un font mancante viene sostituito con il più simile.

Affinity non pubblica il suo formato di file. Il lettore è stato scritto con l'aiuto dell'AI a partire da una descrizione pubblica e non è stato verificato in Affinity. Se i livelli non si possono leggere, il file si apre come una sola immagine con una nota. Quando il risultato conta, esporta un SVG o un PDF da Affinity.

Un file può arrivare a 96 MB, con 32 milioni di pixel decodificati. Librerie di risorse, pennelli e stili non si aprono. In un terminale, `lolly affinity file.afdesign` mostra i dettagli, `--preview=preview.png` scrive l'anteprima e `--output=design.json` scrive i livelli. [Fonte e provenienza](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Disegni DXF e piante
Si aprono i file ASCII e binari salvati da AutoCAD, dalla versione R12 alla 2018. Ogni layer DXF diventa un gruppo, e ogni testo diventa una casella di testo. Il disegno viene ridotto a circa 2400 pixel sul lato lungo. Il resoconto dell'importazione dà la scala reale come “un pixel è N mm”. Un file senza unità viene letto in millimetri.

- **Esclusi, e contati nel resoconto:** riferimenti esterni (XREF), layout dello spazio carta, finestre, layer disattivati o congelati, tratteggi, solidi, direttrici e immagini. Apri un riferimento esterno come file a sé.
- **Font:** Lolly non può disegnare i font SHX, quindi quel testo usa il font predefinito.
- **Limiti:** 32 MB, 2 milioni di codici di gruppo, 250.000 entità, 10.000 blocchi e 2000 livelli di Lolly Design. I blocchi si espandono fino a otto livelli.

In un terminale, `lolly dxf plan.dxf` mostra il resoconto. `--output=plan.svg` scrive un'anteprima, `--output=plan.json` scrive i riquadri e `--layers=WALLS,DOORS` conserva solo quei layer.
:::

::: details Modelli Bannerbear
Scarica il JSON del modello V5, o lascia che [`lw render-api inventory`](/info/work-move-from-render-api.html) tenga una copia di ognuno. Apri il file qui, o esegui `lolly import template.json`.

- **Conservati:** testo, rettangoli, cerchi e cornici per immagini, con posizione, dimensione, rotazione e opacità. I nomi dei livelli diventano ID, così le vecchie richieste possono usare gli stessi nomi.
- **Approssimati:** una forma SVG diventa un semplice riquadro, pronto per la grafica.
- **Elencati ed esclusi:** immagini e font vengono elencati e non scaricati. Codici QR, codici a barre, valutazioni, Lottie, forme d'onda audio, sfondi animati, gruppi, livelli nascosti e livelli senza un riquadro fisso restano fuori.

Questa importazione è basata sulla documentazione pubblica di Bannerbear e non è stata provata con un account reale. Confronta il risultato con l'anteprima del modello. Bannerbear V2 e Placid danno solo i nomi dei campi e un'anteprima, quindi quei modelli vanno ricostruiti a occhio.
:::

<!--i:eti-film-->
## Trasformalo in un video

Scegli **Come scene temporizzate**, o rilascia il file sulla galleria e scegli **Crea un video dai suoi fotogrammi**. Ogni frame, tavola o pagina diventa una clip, in ordine. Taglia le clip, aggiungi musica o una voce fuori campo, poi esporta in MP4, WebM, GIF o APNG. [L'editor di sequenze](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Per continuare

- [Condividi un design con regole](/info/create-a-tool.html): lascia che altre persone cambino parole e immagini.
- [Coreografia](/info/animating.html#choreograph-one-click-a-whole-motion-arc): anima i livelli di una pagina importata.
- [Crea molte versioni](/info/batch.html#make-many-versions-of-one-design): un file finito per ogni riga di un foglio di calcolo.
- [Esporta un file](/info/exporting.html#word-opendocument-and-indesign): stampa, web e InDesign IDML.
- [Token di design](/info/design-tokens.html): porta i tuoi colori da Penpot o Tokens Studio.

<!--i:eti-shield-check-->
## Limiti e sicurezza

- Un file può arrivare a 100 MB, e un documento Lolly Design a 20.000 livelli e 256 pagine.
- La grafica SVG si ferma a 2000 elementi. Lolly mostra un avviso e lascia fuori il resto.
- Lolly rimuove script, gestori di eventi e oggetti esterni da ogni SVG, quindi nessun codice nel file viene eseguito.
