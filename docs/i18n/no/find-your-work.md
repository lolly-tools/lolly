# Finn og gjenopprett arbeidet ditt

Lolly lagrer arbeidet ditt i nettleseren eller appen du brukte. Finn det som passer deg, i tabellen:

| Hva du gjorde | Hvor du skal se |
|---|---|
| Trykket på **Lagre som** eller **Lagre** | [**Prosjekter**](#find-something-you-saved) |
| Trykket på **Last ned** | [Nedlastingsmappen](#find-a-file-you-downloaded) og **Ressurser** |
| Lagret ikke, i et [verktøy som lagrer mens du arbeider](#which-tools-save-as-you-work) | **Prosjekter** og [**Historikk**](#go-back-to-an-earlier-version) |
| Lagret ikke, i et annet verktøy | Fanen du arbeidet i, til du lukker den |
| Slettet det i appen | [**Papirkurv**](#get-back-something-you-deleted), i 30 dager |

::: figure find-your-work-places
Hvor Lolly lagrer arbeidet ditt
:::

Med [Sync](/info/sync.html) på har de andre enhetene dine også arbeidet ditt.

::: details Finn delt arbeid i Lolly Work (valgfritt)
Logg inn i organisasjonens Lolly og se i **Prosjekter → Teamprosjekter**. Der ser du øktene du har tilgang til, på alle enheter. Innlogging henter ikke tilbake det personlige arbeidet ditt.

I et [samarbeid i Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) venter du på **Saved to work** før du går. Mangler et delt prosjekt, sjekker du at du er i riktig arbeidsområde, og spør så den driftsansvarlige om tilgang. Kopien på organisasjonens server forsvinner ikke når du sletter nettleserdata.
:::

<!--i:eti-search-->
## Finn noe du har lagret

1. Trykk på **Hjem** øverst til venstre i verktøyet.
2. Åpne fanen **Prosjekter**, et mappeikon på en telefon.
3. Åpne mappen til prosjektet, eller skriv i søkefeltet nederst på skjermen.

Et arbeid har filnavnet du skrev, eller navnet på verktøyet hvis du ikke skrev noe. Når du åpner det, kommer alle innstillingene tilbake.

Finner du ikke et arbeid?

- Se i [papirkurven](#get-back-something-you-deleted).
- Søk i en mappe dekker den mappen og undermappene. Velg **Search all projects** for å søke i resten.
- En annen nettleser, et privat vindu eller en annen enhet begynner tom. Bruk [Sync](/info/sync.html) eller [flytt arbeidet ditt](#move-your-work-to-another-device).
- Sjekk hvilken konto og hvilket arbeidsområde du har åpent.

::: details Arbeide med Prosjekter

- **Mapper.** Legg økter i mapper, og mapper i mapper. Dra en flis til en mappe, eller velg **Flytt til…**. En melding tilbyr deretter **Angre**.
- **Visningsalternativer**, knappen med glidebrytere øverst til høyre, har **Rutenett**, **Kort** og **Liste**. Sorter etter navn, dato lagt til, sist endret, størrelse eller, i en mappe, verktøy.
- **Ny ressurs** åpner velgeren. Velg **Maler** for å begynne med en lagret mal.
- **Velge flere** på en datamaskin: kryss av for fliser, dra en ramme rundt dem eller Shift-klikk. Velg så **Rendre utvalg**, **Flytt til…**, **Ny mappe** eller **Slett**.
- **Rediger sammen** åpner fra to til åtte økter side om side. **Rediger som ark** åpner det du har valgt, som rader i batch-rutenettet.
- **Rendre mappe** eksporterer alle øktene i en mappe og undermappene som én `.zip`.
- **Menyen på en flis** har **Del lenke**, **Gi nytt navn**, **Duplikat** og **Flytt til…**. Høyreklikk på flisen, eller trykk på **•••** på en telefon. En lenke har ikke med bilder fra enheten din. Se [Del arbeidet ditt](/info/using.html#sharing-your-work).
- **Vis økter** viser bare arbeid laget med bestemte verktøy. Kryss av for verktøyene i galleriet først.

![Visningsalternativer i Prosjekter](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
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
## Hvis du lukket fanen eller forlot verktøyet

- **Du lukket fanen.** Arbeid du ikke hadde lagret, er borte, unntatt i [verktøy som lagrer mens du arbeider](#which-tools-save-as-you-work). Åpne det arbeidet fra **Prosjekter**.
- **Du lastet siden på nytt.** Innstillingene kommer tilbake. I et verktøy som ikke lagrer mens du arbeider, er bilder og filer fra enheten borte, og det samme er tekst på én linje med mer enn 150 tegn.
- **Du trykket på Hjem eller tilbakeknappen i appen.** Lolly spør om endringer du ikke har lagret. **Save & leave** lagrer dem, og **Forlat likevel** forkaster dem.

::: warning Du får ikke spørsmål når du lukker fanen
Lukker du fanen, laster siden på nytt eller bruker nettleserens egen tilbakeknapp, får du aldri spørsmål. Trykk på **Lagre som**, eller **Lagre** i eksportpanelet, før du forlater et verktøy.
:::

**Valgte du Forlat likevel ved en feil**, åpner du siden **Historikk**, finner endringene under **Endringer** og trykker på **Åpne som en kopi**. Historikk beholder forkastede endringer i 30 dager, bare i verktøy som lagrer mens du arbeider.

::: details Verktøy som lagrer mens du arbeider
I nettappen lagrer alle verktøy som lager et dokument, mens du arbeider, for eksempel Lolly Design, Lolly Chart, Text og QR Code. Den første endringen legger arbeidet i **Prosjekter**.

Disse lagrer ikke mens du arbeider:

- verktøy som arbeider med en fil du tar med, som Redact eller Sign. Lolly beholder aldri en kopi av den filen.
- verktøy som tar opp, som Record og Lolly Screen Capture
- et verktøy uten noe å endre, som Countdown
- skrivebords- og mobilappene
- alle verktøy mens du arbeider direkte sammen med noen andre

Åpner du verktøyet igjen fra startskjermen, begynner du på et nytt arbeid. Åpne det forrige fra **Prosjekter**.

**3D og Lolly Darkroom** beholder ikke en fil du laster inn i dem, for eksempel en 3D-modell eller en LUT. Ta vare på originalen, for verktøyet ber om filen igjen.

**Med Sync på** sendes arbeidet til de andre enhetene dine. Tidligere versjoner blir på enheten der de ble laget.

**I to faner** beholdes det som ble lagret sist. Det andre arbeidet ligger under **Beskyttede utkast** i Historikk, med **Åpne utkast som en kopi**.
:::

::: details Når du må lagre selv
En merknad ved siden av redigeringskontrollene viser hva du bør ta vare på.

- **Et verktøy som arbeider med filen din:** lagre innstillingene og ta vare på originalfilen.
- **Et opptaksverktøy, eller et hjelpeverktøy uten Lagre:** lagre eller last ned resultatet før du går.
- **Et privat samarbeid du ble med i:** du har en midlertidig kopi. Lagre din egen før økten er over. Den som inviterte deg, beholder dokumentet og historikken.
:::

<!--i:eti-download-->
## Finn en fil du har lastet ned

Se i nettleserens liste over nedlastinger. Lolly får ikke vite hvor nettleseren la filen.

Kom det ingen fil, trykker du på **Prøv nedlastingen på nytt**, under **Last ned**, før du forlater verktøyet. I Chrome, Edge og andre Chromium-nettlesere kan du velge mappe med **Lagre fil…**.

Lolly tar også vare på:

- **En kopi av filen**, i **Ressurser** under **Opplastingene dine**. For en video eller en fil over 50 MB får du spørsmål først, og en zip kopieres ikke. For å stoppe kopiene slår du av **Lagre rendringene mine i biblioteket mitt** i **Innstillinger → Preferanser → Renderingene dine**.
- **Innstillingene fra de siste 24 nedlastingene**, under **Nylige eksporter** i **Prosjekter**. Bilder og filer fra enheten din er ikke med.

::: details I skrivebords- og mobilappene

- **Skrivebord:** filene legges i en **Lolly**-mappe i mappen **Nedlastinger**. Trykk på **Vis i mappe** under **Last ned**, eller velg **Open Exports Folder** i **Window**- eller **Exports**-menyen. Den andre filen med samme navn lagres som «navn (1)».
- **iPhone og iPad:** bilder og videoer legges i **Bilder**. Alle filer er også i **Filer**-appen, under **Lolly**. Lolly kan legge til i Bilder, men kan ikke lese biblioteket ditt. For andre filer, eller uten tillatelse, åpnes delingsarket. For å endre tillatelsen åpner du **Innstillinger → Apper → Lolly → Bilder** på enheten.
- **Android:** delingsmenyen åpnes. Velg hvor filen skal.

På iPhone, iPad og Android erstatter en ny fil en tidligere fil med samme navn.
:::

<!--i:eti-history-->
## Gå tilbake til en tidligere versjon

I [verktøy som lagrer mens du arbeider](#which-tools-save-as-you-work):

1. Trykk på **Historikk**, klokkeknappen ved siden av **Angre** og **Gjør om**. På en telefon trykker du på **•••** først.
2. Finn versjonen etter dato og klokkeslett.
3. Trykk på **Åpne som en kopi**. Kopien ligger i **Prosjekter**, og arbeidet du hadde åpent, er som før.

For å ta vare på en versjon trykker du på **Name version**, skriver et navn og trykker på **Keep milestone**.

I alle verktøy går **Angre** tilbake gjennom de siste 100 endringene til du forlater verktøyet eller laster siden på nytt. Med Sync på setter [**Gjenopprett en tidligere kopi**](/info/sync.html#how-sync-keeps-your-work-safe) alt på enheten tilbake til en tidligere dag.

::: details Panelet og siden Historikk
**Panelet.** I Lolly Design ligger **Historikk** på topplinjen. I verktøy uten **Angre** er det ved siden av **Hjem**.

- Rader med **Automatisk kontrollpunkt** lages mens du arbeider. Rader med **Lagret versjon** er gangene du har lagret.
- **Beskyttede utkast** har de siste endringene dine mellom kontrollpunktene.
- **Lolly Compare** og **Kontroller ressurser** hjelper deg å velge en versjon.
- **All historikk på denne enheten** viser alt du har laget.

**Siden.** I nettappen trykker du på klokkeknappen øverst til høyre på startskjermen, eller åpner `#/history`.

- **Nylig** har arbeidene dine, med **Gjenoppta**.
- **Endringer** har kontrollpunkter, nedlastinger og resultater fra Convert. En nedlasting har **Reopen settings**.
- **Milestones** har versjonene med navn.

I skrivebords- og mobilappene åpner klokkeknappen **Det siste arbeidet ditt**, med de siste lagrede øktene og eksportene.

**Hvor lenge versjonene beholdes.** Lolly beholder ett automatisk kontrollpunkt i minuttet for den siste timen, ett i timen for det siste døgnet, ett om dagen i 30 dager og deretter ett i uken. Lagrede og navngitte versjoner blir værende. Når du sletter et arbeid, flyttes versjonene til **Papirkurv**.

Når Historikk er full, fjerner Lolly først de eldste automatiske kontrollpunktene for arbeider du ikke har åpnet på 30 dager. Det du lagrer, beholdes fortsatt som gjeldende arbeid, og Historikk viser en merknad hvis det ikke kunne beholdes som en versjon.
:::

<!--i:eti-folder-move-->
## Flytt arbeidet ditt til en annen enhet

| For å | Bruk |
|---|---|
| Holde enhetene dine like | [Sync](/info/sync.html) |
| Flytte alt én gang | **Eksporter dataene mine**, nedenfor |
| Sende ett design eller prosjekt | [En .lolly-fil](/info/using.html#the-lolly-file) |

1. På den gamle enheten åpner du **Innstillinger → Preferanser → Lagring** og trykker på **Eksporter dataene mine** under **Flytt til en annen enhet**. Du får én `.zip`-fil.
2. Kopier filen til den nye enheten.
3. På den nye enheten trykker du på **Importer data…** på samme sted, velger filen og trykker på **Importer**.

Importen sletter ingenting. Finnes noe på begge enhetene, beholdes det som ble lagret sist. Opplysningene dine på den nye enheten blir stående, og tomme felt fylles ut.

::: details Hva sikkerhetskopien inneholder

- **Med i filen:** profilen din, mapper, papirkurven, maler og favoritter; lagrede økter; opplastede bilder, skrifter og logoer; kopier av nedlastingene dine; designsystemer; innstillinger; resultater fra Convert; og versjonshistorikk fra nettappen.
- **Ikke med i filen:** innlogginger, nøkler, passordfrasen for Sync, listen over nylige nedlastinger, nedlastinger for bruk uten nett og AI-modeller.
- **Versjonshistorikk** er bare med i denne filen, ikke i Sync eller en `.lolly`-fil. Er historikken for stor, utelates de eldste automatiske kontrollpunktene, og eksporten viser hvor mange.
- **En Sync-kopi** åpnes også med **Importer data…**. En kryptert kopi krever passordfrasen din.
- **Export my data & render everything** legger til en ekstra zip, med hver lagrede økt som en ferdig fil.
- **Terminalappen** har sitt eget format for sikkerhetskopier, som de andre appene ikke kan lese.

[Dataoverføring](/info/data-transfer.html) beskriver hele formatet.
:::

<!--i:eti-globe-->
## Hvis du sletter nettleserdataene dine

::: warning Arbeidet ditt forsvinner når du sletter dataene til dette nettstedet
Lolly kan ikke hente det tilbake. Trykk først på **Eksporter dataene mine** i **Innstillinger → Preferanser → Lagring**, og oppbevar filen et annet sted.
:::

Du mister lagret arbeid, bilder, skrifter, designsystemer, versjonshistorikk og nedlastinger for bruk uten nett. Du har fortsatt filer du har lastet ned, en fil fra **Eksporter dataene mine**, en [Sync](/info/sync.html)-kopi og lenker du har delt.

![Lagring i Innstillinger på en telefon](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Slett alle mine data**, nederst i Lagring, ber deg skrive et ord og slår av Sync. Deretter fjernes de samme tingene fra nettleseren, sammen med profilen din, innstillingene, papirkurven, resultatene fra Convert og AI-modellene.

**Når det er lite plass**, kan nettleseren tømme Lollys lagring av seg selv. For å be nettleseren beholde arbeidet ditt åpner du **Innstillinger → Preferanser → Tilgjengelig offline** og trykker på **Beskytt nedlastinger**. Ser du **Protected** der, har nettleseren sagt ja. Hvis ikke bør du ha en fersk eksport liggende.

Skrivebords- og mobilappene berøres ikke når du tømmer en nettleser. [Innstillinger](/info/dashboard.html#storage) har knappene som frigjør plass.

::: details Hvor skrivebords- og mobilappene lagrer økter
Det er én fil for hver lagrede økt, i en `saved-state`-mappe:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, eller samme sti under `$XDG_DATA_HOME`
- iPhone, iPad og Android: i appens egen lagring, som Filer-appen ikke viser

Bilder av øktene ligger i `saved-state/previews/`. Opplastede bilder og designsystemer ligger i appens interne lagring. Terminalappen og kommandolinjen [leser den samme mappen](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Få tilbake noe du har slettet

Trykk på **Angre** i meldingen som kommer etter at du har slettet noe. Senere, innen 30 dager:

1. Åpne **Papirkurv** i **Prosjekter**, i **Ressurser → Opplastingene dine** eller i **Innstillinger → Preferanser → Lagring**.
2. Trykk på **Gjenopprett** ved siden av elementet. Det går tilbake til mappen sin.

Lagrede økter, mapper, opplastinger og skrifter havner i papirkurven, og en økt beholder versjonshistorikken der. **Slett for godt** og **Tøm papirkurven** fjerner ting for alltid.

::: warning Noe slettes med en gang
Et designsystem, en logo eller profilbildet ditt havner ikke i papirkurven. Kommandolinjen og terminalappen sletter også med en gang.
:::

En fil fra **Eksporter dataene mine**, eller **Gjenopprett en tidligere kopi** i Sync, kan hente tilbake det papirkurven ikke har.
