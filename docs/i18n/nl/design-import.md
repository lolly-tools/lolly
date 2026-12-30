# Een ontwerp importeren

Open een bestand van Figma, Penpot, Illustrator, InDesign, Photoshop of Affinity in Lolly Design en bewerk de tekst, vormen en afbeeldingen. Het bestand wordt op je apparaat gelezen en er wordt niets geüpload.

::: steps
- <!--i:eti-lolly--> **Open het importvenster** Open in [Lolly Design](/#/tool/design) het **Lolly-menu** en kies **Ontwerp importeren**.
- <!--i:eti-layers--> **Kies hoe** Onder **Importeren als** vervang je het bord, voeg je artboards toe of maak je een video.
- <!--i:eti-upload--> **Kies het bestand** Elke laag wordt een vak dat je kunt bewerken.
- <!--i:eti-eye--> **Vergelijk** Leg de lettertypen en kleuren naast het origineel.
:::

![Lolly Design met een poster op het canvas en het Lolly-menu boven aan de gereedschapsbalk](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Kiezen hoe het bestand binnenkomt

| Importeren als | Wat je krijgt |
|---|---|
| **Het bord vervangen** | Eén pagina, op het formaat van het bestand. Bij een lange PDF of presentatie kies je welke pagina. |
| **Als tekengebieden** | Elke pagina of dia als artboard |
| **Als getimede scènes** | Elke pagina als scène op de tijdlijn |

<!--i:eti-image-upload-->
## Wat er uit elke app binnenkomt

| App | Bestand | Wat er binnenkomt |
|---|---|---|
| **Figma** | `.fig`, via *File → Save local copy* | Bewerkbare lagen, zonder Figma-account of plug-in |
| **Penpot** | `.penpot` of `.zip` | Boards, lagen, pagina's en groepen. Een `.penpot`-bestand houdt ook zijn [lay-outs](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai`, opgeslagen als *PDF-compatibel*, of `.pdf` | Vectorbeeld, tekst en afbeeldingen |
| **InDesign** | `.idml`, of `.indd` en `.indt` als [voorbeeld](#indesign-files) | Elke spread met de marges |
| **Photoshop** | `.psd` of `.psb` | Tekst, vormen en paden. [Andere lagen](#photoshop-files) worden afbeeldingen. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` of `.aftemplate` | [Artboards, vormen, tekst en afbeeldingen](#affinity-files) |
| **PowerPoint** | `.pptx` | Eén dia of allemaal. [Een presentatie omzetten](/info/rebrand.html) verandert ook de look. |
| **AutoCAD en CAD-apps** | `.dxf` | [Lijnen, krommen en tekst](#dxf-drawings-and-floor-plans), in groepen |
| **Elke andere designapp** | `.svg` | Vormen, tekst en afbeeldingen. Haal in Figma vóór het exporteren het vinkje bij *Outline text* weg. |

::: details Bestanden van Premiere, Final Cut en Bannerbear
- **Premiere** en Final Cut Pro 7: een `.xml`-bestand, of een ZIP van Lolly met XML en media. [Uitwisselen met Premiere XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO en Final Cut Pro X**: een `.edl`-, `.otio`- of `.fcpxml`-bestand (1.8 tot 1.11). [Uitwisselen met EDL, OpenTimelineIO en FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: een V5-afbeeldingssjabloon als `.json`. [Bannerbear-sjablonen](#bannerbear-templates)

Kies voor de tijdlijnbestanden **Het bord vervangen**. De clips openen op de tijdlijn, en in het importrapport staat wat niet is overgenomen. In [Formaten](/info/formats.html#bringing-files-in) staan alle andere bestanden die Lolly opent.
:::

Geen bestand bij de hand? Open een van deze ontwerpen.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Wat er met de lagen gebeurt

- **Tekst** blijft tekst, met de grootte, dikte, uitlijning en kleuren.
- **Rechthoeken, cirkels en pillen** blijven vormen, met hun vulling, dekking en draaiing.
- **Afbeeldingen** gaan naar **Mijn afbeeldingen** op je apparaat.
- **Complex beeld** met verlopen of mengvormen wordt een afbeelding die er hetzelfde uitziet.

Vergelijk het resultaat met het origineel voordat je het deelt. Afgekapte tekst, ontbrekende lettertypen en CMYK-kleuren kunnen er anders uitzien.

<!--i:eti-palette-->
## Lettertypen en kleuren uit je design system

Een lettertype dat je niet hebt, wordt vervangen door een uit je design system. Een melding noemt elke wijziging en heeft een knop **Merklettertypen toevoegen**. Wil je het lettertype van je bedrijf houden, voeg het dan vóór het importeren toe in de ruimte **Type** van [Lolly Design System Setup](/info/brand-studio.html). Geïmporteerde kleuren blijven zoals ze zijn totdat je andere uit je palet kiest.

<!--i:eti-info-->
## Opmerkingen per app

::: details Penpot-lay-outs: behouden of vast
Een `.penpot`-bestand houdt zijn flex- en gridlay-outs, geneste groepen, pagina's met een naam, dekking en mengmodi. [Lay-out in Lolly Design](/info/design-layout.html) legt de bediening uit. Een groep met een masker, schaduw of vervaging wordt een afbeelding als de look zo behouden kan blijven. Een combinatie die niet wordt ondersteund, geeft een foutmelding.

In de oudere ZIP-export van Penpot is elke pagina een SVG, dus heeft elke laag een vaste positie. De melding na het importeren noemt het aantal lay-outs dat vast is geworden. Eén board dat als SVG is geëxporteerd, importeer je op dezelfde manier, zonder melding.
:::

::: details InDesign-bestanden
**Het importeren van `.indd` en `.indt` is een preview.** Tussenruimte, stijlen en effecten kunnen van InDesign afwijken, en het importrapport noemt de waarschuwingen. Als het resultaat er echt toe doet, exporteer je uit InDesign een `.idml`-bestand (*File → Export → InDesign Markup*) en importeer je dat.

Lolly zet het bestand op je apparaat om, zonder InDesign. Bestanden vanaf InDesign 2.0 gaan open, tot 100 MB in de app en 128 MB in een terminal. Je kunt het omzetten afbreken.

- **Behouden:** alinea- en tekenstijlen, items van stramienpagina's, tabellen, lijsten, vullingen, lijnen, afgeronde hoeken, dekking en mengmodi.
- **Benaderd:** uitgevulde tekst wordt links uitgelijnd. Een kader met meerdere lettergroottes of lettertypen krijgt de meest gebruikte. Een verloop krijgt zijn eerste kleur. Tekst die door meerdere kaders loopt, komt helemaal in het eerste. Samengevoegde cellen verliezen hun binnenranden, en andere hoekvormen dan afgerond worden afgerond getekend.
- **Weggelaten:** ruimte voor en na alinea's, inspringingen, hoofdletters, kleinkapitalen, superscript, subscript, horizontale schaal, schuinstelling, tekstomloop, schaduwen, andere effecten, verticale uitlijning in een kader, tabelstijlen en objecten die in tekst zijn verankerd. Het rapport telt ze allemaal.
- **Ontbrekende foto:** selecteer de naam in de Navigator, kies **Afbeelding instellen** in de Inspecteur en upload het origineel.

In een terminal zet `lolly adobe indd document.indd --output=document.idml` een bestand om en toont `lolly adobe idml document.indd` elke spread. De omzetter is op basis van voorbeeldbestanden gemaakt. [Bron en kanttekeningen](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop-bestanden
Lolly opent documenten in RGB, grijswaarden, CMYK en Lab met 8, 16 en 32 bits, en toont ze in 8 bits. Tekst, effecten en slimme objecten die Lolly niet kan lezen, worden afbeeldingen of benaderingen. We hebben niet vastgesteld dat het resultaat gelijk is aan Photoshop, dus vergelijk het.

In een terminal kun je een bestand bekijken, een ongewijzigde kopie bewaren of een document voor Lolly Design maken:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

De laatste opdracht schrijft elke afbeeldingslaag als PNG in `media`, zodat `lolly package design.json --asset-dir=media` een `.lolly`-bestand kan maken. Ook [Lolly Darkroom](/info/darkroom.html) opent lagen uit Photoshop en GIMP, om de kleuren te bewerken.
:::

::: details Affinity-bestanden
Bestanden uit Affinity 1, 2 en 3 gaan open op je apparaat, zonder Affinity.

- **Behouden:** artboards (of pagina's), groepen en hun namen, dekking, gangbare mengmodi, rechthoeken, krommen met bewerkbare punten, effen vullingen en verlopen, lijnen, slagschaduwen, tekststijlen, tabellen en afbeeldingen.
- **Weggelaten of benaderd:** schuine kant, vervaging, gloed en andere effecten, aanpassingen, livefilters, maskers, stramienpagina's, lijnen aan de binnen- of buitenkant van een kromme en het kleurprofiel van CMYK-afbeeldingen. Het importrapport noemt elk ervan met een aantal.
- **Tekst** wordt opnieuw opgemaakt, dus regels kunnen anders worden afgebroken. Een ontbrekend lettertype wordt vervangen door het best gelijkende.

Affinity publiceert zijn bestandsformaat niet. Deze lezer is met hulp van AI geschreven op basis van een openbare beschrijving en is niet in Affinity gecontroleerd. Kunnen de lagen niet worden gelezen, dan opent het bestand als één afbeelding met een opmerking. Als het resultaat er echt toe doet, exporteer je uit Affinity een SVG of een PDF.

Een bestand mag tot 96 MB groot zijn, met 32 miljoen gedecodeerde pixels. Assetbibliotheken, penselen en stijlen gaan niet open. In een terminal toont `lolly affinity file.afdesign` de details, schrijft `--preview=preview.png` het voorbeeld en schrijft `--output=design.json` de lagen. [Bron en herkomst](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF-tekeningen en plattegronden
ASCII- en binaire bestanden uit AutoCAD R12 tot en met 2018 gaan open. Elke DXF-laag wordt een groep en elk stuk tekst een tekstvak. De tekening wordt geschaald tot ongeveer 2.400 pixels aan de lange zijde. Het importrapport geeft de echte schaal als ‘one pixel is N mm’. Een bestand zonder eenheden wordt gelezen als millimeters.

- **Weggelaten, en geteld in het rapport:** externe referenties (XREF's), lay-outs in papierruimte, viewports, lagen die uitstaan of bevroren zijn, arceringen, solids, leaders en afbeeldingen. Open een externe referentie als apart bestand.
- **Lettertypen:** Lolly kan geen SHX-lettertypen tekenen, dus die tekst krijgt het standaardlettertype.
- **Limieten:** 32 MB, 2 miljoen groepscodes, 250.000 entiteiten, 10.000 blokken en 2.000 lagen in Lolly Design. Blokken worden tot acht niveaus diep uitgewerkt.

In een terminal toont `lolly dxf plan.dxf` het rapport. `--output=plan.svg` schrijft een voorbeeld, `--output=plan.json` schrijft de vakken en `--layers=WALLS,DOORS` behoudt alleen die lagen.
:::

::: details Bannerbear-sjablonen
Download de JSON van het V5-sjabloon, of laat [`lw render-api inventory`](/info/work-move-from-render-api.html) van elk een kopie bewaren. Open het bestand hier of voer `lolly import template.json` uit.

- **Behouden:** tekst, rechthoeken, cirkels en afbeeldingskaders, met positie, grootte, draaiing en dekking. Laagnamen worden id's, zodat oude verzoeken dezelfde namen kunnen gebruiken.
- **Benaderd:** een SVG-vorm wordt een gewoon vak, klaar voor het beeld.
- **Genoemd en weggelaten:** afbeeldingen en lettertypen worden genoemd en niet gedownload. QR-codes, streepjescodes, beoordelingen, Lottie, audiogolven, geanimeerde achtergronden, groepen, verborgen lagen en lagen zonder vast vak blijven weg.

Deze import is gemaakt op basis van de openbare documentatie van Bannerbear en is nog niet met een echt account gebruikt. Vergelijk het resultaat met het voorbeeld van het sjabloon. Bannerbear V2 en Placid geven alleen veldnamen en een voorbeeld, dus bouw die sjablonen op het oog na.
:::

<!--i:eti-film-->
## Er een video van maken

Kies **Als getimede scènes**, of sleep het bestand naar de galerij en kies **Maak een video van de frames**. Elk frame, board of elke pagina wordt op volgorde een clip. Snijd de clips bij, voeg muziek of een voice-over toe en exporteer als MP4, WebM, GIF of APNG. [De sequence-editor](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Verder

- [Een ontwerp delen met regels](/info/create-a-tool.html): laat anderen de woorden en afbeeldingen wijzigen.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animeer de lagen van een geïmporteerde pagina.
- [Veel versies maken](/info/batch.html#make-many-versions-of-one-design): één kant-en-klaar bestand voor elke rij van een spreadsheet.
- [Een bestand exporteren](/info/exporting.html#word-opendocument-and-indesign): drukwerk, web en InDesign IDML.
- [Design tokens](/info/design-tokens.html): haal je kleuren uit Penpot of Tokens Studio.

<!--i:eti-shield-check-->
## Grenzen en veiligheid

- Een bestand mag tot 100 MB groot zijn, en een document in Lolly Design mag tot 20.000 lagen en 256 pagina's hebben.
- Bij SVG-beeld ligt de grens op 2.000 elementen. Lolly toont een waarschuwing en laat de rest weg.
- Lolly verwijdert scripts, event handlers en foreign objects uit elke SVG, zodat er geen code uit het bestand wordt uitgevoerd.
