# Lolly Batch și Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** face multe versiuni ale unui singur design, precum un afiș pentru fiecare oraș. **Lolly Multi-edit** face aceeași schimbare, precum o dată nouă, în mai multe designuri salvate.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Creează multe versiuni ale aceluiași design

::: steps
- <!--i:eti-image--> **Alege un design.** În panoul de export al unui instrument, apasă **Make many versions** sau deschide [Lolly Batch](/#/batch) și alege un șablon.
- <!--i:eti-table--> **Completează rândurile.** Scrie, lipește celule dintr-o foaie de calcul sau apasă **Importă CSV**.
- <!--i:eti-eye--> **Uită-te la un rând.** Apasă ochiul de lângă șablonul lui.
- <!--i:eti-download--> **Apasă Randează.** Toate rândurile se descarcă într-un singur `.zip`.
:::

![O foaie din Lolly Batch cu patru certificate, câte un nume pe fiecare rând](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Pentru o campanie pe mai multe canale, dimensiuni și limbi, folosește [Content Matrix și Campaign Factory](/info/content-factory.html).

::: details Completează rândurile din Excel, Google Sheets sau Airtable
- **Lipește** un bloc de celule sau importă un fișier `.csv` ori `.xlsx`. Importul adaugă rânduri sau înlocuiește lotul.
- **Conectează o foaie** cu **Mai multe acțiuni**, apoi **Connect sheet**, pentru Google Sheets, Airtable sau un registru de lucru.
- **Coloane**, sub grilă, arată mai multe câmpuri. Butonul **Umplere** al unei coloane completează toată coloana, iar **Token de design** de acolo leagă o culoare sau o dimensiune de un token ([Leagă mai multe documente deodată](/info/token-workflows.html#link-many-documents-at-once)).
- Dacă lipești într-o celulă cu setări de export, Lolly întreabă ce câmp completează fiecare coloană.
:::

::: details Stabilește nume de fișiere, formate și dimensiuni
**Setări de export**, lângă **Randează**, are numele fișierului ZIP, formatul implicit, unitățile și valoarea DPI. Tot de acolo poți exporta rândurile ca CSV sau le poți trimite pe o coală de tipar.

Deschide **Coloane** ca să dai fiecărui rând propria lățime, înălțime, unitate și valoare DPI. Un rând cu propriul format, propria dimensiune sau propriul nume de fișier nu folosește valorile implicite.
:::

::: details Selectarea rândurilor și a celulelor
- **Rânduri.** Bifează un rând sau dă Shift-clic pe a doua casetă pentru un interval. Caseta de sus selectează pagina, iar **Select all *N* rows** adaugă și celelalte pagini. Apoi folosește **Apply to selected**, **Edit input**, **Duplicat**, **Elimină**, **Export selected CSV** sau **Print selected rows**. **Undo remove** aduce înapoi ultimele rânduri.
- **Celule.** Trage, dă Shift-clic sau folosește Shift+tastele cu săgeți. **Copy cells** (Ctrl+C sau Command+C) le copiază pentru o foaie de calcul. O singură valoare lipită completează toate celulele selectate.
- **Taste.** Enter editează o celulă. Shift+Spațiu selectează rândul ei. Ctrl+A sau Command+A selectează toate celulele de pe toate paginile sau toate rândurile, dacă ești pe o casetă de bifat. Escape golește selecția.
:::

::: details Salvează un lot sau deschide un folder ca rânduri
**Sesiuni** salvează toate rândurile grilei ca un singur lot în Proiecte. **Folders…**, în același meniu, deschide un folder din Proiecte cu câte un rând pentru fiecare material salvat.
:::

::: details Folosește din nou aceleași setări
După o descărcare, **Make another** din panoul de export are două opțiuni. **Same settings with a different file** păstrează setările rezultatului. **A different use for this piece** deschide designul în Lolly Batch ca să-i schimbi dimensiunea sau formatul.

Ca să salvezi o configurație în Lolly Batch, selectează rânduri și deschide **Mai multe acțiuni → Saved setups** sau apasă **Alt+Shift+R**. O configurație conține versiunea șablonului, formatul, dimensiunea, unitatea, valoarea DPI și setările bifate de tine, fără conținut. **Pin** păstrează până la zece configurații lângă cele mai recente zece.

**Apply to selected** arată numele fișierelor, dimensiunile și mostrele înainte să randezi. Dacă un rând eșuează, **Reîncearcă** randează din nou originalul. Ca să folosești o corectură, editează rândul și alege **Review corrected row**.
:::

::: details Lot sau folder randat
Ca să randezi din nou materiale salvate, fără grilă, selectează-le în Proiecte și alege **Randează selecția** sau alege **Folder de randare** ([Găsește ceva salvat](/info/find-your-work.html#find-something-you-saved)).
:::

### Începe de la o înregistrare

Transformă o prezentare sau un interviu în carduri cu citate și audiograme.

1. Alege **Mai multe acțiuni**, apoi **Start from a recording**, și un fișier audio sau video.
2. Apasă **Redă** la fiecare pasaj și bifează-le pe cele pe care le păstrezi.
3. Alege **Quotes**, **Audiograms** sau ambele, apoi **Adaugă**. Fiecare pasaj devine un rând.

Verifică numele și cifrele, pentru că recunoașterea vocală le poate înțelege greșit.

::: details Dimensiunea fișierului, modelul de vorbire și Content Credentials
Lolly găsește pasajele pe dispozitivul tău. La prima rulare se descarcă modelul de vorbire. Merg fișiere de până la 250 MB. Săgețile unui pasaj îi mută începutul și sfârșitul cu câte un cuvânt.

Un rând Quote lasă gol numele vorbitorului, ca să-l completezi tu. Un rând Audiogram are subtitrări și se randează ca MP4, iar clipul lui audio se salvează în resursele tale.

Cât timp **Content Credentials** este bifat, fiecare clip și audiogramă [înregistrează din ce înregistrare provine](/info/exporting.html#content-credentials-c2pa). Într-un terminal, folosește [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourway-uri și teme pentru fiecare rând

Dă fiecărui rând propria variantă de culoare sau aspectul luminos ori întunecat în coloana `_themes` din CSV. De exemplu, `{"":"dark","colourway":"beach"}`. Grila nu are încă un control pentru asta. Un rând provenit dintr-un material salvat păstrează opțiunile cu care a fost salvat.

::: details Celule goale, erori și terminalul
O celulă goală sau `{}` folosește valorile implicite ale sistemului de design. O celulă pe care Lolly nu o poate citi apare ca problemă, iar rândul ei folosește valorile implicite.

Într-un terminal, `lolly batch rows.csv --document=card.json` citește aceeași coloană.

- O coloană `theme` primește un singur nume, precum `beach` sau `dark`. Un nume pe care sistemul de design nu îl are oprește lotul înainte să se scrie vreun fișier.
- `--theme=<name>` sau `--_themes=<json>` se aplică fiecărui rând. Celula proprie a rândului are prioritate.
- `--export=<format>` sau `--format=<format>` setează formatul fiecărui rând. Celula `format` a rândului are prioritate.
- `--themes` nu merge cu un lot, pentru că scrie câte un fișier pentru fiecare temă.
:::

### O limbă pentru fiecare rând

Un instrument cu text propriu, precum Certificate, poate avea o coloană `language` cu un cod precum `de`, `ja` sau `ar`. Textul și data apar atunci în acea limbă. Araba și urdu se citesc de la dreapta la stânga. O celulă goală folosește limba aplicației, iar o limbă fără traducere apare în engleză.

### Traducerea rândurilor

1. Bifează rândurile și apasă **Translate**.
2. Alege limbile. Fiecare rând primește câte o copie pentru fiecare limbă.
3. Deschide **Exceptions**. Corectează o schiță în foaie sau apasă **Accept**.

Chrome și Edge pe computer scriu schițele pe dispozitivul tău, iar textul nu este trimis nicăieri. În alte browsere, copiile păstrează textul original, ca să-l traducă o persoană.

::: details Ce se traduce și cum lucrezi cu un traducător
La prima folosire a unei limbi, browserul o descarcă.

Linkurile, `{{placeholders}}`, numele din câmpurile de nume ale unui rând și numele din zona **Writing** a sistemului tău de design rămân cum sunt. Tabelele dintr-un rând și straturile Design fără un câmp cu nume păstrează textul original.

**Exceptions** arată schițele pe care nu le-a acceptat nimeni, cifrele care s-au schimbat și textul tăiat sau foarte mic. Nu găsește textul care acoperă altceva, deci uită-te și la previzualizare.

Pentru un traducător, apasă din nou **Translate** și alege **Exportă**. El completează coloana de traducere din CSV, iar **Importă** pune textul în rândurile potrivite.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Editează împreună mai multe designuri salvate

1. În **Proiecte**, selectează între două și opt designuri salvate și alege **Editează împreună**. În Lolly Batch, selectează rânduri și alege **Edit side by side**.
2. Schimbă un câmp la **Comune**. Se schimbă toate designurile care au acel câmp.
3. Dă clic pe un card ca să schimbi doar acel design.
4. Apasă **Salvează tot** sau **Descarcă tot** pentru un singur `.zip`.

Fiecare card își păstrează propria variantă de culoare și propriul aspect, luminos sau întunecat.

::: details Câmpuri comune, designuri separate și pași din tastatură
- **Comune** conține câmpurile pe care le au două sau mai multe designuri. Două designuri din același instrument au toate câmpurile comune.
- Fiecare design are propriul card restrâns, cu celelalte câmpuri, formatul, dimensiunea și **Descarcă**.
- Dă clic pe un text, un preț sau un logo dintr-un design ca să ajungi la câmpul lui. **Alt+Click** duce la același câmp de la **Comune**.
- **Alt+ArrowUp** și **Alt+ArrowDown** trec la același câmp din designul anterior sau următor.
- **Filtrează câmpurile…** restrânge toate cardurile deodată. **Acțiuni pentru intrare**, la **Comune**, leagă un token de design în toate designurile.
- **Pagină** parcurge designurile cu mai multe pagini. **Play / Pause** și cronologia rulează toate clipurile video împreună.
:::

::: details Limite
- Lolly Multi-edit deschide până la opt designuri. Pentru mai multe, alege **Editează ca foaie de calcul** în Proiecte ca să le deschizi ca rânduri în Lolly Batch.
- Un link `#/multi` merge doar pe dispozitivul tău. Nu îl poți partaja.
- Folderele nu se deschid în Multi-edit. Bara de căutare nu cuprinde Multi-edit.
:::

<!--i:eti-map-pin-->
## Unde mergi mai departe

- [Exportă un fișier](/info/exporting.html)
- [Șabloane](/info/templates.html)
- [Găsește și recuperează-ți munca](/info/find-your-work.html)
