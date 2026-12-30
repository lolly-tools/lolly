# Lolly Batch og Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** lager mange versjoner av ett design, for eksempel en plakat for hver by. **Lolly Multi-edit** gjør én endring, for eksempel en ny dato, i flere lagrede design.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Lag mange versjoner av ett design

::: steps
- <!--i:eti-image--> **Velg et design.** Trykk på **Make many versions** i eksportpanelet til et verktøy, eller åpne [Lolly Batch](/#/batch) og velg en mal.
- <!--i:eti-table--> **Fyll radene.** Skriv, lim inn celler fra et regneark eller trykk på **Importer CSV**.
- <!--i:eti-eye--> **Se på en rad.** Trykk på øyet ved siden av malen.
- <!--i:eti-download--> **Trykk på Rendre.** Alle radene lastes ned i én `.zip`.
:::

![Et ark i Batch med fire diplomer, ett navn på hver rad](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

For en kampanje i flere kanaler, størrelser og språk bruker du [Content Matrix og Campaign Factory](/info/content-factory.html).

::: details Fyll rader fra Excel, Google Sheets eller Airtable
- **Lim inn** en blokk med celler, eller importer en `.csv`- eller `.xlsx`-fil. Importen legger til rader eller erstatter batchen.
- **Koble til et ark** med **Flere handlinger** og så **Connect sheet**, for Google Sheets, Airtable eller en arbeidsbok.
- **Spalter**, under rutenettet, viser flere felt. **Fyll**-knappen til en kolonne fyller hele kolonnen, og **Designtoken** der kobler en farge eller størrelse til et token ([Koble mange dokumenter på én gang](/info/token-workflows.html#link-many-documents-at-once)).
- Limer du inn i en celle med eksportinnstillinger, spør Lolly hvilket felt hver kolonne skal fylle.
:::

::: details Angi filnavn, formater og størrelser
**Eksportinnstillinger**, ved siden av **Rendre**, har navnet på ZIP-filen, standardformatet, enhetene og DPI. Der kan du også eksportere radene som CSV eller sende dem til et utskriftsark.

Åpne **Spalter** for å gi hver rad egen bredde, høyde, enhet og DPI. En rad med eget format, egen størrelse eller eget filnavn bruker ikke standardverdiene.
:::

::: details Velge rader og celler
- **Rader.** Kryss av for en rad, eller Shift-klikk på en ny avkrysningsboks for et område. Den øverste avkrysningsboksen velger siden, og **Select all *N* rows** tar med de andre sidene. Bruk så **Apply to selected**, **Edit input**, **Duplikat**, **Fjern**, **Export selected CSV** eller **Print selected rows**. **Undo remove** henter tilbake de siste radene.
- **Celler.** Dra, Shift-klikk eller bruk Shift+piltastene. **Copy cells** (Ctrl+C eller Command+C) kopierer dem til et regneark. Én innlimt verdi fyller alle de valgte cellene.
- **Taster.** Enter redigerer en celle. Shift+mellomrom velger raden. Ctrl+A eller Command+A velger alle cellene på alle sidene, eller alle radene når du står i en avkrysningsboks. Escape fjerner utvalget.
:::

::: details Lagre en batch, eller åpne en mappe som rader
**Økter** lagrer alle radene i rutenettet som én batch i Prosjekter. **Folders…**, i den samme menyen, åpner en mappe i Prosjekter med én rad for hvert lagrede arbeid.
:::

::: details Bruk de samme innstillingene igjen
Etter en nedlasting har **Make another** i eksportpanelet to valg. **Same settings with a different file** beholder innstillingene for resultatet. **A different use for this piece** åpner designet i Batch slik at du kan endre størrelse eller format.

For å lagre et oppsett i Batch velger du rader og åpner **Flere handlinger → Saved setups**, eller trykker på **Alt+Shift+R**. Et oppsett har malversjonen, format, størrelse, enhet, DPI og innstillingene du krysser av for, men ikke innholdet. **Pin** beholder opptil ti oppsett ved siden av de ti nyeste.

**Apply to selected** viser filnavn, størrelser og prøver før du gjengir. Hvis en rad mislykkes, gjengir **Prøv igjen** originalen på nytt. For å bruke en rettelse redigerer du raden og velger **Review corrected row**.
:::

::: details Batch eller Rendre mappe
Vil du gjengi lagret arbeid på nytt uten et rutenett, velger du det i Prosjekter og trykker på **Rendre utvalg**, eller velger **Rendre mappe** ([Finn noe du har lagret](/info/find-your-work.html#find-something-you-saved)).
:::

### Begynn med et opptak

Gjør et foredrag eller et intervju om til sitatkort og audiogrammer.

1. Velg **Flere handlinger** og så **Start from a recording**, og velg en lyd- eller videofil.
2. **Spill av** hvert utdrag og kryss av for dem du vil beholde.
3. Velg **Quotes**, **Audiograms** eller begge, og så **Legg til**. Hvert utdrag blir en rad.

Sjekk navn og tall, for talegjenkjenning kan høre feil.

::: details Filstørrelse, talemodell og Content Credentials
Lolly finner utdragene på enheten din. Første gang lastes talemodellen ned. Filer på opptil 250 MB virker. Pilene på et utdrag flytter starten og slutten ett ord om gangen.

En Quote-rad lar navnet på den som snakker, stå tomt slik at du kan fylle det ut. En Audiogram-rad har teksting og gjengis som MP4, og lydklippet lagres i ressursene dine.

Så lenge **Content Credentials** er krysset av, [registrerer hvert klipp og audiogram hvilket opptak det kommer fra](/info/exporting.html#content-credentials-c2pa). I en terminal bruker du [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Fargevarianter og temaer per rad

Gi hver rad sin egen fargevariant, eller lys og mørk, i kolonnen `_themes` i CSV-filen. For eksempel `{"":"dark","colourway":"beach"}`. Rutenettet har ingen kontroll for dette ennå. En rad fra et lagret arbeid beholder valgene arbeidet ble lagret med.

::: details Tomme celler, feil og terminalen
En tom celle eller `{}` bruker standardvalgene i designsystemet. En celle Lolly ikke kan lese, står som et problem, og raden bruker standardvalgene.

I en terminal leser `lolly batch rows.csv --document=card.json` den samme kolonnen.

- En `theme`-kolonne tar ett navn, for eksempel `beach` eller `dark`. Et navn designsystemet ikke har, stopper batchen før noen fil er skrevet.
- `--theme=<name>` eller `--_themes=<json>` gjelder alle radene. Radens egen celle går foran.
- `--export=<format>` eller `--format=<format>` angir formatet for alle radene. Radens egen `format`-celle går foran.
- `--themes` virker ikke med en batch, fordi det skriver én fil for hvert tema.
:::

### Et språk for hver rad

Et verktøy med egne tekster, som Certificate, kan ha en `language`-kolonne med en kode som `de`, `ja` eller `ar`. Teksten og datoen kommer da på det språket. Arabisk og urdu leses fra høyre til venstre. En tom celle bruker appens språk, og et språk uten oversettelse kommer på engelsk.

### Oversett rader

1. Kryss av for radene og trykk på **Translate**.
2. Velg språkene. Hver rad får én kopi for hvert språk.
3. Åpne **Exceptions**. Rett et utkast i arket, eller trykk på **Accept**.

Chrome og Edge på en datamaskin skriver utkastene på enheten din, og teksten sendes ikke noe sted. I andre nettlesere beholder kopiene den opprinnelige teksten, slik at et menneske kan oversette den.

::: details Hva som oversettes, og samarbeid med en oversetter
Første gang et språk brukes, lastes det ned til nettleseren.

Lenker, `{{placeholders}}`, navn i navnefeltene på en rad og navnene i rommet **Writing** i designsystemet ditt blir som de er. Tabeller inne i en rad, og Design-lag uten et navngitt felt, beholder den opprinnelige teksten.

**Exceptions** viser utkast ingen har godtatt, tall som er endret, og tekst som er kuttet eller svært liten. Den finner ikke tekst som dekker noe annet, så se på forhåndsvisningen også.

For en oversetter trykker du på **Translate** igjen og velger **Eksporter**. Oversetteren fyller ut oversettelseskolonnen i CSV-filen, og **Importer** legger teksten i radene den hører til.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Rediger flere lagrede design sammen

1. I **Prosjekter** velger du fra to til åtte lagrede design og trykker på **Rediger sammen**. I Batch velger du rader og trykker på **Edit side by side**.
2. Endre et felt under **Delt**. Alle design med det feltet endres.
3. Klikk på et kort for å endre bare det designet.
4. Trykk på **Lagre alle**, eller **Last ned alle** for én `.zip`.

Hvert kort beholder sin egen fargevariant og sitt eget lyse eller mørke utseende.

::: details Delte felt, enkeltdesign og tastatursnarveier
- **Delt** har feltene som to eller flere design har felles. To design fra samme verktøy har alle feltene felles.
- Hvert design har sitt eget sammenfoldede kort med de andre feltene, formatet, størrelsen og **Last ned**.
- Klikk på tekst, en pris eller en logo i et design for å gå til feltet. **Alt+Click** går til det samme feltet under **Delt**.
- **Alt+ArrowUp** og **Alt+ArrowDown** flytter til samme felt i forrige eller neste design.
- **Filtrer felt…** begrenser alle kortene på én gang. **Inndatahandlinger**, under **Delt**, kobler et designtoken i alle designene.
- **Side** blar gjennom design med flere sider. **Play / Pause** og tidslinjen kjører alle videoene samtidig.
:::

::: details Grenser
- Lolly Multi-edit åpner opptil åtte design. Har du flere, velger du **Rediger som ark** i Prosjekter for å åpne dem som rader i Batch.
- En `#/multi`-lenke virker bare på din egen enhet. Du kan ikke dele den.
- Mapper kan ikke åpnes i Multi-edit. Søkefeltet dekker ikke Multi-edit.
:::

<!--i:eti-map-pin-->
## Veien videre

- [Eksporter en fil](/info/exporting.html)
- [Maler](/info/templates.html)
- [Finn og gjenopprett arbeidet ditt](/info/find-your-work.html)
