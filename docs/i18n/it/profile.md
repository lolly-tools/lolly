# Profili

Scrivi una volta il tuo nome e i tuoi contatti, e gli strumenti li inseriscono per te: in un biglietto da visita, una firma email, un badge o un certificato. Il tuo profilo resta sul tuo dispositivo, e non ti serve un account.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Cosa contiene un profilo

Apri **Impostazioni → Preferenze → I tuoi dati**, compila i campi che vuoi e premi **Salva profilo**. Tutti i campi sono facoltativi.

![I tuoi dati nelle Impostazioni](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **I tuoi dati** - nome, email, telefono, città, paese e una foto.
- <!--i:sliders--> **Le tue preferenze** - tema, colourway, accessibilità e [il resto delle Impostazioni](/info/dashboard.html).
- <!--i:folder--> **Il tuo lavoro** - sessioni salvate, immagini caricate e conteggi delle attività.

<!--i:eti-pen-->
## Come gli strumenti usano il tuo profilo

**Per compilare i campi.** Uno strumento che ha bisogno del tuo nome parte con il tuo. Puoi cambiare il valore nello strumento, e il profilo resta lo stesso.

**Per attribuirti il lavoro.** Attiva **Usa i miei dati per creare** per mettere nome e contatti nei file che esporti e nei lavori di Lolly Batch. L'interruttore è disattivato finché non lo attivi. Quando è disattivato, il file indica comunque che è stato creato con Lolly.

<!--i:eti-users-->
## Tu, un team o un ruolo

Un profilo può essere tuo, di un team o di un ruolo. Per un team, usa il nome, la casella email comune e il logo del gruppo, poi invia a tutti lo stesso file del profilo. Per un ruolo, come chi organizza un evento, carica quel profilo per l'evento e poi torna al tuo.

<!--i:eti-copy-->
## Conservane diversi, usane uno

Lolly usa un profilo alla volta. Per passare a un altro, vai in **Impostazioni → Preferenze → Spazio di archiviazione**:

::: steps
- <!--i:eti-download--> **Salva questo** Premi **Esporta i miei dati**, poi dai al file `.zip` il nome del profilo.
- <!--i:eti-trash--> **Svuota l'app** Premi **Cancella tutti i miei dati**.
- <!--i:eti-upload--> **Carica l'altro** Premi **Importa dati…** e scegli il suo file.
:::

::: warning Esporta prima di cancellare
**Cancella tutti i miei dati** rimuove da questo dispositivo il lavoro salvato. Il file esportato è la tua copia.
:::

::: details Due profili insieme, e importare senza cancellare
Per usarne due insieme, usa un secondo profilo del browser, un altro account utente o un'altra copia installata dell'app web.

Se importi senza cancellare, i due profili si uniscono. Sessioni e immagini si aggiungono, e dove entrambi hanno lo stesso elemento resta il salvataggio più recente. I tuoi dati restano, e i campi vuoti prendono i valori del file. [Porta il tuo lavoro su un altro dispositivo](/info/find-your-work.html#move-your-work-to-another-device) elenca cosa contiene il file.
:::

<!--i:eti-lock-->
## Privacy

Il tuo profilo è salvato su questo dispositivo. I tuoi dati possono lasciare il dispositivo in un backup o in una copia di Sync, nei contenuti che condividi o esporti, e quando ti registri per le Content Credentials.

**Cancella tutti i miei dati** svuota questo dispositivo. Non cancella le copie presso il tuo servizio di archiviazione o la tua organizzazione. Leggi l'[Informativa sulla privacy](/info/privacy.html).

::: details I profili in un'organizzazione che usa Lolly Work
Quando accedi al [Lolly di un'organizzazione](/info/organisation.html), le sue regole possono compilare o bloccare i campi del profilo. Un campo bloccato ha un lucchetto.

Un file di profilo di team non rende nessuno membro e non sostituisce un account di lavoro. **Usa i miei dati per creare** controlla l'attribuzione nelle tue esportazioni. Accesso, lavoro condiviso, telemetria e registri di audit [sono cose separate](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profilo, design system e funzionalità

- **Profilo** - tu, il tuo team o il tuo ruolo.
- **Sistema di design** - i colori, i font e i loghi che usa ogni strumento. Leggi [Lolly Design System Setup](/info/brand-studio.html).
- **Funzionalità** - ciò che l'app e i suoi strumenti sanno fare.
- **Profilo dei contenuti** - un'impostazione di build che sceglie gli strumenti e il catalogo di un'installazione. Leggi il [Glossario](/info/glossary.html).
- **`profile` in un link** - il [profilo colore](/info/url-parameters.html#print) di un'esportazione.
- **Identità verificata** - un certificato facoltativo che collega la tua email alle esportazioni che firmi. **Usa i miei dati per creare** decide se viene incorporato. Leggi [Content Credentials](/info/content-credentials-identity.html).

Chi crea strumenti può leggere [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) e [`host.profile`](/info/host-api.html#host-profile).
:::
