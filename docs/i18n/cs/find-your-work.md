# Najdi a obnov svou práci

Lolly uchovává tvou práci v prohlížeči nebo aplikaci, kde vznikla. Najdi svůj případ v tabulce:

| Co se stalo | Kde hledat |
|---|---|
| Stisk **Uložit jako** nebo **Uložit** | [**Projekty**](#find-something-you-saved) |
| Stisk **Stáhnout** | [Složka stažených souborů](#find-a-file-you-downloaded) a **Assety** |
| Bez uložení, v [nástroji, který ukládá průběžně](#which-tools-save-as-you-work) | **Projekty** a [**Historie**](#go-back-to-an-earlier-version) |
| Bez uložení, v jiném nástroji | Karta, ve které práce vznikla, dokud ji nezavřeš |
| Smazání v aplikaci | [**Koš**](#get-back-something-you-deleted), po dobu 30 dní |

::: figure find-your-work-places
Kde Lolly uchovává tvou práci
:::

Se zapnutým [Sync](/info/sync.html) máš svou práci i na ostatních zařízeních.

::: details Najdi sdílenou práci v Lolly Work (volitelné)
Přihlas se do Lolly své organizace a podívej se do **Projekty → Týmové projekty**. Uvidíš tam relace, ke kterým máš přístup, na kterémkoli zařízení. Osobní práci přihlášení nevrátí.

Při [spolupráci přes Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) počkej před odchodem na **Saved to work**. Pokud sdílený projekt chybí, ověř, že máš otevřený správný pracovní prostor, a pak se na přístup zeptej jeho provozovatele. Vymazání dat prohlížeče neodstraní kopii na serveru organizace.
:::

<!--i:eti-search-->
## Najdi něco, co jsi uložil

1. Stiskni **Domů** vlevo nahoře v nástroji.
2. Otevři kartu **Projekty**, na telefonu ikonu složky.
3. Otevři složku projektu, nebo piš do vyhledávací lišty dole na obrazovce.

Položka má název souboru, který jí dáš, a když žádný nezadáš, název svého nástroje. Otevřením položky se vrátí všechna nastavení.

Pokud položku nemůžeš najít:

- Podívej se do [Koše](#get-back-something-you-deleted).
- Hledání ve složce zahrnuje tuto složku a její podsložky. Zbytek prohledáš volbou **Hledat ve všech projektech**.
- Jiný prohlížeč, anonymní okno nebo jiné zařízení začíná prázdné. Použij [Sync](/info/sync.html) nebo [práci přenes](#move-your-work-to-another-device).
- Zkontroluj, který účet a pracovní prostor máš otevřený.

::: details Práce s Projekty

- **Složky.** Relace dávej do složek a složky do složek. Přetáhni dlaždici na složku, nebo zvol **Přesunout do…**. Zpráva pak nabídne **Zpět**.
- **Možnosti zobrazení**, tlačítko s posuvníky vpravo nahoře, nabízejí **Mřížka**, **Karta** a **Seznam**. Řadit můžeš podle názvu, data přidání, poslední změny, velikosti a ve složce i podle nástroje.
- **Nový prvek** otevře výběr. Pokud chceš začít z uložené šablony, zvol **Šablony**.
- **Vybrat několik** na počítači: zaškrtni dlaždice, táhni kolem nich rámeček nebo klikni s klávesou Shift. Pak zvol **Vykreslit výběr**, **Přesunout do…**, **Nová složka** nebo **Smazat**.
- **Upravit společně** otevře dvě až osm relací vedle sebe. **Upravit jako tabulku** otevře libovolný výběr jako řádky v tabulce Batch.
- **Vykreslit složku** exportuje všechny relace ve složce a jejích podsložkách jako jeden `.zip`.
- **Nabídka dlaždice** obsahuje **Odkaz ke sdílení**, **Přejmenovat**, **Duplikovat** a **Přesunout do…**. Klikni na dlaždici pravým tlačítkem, nebo na telefonu stiskni **•••**. Odkaz neobsahuje obrázky z tvého zařízení. Viz [Sdílení práce](/info/using.html#sharing-your-work).
- **Zobrazit relace** ukáže jen práci z některých nástrojů. Nástroje nejdřív zaškrtni v galerii.

![Možnosti zobrazení v Projektech](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Pokud jsi zavřel kartu nebo opustil nástroj

- **Zavřená karta.** Neuložená práce je pryč, kromě [nástrojů, které ukládají průběžně](#which-tools-save-as-you-work). Takovou práci otevři z **Projektů**.
- **Znovu načtená stránka.** Tvoje nastavení se vrátí. V nástroji, který neukládá průběžně, se ztratí obrázky a soubory z tvého zařízení i jednořádkový text delší než 150 znaků.
- **Stisknuté Domů nebo tlačítko zpět v aplikaci.** Lolly se zeptá na neuložené úpravy. **Save & leave** je uloží a **Přesto odejít** je zahodí.

::: warning Při zavření karty se nikdo neptá
Zavření karty, nové načtení stránky a tlačítko Zpět v prohlížeči se nikdy neptají. Než nástroj opustíš, stiskni **Uložit jako**, nebo **Uložit** v panelu exportu.
:::

**Pokud jde o omyl a Přesto odejít zahodilo, co chceš zpátky**, otevři stránku **Historie**, najdi úpravy v části **Změny** a stiskni **Otevřít jako kopii**. Historie uchovává zahozené úpravy 30 dní, jen v nástrojích, které ukládají průběžně.

::: details Které nástroje ukládají průběžně
Ve webové aplikaci ukládá průběžně každý nástroj, který vytváří dokument, například Lolly Design, Lolly Chart, Text a QR Code. První změna přidá práci do **Projektů**.

Průběžně neukládají:

- nástroje, které pracují se souborem, který přineseš, například Redact nebo Sign. Kopii takového souboru Lolly nikdy neuchovává.
- nástroje, které nahrávají, například Record a Lolly Screen Capture
- nástroj, ve kterém není co měnit, například Countdown
- desktopové a mobilní aplikace
- jakýkoli nástroj, když v něm pracuješ živě s někým dalším

Když nástroj znovu otevřeš z domovské obrazovky, začneš novou práci. Tu dřívější otevři z **Projektů**.

**3D a Lolly Darkroom** neuchovávají soubor, který do nich načteš, například 3D model nebo LUT. Originál si nech, protože o něj nástroj znovu požádá.

**Se zapnutým Sync** se práce přenese na tvoje další zařízení. Její dřívější verze zůstanou na zařízení, kde vznikly.

**Ve dvou kartách** zůstane poslední uložení. Ta druhá práce je v Historii v části **Chráněné koncepty** s volbou **Otevřít koncept jako kopii**.
:::

::: details Kdy musíš ukládat ručně
Co si uchovat, uvádí poznámka vedle ovládacích prvků.

- **Nástroj, který pracuje s tvým souborem:** ulož nastavení a nech si původní soubor.
- **Nahrávací nástroj nebo utilita bez Uložit:** výsledek ulož nebo stáhni, než odejdeš.
- **Soukromá spolupráce, ke které se připojíš:** máš dočasnou kopii. Než relace skončí, ulož si vlastní. Dokument a jeho historie zůstávají u toho, kdo tě pozval.
:::

<!--i:eti-download-->
## Najdi stažený soubor

Podívej se do seznamu stažených souborů v prohlížeči. Kam prohlížeč soubor uložil, Lolly neví.

Pokud se žádný soubor neobjevil, stiskni pod **Stáhnout** volbu **Zopakovat stažení**, ještě než nástroj opustíš. V Chromu, Edgi a dalších prohlížečích založených na Chromiu můžeš přes **Uložit soubor…** vybrat složku.

Lolly si také nechává:

- **Kopii souboru** v **Assetech** v části **Tvoje nahrané soubory**. U videa nebo souboru nad 50 MB se nejdřív zeptá a ZIP se nekopíruje. Kopie vypneš volbou **Ukládat mé výstupy do mé knihovny** v části **Nastavení → Předvolby → Tvoje rendery**.
- **Nastavení posledních 24 stažení** v části **Nedávné exporty** v **Projektech**. Obrázky a soubory z tvého zařízení v nich nejsou.

::: details V desktopových a mobilních aplikacích

- **Počítač:** soubory jdou do složky **Lolly** ve složce se staženými soubory. Stiskni **Zobrazit ve složce** pod **Stáhnout**, nebo zvol **Open Exports Folder** v nabídce **Window** nebo **Exporty**. Druhý soubor se stejným názvem se uloží jako „name (1)“.
- **iPhone a iPad:** obrázky a videa jdou do **Fotek**. Každý soubor je také v aplikaci **Soubory**, ve složce **Lolly**. Lolly může do Fotek přidávat, ale tvou knihovnu číst nemůže. U ostatních souborů nebo bez povolení se otevře nabídka sdílení. Povolení změníš na zařízení v části **Nastavení → Aplikace → Lolly → Fotky**.
- **Android:** otevře se nabídka sdílení. Vyber, kam má soubor jít.

Na iPhone, iPad a Android nový soubor nahradí dřívější soubor se stejným názvem.
:::

<!--i:eti-history-->
## Vrať se k dřívější verzi

V [nástrojích, které ukládají průběžně](#which-tools-save-as-you-work):

1. Stiskni **Historie**, tlačítko s hodinami vedle **Zpět** a **Znovu**. Na telefonu nejdřív stiskni **•••**.
2. Najdi verzi podle data a času.
3. Stiskni **Otevřít jako kopii**. Kopie bude v **Projektech** a otevřená práce se nezmění.

Pokud si chceš verzi nechat, stiskni **Name version**, napiš název a stiskni **Keep milestone**.

V každém nástroji se přes **Zpět** vrátíš až o 100 posledních změn, dokud nástroj neopustíš nebo stránku nenačteš znovu. Se zapnutým Sync vrátí [**Obnovit dřívější kopii**](/info/sync.html#how-sync-keeps-your-work-safe) vše na zařízení do stavu z dřívějšího dne.

::: details Panel Historie a stránka Historie
**Panel.** V Lolly Design je **Historie** v horní liště. V nástrojích bez **Zpět** je vedle **Domů**.

- Řádky **Automatický kontrolní bod** vznikají při práci. Řádky **Uložená verze** odpovídají chvílím, kdy došlo k uložení.
- **Chráněné koncepty** obsahují nejnovější úpravy mezi kontrolními body.
- **Lolly Compare** a **Zkontrolovat assety** ti pomohou vybrat verzi.
- **Celá historie na tomto zařízení** ukáže všechnu tvou práci.

**Stránka.** Ve webové aplikaci stiskni tlačítko s hodinami vpravo nahoře na domovské obrazovce, nebo otevři `#/history`.

- **Nedávné** obsahuje tvou práci s volbou **Pokračovat**.
- **Změny** obsahují kontrolní body, stažení a výsledky z Lolly Convert. Stažení má volbu **Reopen settings**.
- **Milestones** obsahuje pojmenované verze.

V desktopových a mobilních aplikacích otevře tlačítko s hodinami **Tvá nedávná práce** s posledními uloženými relacemi a exporty.

**Jak dlouho se verze uchovávají.** Lolly si nechává jeden automatický kontrolní bod za minutu za poslední hodinu, jeden za hodinu za poslední den, jeden za den po 30 dní a pak jeden za týden. Uložené a pojmenované verze zůstávají všechny. Smazání práce přesune její verze do **Koše**.

Když se Historie zaplní, Lolly nejdřív odstraní nejstarší automatické kontrolní body práce, která se 30 dní neotevřela. Uložení se i tak zachová jako aktuální práce, a pokud ho Historie nemohla uchovat jako verzi, uvede to v poznámce.
:::

<!--i:eti-folder-move-->
## Přenes svou práci na jiné zařízení

| Co chceš | Co použít |
|---|---|
| Mít na všech zařízeních totéž | [Sync](/info/sync.html) |
| Přenést vše jednorázově | **Exportovat moje data**, viz níže |
| Poslat jeden návrh nebo projekt | [Soubor .lolly](/info/using.html#the-lolly-file) |

1. Na starém zařízení otevři **Nastavení → Předvolby → Úložiště** a v části **Přesunout na jiné zařízení** stiskni **Exportovat moje data**. Dostaneš jeden soubor `.zip`.
2. Zkopíruj soubor do nového zařízení.
3. Na novém zařízení stiskni na stejném místě **Importovat data…**, vyber soubor a stiskni **Import**.

Import nic nemaže. Pokud mají položku obě zařízení, zůstane ta později uložená. Tvoje údaje na novém zařízení zůstanou a prázdné se doplní.

::: details Co obsahuje soubor zálohy

- **V souboru je:** tvůj profil, složky, Koš, šablony a oblíbené; uložené relace; nahrané obrázky, písma a loga; kopie stažených souborů; designové systémy; předvolby; výsledky z Lolly Convert a historie verzí z webové aplikace.
- **V souboru není:** přihlášení, klíče, přístupová fráze pro Sync, seznam nedávných stažení, soubory stažené pro offline a modely AI.
- **Historie verzí** je jen v tomto souboru, ne v Sync ani v souboru `.lolly`. Když je historie příliš velká, nejstarší automatické kontrolní body se vynechají a export ukáže kolik.
- **Kopie Sync** se přes **Importovat data…** otevře také. Zašifrovaná kopie potřebuje tvou přístupovou frázi.
- **Export my data & render everything** přidá druhý ZIP, ve kterém je každá uložená relace jako hotový soubor.
- **Terminálová aplikace** má vlastní formát zálohy, který ostatní aplikace nepřečtou.

Celý formát popisuje [Přenos dat](/info/data-transfer.html).
:::

<!--i:eti-globe-->
## Pokud vymažeš data prohlížeče

::: warning Vymazání dat tohoto webu odstraní tvou práci
Lolly ji neumí vrátit. Nejdřív stiskni **Exportovat moje data** v části **Nastavení → Předvolby → Úložiště** a soubor si ulož jinam.
:::

Přijdeš o uloženou práci, obrázky, písma, designové systémy, historii verzí a soubory stažené pro offline. Zůstanou ti stažené soubory, soubor z **Exportovat moje data**, kopie [Sync](/info/sync.html) a tebou sdílené odkazy.

![Úložiště v Nastavení na telefonu](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Vymazat všechna moje data** dole v části Úložiště tě požádá o napsání slova a vypne Sync. Potom z prohlížeče odstraní totéž a k tomu tvůj profil, nastavení, Koš, výsledky z Lolly Convert a modely AI.

**Když dochází místo**, může prohlížeč úložiště Lolly vymazat sám. Pokud ho chceš požádat, aby tvou práci zachoval, otevři **Nastavení → Předvolby → Dostupné offline** a stiskni **Chránit stažené soubory**. Když tam uvidíš **Protected**, prohlížeč souhlasil. Když ne, měj po ruce čerstvý export.

Vymazání webového prohlížeče se desktopových a mobilních aplikací netýká. Tlačítka, která uvolní místo, najdeš v [Nastavení](/info/dashboard.html#storage).

::: details Kde desktopové a mobilní aplikace uchovávají uložené relace
Každá uložená relace má jeden soubor ve složce `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` nebo stejná cesta pod `$XDG_DATA_HOME`
- iPhone, iPad a Android: vlastní úložiště aplikace, které aplikace Soubory nezobrazuje

Obrázky relací jsou v `saved-state/previews/`. Nahrané obrázky a designové systémy jsou v interním úložišti aplikace. Terminálová aplikace a příkazový řádek [čtou stejnou složku](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Vrať si něco, co jsi smazal

Ve zprávě, která se objeví po smazání, stiskni **Zpět**. Později, do 30 dní:

1. Otevři **Koš** v **Projektech**, v části **Assety → Tvoje nahrané soubory** nebo v části **Nastavení → Předvolby → Úložiště**.
2. Vedle položky stiskni **Obnovit**. Vrátí se do své složky.

Do Koše jdou uložené relace, složky, nahrané soubory a písma a relace si v něm nechá historii verzí. **Smazat natrvalo** a **Vyprázdnit koš** odstraní položky nadobro.

::: warning Něco se smaže hned
Designový systém, logo ani profilová fotka do Koše nejdou. Hned mažou také příkazový řádek a terminálová aplikace.
:::

Co v Koši není, může vrátit soubor z **Exportovat moje data** nebo **Obnovit dřívější kopii** v Sync.
