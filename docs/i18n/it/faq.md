# Domande & risposte

Domande frequenti, renderizzate come sezioni a fisarmonica in `/info/start/faq.html`.

**Come aggiornare:** ogni titolo `##` qui sotto è una domanda. Tutto ciò che segue il titolo,
fino al `##` successivo, è la risposta. Le risposte usano il markdown leggero del sito:
separa i paragrafi con una riga vuota. Aggiungi, rimuovi o riordina le domande qui e
riesegui `pnpm run build:info` (o `pnpm run dev:web`).
La build ignora tutto ciò che precede il primo `##` (questo titolo e queste note).

L'ordine è quello di chi inizia: prima cosa c'è sotto, poi i tuoi file, poi come ottenere
e avviare Lolly, poi le organizzazioni, poi come è stato realizzato. L'ancora di ogni domanda
viene creata dalla domanda inglese nella stessa posizione, quindi una traduzione mantiene
l'ordine inglese.

## Perché è gratuito? Cosa c'è sotto?

**Abbiamo creato Lolly per noi.** SUSE aveva bisogno di migliaia di file in linea con il brand, creati senza consegnare nulla a servizi esterni. Così abbiamo costruito uno strumento che fa tutto sul dispositivo e lo abbiamo rilasciato come open source, come tutto il resto che creiamo. Continuiamo a mantenerlo perché lo usiamo ogni giorno. **Non c'è alcun obbligo:** tutto qui funziona con o senza di noi.

Ogni versione pubblicata mantiene la sua licenza open source, quindi nessuno può riprendersi una copia che usi già.

## Quanto tiene privato SUSE? (ovvero quando cambieranno le carte in tavola)

Il motore, le app, gli schemi e gli strumenti generali sono open source. SUSE tiene privati i suoi marchi registrati, i suoi strumenti con il proprio brand e il lavoro che collega Lolly ai suoi sistemi informatici.

Quando un'altra azienda ha chiuso i sorgenti del suo Linux enterprise nel 2023, SUSE ha cofondato [OpenELA](https://openela.org) per mantenere aperto quel codice.

## Perché il nome "Lolly Tools"?

In Australia, Nuova Zelanda e Gran Bretagna, un “lolly” è una caramella. Uno strumento aspetta che tu lo prenda in mano, e Lolly non gira e non ti osserva tra un uso e l'altro.

## Perché è tutto verde?

lolly.tools si apre con [Lolly Demo](/info/lolly-demo.html), un design system di esempio il cui colore principale è il verde. Scegli un altro [colourway](/info/colourways.html), o passa al tuo design system in [Impostazioni → Sistemi di design](/#/settings?focus=design-systems-section).

## Posso usare il mio brand?

Sì. **Lolly Design System Setup** (`#/start`) crea un design system da un colore, un file di token di design o un design finito. Ogni strumento usa poi quel design system. [Aggiungi il tuo brand](/info/quickstart.html#put-your-brand-in) mostra i passaggi.

Un design system della tua organizzazione ha un lucchetto ed è di sola lettura. Per cambiarlo, crea una copia modificabile.

## Dov'è quello che ho creato ieri?

- **Hai premuto Salva o Salva come:** apri **Progetti** nella schermata iniziale, nello stesso browser o nella stessa app.
- **Hai premuto solo Scarica:** guarda nella cartella dei download, poi in **Risorse**.

[Trova e recupera il tuo lavoro](/info/find-your-work.html) spiega ogni caso.

## Ho chiuso la scheda. Ho perso il mio lavoro?

Il lavoro salvato è in **Progetti**. Alcuni strumenti [salvano mentre lavori](/info/find-your-work.html#which-tools-save-as-you-work), e anche il loro lavoro non salvato è in **Progetti**. Negli altri strumenti il lavoro non salvato si perde quando chiudi la scheda, quindi premi prima **Salva come**.

## Come cambio la lingua?

Apri il menu nell'angolo in alto della schermata iniziale e scegli **Lingua**. Lolly ne ha 27. Queste guide hanno il proprio pulsante della lingua accanto alla casella di ricerca.

## Come rimuovo lo sfondo di una foto?

Aggiungi la foto a **Risorse**, aprila e scegli **Rimuovi sfondo…**. Lolly salva una copia scontornata, e la foto resta sul tuo dispositivo. Per uno sfondo uniforme, scegli **Chiave colore**. Con quel metodo non si scarica nulla.

## Posso condividere il mio lavoro come file invece che come link?

Sì. Scegli un file **.lolly** nella finestra di condivisione quando la creazione contiene foto tue o molto testo. Un solo file contiene il design, le sue immagini e, se vuoi, lo strumento.

Il tuo nome viene incluso solo se il tuo profilo lo consente. La grafica con licenza viene esclusa, a meno che non la includa tu. [Condividere il tuo lavoro](/info/using.html#sharing-your-work) spiega ogni scelta.

## A cosa servono i dati del mio profilo?

Compilano gli strumenti che li richiedono, come il nome su un badge. Restano sul tuo dispositivo e fuori dai tuoi file, a meno che non attivi quell'opzione. [Privacy](/info/privacy.html) elenca cosa inviano Sync e Lolly Work.

## Come ottengo le app per dispositivi mobili o desktop?

[Lolly sul tuo dispositivo](/info/install.html) ha una guida e un download per ogni telefono, tablet e computer.

La tua organizzazione può anche compilare la propria copia dell'app: vedi la [Guida alla build](/info/build-guide.html).

## Lolly dice che richiede WebGPU. Cosa posso fare?

Lolly disegna con WebGPU, una funzione grafica dei browser attuali. Prova questi passaggi in ordine:

1. Aggiorna il browser.
2. Attiva l'accelerazione grafica o hardware nelle impostazioni del browser, poi riavvialo.
3. Usa un [browser verificato](/info/supported-environments.html).
4. Su un Mac, iPhone o iPad, [installa l'app](/info/install.html).

## Lolly può modificare e renderizzare i miei file Figma, Penpot, Illustrator o InDesign?

Sì. In **Lolly Design**, scegli **Importa un design** e seleziona il file: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** o **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, un documento Affinity o **qualsiasi SVG**. Non ti servono account, plugin o licenze di app di design.

Il testo resta modificabile e le immagini entrano nella tua libreria. [Importa un design](/info/design-import.html) elenca cosa arriva da ogni app.

## Due persone possono lavorare allo stesso design senza internet?

Sì, sulla stessa rete, compreso l'hotspot di un telefono. Una persona condivide un invito come link, codice QR o codice breve, e l'altra lo accetta. Per persone su reti diverse, usa Lolly Work. Vedi [Lavorare insieme](/info/collaborate.html).

## Come attivo o disattivo una funzione?

Apri [Impostazioni → Opzioni aggiuntive](/#/settings?focus=feature-flags-section) e usa gli interruttori. La tua organizzazione può impostarne alcuni per te, e quelli sono segnalati.

## Cosa distingue le utility dagli strumenti?

Uno strumento crea qualcosa di nuovo. Una utility svolge un'operazione su un file che hai già, come comprimere un PDF, convertire una foto o rimuovere i dati nascosti. Il file resta sul tuo dispositivo, quindi un contratto o una foto di famiglia non finisce su un sito che non conosci. [Guarda le utility](/info/utilities.html).

![La scheda Utility, con i riquadri di Lolly Compare, Lolly Convert, Prepara per la condivisione e Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## La nostra organizzazione può usare SSO, progetti condivisi e approvazioni?

Sì, con **Lolly Work**, un server open source gestito dalla tua organizzazione. Aggiunge single sign-on, progetti e risorse condivisi, approvazioni e registri di audit.

Se la tua organizzazione ha già Lolly Work, leggi [Usa Lolly nella tua organizzazione](/info/organisation.html). Per installare un server, inizia da [Distribuisci Lolly Work](/info/work-deployment.html).

## Quali ostacoli posso aspettarmi nell'adottare Lolly?

Cambiare il modo di lavorare di un team richiede più tempo dell'installazione. Qualcuno deve configurare il design system e i primi modelli. Inizia da una creazione che il tuo team fa spesso, e confronta la vecchia versione con la nuova.

[Adozione e governance](/info/adoption-governance.html) spiega i ruoli, i progetti pilota e cosa misurare.

## Lolly è stato creato con il "vibe coding"?

Lolly è stato creato insieme da persone e modelli di AI. Una persona ha ideato l'architettura, revisionato il codice e curato la direzione artistica. Diversi modelli di aziende diverse hanno aiutato con il codice, la ricerca e, in molti punti, i contenuti.

Un avviso di sicurezza di gravità alta o critica nelle dipendenze di Lolly blocca una versione. Un'eccezione richiede un'approvazione e una motivazione scritta. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) elenca quelle attuali e spiega come segnalare una vulnerabilità.

La build rifiuta anche le formulazioni che sembrano scritte da una macchina nei commenti al codice, nell'app e in questa documentazione, per mantenere il testo semplice. Un effetto collaterale è che un rilevatore può fare più fatica a capire quale testo ha scritto un modello. Non era la nostra intenzione.

**Dichiarazione sull'AI generativa:**

- **Codice scritto da LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (questo elenco potrebbe ampliarsi)
- **Ricerca con LLM:** Gemini 3.1, Fable, Codex Astra
- **Documentazione:** Sonnet 5
- **Librerie open source:** I rispettivi autori, indicati nella SBOM, nei commenti e nelle intestazioni dei file

Questo elenco non include i modelli integrati nel codice di Lolly.

**Contributi umani:**
- **Ideazione, revisione e feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, la Penpot Community, Tim Hildred (elenco non esaustivo)
- **Architettura, direzione artistica & pulizia dei contenuti scadenti:** Andy Fitzsimon

## Dove sono finiti gli strumenti con il marchio SUSE?

Sono in un repository privato, perché contengono i marchi registrati di SUSE. Una copia pubblica di Lolly ha gli strumenti generali e un design system vuoto da compilare.

## Che gusto ha il logo di Lolly?

Lime, menta o mela, dipende a chi lo chiedi.

## Cosa intende Lolly per sovranità dei contenuti?

Controlli tu come i tuoi contenuti vengono creati, conservati e spostati, e da quali sistemi passano. [Sovranità sui contenuti](/info/content-sovereignty.html) spiega ogni controllo e i suoi limiti.

## Possiamo mantenere il DAM che usiamo già?

Sì. Un DAM supportato può restare la fonte ufficiale mentre Lolly Work collega risorse selezionate agli strumenti di Lolly. L'accesso alla fonte, le modifiche consentite, i diritti d'uso e l'approvazione dell'output finale sono decisioni separate. [Usare Lolly con il DAM che usi già](/info/use-with-dam.html) spiega questa configurazione, e [l'esperienza di SUSE con Brandfolder](/info/suse-brandfolder.html) documenta un uso riuscito durante l'adozione.
