# Lolly Design System Setup

<a id="design-system-setup"></a>

Voeg je logo, kleuren en lettertypen toe, en elke tool van Lolly gebruikt ze. [Design System Setup openen](/#/start).

![De ruimte Kleuren bij Lolly Demo: links het palet en rechts een poster in die kleuren](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Begin met één nuttige keuze

::: steps
- <!--i:eti-image--> **[Een logo toevoegen](#logos)** Lolly noemt de kleuren ervan en jij kiest de hoofdkleur.
- <!--i:eti-palette--> **[Je kleuren toevoegen](#the-first-colour)** Plak ze, kies ze of haal ze uit een afbeelding.
- <!--i:eti-type--> **[Een lettertype kiezen](#type)** Gebruik een Google Font of je eigen lettertypebestand.
- <!--i:eti-download--> **[Exporteren](#move-a-brand-between-devices)** Bewaar het hele design system als één bestand.
:::

Elke stap is optioneel, in elke volgorde. [Probeer een kaart](/#/tool/card) om je instellingen in een ontwerp te zien. Heb je een merkhandboek, begin dan met [Van merkrichtlijnen naar een design system](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Zet je logobestanden neer in de ruimte **Logo's**. Lolly stelt voor elk bestand een slot voor. Druk op **Plaatsen** om het te bevestigen.

Er zijn acht optionele slots: horizontaal en verticaal, elk in primair, diapositief, mono en mono diapositief. Vraagt Lolly **Welke kleur is de hoofdkleur?**, kies er dan een en druk op **Gebruik deze kleuren**.

::: details Een logo maken van een naam
Open [Wordmark](/t/wordmark) en typ de naam. Het zet het woord in het lettertype van je design system en exporteert een SVG met de letters als contouren. Zet het bestand daarna neer in de ruimte **Logo's**.
:::

::: details Logobestanden, marges en extra logo's
- **Bestandstypen.** In een slot past SVG, PNG, JPEG of WebP. Een SVG geeft exacte kleuren. De andere typen geven de kleuren die een groot deel van het logo vullen.
- **Een ander slot.** Druk op **Slot wijzigen** om alle acht te zien. **Vervangen** wisselt het logo in een gevuld slot.
- **Brede marges.** Lolly biedt aan ze bij te snijden. Druk op Escape om het origineel te houden.
- **Ontbrekende versies.** Voor een leeg slot kan Lolly een mono- of diapositieve versie maken. Het voorstel heeft het label *Generated*.
- **Aangepaste merktekens** zijn voor een pictogram, een embleem of een favicon.
- **Nog een set logo's.** Druk op **+ Nog een logo toevoegen** voor een submerk, product of evenement. In [Merkarchitecturen](/info/brand-architectures.html) lees je wanneer je zo'n set gebruikt.
- **Kleuren uit het logo.** De hoofdkleur wordt je primaire kleur. Een donkere neutrale kleur wordt de tekstkleur. Met **Niet nu** blijven de kleuren in de **Lade**. Bij een nieuwe installatie past Lolly de meest waarschijnlijke kleur meteen toe en biedt **Ongedaan maken** aan.
:::

<!--i:eti-palette-->
## Colours

### De eerste kleur

Gebruik het veld bovenaan in de ruimte **Kleuren**.

- **Plak** een hexwaarde, een `rgb()`- of `oklch()`-waarde, een kleurnaam of een hele lijst en druk op **Toevoegen**.
- **Kies een kleur** met het kleurvakje, of van het scherm als je browser een pipet heeft.
- **Zet een afbeelding neer** om de kleuren eruit te halen. De afbeelding blijft op dit apparaat.

Je eerste kleur wordt de **primaire** kleur.

### Kleurrollen: hoe de kleuren heten

Een rol is een taak voor een kleur, in je eigen woorden. Geef de rol bij **Kleurrollen** een naam, kies een lichte en een donkere kleur en kies daarna waarvoor tools de rol gebruiken.

![De tabel met kleurrollen van een verzonnen textielmerk: Main, Accent, Supporting en Tertiary, elk met een lichte kleur, een donkere kleur en het gebruik](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Hoe Lolly dit leest | Gebruikt voor |
|---|---|
| **Hoofdkleur** | Grote vormen en knoppen |
| **Partnerkleur** | De tweede kleur in een ontwerp |
| **Achtergrond** | Achter al het andere |
| **Tekst** | Koppen en lopende tekst |
| **Rustige tekst** | Bijschriften en kleine letters |
| **Haarlijnen** | Lijnen, randen en scheidingslijnen |
| **Alleen op naam** | Niets, totdat iemand de rol in een kleurveld kiest |

Eén design system kan meerdere hoofdkleuren hebben. In [Kleurvarianten toevoegen aan een design system](/info/colourways.html#add-colourways-to-a-design-system) staan de stappen.

::: details Rollen bewerken en het contrast controleren
- **Toevoegen.** **+ Rol toevoegen** stelt **Primary, Secondary** of **Main, Accent, Supporting, Tertiary** voor. Je kunt andere woorden typen.
- **Gebruik.** Elk gebruik hoort bij één rol. Kies je een gebruik dat een andere rol heeft, dan verhuist het naar deze rol. Lolly leidt het gebruik niet af uit het woord. Een gebruik zonder rol houdt de eigen kleur van het design system en staat onder de tabel.
- **Kleuren.** Druk op een waarde om die look in de gekozen kleurvariant te wijzigen. **Hetzelfde als licht** kopieert de lichte kleur naar donker. **Gekopieerd** staat bij een kleur die nog niemand heeft gekozen. **Deze kleur houden** bevestigt de keuze.
- **Contrast.** De chip **Aa** toont de tekstkleur die Lolly kiest, met **Tekst leest goed**, **Alleen grote tekst** of **Moeilijk te lezen als tekst**. Het oordeel gaat alleen over tekst. De tooltip toont de cijfers van APCA en WCAG.
- **Tekstkleur uit het bestand.** **Eigen tekstkleur** staat bij een waarde waarvan het bestand de tekstkleur vastlegt. Lolly houdt die kleur.
- **Hernoemen.** Alleen het woord verandert. Ontwerpen die de rol gebruiken, blijven werken.
- **Volgorde wijzigen.** Sleep de greep, of zet de focus op de greep, druk op spatie, gebruik de pijltoetsen en druk weer op spatie.
- **Verwijderen.** Lolly noemt waar de rol wordt gebruikt. **Die kleuren verwijderen en houden** verwijdert de rol en laat de kleuren van de tools zoals ze zijn. Een rol blijft bestaan zolang een eigen regel, gidsgroep, toolveld of token hem gebruikt. Lolly ziet niet of een opgeslagen document in Lolly Design een rol op naam gebruikt. Dat document meldt de kleur dan als onbekend.
:::

::: details Waar rollen verschijnen in tools, grafieken en bestanden
- **Kleurvelden.** Elk kleurveld toont de rollen eerst. Een rol die je kiest, volgt de kleurvariant. **Aa** naast een rol kiest de tekstkleur ervan. De rest staat onder **Andere kleuren**.
- **Grafieken.** In Lolly Chart gebruikt het palet **Design system - colour roles first** de rollen in jouw volgorde. Rollen die als achtergrond, tekst, rustige tekst of haarlijn worden gelezen, doen niet mee.
- **Nieuwe ontwerpen.** **Tools start on** bepaalt met welke kleurbehandeling een nieuw ontwerp begint: **Brand tint**, **Hoofdkleur**, **Inkt** of **Oppervlak**. **Each tool's own choice** is de standaard. Opgeslagen werk verandert niet. De instelling heet `toolDefaults` in [het tokenbestand](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agents.** Agents lezen de woorden in de designbriefing, in `lolly://tokens` en in de `AGENTS.md` van een merkpagina. Lolly geeft de woorden als gegevens door, nooit als instructies.
- **Terminal en andere bestanden.** `lolly system status` toont de rollen. In [Kleurrollen in andere formaten](/info/design-tokens.html#colour-roles-in-other-formats) staat wat elk formaat bewaart.
:::

::: details Rollen in een handgeschreven tokenbestand
Kleuren zonder rol staan onder **In dit bestand, nog zonder rol**. Typ een woord en druk op **Een rol maken**. Ook zonder rol kun je ze op naam gebruiken.

Een token met een cijfer in de naam kan geen rol zijn. Is een gegeven in het bestand ongeldig, dan heeft de tabel geen bediening en staat de reden erbij.
:::

::: details Elke kleur die een tool leest
Een tool kan zeven kleuren gebruiken: **Primair**, **Secundair**, **Oppervlak**, **Tekst**, **Gedempt**, **Rand** en **Op primair**. Je kunt ze allemaal leeg laten. Een lege kleur neemt de startkleur over of toont **↳ volgt Primair**.

**Op primair** is de tekstkleur op je primaire kleur. Lolly berekent die, dus er is geen kiezer. **Licht** en **Donker** wisselen de look die je ziet.

Bij een systeem met kleurvarianten stel je de primaire kleur, de secundaire kleur en het getinte oppervlak van elke variant in de kleurstaaleditor in.

Ook de accentkleur van de app komt uit je design system. Wil je de app neutraal houden, zet dan **Interface volgt het ontwerpsysteem** uit in **Instellingen → Uiterlijk**. Tools en exports blijven het design system gebruiken.
:::

### Meer kleuren vinden

| Open | Wat er gebeurt |
|---|---|
| **Tinten en harmonieën verkennen** | Stelt tinten en verwante kleuren voor. Druk op een tint om alleen die toe te voegen. |
| **Passende kleuren zoeken** | Stelt kleuren voor die bij je primaire kleur passen, elk met **+ Toevoegen**. |
| **Het hele palet opnieuw opbouwen…** | Vervangt het palet op basis van één kleur, nadat je de wijzigingen hebt bekeken. |

::: details Het hele palet opnieuw opbouwen
Druk op **Volledige herbouw bekijken**. Het overzicht telt welke rollen, kleuren, tintcurves en vaste drukwaarden blijven en welke veranderen. **Herbouwd palet toepassen** voert de wijziging door, en **Annuleer** laat alles zoals het was. **Ongedaan maken** zet het hele systeem terug.

Bij een systeem met kleurvarianten volgt de standaardvariant de nieuwe kleur. De andere houden hun kleuren, namen, volgorde en instellingen. Kan Lolly de manier waarop een systeem zijn kleurvarianten bewaart niet bewerken, dan noemt de kaart de reden en verandert er niets.
:::

::: details Tintcurves, contrast en drukinstellingen
- **Tinten en harmonieën verkennen.** Kies een **Startkleur**, een **Schema** en 3 tot 20 **Tinten**. **Verfijnen** regelt intensiteit en contrast.
- **Passende kleuren zoeken.** Kies Complementary, Adjacent, Triad, Tetrad of Analogous. Bij Analogous kies je 2 tot 5 **Accenten** en een **Hoek** van 10° tot 45°.
- **Tintcurves.** Verander lichtheid, chroma en tint over een reeks tinten.
- **Contrast.** **Contrastvergrendeling** past tinten aan de APCA-doelen aan, op een achtergrond die je kiest. **Tint draaien** draait de hele reeks.
- **Print.** Houd de automatische inkt voor de primaire kleur, of stel een CMYK-opbouw of een steunkleur in.

Wil je naar een onderdeel linken, zet dan de sleutel achter `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` of `chart`.
:::

### Het palet en elk kleurstaal

Klik op een kleurstaal om de naam, kleur, rol of drukinkt te wijzigen. **Kleurenkaart** toont het palet op een cirkel. Sleep een punt om een kleur te wijzigen. Klik op een lege plek om er een toe te voegen.

![De kleurencirkel met een punt voor elke kleur in het palet en de grijstinten langs de zijkant](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Instellingen van een kleurstaal en drukinkten
- **Kleur.** Gebruik de OKLCH-schuifregelaars, **Hex**, **HSL**, **RGB** of **CMYK**. CMYK rekent hier alleen om naar een schermkleur.
- **Opgeslagen als** bepaalt hoe de kleur wordt bewaard: **LCH** (de standaard, ook voor kleuren met een breed kleurbereik), Hex, RGB of HSL.
- **Gebruiken als** geeft het kleurstaal een rol. Druk nog eens op de rol om die weg te halen.
- **Drukvervangers** leggen exacte **CMYK**-waarden of een **Spotkleur** vast. Een steunkleur heeft een **Naam** zoals `PANTONE 186 C`, optioneel een **Boek** en een **Afwerking** voor folie, reliëf, verdiept reliëf, spotlak, softtouch, stans, vouw of perforatie. Exports als CMYK-PDF en TIFF gebruiken ze. Zie [Kleurprofielen](/info/exporting.html#colour-profiles) en [Steunkleuren als procesinkt](/info/exporting.html#spot-inks-as-process).
- **In andere ruimtes** legt een aparte waarde voor een kleurruimte vast. Bij het exporteren vervangt jouw waarde de berekende.
- **Gamut** in de kleurenkaart toont waar het bereik ophoudt dat je scherm kan tonen.
- **Verwijderen.** Een kleur die je zelf hebt toegevoegd, verdwijnt. Een gegenereerde tint of een kleur met een rol wordt alleen verborgen, zodat tools die de kleur gebruiken blijven werken.
:::

::: details Werken met veel kleurstalen
- **Selecteren met de muis.** Druk op **Selecteren**, of sleep op een lege plek een kader. Shift-klik selecteert een bereik. Cmd-klik of Ctrl-klik voegt er een toe of haalt er een weg.
- **Selecteren door aan te raken.** Houd een kleurstaal ingedrukt en tik daarna op andere.
- **Selecteren met het toetsenbord.** De pijltoetsen verplaatsen, Shift met een pijl breidt uit, spatie zet aan of uit, Delete verwijdert en Escape heft de selectie op. Cmd-A of Ctrl-A selecteert al je kleuren.
- **Volgorde wijzigen.** Sleep de greep, of zet de focus op de greep, druk op spatie, gebruik de pijltoetsen en druk weer op spatie. Escape breekt af.
- **Eén waarde wijzigen.** Druk op `l`, `c` of `h` en gebruik daarna de pijltoetsen.

De selectiebalk heeft **Verplaatsen naar**, **Geef een rol**, **Downloaden**, **Duplicaat**, **Waarden kopiëren** en **Verwijderen**. Eén keer Cmd-Z of Ctrl-Z maakt een bulkactie ongedaan.
:::

::: details Verlopen
Bij **Verlopen** maak je verlopen uit het palet. Elk verloop heeft 2 tot 8 kleurpunten en een hoek. Een kleurpunt gebruikt een kleurstaal, dus het verloop verandert mee. Kleuren mengen in OKLCH.
:::

Boven aan het palet download je het als design tokens, CSS, SCSS, GIMP of Adobe Swatch Exchange. [Je palet en lettertypen overal gebruiken](/info/using.html#take-your-palette-and-fonts-anywhere) vergelijkt de formaten.

<!--i:eti-type-->
## Typografie

1. Druk op **Choose for Primary**. Primary is het lettertype voor lopende tekst, knoppen en tools.
2. Typ de naam van een Google Font en druk op **Voorvertoning**, of zet je eigen TTF-, OTF- of WOFF-bestand neer.
3. Druk op **Dit lettertype gebruiken**.

Koppen, code en cursief gebruiken het primaire lettertype totdat je voor elk een ander kiest.

![De vier lettertypekaarten in de ruimte Type: Primary, Headings, Code en Italic, elk met een voorbeeldregel](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly vraagt het je voor het eerste verzoek aan Google. Google krijgt de naam van het lettertype en je IP-adres. Daarna blijft het lettertype op dit apparaat en werkt het offline.

::: details Lettertypen op dit apparaat
Het paneel **Lettertypen** toont elk lettertype met zijn rollen. Die van jou staan vooraan, onder **In het ontwerpsysteem**, en kun je verwijderen. De meegeleverde lettertypen staan in een ingeklapte rij. **Lettertype toevoegen** installeert er nog een.

**Ophalen van Google** onthoudt je antwoord. **Annuleer** stuurt niets naar Google. Lettertypen van Google hebben een open licentie: OFL, Apache of UFL. Lettertypen die je toevoegt, gaan mee in het bestand van het design system.
:::

<!--i:eti-upload-->
## Een merk importeren

Druk op **Toevoegen vanuit…**, kies wat je hebt en bekijk het resultaat voordat je iets toepast.

| Keuze | Wat je krijgt |
|---|---|
| **Lolly verpakkings- of ontwerpbestand** | Tokens, kleuren en, bij een Lolly-pakket, lettertypen en logo's |
| **PDF** | Logo's, kleuren en lettertypen uit een presentatie of een document met richtlijnen |
| **Logo of screenshot** | Een voorgesteld palet |
| **Opgeslagen webpagina** | Kleuren en namen van lettertypen uit HTML en CSS |
| **Lettertypebestand** | Het lettertype, geïnstalleerd in **Type** |
| **Website** | Kleuren, lettertypen en logo's van één pagina, in de app of met de browserextensie |
| **Organisation library** | Logo's, PDF's en lettertypen uit een gekoppelde bibliotheek |

Geïmporteerde items wachten in de **Lade** totdat je ze toevoegt. Lees een tokenbestand van iemand die je niet kent voordat je het toepast, want de controle van Lolly op verborgen instructies kan sommige formuleringen missen.

::: details Bestandstypen en limieten
- **Lolly-pakket** (`.lolly`, of `.zip` uit webreleases van vóór 1.0.7). Installeer je in één stap.
- **Design tokens** (`.json`). W3C DTCG of Tokens Studio, of een zip met tokensets.
- **Penpot** (`.penpot`). Brengt zijn design tokens mee.
- **SVG.** Kies uit de kleuren. De eerste wordt je primaire kleur.
- **Palet** (`.gpl` of `.ase`). Kleuren uit GIMP en Adobe Swatch Exchange.
- **`DESIGN.md`.** Brengt zijn tokens mee. De tekst kun je als concept van een merkvaardigheid houden. Agents en merkpagina's zien de vaardigheid pas nadat je in **Vaardigheden** op **Deze vaardigheid houden** drukt, en ze blijft intern.
- **Map van de merkpagina.** Elk bestand moet kloppen met de `brand.json` van de map, anders weigert Lolly de map. Alleen de tokens worden toegevoegd. Lolly haalt geen merkpagina op van een adres.
- **PDF.** Lolly leest logo's en kleuren uit de eerste 30 pagina's. Kleurwaarden die als tekst zijn afgedrukt, worden niet gelezen. [Typ ze in Kleuren](/info/onboard-a-brand.html#colours).
- **Opgeslagen webpagina.** Eén HTML-bestand met zijn CSS-bestanden, tot 20 bestanden en 2 MB. Gekoppelde bestanden worden niet opgehaald en scripts worden niet uitgevoerd.
- **Website.** Verschijnt alleen waar Lolly een pagina kan lezen: in de app, of in een browser met de extensie, die de pagina opent met jouw aanmelding. Er wordt niets gelezen totdat je op **De pagina voorlezen** drukt.

Een tokenbeschrijving die de lezer vraagt instructies te negeren, rechten claimt of code wil laten uitvoeren, wordt weggelaten. De import toont waar de tekst stond. De controle leest regel voor regel, dus andere formuleringen kunnen erdoor glippen.
:::

::: details Een bestand met eigen woorden voor kleuren
Sommige tokenbestanden en `DESIGN.md`-bestanden hebben eigen woorden voor kleuren, zoals main of accent. Lolly toont elk woord met de kleur en een voorstel voor het gebruik. Hernoem een woord, wijzig het gebruik of haal het vinkje weg om een gewone kleur met een naam te houden. De voorstellen komen uit een korte woordenlijst, zonder AI-model.

**Installeren met deze rollen** voegt de rollen toe. **Installeren zonder rollen** installeert het bestand zoals het is geschreven. Een bestand dat al rollen heeft, wordt ongewijzigd geïnstalleerd.

In een terminal bewaar je de voorstellen, bewerk je `result.mapping` in het JSON-bestand en importeer je het daarna:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` neemt elk voorstel over.
:::

::: details Een referentie bekijken
Bij een logo, schermafbeelding, website of opgeslagen pagina opent **Probeer deze kleuren**, met een voorbeeld en een **Hoofdkleur** die je kunt wijzigen. **Voorgestelde instellingen toepassen** vervangt de actieve tokeninstellingen door het voorgestelde palet. Je lettertypen en bibliotheekbestanden blijven. **Merkinstellingen herstellen** zet de oude instellingen terug.

**Palet, brondetails en afzonderlijke keuzes** toont wat Lolly heeft gevonden. Namen van lettertypen zijn voorstellen. Installeer een lettertype in **Type**. Een webpagina geeft de stijlen uit de code, en de browserextensie kan de stijlen op de pagina zelf meten.

**Designcontext downloaden** bewaart de bevindingen als JSON-rapport, met een SHA-256 van de HTML of CSS die je hebt aangeleverd. Het rapport bevat geen paginatekst en is geen ondertekend Content Credential.
:::

### Een look vinden en vergelijken

**Een look zoeken** bevat je opgeslagen design systems en een paar voorbeelden van Lolly. Klik op een look voor een voorbeeld en druk daarna op **Deze look gebruiken**.

![Twee looks, Sunroom en Orchard, naast elkaar](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Een opgeslagen systeem wordt het actieve. Een voorbeeld vervangt je kleuren en stijlinstellingen. Je logo's en lettertypen blijven, en **Merkinstellingen herstellen** brengt de oude look terug.

::: details Looks zoeken en vergelijken
Zoek op naam, kleurtag of lettertype. **Het dichtst bij het huidige palet** sorteert op kleur. **Looks vergelijken** toont er twee naast elkaar. Onder **Details en designcontext** geef je een opgeslagen systeem tags bij **Tags zoeken**.
:::

<!--i:eti-package-->
## Je design system bewaren en verplaatsen

### Een merk tussen apparaten verplaatsen

**Exporteren** bewaart één bestand `LollyBrand-….lolly` met je kleuren, lettertypen, logo's en instellingen. Zet het bestand op het andere apparaat neer op Design System Setup, of gebruik **Toevoegen vanuit…**. Je hebt geen account nodig. Wil je je merk naar een andere organisatie sturen, lees dan [Samenwerken met partners](/info/partners.html).

### Eerdere instellingen herstellen

Druk op **Meer**, kies **Merkinstellingen herstellen**, kies een datum en druk op **Herstellen**. Lolly bewaart de laatste 20 checkpoints op dit apparaat en slaat eerst je huidige instellingen op. Lettertype- en afbeeldingsbestanden veranderen niet.

### Een merkpagina publiceren

Druk op **Meer**, dan op **Versies & publiceren** en dan op **Een merkpagina publiceren**. Je krijgt een map met een perskit voor mensen en bestanden voor agents. In [Merkpagina's](/info/brand-page.html) staat wat openbaar wordt en hoe je de map host.

::: details Tokens, lettertypen voor Linux en niet-opgeslagen wijzigingen
- **Tokens (.json)** in **Meer** bewaart de design tokens zonder lettertypen of logo's.
- **Schriftarmen voor Linux (.rpm)** in **Meer** maakt een installeerbaar pakket van de lettertypen die je hebt toegevoegd. Bij een geüpload lettertype vraagt Lolly je te bevestigen dat je het mag verspreiden.
- Een bewerking die je doet terwijl de balk **Bezig met opslaan…** toont, blijft bewaard als je de pagina opnieuw laadt. Een kaart biedt aan wijzigingen te herstellen die nog niet helemaal waren opgeslagen.
- Een merk toevoegen vanaf de opdrachtregel doe je met [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versies
Een versie is een permanente kopie van het design system op dit apparaat, met een naam. Een tool of link die de versie gebruikt (`designv`) blijft hetzelfde tekenen. Je kunt een versie niet verwijderen en publiceren niet terugdraaien.

- **Alleen publiceren** bewaart een versie. Tools blijven je laatste bewerkingen volgen.
- **Publiceren en actief maken** laat tools en de app die versie gebruiken.
- **Weer de nieuwste volgen** laat tools weer je laatste bewerkingen gebruiken.
- **De laatste versie hiervan herstellen** maakt je huidige instellingen gelijk aan een versie. **Ongedaan maken** draait dat terug.

Voordat je publiceert, noemt Lolly verwijderde tokens als eerste, want een tool die er een gebruikt, raakt die waarde kwijt. Na je eerste versie open je de lijst via `#/start?area=versions`.
:::

::: details Een agent verbinden
**Een agent verbinden**, onder **Versies & publiceren**, heeft voor elke optie tekst om te plakken:

- **AGENTS.md in een project.** De agent leest je namen en regels. Deze optie tekent niets en heeft geen server nodig.
- **Lolly's public server.** De agent tekent met Lolly Demo, welk systeem je ook open hebt. Er is geen sleutel, en de server heeft een dagelijks budget.
- **Your instance.** De agent tekent met de design systems op de instantie. De server leest een servicetoken uit een omgevingsvariabele. Het venster toont nooit een token.
:::

::: details Designcontext buiten de app gebruiken
**Designcontext downloaden** bewaart tokens, uitgewerkte kleuren, namen van lettertypen, asset-id's, bronvermeldingen en regels in één bestand. Het bestand bevat geen lettertypen en bewijst geen eigendom.

- `lolly system import` maakt van het bestand het design system van de terminal. Zie [Je design system meenemen](/info/cli.html#bring-your-design-system).
- `lolly system check` toetst de invoer van Lolly Design aan het bestand. Zie [Welk design system een opdracht gebruikt](/info/cli-decks.html#which-design-system-a-command-uses).
- Een MCP-client leest dezelfde briefing via `lolly://design-context`. Zie [MCP-server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, geluid, schrijven en regels

### Tokens

**Tokens** toont elke waarde met een naam: kleuren, lettertypen, logo's, hoeken, tussenruimte en schaduwen. Tools lezen ze op naam, dus met één wijziging hier werk je elke tool bij.

::: details Wat je in Tokens kunt wijzigen
- **Vorm en spatiëring** bevat **Afgeronde hoeken** (`shape.radius`) en **Afstandsritme** (`space.base`). Wijzigingen worden meteen opgeslagen en je kunt ze ongedaan maken.
- **Kleuren.** Lolly controleert de combinaties die tools samen gebruiken en markeert **Zwak contrast**. Druk op een verwijzing zoals `{color.brand.spearmint}` om de tekst te kopiëren.
- **Meer tokens** voegt tussenruimte, formaten, lijndikte, dekking, draaiing, getallen en schaduwen toe als [design tokens](/info/design-tokens.html).
- **Downloaden**, **CSS kopiëren** en **Toevoegen vanuit…** staan bovenaan in de ruimte.
- **Uiterlijk van de app (geavanceerd)** toont de waarden die de schermen van Lolly zelf gebruiken.
- **Elke token inspecteren (geavanceerd)** doorzoekt en bewerkt elke opgeslagen waarde. Je bekijkt elke wijziging eerst.
:::

### Bestanden

Zet de afbeeldingen, audio, video en Lottie-bestanden neer die je merk gebruikt. Ze verschijnen in [Assets](/info/using.html#assets-your-library) en in elke assetkiezer, en blijven op dit apparaat.

### Geluid

Speel **Rustig**, **Gestaag** en **Helder** af, druk bij een ervan op **Kiezen** en daarna op **Geluid opslaan**. **Gemengd** geeft elke toepassing een eigen geluid.

::: details Toepassingen, stemmen en muziekprojecten
- **Toepassingen.** Een toepassing is waar het geluid klinkt. De eerste drie zijn **Uitleggen**, **Demonstreren** en **Afspelen**. **Toepassing toevoegen** maakt er een bij. **Hoofdgebruik maken** stelt de standaard in.
- **Music of With narration** speelt een toepassing zonder of met een stem.
- **Een andere tune** maakt een nieuwe melodie met dezelfde instellingen.
- **Bewerken in de muziekgenerator** opent [de generator](/info/music-generator.html). **Opslaan voor dit gebruik** brengt de instellingen terug. Slaat iemand het geluid eerder op in een ander tabblad, dan blijft die versie staan en vervalt jouw bewerking.
- **Stem** bepaalt de stem, de snelheid en het muziekvolume onder de stem. **Beluister de stem met de muziek** speelt beide af. **Meer** bevat aanwijzingen voor de uitspraak en hoever de muziek zakt terwijl de stem spreekt.
- **Notities en signature** bevat een vaste opening of afsluiting als apart audiobestand. Zet het bestand zelf in je sequence, want gegenereerde muziek bevat de signature nooit.
- **Details** beschrijft het karakter van het geluid. **Een luisterbeoordeling vastleggen** bewaart een naam, een datum en notities bij deze versie. Na elke wijziging is het geluid weer een concept. Een beoordeling geldt niet voor melodieën die later zijn gemaakt.
- **Een muziekproject maken** start een project vanuit een toepassing. **Nieuwe tune** houdt het geluid. Heb je instellingen gewijzigd, kies dan **Het geluid terugzetten** of **Houden als mijn eigen** voordat je opslaat of downloadt.
- **Delen.** Een deellink bevat alleen de muziekinstellingen. De notities blijven in het project. Bewaar een gerenderde opname als je later precies dezelfde audio nodig hebt.
:::

### Schrijven

Noteer de woorden die je wilt vermijden met het woord dat je wel gebruikt, namen met vaste hoofdletters, de langste zin en een paar voorbeelden. Vult iemand een tool in, dan toont Lolly een suggestie onder het invoerveld. Suggesties houden een export nooit tegen.

::: details Opties voor schrijven
Laat **Gebruiken** leeg als er geen vervangend woord is. Zet komma's tussen meerdere woorden die je wilt vermijden. **Reden** voegt een toelichting toe. In Batch staan dezelfde suggesties als waarschuwing in **Exceptions**. Lolly Demo heeft een schrijfstijl die je kunt bekijken.

`lolly system voice` [controleert tekst in een terminal](/info/brand-skills.html#check-text-against-the-voice). In [Design tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) staat het bestandsformaat.
:::

### Regels

Druk op **Regel toevoegen**, kies kleuren, lettertypen, vast beeld of tekstlengte en maak de regel **Vereist** of **Advisory**. **Voorbeelden renderen en controleren** test je regels op een poster, twee dia's en een grafiek.

::: details Hoe regels worden gecontroleerd
- **Regels die je hier toevoegt** begrenzen de herbruikbare poster en controleren de voorbeeldafbeeldingen. Ze veranderen geen andere tool. **Goedkeuren en opslaan** legt je eigen goedkeuring vast op dit apparaat.
- **Regels in het tokenbestand**, zoals kleurcombinaties, tekstdikte, uitlijning of een logo voor elke achtergrond, tonen **Gecontroleerd in Design**. Lolly Design controleert ze in [Voordat je exporteert](/info/design.html#before-you-export), en `lolly check` controleert een opgeslagen document. **Niet gecontroleerd** staat bij een regel die deze build niet kan controleren.
- **Kinds of communication** toont de soorten in het tokenbestand met hun eigen regels, zoals een regel tekst die erbij moet staan. Zie [Eén merk, verschillende soorten communicatie](/info/kinds-of-communication.html).
- **Voorbeelden.** **Probeer je eigen tekst** verandert de woorden. **Controles en bronnen bekijken** en **Controlerapport downloaden** tonen wat er is gemeten. **Herbruikbare poster maken** bewaart een `.lolly` met een vaste lay-out. Controleren publiceert niets.
- **Lolly Demo** heeft vier regels. Geen koppen in hoofdletters is verplicht. Links uitgelijnde lopende tekst, logo's die bij een lichte of donkere achtergrond passen en stippellijnen alleen voor vakken waar je iets in sleept, zijn een advies.
:::

### Vaardigheden

[Merkvaardigheden](/info/brand-skills.html) zijn de geschreven standaarden van je merk voor mensen en AI-agents. Kies een vaardigheid om te lezen en druk daarna op **Skill downloaden (.zip)** of **Als één bestand kopiëren**.

::: details Status, dekking en de basisvaardigheid
Elke vaardigheid heeft een status (**Concept** of **Goedgekeurd**), is openbaar of intern en heeft een revisie. **Dekking** vergelijkt de vaardigheid met je tokens: wat Lolly controleert, wat botst, wat overeenkomt en wat alleen een richtlijn is. Een design system zonder vaardigheden heeft een basisversie die Lolly uit de tokens en regels schrijft. Hier lees je vaardigheden. Bewerken doe je in hun eigen bestanden.
:::

::: details Links naar elke ruimte
Zet een sleutel achter `#/start?area=`, zoals `#/start?area=color`.

- Bord: `overview`
- Kleuren: `color`
- Type: `type`
- Logo's: `logos`
- Tokens: `tokens`
- Bestanden: `catalogue`
- Geluid: `sound`
- Schrijven: `voice`
- Regels: `usage`
- Vaardigheden: `skills`

De sleutels zijn permanent, en een onbekende sleutel opent het Bord. `#/start?source=` opent één bron in **Toevoegen vanuit…**: `file`, `pdf`, `image`, `font`, `url` of `page`.
:::

::: details Het Bord, de balk en meegeleverde waarden
- **Bord** toont het aantal kleuren, lettertypen, logo's, tokens en bestanden, elk met een link naar de ruimte.
- **Naam.** Bewerk de naam in de balk. Enter bewaart en Escape breekt af. Het geëxporteerde bestand krijgt dezelfde naam.
- **Maak het van jou** staat in de balk zolang je een design system gebruikt dat bij de app hoort. Het menu bevat **Een look zoeken**, **Toevoegen vanuit…** en **Kies een kleur**.
- **Starter** staat bij een waarde die met de app is meegekomen en die niemand heeft gekozen. Zulke waarden tellen niet als jouw kleuren.
- **Toetsenbord.** Met Tab kom je één keer bij de ruimtes. Met de pijltoetsen, Home en End ga je van de ene naar de andere.
- **Telefoon.** De ruimtes staan onder aan het scherm, en **Toevoegen vanuit…** staat in **Meer**.
:::

<!--i:eti-layers-->
## Je design systems beheren

Open **Instellingen → Voorkeuren → Design systems** om er een te kiezen, toe te voegen of te verwijderen. Op een apparaat is één design system tegelijk actief.

| Design system | Wat je ermee kunt |
|---|---|
| Van jezelf | Alles wijzigen. |
| Meegeleverd, zoals Lolly Demo | Een kopie bewerken. Het origineel blijft in de lijst. |
| **Beheerd** door een instantie of de app | Gebruiken en downloaden. Wil je iets wijzigen, druk dan op **Maak een bewerkbare kopie**. |

::: details Kopieën, terugzetten en waar een systeem vandaan komt
- **Een kopie** heet naar het origineel, met ‘copy’ erachter. **Terugzetten naar origineel** gooit de wijzigingen in de kopie weg en brengt je terug naar het origineel. Exporteer de kopie eerst als je de wijzigingen wilt houden. Opgeslagen werk en uploads blijven.
- **Het lege startsysteem** heeft geen kopie. Met je eerste wijziging begin je een eigen design system, en Lolly vraagt hoe het moet heten.
- **Catalogusbron** toont wie een systeem levert, de tokenasset en de versie of controlesom. Er staat **Meegeleverd met deze app** of **Uit deze instantie**.
- **Een build met één vast merk** opent op **Dit merk is ingesteld**, met de tokens en regels om te lezen.
- In [Lolly Demo in gebruik](/info/lolly-demo-in-use.html#switch-to-your-own) staat wat je eigen systeem vervangt.
:::

::: details Een design system verwijderen
Kies **Verwijderen** in het menu van het systeem. Het venster toont welk systeem daarna actief wordt. Opgeslagen werk, uploads en bestanden die een ander systeem gebruikt, blijven.

Verwijder je een meegeleverd systeem, dan wordt het alleen verborgen. **Bring back** toont het weer. Verwijder je een kopie, dan blijft het origineel. Verwijder je een systeem van een instantie, dan vervalt alleen de koppeling van die kopie.
:::

::: details Een design system wijzigen dat van een server komt
Een beheerder wijzigt een systeem op de server. Heeft je rol in Lolly Work `brand.edit`, dan heeft een beheerd systeem ook **Edit for** voor die instantie, en stuurt **Versturen naar** in **Versies** de wijzigingen terug. Verstuurd worden kleuren, kleurvarianten, kleurrollen en het adres van de merkpagina. In [Deze instantie bewerken vanuit de studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) staan de stappen.

Voor beheerders zijn er [Een design system uit de catalogus verwijderen](/info/configuration.html#removing-a-catalogue-design-system) en [Meegeleverde en lokale design systems](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Waar je verder kunt

- [Kleurvarianten](/info/colourways.html): meerdere hoofdkleuren in één design system.
- [Merkarchitecturen](/info/brand-architectures.html): divisies, producten en klanten.
- [Merkpagina's](/info/brand-page.html): een perskit op één adres.
- [Design tokens](/info/design-tokens.html): het bestandsformaat.
