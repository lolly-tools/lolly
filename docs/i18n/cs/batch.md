# Lolly Batch a Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** vytváří mnoho verzí jednoho návrhu, například plakát pro každé město. **Lolly Multi-edit** provede jednu změnu, například nové datum, v několika uložených návrzích.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Vytvoř mnoho verzí jednoho návrhu

::: steps
- <!--i:eti-image--> **Vyber návrh.** V panelu exportu nástroje stiskni **Make many versions**, nebo otevři [Lolly Batch](/#/batch) a vyber šablonu.
- <!--i:eti-table--> **Vyplň řádky.** Piš, vlož buňky z tabulky nebo stiskni **Importovat CSV**.
- <!--i:eti-eye--> **Prohlédni si řádek.** Stiskni oko vedle jeho šablony.
- <!--i:eti-download--> **Stiskni Vykreslit.** Všechny řádky se stáhnou v jednom souboru `.zip`.
:::

![Tabulka Batch se čtyřmi certifikáty, na každém řádku jedno jméno](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Pro kampaň napříč kanály, velikostmi a jazyky použij [Content Matrix a Campaign Factory](/info/content-factory.html).

::: details Vyplň řádky z Excelu, Google Sheets nebo Airtable
- **Vložit** přijme blok buněk. Můžeš také importovat soubor `.csv` nebo `.xlsx`. Import řádky přidá, nebo jimi dávku nahradí.
- **Připoj tabulku** přes **Další akce** a **Connect sheet**: Google Sheets, Airtable nebo sešit.
- **Sloupce** pod mřížkou ukážou další vstupy. Tlačítko **Výplň** vyplní celý sloupec a **Design token** v něm propojí barvu nebo velikost s tokenem ([Propoj mnoho dokumentů najednou](/info/token-workflows.html#link-many-documents-at-once)).
- Když vložíš data do buňky s nastavením exportu, Lolly se zeptá, který vstup má každý sloupec vyplnit.
:::

::: details Nastav názvy souborů, formáty a velikosti
**Nastavení exportu** vedle **Vykreslit** obsahuje název souboru ZIP, výchozí formát, jednotky a DPI. Řádky tam můžeš také exportovat jako CSV nebo poslat na tiskový arch.

V části **Sloupce** můžeš dát každému řádku vlastní šířku, výšku, jednotku a DPI. Řádek s vlastním formátem, velikostí nebo názvem souboru výchozí hodnoty nepoužije.
:::

::: details Výběr řádků a buněk
- **Řádky.** Zaškrtni řádek, nebo pro rozsah klikni s klávesou Shift na druhé políčko. Horní políčko vybere stránku a **Select all *N* rows** přidá i ostatní stránky. Pak použij **Apply to selected**, **Upravit vstup…**, **Duplikovat**, **Odstranit**, **Exportovat vybrané CSV** nebo **Tisk vybraných řádků**. **Undo remove** vrátí naposledy odstraněné řádky.
- **Buňky.** Táhni, klikni s klávesou Shift nebo použij Shift a šipky. **Kopírovat buňky** (Ctrl+C nebo Command+C) je zkopíruje pro tabulkový procesor. Jedna vložená hodnota vyplní všechny vybrané buňky.
- **Klávesy.** Enter upraví buňku. Shift+mezerník vybere její řádek. Ctrl+A nebo Command+A vybere všechny buňky na všech stránkách, ze zaškrtávacího políčka všechny řádky. Escape výběr zruší.
:::

::: details Ulož dávku nebo otevři složku jako řádky
**Relace** uloží všechny řádky mřížky jako jednu dávku do Projektů. **Folders…** ve stejné nabídce otevře složku z Projektů, s jedním řádkem pro každou uloženou práci.
:::

::: details Použij stejná nastavení znovu
Po stažení nabízí **Make another** v panelu exportu dvě možnosti. **Same settings with a different file** zachová nastavení výstupu. **A different use for this piece** otevře návrh v Batch, kde změníš jeho velikost nebo formát.

Nastavení si v Batch uložíš tak, že vybereš řádky a otevřeš **Další akce → Saved setups** nebo stiskneš **Alt+Shift+R**. Nastavení obsahuje verzi šablony, formát, velikost, jednotku, DPI a hodnoty, které zaškrtneš, bez obsahu. **Pin** drží až deset nastavení vedle deseti posledních.

**Apply to selected** ukáže před vykreslením názvy souborů, velikosti a ukázky. Když řádek selže, **Zkusit znovu** vykreslí znovu původní verzi. Pokud chceš použít opravu, uprav řádek a zvol **Review corrected row**.
:::

::: details Batch, nebo Vykreslit složku
Uloženou práci vykreslíš znovu i bez mřížky: v Projektech ji vyber a zvol **Vykreslit výběr**, nebo zvol **Vykreslit složku** ([Najdi, co máš uložené](/info/find-your-work.html#find-something-you-saved)).
:::

### Začni z nahrávky

Udělej z přednášky nebo rozhovoru karty s citáty a audiogramy.

1. Zvol **Další akce**, pak **Start from a recording** a vyber zvukový soubor nebo video.
2. **Přehrát** ti pustí jednotlivé pasáže. Zaškrtni ty, které si chceš nechat.
3. Zvol **Quotes**, **Audiograms** nebo obojí a pak **Přidat**. Z každé pasáže bude řádek.

Zkontroluj jména a čísla, protože rozpoznávání řeči se v nich může splést.

::: details Velikost souboru, model řeči a Content Credentials
Lolly hledá pasáže na tvém zařízení. Při prvním spuštění se stáhne model pro rozpoznávání řeči. Soubor může mít až 250 MB. Šipky u pasáže posouvají její začátek a konec po jednom slově.

Řádek Quote nechá jméno mluvčího prázdné, aby šlo doplnit. Řádek Audiogram má titulky, vykreslí se jako MP4 a jeho zvukový klip se uloží do tvých assetů.

Dokud je zaškrtnuté **Content Credentials**, každý klip a audiogram [zaznamená, z které nahrávky pochází](/info/exporting.html#content-credentials-c2pa). V terminálu použij [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourways a motivy pro každý řádek

Každý řádek může mít vlastní barevnou variantu nebo světlý a tmavý vzhled, ve sloupci `_themes` v CSV. Například `{"":"dark","colourway":"beach"}`. V mřížce to zatím nastavit nejde. Řádek z uložené práce si nechá volby, se kterými byla uložená.

::: details Prázdné buňky, chyby a terminál
Prázdná buňka nebo `{}` použije výchozí nastavení designového systému. Buňka, kterou Lolly neumí přečíst, se vypíše jako problém a její řádek použije výchozí nastavení.

V terminálu čte stejný sloupec `lolly batch rows.csv --document=card.json`.

- Sloupec `theme` obsahuje jeden název, například `beach` nebo `dark`. Název, který designový systém nemá, dávku zastaví dřív, než se zapíše první soubor.
- `--theme=<name>` nebo `--_themes=<json>` platí pro všechny řádky. Přednost má vlastní buňka řádku.
- `--export=<format>` nebo `--format=<format>` nastaví formát všech řádků. Přednost má vlastní buňka `format` v řádku.
- `--themes` s dávkou nefunguje, protože zapisuje jeden soubor pro každý motiv.
:::

### Jazyk pro každý řádek

Nástroj s vlastními texty, například Certificate, může mít sloupec `language` s kódem jako `de`, `ja` nebo `ar`. Texty a datum jsou pak v tomto jazyce. Arabština a urdština se čtou zprava doleva. Prázdná buňka použije jazyk aplikace a jazyk bez překladu se vytiskne anglicky.

### Přelož řádky

1. Zaškrtni řádky a stiskni **Translate**.
2. Vyber jazyky. Každý řádek dostane kopii pro každý jazyk.
3. Otevři **Exceptions**. Koncept oprav přímo v tabulce, nebo stiskni **Accept**.

Chrome a Edge na počítači píšou koncepty na tvém zařízení a tvůj text se nikam neposílá. V ostatních prohlížečích zůstane v kopiích původní text, aby ho mohl přeložit člověk.

::: details Co se překládá a jak pracovat s překladatelem
Při prvním použití se daný jazyk stáhne do prohlížeče.

Odkazy, `{{placeholders}}`, jména v polích pro jména a názvy z části **Writing** tvého designového systému zůstanou beze změny. Tabulky uvnitř řádku a vrstvy Design bez pojmenovaného pole si nechají původní text.

**Exceptions** vypisuje koncepty, které nikdo nepřijal, čísla, která se změnila, a text, který je uříznutý nebo velmi malý. Text, který něco zakrývá, nenajde, proto se podívej i na náhled.

Pro překladatele stiskni znovu **Translate** a zvol **Export**. Překladatel vyplní v CSV sloupec s překladem a **Import** vloží text do odpovídajících řádků.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Uprav několik uložených návrhů společně

1. V části **Projekty** vyber dva až osm uložených návrhů a zvol **Upravit společně**. V Batch vyber řádky a zvol **Edit side by side**.
2. Změň vstup v části **Sdílené**. Změní se každý návrh, který tento vstup má.
3. Jen jeden návrh změníš po kliknutí na jeho kartu.
4. Stiskni **Uložit vše**, nebo **Stáhnout vše** pro jeden soubor `.zip`.

Každá karta si nechává vlastní barevnou variantu a vlastní světlý nebo tmavý vzhled.

::: details Sdílené vstupy, jednotlivé návrhy a klávesnice
- **Sdílené** obsahuje vstupy, které mají dva nebo více návrhů společné. Dva návrhy z jednoho nástroje sdílejí všechny vstupy.
- Každý návrh má vlastní složenou kartu s ostatními vstupy, formátem, velikostí a tlačítkem **Stáhnout**.
- Klikni v návrhu na text, cenu nebo logo a přejdeš na jeho vstup. **Alt+Click** přejde na stejný vstup v části **Sdílené**.
- **Alt+ArrowUp** a **Alt+ArrowDown** přejdou na stejné pole předchozího nebo dalšího návrhu.
- **Filtrovat vstupy…** zúží všechny karty najednou. **Akce vstupu** v části **Sdílené** propojí design token ve všech návrzích.
- **Stránka** prochází návrhy s několika stránkami. **Play / Pause** a časová osa spouštějí všechna videa společně.
:::

::: details Limity
- Lolly Multi-edit otevře až osm návrhů. Pokud jich máš víc, zvol v Projektech **Upravit jako tabulku** a otevřou se jako řádky v Batch.
- Odkaz `#/multi` funguje jen na tvém zařízení. Sdílet ho nejde.
- Složky se v Multi-edit neotevřou. Vyhledávací lišta Multi-edit nezahrnuje.
:::

<!--i:eti-map-pin-->
## Kam dál

- [Export souboru](/info/exporting.html)
- [Šablony](/info/templates.html)
- [Najdi a obnov svou práci](/info/find-your-work.html)
