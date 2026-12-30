# Importer et design

Åpne en fil fra Figma, Penpot, Illustrator, InDesign, Photoshop eller Affinity i Lolly Design, og rediger teksten, formene og bildene i den. Filen leses på enheten din, og ingenting lastes opp.

::: steps
- <!--i:eti-lolly--> **Åpne importen** I [Lolly Design](/#/tool/design) åpner du **Lolly-menyen** og velger **Importer et design**.
- <!--i:eti-layers--> **Velg hvordan** Under **Importer som** kan du erstatte tegnebrettet, legge til tegnebrett eller lage en video.
- <!--i:eti-upload--> **Velg filen** Hvert lag blir en boks du kan redigere.
- <!--i:eti-eye--> **Sammenlign** Sjekk skriftene og fargene mot originalen.
:::

![Lolly Design med en plakat på lerretet og Lolly-menyen øverst på verktøylinjen](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Velg hvordan filen skal komme inn

| Importer som | Hva du får |
|---|---|
| **Erstatt tavlen** | Én side, i samme størrelse som filen. En lang PDF eller presentasjon spør hvilken side. |
| **Som tegneflater** | Hver side eller hvert lysbilde som et tegnebrett |
| **Som tidsstyrte scener** | Hver side som en scene på tidslinjen |

<!--i:eti-image-upload-->
## Hva som kommer med fra hver app

| App | Fil | Hva som kommer med |
|---|---|---|
| **Figma** | `.fig`, fra *File → Save local copy* | Redigerbare lag, uten Figma-konto eller tillegg |
| **Penpot** | `.penpot` eller `.zip` | Tegnebrett, lag, sider og grupper. En `.penpot`-fil beholder også [oppsettene](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` lagret som *PDF-compatible*, eller `.pdf` | Vektorgrafikk, tekst og bilder |
| **InDesign** | `.idml`, eller `.indd` og `.indt` som [forhåndsversjon](#indesign-files) | Hvert oppslag med margene |
| **Photoshop** | `.psd` eller `.psb` | Tekst, former og baner. [Andre lag](#photoshop-files) blir til bilder. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` eller `.aftemplate` | [Tegnebrett, former, tekst og bilder](#affinity-files) |
| **PowerPoint** | `.pptx` | Ett lysbilde eller alle. [Gi en presentasjon ny profil](/info/rebrand.html) endrer også utseendet. |
| **AutoCAD og andre CAD-apper** | `.dxf` | [Linjer, kurver og tekst](#dxf-drawings-and-floor-plans), i grupper |
| **Alle andre designapper** | `.svg` | Former, tekst og bilder. I Figma fjerner du krysset for *Outline text* før du eksporterer. |

::: details Filer fra Premiere, Final Cut og Bannerbear
- **Premiere** og Final Cut Pro 7: en `.xml`-fil, eller en ZIP fra Lolly med XML og medier. [Utveksling av XML med Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO og Final Cut Pro X**: en `.edl`-, `.otio`- eller `.fcpxml`-fil (1.8 til 1.11). [Utveksling av EDL, OpenTimelineIO og FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: en V5-bildemal som `.json`. [Maler fra Bannerbear](#bannerbear-templates)

For tidslinjefilene velger du **Erstatt tavlen**. Klippene åpnes på tidslinjen, og importrapporten viser hva som ikke ble tatt i bruk. [Formater](/info/formats.html#bringing-files-in) har alle de andre filene Lolly åpner.
:::

Har du ingen fil for hånden? Åpne et av disse designene.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Hva som skjer med lagene

- **Tekst** forblir tekst, med størrelse, vekt, justering og farger.
- **Rektangler, sirkler og piller** forblir former, med fyll, opasitet og rotasjon.
- **Bilder** havner i **Mine bilder** på enheten din.
- **Kompleks grafikk** med fargeoverganger eller blandinger blir til et bilde som beholder utseendet.

Sammenlign resultatet med originalen før du deler det. Beskåret tekst, skrifter som mangler, og CMYK-farger kan se annerledes ut.

<!--i:eti-palette-->
## Skrifter og farger i designsystemet ditt

En skrift du ikke har, byttes ut med en fra designsystemet ditt. En melding viser hver endring og har en knapp, **Legg til merkevarefonter**. Vil du beholde skriften til firmaet ditt, legger du den til i rommet **Typografi** i [Lolly Design System Setup](/info/brand-studio.html) før du importerer. Importerte farger er som de er til du velger andre fra paletten din.

<!--i:eti-info-->
## Merknader for hver app

::: details Oppsett fra Penpot: beholdt eller låst
En `.penpot`-fil beholder flex- og grid-oppsett, grupper i grupper, sider med navn, opasitet og blandingsmoduser. [Oppsett i Lolly Design](/info/design-layout.html) forklarer kontrollene. En gruppe med maske, skygge eller uskarphet blir til et bilde der utseendet kan beholdes, og en kombinasjon som ikke støttes, gir en feilmelding.

Den eldre ZIP-eksporten fra Penpot har hver side som en SVG, så alle lagene får en fast posisjon. Meldingen etter importen sier hvor mange oppsett som ble låst. Et enkelt tegnebrett eksportert som SVG importeres på samme måte, uten melding.
:::

::: details InDesign-filer
**Importen av `.indd` og `.indt` er en forhåndsversjon.** Avstander, stiler og effekter kan avvike fra InDesign, og importrapporten viser advarslene. Når resultatet er viktig, eksporterer du en `.idml`-fil fra InDesign (*File → Export → InDesign Markup*) og importerer den.

Lolly konverterer filen på enheten din, uten InDesign. Filer fra InDesign 2.0 og nyere kan åpnes, opptil 100 MB i appen og 128 MB i en terminal. Du kan avbryte konverteringen.

- **Beholdes:** avsnitts- og tegnstiler, elementer fra malsider, tabeller, lister, fyll, streker, avrundede hjørner, opasitet og blandingsmoduser.
- **Tilnærmes:** blokkjustert tekst blir venstrejustert. En ramme med flere størrelser eller skrifter bruker de vanligste. En fargeovergang bruker den første fargen. Tekst som går gjennom flere rammer, havner i den første. Sammenslåtte celler mister de indre kantlinjene, og andre hjørneformer enn avrundede tegnes som avrundede.
- **Utelates:** avstand før og etter avsnitt, innrykk, store bokstaver, kapiteler, hevet og senket tekst, horisontal skalering, skråstilling, tekstbryting rundt objekter, skygger, andre effekter, vertikal justering i en ramme, tabellstiler og objekter forankret i tekst. Rapporten teller hver av dem.
- **Bilde som mangler:** velg navnet på det i Navigasjon, velg **Sett bilde** i Inspektør og last opp originalen.

I en terminal konverterer `lolly adobe indd document.indd --output=document.idml` en fil, og `lolly adobe idml document.indd` lister alle oppslagene. Konverteringen er skrevet ut fra eksempelfiler. [Kilde og forbehold](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop-filer
Lolly åpner dokumenter i RGB med 8, 16 og 32 biter, gråtoner, CMYK og Lab og viser dem i 8 biter. Tekst, effekter og smartobjekter som Lolly ikke kan lese, blir til bilder eller tilnærminger. Det er ikke verifisert at resultatet stemmer med Photoshop, så sammenlign det.

I en terminal kan du undersøke en fil, ta vare på en urørt kopi eller lage et Lolly Design-dokument:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Den siste kommandoen skriver hvert bildelag som en PNG i `media`, slik at `lolly package design.json --asset-dir=media` kan lage en `.lolly`-fil. [Lolly Darkroom](/info/darkroom.html) åpner også lag fra Photoshop og GIMP for fargejustering.
:::

::: details Affinity-filer
Filer fra Affinity 1, 2 og 3 åpnes på enheten din, uten Affinity.

- **Beholdes:** tegnebrett (eller sider), grupper og navnene på dem, opasitet, vanlige blandingsmoduser, rektangler, kurver med redigerbare punkter, ensfarget fyll og fargeoverganger, streker, skygger, tekststiler, tabeller og bilder.
- **Utelates eller tilnærmes:** avfasing, uskarphet, glød og andre effekter, justeringer, direkte filtre, masker, malsider, streker på innsiden eller utsiden av en kurve og fargeprofilen til CMYK-bilder. Importrapporten lister hver av dem med antall.
- **Tekst** settes på nytt, så linjeskift kan flytte seg. En skrift som mangler, byttes ut med den nærmeste.

Affinity publiserer ikke filformatet sitt. Leseren er skrevet med hjelp av AI ut fra en offentlig beskrivelse og er ikke kontrollert i Affinity. Hvis lagene ikke kan leses, åpnes filen som ett bilde med en merknad. Når resultatet er viktig, eksporterer du en SVG eller en PDF fra Affinity.

En fil kan være på opptil 96 MB, med 32 millioner dekodede piksler. Ressursbiblioteker, pensler og stiler kan ikke åpnes. I en terminal skriver `lolly affinity file.afdesign` ut detaljene, `--preview=preview.png` skriver forhåndsvisningen og `--output=design.json` skriver lagene. [Kilde og opphav](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF-tegninger og plantegninger
ASCII- og binærfiler lagret av AutoCAD R12 til 2018 kan åpnes. Hvert DXF-lag blir en gruppe, og hver tekst blir en tekstboks. Tegningen skaleres til omtrent 2400 piksler på langsiden. Importrapporten oppgir den virkelige målestokken som «one pixel is N mm». En fil uten enheter leses som millimeter.

- **Utelates og telles i rapporten:** eksterne referanser (XREF-er), oppsett i papirrom, visningsporter, lag som er av eller frosset, skraveringer, solider, ledelinjer og bilder. Åpne en ekstern referanse som en egen fil.
- **Skrifter:** Lolly kan ikke tegne SHX-skrifter, så den teksten får standardskriften.
- **Grenser:** 32 MB, 2 millioner gruppekoder, 250 000 enheter, 10 000 blokker og 2000 lag i Lolly Design. Blokker utvides i opptil åtte nivåer.

I en terminal skriver `lolly dxf plan.dxf` ut rapporten. `--output=plan.svg` skriver en forhåndsvisning, `--output=plan.json` skriver boksene, og `--layers=WALLS,DOORS` beholder bare de lagene.
:::

::: details Maler fra Bannerbear
Last ned JSON-filen til V5-malen, eller la [`lw render-api inventory`](/info/work-move-from-render-api.html) ta vare på en kopi av hver. Åpne filen her, eller kjør `lolly import template.json`.

- **Beholdes:** tekst, rektangler, sirkler og bilderammer, med posisjon, størrelse, rotasjon og opasitet. Lagnavn blir ID-er, så gamle forespørsler kan bruke de samme navnene.
- **Tilnærmes:** en SVG-form blir en enkel boks, klar for grafikken.
- **Listes og utelates:** bilder og skrifter står i listen, men lastes ikke ned. QR-koder, strekkoder, vurderinger, Lottie, lydbølger, animerte bakgrunner, grupper, skjulte lag og lag uten en fast boks utelates.

Denne importen er bygd ut fra den offentlige dokumentasjonen til Bannerbear og er ikke prøvd mot en ekte konto. Sammenlign resultatet med forhåndsvisningen av malen. Bannerbear V2 og Placid gir bare feltnavn og en forhåndsvisning, så de malene må du bygge opp igjen på øyemål.
:::

<!--i:eti-film-->
## Gjør det til en video

Velg **Som tidsstyrte scener**, eller slipp filen på galleriet og velg **Lag en video fra rammene**. Hver ramme, hvert tegnebrett eller hver side blir et klipp, i rekkefølge. Kort ned klippene, legg til musikk eller en fortellerstemme, og eksporter MP4, WebM, GIF eller APNG. [Sekvensredigereren](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Gå videre

- [Del et design med regler](/info/create-a-tool.html): la andre endre ordene og bildene.
- [Koreografi](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animer lagene på en importert side.
- [Lag mange versjoner](/info/batch.html#make-many-versions-of-one-design): én ferdig fil for hver rad i et regneark.
- [Eksporter en fil](/info/exporting.html#word-opendocument-and-indesign): trykk, nett og InDesign IDML.
- [Designtokener](/info/design-tokens.html): hent fargene dine fra Penpot eller Tokens Studio.

<!--i:eti-shield-check-->
## Grenser og sikkerhet

- En fil kan være på opptil 100 MB, og et Lolly Design-dokument kan ha opptil 20 000 lag og 256 sider.
- SVG-grafikk stopper ved 2000 elementer. Lolly viser en advarsel og utelater resten.
- Lolly fjerner skript, hendelsesbehandlere og fremmede objekter fra hver SVG, så ingen kode i filen kjører.
