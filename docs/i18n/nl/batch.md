# Lolly Batch en Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** maakt veel versies van één ontwerp, zoals een poster voor elke stad. **Lolly Multi-edit** voert één wijziging, zoals een nieuwe datum, door in meerdere opgeslagen ontwerpen.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Veel versies van één ontwerp maken

::: steps
- <!--i:eti-image--> **Kies een ontwerp.** Druk in het exportpaneel van een tool op **Make many versions**, of open [Lolly Batch](/#/batch) en kies een sjabloon.
- <!--i:eti-table--> **Vul de rijen.** Typ, plak cellen uit een spreadsheet of druk op **CSV importeren**.
- <!--i:eti-eye--> **Bekijk een rij.** Druk op het oog naast het sjabloon.
- <!--i:eti-download--> **Druk op Renderen.** Elke rij wordt in één `.zip` gedownload.
:::

![Een Batch-blad met vier certificaten, met op elke rij één naam](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Voor een campagne met meerdere kanalen, formaten en talen gebruik je [Content Matrix en Campaign Factory](/info/content-factory.html).

::: details Rijen vullen vanuit Excel, Google Sheets of Airtable
- **Plak** een blok cellen, of importeer een `.csv`- of `.xlsx`-bestand. Het importeren voegt rijen toe of vervangt de batch.
- **Koppel een spreadsheet** met **Meer acties** en daarna **Connect sheet**, voor Google Sheets, Airtable of een werkmap.
- **Kolommen**, onder het raster, toont meer invoer. De knop **Fill** van een kolom vult de hele kolom, en **Designtoken** daar koppelt een kleur of grootte aan een token ([Veel documenten tegelijk koppelen](/info/token-workflows.html#link-many-documents-at-once)).
- Plak je in een cel met exportinstellingen, dan vraagt Lolly welke invoer elke kolom vult.
:::

::: details Bestandsnamen, formaten en afmetingen instellen
**Exportinstellingen**, naast **Renderen**, bevat de naam van het ZIP-bestand, het standaardformaat, de eenheden en de DPI. Je kunt de rijen daar ook als CSV exporteren of naar een drukvel sturen.

Open **Kolommen** om elke rij een eigen breedte, hoogte, eenheid en DPI te geven. Een rij met een eigen formaat, afmeting of bestandsnaam gebruikt de standaardwaarden niet.
:::

::: details Rijen en cellen selecteren
- **Rijen.** Vink een rij aan, of klik met Shift op een tweede selectievakje voor een bereik. Het bovenste selectievakje selecteert de pagina, en **Select all *N* rows** voegt de andere pagina's toe. Gebruik daarna **Apply to selected**, **Edit input**, **Duplicaat**, **Verwijderen**, **Export selected CSV** of **Print selected rows**. **Undo remove** haalt de laatste rijen terug.
- **Cellen.** Sleep, klik met Shift of gebruik Shift+pijltoetsen. **Cellen kopiëren** (Ctrl+C of Command+C) kopieert ze voor een spreadsheet. Eén geplakte waarde vult elke geselecteerde cel.
- **Toetsen.** Enter bewerkt een cel. Shift+spatie selecteert de rij. Ctrl+A of Command+A selecteert elke cel op elke pagina, of elke rij als je op een selectievakje staat. Escape heft de selectie op.
:::

::: details Een batch bewaren, of een map als rijen openen
**Sessies** bewaart elke rij van het raster als één batch in Projecten. **Folders…**, in hetzelfde menu, opent een map uit Projecten met één rij voor elk opgeslagen ontwerp.
:::

::: details Dezelfde instellingen opnieuw gebruiken
Na een download heeft **Make another** in het exportpaneel twee keuzes. **Same settings with a different file** houdt de uitvoerinstellingen. **A different use for this piece** opent het ontwerp in Batch, waar je de afmeting of het formaat wijzigt.

Wil je in Batch een setup bewaren, selecteer dan rijen en open **Meer acties → Saved setups**, of druk op **Alt+Shift+R**. Een setup bevat de sjabloonversie, het formaat, de afmeting, de eenheid, de DPI en de instellingen die je aanvinkt, zonder de inhoud. **Pin** houdt maximaal tien setups naast de tien meest recente.

**Apply to selected** toont de bestandsnamen, afmetingen en voorbeelden voordat je rendert. Mislukt een rij, dan rendert **Opnieuw proberen** het origineel nog eens. Heb je iets verbeterd, bewerk dan de rij en kies **Review corrected row**.
:::

::: details Batch of Map renderen
Wil je opgeslagen ontwerpen opnieuw renderen zonder raster, selecteer ze dan in Projecten en kies **Selectie renderen**, of kies **Map renderen** ([Iets terugvinden dat je hebt opgeslagen](/info/find-your-work.html#find-something-you-saved)).
:::

### Beginnen met een opname

Maak van een lezing of een interview citaatkaarten en audiogrammen.

1. Kies **Meer acties** en daarna **Start from a recording**, en kies een audio- of videobestand.
2. Luister met **Afspelen** naar elk fragment en vink aan wat je wilt houden.
3. Kies **Quotes**, **Audiograms** of allebei en daarna **Toevoegen**. Elk fragment wordt een rij.

Controleer namen en getallen, want spraakherkenning kan ze verkeerd verstaan.

::: details Bestandsgrootte, spraakmodel en Content Credentials
Lolly zoekt de fragmenten op je apparaat. De eerste keer wordt het spraakmodel gedownload. Bestanden tot 250 MB werken. Met de pijlen bij een fragment verschuif je het begin en het einde woord voor woord.

In een Quote-rij blijft de naam van de spreker leeg, zodat je die zelf invult. Een Audiogram-rij heeft ondertitels en wordt als MP4 gerenderd. Het geluidsfragment wordt in je assets opgeslagen.

Zolang **Content Credentials** is aangevinkt, legt elk fragment en elk audiogram vast [uit welke opname het komt](/info/exporting.html#content-credentials-c2pa). In een terminal gebruik je [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourways en thema's per rij

Geef elke rij een eigen kleurvariant, of licht en donker, in de kolom `_themes` van de CSV. Bijvoorbeeld `{"":"dark","colourway":"beach"}`. In het raster kun je dit nog niet instellen. Een rij uit een opgeslagen ontwerp houdt de keuzes waarmee het is opgeslagen.

::: details Lege cellen, fouten en de terminal
Bij een lege cel of `{}` gelden de standaardwaarden van het design system. Een cel die Lolly niet kan lezen, wordt als probleem gemeld, en die rij krijgt de standaardwaarden.

In een terminal leest `lolly batch rows.csv --document=card.json` dezelfde kolom.

- In een kolom `theme` staat één naam, zoals `beach` of `dark`. Kent het design system die naam niet, dan stopt de batch voordat er een bestand is geschreven.
- `--theme=<name>` of `--_themes=<json>` geldt voor elke rij. De cel van een rij zelf gaat voor.
- `--export=<format>` of `--format=<format>` stelt het formaat van elke rij in. De cel `format` van een rij zelf gaat voor.
- `--themes` werkt niet met een batch, omdat het één bestand per thema schrijft.
:::

### Een taal voor elke rij

Een tool met eigen teksten, zoals Certificate, kan een kolom `language` hebben met een code zoals `de`, `ja` of `ar`. De teksten en de datum zijn dan in die taal. Arabisch en Urdu lopen van rechts naar links. Bij een lege cel geldt de taal van de app, en een taal zonder vertaling verschijnt in het Engels.

### Rijen vertalen

1. Vink de rijen aan en druk op **Translate**.
2. Kies de talen. Elke rij krijgt een kopie per taal.
3. Open **Exceptions**. Verbeter een concept in het blad of druk op **Accept**.

Chrome en Edge op een computer schrijven de concepten op je apparaat, en je tekst wordt nergens heen gestuurd. In andere browsers houden de kopieën de oorspronkelijke tekst, zodat iemand ze kan vertalen.

::: details Wat wordt vertaald, en werken met een vertaler
Bij het eerste gebruik van een taal downloadt de browser die taal.

Links, `{{placeholders}}`, namen in de naamvelden van een rij en de namen in de ruimte **Writing** van je design system blijven zoals ze zijn. Tabellen in een rij, en lagen in Design zonder veld met een naam, houden de oorspronkelijke tekst.

**Exceptions** toont concepten die nog niemand heeft geaccepteerd, getallen die zijn veranderd en tekst die is afgekapt of heel klein is. Tekst die over iets anders heen staat, wordt niet gevonden, dus bekijk ook het voorbeeld.

Voor een vertaler druk je opnieuw op **Translate** en kies je **Exporteren**. De vertaler vult de vertaalkolom van de CSV in, en **Importeren** zet de tekst in de juiste rijen.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Meerdere opgeslagen ontwerpen samen bewerken

1. Selecteer in **Projecten** twee tot acht opgeslagen ontwerpen en kies **Samen bewerken**. In Batch selecteer je rijen en kies je **Edit side by side**.
2. Wijzig een invoerveld onder **Gedeeld**. Elk ontwerp met dat veld verandert.
3. Klik op een kaart om alleen dat ontwerp te wijzigen.
4. Druk op **Alles opslaan**, of op **Alles downloaden** voor één `.zip`.

Elke kaart houdt zijn eigen kleurvariant en zijn eigen lichte of donkere look.

::: details Gedeelde invoer, losse ontwerpen en sneltoetsen
- **Gedeeld** bevat de invoer die twee of meer ontwerpen gemeen hebben. Twee ontwerpen uit dezelfde tool delen alle invoer.
- Elk ontwerp heeft een eigen ingeklapte kaart met de andere invoer, het formaat, de afmeting en **Downloaden**.
- Klik op tekst, een prijs of een logo in een ontwerp om naar het bijbehorende invoerveld te gaan. **Alt+klik** gaat naar hetzelfde veld onder **Gedeeld**.
- Met **Alt+pijl omhoog** en **Alt+pijl omlaag** ga je naar hetzelfde veld in het vorige of volgende ontwerp.
- **Invoervelden filteren…** beperkt alle kaarten tegelijk. **Invoeracties**, onder **Gedeeld**, koppelt een designtoken in elk ontwerp.
- Met **Pagina** blader je door ontwerpen met meerdere pagina's. **Play / Pause** en de tijdlijn spelen alle video's samen af.
:::

::: details Beperkingen
- Lolly Multi-edit opent maximaal acht ontwerpen. Heb je er meer, kies dan in Projecten **Bewerken als blad** om ze als rijen in Batch te openen.
- Een `#/multi`-link werkt alleen op je eigen apparaat. Je kunt de link niet delen.
- Mappen gaan niet open in Multi-edit. De zoekbalk doorzoekt Multi-edit niet.
:::

<!--i:eti-map-pin-->
## Waar je verder kunt

- [Een bestand exporteren](/info/exporting.html)
- [Sjablonen](/info/templates.html)
- [Vind en herstel je werk](/info/find-your-work.html)
