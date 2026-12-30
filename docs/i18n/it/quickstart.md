# Inizia

Apri una creazione finita, cambia il testo ed esporta la tua. Non ti serve un account.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Altri esempi](/info/examples.html) · [Crea il tuo primo file, passo dopo passo](/info/make-something.html) · [Che cos'è Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Inserisci il tuo brand

lolly.tools si apre con [Lolly Demo](/info/lolly-demo.html), un design system di esempio. Configura il tuo e ogni strumento userà i tuoi colori, i tuoi font e il tuo logo.

![La sezione Colours di Lolly Design System Setup su un nuovo design system: un campione live, un campo e tutta la prima decisione](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Apri [Lolly Design System Setup](/#/start) e parti da quello che hai:

- <!--i:palette--> **Un colore.** Scegli il tuo colore principale. Lolly ne ricava una palette, con un aspetto chiaro e uno scuro.
- <!--i:upload--> **Un file di token.** **Aggiungi da…** accetta un file di token di Penpot o Tokens Studio, un SVG o un pacchetto `LollyBrand`.
- <!--i:pentool--> **Un design finito.** In Lolly Design, scegli **Importa un design** e apri un [file Figma, Penpot, Illustrator, InDesign o PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Un manuale del brand.** [Dal manuale del brand al design system](/info/onboard-a-brand.html) copre un'identità completa.

Puoi fermarti a un solo colore. [Lolly Design System Setup](/info/brand-studio.html) spiega ogni ambiente.

::: details Vedere, cambiare e condividere un design system
- **Vedi quello attivo** in **Impostazioni → Sistema di design**.
- **Passa** a un altro in **Impostazioni → Preferenze → Sistemi di design**. Un'organizzazione può averne più di uno. [Architetture di brand](/info/brand-architectures.html) confronta le configurazioni.
- **Condividi** un design system come file `LollyBrand`. Un collega lo importa e ha gli stessi colori, font e regole.
- **Un design system gestito** arriva dalla tua organizzazione e ha un lucchetto. Per modificarlo, creane una copia.

![La scheda Sistema di design in Impostazioni: il design system attivo come copertina e pagine](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Per sviluppatori: creare un pacchetto di brand dalla riga di comando
`ingest:brand` legge un file `tokens.json`, una cartella di set di token con `$metadata.json` o un archivio `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registra il brand come profilo e ne crea il catalogo. Esegui il comando con `LOLLY_PROFILE=acme` per usare il nuovo pacchetto. Vedi [Configurazione](/info/configuration.html) e [Token di design](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Importa ciò che hai già

- <!--i:pentool--> **I design** si aprono in Lolly Design con testo e livelli modificabili. [Importa un design](/info/design-import.html) elenca ogni formato.
- <!--i:document--> **Le presentazioni.** Rilascia un file PowerPoint e usa le sue slide, o [porta tutta la presentazione nel tuo design system](/info/rebrand.html).
- <!--i:layers--> **I dati.** Incolla una tabella o rilascia un file CSV per compilare un grafico, un programma o una serie di biglietti.

I tuoi file vengono letti sul tuo dispositivo. Anche un sito web può [aprire un file in Lolly da un link](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Crea in serie, condividi e automatizza

Un poster e quattro righe in un foglio di calcolo:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Creane uno per ogni riga** in [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Condividi un link** che apre la stessa creazione su un altro schermo, o [decidi quali parti possono cambiare gli altri](/info/create-a-tool.html).
- <!--i:download--> **Esporta** per stampa, schermo o video. [Esporta un file](/info/exporting.html) spiega dimensioni e formati.
- <!--i:cpu--> **Automatizza** con [un assistente AI](/info/collaborating-with-agents.html), [la riga di comando](/info/cli.html) o [MCP](/info/mcp.html).
