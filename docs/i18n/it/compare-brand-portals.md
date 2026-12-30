# Lolly e i portali del brand

Puoi usare Lolly con il portale di brand che la tua organizzazione ha già, come Bynder, Frontify, Marq o Brandfolder. Il portale conserva le risorse approvate, e le persone creano i nuovi file in Lolly. Lolly Work aggiunge accesso, revisione e regole sul tuo server.

_Posizionamento aggiornato: 31 ottobre 2026. Esempio di funzionalità del fornitore verificato: 28 settembre 2026._

<!--i:eti-folder-shared-->
## Mantieni il tuo portale esistente

Un DAM esistente può restare la fonte ufficiale. I connettori di catalogo di Lolly Work rendono disponibile in Lolly una parte selezionata della sua libreria, dove le persone creano nuovi file secondo le regole dell'organizzazione. I vincoli della fonte supportati dal DAM e le regole di esposizione di Lolly Work governano l'accesso. La revisione dell'output finale è una decisione separata.

[Usa Lolly con il tuo DAM esistente](/info/use-with-dam.html) spiega responsabilità e limiti. [L'esperienza di SUSE con Brandfolder](/info/suse-brandfolder.html) documenta un'integrazione riuscita che ha supportato la gestione del cambiamento da parte degli amministratori prima di una migrazione pianificata.

Lo scopo di Lolly è la [sovranità sui contenuti](/info/content-sovereignty.html), compresi il controllo sulla produzione e la libertà di scegliere i sistemi. La sua libreria e le sue approvazioni servono alle organizzazioni che scelgono di gestire queste funzionalità in proprio. [Lolly per i fornitori DAM e i partner di implementazione](/info/dam-partners.html) descrive come il flusso di lavoro connesso può aggiungere valore a un sistema di riferimento esistente.

<!--i:eti-award-->
## Cosa fa meglio un portale consolidato

I portali consolidati offrono hosting gestito, assistenza e ampi flussi di lavoro per la gestione delle risorse. [Il DAM aziendale di Frontify](https://www.frontify.com/en/solution/enterprise-digital-asset-management) combina ricerca delle risorse, controlli di accesso, flussi di approvazione e distribuzione. Lo stack di Lolly è più giovane. Le sue catene di approvazione sono sequenziali e non possono ramificarsi arbitrariamente. [Stato e roadmap di Lolly Work](/info/work-status.html) riporta i suoi limiti di distribuzione.

<!--i:eti-blend-->
## Dove si sovrappongono

Entrambi coprono risorse approvate, template bloccati, controllo degli accessi, revisione e distribuzione. Lolly crea i file. Template, design token e input consentiti definiscono cosa una persona può cambiare e il rendering può restare sul suo dispositivo. Lolly Work aggiunge identità, archiviazione condivisa, policy, approvazioni e reportistica su un'infrastruttura controllata dall'organizzazione.

![Il design system attivo in Settings, mostrato come copertina e pagine: i colori, i caratteri e i loghi con cui disegna ogni strumento](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## Cosa offrono Lolly e Lolly Work

| Esigenza | Lolly + Lolly Work |
|---|---|
| Accesso e provisioning | Single sign-on OIDC, più provider di identità, provisioning utenti e appartenenza ai gruppi con SCIM 2.0 e disattivazione degli account che revoca le sessioni esistenti. Un provider di identità che supporta solo SAML può connettersi tramite un bridge OIDC come Keycloak. |
| Template approvati | Lolly definisce gli input modificabili del template; Lolly Work applica la visibilità per gruppo e le policy sugli input che bloccano valori, limitano le scelte o nascondono controlli. |
| Libreria di risorse condivisa | Caricamenti di proprietà dell'istanza, raccolte, metadati personalizzati e cataloghi con accesso controllato, oltre a connettori che leggono librerie DAM e di archiviazione esistenti. |
| Revisione | Passaggi di approvazione ordinati, gruppi di approvatori abilitati, regole di quorum e separazione dei compiti; la revisione può governare gli invii al catalogo e la consegna alle destinazioni dell'organizzazione. |
| Cronologia e disponibilità delle risorse | Versioni e ripristino per le risorse di proprietà dell'istanza, conservazione e blocchi della cancellazione, disponibilità programmata, scadenza e revoca. I provider connessi mantengono la cronologia delle proprie fonti. |
| Licenze e attribuzioni | Lolly registra la licenza di ogni fonte usata da un file e prepara le attribuzioni dovute; [Diritti e attribuzioni delle opere creative](/info/creative-rights.html) spiega cosa registra e dove vengono scritte le attribuzioni. Non ottiene le autorizzazioni sui diritti. |
| Reportistica | Conteggi di utilizzo e download delle risorse, attività degli strumenti e delle esportazioni, dashboard e un registro di audit. L'attribuzione dell'utilizzo segue la policy di telemetria dell'installazione; l'impostazione predefinita per l'attribuzione richiede il consenso. |
| Distribuzione | Link con scadenza e revocabili, raccolte condivise, accesso ospite e consegna alle destinazioni configurate dell'organizzazione. |
| Una pagina pubblica del brand | Lolly scrive una [pagina del brand](/info/brand-page.html) statica, da Lolly Design System Setup o dalla riga di comando: loghi, colori, caratteri, regole ed esempi per le persone, con token, `DESIGN.md` e skill per gli agenti. Ospiti tu la cartella oppure un amministratore attiva l'[hosting della pagina del brand](/info/work-design-system-administration.html#host-a-brand-page) in Lolly Work, disattivato per impostazione predefinita. |

[Catalogo e contenuti](/info/work-catalog.html), [Approvazioni](/info/work-approvals.html) e [Policy e governance](/info/work-governance.html) descrivono queste funzionalità e la loro configurazione.

<!--i:eti-checklist-->
## Valuta il flusso di lavoro combinato

Usa [la sequenza di produzione di una card per eventi](/info/dam-production.html) per verificare accesso alle fonti, modifiche consentite, revisione dell'output e consegna con la tua libreria. [Cosa viene eseguito e dove](/info/compare.html#what-runs-where) elenca i limiti comuni a ogni confronto. Una connessione alla fonte da sola non costituisce una partnership con il fornitore né una qualificazione per ogni tenant.

[Lolly a confronto](/info/positioning.html) contiene il confronto delle funzionalità. I nomi dei fornitori identificano i prodotti confrontati. Lolly non è affiliato a essi.
