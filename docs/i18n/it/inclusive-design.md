# Design inclusivo

Puoi ridurre il movimento, aumentare il contrasto, ingrandire il testo, nascondere le anteprime colorate e usare Lolly in più di 25 lingue. Queste impostazioni cambiano l'app e lasciano le esportazioni come sono.

*Ultimo aggiornamento: 30 dicembre 2026*

> **Il nostro principio.** Una community open source comprende tutti noi. Un software che chiunque
> può leggere, eseguire e modificare merita questa apertura solo quando chiunque può davvero
> usarlo, qualunque cosa veda, senta, elabori, parli o creda. Per questo trattiamo
> l'adattamento come una forma di festa, mai come un compromesso: una preferenza che
> rende Lolly più calmo, più sonoro, più grande o più familiare per qualcuno non è una
> modalità ridotta del prodotto. È il prodotto, che va incontro a una persona in più
> lì dove si trova.

::: cards
- <!--i:eti-sliders--> **[Quattro interruttori, una scheda](#accessibility-settings)** Reduce motion, High contrast, Large text e Hide colourful previews. Ognuno è disattivato finché non lo attivi, e nessuno arriva alla tela o alle esportazioni.
- <!--i:eti-volume--> **[Più calmo o più ricco](#turning-it-down-turning-it-up)** Abbassa l'intensità dell'interfaccia, o alza suoni e musica. Ogni livello ha il suo interruttore.
- <!--i:eti-globe--> **[La tua lingua](#your-language)** Più di 25 lingue, layout da destra a sinistra e ogni lingua elencata nella sua scrittura.
:::

<!--i:eti-pen-tool-->
## Il tuo lavoro resta tuo

Lolly è uno strumento creativo: le persone vengono qui per creare cose che le rappresentano. Da qui nasce la regola per ogni adattamento di questa pagina: **adattare l'app non cambia mai il tuo lavoro**.

Le preferenze di accessibilità cambiano lo stile dell'interfaccia di Lolly: menu, schede, navigazione e caratteri. Sono costruite per non entrare mai nella tela di uno strumento o nelle fasi di esportazione, e dei test automatici bloccano la build se gli stili di una preferenza arrivano a una delle due.

<!--i:eti-sliders-->
## Impostazioni di accessibilità

Lolly segue i segnali della piattaforma, come la modalità scura del sistema e la preferenza per il movimento ridotto. I campi dei moduli seguono anche le modalità di contrasto elevato e di colori forzati del sistema, e l'app per iPhone e iPad segue la dimensione del testo del sistema. In più, Lolly offre quattro preferenze proprie, tutte facoltative, in una sola scheda delle **Impostazioni**:

- <!--i:pause--> **Reduce motion** disattiva le transizioni, gli scorrimenti e gli effetti animati dell'app. Non scavalca mai l'impostazione di movimento ridotto del tuo sistema operativo: basta una delle due per calmare l'app, e se disattivi l'interruttore di Lolly torna a decidere il sistema. Quando è attivo, in modalità presentazione uno scorrimento cambia ancora la slide, ma la slide non segue il dito. Le esportazioni animate si muovono esattamente come le hai progettate.
- <!--i:sunburst--> **High contrast** rafforza bordi, testo e contorni del focus intorno al tuo lavoro. Le parole disegnate nel colore principale del tuo design system raggiungono APCA Lc 75, e il contorno del focus da tastiera cresce a 3px con una fascia del colore della pagina per lato. I colori del tuo brand e la tela restano esattamente come li hai impostati.
- <!--i:font--> **Large text** ingrandisce di un quinto i caratteri e le icone dell'app, e la riga in alto e i controlli standard crescono per contenerli. Vale anche per le guide, nell'app e su lolly.tools/info. Su un iPhone o un iPad con il testo di sistema più grande, si applica la maggiore delle due dimensioni.
- <!--i:eyeoff--> **Hide colourful previews** sostituisce le anteprime della galleria con schede tranquille fatte di icona e testo, e ammorbidisce le miniature dei progetti dimezzandone colore e contrasto, così restano riconoscibili senza il rumore dei colori. Il colore pieno torna appena entri in uno strumento, quindi le immagini molto stimolanti appaiono solo dove hai scelto di lavorare.

![La scheda Accessibilità nelle Impostazioni: quattro semplici interruttori - Reduce motion, Hide colourful previews, High contrast e Large text - ognuno con un suggerimento, poi la scelta Mano dominante tra Destra e Sinistra e l'interruttore Audio con il cursore Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Cosa tiene fermo Reduce motion
Con il movimento ridotto, scelto nel sistema o con l'interruttore di Lolly:

- il saluto della prima visita mostra il lecca-lecca già finito, invece di disegnarlo;
- il simbolo di Lolly resta fermo mentre legge un file o applica un look, e restano fermi anche gli animali disegnati a linee negli ambienti vuoti;
- le copertine animate della galleria mostrano un fotogramma fisso, e su un telefono Cover Flow non dà uno scatto quando le copertine passano dal centro;
- le cifre dello zoom di Design cambiano subito invece di scorrere;
- il visualizzatore del lettore Neurospicy non parte, e i suoi indicatori di livello restano piatti;
- il pulsante shuffle del generatore di musica non gira più;
- Jelly effects e Wobbly windows, quando li attivi, seguono la stessa impostazione;
- le pagine della documentazione leggono lo stesso interruttore.
:::

La stessa scheda ha **Mano dominante**. Su un pieghevole, un iPhone Duo o un touch screen quasi quadrato, dove Lolly mostra uno strumento in due riquadri, i controlli sono sul lato opposto alla mano con cui disegni ([Pieghevoli e iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Puoi impostarle subito: [apri le tue impostazioni di Accessibilità](/#/settings?focus=a11y-section). Nelle Impostazioni, Accessibilità ha una voce propria nell'elenco laterale, e la ricerca dell'app trova ogni interruttore con le parole che vengono in mente, come movimento, contrasto o testo più grande. Così anche chi riesce a malapena a leggere la pagina può trovarli.

Oltre alle preferenze, l'app è fatta per funzionare con la tastiera e con un lettore di schermo:

- **Nomi e stati.** I controlli hanno nomi accessibili e stati di pressione, e i cambiamenti vengono annunciati ai lettori di schermo.
- **Uso da tastiera.** Un link **Vai al contenuto** porta il focus al contenuto della pagina. I pannelli in sovrapposizione si chiudono con Esc, gli strumenti di disegno rispondono a un solo tasto, i tasti freccia spostano di poco ciò che hai selezionato, e il focus da tastiera è visibile, ancora di più con il contrasto elevato.
- **Cover Flow.** Quando muovi il Cover Flow della galleria, il lettore di schermo annuncia lo strumento al centro e la sua posizione, per esempio “Chart, 2 di 6”, appena le copertine si fermano.
- **Il saluto della prima visita.** È una piccola scheda in un angolo della galleria, non una finestra di dialogo, quindi non prende il focus: la tastiera arriva alla sua azione nell'ordine di lettura, ed Esc la chiude.
- **L'apertura di un documento salvato.** Lo strumento viene annunciato solo quando l'editor accetta l'input, quindi non si perde nulla di ciò che scrivi subito dopo. La scheda di apertura mette il focus sul titolo, così uno Spazio o un Invio di troppo non può annullare l'apertura.
- **Le ghiere sul telefono.** Le ghiere a righello che Lolly Darkroom mostra su un telefono sono normali cursori per le tecnologie assistive, e rispondono ai tasti freccia, Pag su, Pag giù, Home e Fine.
- **Accenti leggibili.** Le parole e le icone che l'app disegna nel colore principale del tuo design system usano una tonalità con un contrasto di almeno 4,5:1 sulle superfici dell'app.

<!--i:eti-volume-->
## Abbassare o alzare l'intensità

Le persone neurodivergenti non sono un unico pubblico con un unico bisogno. La stessa mente che in una giornata difficile è sopraffatta da un muro di miniature colorate può cercare stimoli forti in un'altra. Per questo Lolly si adatta in entrambe le direzioni, sempre e solo se lo scegli:

- <!--i:moon--> **Abbassare l'intensità.** Reduce motion e Hide colourful previews riducono l'interfaccia a icone, testo e un solo colore di accento. La navigazione è tranquilla per le persone con ADHD, le persone autistiche e le persone dislessiche che faticano a scorrere immagini fitte e varie. In questa versione più calma non viene tolto nulla di ciò che ti serve (preferiti, elementi fissati, azioni).
- <!--i:neurobeat--> **Alzare l'intensità.** La Modalità Neurospicy è un livello sensoriale voluto, con musica per concentrarsi che Lolly compone mentre suona, un mixer di atmosfera con sottofondi ambientali regolabili uno per uno, un visualizzatore ed effetti sonori nell'interfaccia, per chi si concentra meglio con molti stimoli. È spenta per impostazione predefinita e non suona mai prima che tu lo chieda.
- <!--i:sliders--> **Il suono ha una forma.** Alcune persone sopportano a fatica i suoni umidi e pieni di bolle, altre i ticchettii e i graffi, quindi un cursore sotto l'interruttore Audio sposta tutti i suoni dell'interfaccia tra i due: gocce rotonde e bassi all'estremo Bouba, ticchettii secchi e metallo all'estremo Kiki, i rintocchi nel mezzo. Ogni estremo lascia fuori ciò di cui è fatto l'altro, e nessun suono dell'interfaccia usa una voce.
- <!--i:sliders--> **I suoni sono separati.** Ogni livello che si sente ha il suo interruttore, quindi puoi avere “immagini calme, suono ricco” e anche il contrario.

![Una scheda di utility su uno schermo largo come un telefono: un riquadro tranquillo con icona e testo che conserva le azioni per preferiti, fissa e informazioni](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Il lettore Neurospicy agganciato sopra l'app: titolo del brano e controlli di riproduzione con il pulsante del volume, un volume Effects separato e il mixer Atmosphere con Wind, Birdsong e Crickets alzati](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Il visualizzatore aperto sopra l'app, che dipinge la musica come un campo in pieno movimento, con i suoi controlli di riproduzione e del volume](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## La tua lingua

- <!--i:globe--> L'interfaccia e la documentazione di Lolly sono tradotte in più di 25 lingue, e **diamo la precedenza alle lingue in base a quante persone le parlano**, non ai ricavi del mercato: hindi, bengalese, urdu e indonesiano sono arrivati nelle stesse tornate di francese e tedesco.
- <!--i:convert--> Le scritture da destra a sinistra, come quella araba, hanno un layout completo da destra a sinistra.
- <!--i:layers--> Ogni lingua è distinta e non intercambiabile. Indonesiano e malese sono cataloghi separati, cinese tradizionale e semplificato sono cataloghi separati, e l'attributo della lingua viene impostato prima di disegnare qualsiasi cosa. Così i caratteri han e le scritture di riserva appaiono corretti nella tua lingua, e non in una simile.
- <!--i:checklist--> Il menu delle lingue elenca ogni lingua con il suo nome e nella sua scrittura, e si può ordinare per numero di parlanti, quindi per trovare la tua non devi mai saperne il nome inglese. Quando la lingua del tuo browser è diversa da quella di Lolly, anche il saluto della prima visita ti fa scegliere la lingua.

Il nuovo testo arriva nelle altre lingue con la tornata di traduzione successiva. Fino ad allora, il testo aggiunto dopo l'ultima resta in inglese.

![Le impostazioni dell'aspetto in arabo su uno schermo largo come un telefono: un vero layout da destra a sinistra, non una versione specchiata all'ultimo momento](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Inclusione culturale

- <!--i:palette--> lolly.tools si apre con [Lolly Demo](/info/lolly-demo.html), il design system dimostrativo di Lolly, e il neutro Lolly Starter è a un solo cambio di distanza. Lolly esiste perché la tua identità, la tua palette e i tuoi caratteri sostituiscano i nostri in pochi minuti.
- <!--i:pentool--> I font caricati e quelli di Google vengono composti correttamente in ogni scrittura, quindi nomi, segni diacritici e testo non latino si esportano come contorni ben disegnati, senza riquadri per i glifi mancanti né sostituzioni. Le scritture per cui Lolly non ha ancora un font, come tamil, etiopico o siriaco, vanno in un PDF, EPS o WMF come immagine delle parole. Le [note della versione 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) elencano i casi.
- <!--i:sparkle--> Le emoji nel tuo testo sono disegnate con un set che scegli tu, e non con quello che si trova sul dispositivo, e ogni set ha la sua attribuzione. Quando un trattamento del brand le ricolora, le tonalità della pelle, le bandiere e i simboli personalizzati conservano i loro colori per impostazione predefinita.
- <!--i:people--> I testi evitano modi di dire e riferimenti culturali difficili da tradurre, e i traduttori ricevono frasi senza frammenti di codice.

<!--i:eti-monitor-->
## Cosa serve a Lolly per funzionare

Per avviarsi, l'app web ha bisogno di WebGPU: un browser che possa creare un adattatore e un dispositivo WebGPU, tramite HTTPS. Alcuni dispositivi e browser più vecchi restano quindi fuori, e Lolly spiega il requisito prima di aprire uno strumento. L'avviso elenca i browser che funzionano, e [Ambienti supportati](/info/supported-environments.html) elenca cosa è stato verificato.

<!--i:eti-shield-check-->
## Impegni etici

- <!--i:lock--> **Privacy per architettura.** Il tuo lavoro resta sul tuo dispositivo, nel codice non ci sono tracker né strumenti di analisi, e i pochi punti di contatto con la rete sono elencati nell'[Informativa sulla privacy](/info/privacy.html). Le preferenze di accessibilità e di lingua sono salvate sul tuo dispositivo, e vengono copiate solo in un backup o in una copia di Sync che crei tu: la disabilità o la lingua di una persona non sono mai telemetria. L'app scarica la traduzione per la tua lingua dal proprio indirizzo, come ogni altra sua parte.
- <!--i:server--> **I server delle organizzazioni sono separati.** Un server Lolly Work, che un'organizzazione gestisce per i suoi membri, può salvare eventi di utilizzo fatti di etichette, come l'ID di uno strumento, al livello stabilito dall'organizzazione e da un client che lei collega. Oggi le app di Lolly non gliene inviano nessuno, e quegli eventi non includono mai impostazioni di accessibilità o di lingua. Leggi [Telemetria e dashboard](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Provenienza.** Le esportazioni possono avere Content Credentials, e i contenuti generati con l'AI sono etichettati come tali. Il pubblico merita di sapere come è stato creato un contenuto, e chi crea merita strumenti che possano dimostrare che il lavoro è suo. Leggi [La nostra posizione sull'AI](/info/ai-stance.html).
- <!--i:check--> **Nessun dark pattern.** Le preferenze sono semplici interruttori, disattivati finché non li scegli, e le convenzioni della piattaforma (scorrimento nativo, scorciatoie del browser, finestre di dialogo standard) vengono rispettate.
- <!--i:convert--> **Un vantaggio per il lavoro di tutti.** Ciò che rende uno strumento utilizzabile in una giornata difficile lo rende più veloce in tutte le altre. Gli strumenti che partono dai vincoli non sprecano quasi nulla della tua attenzione in scelte che un modello avrebbe dovuto fare, e il rendering sul dispositivo ti fa lavorare anche con una cattiva connessione o su un computer con molte restrizioni. [Lolly a confronto](/info/positioning.html) lo spiega più a fondo.

<!--i:eti-flask-->
## I test ci tengono fedeli a tutto questo

Qui il design inclusivo è una regola con dei test. Il motore, le shell e gli strumenti della community sono pubblici, quindi ogni affermazione di questa pagina si può controllare nel codice, e i test bloccano la build quando una non è più vera:

- ogni attributo di accessibilità si aggiunge al resto, quindi con tutto disattivato l'esperienza normale resta invariata;
- gli stili di nessuna preferenza arrivano alla tela di uno strumento o alle fasi di esportazione;
- le due copie di ogni preferenza che l'app conserva restano allineate.

Quando un adattamento e una funzione sono in conflitto, riprogettiamo la funzione. Quando un'impostazione per nascondere le anteprime ha nascosto anche le azioni sulle schede delle utility, la soluzione è stata conservare le azioni.

Se qualcosa in Lolly ti esclude, che sia una lingua mancante, un momento opprimente o un'idea data per scontata senza accorgercene, è un bug. Scrivici: [fitzy@suse.com](mailto:fitzy@suse.com).
