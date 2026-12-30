# Lolly Batch och Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** gör många versioner av en design, till exempel en affisch för varje stad. **Lolly Multi-edit** gör en och samma ändring, till exempel ett nytt datum, i flera sparade designer.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Gör många versioner av en design

::: steps
- <!--i:eti-image--> **Välj en design.** Tryck på **Make many versions** i ett verktygs exportpanel, eller öppna [Lolly Batch](/#/batch) och välj en mall.
- <!--i:eti-table--> **Fyll i raderna.** Skriv, klistra in celler från ett kalkylark eller tryck på **Importera CSV**.
- <!--i:eti-eye--> **Titta på en rad.** Tryck på ögat bredvid dess mall.
- <!--i:eti-download--> **Tryck på Rendera.** Alla rader laddas ner i en enda `.zip`.
:::

![Ett ark i Batch med fyra diplom, ett namn på varje rad](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

För en kampanj över flera kanaler, storlekar och språk använder du [Content Matrix och Campaign Factory](/info/content-factory.html).

::: details Fyll i rader från Excel, Google Sheets eller Airtable
- **Klistra in** ett block med celler eller importera en `.csv`- eller `.xlsx`-fil. Importen lägger till rader eller ersätter batchen.
- **Anslut ett kalkylark** med **Fler åtgärder** och sedan **Connect sheet**, för Google Sheets, Airtable eller en arbetsbok.
- **Spalter**, under rutnätet, visar fler fält. Knappen **Fill** fyller hela kolumnen, och **Designtoken** där länkar en färg eller en storlek till en token ([Länka många dokument på en gång](/info/token-workflows.html#link-many-documents-at-once)).
- Om du klistrar in i en cell med exportinställningar frågar Lolly vilket fält varje kolumn ska fylla.
:::

::: details Ställ in filnamn, format och storlekar
**Exportinställningar**, bredvid **Rendera**, har ZIP-filens namn, standardformatet, enheterna och DPI. Där kan du också exportera raderna som CSV eller skicka dem till ett tryckark.

Öppna **Spalter** för att ge varje rad egen bredd, höjd, enhet och DPI. En rad med eget format, egen storlek eller eget filnamn använder inte standardvärdena.
:::

::: details Markera rader och celler
- **Rader.** Kryssa för en rad, eller Skift-klicka på en andra kryssruta för ett intervall. Den översta kryssrutan markerar sidan, och **Select all *N* rows** tar med de andra sidorna. Använd sedan **Apply to selected**, **Edit input**, **Duplicera**, **Ta bort**, **Exportera vald CSV** eller **Skriv ut valda rader**. **Undo remove** tar tillbaka de senaste raderna.
- **Celler.** Dra, Skift-klicka eller använd Skift+piltangenterna. **Kopiera celler** (Ctrl+C eller kommando+C) kopierar dem till ett kalkylark. Ett inklistrat värde fyller alla markerade celler.
- **Tangenter.** Enter redigerar en cell. Skift+mellanslag markerar dess rad. Ctrl+A eller kommando+A markerar alla celler på alla sidor, eller alla rader om du står i en kryssruta. Escape tar bort markeringen.
:::

::: details Spara en batch eller öppna en mapp som rader
**Sessioner** sparar alla rader i rutnätet som en batch i Projekt. **Folders…**, i samma meny, öppnar en mapp från Projekt med en rad för varje sparad design.
:::

::: details Använd samma inställningar igen
Efter en nedladdning har **Make another** i exportpanelen två val. **Same settings with a different file** behåller utdatainställningarna. **A different use for this piece** öppnar designen i Batch så att du kan ändra storlek eller format.

För att spara en uppsättning i Batch markerar du rader och öppnar **Fler åtgärder → Saved setups**, eller trycker på **Alt+Shift+R**. En uppsättning har mallens version, format, storlek, enhet, DPI och de inställningar du kryssar för, utan innehållet. **Pin** behåller upp till tio uppsättningar bredvid de tio senaste.

**Apply to selected** visar filnamn, storlekar och exempel innan du renderar. Om en rad misslyckas renderar **Försök igen** originalet på nytt. Vill du använda en rättning redigerar du raden och väljer **Review corrected row**.
:::

::: details Batch eller Rendera mapp
För att rendera sparade designer på nytt utan ett rutnät markerar du dem i Projekt och väljer **Rendera markering**, eller väljer **Rendera mapp** ([Hitta något du har sparat](/info/find-your-work.html#find-something-you-saved)).
:::

### Börja med en inspelning

Gör citatkort och audiogram av ett föredrag eller en intervju.

1. Välj **Fler åtgärder**, sedan **Start from a recording**, och välj en ljud- eller videofil.
2. Spela upp varje avsnitt med **Spela upp** och kryssa för dem du vill behålla.
3. Välj **Quotes**, **Audiograms** eller båda och sedan **Lägg till**. Varje avsnitt blir en rad.

Kontrollera namn och siffror, eftersom taligenkänningen kan höra fel.

::: details Filstorlek, talmodell och Content Credentials
Lolly hittar avsnitten på din enhet. Första gången laddas talmodellen ner. Filer upp till 250 MB fungerar. Pilarna på ett avsnitt flyttar dess början och slut ett ord i taget.

En Quote-rad lämnar talarens namn tomt så att du kan fylla i det. En Audiogram-rad har undertexter och renderas som en MP4, och dess ljudklipp sparas bland dina tillgångar.

När **Content Credentials** är markerat [registrerar varje klipp och audiogram inspelningen som det kommer från](/info/exporting.html#content-credentials-c2pa). I en terminal använder du [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Färgvarianter och teman per rad

Ge varje rad en egen färgvariant, eller ljust och mörkt, i CSV-filens kolumn `_themes`. Till exempel `{"":"dark","colourway":"beach"}`. Rutnätet har inget reglage för det än. En rad från en sparad design behåller valen som designen sparades med.

::: details Tomma celler, fel och terminalen
En tom cell eller `{}` använder designsystemets standardvärden. En cell som Lolly inte kan läsa listas som ett problem, och dess rad använder standardvärdena.

I en terminal läser `lolly batch rows.csv --document=card.json` samma kolumn.

- En `theme`-kolumn tar ett namn, till exempel `beach` eller `dark`. Ett namn som designsystemet inte har stoppar batchen innan någon fil skrivs.
- `--theme=<name>` eller `--_themes=<json>` gäller alla rader. En rads egen cell används i första hand.
- `--export=<format>` eller `--format=<format>` bestämmer alla raders format. En rads egen `format`-cell används i första hand.
- `--themes` fungerar inte med en batch, eftersom flaggan skriver en fil för varje tema.
:::

### Ett språk för varje rad

Ett verktyg med egna formuleringar, som Certificate, kan ha en `language`-kolumn med en kod som `de`, `ja` eller `ar`. Formuleringarna och datumet blir då på det språket. Arabiska och urdu läses från höger till vänster. En tom cell använder appens språk, och ett språk utan översättning skrivs ut på engelska.

### Översätt rader

1. Kryssa för raderna och tryck på **Translate**.
2. Välj språken. Varje rad får en kopia för varje språk.
3. Öppna **Exceptions**. Rätta ett utkast i arket eller tryck på **Accept**.

Chrome och Edge på en dator skriver utkasten på din enhet, och din text skickas ingenstans. I andra webbläsare behåller kopiorna originaltexten så att en person kan översätta den.

::: details Vad som översätts, och hur du arbetar med en översättare
Första gången du använder ett språk laddas språket ner till webbläsaren.

Länkar, `{{placeholders}}`, namn i en rads namnfält och namnen i rummet **Writing** i ditt designsystem ändras inte. Tabeller inuti en rad, och Design-lager utan ett namngivet fält, behåller originaltexten.

**Exceptions** listar utkast som ingen har godkänt, siffror som har ändrats och text som är avskuren eller mycket liten. Listan hittar inte text som täcker något annat, så titta på förhandsvisningen också.

För en översättare trycker du på **Translate** igen och väljer **Exportera**. Översättaren fyller i översättningskolumnen i CSV-filen, och **Importera** lägger texten på rätt rader.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Redigera flera sparade designer tillsammans

1. Markera två till åtta sparade designer i **Projekt** och välj **Redigera tillsammans**. I Batch markerar du rader och väljer **Edit side by side**.
2. Ändra ett fält under **Gemensamma**. Alla designer med det fältet ändras.
3. Klicka på ett kort för att ändra bara den designen.
4. Tryck på **Spara alla**, eller **Ladda ner alla** för en enda `.zip`.

Varje kort behåller sin egen färgvariant och sitt ljusa eller mörka utseende.

::: details Gemensamma fält, enskilda designer och tangenter
- **Gemensamma** har fälten som två eller fler designer har gemensamt. Två designer från samma verktyg delar alla fält.
- Varje design har ett eget hopfällt kort med sina övriga fält, sitt format, sin storlek och **Ladda ner**.
- Klicka på text, ett pris eller en logotyp i en design för att gå till dess fält. **Alt+klick** går till samma fält under **Gemensamma**.
- **Alt+uppil** och **Alt+nedpil** går till samma fält i föregående eller nästa design.
- **Filtrera fält…** begränsar alla kort på en gång. **Indataåtgärder**, under **Gemensamma**, länkar en designtoken i alla designer.
- **Sida** bläddrar i designer med flera sidor. **Play / Pause** och tidslinjen spelar alla videor tillsammans.
:::

::: details Gränser
- Lolly Multi-edit öppnar upp till åtta designer. Har du fler väljer du **Redigera som kalkylblad** i Projekt för att öppna dem som rader i Batch.
- En `#/multi`-länk fungerar bara på din egen enhet. Du kan inte dela länken.
- Mappar går inte att öppna i Multi-edit. Sökfältet omfattar inte Multi-edit.
:::

<!--i:eti-map-pin-->
## Gå vidare

- [Exportera en fil](/info/exporting.html)
- [Mallar](/info/templates.html)
- [Hitta och återfå ditt arbete](/info/find-your-work.html)
