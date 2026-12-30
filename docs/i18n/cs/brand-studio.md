# Lolly Design System Setup

<a id="design-system-setup"></a>

Přidej své logo, barvy a písma a všechny nástroje Lolly je budou používat. [Otevřít Design System Setup](/#/start).

![Sekce Barvy s Lolly Demo: vlevo paleta, vpravo plakát v těchto barvách](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Začni jednou užitečnou volbou

::: steps
- <!--i:eti-image--> **[Přidej logo](#logos)** Lolly vypíše jeho barvy a ty vybereš hlavní.
- <!--i:eti-palette--> **[Přidej své barvy](#the-first-colour)** Vlož je, vyber je, nebo je vezmi z obrázku.
- <!--i:eti-type--> **[Vyber písmo](#type)** Použij písmo Google nebo vlastní soubor písma.
- <!--i:eti-download--> **[Exportuj](#move-a-brand-between-devices)** Ulož celý designový systém jako jeden soubor.
:::

Žádný krok není povinný a na pořadí nezáleží. [Vyzkoušej kartičku](/#/tool/card) a uvidíš svoje nastavení v návrhu. Pokud máš manuál značky, začni částí [Od manuálu značky k designovému systému](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Přetáhni soubory s logem do sekce **Loga**. Lolly pro každý navrhne slot. Potvrď ho stisknutím **Umístit**.

Volitelných slotů je osm: vodorovné a svislé logo, každé v primární, inverzní, jednobarevné a jednobarevné inverzní verzi. Když se Lolly zeptá **Která barva je hlavní?**, vyber jednu a stiskni **Použít tyto barvy**.

::: details Vytvoř logo z názvu
Otevři [Wordmark](/t/wordmark) a napiš název. Nástroj vysází slovo písmem tvého designového systému a exportuje SVG s písmeny převedenými na křivky. Potom soubor přetáhni do sekce **Loga**.
:::

::: details Soubory loga, ořezy a další loga
- **Typy souborů.** Slot přijme SVG, PNG, JPEG nebo WebP. SVG dá přesné barvy. Ostatní typy dají barvy, které pokrývají velkou část loga.
- **Jiný slot.** Stiskni **Změnit slot** a uvidíš všech osm. **Nahradit** vymění logo v obsazeném slotu.
- **Široké okraje.** Lolly nabídne jejich ořez. Stiskni Escape a originál zůstane.
- **Chybějící verze.** Pro prázdný slot umí Lolly vytvořit jednobarevnou nebo inverzní verzi. Nabídka je označená *Vygenerováno*.
- **Vlastní znaky** jsou pro ikonu, erb nebo favicon.
- **Další sada log.** Pro dílčí značku, produkt nebo akci stiskni **+ Přidat další logo**. Kdy se to hodí, ukazují [Architektury značek](/info/brand-architectures.html).
- **Barvy z loga.** Hlavní barva se stane primární. Tmavá neutrální barva se stane barvou textu. **Teď ne** nechá barvy v části **Panel**. V nové instalaci Lolly rovnou použije nejpravděpodobnější barvu a nabídne **Zpět**.
:::

<!--i:eti-palette-->
## Colours

### První barva

Použij pole nahoře v sekci **Barvy**.

- **Vlož** hodnotu hex, `rgb()` nebo `oklch()`, název barvy nebo celý seznam a stiskni **Přidat**.
- **Vyber barvu** pomocí vzorku, nebo z obrazovky, pokud má tvůj prohlížeč kapátko.
- **Přetáhni obrázek** a vezmi si jeho barvy. Obrázek zůstane na tomto zařízení.

Tvoje první barva se stane **primární**.

### Role barev: jak se barvy jmenují

Role říká, k čemu barva slouží, a to tvými vlastními slovy. V části **Role barev** roli pojmenuj, vyber světlou a tmavou barvu a pak zvol, k čemu ji nástroje použijí.

![Tabulka rolí barev pro vymyšlenou textilní značku: Main, Accent, Supporting a Tertiary, každá se světlou barvou, tmavou barvou a použitím](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Jak roli Lolly čte | K čemu slouží |
|---|---|
| **Hlavní barva** | Velké tvary a tlačítka |
| **Partnerská barva** | Druhá barva v návrhu |
| **Pozadí** | Za vším ostatním |
| **Text** | Nadpisy a základní text |
| **Tichý text** | Popisky a drobný text |
| **Vlasové čáry** | Linky, okraje a oddělovače |
| **Jen podle názvu** | Nic, dokud ji někdo nevybere v poli barvy |

Jeden designový systém může mít několik hlavních barev. Postup najdeš v části [Přidej do designového systému barevné varianty](/info/colourways.html#add-colourways-to-a-design-system).

::: details Uprav role a zkontroluj kontrast
- **Přidání.** **+ Přidat roli** navrhne **Primary, Secondary** nebo **Main, Accent, Supporting, Tertiary**. Můžeš napsat i jiná slova.
- **Použití.** Každé použití patří jedné roli. Když vybereš použití, které má jiná role, přesune se k této. Použití podle slova Lolly neodhaduje. Použití bez role si nechá barvu designového systému a vypíše se pod tabulkou.
- **Barvy.** Stiskni hodnotu a změníš tento vzhled ve zvolené barevné variantě. **Stejné jako světlý** zkopíruje světlou barvu do tmavého. **Zkopírováno** označuje barvu, kterou zatím nikdo nevybral. **Ponechat tuto barvu** volbu potvrdí.
- **Kontrast.** Značka **Aa** ukazuje barvu textu, kterou Lolly vybere, s hodnocením **Text se dobře čte**, **Jen velký text** nebo **Špatně čitelné jako text**. Hodnocení platí jen pro text. Hodnoty APCA a WCAG ukáže popisek.
- **Barva textu ze souboru.** **Vlastní barva textu** označuje hodnotu, u které barvu textu určuje soubor. Lolly ji zachová.
- **Přejmenování.** Změní se jen slovo. Návrhy, které roli používají, fungují dál.
- **Pořadí.** Táhni za úchyt, nebo na něj přejdi klávesnicí, stiskni mezerník, posuň roli šipkami a stiskni mezerník znovu.
- **Odstranění.** Lolly vypíše, co roli používá. **Odebrat a ponechat tyto barvy** nechá barvy nástrojů, jak jsou. Role zůstane, dokud ji používá pravidlo značky, skupina pokynů, pole nástroje nebo token. Roli, na kterou uložený dokument Lolly Design odkazuje jménem, Lolly nevidí. Dokument pak barvu ohlásí jako nenalezenou.
:::

::: details Kde se role objeví v nástrojích, grafech a souborech
- **Pole barev.** Každé pole barvy uvádí nejdřív role. Vybraná role se řídí barevnou variantou. **Aa** vedle role vybere její barvu textu. Zbytek je v části **Ostatní barvy**.
- **Grafy.** Paleta **Design system - colour roles first** v Lolly Chart používá role ve tvém pořadí. Vynechá role, které Lolly čte jako pozadí, text, tichý text nebo vlasové čáry.
- **Nová práce.** **Tools start on** nastaví barevné pojetí nové práce: **Brand tint**, **Hlavní barva**, **Barvivo** nebo **Povrch**. Výchozí je **Each tool's own choice**. Uložená práce se nezmění. V [souboru tokenů](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) je to nastavení `toolDefaults`.
- **Agenti.** Agenti čtou tvoje slova v designovém zadání, v `lolly://tokens` a v souboru `AGENTS.md` stránky značky. Lolly jim je předává jako data, nikdy jako pokyny.
- **Terminál a jiné soubory.** Role vypíše `lolly system status`. Co který formát zachová, ukazuje část [Role barev v jiných formátech](/info/design-tokens.html#colour-roles-in-other-formats).
:::

::: details Role v ručně psaném souboru tokenů
Barvy bez role jsou v části **V tomto souboru, zatím bez role**. Napiš slovo a stiskni **Vytvořit roli**. I bez role fungují podle názvu.

Token s číslicí v názvu rolí být nemůže. Když některý záznam v souboru není platný, tabulka nemá ovládací prvky a ukáže důvod.
:::

::: details Všechny barvy, které nástroj čte
Nástroj může použít sedm barev: **Primární**, **Sekundární**, **Povrch**, **Text**, **Tlumená**, **Okraj** a **Na primární**. Kteroukoli můžeš nechat nenastavenou. Nenastavená barva použije výchozí barvu, nebo ukazuje **↳ řídí se primární**.

**Na primární** je barva textu na tvé primární barvě. Počítá ji Lolly, proto nemá výběr. **Světlý** a **Tmavý** přepínají vzhled, který vidíš.

V systému s barevnými variantami nastav primární, sekundární a tónovanou plochu každé varianty v editoru vzorků.

Z tvého designového systému vychází i akcentová barva aplikace. Pokud chceš nechat aplikaci neutrální, vypni **Rozhraní se řídí design systémem** v části **Nastavení → Vzhled**. Nástroje a exporty budou designový systém používat dál.
:::

### Najdi další barvy

| Otevři | Co se stane |
|---|---|
| **Prozkoumat odstíny a harmonie** | Navrhne odstíny a příbuzné barvy. Stisknutím odstínu přidáš jen ten jeden. |
| **Najít odpovídající barvy** | Navrhne barvy, které ladí s primární, každou s volbou **+ Přidat**. |
| **Znovu sestavit celou paletu…** | Nahradí paletu novou z jedné barvy, až si změny prohlédneš. |

::: details Znovu sestav celou paletu
Stiskni **Náhled úplné obnovy**. Přehled spočítá role, barvy, křivky odstínů a tiskové zámky, které zůstanou, a ty, které se změní. **Použít přestavěnou paletu** změnu provede a **Zrušit** nechá všechno, jak bylo. **Zpět** obnoví celý systém.

V systému s barevnými variantami převezme novou barvu výchozí varianta. Ostatní si nechají své barvy, názvy, pořadí a nastavení. Když Lolly neumí upravit způsob, jakým systém varianty ukládá, karta uvede důvod a nic se nezmění.
:::

::: details Křivky odstínů, kontrast a nastavení tisku
- **Prozkoumat odstíny a harmonie.** Zvol **Výchozí barvu**, **Schéma** a 3 až 20 **Odstínů**. **Doladění** nastaví intenzitu a kontrast.
- **Najít odpovídající barvy.** Zvol Complementary, Adjacent, Triad, Tetrad nebo Analogous. Analogous přijme 2 až 5 **Akcentů** a **Úhel** od 10° do 45°.
- **Křivky odstínů.** Změň světlost, sytost a odstín napříč celou řadou.
- **Kontrast.** **Zámek kontrastu** upraví odstíny na cílové hodnoty APCA na pozadí, které vybereš. **Otočit odstín** pootočí celou řadu.
- **Tisk.** Pro primární barvu nech automatické složení, nebo nastav hodnoty CMYK či přímou barvu.

Odkaz na konkrétní část vytvoříš tak, že k `#/start?area=color&focus=` přidáš její klíč: `generate`, `curves`, `contrast`, `print` nebo `chart`.
:::

### Paleta a jednotlivé vzorky barev

Kliknutím na vzorek změníš jeho název, barvu, roli nebo tiskové barvy. **Graf barev** ukazuje paletu na kole. Tažením bodu barvu změníš, kliknutím do prázdného místa přidáš novou.

![Barevné kolo s bodem pro každou barvu palety a se šedými po straně](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Nastavení vzorku a tiskové barvy
- **Barva.** Použij posuvníky OKLCH, **Hex**, **HSL**, **RGB** nebo **CMYK**. CMYK tu jen převádí na barvu obrazovky.
- **Uloženo jako** určuje, jak se barva uloží: **LCH** (výchozí, zahrnuje i barvy se širokým gamutem), Hex, RGB nebo HSL.
- **Použít jako** dá vzorku roli. Dalším stisknutím role ji zrušíš.
- **Náhrady pro tisk** nastaví přesné hodnoty **CMYK** nebo **Přímou barvu**. Přímá barva má **Název**, například `PANTONE 186 C`, volitelný **Book** a **Povrchovou úpravu** pro fólii, slepotisk, hlubotisk, parciální lak, sametový povrch, výsek, rýhování nebo perforaci. Používají je exporty CMYK PDF a TIFF. Viz [Barevné profily](/info/exporting.html#colour-profiles) a [Přímé barvy jako procesní](/info/exporting.html#spot-inks-as-process).
- **V dalších prostorech** nastaví pro barevný prostor samostatnou hodnotu. Při exportu nahradí tvoje hodnota tu vypočítanou.
- **Gamut** v grafu barev ukazuje, kde končí zobrazitelný rozsah.
- **Smazání.** Barva, kterou přidáš, se odstraní. Vygenerovaný odstín nebo barva s rolí se jen skryje, takže nástroje, které ji používají, fungují dál.
:::

::: details Práce s mnoha vzorky
- **Výběr myší.** Stiskni **Vybrat**, nebo táhni obdélník po prázdném místě. Kliknutí s klávesou Shift vybere rozsah. Kliknutí s klávesou Cmd nebo Ctrl jeden vzorek přidá nebo odebere.
- **Výběr dotykem.** Podrž vzorek a pak klepni na další.
- **Výběr klávesnicí.** Šipky přecházejí mezi vzorky, Shift a šipka výběr rozšíří, mezerník ho přepne, Delete odstraní a Escape zruší. Cmd-A nebo Ctrl-A vybere všechny tvoje barvy.
- **Pořadí.** Táhni za úchyt, nebo na něj přejdi klávesnicí, stiskni mezerník, posuň vzorek šipkami a stiskni mezerník znovu. Escape přesun zruší.
- **Změna jedné hodnoty.** Stiskni `l`, `c` nebo `h` a pak použij šipky.

Lišta výběru nabízí **Přesunout do**, **Přiřadit roli**, **Stáhnout**, **Duplikovat**, **Kopírovat hodnoty** a **Smazat**. Hromadnou akci vrátí jedno Cmd-Z nebo Ctrl-Z.
:::

::: details Přechody
**Gradienty** vytvářejí přechody z palety. Každý má 2 až 8 zarážek a úhel. Zarážka používá vzorek, takže se přechod mění s ním. Barvy se prolínají v OKLCH.
:::

Paletu stáhneš nad vzorky jako designové tokeny, CSS, SCSS, GIMP nebo Adobe Swatch Exchange. Formáty porovnává část [Vezmi si paletu a písma kamkoli](/info/using.html#take-your-palette-and-fonts-anywhere).

<!--i:eti-type-->
## Písmo

1. Stiskni **Choose for Primary**. Primární písmo je pro základní text, tlačítka a nástroje.
2. Napiš název písma z Google Fonts a stiskni **Náhled**, nebo přetáhni vlastní soubor TTF, OTF či WOFF.
3. Stiskni **Použít tento řez**.

Nadpisy, kód a kurzíva používají primární písmo, dokud pro ně nevybereš vlastní.

![Čtyři karty písem v sekci Písmo: Primary, Headings, Code a Italic, každá s ukázkovým řádkem](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Před prvním požadavkem na Google se Lolly zeptá. Google dostane název písma a tvou IP adresu. Písmo pak zůstane na tomto zařízení a funguje offline.

::: details Písma na tomto zařízení
Panel **Písma** vypisuje každé písmo a jeho role. Tvoje jsou první, v části **V design systému**, a můžeš je smazat. Výchozí písma jsou ve sbaleném řádku. **Přidat řez** nainstaluje další.

**Načíst z Google** si tvou odpověď zapamatuje. **Zrušit** Googlu nic nepošle. Písma z Google mají otevřenou licenci: OFL, Apache nebo UFL. Písma, která přidáš, jsou součástí souboru designového systému.
:::

<!--i:eti-upload-->
## Importuj značku

Stiskni **Přidat z…**, vyber, co máš, a než cokoli použiješ, prohlédni si výsledek.

| Vyber | Co dostaneš |
|---|---|
| **Lolly soubor balení nebo návrhu** | Tokeny, barvy a z balíčku Lolly i písma a loga |
| **PDF** | Loga, barvy a písma z prezentace nebo manuálu |
| **Logo nebo snímek obrazovky** | Navrženou paletu |
| **Uložená webová stránka** | Barvy a názvy písem z HTML a CSS |
| **Soubor písma** | Písmo nainstalované v sekci **Písmo** |
| **Web** | Barvy, písma a loga z jedné stránky, v aplikaci nebo s rozšířením prohlížeče |
| **Organisation library** | Loga, PDF a písma z připojené knihovny |

Importované položky čekají v části **Panel**, dokud je nepřidáš. Soubor tokenů od někoho, koho neznáš, si před použitím přečti, protože kontrola skrytých pokynů může některé formulace přehlédnout.

::: details Typy souborů a limity
- **Balíček Lolly** (`.lolly`, nebo `.zip` z webových vydání před 1.0.7). Nainstaluje se v jednom kroku.
- **Designové tokeny** (`.json`). W3C DTCG nebo Tokens Studio, případně ZIP se sadami tokenů.
- **Penpot** (`.penpot`). Přinese své designové tokeny.
- **SVG.** Vyber z jeho barev. První se stane primární.
- **Paleta** (`.gpl` nebo `.ase`). Barvy z GIMPu a Adobe Swatch Exchange.
- **`DESIGN.md`.** Přinese své tokeny. Jeho text si můžeš nechat jako koncept dovednosti značky. Agenti a stránky značky ji uvidí, až v sekci **Dovednosti** stiskneš **Ponechat tuto dovednost**, a zůstane interní.
- **Složka stránky značky.** Každý soubor musí odpovídat souboru `brand.json` ve složce, jinak Lolly složku odmítne. Přidají se jen tokeny. Stránku značky z adresy Lolly nenačítá.
- **PDF.** Lolly čte loga a barvy z prvních 30 stránek. Hodnoty barev vytištěné jako text nečte. [Napiš je do sekce Barvy](/info/onboard-a-brand.html#colours).
- **Uložená webová stránka.** Jeden soubor HTML s jeho soubory CSS, nejvýš 20 souborů a 2 MB. Odkazované soubory se nestahují a skripty se nespouštějí.
- **Web.** Zobrazí se jen tam, kde Lolly umí stránku přečíst: v aplikaci, nebo v prohlížeči s rozšířením, které stránku otevře pod tvým přihlášením. Nic se nečte, dokud nestiskneš **Přečíst stránku**.

Popis tokenu, který čtenáře žádá, aby ignoroval pokyny, přisuzuje si oprávnění nebo chce spustit kód, se vynechá a import ukáže, kde byl. Kontrola čte řádek po řádku, takže jiná formulace může projít.
:::

::: details Soubor s vlastními slovy pro barvy
Některé soubory tokenů a `DESIGN.md` mají pro barvy vlastní slova, například main nebo accent. Lolly vypíše každé slovo s jeho barvou a navrženým použitím. Slovo přejmenuj, změň jeho použití, nebo ho odškrtni a zůstane obyčejnou pojmenovanou barvou. Návrhy vycházejí z krátkého seznamu slov, bez modelu AI.

**Instalovat s těmito rolemi** role přidá. **Instalovat bez rolí** nainstaluje soubor tak, jak je. Soubor, který už role má, se nainstaluje beze změny.

V terminálu návrhy ulož, uprav `result.mapping` v souboru JSON a pak ho importuj:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` přijme všechny návrhy.
:::

::: details Posuď předlohu
Logo, snímek obrazovky, web nebo uložená stránka otevře **Vyzkoušej tyto barvy** s ukázkou a **hlavní barvou**, kterou můžeš změnit. **Použít navržená nastavení** nahradí aktivní nastavení tokenů navrženou paletou. Tvoje písma a soubory v knihovně zůstanou. **Obnovit nastavení značky** vrátí původní nastavení.

**Paleta, podrobnosti zdroje a jednotlivé volby** ukazují, co Lolly našla. Názvy písem jsou návrhy. Písmo nainstaluj v sekci **Písmo**. Webová stránka předá styly ze svého kódu a rozšíření prohlížeče umí změřit styly přímo na stránce.

**Stáhnout designový kontext** uloží zjištění jako zprávu JSON s otiskem SHA-256 každého HTML nebo CSS, které dodáš. Zpráva neobsahuje text stránky a není to podepsaný Content Credential.
:::

### Najdi a porovnej vzhled

**Najít look** obsahuje tvoje uložené designové systémy a několik ukázek od Lolly. Klikni na look, prohlédni si náhled a pak stiskni **Použít tento look**.

![Dva looky, Sunroom a Orchard, vedle sebe](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Uložený systém se stane aktivním. Ukázka nahradí tvoje barvy a nastavení stylu. Loga a písma zůstanou a původní vzhled vrátí **Obnovit nastavení značky**.

::: details Hledání a porovnání looků
Hledej podle názvu, barevného štítku nebo písma. **Nejblíže současné paletě** řadí podle barev. **Porovnat looky** ukáže dva vedle sebe. K uloženému systému přidej **Hledat štítky** v části **Podrobnosti a designový kontext**.
:::

<!--i:eti-package-->
## Uchovej a přenes svůj designový systém

### Přenes značku mezi zařízeními

**Export** uloží jeden soubor `LollyBrand-….lolly` s tvými barvami, písmy, logy a nastavením. Na druhém zařízení ho přetáhni na Design System Setup, nebo použij **Přidat z…**. Účet nepotřebuješ. O předání značky jiné organizaci píšeme v části [Spolupráce s partnery](/info/partners.html).

### Obnov dřívější nastavení

Stiskni **Více**, zvol **Obnovit nastavení značky**, vyber datum a stiskni **Obnovit**. Lolly uchovává na tomto zařízení posledních 20 kontrolních bodů a tvoje současné nastavení nejdřív uloží. Soubory písem a obrázků se nemění.

### Zveřejni stránku značky

Stiskni **Více**, potom **Verze a publikování** a **Zveřejnit stránku značky**. Dostaneš složku s podklady pro média a se soubory pro agenty. Co se zveřejní a jak složku hostovat, ukazují [Stránky značky](/info/brand-page.html).

::: details Tokeny, písma pro Linux a neuložené změny
- **Tokeny (.json)** v nabídce **Více** uloží designové tokeny bez písem a log.
- **Fonty pro Linux (.rpm)** v nabídce **Více** vytvoří instalovatelný balíček písem, která jsou tvoje. U nahraného písma tě Lolly požádá o potvrzení, že ho smíš dál šířit.
- Úprava, kterou uděláš, když lišta ukazuje **Ukládání…**, přežije i nové načtení stránky. Změny, které se nestihly uložit, nabídne k obnovení karta.
- Z příkazového řádku přidáš značku pomocí [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Verze
Verze je trvalá pojmenovaná kopie designového systému na tomto zařízení. Nástroj nebo odkaz, který ji používá (`designv`), kreslí pořád totéž. Verzi nejde smazat a publikování nejde vzít zpět.

- **Jen publikovat** verzi uchová. Nástroje se dál řídí tvými nejnovějšími úpravami.
- **Publikovat a aktivovat** nastaví verzi pro nástroje i aplikaci.
- **Znovu sledovat nejnovější** vrátí nástroje k tvým nejnovějším úpravám.
- **Obnovit nejnovější z této verze** změní současné nastavení podle verze. Změnu vrátí **Zpět**.

Než začneš publikovat, Lolly vypíše jako první odebrané tokeny, protože nástroj, který některý používá, přijde o jeho hodnotu. Po první verzi otevřeš seznam na adrese `#/start?area=versions`.
:::

::: details Připoj agenta
**Připojit agenta** v části **Verze a publikování** obsahuje pro každou možnost text, který stačí vložit:

- **AGENTS.md v projektu.** Agent čte tvoje názvy a pravidla. Tato možnost nic nekreslí a nepotřebuje server.
- **Veřejný server Lolly.** Agent kreslí s Lolly Demo, ať máš otevřený kterýkoli systém. Klíč nepotřebuje a server má denní limit.
- **Tvoje instance.** Agent kreslí s designovými systémy, které jsou na instanci. Server čte servisní token z proměnné prostředí. Panel token nikdy neukáže.
:::

::: details Použij designový kontext mimo aplikaci
**Stáhnout designový kontext** uloží do jednoho souboru tokeny, výsledné barvy, názvy písem, ID assetů, záznamy o zdrojích a pravidla. Soubor neobsahuje písma a nedokazuje vlastnictví.

- `lolly system import` udělá ze souboru designový systém terminálu. Viz [Přines si svůj designový systém](/info/cli.html#bring-your-design-system).
- `lolly system check` podle souboru zkontroluje vstupy Lolly Design. Viz [Který designový systém příkaz používá](/info/cli-decks.html#which-design-system-a-command-uses).
- Klient MCP přečte stejné zadání z `lolly://design-context`. Viz [MCP server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokeny, zvuk, psaní a pravidla

### Tokeny

Sekce **Tokeny** vypisuje všechny pojmenované hodnoty: barvy, písma, loga, rohy, mezery a stíny. Nástroje je čtou podle názvu, takže jedna změna tady upraví každý nástroj.

::: details Co jde v sekci Tokeny změnit
- **Tvar a odsazení** obsahuje **Zaoblené rohy** (`shape.radius`) a **Rytmus rozmezí** (`space.base`). Změny se ukládají hned a můžeš je vrátit.
- **Barvy.** Lolly kontroluje dvojice, které nástroje používají společně, a označí **Slabý kontrast**. Stisknutím odkazu, například `{color.brand.spearmint}`, zkopíruješ jeho text.
- **Další tokeny** přidávají mezery, rozměry, tloušťku obrysu, krytí, otočení, čísla a stíny jako [designové tokeny](/info/design-tokens.html).
- **Stáhnout**, **Kopírovat CSS** a **Přidat z…** jsou nahoře v sekci.
- **Vzhled aplikace (pokročilé)** vypisuje hodnoty, které používají obrazovky samotné Lolly.
- **Prohlédnout každý token (pokročilé)** vyhledá a upraví kteroukoli uloženou hodnotu. Každou změnu si nejdřív prohlédneš.
:::

### Soubory

Přetáhni sem obrázky, zvuk, video a soubory Lottie, které tvoje značka používá. Objeví se v [Assetech](/info/using.html#assets-your-library) a v každém výběru assetů a zůstanou na tomto zařízení.

### Zvuk

Přehraj si **Klid**, **Vyrovnané** a **Jasný**, u jednoho stiskni **Vybrat** a pak **Uložit zvuk**. **Smíšené** dá každému použití vlastní zvuk.

::: details Použití, hlasy a hudební projekty
- **Použití.** Použití je místo, kde zvuk hraje. První tři jsou **Vysvětlit**, **Předvést** a **Přehrát**. **Přidat použití** vytvoří další. **Nastavit jako hlavní** určí výchozí.
- **Hudba, nebo namlouvání** přehraje použití s hlasem nebo bez něj.
- **Další melodie** vytvoří novou melodii se stejným nastavením.
- **Upravit v hudebním generátoru** otevře [generátor](/info/music-generator.html). **Uložit k tomuto použití** vrátí nastavení zpátky. Pokud někdo mezitím uloží zvuk v jiné kartě, zůstane jeho verze a tvoje úprava se vynechá.
- **Hlas** nastaví hlas, jeho rychlost a hlasitost hudby pod ním. **Poslechnout hlas s hudbou** přehraje obojí. **Více** obsahuje poznámky k výslovnosti a ztlumení hudby, když hlas mluví.
- **Poznámky a znělka** obsahují pevný začátek nebo konec jako samostatný zvukový soubor. Vlož ho do své sekvence, protože generovaná hudba znělku nikdy neobsahuje.
- **Podrobnosti** popisují charakter zvuku. **Zaznamenat poslechové posouzení** uloží jméno, datum a poznámky k této verzi. Po jakékoli změně je zvuk zase koncept. Posouzení neplatí pro melodie vytvořené později.
- **Vytvořit hudební projekt** založí projekt z použití. **Nová melodie** zvuk zachová. Když změníš nastavení, zvol před uložením nebo stažením **Vrátit zvuk zpět**, nebo **Ponechat jako vlastní**.
- **Sdílení.** Odkaz ke sdílení obsahuje jen nastavení hudby. Poznámky zůstávají v projektu. Pokud budeš později potřebovat přesně tentýž zvuk, nech si vykreslenou nahrávku.
:::

### Psaní

Vypiš slova, kterým se vyhnout, a čím je nahradit, jména s pevně danými velkými písmeny, délku nejdelší věty a několik příkladů. Když někdo vyplňuje nástroj, ukáže Lolly pod vstupem návrh. Návrhy nikdy nezastaví export.

::: details Možnosti psaní
Když slovo náhradu nemá, nech pole **Použít** prázdné. Několik nežádoucích slov odděl čárkami. **Důvod** přidá poznámku. V Batch jsou stejné návrhy jako varování v části **Exceptions**. Ukázku stylu psaní najdeš v Lolly Demo.

`lolly system voice` [zkontroluje text v terminálu](/info/brand-skills.html#check-text-against-the-voice). Formát souboru popisují [Designové tokeny](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
:::

### Pravidla

Stiskni **Přidat pravidlo**, zvol barvy, písma, pevnou grafiku nebo délku textu a označ pravidlo jako **Povinné** nebo **Advisory**. **Vykreslit a zkontrolovat příklady** vyzkouší tvoje pravidla na plakátu, dvou snímcích a grafu.

::: details Jak se pravidla kontrolují
- **Pravidla, která přidáš tady**, omezují opakovaně použitelný plakát a kontrolují obrázky příkladů. Žádný jiný nástroj nemění. **Schválit a uložit** zaznamená tvoje vlastní schválení na tomto zařízení.
- **Pravidla v souboru tokenů**, například dvojice barev, tloušťka textu, zarovnání nebo logo pro každé pozadí, mají označení **Zkontrolováno v Designu**. Lolly Design je kontroluje v části [Před exportem](/info/design.html#before-you-export) a `lolly check` kontroluje uložený dokument. **Nezkontrolováno** označuje pravidlo, které toto sestavení zkontrolovat neumí.
- **Kinds of communication** vypisuje druhy sdělení ze souboru tokenů s jejich vlastními pravidly, například s větou, která se musí objevit. Viz [Jedna značka, několik druhů komunikace](/info/kinds-of-communication.html).
- **Příklady.** **Vyzkoušej vlastní text** změní slova. **Zobrazit kontroly a zdroje** a **Stáhnout zprávu o kontrole** ukážou, co se měřilo. **Vytvořit opakovaně použitelný plakát** uloží `.lolly` s pevným rozvržením. Kontrola nic nepublikuje.
- **Lolly Demo** má čtyři pravidla. Povinné je nepsat nadpisy velkými písmeny. Doporučené jsou text zarovnaný vlevo, loga zvolená podle světlého a tmavého pozadí a přerušované čáry jen u ploch pro přetažení souborů.
:::

### Dovednosti

[Dovednosti značky](/info/brand-skills.html) jsou psané standardy tvé značky pro lidi a agenty AI. Vyber dovednost ke čtení a pak stiskni **Stáhnout dovednost (.zip)**, nebo **Kopírovat jako jeden soubor**.

::: details Stav, pokrytí a základní dovednost
Každá dovednost má stav (**Koncept** nebo **Schváleno**), nastavení veřejná či interní a revizi. **Pokrytí** porovnává dovednost s tvými tokeny: co Lolly kontroluje, co je v rozporu, co souhlasí a co je jen doporučení. Designový systém bez dovedností má základní dovednost, kterou Lolly sepíše z jeho tokenů a pravidel. Dovednosti tu čteš a upravuješ je v jejich vlastních souborech.
:::

::: details Odkazy na jednotlivé sekce
K `#/start?area=` přidej klíč, například `#/start?area=color`.

- Nástěnka: `overview`
- Barvy: `color`
- Písmo: `type`
- Loga: `logos`
- Tokeny: `tokens`
- Soubory: `catalogue`
- Zvuk: `sound`
- Psaní: `voice`
- Pravidla: `usage`
- Dovednosti: `skills`

Klíče jsou trvalé a neznámý klíč otevře Nástěnku. `#/start?source=` otevře jeden zdroj v nabídce **Přidat z…**: `file`, `pdf`, `image`, `font`, `url` nebo `page`.
:::

::: details Nástěnka, lišta a startovní položky
- **Nástěnka** ukazuje počet barev, písem, log, tokenů a souborů, vždy s odkazem na příslušnou sekci.
- **Název.** Název upravíš v liště. Enter ho uloží a Escape úpravu zruší. Stejný název má i exportovaný soubor.
- **Udělej si to po svém** je v liště, když používáš designový systém dodaný s aplikací. Nabídka obsahuje **Najít look**, **Přidat z…** a **Vyber barvu**.
- **Startovní** označuje hodnotu, která přišla s aplikací a nikdo si ji nevybral. Startovní hodnoty se nepočítají mezi tvoje barvy.
- **Klávesnice.** Tab vstoupí do seznamu sekcí jednou. Mezi sekcemi přecházejí šipky, Home a End.
- **Telefon.** Sekce jsou dole na obrazovce a **Přidat z…** je v nabídce **Více**.
:::

<!--i:eti-layers-->
## Spravuj své designové systémy

Otevři **Nastavení → Předvolby → Designové systémy** a přepni, přidej nebo odstraň systém. Na jednom zařízení je vždy aktivní jeden designový systém.

| Designový systém | Co s ním můžeš dělat |
|---|---|
| Tvůj vlastní | Měnit cokoli. |
| Dodaný, například Lolly Demo | Upravovat kopii. Originál zůstane v seznamu. |
| **Spravováno** instancí nebo aplikací | Používat a stahovat. Pokud chceš něco změnit, stiskni **Udělejte úpravnou kopii**. |

::: details Kopie, obnovení a původ systému
- **Kopie** má název originálu s přidaným slovem „copy“. **Obnovit na originál** zahodí změny v kopii a vrátí tě k originálu. Pokud si chceš změny nechat, kopii nejdřív exportuj. Uložená práce a nahrané soubory zůstanou.
- **Prázdný výchozí systém** kopii nemá. První změnou založíš vlastní designový systém a Lolly se zeptá na jeho název.
- **Zdroj katalogu** ukazuje, kdo systém dodává, jeho asset s tokeny a jeho verzi nebo kontrolní součet. Popisek zní **Součást této aplikace** nebo **Z této instance**.
- **Sestavení s jednou pevnou značkou** se otevře na stránce **Tato značka je nastavená**, kde si můžeš přečíst tokeny a pravidla.
- Co nahradí tvůj vlastní systém, ukazuje [Lolly Demo v praxi](/info/lolly-demo-in-use.html#switch-to-your-own).
:::

::: details Odstranění designového systému
V nabídce systému zvol **Odstranit**. Dialog ukáže, který systém bude aktivní potom. Uložená práce, nahrané soubory a soubory, které používá jiný systém, zůstanou.

Odstraněním se dodaný systém jen skryje. **Bring back** ho znovu zobrazí. Odstranění kopie neodstraní originál. Odstranění systému z instance ukončí jen spojení této kopie.
:::

::: details Změna designového systému, který dodává server
Systém na serveru mění správce. Pokud má tvoje role v Lolly Work oprávnění `brand.edit`, nabízí spravovaný systém také **Edit for** pro danou instanci a **Odeslat komu** ve **Verzích** pošle změny zpět. Odesílají se barvy, barevné varianty, role barev a adresa stránky značky. Postup popisuje [Uprav tuto instanci ze studia](/info/work-design-system-administration.html#edit-this-instance-from-the-studio).

Provozovatelé si mohou přečíst [Odebrání designového systému z katalogu](/info/configuration.html#removing-a-catalogue-design-system) a [Dodané a místní designové systémy](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Kam dál

- [Barevné varianty](/info/colourways.html): několik hlavních barev v jednom designovém systému.
- [Architektury značek](/info/brand-architectures.html): divize, produkty a klienti.
- [Stránky značky](/info/brand-page.html): podklady pro média na jedné adrese.
- [Designové tokeny](/info/design-tokens.html): formát souboru.
