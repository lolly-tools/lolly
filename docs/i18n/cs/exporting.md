# Export souboru

Stiskni **Export**, vyber formát a stiskni **Stáhnout**. Lolly vytvoří soubor na tvém zařízení.

![Plakát s mapou ulic Brisbane v barevné variantě Beach a vedle něj otevřený panel exportu: název souboru, formát, velikost a záznam barevné varianty](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exportuj ve čtyřech krocích

::: steps
- <!--i:eti-upload--> **Stiskni Export** Je to levá polovina tlačítka **Export | Uložit**. Na telefonu je to tlačítko **Export**.
- <!--i:eti-file--> **[Vyber formát](#pick-a-format)** Nabídka je vedle názvu souboru.
- <!--i:eti-crop--> **[Nastav velikost](#size-and-print-units)** Pro obrazovku použij pixely, pro tisk milimetry.
- <!--i:eti-download--> **Stiskni Stáhnout** Potom [najdi soubor](/info/find-your-work.html#find-a-file-you-downloaded) mezi staženými.
:::

Otevři některý z těchto návrhů a exportuj si kopii.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Vyber formát

| K čemu | Co zvolit |
|---|---|
| Obrazovka, zpráva nebo snímek | **PNG** |
| Stránka nebo cokoli k tisku | **PDF** |
| Logo, které musí být ostré v každé velikosti | **SVG** |

::: figure exporting-format-chooser
Formáty podle způsobu použití.
:::

::: details Všechny formáty a k čemu se hodí
- **PNG**, **JPG**: obrázek pro libovolnou aplikaci. Soubory JPG jsou menší, PNG neztrácí kvalitu
- **WebP**, **AVIF**: menší obrázek pro web
- **SVG**: logo nebo kresba v libovolné velikosti. Efekt, který SVG neumí nakreslit, se vloží jako obrázek
- **EMF**: kresba pro PowerPoint, Word nebo Nákresy Google s upravitelným textem
- **EPS**, **EPS (CMYK)**: kresba pro Illustrator nebo tiskárnu
- **DXF**: řezné čáry pro laser, řezací plotr nebo CNC stroj
- **PDF**: stránka, která se vytiskne ve skutečné velikosti
- **Print PDF**, **Print TIFF**: soubory CMYK pro tiskový stroj
- **PowerPoint**, **Word**, **OpenDocument**: snímky a dokumenty, které jde upravovat
- **Penpot**, **InDesign IDML (static subset)**: rozvržení k otevření v Penpotu nebo InDesignu
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animovaný WebP**: pohyblivý obrázek bez zvuku
- **Animated SVG**: pohyblivá kresba ve smyčce v libovolné velikosti (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: časová osa Lolly Design pro nástroje Lottie nebo Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: zvuk bez obrazu
- **SRT**, **VTT**: titulky pro přehrávač videa
- **TTML**, **SCC**: [titulky pro vysílání](#broadcast-captions)
- **HTML**: e-mail, e-mailový podpis, webová stránka nebo animace, která se přehraje v prohlížeči
- **MD**, **TXT**: prostý text
- **ICS**, **VCF**: událost do kalendáře nebo vizitka kontaktu
- **CSV**, **JSON**: data k dalšímu použití
- **SCORM (LMS)**: [školicí kurz](#scorm-course-packages)
- **ICO**: favicon nebo ikona aplikace v několika velikostech
- **ZIP**: několik souborů pohromadě, například [e-mail s obrázky](/info/create/email.html)

Kartu pro každý formát najdeš na stránce [Všechny formáty, které Lolly otevře a vytvoří](/info/formats.html).
:::

::: details Text v jiném jazyce
Když má některé písmo tvého designového systému potřebné znaky, SVG a PDF je nakreslí jako obrysy. Když je nemá žádné, použije Lolly [záložní písmo](/info/fallback-fonts.html) a panel exportu ukáže které.

Text, který nepokrývá žádné písmo, se v PDF, EPS nebo WMF změní na obrázek a slova v něm nejde vybrat ani vyhledat. V SVG zůstanou slova živým textem. Panel exportu vypíše, kterých písem světa se to týká. Pokud chceš slova zachovat jako vektorový text, přidej font s těmito znaky.
:::

::: details Nástroj uvnitř návrhu
Rámeček obrázku v Lolly Design může ukazovat jiný nástroj, například graf. Graf zůstane v SVG a PDF vektorový a v PNG, JPG a WebP se změní na pixely. Soubory HTML, Markdown a TXT vložený nástroj vynechají.
:::

### Průhlednost

V panelu exportu zaškrtni **Průhledné pozadí**. PNG, WebP, AVIF, SVG, APNG a Animovaný WebP průhlednost zachovají a GIF má tvrdý okraj. JPG a PDF mají pozadí vždy.

<!--i:eti-crop-->
## Velikost a tiskové jednotky

Nastav šířku, výšku a jednotku. U `mm`, `cm`, `in`, `pt` nebo `pc` nastavíš i **DPI**, které začíná na 300. Takhle vypadá stránka A4:

![Řádek rozměrů nastavený na 210 na 297 mm s viditelným polem DPI, protože jednotka je fyzická](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Pro podrobnější obrázek použij větší šířku a výšku nebo vyšší DPI.

::: details Co který formát udělá s tiskovou velikostí
- **PDF:** stránka přesně v této velikosti.
- **PNG, JPG, WebP a TIFF:** počet pixelů pro tuto velikost při nastaveném DPI, s rozlišením zapsaným v souboru.
- **SVG:** tisková jednotka s atributem viewBox v pixelech.

Nástroj bez polí pro velikost exportuje ve své vlastní velikosti v pixelech.
:::

<!--i:eti-stamp-->
## Tisk

Kancelářská tiskárna potřebuje **PDF**. Profesionální tiskárna potřebuje **Print PDF** v CMYK. Zaškrtni **Marks & bleed**, přidej tak spadávku, ořezové značky a barevný proužek a nastav spadávku v milimetrech.

::: details Tiskové profily, černá barva a značky
**Profil** nastavuje tiskový standard. Výchozí je **Coated FOGRA39** a ve stejné nabídce jsou FOGRA51, SWOP a GRACoL. Barva designového systému s vlastními tiskovými hodnotami si je zachová. Ostatní barvy se převedou přes profil FOGRA39, který má Lolly, nebo přes tvůj vlastní, když zvolíš jeho řádek **Embed**. FOGRA51, SWOP a GRACoL používají standardní převod.

Šedé a černá se tisknou jen z černé desky, takže drobné písmo vyjde čistě. Černé písmo přetiskuje barvu pod sebou, takže ani malý posun v tiskovém stroji nenechá bílý okraj.

**Print TIFF** jsou pixely v CMYK pro tiskárnu, která chce TIFF. Print TIFF a **EPS (CMYK)** používají stejný tiskový profil.

**Podrobnosti o otisku** vytisknou na okraj datum, nástroj a tvoje jméno. Jméno ve znacích, které písmo na okraji nemá, například v arabštině nebo čínštině, se nakreslí jako obrázek.
:::

::: details Vícestránková PDF a podklady s poznámkami
Booklet a podobné nástroje vytvoří PDF s obálkou, tolika stránkami, kolik obsah potřebuje, a zadní stranou, ve formátu A4, US Letter nebo A5. Tyto soubory jsou v RGB a nemají ořezové značky ani spadávku. V Lolly Design zaškrtni **Podklad s poznámkami** a každý snímek dostane stránku na výšku s poznámkami pro řečníka.
:::

::: details Přímé barvy jako procesní
Designový systém může barvě přiřadit přímou barvu, například Pantone nebo HLC. **Print PDF** ji vytiskne z vlastní desky. V Lolly Demo má přímou barvu každá barva kromě Sugar, Daylight a Void.

Pokud chceš čtyřbarevný soubor, zaškrtni na kartě **Profil** volbu **Tisknout přímé barvy jako procesní**. Každá přímá barva se pak vytiskne z azurové, purpurové, žluté a černé podle hodnot CMYK z designového systému. Barva bez hodnot CMYK se převede přes tiskový profil. Políčko je ve výchozím stavu vypnuté. Objeví se jen u **Print PDF**, a jen když designový systém má přímou barvu.

Povrchová úprava, například fólie, slepotisk, parciální lak nebo výsek, si svou desku nechá i se zaškrtnutým políčkem.

**Print TIFF** a **EPS (CMYK)** desky pro přímé barvy nemají, takže se všechny barvy tisknou procesně. Povrchová úprava se v nich vytiskne jako černý tvar a karta **Před exportem** ohlásí chybu.

V odkazu použij `_spots=process`, na příkazovém řádku `--spots=process`. [Více o _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Povrchová úprava z grafiky
Karta **Povrchová úprava** přidá do **Print PDF** desku pro fólii, parciální UV lak, slepotisk, hlubotisk nebo sametový povrch. Zvol úpravu a pak celou grafiku, její světlé plochy, tmavé plochy nebo jednu barvu. **Práh** nastaví světlost, od které deska začíná, od 0 (černá) do 100 (bílá). U jedné barvy zahrne vyšší práh více podobných barev.

Grafika se vytiskne beze změny a deska ji přetiskne. Tiskárna, která desku použít neumí, uvidí na jejím místě plnou černou. Deska zasahuje do spadávky a vynechává průhledné části grafiky. Když žádná část grafiky neodpovídá, soubor desku povrchové úpravy nemá.

Karta začíná na **Žádné**. Barvu může jako povrchovou úpravu označit i designový systém a jeden soubor může mít obojí. Jak bude úprava vypadat, ukáže na obrázku nástroj Finish Preview ještě před objednávkou tisku.

V odkazu použij `_finish=foil:dark:50`. Všechny možnosti uvádí část [Výstup připravený k tisku](/info/url-export.html#print-ready-output).
:::

::: details Kontroly před exportem a po něm
**Před exportem** je karta dole v panelu. Ukazuje velikost a spadávku, pokrytí barvou, počet desek a počet stránek. Export nikdy neblokuje. Lolly Design ji ukazuje vždy a s [vlastními kontrolami](/info/design.html#before-you-export). Pro tiskové kontroly zapni **Předtisková kontrola** v části **Nastavení → Další možnosti**. Ve výchozím stavu je vypnutá a nasazení Lolly Work ji může zapnout svým členům.

**Po exportu** Lolly přečte hotový soubor a porovná ho s tvými volbami: formát, velikost, délka, průhlednost, CMYK, HDR, Content Credentials a heslo. Panel vypíše každý rozdíl. Celý seznam zapíše příkazový řádek s [`--export-report`](/info/cli-rendering.html).

`lolly preflight` v terminálu [spočítá desky a zkontroluje tiskovou zakázku](/info/cli-automation.html#preflight-an-export-lolly-preflight).
:::

::: details Kontroly přístupnosti PDF z příkazového řádku
U PDF vypíše `--export-report` také 32 kontrol přístupnosti. Výsledek je prošlo, neprošlo, netýká se, nebo musí posoudit člověk. Šest kontrol musí vždy posoudit člověk: pořadí čtení, barevný kontrast, blikání, skripty, časové limity a opakované odkazy.

Seznam nedokazuje, že PDF splňuje PDF/UA nebo že ho lidé mohou používat s asistenčními technologiemi. Vyzkoušej soubor se čtečkou obrazovky. Soubor, který potřebuje heslo, je uvedený jako nezkontrolovaný. PDF od někoho jiného zkontroluješ přetažením do [Lolly Verify](/#/verify).
:::

::: details Cena podle sazebníku
Karta s cenou umí spočítat cenu tiskové zakázky podle **sazebníku**, tedy ceníku tvé tiskárny ve formátu JSON. Tlačítko pro jeho načtení aplikace nemá. Sazebník pochází z katalogu nasazení nebo z volitelného rozšíření, které zapne provozovatel vlastní instance. Bez sazebníku se žádná cena nezobrazí. Na příkazovém řádku použij `--rate-card=<file.json>`.

Každý řádek je sazba tvé tiskárny vynásobená počtem z Lolly, například `4 plate × €35.00`. U součtu je uvedeno, kdo sazby vydal a z kterého dne jsou.

- Když některý řádek nemá cenu, **součet se nezobrazí**.
- Když je počet jen maximum, mezisoučet má označení **nejvýše**.
- Po skončení platnosti sazeb uvidíš jen počty, dokud nestiskneš **Přesto použít tyto sazby**.
- Když otevřeš **odkaz**, zůstanou ceny skryté, dokud si je na tomto zařízení nevyžádáš.

Karta není součástí souboru a cenovou nabídku ti může dát jen tvoje tiskárna.
:::

<!--i:eti-pen-->
## Soubory, které zůstanou upravitelné jinde

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda a další nástroje exportují PowerPoint s jedním snímkem pro každou stránku. Kolega může upravit text a tvary a vyjmout obrázky.

![Panel exportu s vybraným PowerPoint: jeden snímek na stránku, text a tvary zůstávají upravitelné](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Co zůstane v PowerPointu upravitelné
- **Text** se změní na textová pole se stejným písmem, velikostí, barvou, tloušťkou a zarovnáním.
- **Loga a ikony** jsou obrázky SVG. Pokud chceš některý upravit, zvol v PowerPointu **Převést na obrazec**.
- **Obrázky** zůstanou samostatné v plném rozlišení. Oříznutý obrázek si nechá skrytou část. Filtr nebo prolnutí se stane součástí obrázku.
- **Pozadí, okraje a linky** se změní na tvary. Kruhy, elipsy a pilulky z Lolly Design zůstanou tvary.

Rozvržení je přibližné. Ze složitého filtru nebo masky bude obrázek. Všechny snímky převezmou velikost první stránky.

Jak dostat prezentaci do Lolly, popisují části [Změna značky prezentace](/info/rebrand.html) a [Importovat návrh](/info/design-import.html).
:::

::: details Penpot
Většina nástrojů, které exportují SVG, umí exportovat i soubor pro **Penpot** (`.penpot`). V Penpotu vyber projekt a zvol **Import**. Pokud Penpot připojíš k Lolly, soubor za tebe importuje **Odeslat do Penpot**.

- Text, tvary, cesty, přechody a obrázky zůstanou upravitelné.
- Barva nebo písmo z tvého designového systému je propojený token. Když token změníš, změní se každý tvar, který ho používá.
- Celý návrh je komponenta v panelu Assets.
- Ze složité ilustrace nebo živého plátna bude obrázek.

Z každého rámce z Lolly Design bude plátno. Přenesou se i barvy, typografie a tokeny designového systému. Změněný token dostaneš zpátky importem souboru v [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument a InDesign
**Lolly Doc Studio** exportuje **Word** (DOCX) a **OpenDocument** (ODT) s odstavci a nadpisy, které jde upravovat. Soubor Word používá písma a barvu textu designového systému a zvolenou velikost stránky.

**Lolly Design** exportuje **InDesign IDML (static subset)**: text, obdélníky, ovály a obrázky PNG nebo JPEG, s jednou dvojstranou pro každé plátno. V InDesignu zkontroluj odkazy na obrázky, písma a zalomení textu. Efekty, animace, provázané textové toky a nepodporované tvary export zastaví a vypíše je zpráva. Hotovou grafiku posílej jako PDF.
:::

::: details Časové osy: dotLottie a Premiere
Z časové osy Lolly Design vytvoří **dotLottie** animaci, kterou můžeš upravovat v nástrojích Lottie. Co soubor zachová, uvádějí [Animace Lottie](/info/sequence-editor.html#lottie-animations). **Premiere XML + media** zabalí klipy a jejich původní média pro Premiere. Viz [Výměna přes Premiere XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (balíčky kurzů)
V části **Nastavení → Další možnosti** zapni **Školení a kurzy**. Pak zvol **Exportovat kurz** v nástroji, nebo pro složku či výběr v Projektech. V Lolly Design zvol **SCORM (LMS)** a stiskni **Stáhnout**.

1. Zkontroluj obsah a pořadí.
2. Pro každý zdroj zvol statické stránky, video, zvuk nebo soubor ke stažení a přidej text lekce a popisy.
3. Prohlédni si náhled kurzu.
4. Zvol Website, SCORM 1.2, SCORM 2004 4th Edition nebo zkušební cíl xAPI a stáhni ZIP.

Studenti musí potvrdit každou povinnou lekci a zvolit Finish. Balíček nepotřebuje účet Lolly. ZIP typu Website nahraj na webový hosting, ZIP pro LMS importuj beze změny a než kurz nasdílíš, vyzkoušej ho na místě. Celý návod najdeš v části [Vytvoř kurz](/info/training-creators.html).
:::

### DXF (soubory pro řezání)

DXF čtou laserové řezačky, řezací plotry a CNC stroje. Návrh ze Street Map tvoří samé tahy, takže se každá silnice stane řeznou cestou.

::: showcase
![Vykreslení Paříže ve Street Map inkoustovou barvou na krémovém pozadí - čistě čárová grafika, takže každý tah přežije cestu do řezačky](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paříž jako sedm řezných cest.
:::

::: details Co soubor DXF vynechá
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map a Wordmark exportují DXF ve formátu AutoCAD R12 s obrysy v milimetrech. Text se změní na obrysy. Každá barva se změní na nejbližší barvu z AutoCAD Color Index, která u řezačky často určuje operaci.

Fotka nebo plocha s filtrem řeznou cestu nemá, takže ji export vynechá a upozorní tě. Pokud chceš obrázky zachovat, použij SVG nebo PDF. Text, který nepokrývá žádné písmo, ani [záložní](/info/fallback-fonts.html), export zastaví a zpráva ho ocituje.
:::

<!--i:eti-film-->
## Pohyb a zvuk

### Video

Zvol **MP4** nebo **WebM** a nastav **Délka trvání**. **Začít po** před nahráváním chvíli počká, aby se ustálila písma a animace.

![Nastavení časování animovaného exportu: Start after, Duration, Motion blur se Shutter angle a Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

U prezentace otevři v Lolly Design nabídku Prezentovat a zvol **Exportovat snímky jako video**.

::: details Kvalita, kodeky, titulky a hudba
- **Kvalita** nabízí menší soubor, vyvážené nastavení a nejlepší kvalitu. **Pokročilé** obsahuje **Kodek**, **Snímková frekvence**, **Režim rychlosti** a **Kodér**.
- **Pohybové rozostření** (vypnuté, konceptová kvalita, standardní nebo vysoké) rozmaže rychlý pohyb a export zpomalí. Jeho míru nastavuje **Úhel závěrky**.
- **Nahrávat naživo** nahrává náhled na obrazovce v reálném čase, pokud to prohlížeč podporuje.
- **Titulky** přidají **Vložená stopa**, nebo **Přídavné .vtt + .srt** vedle videa.
- **Zvuková stopa** přidá hudbu, která se opakuje nebo končí s klipem, s náběhy a hlasitostí. **Duck to** ztlumí hudbu, když má klip zvuk.
- **Snímky** se přehrávají každý po svou dobu, nebo po dobu z pole **Délka trvání**, když vlastní nemají. Přechod mezi snímky se přehraje jako prolnutí.

Když prohlížeč neumí vytvořit MP4 nebo WebM, dostaneš z odkazu, který o jeden z nich žádá, ten druhý. Když dlouhá nahrávka přijde o snímky nebo délku, panel exportu to ukáže. V odkazu použij `vq`, `codec`, `fps`, `seconds` a `wait` ([Parametry URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Animace, která se přehraje v prohlížeči
**HTML** z časovaného dokumentu Lolly Design nebo ze Snippetu je jeden soubor s ovládáním přehrávání, posunu a zvuku. Písma, obrázky a zvuk jsou uvnitř a soubor se přehraje i offline. Film se scénami má i nabídku. Sekvenci s videem, Lottie nebo 3D klipem zatím jako HTML exportovat nejde, exportuj proto video.
:::

::: details Statické obrázky z časované kompozice
Statický obrázek z časové osy [Sequence](/info/sequence-editor.html) je snímek na pozici přehrávací hlavy. Posuň ji na okamžik, který chceš, a exportuj.

Pokud chceš obrázků několik, nastav vedle velikosti **Snímky**, nejvýš 64. Lolly rozdělí sekvenci na stejné díly a z každého vezme střed.

::: figure exporting-contact-sheet
Čtyři snímky z jedné sekvence.
:::

PNG, JPG, WebP a SVG přijdou v ZIPu: `<name>-01.png`, `-02.png` a tak dál. PDF má pro každý snímek jednu stránku. V odkazu použij [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Titulky pro vysílání
Nástroj Captions exportuje také **TTML** a **SCC** se stejnými slovy a časy, jako mají soubory SRT a VTT.

- **TTML** je IMSC1.1 Text Profile s jednou oblastí dole uprostřed. Barvu, písmo ani pozici jednotlivých titulků neobsahuje.
- **SCC** má titulky CEA-608 pop-on na kanálu 1 při 29,97 snímku za sekundu s časovým kódem drop-frame. Každý titulek se zalamuje na 32 sloupců a má nejvýš 15 řádků. Znak mimo sady CEA-608 export zastaví a zpráva ho ukáže. Titulek, který se nestihne načíst včas, začne o několik snímků později.

Titulky roll-up a paint-on Lolly nezapisuje. SCC jsme neověřili ve vysílacím nástroji ani na hardwarovém dekodéru, proto soubor nejdřív vyzkoušej ve vlastním systému.
:::

### Animované obrázky

**GIF** se přehraje všude a hodí se do chatu a e-mailu, ale má málo barev. **APNG** a **Animovaný WebP** mají plné barvy a průhlednost. Žádný z nich nemá zvuk.

### Zvuk

Lolly Audiogram nahraje tvůj hlas, nebo vezme klip, který přidáš, a uloží **MP3**, **WAV**, **M4A** nebo **Opus**. Když u nekomprimovaného WAV jen zkrátíš délku a nezměníš hlasitost ani nepřidáš náběhy, původní vzorky zůstanou zachované.

<!--i:eti-copy-->
## Mnoho souborů najednou

| Co máš | Co použít |
|---|---|
| Tabulku s řádkem pro každý soubor | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) vytvoří ZIP s hotovými soubory |
| Uloženou práci v Projektech | **Vykreslit výběr** nebo **Vykreslit složku** |
| Jednu změnu pro několik návrhů | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) je otevře vedle sebe |

::: details Nástroje s více stránkami
Booklet, Print Sheet, Lolly Doc Studio a Lolly Markdown Slides exportují PNG, JPG, WebP a SVG jako jeden soubor pro každou stránku, v ZIPu. Print Sheet zachová celý arch i ořezové značky v nastaveném DPI. Nástroj Battlecards v open source složce `community` udělá z každého řádku tabulky stránku jednoho PDF.
:::

<!--i:eti-palette-->
## Barvy a HDR

Soubory pro obrazovku používají sRGB a soubory pro tisk CMYK. Karta **HDR** rozjasní na obrazovce HDR barvy tvé značky a bílý text, tmavé plochy zůstanou tmavé. Ve výchozím stavu je vypnutá.

::: details HDR (jasné barvy)
Karta se objeví u PNG, JPG, AVIF, TIFF, MP4 a WebM. Má čtyři posuvníky: **Bílá** (nejjasnější bod, 400 až 2 000 nitů), **Reach** (jak daleko do tónů záře zasahuje), **Dark lift** (`0` nechá tmavé tmavým) a **Zaostření** (sytost barev).

Záři uvidíš v Náhledu, Quick Looku a Safari na zařízeních Apple, nebo v Chromu na monitoru HDR. Na obrazovce SDR vypadá soubor normálně.

::: warning Mnoho platforem HDR odstraní
Platforma, která si z nahraného souboru uloží novou kopii, může obrázek ztmavit nebo zešednout. HDR používej tam, kde máš obrazovku nebo web pod kontrolou.
:::

V odkazu použij `hdr=1`, nebo `hdr=1600-60-0-50` pro Bílou, Reach, Dark lift a Zaostření. Na [příkazovém řádku](/info/cli.html) funguje `--hdr=1` pro PNG a JPG. Jak při úpravách zachovat originály v HDR, popisuje část [Úpravy v širokém gamutu a HDR](/info/hdr-editing.html). Co který soubor obsahuje, uvádí část [Více o hdr](/info/url-parameters.html#more-on-hdr).
:::

::: details Barevné profily
- **PNG a JPG:** sRGB s vloženým profilem.
- **TIFF:** nekomprimované sRGB.
- **Print PDF:** CMYK s tiskovým standardem ve výstupním záměru.
- **Print TIFF:** pixely v CMYK s tiskovým standardem v metadatech, bez vloženého profilu.
- **SVG:** sRGB.
- **EMF a EPS:** RGB zařízení. **EPS (CMYK)** je CMYK zařízení.
- **DXF:** AutoCAD Color Index.

Oba formáty TIFF potřebují počítač, protože prohlížeč v telefonu je neumí zobrazit.

SVG, EPS a DXF mění text na obrysy. EMF nechává text, který jde upravit v Office a Prezentacích Google, pokud nezaškrtneš **Obrysová písma**. Ve vektorovém PDF jde text převedený na obrysy dál vyhledávat a kopírovat. V odkazu si vybereš pomocí [`_text`](/info/url-parameters.html#the-file). Jak Lolly pracuje s barvami, vysvětluje část [Barvy v enginu](/info/colour-engine.html).
:::

::: details PDF/X-4 a vlastní tiskový profil
Pokud má Print PDF odpovídat PDF/X-4, načti vlastní profil CMYK a na kartě **Profil** zvol jeho řádek **Embed**. Vestavěný profil FOGRA39 barvy převádí, ale nevkládá se, protože je v novější verzi, než jakou PDF/X-4 přijímá. Prohlášení PDF/X-4 znemožní také grafika RGB, kterou nešlo převést, **Podrobnosti o otisku** nebo heslo typu **Strong**. Podrobnosti uvádí část [Kdy Print PDF odpovídá PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4).
:::

<!--i:eti-badge-check-->
## Co se do souboru zaznamená

Lolly přidává záznamy o tom, jak soubor vznikl. Otevři v panelu exportu **Tvrzení o obsahu**, prohlédni si je a odškrtni ta, která nechceš.

::: figure exporting-what-travels
Jednotlivé záznamy, jejich výchozí nastavení a parametr odkazu.
:::

::: details Vyber licenci pro svou práci
**Licence** začíná na *Žádná (všechna práva vyhrazena)*. Můžeš zvolit CC0 1.0, Public Domain Mark 1.0 nebo licenci Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND nebo BY-NC-ND). Název licence a odkaz na ni se zapíšou do metadat souboru a do jeho Content Credential. Podmínky Lolly nekontroluje ani nevynucuje. Volba se ukládá s dokumentem. V odkazu použij `licence=`. Nástroj Claim má vlastní pole licence.
:::

::: details Provenience a vodoznak
**Metadata.** Pokud má formát příslušná pole, soubor obsahuje software, zdroj, název nástroje a tvůj řádek s uvedením autora. Nic se nenahrává.

**Razítko DRAFT.** Zkušební nástroj vytiskne viditelné razítko. Vynecháš ho odškrtnutím **Include DRAFT stamp**.

**Lolly Imprint.** Tento neviditelný vodoznak je ve výchozím stavu zapnutý v PNG, JPG, JPEG XL, WebP, AVIF, TIFF a BMP a v obrázcích, které Lolly kreslí do PDF nebo souboru PowerPoint. Do tvého vlastního obrázku se nikdy nepřidává. Přežije novou kompresi, takže [Lolly Verify](/#/verify) kopii pořád pozná. Je to vodítko a nedokazuje, odkud obrázek pochází. Neobsahuje osobní údaje. Odškrtni **Lolly Imprint**, nebo použij `imprint=0`. Zda přežije ve znovu zakódovaném AVIF, jsme neměřili. [Jak Imprint funguje](/info/what-verify-checks.html#the-lolly-imprint)

**Trvalé pověření.** Tento druhý vodoznak používá formát TrustMark, který čtou i jiné nástroje. Ve výchozím stavu je vypnutý, protože jednou stáhne model a každý export zpomalí. Funguje pro PNG, JPG, WebP, AVIF a TIFF ve webové aplikaci. V odkazu použij `durable=1`.
:::

::: details Záznam designového systému
Soubor zaznamená designový systém, jeho publikovanou verzi a [barevnou variantu](/info/colourways.html), například *Records: Acme · Colourway: Beach*. Karta **Designový systém** v části **Tvrzení o obsahu** ukáže přesné znění ještě před exportem a Lolly Design ho vypíše v části *Vloženo do exportů*. Odškrtnutím karty záznam vynecháš. Název designového systému může být jménem klienta, proto si znění nejdřív přečti.

Barevná varianta je i v popisu: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Volba světlého nebo tmavého vzhledu se nezaznamenává.

[Lolly Verify](/#/verify) ukazuje záznam jako **Designový systém**. *Recreate with these settings* znovu otevře nástroj se stejnou verzí a barevnou variantou. Pokud tento designový systém na zařízení není, otevře se nástroj s tvým aktivním.

Záznam vynechávají tyto běhy: Lolly Batch, složka exportovaná z Projektů a 3D kolekce a v terminálové aplikaci dávka CSV, export z Projektů a zobrazení, které vykreslí vše. Pokud chceš designový systém zaznamenat, exportuj jeden soubor z nástroje.

V odkazu záznam vynecháš pomocí `_madewith=0`, na příkazovém řádku pomocí `--no-madewith` a u MCP serveru pomocí `madeWith: false`.
:::

::: details Dovednosti značky, stránky značky a partnerské firmy v záznamu
**Dovednosti značky.** Když agent uvede [dovednosti značky](/info/brand-skills.html), kterými se řídil, obsahuje záznam každou z nich s její revizí, například *Guided by: acme-brand 1.0*. Zda práce dovednosti odpovídá, Lolly nezkoumá. Seznam pochází jen z argumentu `brandSkills` [MCP serveru](/info/mcp.html), takže práce z aplikace žádný nemá. Text interní dovednosti se nikdy nezaznamená. PDF nebo JPEG z MCP serveru si seznam uchová jen ve svém Content Credential, proto pro ně předej `c2pa`.

**Stránka značky.** Vydavatel designového systému může do záznamu přidat adresu své [stránky značky](/info/brand-page.html#lead-back-from-your-files). Nastavení je ve výchozím stavu vypnuté a vypnuté je i u zkopírovaného nebo importovaného systému. Spravovaný designový systém si nechá adresu, kterou nastavil jeho správce.

**Partnerská firma.** Práce z partnerského programu Lolly Work zaznamená firmu, program a revizi údajů o firmě, například *Partner: Northwind IT (Resellers, EMEA)*, a revizi její partnerské sady. Nezaznamenává žádnou osobu, kontaktní údaje, adresu ani měnu. Viz [Záznam o partnerovi v souborech](/info/manage/partner-programmes.html#the-partner-record-in-files).

Všechny tyto údaje vynecháš odškrtnutím karty **Designový systém**.
:::

::: details Kam který formát záznam designového systému ukládá
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` a `brandPage` v tvrzení `tools.lolly.export`.
- **PNG, JPEG, WebP a JXL:** stejné hodnoty jako vlastnosti `lolly:` v paketu XMP, ve jmenném prostoru `https://lolly.tools/ns/export/1.0/`.
- **SVG:** stejné vlastnosti `lolly:` v bloku `<metadata>`.
- **PDF:** klíčová slova, například *Design system: Acme* a *Colourway: Beach*.

HTML, Markdown a CSS uchovávají záznam jen ve svém Content Credential. CSV, JSON, soubory kalendáře, EPS, EMF, DXF a BMP záznam uchovat neumějí, proto se karta neobjeví. PNG, které příkazový řádek nakreslí bez prohlížeče, má záznam jen ve svém Content Credential.
:::

::: details Content Credentials (C2PA)
Content Credential je podepsaný záznam [C2PA](https://c2pa.org) o tom, co soubor vytvořilo a kdy. Pozdější změna souboru se projeví jako porušený záznam. Karta **C2PA** je zaškrtnutá téměř u každého nástroje. Záznam vynecháš odškrtnutím karty nebo pomocí `c2pa=off` v odkazu. SVG pak přijde i o záznamy grafiky, která je uvnitř. Lolly podepisuje na tvém zařízení a klíč ho nikdy neopustí.

**Formáty.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus a FLAC a každý z nich uvnitř ZIPu. ICO, EPS, EMF, DXF, BMP, PowerPoint, formáty Office a ostatní textové a datové formáty ho mít nemohou. Záznam v souborech WebM, OGG a Opus přečte jen Lolly Verify. Ostatní čtečky potřebují SVGZ nejdřív rozbalit.

**Co Content Credential zaznamenává**

- Nástroj, aplikaci a čas a který vykreslovač nakreslil stránku Lolly Design.
- [Designový systém a barevnou variantu](#the-design-system-record).
- Tvoje nastavení. Volby z nabídek, čísla, přepínače a barvy se zaznamenají tak, jak jsou. Názvy, jména, poznámky, odkazy a data, která napíšeš, se zaznamenají jen jako otisky, takže slova v souboru nikdo nepřečte.
- Tvoje jméno a e-mail jako autora, jen když je zapnuté **Použít moje údaje k tvorbě** v části **Nastavení → Předvolby → Tvoje údaje**.
- Obrázky na stránce, které mají vlastní Content Credential, a každý zdroj AI, který je v nich zaznamenaný. U nástrojů Darkroom, Filter a Lolly Asset Export se obrázek zaznamená jako originál.
- [Díla s uvedením autora](#source-credits), například emoji, a [uložené melodie](/info/generated-music.html#what-a-track-records) v exportu videa nebo zvuku. Autor melodie se zaznamená, jen když je zapnuté **Použít moje údaje k tvorbě**.
- U klipu vystřiženého z [nahrávky](/info/batch.html#start-from-a-recording): název a otisk souboru nahrávky a začátek a konec střihu. Slova, mluvčí a složka se vynechají.
- [Schválení](/info/work-approvals.html#review-an-exported-file) z Lolly Work, pokud bylo zaznamenáno: jeho ID, datum a otisk posouzeného souboru. Neobsahuje jména, e-maily ani komentáře.
- U souboru vytvořeného podle [záměru](/info/visual-intent.html#what-goes-in-the-file): účel, nástroj a jazyk. Zadání je otisk, pokud člověk nebo agent, který vykreslení spouští, nepožádá o záznam slov.

**Co uvidí ostatní.** Content Credential přečtou aplikace Adobe, `c2patool` a contentcredentials.org/verify. Podepisujícího ukážou jako *neověřeného*, protože klíč vznikl na tvém zařízení. Pokud chceš podepisovat s [ověřenou identitou](/info/content-credentials-identity.html), zaregistruj se v části **Nastavení → Předvolby → Content Credentials**.

Soubor zkontroluješ přetažením do [Lolly Verify](/#/verify) nebo příkazem `lolly validate <file>`. PDF s heslem Content Credential mít nemůže. Utility, které mění tvůj vlastní soubor, žádný nepřidávají.
:::

::: details Kredity zdrojů
Když návrh používá dílo někoho jiného, například sadu emoji, zaznamená Content Credential toto dílo, jeho autora, licenci a co se změnilo. Řádek **Kredity zdrojů** v části **Tvrzení o obsahu** ukáže ještě před stažením, co každý zdroj požaduje. Po stažení Lolly soubor přečte a uvedení autorů ověří. Když ti licence dává na výběr, ukáže možnosti karta. Stažení Lolly nikdy neblokuje. V nástroji nakresleném jako jedno SVG pocházejí emoji z tvého zařízení a kredit nemají. Licence vypisuje stránka [Práva k dílům a uvedení autorů](/info/creative-rights.html).
:::

<!--i:eti-lock-->
## Ochrana heslem

Pro PDF nebo ZIP otevři **Heslo** v části **Tvrzení o obsahu** a napiš heslo. Pro důvěrný soubor zvol **Strong: Encrypted AES-256**. **Weak: Simple Password** zabrání jen náhodnému otevření.

::: details Co který zámek chrání
- **Weak u PDF:** 40bitové RC4 pro PDF v RGB bez tiskových značek a spadávky. Heslo musí být v čistém ASCII a počítá se jen prvních 32 znaků.
- **Strong u PDF:** AES-256 (PDF 2.0) pro jakékoli PDF, včetně Print PDF a PDF v dávkovém ZIPu. Print PDF si zachová CMYK, značky i výstupní záměr, ale nemůže se hlásit k PDF/X-4.
- **ZIP:** export do ZIPu, složka z Projektů nebo dávka. Heslo zamkne každý soubor uvnitř pomocí ZipCrypto (Weak) nebo AES-256 (Strong). PDF uvnitř se zamkne také pomocí AES-256.

Prázdné heslo znamená bez zámku. Napsané heslo Lolly nikdy nezapíše do odkazu. Odkaz s `?password=` funguje jednou a Lolly heslo z adresy odstraní ([více o password](/info/url-parameters.html#more-on-password)).

Jak dát heslo na odkaz ke sdílení, popisuje část [Sdílej odkaz](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopíruj, sdílej nebo odešli

- <!--i:photos--> **Kopírovat** vloží soubor do schránky. Když prohlížeč kopírovat obrázky neumí, Lolly soubor stáhne.
- <!--i:folder--> **Keep editable** uloží návrh do Projektů, takže ho můžeš později změnit.
- <!--i:link--> **Sdílet** vytvoří [odkaz nebo soubor .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Odeslat komu** uloží soubor do připojené služby, například na Google Drive.
- <!--i:layers--> **More ways to save and reuse** obsahuje **Save to Projects folder…**, **Save output to Assets** a **Make many versions**.

::: details Odkazy ke sdílení z Google Drive, Nextcloudu, S3, Dropboxu a OneDrive
Po odeslání souboru vytvoří **Vytvořit odkaz ke sdílení** odkaz v této službě, bez dalšího nahrávání. **Sdílet přes tvé cloudové úložiště** v dialogu sdílení odešle soubor `.lolly` a rovnou k němu vytvoří odkaz. Panel ukazuje, kdo může odkaz otevřít a kdy vyprší.

Pokud chceš sdílení ukončit, otevři v dialogu sdílení **Tebou sdílené odkazy**. Odkaz z Nextcloudu může mít heslo a datum platnosti. Odkaz z S3 platí 1 až 7 dní a předčasně ho zrušit nejde. Kopii souboru ani tvoje přihlášení Lolly na serveru neuchovává. Co která služba dostane, vypisuje [Soukromí](/info/privacy.html#every-network-request-the-app-can-make).
:::

::: details Schvalování a doručování s Lolly Work (volitelné)
[Organizace, která používá Lolly Work](/info/organisation.html), může vybrat formáty a nastavení, které její členové uvidí. Kde soubor potřebuje schválení, je místo **Stáhnout** tlačítko **Požádat o schválení**.

Lolly Work umí soubor také doručit do cílů S3, WebDAV a HTTP, se schvalovacími kroky, potvrzeními a auditním záznamem. Takové doručení pošle soubor do služby organizace. Běžné stažení zůstává na tvém zařízení. Provozovatelé si mohou přečíst [návod k doručování](/info/work-delivery.html) a [Dávky a automatizace v CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details ID formátů pro odkazy a CLI
V odkazu použij `format=png`, na [příkazovém řádku](/info/cli.html) `--export=png`. Všechny hodnoty vypisuje část [Odkazy, které po otevření něco udělají](/info/url-export.html#every-format-value). Příkazový řádek přijímá také `svgz`, `wmf`, `bmp`, `aac`, `ogg` a `flac` a formáty balíčků `rpm` a `tar.gz` vloží soubor do linuxového balíčku.
:::
