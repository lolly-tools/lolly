# Lolly Batch e Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** crea molte versioni di un design, per esempio un poster per ogni città. **Lolly Multi-edit** fa una sola modifica, per esempio una nuova data, su più design salvati.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Crea molte versioni di un design

::: steps
- <!--i:eti-image--> **Scegli un design.** Nel pannello di esportazione di uno strumento, premi **Make many versions**, o apri [Lolly Batch](/#/batch) e scegli un modello.
- <!--i:eti-table--> **Compila le righe.** Scrivi, incolla celle da un foglio di calcolo o premi **Importa CSV**.
- <!--i:eti-eye--> **Guarda una riga.** Premi l'occhio accanto al suo modello.
- <!--i:eti-download--> **Premi Renderizza.** Tutte le righe si scaricano in un solo `.zip`.
:::

![Un foglio di Batch con quattro certificati, un nome per ogni riga](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Per una campagna su più canali, dimensioni e lingue, usa [Content Matrix e Campaign Factory](/info/content-factory.html).

::: details Compilare le righe da Excel, Google Sheets o Airtable
- **Incolla** un blocco di celle, o importa un file `.csv` o `.xlsx`. L'importazione aggiunge righe o sostituisce tutto il foglio.
- **Collega un foglio** con **Altre azioni**, poi **Connect sheet**, per Google Sheets, Airtable o una cartella di lavoro.
- **Colonne**, sotto la griglia, mostra altri campi. Il pulsante **Riempimento** di una colonna la compila per intero, e **Design token**, nello stesso punto, collega un colore o una dimensione a un token ([Collegare molti documenti insieme](/info/token-workflows.html#link-many-documents-at-once)).
- Se incolli in una cella con impostazioni di esportazione, Lolly chiede a quale campo corrisponde ogni colonna.
:::

::: details Impostare nomi dei file, formati e dimensioni
**Impostazioni di esportazione**, accanto a **Renderizza**, ha il nome del file ZIP, il formato predefinito, le unità e i DPI. Da lì puoi anche esportare le righe come CSV o inviarle a un foglio di stampa.

Apri **Colonne** per dare a ogni riga larghezza, altezza, unità e DPI propri. Una riga con un formato, una dimensione o un nome del file suo non usa i valori predefiniti.
:::

::: details Selezionare righe e celle
- **Righe.** Spunta una riga, o fai clic con Shift su una seconda casella per un intervallo. La casella in alto seleziona la pagina, e **Seleziona tutte le *N* righe** aggiunge le altre pagine. Poi usa **Apply to selected**, **Modifica input**, **Duplicato**, **Rimuovi**, **Esporta CSV selezionato** o **Stampa le righe selezionate**. **Annulla rimozione** riporta le ultime righe.
- **Celle.** Trascina, fai clic con Shift o usa Shift e i tasti freccia. **Copia celle** (Ctrl+C o Comando+C) le copia per un foglio di calcolo. Un solo valore incollato riempie tutte le celle selezionate.
- **Tasti.** Invio modifica una cella. Shift+Spazio seleziona la sua riga. Ctrl+A o Comando+A seleziona tutte le celle di tutte le pagine, o tutte le righe se parti da una casella. Esc annulla la selezione.
:::

::: details Salvare un batch, o aprire una cartella come righe
**Sessioni** salva tutte le righe della griglia come un solo batch in Progetti. **Folders…**, nello stesso menu, apre una cartella di Progetti con una riga per ogni creazione salvata.
:::

::: details Usare di nuovo le stesse impostazioni
Dopo un download, **Make another**, nel pannello di esportazione, offre due scelte. **Same settings with a different file** conserva le impostazioni di output. **A different use for this piece** apre il design in Batch per cambiarne dimensione o formato.

Per salvare una configurazione in Batch, seleziona le righe e apri **Altre azioni → Saved setups**, o premi **Alt+Shift+R**. Una configurazione contiene la versione del modello, il formato, la dimensione, l'unità, i DPI e le impostazioni che spunti, senza il contenuto. **Pin** tiene fino a dieci configurazioni accanto alle dieci più recenti.

**Apply to selected** mostra nomi dei file, dimensioni ed esempi prima del rendering. Se una riga non riesce, **Riprova** renderizza di nuovo l'originale. Per usare una correzione, modifica la riga e scegli **Review corrected row**.
:::

::: details Batch o Renderizza cartella
Per renderizzare di nuovo creazioni salvate senza una griglia, selezionale in Progetti e scegli **Renderizza selezione**, o scegli **Renderizza cartella** ([Trova qualcosa che hai salvato](/info/find-your-work.html#find-something-you-saved)).
:::

### Parti da una registrazione

Trasforma un intervento o un'intervista in card con citazioni e audiogrammi.

1. Scegli **Altre azioni**, poi **Start from a recording**, e seleziona un file audio o video.
2. Ascolta ogni passaggio con **Riproduci** e spunta quelli da tenere.
3. Scegli **Quotes**, **Audiograms** o entrambi, poi **Aggiungi**. Ogni passaggio diventa una riga.

Controlla nomi e numeri, perché il riconoscimento vocale può capirli male.

::: details Dimensione del file, modello vocale e Content Credentials
Lolly trova i passaggi sul tuo dispositivo. La prima volta scarica il modello vocale. Funzionano i file fino a 250 MB. Le frecce su un passaggio ne spostano l'inizio e la fine una parola alla volta.

Una riga Quote lascia vuoto il nome di chi parla, da compilare a mano. Una riga Audiogram ha i sottotitoli e viene renderizzata come MP4, e la sua clip audio viene salvata nelle tue risorse.

Finché **Content Credentials** è spuntato, ogni clip e ogni audiogramma [indica la registrazione da cui proviene](/info/exporting.html#content-credentials-c2pa). In un terminale, usa [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourway e temi per riga

Dai a ogni riga il suo colourway, o la modalità chiara e scura, nella colonna `_themes` del CSV. Per esempio, `{"":"dark","colourway":"beach"}`. La griglia non ha ancora un controllo per questo. Una riga che viene da una creazione salvata conserva le scelte con cui era stata salvata.

::: details Celle vuote, errori e terminale
Una cella vuota o `{}` usa i valori predefiniti del design system. Una cella che Lolly non riesce a leggere viene elencata come problema, e la sua riga usa i valori predefiniti.

In un terminale, `lolly batch rows.csv --document=card.json` legge la stessa colonna.

- Una colonna `theme` contiene un solo nome, come `beach` o `dark`. Un nome che il design system non ha ferma il batch prima che venga scritto qualsiasi file.
- `--theme=<name>` o `--_themes=<json>` vale per tutte le righe. La cella di una riga ha la precedenza.
- `--export=<format>` o `--format=<format>` imposta il formato di tutte le righe. La cella `format` di una riga ha la precedenza.
- `--themes` non funziona con un batch, perché scrive un file per ogni tema.
:::

### Una lingua per ogni riga

Uno strumento con testi propri, come Certificate, può avere una colonna `language` con un codice come `de`, `ja` o `ar`. I testi e la data sono allora in quella lingua. L'arabo e l'urdu si leggono da destra a sinistra. Una cella vuota usa la lingua dell'app, e per una lingua senza traduzione i testi sono in inglese.

### Traduci le righe

1. Spunta le righe e premi **Translate**.
2. Scegli le lingue. Ogni riga riceve una copia per ogni lingua.
3. Apri **Exceptions**. Correggi una bozza nel foglio, o premi **Accept**.

Su un computer, Chrome ed Edge scrivono le bozze sul tuo dispositivo, e il tuo testo non viene inviato da nessuna parte. Negli altri browser, le copie conservano il testo originale perché lo traduca una persona.

::: details Cosa viene tradotto, e il lavoro con un traduttore
Al primo uso di una lingua, il browser la scarica.

I link, i `{{placeholders}}`, i nomi nei campi nome di una riga e i nomi nell'ambiente **Scrittura** del tuo design system restano come sono. Le tabelle dentro una riga, e i livelli di Design senza un campo con un nome, conservano il testo originale.

**Exceptions** elenca le bozze che nessuno ha accettato, i numeri cambiati e il testo tagliato o molto piccolo. Non trova il testo che copre qualcos'altro, quindi guarda anche l'anteprima.

Per lavorare con un traduttore, premi di nuovo **Translate** e scegli **Esporta**. Il traduttore compila la colonna della traduzione nel CSV, e **Importa** mette il testo nelle righe corrispondenti.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Modifica insieme più design salvati

1. In **Progetti**, seleziona da due a otto design salvati e scegli **Modifica insieme**. In Batch, seleziona le righe e scegli **Edit side by side**.
2. Cambia un campo in **Condivisi**. Cambia in tutti i design che lo hanno.
3. Fai clic su una scheda per cambiare solo quel design.
4. Premi **Salva tutto**, o **Scarica tutto** per un solo `.zip`.

Ogni scheda conserva il suo colourway e il suo aspetto chiaro o scuro.

::: details Campi condivisi, design singoli e tastiera
- **Condivisi** ha i campi che due o più design hanno in comune. Due design dello stesso strumento condividono tutti i campi.
- Ogni design ha una sua scheda richiudibile con gli altri campi, il formato, la dimensione e **Scarica**.
- Fai clic su un testo, un prezzo o un logo in un design per andare al suo campo. **Alt+clic** va allo stesso campo in **Condivisi**.
- **Alt+freccia su** e **Alt+freccia giù** passano allo stesso campo nel design precedente o successivo.
- **Filtra i campi…** riduce tutte le schede insieme. **Azioni di input**, in **Condivisi**, collega un token di design in tutti i design.
- **Pagina** scorre i design con più pagine. **Play / Pause** e la timeline riproducono tutti i video insieme.
:::

::: details Limiti
- Lolly Multi-edit apre fino a otto design. Per averne di più, scegli **Modifica come foglio** in Progetti e aprili come righe in Batch.
- Un link `#/multi` funziona solo sul tuo dispositivo. Non puoi condividerlo.
- Le cartelle non si aprono in Multi-edit. La barra di ricerca non include Multi-edit.
:::

<!--i:eti-map-pin-->
## Dove proseguire

- [Esporta un file](/info/exporting.html)
- [Modelli](/info/templates.html)
- [Trova e recupera il tuo lavoro](/info/find-your-work.html)
