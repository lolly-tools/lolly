# Importera en design

Öppna en fil från Figma, Penpot, Illustrator, InDesign, Photoshop eller Affinity i Lolly Design och redigera dess text, former och bilder. Filen läses på din enhet och inget laddas upp.

::: steps
- <!--i:eti-lolly--> **Öppna importen** Öppna **Lolly-menyn** i [Lolly Design](/#/tool/design) och välj **Importera en design**.
- <!--i:eti-layers--> **Välj hur** Under **Importera som** kan du ersätta ritytan, lägga till ritytor eller göra en video.
- <!--i:eti-upload--> **Välj filen** Varje lager blir en ruta som du kan redigera.
- <!--i:eti-eye--> **Jämför** Kontrollera typsnitt och färger mot originalet.
:::

![Lolly Design med en affisch på ritytan och Lolly-menyn högst upp i verktygsraden](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Välj hur filen ska komma in

| Importera som | Vad du får |
|---|---|
| **Ersätt brädet** | En sida, i filens storlek. För en lång PDF eller presentation får du välja sida. |
| **Som ritytor** | Varje sida eller bild som en rityta |
| **Som tidsstyrda scener** | Varje sida som en scen på tidslinjen |

<!--i:eti-image-upload-->
## Vad som följer med från varje app

| App | Fil | Vad som följer med |
|---|---|---|
| **Figma** | `.fig`, från *File → Save local copy* | Redigerbara lager, utan Figma-konto eller insticksprogram |
| **Penpot** | `.penpot` eller `.zip` | Ritytor, lager, sidor och grupper. En `.penpot`-fil behåller också sina [layouter](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` sparad som *PDF-compatible*, eller `.pdf` | Vektorgrafik, text och bilder |
| **InDesign** | `.idml`, eller `.indd` och `.indt` som en [förhandsvisning](#indesign-files) | Varje uppslag med sina marginaler |
| **Photoshop** | `.psd` eller `.psb` | Text, former och banor. [Andra lager](#photoshop-files) blir bilder. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` eller `.aftemplate` | [Ritytor, former, text och bilder](#affinity-files) |
| **PowerPoint** | `.pptx` | En bild eller alla. [Förnya en presentation](/info/rebrand.html) ändrar också utseendet. |
| **AutoCAD och CAD-appar** | `.dxf` | [Linjer, kurvor och text](#dxf-drawings-and-floor-plans), i grupper |
| **Andra designappar** | `.svg` | Former, text och bilder. I Figma avmarkerar du *Outline text* innan du exporterar. |

::: details Filer från Premiere, Final Cut och Bannerbear
- **Premiere** och Final Cut Pro 7: en `.xml`-fil, eller en ZIP från Lolly med XML och media. [Utbyte med Premiere-XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO och Final Cut Pro X**: en `.edl`-, `.otio`- eller `.fcpxml`-fil (1.8 till 1.11). [Utbyte med EDL, OpenTimelineIO och FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: en V5-bildmall som `.json`. [Bannerbear-mallar](#bannerbear-templates)

För tidslinjefilerna väljer du **Ersätt brädet**. Klippen öppnas på tidslinjen, och importrapporten listar det som inte tillämpades. [Format](/info/formats.html#bringing-files-in) har alla andra filer som Lolly öppnar.
:::

Har du ingen fil till hands? Öppna en av de här designerna.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Vad som händer med lagren

- **Text** förblir text, med sin storlek, vikt, justering och färg.
- **Rektanglar, cirklar och pillerformer** förblir former, med sin fyllning, opacitet och rotation.
- **Bilder** hamnar i **Mina bilder** på din enhet.
- **Komplex grafik** med gradienter eller blandningslägen blir en bild som behåller sitt utseende.

Jämför resultatet med originalet innan du delar det. Beskuren text, saknade typsnitt och CMYK-färger kan se annorlunda ut.

<!--i:eti-palette-->
## Typsnitt och färger i ditt designsystem

Ett typsnitt som du inte har byts mot ett från ditt designsystem. Ett meddelande listar varje byte och har knappen **Lägg till varumärkets typsnitt**. Vill du behålla företagets typsnitt lägger du till det i rummet **Typografi** i [Lolly Design System Setup](/info/brand-studio.html) innan du importerar. Importerade färger ändras inte förrän du väljer andra ur din palett.

<!--i:eti-info-->
## Om varje app

::: details Penpot-layouter: kvar eller låsta
En `.penpot`-fil behåller sina flex- och rutnätslayouter, grupper i grupper, namngivna sidor, opacitet och blandningslägen. [Layout i Lolly Design](/info/design-layout.html) förklarar reglagen. En grupp med en mask, en skugga eller en oskärpa blir en bild när utseendet går att behålla, och en kombination som inte stöds ger ett fel.

Penpots äldre ZIP-export har varje sida som en SVG, så alla lager har en fast position. Meddelandet efter importen anger hur många layouter som blev låsta. En enda rityta som exporteras som SVG importeras på samma sätt, utan meddelande.
:::

::: details InDesign-filer
**Importen av `.indd` och `.indt` är en förhandsversion.** Avstånd, stilar och effekter kan skilja sig från InDesign, och importrapporten listar varningarna. När resultatet är viktigt exporterar du en `.idml`-fil från InDesign (*File → Export → InDesign Markup*) och importerar den.

Lolly konverterar filen på din enhet, utan InDesign. Filer från InDesign 2.0 och senare går att öppna, upp till 100 MB i appen och 128 MB i en terminal. Du kan avbryta konverteringen.

- **Följer med:** stycke- och teckenstilar, objekt på mallsidor, tabeller, listor, fyllningar, konturer, rundade hörn, opacitet och blandningslägen.
- **Återges ungefärligt:** marginaljusterad text blir vänsterställd. En ram med flera storlekar eller typsnitt använder de vanligaste. En gradient använder sin första färg. Text som löper genom flera ramar hamnar helt i den första. Sammanslagna celler förlorar sina inre kantlinjer, och andra hörnformer än rundade ritas rundade.
- **Följer inte med:** avstånd före och efter stycken, indrag, versaler, kapitäler, upphöjd och nedsänkt text, horisontell skala, skevning, textomslag, skuggor, andra effekter, vertikal justering i en ram, tabellstilar och objekt som är förankrade i text. Rapporten räknar alla.
- **Foto saknas:** välj dess namn i Navigatorn, välj **Ange bild** i inspektören och ladda upp originalet.

I en terminal konverterar `lolly adobe indd document.indd --output=document.idml` en fil, och `lolly adobe idml document.indd` listar varje uppslag. Konverteraren är skriven utifrån exempelfiler. [Källa och förbehåll](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop-filer
Lolly öppnar RGB-, gråskale-, CMYK- och Lab-dokument med 8, 16 och 32 bitar och visar dem i 8 bitar. Text, effekter och smarta objekt som Lolly inte kan läsa blir bilder eller ungefärliga återgivningar. Vi har inte verifierat att resultatet är likadant som i Photoshop, så jämför det.

I en terminal kan du granska en fil, behålla en orörd kopia eller skapa ett Lolly Design-dokument:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Det sista kommandot skriver varje bildlager som en PNG i `media`, så att `lolly package design.json --asset-dir=media` kan göra en `.lolly`-fil. [Lolly Darkroom](/info/darkroom.html) öppnar också lager från Photoshop och GIMP för färgkorrigering.
:::

::: details Affinity-filer
Filer från Affinity 1, 2 och 3 öppnas på din enhet, utan Affinity.

- **Följer med:** ritytor (eller sidor), grupper och deras namn, opacitet, vanliga blandningslägen, rektanglar, kurvor med redigerbara punkter, enfärgade fyllningar och gradientfyllningar, konturer, skuggor, textstilar, tabeller och bilder.
- **Följer inte med eller återges ungefärligt:** fasning, oskärpa, sken och andra effekter, justeringar, livefilter, masker, mallsidor, konturer inuti eller utanför en kurva och färgprofilen för CMYK-bilder. Importrapporten listar var och en med ett antal.
- **Text** sätts om, så radbrytningar kan flyttas. Ett typsnitt som saknas byts mot det närmaste.

Affinity publicerar inte sitt filformat. Läsaren är skriven med AI-hjälp utifrån en offentlig beskrivning och är inte kontrollerad i Affinity. Om lagren inte går att läsa öppnas filen som en enda bild med en anteckning. När resultatet är viktigt exporterar du en SVG eller PDF från Affinity.

En fil får vara upp till 96 MB, med 32 miljoner avkodade pixlar. Tillgångsbibliotek, penslar och stilar går inte att öppna. I en terminal skriver `lolly affinity file.afdesign` ut detaljerna, `--preview=preview.png` sparar förhandsvisningen och `--output=design.json` sparar lagren. [Källa och ursprung](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF-ritningar och planritningar
ASCII- och binärfiler som har sparats av AutoCAD R12 till 2018 går att öppna. Varje DXF-lager blir en grupp och varje textstycke blir en textruta. Ritningen skalas till ungefär 2 400 pixlar på långsidan. Importrapporten anger den verkliga skalan som ”one pixel is N mm”. En fil utan enheter läses som millimeter.

- **Följer inte med, och räknas i rapporten:** externa referenser (XREF), layouter i pappersrymden, visningsfönster, lager som är avstängda eller frysta, skrafferingar, solider, hänvisningslinjer och bilder. Öppna en extern referens som en egen fil.
- **Typsnitt:** Lolly kan inte rita SHX-typsnitt, så den texten får standardtypsnittet.
- **Gränser:** 32 MB, 2 miljoner gruppkoder, 250 000 entiteter, 10 000 block och 2 000 lager i Lolly Design. Block fälls ut i upp till åtta nivåer.

I en terminal skriver `lolly dxf plan.dxf` ut rapporten. `--output=plan.svg` sparar en förhandsvisning, `--output=plan.json` sparar rutorna och `--layers=WALLS,DOORS` behåller bara de lagren.
:::

::: details Bannerbear-mallar
Ladda ner V5-mallens JSON, eller låt [`lw render-api inventory`](/info/work-move-from-render-api.html) spara en kopia av varje mall. Öppna filen här eller kör `lolly import template.json`.

- **Följer med:** text, rektanglar, cirklar och bildramar, med position, storlek, rotation och opacitet. Lagernamn blir id:n, så gamla förfrågningar kan använda samma namn.
- **Återges ungefärligt:** en SVG-form blir en enkel ruta, redo för grafiken.
- **Listas men följer inte med:** bilder och typsnitt listas men laddas inte ner. QR-koder, streckkoder, betyg, Lottie, ljudvågor, animerade bakgrunder, grupper, dolda lager och lager utan en fast ruta följer inte med.

Importen är byggd utifrån Bannerbears offentliga dokumentation och har inte körts mot ett riktigt konto. Jämför resultatet med mallens förhandsvisning. Bannerbear V2 och Placid lämnar bara ut fältnamn och en förhandsvisning, så de mallarna får du bygga om med ögat.
:::

<!--i:eti-film-->
## Gör den till en video

Välj **Som tidsstyrda scener**, eller släpp filen på galleriet och välj **Skapa en video från dess bildrutor**. Varje ram, rityta eller sida blir ett klipp, i ordning. Trimma klippen, lägg till musik eller en berättarröst och exportera sedan MP4, WebM, GIF eller APNG. [Sekvensredigeraren](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Fortsätt

- [Dela en design med regler](/info/create-a-tool.html): låt andra ändra orden och bilderna.
- [Koreografera](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animera lagren på en importerad sida.
- [Gör många versioner](/info/batch.html#make-many-versions-of-one-design): en färdig fil för varje rad i ett kalkylark.
- [Exportera en fil](/info/exporting.html#word-opendocument-and-indesign): tryck, webb och InDesign IDML.
- [Designtokens](/info/design-tokens.html): ta med dina färger från Penpot eller Tokens Studio.

<!--i:eti-shield-check-->
## Gränser och säkerhet

- En fil får vara upp till 100 MB, och ett Lolly Design-dokument får ha upp till 20 000 lager och 256 sidor.
- SVG-grafik stannar vid 2 000 element. Lolly visar en varning och utelämnar resten.
- Lolly tar bort skript, händelsehanterare och främmande objekt från varje SVG, så ingen kod i filen körs.
