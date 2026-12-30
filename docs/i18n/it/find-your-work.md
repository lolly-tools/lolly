# Trovare e recuperare il tuo lavoro

Lolly conserva il tuo lavoro nel browser o nell'app che hai usato. Trova il tuo caso nella tabella:

| Cosa hai fatto | Dove guardare |
|---|---|
| Hai premuto **Salva come** o **Salva** | [**Progetti**](#find-something-you-saved) |
| Hai premuto **Scarica** | La tua [cartella dei download](#find-a-file-you-downloaded), e **Risorse** |
| Non hai salvato, in uno [strumento che salva mentre lavori](#which-tools-save-as-you-work) | **Progetti** e [**Cronologia**](#go-back-to-an-earlier-version) |
| Non hai salvato, in un altro strumento | La scheda in cui lavoravi, finché non la chiudi |
| Lo hai eliminato nell'app | [**Cestino**](#get-back-something-you-deleted), per 30 giorni |

::: figure find-your-work-places
Dove Lolly conserva il tuo lavoro
:::

Con [Sync](/info/sync.html) attivo, il tuo lavoro è anche sugli altri tuoi dispositivi.

::: details Trovare il lavoro condiviso in Lolly Work (facoltativo)
Accedi al Lolly della tua organizzazione e guarda in **Progetti → Progetti di team**. Vedi le sessioni a cui hai accesso, su qualsiasi dispositivo. L'accesso non riporta il tuo lavoro personale.

In una [collaborazione di lavoro](/info/collaborate.html#collabs-through-lolly-work-optional), aspetta **Saved to work** prima di uscire. Se manca un progetto condiviso, controlla di essere nello spazio di lavoro giusto, poi chiedi l'accesso a chi lo gestisce. Cancellare i dati del browser non rimuove la copia sul server dell'organizzazione.
:::

<!--i:eti-search-->
## Trova qualcosa che hai salvato

1. Premi **Home** in alto a sinistra nello strumento.
2. Apri la scheda **Progetti**, un'icona a forma di cartella su un telefono.
3. Apri la cartella del progetto, o scrivi nella barra di ricerca in fondo allo schermo.

Un elemento ha il nome del file che hai scritto, o il nome del suo strumento se non ne hai scritto uno. Quando lo apri, tornano tutte le impostazioni.

Se non trovi un elemento:

- Guarda nel [Cestino](#get-back-something-you-deleted).
- La ricerca in una cartella comprende quella cartella e le sue sottocartelle. Scegli **Cerca in tutti i progetti** per guardare nel resto.
- Un altro browser, una finestra privata o un altro dispositivo parte vuoto. Usa [Sync](/info/sync.html) o [sposta il tuo lavoro](#move-your-work-to-another-device).
- Controlla l'account e lo spazio di lavoro che hai aperto.

::: details Lavorare con i Progetti

- **Cartelle.** Metti le sessioni in cartelle, e le cartelle in altre cartelle. Trascina un riquadro su una cartella o scegli **Sposta in…**. Un messaggio offre poi **Annulla**.
- **Opzioni di visualizzazione**, il pulsante con i cursori in alto a destra, ha **Griglia**, **Scheda** ed **Elenco**. Ordina per nome, data di aggiunta, ultima modifica, dimensione o, in una cartella, strumento.
- **Nuovo asset** apre il selettore. Scegli **Modelli** per partire da un modello salvato.
- **Selezionare più elementi** su un computer: spunta i riquadri, trascina una selezione intorno a loro o fai clic con Shift. Poi scegli **Renderizza selezione**, **Sposta in…**, **Nuova cartella** o **Elimina**.
- **Modifica insieme** apre da due a otto sessioni una accanto all'altra. **Modifica come foglio** apre qualsiasi selezione come righe nella griglia di Batch.
- **Renderizza cartella** esporta tutte le sessioni di una cartella e delle sue sottocartelle in un solo `.zip`.
- **Il menu di un riquadro** ha **Condividi link**, **Rinomina**, **Duplicato** e **Sposta in…**. Fai clic con il tasto destro sul riquadro, o premi **•••** su un telefono. Un link non include le immagini del tuo dispositivo. Leggi [Condividi il tuo lavoro](/info/using.html#sharing-your-work).
- **Visualizza sessioni** mostra solo il lavoro fatto con alcuni strumenti. Spunta prima gli strumenti nella galleria.

![Opzioni di visualizzazione in Progetti](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Se hai chiuso la scheda o lasciato lo strumento

- **Hai chiuso la scheda.** Il lavoro non salvato è perso, tranne negli [strumenti che salvano mentre lavori](#which-tools-save-as-you-work). Apri quel lavoro da **Progetti**.
- **Hai ricaricato la pagina.** Le impostazioni tornano. In uno strumento che non salva mentre lavori, immagini e file del tuo dispositivo vanno persi, e così il testo su una riga oltre i 150 caratteri.
- **Hai premuto Home o il pulsante Indietro nell'app.** Lolly chiede cosa fare delle modifiche non salvate. **Save & leave** le salva ed **Esci comunque** le scarta.

::: warning Quando chiudi la scheda non ricevi una domanda
Chiudere la scheda, ricaricare e il pulsante Indietro del browser non chiedono mai conferma. Premi **Salva come**, o **Salva** nel pannello di esportazione, prima di uscire da uno strumento.
:::

**Se hai scelto Esci comunque per errore**, apri la pagina **Cronologia**, trova le modifiche in **Modifiche** e premi **Apri come copia**. La Cronologia conserva le modifiche scartate per 30 giorni, solo negli strumenti che salvano mentre lavori.

::: details Quali strumenti salvano mentre lavori
Nell'app web, ogni strumento che crea un documento salva mentre lavori, come Lolly Design, Lolly Chart, Text e QR Code. La tua prima modifica aggiunge il lavoro a **Progetti**.

Questi non salvano mentre lavori:

- gli strumenti che lavorano su un file tuo, come Redact o Sign. Lolly non conserva mai una copia di quel file.
- gli strumenti che registrano, come Record e Lolly Screen Capture
- uno strumento senza nulla da modificare, come Countdown
- le app desktop e mobili
- qualsiasi strumento mentre lavori dal vivo con un'altra persona

Se riapri lo strumento dalla schermata iniziale, parte una nuova creazione. Apri quella precedente da **Progetti**.

**3D e Lolly Darkroom** non conservano un file che ci carichi, come un modello 3D o una LUT. Tieni l'originale, perché lo strumento chiederà di nuovo quel file.

**Con Sync attivo**, il lavoro va sugli altri tuoi dispositivi. Le versioni precedenti restano sul dispositivo dove sono state create.

**In due schede**, resta l'ultimo salvataggio. L'altro lavoro è in **Bozze protette** nella Cronologia, con **Apri bozza come copia**.
:::

::: details Quando devi salvare a mano
Una nota accanto ai controlli mostra cosa conservare.

- **Uno strumento che lavora sul tuo file:** salva le impostazioni e conserva il file originale.
- **Uno strumento di registrazione, o una utility senza Salva:** salva o scarica il risultato prima di uscire.
- **Una collaborazione privata a cui partecipi:** hai una copia temporanea. Salva la tua prima che la sessione finisca. Il documento e la sua cronologia restano a chi ti ha invitato.
:::

<!--i:eti-download-->
## Trova un file che hai scaricato

Guarda nell'elenco dei download del tuo browser. Lolly non sa dove il browser ha messo il file.

Se non è comparso nessun file, premi **Riprova il download**, sotto **Scarica**, prima di uscire dallo strumento. In Chrome, Edge e altri browser basati su Chromium, **Salva file…** ti fa scegliere una cartella.

Lolly conserva anche:

- **Una copia del file**, in **Risorse** sotto **I tuoi caricamenti**. Per un video o un file oltre i 50 MB Lolly chiede prima, e uno zip non viene copiato. Per fermare le copie, disattiva **Salva i miei render nella mia libreria** in **Impostazioni → Preferenze → I tuoi render**.
- **Le impostazioni dei tuoi ultimi 24 download**, sotto **Esportazioni recenti** in **Progetti**. Immagini e file del tuo dispositivo non sono inclusi.

::: details Nelle app desktop e mobili

- **Desktop:** i file vanno in una cartella **Lolly** nella tua cartella **Download**. Premi **Mostra nella cartella** sotto **Scarica**, o scegli **Open Exports Folder** nel menu **Window** o **Esportazioni**. Un secondo file con lo stesso nome viene salvato come “nome (1)”.
- **iPhone e iPad:** immagini e video vanno in **Foto**. Ogni file è anche nell'app **File**, in **Lolly**. Lolly può aggiungere elementi a Foto ma non può leggere la tua libreria. Per altri file, o senza permesso, si apre il foglio di condivisione. Per cambiare il permesso, apri **Impostazioni → App → Lolly → Foto** sul tuo dispositivo.
- **Android:** si apre il menu di condivisione. Scegli dove va il file.

Su iPhone, iPad e Android, un nuovo file sostituisce quello precedente con lo stesso nome.
:::

<!--i:eti-history-->
## Torna a una versione precedente

Negli [strumenti che salvano mentre lavori](#which-tools-save-as-you-work):

1. Premi **Cronologia**, il pulsante con l'orologio accanto ad **Annulla** e **Ripeti**. Su un telefono, premi prima **•••**.
2. Trova la versione in base a data e ora.
3. Premi **Apri come copia**. La copia è in **Progetti**, e il lavoro che avevi aperto resta com'era.

Per conservare una versione, premi **Name version**, scrivi un nome e premi **Keep milestone**.

In qualsiasi strumento, **Annulla** ripercorre le tue ultime 100 modifiche finché non esci dallo strumento o ricarichi. Con Sync attivo, [**Ripristina una copia precedente**](/info/sync.html#how-sync-keeps-your-work-safe) riporta tutto ciò che è sul dispositivo a un giorno precedente.

::: details Il pannello Cronologia e la pagina Cronologia
**Il pannello.** In Lolly Design, **Cronologia** è nella barra superiore. Negli strumenti senza **Annulla**, è accanto a **Home**.

- Le righe **Punto di controllo automatico** si creano mentre lavori. Le righe **Versione salvata** sono le volte in cui hai salvato.
- **Bozze protette** ha le tue ultime modifiche tra un punto di controllo e l'altro.
- **Lolly Compare** e **Verifica risorse** ti aiutano a scegliere una versione.
- **Tutta la cronologia di questo dispositivo** mostra tutte le creazioni.

**La pagina.** Nell'app web, premi il pulsante con l'orologio in alto a destra nella schermata iniziale, o apri `#/history`.

- **Recenti** ha le tue creazioni, con **Riprendi**.
- **Modifiche** ha i punti di controllo, i download e i risultati di Convert. Un download ha **Reopen settings**.
- **Milestones** ha le versioni con un nome.

Nelle app desktop e mobili, il pulsante con l'orologio apre **I tuoi lavori recenti**, con le ultime sessioni salvate e le ultime esportazioni.

**Per quanto tempo restano le versioni.** Lolly conserva un punto di controllo automatico al minuto per l'ultima ora, uno all'ora per l'ultimo giorno, uno al giorno per 30 giorni, poi uno alla settimana. Le versioni salvate e quelle con un nome restano tutte. Eliminare una creazione sposta le sue versioni nel **Cestino**.

Quando la Cronologia è piena, Lolly rimuove prima i punti di controllo automatici più vecchi delle creazioni che non apri da 30 giorni. Un salvataggio resta comunque come lavoro attuale, e la Cronologia mostra una nota se non ha potuto conservarlo come versione.
:::

<!--i:eti-folder-move-->
## Sposta il tuo lavoro su un altro dispositivo

| Per | Usa |
|---|---|
| Tenere allineati i tuoi dispositivi | [Sync](/info/sync.html) |
| Spostare tutto una volta | **Esporta i miei dati**, qui sotto |
| Inviare un design o un progetto | [Un file .lolly](/info/using.html#the-lolly-file) |

1. Sul vecchio dispositivo, apri **Impostazioni → Preferenze → Spazio di archiviazione** e premi **Esporta i miei dati** sotto **Sposta su un altro dispositivo**. Ottieni un solo file `.zip`.
2. Copia il file sul nuovo dispositivo.
3. Sul nuovo dispositivo, premi **Importa dati…** nello stesso punto, scegli il file e premi **Importa**.

L'importazione non elimina nulla. Se un elemento è su entrambi i dispositivi, resta il salvataggio più recente. I tuoi dati sul nuovo dispositivo restano, e quelli vuoti vengono compilati.

::: details Cosa contiene il file di backup

- **Nel file:** il tuo profilo, le cartelle, il Cestino, i modelli e i preferiti; le sessioni salvate; immagini, font e loghi caricati; le copie dei tuoi download; i design system; le preferenze; i risultati di Convert; e la cronologia delle versioni dell'app web.
- **Fuori dal file:** gli accessi, le chiavi, la passphrase di Sync, l'elenco dei download recenti, i download offline e i modelli AI.
- **La cronologia delle versioni** è solo in questo file, non in Sync o in un file `.lolly`. Se la cronologia è troppo grande, i punti di controllo automatici più vecchi restano fuori, e l'esportazione dice quanti sono.
- **Una copia di Sync** si apre anche con **Importa dati…**. Per una copia cifrata serve la tua passphrase.
- **Export my data & render everything** aggiunge un secondo zip, con ogni sessione salvata come file finito.
- **L'app per terminale** ha un formato di backup tutto suo, che le altre app non possono leggere.

[Trasferimento dati](/info/data-transfer.html) descrive il formato completo.
:::

<!--i:eti-globe-->
## Se cancelli i dati del browser

::: warning Cancellare i dati di questo sito rimuove il tuo lavoro
Lolly non può recuperare il tuo lavoro. Prima premi **Esporta i miei dati** in **Impostazioni → Preferenze → Spazio di archiviazione**, e conserva il file in un altro posto.
:::

Perdi il lavoro salvato, le immagini, i font, i design system, la cronologia delle versioni e i download offline. Restano i file che hai scaricato, un file di **Esporta i miei dati**, una copia di [Sync](/info/sync.html) e i link che hai condiviso.

![Spazio di archiviazione nelle Impostazioni, su un telefono](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Cancella tutti i miei dati**, in fondo a Spazio di archiviazione, ti chiede di scrivere una parola e disattiva Sync. Poi rimuove dal browser le stesse cose, insieme a profilo, impostazioni, Cestino, risultati di Convert e modelli AI.

**Quando lo spazio è poco**, il browser può svuotare da solo lo spazio di Lolly. Per chiedere al browser di conservare il tuo lavoro, apri **Impostazioni → Preferenze → Disponibile offline** e premi **Proteggi i download**. Se lì vedi **Protected**, il browser ha accettato. In caso contrario, tieni un'esportazione recente.

Cancellare i dati di un browser non tocca le app desktop e mobili. [Impostazioni](/info/dashboard.html#storage) ha i pulsanti che liberano spazio.

::: details Dove le app desktop e mobili conservano le sessioni salvate
C'è un file per ogni sessione salvata, in una cartella `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, o lo stesso percorso in `$XDG_DATA_HOME`
- iPhone, iPad e Android: lo spazio dell'app, che l'app File non mostra

Le immagini delle sessioni sono in `saved-state/previews/`. Le immagini caricate e i design system sono nello spazio interno dell'app. L'app per terminale e la riga di comando [leggono la stessa cartella](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Recupera qualcosa che hai eliminato

Premi **Annulla** nel messaggio che appare dopo un'eliminazione. Più tardi, entro 30 giorni:

1. Apri il **Cestino** in **Progetti**, in **Risorse → I tuoi caricamenti** o in **Impostazioni → Preferenze → Spazio di archiviazione**.
2. Premi **Ripristina** accanto all'elemento. Torna nella sua cartella.

Sessioni salvate, cartelle, caricamenti e font vanno nel Cestino, e lì una sessione conserva la cronologia delle sue versioni. **Elimina per sempre** e **Svuota il cestino** rimuovono gli elementi in modo definitivo.

::: warning Alcune eliminazioni sono immediate
Un design system, un logo o la foto del tuo profilo non vanno nel Cestino. Anche la riga di comando e l'app per terminale eliminano subito.
:::

Un file di **Esporta i miei dati**, o **Ripristina una copia precedente** in Sync, può recuperare ciò che il Cestino non ha.
