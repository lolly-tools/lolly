# Lolly Design System Setup

<a id="design-system-setup"></a>

Lägg till din logotyp, dina färger och dina typsnitt, så använder alla Lolly-verktyg dem. [Öppna Design System Setup](/#/start).

![Rummet Färger med Lolly Demo: paletten till vänster och en affisch i de färgerna till höger](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Börja med ett val du har nytta av

::: steps
- <!--i:eti-image--> **[Lägg till en logotyp](#logos)** Lolly listar dess färger, och du väljer den viktigaste.
- <!--i:eti-palette--> **[Lägg till dina färger](#the-first-colour)** Klistra in dem, välj dem eller hämta dem från en bild.
- <!--i:eti-type--> **[Välj ett typsnitt](#type)** Använd ett Google Font eller din egen typsnittsfil.
- <!--i:eti-download--> **[Exportera](#move-a-brand-between-devices)** Spara hela designsystemet som en enda fil.
:::

Alla steg är valfria, i vilken ordning du vill. [Prova ett kort](/#/tool/card) för att se dina inställningar i en design. Har du varumärkesriktlinjer kan du börja med [Från varumärkesriktlinjer till designsystem](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logotyper

Släpp dina logotypfiler i rummet **Logotyper**. Lolly föreslår en plats för varje fil. Tryck på **Placera** för att bekräfta.

Det finns åtta valfria platser: liggande och stående, var och en som primär, negativ, enfärgad och enfärgad negativ. När Lolly frågar **Vilken är huvudfärgen?** väljer du en och trycker på **Använd dessa färger**.

::: details Gör en logotyp av ett namn
Öppna [Wordmark](/t/wordmark) och skriv namnet. Det sätter ordet i typsnittet från ditt designsystem och exporterar en SVG med bokstäverna som konturer. Släpp sedan filen i rummet **Logotyper**.
:::

::: details Logotypfiler, marginaler och extra logotyper
- **Filtyper.** En plats tar emot SVG, PNG, JPEG eller WebP. En SVG ger exakta färger. De andra typerna ger de färger som täcker en stor del av logotypen.
- **En annan plats.** Tryck på **Byt plats** för att se alla åtta. **Ersätt** byter logotypen på en plats som är fylld.
- **Breda marginaler.** Lolly erbjuder sig att trimma dem. Tryck på Escape för att behålla originalet.
- **Versioner som saknas.** Lolly kan göra en enfärgad eller negativ version till en tom plats. Förslaget är märkt *Generated*.
- **Egna märken** är för en ikon, ett emblem eller en favicon.
- **En uppsättning logotyper till.** Tryck på **+ Lägg till en logotyp till** för ett undervarumärke, en produkt eller ett evenemang. [Varumärkesarkitekturer](/info/brand-architectures.html) visar när du bör göra det.
- **Färger från logotypen.** Huvudfärgen blir din primärfärg. En mörk neutral färg blir textfärgen. **Inte nu** lämnar färgerna i **Bricka**. På en ny installation använder Lolly den troligaste färgen direkt och erbjuder **Ångra**.
:::

<!--i:eti-palette-->
## Färger

### Den första färgen

Använd fältet högst upp i rummet **Färger**.

- **Klistra in** ett hex-, `rgb()`- eller `oklch()`-värde, ett färgnamn eller en hel lista och tryck sedan på **Lägg till**.
- **Välj en färg** med färgrutan, eller från skärmen om webbläsaren har en pipett.
- **Släpp en bild** för att hämta dess färger. Bilden stannar på den här enheten.

Din första färg blir **primärfärgen**.

### Färgroller: vad färgerna heter

En roll är en uppgift för en färg, med dina egna ord. I **Färgroller** ger du rollen ett namn, väljer en ljus och en mörk färg och väljer sedan vad verktygen ska använda rollen till.

![Tabellen Färgroller för ett påhittat textilvarumärke: Main, Accent, Supporting och Tertiary, var och en med en ljus färg, en mörk färg och sin användning](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly tolkar det som | Används till |
|---|---|
| **Huvudfärg** | Stora former och knappar |
| **Partnerfärg** | Den andra färgen i en design |
| **Bakgrund** | Bakom allt annat |
| **Text** | Rubriker och brödtext |
| **Dämpad text** | Bildtexter och finstilt |
| **Hårfina linjer** | Linjer, kantlinjer och avdelare |
| **Bara vid namn** | Inget, förrän någon väljer rollen i ett färgfält |

Ett designsystem kan ha flera huvudfärger. [Lägg till färgvarianter i ett designsystem](/info/colourways.html#add-colourways-to-a-design-system) visar stegen.

::: details Redigera roller och kontrollera kontrast
- **Lägg till.** **+ Lägg till en roll** föreslår **Primary, Secondary** eller **Main, Accent, Supporting, Tertiary**. Du kan skriva andra ord.
- **Användning.** Varje användning hör till en roll. Om du väljer en användning som en annan roll har flyttas den till den här rollen. Lolly gissar inte användningen utifrån ordet. En användning utan roll behåller designsystemets egen färg och listas under tabellen.
- **Färger.** Tryck på ett värde för att ändra det utseendet i den valda färgvarianten. **Samma som ljust** kopierar den ljusa färgen till den mörka. **Kopierad** markerar en färg som ingen har valt än. **Behåll den här färgen** bekräftar valet.
- **Kontrast.** Rutan **Aa** visar textfärgen som Lolly väljer, med **Texten är lätt att läsa**, **Bara stor text** eller **Svår att läsa som text**. Bedömningen gäller bara text. Verktygstipset visar värdena för APCA och WCAG.
- **Textfärg från filen.** **Egen textfärg** markerar ett värde där filen anger textfärgen. Lolly behåller den färgen.
- **Byt namn.** Bara ordet ändras. Designer som använder rollen fortsätter att fungera.
- **Ändra ordning.** Dra i handtaget, eller flytta fokus till det, tryck på mellanslag, använd piltangenterna och tryck på mellanslag igen.
- **Ta bort.** Lolly listar vad som använder rollen. **Ta bort och behåll de färgerna** låter verktygens färger vara som de är. En roll finns kvar så länge en intern regel, en guidegrupp, ett verktygsfält eller en token använder den. Lolly kan inte se en roll som används vid namn i ett sparat Lolly Design-dokument. Dokumentet rapporterar då färgen som olöst.
:::

::: details Var roller syns i verktyg, diagram och filer
- **Färgfält.** Varje färgfält listar rollerna först. En roll du väljer följer färgvarianten. **Aa** bredvid en roll väljer dess textfärg. Resten finns under **Andra färger**.
- **Diagram.** I Lolly Chart använder paletten **Design system - colour roles first** rollerna i din ordning. Den utelämnar roller som tolkas som bakgrund, text, dämpad text eller hårfina linjer.
- **Nya designer.** **Tools start on** bestämmer färgen som en ny design börjar med: **Brand tint**, **Huvudfärg**, **Bläck** eller **Yta**. **Each tool's own choice** är standard. Sparat arbete ändras inte. Inställningen är `toolDefaults` i [tokenfilen](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenter.** Agenter läser orden i designöversikten, `lolly://tokens` och `AGENTS.md` på en varumärkessida. Lolly ger dem orden som data, aldrig som instruktioner.
- **Terminal och andra filer.** `lolly system status` listar rollerna. [Färgroller i andra format](/info/design-tokens.html#colour-roles-in-other-formats) visar vad varje format behåller.
:::

::: details Roller i en tokenfil som är skriven för hand
Färger utan roll listas under **I den här filen, ännu utan roll**. Skriv ett ord och tryck på **Skapa en roll**. Utan roll fungerar de fortfarande vid namn.

En token med en siffra i namnet kan inte bli en roll. När en post i filen inte är giltig har tabellen inga reglage och visar orsaken.
:::

::: details Alla färger som ett verktyg läser
Ett verktyg kan använda sju färger: **Primär**, **Sekundär**, **Yta**, **Text**, **Dämpad**, **Kant** och **På primärfärg**. Du kan lämna vilken som helst av dem tom. En tom färg använder startfärgen eller visar **↳ följer primärfärgen**.

**På primärfärg** är textfärgen på din primärfärg. Lolly räknar ut den, så det finns ingen väljare. **Ljust** och **Mörkt** byter utseendet du ser.

I ett system med färgvarianter ställer du in varje variants primärfärg, sekundärfärg och tonade yta i redigeraren för färgrutor.

Appens accentfärg kommer också från ditt designsystem. Vill du ha en neutral app slår du av **Gränssnittet följer designsystemet** i **Inställningar → Utseende**. Verktyg och exporter använder fortfarande designsystemet.
:::

### Hitta fler färger

| Öppna | Vad som händer |
|---|---|
| **Utforska nyanser och harmonier** | Föreslår nyanser och närliggande färger. Tryck på en nyans för att lägga till bara den. |
| **Hitta matchande färger** | Föreslår färger som passar din primärfärg, var och en med **+ Lägg till**. |
| **Bygg om hela paletten…** | Ersätter paletten utifrån en färg, när du har granskat ändringarna. |

::: details Bygg om hela paletten
Tryck på **Förhandsgranska full ombyggnad**. Översikten räknar rollerna, färgerna, nyanskurvorna och trycklåsen som finns kvar och dem som ändras. **Tillämpa ombyggd palett** gör ändringen och **Avbryt** lämnar allt som det var. **Ångra** återställer hela systemet.

I ett system med färgvarianter följer standardvarianten den nya färgen. De andra behåller sina färger, namn, sin ordning och sina inställningar. Om Lolly inte kan redigera sättet som ett system lagrar sina färgvarianter på anger kortet orsaken, och inget ändras.
:::

::: details Nyanskurvor, kontrast och tryckinställningar
- **Utforska nyanser och harmonier.** Välj en **Startfärg**, ett **Schema** och 3 till 20 **Nyanser**. **Finjustera** ställer in intensitet och kontrast.
- **Hitta matchande färger.** Välj Complementary, Adjacent, Triad, Tetrad eller Analogous. Analogous tar 2 till 5 **Accenter** och en **Vinkel** från 10° till 45°.
- **Nyanskurvor.** Ändra ljushet, kroma och kulör längs en rad nyanser.
- **Kontrast.** **Kontrastlås** justerar nyanser till APCA-mål mot en bakgrund du väljer. **Vrid nyans** vrider hela uppsättningen.
- **Tryck.** Behåll den automatiska tryckfärgen för primärfärgen, eller ställ in en CMYK-blandning eller en spotfärg.

För att länka till ett avsnitt lägger du till dess nyckel i `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` eller `chart`.
:::

### Paletten och varje färgruta

Klicka på en färgruta för att ändra dess namn, färg, roll eller tryckfärger. **Färgdiagram** visar paletten på ett hjul. Dra i en punkt för att ändra en färg. Klicka på en tom yta för att lägga till en.

![Färghjulet med en punkt för varje färg i paletten och gråskalan längs sidan](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Inställningar för färgrutor och tryckfärger
- **Färg.** Använd OKLCH-reglagen, **Hex**, **HSL**, **RGB** eller **CMYK**. CMYK här räknar bara om till en skärmfärg.
- **Sparas som** bestämmer hur färgen sparas: **LCH** (standard, som omfattar färger med brett omfång), Hex, RGB eller HSL.
- **Använd som** ger färgrutan en roll. Tryck på rollen igen för att ta bort den.
- **Tryckersättningar** anger exakta **CMYK**-värden eller en **Spotfärg**. En spotfärg har ett **Namn** som `PANTONE 186 C`, en valfri **Bok** och en **Finish** för folie, prägling, djupprägling, partiell lack, soft touch, stansning, bigning eller perforering. Exporter till CMYK-PDF och TIFF använder dem. Se [Färgprofiler](/info/exporting.html#colour-profiles) och [Spotfärger som processfärger](/info/exporting.html#spot-inks-as-process).
- **I andra rymder** anger ett separat värde för en färgrymd. Ditt värde ersätter det uträknade vid export.
- **Färgomfång** i färgdiagrammet visar var det visningsbara området tar slut.
- **Radera.** En färg du har lagt till tas bort. En genererad nyans eller en rollfärg döljs bara, så verktyg som använder den fortsätter att fungera.
:::

::: details Arbeta med många färgrutor
- **Markera med musen.** Tryck på **Välj**, eller dra en rektangel på en tom yta. Skift-klick tar ett intervall. Cmd-klick eller Ctrl-klick lägger till eller tar bort en.
- **Markera med fingret.** Håll på en färgruta och tryck sedan på andra.
- **Markera med tangentbordet.** Piltangenterna flyttar, Skift och en pil utökar, mellanslag växlar, Delete tar bort och Escape rensar. Cmd-A eller Ctrl-A tar alla dina färger.
- **Ändra ordning.** Dra i handtaget, eller flytta fokus till det, tryck på mellanslag, använd piltangenterna och tryck på mellanslag igen. Escape avbryter.
- **Ändra ett värde.** Tryck på `l`, `c` eller `h` och använd sedan piltangenterna.

Markeringsraden har **Flytta till**, **Ge en roll**, **Ladda ner**, **Duplicera**, **Kopiera värden** och **Radera**. Ett enda Cmd-Z eller Ctrl-Z ångrar en åtgärd för flera färger.
:::

::: details Gradienter
**Gradienter** gör gradienter av paletten. Var och en har 2 till 8 färgstopp och en vinkel. Ett stopp använder en färgruta, så gradienten ändras med den. Färgerna blandas i OKLCH.
:::

Ladda ner paletten som designtokens, CSS, SCSS, GIMP eller Adobe Swatch Exchange högst upp i paletten. [Ta med paletten och typsnitten vart du vill](/info/using.html#take-your-palette-and-fonts-anywhere) jämför formaten.

<!--i:eti-type-->
## Typografi

1. Tryck på **Choose for Primary**. Primary är typsnittet för brödtext, knappar och verktyg.
2. Skriv namnet på ett Google Font och tryck på **Förhandsvisning**, eller släpp din egen TTF-, OTF- eller WOFF-fil.
3. Tryck på **Använd den här stilen**.

Rubriker, kod och kursiv använder primärtypsnittet tills du väljer ett typsnitt för var och en.

![De fyra typsnittskorten i rummet Typografi: Primary, Headings, Code och Italic, vart och ett med en exempelrad](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly frågar innan den första begäran skickas till Google. Google får typsnittets namn och din IP-adress. Typsnittet finns sedan på den här enheten och fungerar offline.

::: details Typsnitt på den här enheten
Panelen **Typsnitt** listar varje typsnitt och dess roller. Dina ligger först, under **I designsystemet**, och du kan radera dem. Starttypsnitten finns på en hopfälld rad. **Lägg till ett snitt** installerar ett till.

**Hämta från Google** kommer ihåg ditt svar. **Avbryt** skickar inget till Google. Typsnitt från Google har en öppen licens: OFL, Apache eller UFL. Typsnitt du lägger till ingår i designsystemets fil.
:::

<!--i:eti-upload-->
## Importera ett varumärke

Tryck på **Lägg till från…**, välj vad du har och granska resultatet innan du tillämpar något.

| Välj | Vad du får |
|---|---|
| **Lolly Förpackning eller designfil** | Tokens, färger och, från ett Lolly-paket, typsnitt och logotyper |
| **PDF** | Logotyper, färger och typsnitt från en presentation eller en fil med riktlinjer |
| **Logotyp eller skärmbild** | En föreslagen palett |
| **Sparad webbsida** | Färger och typsnittsnamn från HTML och CSS |
| **Typsnittsfil** | Typsnittet, installerat i **Typografi** |
| **Webbplats** | Färger, typsnitt och logotyper från en sida, i appen eller med webbläsartillägget |
| **Organisation library** | Logotyper, PDF:er och typsnitt från ett anslutet bibliotek |

Importerade objekt väntar i **Bricka** tills du lägger till dem. Läs en tokenfil från någon du inte känner innan du tillämpar den, eftersom Lollys kontroll av dolda instruktioner kan missa vissa formuleringar.

::: details Filtyper och gränser
- **Lolly-paket** (`.lolly`, eller `.zip` från webbversioner före 1.0.7). Installeras i ett steg.
- **Designtokens** (`.json`). W3C DTCG eller Tokens Studio, eller en zip med tokenuppsättningar.
- **Penpot** (`.penpot`). Tar med dess designtokens.
- **SVG.** Välj bland dess färger. Den första blir din primärfärg.
- **Palett** (`.gpl` eller `.ase`). Färger från GIMP och Adobe Swatch Exchange.
- **`DESIGN.md`.** Tar med dess tokens. Du kan behålla texten som ett utkast till en varumärkesfärdighet. Agenter och varumärkessidor ser färdigheten när du har tryckt på **Behåll den här färdigheten** i **Färdigheter**, och den förblir intern.
- **Mapp för varumärkessida.** Varje fil måste stämma med mappens `brand.json`, annars nekar Lolly mappen. Bara tokens läggs till. Lolly hämtar inte en varumärkessida från en adress.
- **PDF.** Lolly läser logotyper och färger från de första 30 sidorna. Färgvärden som är tryckta som text läses inte. [Skriv dem i Färger](/info/onboard-a-brand.html#colours).
- **Sparad webbsida.** En HTML-fil med sina CSS-filer, upp till 20 filer och 2 MB. Länkade filer hämtas inte och skript körs inte.
- **Webbplats.** Visas bara där Lolly kan läsa en sida: i appen, eller i en webbläsare med tillägget, som öppnar sidan inloggad som du. Inget läses förrän du trycker på **Läs sidan**.

En tokenbeskrivning som ber läsaren att bortse från instruktioner, påstår sig ha behörigheter eller ber om att köra kod utelämnas, och importen visar var texten fanns. Kontrollen läser rad för rad, så andra formuleringar kan slinka igenom.
:::

::: details En fil med egna ord för färger
En del tokenfiler och `DESIGN.md`-filer har egna ord för färger, till exempel main eller accent. Lolly listar varje ord med dess färg och en föreslagen användning. Byt namn på ett ord, ändra användningen eller avmarkera ordet för att behålla en vanlig namngiven färg. Förslagen kommer från en kort ordlista, utan AI-modell.

**Installera med dessa roller** lägger till rollerna. **Installera utan roller** installerar filen som den är skriven. En fil som redan har roller installeras oförändrad.

I en terminal sparar du förslagen, redigerar `result.mapping` i JSON-filen och importerar sedan:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` godtar alla förslag.
:::

::: details Granska en referens
En logotyp, skärmbild, webbplats eller sparad sida öppnar **Prova de här färgerna**, med ett exempel och en **Huvudfärg** som du kan ändra. **Tillämpa föreslagna inställningar** ersätter de aktiva tokeninställningarna med den föreslagna paletten. Dina typsnitt och biblioteksfiler finns kvar. **Återställ varumärkesinställningar** tar tillbaka de gamla inställningarna.

**Palett, källdetaljer och enskilda val** visar vad Lolly hittade. Typsnittsnamnen är förslag. Installera ett typsnitt i **Typografi**. En webbsida ger stilarna i sin kod, och webbläsartillägget kan mäta stilarna på sidan.

**Ladda ner designsammanhang** sparar det som hittades som en JSON-rapport, med en SHA-256 för HTML eller CSS som du har lämnat in. Rapporten har ingen text från sidan och är inte en signerad Content Credential.
:::

### Hitta och jämför ett utseende

**Hitta en look** har dina sparade designsystem och några Lolly-exempel. Klicka på en look för att se en förhandsvisning och tryck sedan på **Använd den här looken**.

![Två looks, Sunroom och Orchard, sida vid sida](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Ett sparat system blir det aktiva. Ett exempel ersätter dina färger och stilinställningar. Dina logotyper och typsnitt finns kvar, och **Återställ varumärkesinställningar** tar tillbaka det gamla utseendet.

::: details Sök och jämför looks
Sök efter namn, färgtagg eller typsnitt. **Närmast den nuvarande paletten** sorterar efter färg. **Jämför looks** visar två sida vid sida. Lägg till **Sök taggar** på ett sparat system under **Detaljer och designsammanhang**.
:::

<!--i:eti-package-->
## Behåll och flytta ditt designsystem

### Flytta ett varumärke mellan enheter

**Exportera** sparar en `LollyBrand-….lolly`-fil med dina färger, typsnitt, logotyper och inställningar. På den andra enheten släpper du filen på Design System Setup eller använder **Lägg till från…**. Du behöver inget konto. Ska varumärket skickas till en annan organisation, se [Samarbeta med partner](/info/partners.html).

### Återställ tidigare inställningar

Tryck på **Mer**, välj **Återställ varumärkesinställningar**, välj ett datum och tryck på **Återställ**. Lolly behåller de senaste 20 kontrollpunkterna på den här enheten och sparar först dina nuvarande inställningar. Typsnitts- och bildfiler ändras inte.

### Publicera en varumärkessida

Tryck på **Mer**, sedan **Versioner & publicering** och sedan **Publicera en varumärkessida**. Du får en mapp med ett presskit för människor och filer för agenter. [Varumärkessidor](/info/brand-page.html) visar vad som blir offentligt och hur du lägger upp mappen.

::: details Tokens, Linux-typsnitt och ändringar som inte har sparats
- **Token (.json)** i **Mer** sparar designtokens utan typsnitt eller logotyper.
- **Font för Linux (.rpm)** i **Mer** gör ett installerbart paket av typsnitten du har lagt till. Lolly ber dig bekräfta att du får sprida ett typsnitt som du har laddat upp.
- En ändring som görs medan raden visar **Sparar…** finns kvar när sidan laddas om. Ett kort erbjuder sig att återställa ändringar som inte hann sparas klart.
- Använd [`ingest:brand`](/info/configuration.html#brand-packs) för att lägga till ett varumärke från kommandoraden.
:::

::: details Versioner
En version är en permanent, namngiven kopia av designsystemet på den här enheten. Ett verktyg eller en länk som använder versionen (`designv`) fortsätter att rita samma sak. Du kan inte radera en version eller ångra en publicering.

- **Endast publicera** behåller en version. Verktygen fortsätter att följa dina senaste ändringar.
- **Publicera och gör aktiv** gör att verktygen och appen använder den versionen.
- **Följ det senaste igen** låter verktygen följa dina senaste ändringar igen.
- **Återställ senaste från den här versionen** ändrar dina nuvarande inställningar så att de stämmer med en version. **Ångra** tar tillbaka ändringen.

Innan du publicerar listar Lolly borttagna tokens först, eftersom ett verktyg som använder en sådan förlorar värdet. Efter din första version öppnar du listan på `#/start?area=versions`.
:::

::: details Anslut en agent
**Anslut en agent**, under **Versioner & publicering**, har text att klistra in för varje alternativ:

- **AGENTS.md i ett projekt.** Agenten läser dina namn och regler. Det här alternativet ritar inget och kräver ingen server.
- **Lolly's public server.** Agenten ritar med Lolly Demo, oavsett vilket system du har öppet. Det finns ingen nyckel, och servern har en daglig budget.
- **Your instance.** Agenten ritar med designsystemen på instansen. Servern läser en tjänstetoken från en miljövariabel. Panelen visar aldrig någon token.
:::

::: details Använd designsammanhang utanför appen
**Ladda ner designsammanhang** sparar tokens, färdiga färgvärden, typsnittsnamn, tillgångars id:n, källposter och regler i en enda fil. Filen har inga typsnitt och bevisar inte ägande.

- `lolly system import` gör filen till terminalens designsystem. Se [Ta med ditt designsystem](/info/cli.html#bring-your-design-system).
- `lolly system check` kontrollerar indata från Lolly Design mot filen. Se [Vilket designsystem ett kommando använder](/info/cli-decks.html#which-design-system-a-command-uses).
- En MCP-klient läser samma översikt från `lolly://design-context`. Se [MCP-server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, ljud, skrivande och regler

### Tokens

**Tokens** listar varje namngivet värde: färger, typsnitt, logotyper, hörn, avstånd och skuggor. Verktygen läser dem vid namn, så en ändring här uppdaterar alla verktyg.

::: details Vad du kan ändra i Tokens
- **Form och avstånd** har **Rundade hörn** (`shape.radius`) och **Avståndsrytm** (`space.base`). Ändringar sparas direkt, och du kan ångra dem.
- **Färger.** Lolly kontrollerar paren som verktygen använder tillsammans och markerar **Svag kontrast**. Tryck på en referens som `{color.brand.spearmint}` för att kopiera texten.
- **Fler tokens** lägger till avstånd, mått, konturbredd, opacitet, rotation, tal och skuggor som [designtokens](/info/design-tokens.html).
- **Ladda ner**, **Kopiera CSS** och **Lägg till från…** finns högst upp i rummet.
- **Appens utseende (avancerat)** listar värdena som Lollys egna skärmar använder.
- **Granska varje token (avancerat)** söker bland och redigerar alla sparade värden. Du granskar varje ändring först.
:::

### Filer

Släpp bilder, ljud, video och Lottie-filer som ditt varumärke använder. De finns sedan i [Tillgångar](/info/using.html#assets-your-library) och i alla väljare för tillgångar, och de stannar på den här enheten.

### Ljud

Spela **Lugn**, **Stadig** och **Ljus**, tryck på **Välj** på en av dem och sedan på **Spara ljud**. **Blandad** ger varje användning ett eget ljud.

::: details Användningar, röster och musikprojekt
- **Användningar.** En användning är platsen där ljudet spelas. De tre första är **Förklara**, **Demonstrera** och **Spela upp**. **Lägg till en användning** gör en till. **Gör till huvud** anger vilken som är standard.
- **Musik eller With narration** spelar en användning med eller utan röst.
- **En annan låt** gör en ny låt med samma inställningar.
- **Redigera i musikgeneratorn** öppnar [generatorn](/info/music-generator.html). **Spara i den här användningen** tar med inställningarna tillbaka. Om någon hinner spara ljudet i en annan flik först finns den versionen kvar, och din ändring kommer inte med.
- **Röst** ställer in rösten, dess hastighet och musikens nivå under rösten. **Hör rösten med musiken** spelar båda. **Mer** har uttalsanteckningar och hur mycket musiken sänks medan rösten talar.
- **Anteckningar och signatur** har ett fast intro eller slut som en egen ljudfil. Placera filen i din sekvens, eftersom genererad musik aldrig innehåller signaturen.
- **Detaljer** beskriver ljudets karaktär. **Spela in en lyssningsgranskning** sparar ett namn, ett datum och anteckningar för den här versionen. Varje ändring gör ljudet till ett utkast igen. En granskning gäller inte låtar som görs senare.
- **Skapa ett musikprojekt** startar ett projekt från en användning. **Ny låt** behåller ljudet. När du har ändrat inställningar väljer du **Återställ ljudet** eller **Behåll som min egen** innan du sparar eller laddar ner.
- **Delning.** En delningslänk har bara musikinställningarna. Anteckningarna finns kvar i projektet. Behåll en renderad inspelning om du behöver exakt samma ljud senare.
:::

### Skrivande

Lista orden som ska undvikas med ordet att använda i stället, namn med bestämda versaler, den längsta meningen och några exempel. När någon fyller i ett verktyg visar Lolly ett förslag under fältet. Förslag stoppar aldrig en export.

::: details Alternativ för skrivande
Lämna **Använd** tomt när ett ord inte har någon ersättning. Skilj flera ord som ska undvikas åt med kommatecken. **Orsak** lägger till en anteckning. I Batch är samma förslag varningar i **Exceptions**. Lolly Demo har en egen ton som du kan titta på.

`lolly system voice` [kontrollerar text i en terminal](/info/brand-skills.html#check-text-against-the-voice). [Designtokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) beskriver filformatet.
:::

### Regler

Tryck på **Lägg till regel**, välj färger, typsnitt, fast grafik eller textlängd och markera regeln som **Obligatoriskt** eller **Advisory**. **Rendera och kontrollera exempel** testar dina regler på en affisch, två presentationsbilder och ett diagram.

::: details Hur regler kontrolleras
- **Regler du lägger till här** begränsar den återanvändbara affischen och kontrollerar exempelbilderna. De ändrar inga andra verktyg. **Godkänn och spara** registrerar ditt eget godkännande på den här enheten.
- **Regler i tokenfilen**, till exempel färgpar, textens vikt, justering eller en logotyp för varje bakgrund, visar **Kontrollerad i Design**. Lolly Design kontrollerar dem i [Innan du exporterar](/info/design.html#before-you-export), och `lolly check` kontrollerar ett sparat dokument. **Inte kontrollerad** markerar en regel som den här versionen inte kan kontrollera.
- **Kinds of communication** listar sorterna i tokenfilen med sina egna regler, till exempel en rad som måste finnas med. Se [Ett varumärke, flera sorters kommunikation](/info/kinds-of-communication.html).
- **Exempel.** **Prova din egen text** ändrar orden. **Se kontroller och källor** och **Ladda ner kontrollrapport** visar vad som mättes. **Skapa återanvändbar affisch** sparar en `.lolly` med en fast layout. Kontrollen publicerar ingenting.
- **Lolly Demo** har fyra regler. Att ingen rubrik är i versaler är obligatoriskt. Vänsterställd brödtext, märken som passar ljusa och mörka bakgrunder och streckade linjer bara för släppytor är rådgivande.
:::

### Färdigheter

[Varumärkesfärdigheter](/info/brand-skills.html) är varumärkets skrivna riktlinjer för människor och AI-agenter. Välj en färdighet att läsa och tryck sedan på **Ladda ner färdighet (.zip)** eller **Kopiera som en fil**.

::: details Status, täckning och grundfärdigheten
Varje färdighet har en status (**Utkast** eller **Godkänd**), är offentlig eller intern och har en revision. **Täckning** jämför färdigheten med dina tokens: vad Lolly kontrollerar, vad som krockar, vad som stämmer och vad som bara är vägledning. Ett designsystem utan färdigheter har en grundfärdighet som Lolly skriver utifrån systemets tokens och regler. Du läser färdigheter här och redigerar dem i deras egna filer.
:::

::: details Länkar till varje rum
Lägg till en nyckel i `#/start?area=`, till exempel `#/start?area=color`.

- Tavla: `overview`
- Färger: `color`
- Typografi: `type`
- Logotyper: `logos`
- Tokens: `tokens`
- Filer: `catalogue`
- Ljud: `sound`
- Skrivande: `voice`
- Regler: `usage`
- Färdigheter: `skills`

Nycklarna är permanenta, och en okänd nyckel öppnar Tavla. `#/start?source=` öppnar en källa i **Lägg till från…**: `file`, `pdf`, `image`, `font`, `url` eller `page`.
:::

::: details Tavla, raden och startvärden
- **Tavla** visar antalet färger, typsnitt, logotyper, tokens och filer, vart och ett med en länk till sitt rum.
- **Namn.** Redigera namnet på raden. Enter sparar och Escape avbryter. Den exporterade filen får samma namn.
- **Gör den till din** finns på raden när du använder ett designsystem som följde med appen. Menyn har **Hitta en look**, **Lägg till från…** och **Välj en färg**.
- **Startpaket** markerar ett värde som följde med appen och som ingen har valt. Startvärden räknas inte som dina färger.
- **Tangentbord.** Tabb når rummen en gång. Piltangenterna, Home och End flyttar mellan dem.
- **Telefon.** Rummen ligger längst ner på skärmen, och **Lägg till från…** finns i **Mer**.
:::

<!--i:eti-layers-->
## Hantera dina designsystem

Öppna **Inställningar → Preferenser → Designsystem** för att byta, lägga till eller ta bort ett. Ett designsystem i taget är aktivt på en enhet.

| Designsystem | Vad du kan göra |
|---|---|
| Ditt eget | Ändra vad du vill. |
| Medföljande, som Lolly Demo | Redigera en kopia. Originalet finns kvar i listan. |
| **Hanterad** av en instans eller appen | Använda och ladda ner. Tryck på **Gör en redigerbar kopia** för att göra ändringar. |

::: details Kopior, återställning och var ett system kommer ifrån
- **En kopia** har originalets namn med ”copy” efter. **Återställ till original** kastar ändringarna i kopian och tar dig tillbaka till originalet. Exportera kopian först om du vill behålla ändringarna. Sparat arbete och uppladdningar finns kvar.
- **Det tomma startsystemet** har ingen kopia. Din första ändring startar ett eget designsystem, och Lolly frågar efter dess namn.
- **Katalogkälla** visar vem som tillhandahåller ett system, dess tokentillgång och dess version eller kontrollsumma. Etiketten visar **Följde med den här appen** eller **Från den här instansen**.
- **En version med ett fast varumärke** öppnas med **Det här varumärket är inställt**, där du kan läsa tokens och regler.
- [Lolly Demo i bruk](/info/lolly-demo-in-use.html#switch-to-your-own) visar vad ditt eget system ersätter.
:::

::: details Ta bort ett designsystem
Välj **Ta bort** i systemets meny. Dialogrutan visar vilket system som blir aktivt sedan. Sparat arbete, uppladdningar och filer som används av ett annat system finns kvar.

När du tar bort ett medföljande system döljs det bara. **Bring back** visar det igen. Att ta bort en kopia tar inte bort originalet. Att ta bort ett system från en instans avslutar bara den kopians anslutning.
:::

::: details Ändra ett designsystem som en server tillhandahåller
En administratör ändrar ett system på servern. Om din roll i Lolly Work har `brand.edit` erbjuder ett hanterat system också **Edit for** den instansen, och **Skicka till** i **Versioner** skickar tillbaka ändringarna. Färger, färgvarianter, färgroller och varumärkessidans adress skickas. [Redigera den här instansen från studion](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) visar stegen.

Operatörer kan läsa [Ta bort ett designsystem i katalogen](/info/configuration.html#removing-a-catalogue-design-system) och [Medföljande och lokala designsystem](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Gå vidare

- [Färgvarianter](/info/colourways.html): flera huvudfärger i ett designsystem.
- [Varumärkesarkitekturer](/info/brand-architectures.html): divisioner, produkter och kunder.
- [Varumärkessidor](/info/brand-page.html): ett presskit på en adress.
- [Designtokens](/info/design-tokens.html): filformatet.
