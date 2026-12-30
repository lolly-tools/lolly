# Rozšíření prohlížeče

Webová stránka nemůže číst pixely jiného webu. V prohlížeči založeném na Chromium (Chrome, Edge, Brave, Arc nebo Opera, od verze Chrome 111) umožňuje bezplatné rozšíření **Lolly URL Screenshot** webové aplikaci Lolly pořizovat snímky stránek stejným způsobem jako desktopová aplikace. S nainstalovaným rozšířením:

- **[Lolly URL Screenshot](/t/url-shot)** uloží stránku, kterou jsi sestavil, jako soubor;
- webová adresa vložená do pole pro obrázek se může změnit na snímek dané stránky pomocí **Screenshot this page**;
- zdroj **Website** v [Lolly Design System Setup](/info/brand-studio.html) může přečíst jednu stránku jako základ designového systému.

Každý požadavek schvaluješ a desktopová aplikace stejné úlohy zvládne bez rozšíření.

<!--i:eti-checklist-->
## Než začneš instalovat

I bez rozšíření se **Lolly URL Screenshot** otevře a záběr si v něm připravíš. Co chybí, vysvětluje poznámka nad ovládacími prvky nástroje.

![Poznámka nástroje URL Screenshot nabízející rozšíření, která se zobrazí, když zachycení do souboru nemá hostitelské prostředí, kde by mohlo běžet](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Všechny ovládací prvky fungují bez rozšíření: cílová URL, hloubka posunu stránky, prodleva na ustálení, odsazení ořezu i přebarvení. Rozšíření potřebuje jen samotné zachycení.

![Ovládací prvky Lolly URL Screenshot s cílovou URL, hloubkou posunu stránky, prodlevou na ustálení a odsazením ořezu, všechny použitelné ještě před instalací rozšíření](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Instalace

**Načti si ho sám (pro vývojáře).** Zdrojový kód rozšíření je v repozitáři v `shells/chrome-extension/`. Balicí krok z této složky sestaví produkční balíček. Ten funguje s Lolly na `https://lolly.tools` a na každé [adrese pracovního prostoru, kterou přidáš](#use-the-extension-with-your-own-lolly).

1. Spusť `pnpm run pack:chrome-extension`. Vytvoří balíček v `dist/chrome-extension/`.
2. Otevři `chrome://extensions`.
3. Zapni **Developer mode** (vpravo nahoře).
4. Klikni na **Load unpacked** a vyber složku `dist/chrome-extension/`.
5. Znovu načti kartu Lolly. Lolly zjistí přítomnost rozšíření při načtení stránky a výzva „Get the extension“ zmizí. **Lolly URL Screenshot** (v Utilities) pak může ukládat snímky do souboru a funguje v režimu Lolly Batch.

::: details Pro místní vývojový server nebo zdrojovou složku
Pro místní vývojový server spusť `pnpm run pack:chrome-extension:dev` a místo toho načti `dist/chrome-extension-dev`. Tento balíček přijímá také `http://localhost:5173` a v názvu má **Development**.

Pro snímky PNG stačí načíst samotnou složku `shells/chrome-extension/`. Tato složka neobsahuje procházení stránky, které se přidává až při balení. SVG vytvořené z ní obsahuje snímek obrazovky, ne tvary.
:::

<!--i:eti-link-->
## Používej rozšíření s vlastní Lolly

Pokud tvoje organizace provozuje vlastní Lolly, například `https://brand.example.com`, přidej tuto adresu jednou. Potřebuješ rozšíření ve verzi 0.6.0 nebo novější.

1. Otevři Lolly své organizace na kartě prohlížeče.
2. Na liště prohlížeče klikni na tlačítko **Lolly URL Screenshot**. Otevře se stránka **Lolly workspaces** s vyplněnou adresou.
3. Stiskni **Add workspace**. Chrome se zeptá, zda smí rozšíření k tomuto webu přistupovat. Zvol **Allow**.
4. Načti kartu s Lolly znovu.

Adresa platí přesně: `https://brand.example.com` nezahrnuje subdoménu ani jiný port. Použij adresu `https://`. Prosté `http://` funguje jen pro server na tvém vlastním počítači, například `http://localhost:8787`.

Přidáním adresy dovolíš tomuto webu žádat. Každý požadavek stále otevře schvalovací okno a stále potřebuje vlastní **Approve once**. Pokud chceš, aby adresa žádat přestala, stiskni na stejné stránce **Odstranit**. Rozšíření tím zároveň ztratí přístup k danému webu.

<!--i:eti-user-check-->
## Co se stane, když Lolly požádá

![Karta Lolly požádá o jednu stránku a v okně schválení rozšíření stiskneš Approve once. Otevře se karta na pozadí, přečte stránku a zavře se. Pak karta Lolly dostane výsledek.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly požádá.** Díky malému skriptu Lolly rozšíření pozná, takže zachycení nebo čtení stránky může začít bez dalšího nastavování.
2. **Ty schválíš.** Rozšíření otevře vlastní okno **Approve page request**. Ukáže web, který žádá, zda chce snímek obrazovky, nebo obsah stránky, a adresu stránky. Nic se nečte, dokud nestiskneš **Approve once**. **Cancel** nebo zavření okna požadavek ukončí.
3. **Chrome se zeptá jednou pro každý web.** Když poprvé schválíš požadavek pro některý web, zeptá se i Chrome, zda k němu rozšíření smí přistupovat. Povolený přístup si Chrome nechá, ale každý další požadavek dál potřebuje vlastní **Approve once**.
4. **Stránka se přečte na kartě na pozadí.** Rozšíření otevře cílovou stránku na kartě na pozadí, zachytí ji přes DevTools Protocol (stejným `Page.captureScreenshot`, jaké používá desktopová aplikace), kartu zavře a výsledek předá kartě Lolly, která o něj požádala.

::: details Jak funguje zachycení do SVG
U **SVG** rozšíření stránku projde a obrazovku nefotí. Skript zabalený s rozšířením přečte na kartě na pozadí rozvržení stránky a převede ho na tvary a text v obrysech. Soubor zůstane ostrý v každé velikosti a každá část upravitelná. Obrázky na stránce zůstanou obrázky. Všechno, co stránka kreslí pomocí plátna, videa nebo efektu, který SVG neumí vyjádřit, se zkopíruje ze snímku obrazovky pořízeného ve stejný okamžik. Lolly výsledek s tímto snímkem porovná. Když se liší příliš, obsahuje SVG místo toho snímek obrazovky.

Aby rozšíření převedlo text na obrysy v původním písmu stránky, předá Lolly soubory písem, které stránka načetla. Chrome neuchovává bajty písma tam, kde je rozšíření může přečíst, takže rozšíření požádá stránku o každé písmo znovu. Tvůj prohlížeč obvykle odpoví ze své mezipaměti a na tento požadavek stále platí vlastní bezpečnostní politika stránky.
:::

Schválení platí pro jeden požadavek a vyprší po 30 sekundách. Najednou může čekat nebo běžet jen jeden požadavek a schválený požadavek se zastaví po 55 sekundách. Pokud se stránka Lolly zavře nebo změní, nebo cílová stránka přejde na jiný web, požadavek se zruší.

::: warning Zachycení používá tvou relaci prohlížeče
Stránka se načítá s tvou relací prohlížeče, takže stránka, ke které jsi přihlášený, může ve výsledku zobrazit soukromé informace.
:::

Zachycení běží ve tvém prohlížeči ve tvé síti, takže `localhost` i interní weby fungují. Snímek se nikam nenahrává. Jediný síťový provoz tvoří načtení požadované stránky tvým prohlížečem a u SVG také druhé načtení souborů písem této stránky.

Během zachycení se na dočasné kartě může krátce objevit banner *„…started debugging this browser“*. Banner pochází z DevTools Protocol a po dokončení snímku zmizí.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Čtení webu pro Lolly Design System Setup

Zdroj **Website** v Lolly Design System Setup založí designový systém z webu, který už máš. V prohlížeči Chromium stránku přečte rozšíření. V desktopové aplikaci stránku načte sama aplikace. V prohlížeči bez rozšíření se karta Website nenabízí.

- **Jedna adresa, jedna stránka.** Po tvém schválení rozšíření otevře stránku na stejném druhu karty na pozadí, přečte vykreslené značkování, text stylů a několik obrázků ikon a log, pak kartu zavře. Rozšíření nesleduje odkazy ani neprochází web.
- **Styly hostované jinde** (na CDN nebo ve službě písem) se načtou také, protože obsahují barvy a písma stránky. Požadavky na jiný origin se odesílají bez tvých cookies. Požadavky na stejný origin používají tvé cookies stejně jako stránka.
- **Všechno má limit**, jak počet stylů a obrázků, tak počet bajtů, takže škodlivá nebo částečně nefunkční stránka vrátí neúplné podklady místo toho, aby se zpracování zaseklo.
- **Parsování probíhá na tvém zařízení.** Bajty jdou přímo zpět na kartu Lolly, která o ně požádala a která je převede na barvy, písma a loga.

Vložení adresy jen vyplní pole. Nic se nečte, dokud nespustíš čtení a nestiskneš **Approve once**.

<!--i:eti-lock-->
## Oprávnění

Soubor `manifest.json` rozšíření uvádí čtyři oprávnění a k tomu přístup k webům, o který se žádá vždy pro jeden web. Nastavuje `minimum_chrome_version: 111` a současná verze je 0.6.0.

| Oprávnění | K čemu slouží | Kdy se uděluje |
|---|---|---|
| `debugger` | Ovládá kartu na pozadí přes DevTools Protocol, který pořídí snímek obrazovky a u SVG projde stránku. | Při instalaci |
| `tabs` | Otevře dočasnou kartu na pozadí a pak ji zavře a kontroluje, že se od tvého schválení nezměnila stránka Lolly ani cílová stránka. | Při instalaci |
| `scripting` | Spouští čtečku jedné stránky uvnitř webu, který zadáš jako zdroj Website, a dovoluje rozšíření odpovídat Lolly na adresách pracovních prostorů, které přidáš. | Při instalaci |
| `storage` | Zapisuje si ID karty, kterou otevřelo, jen do úložiště relace, aby se karta zavřela, i když prohlížeč rozšíření uprostřed čtení pozastaví. Vymaže se při příštím spuštění. Uchovává také adresy pracovních prostorů, které přidáš, jen na tomto zařízení. | Při instalaci |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Přístup k webům, který se při instalaci neuděluje. Když stiskneš **Approve once**, rozšíření požádá Chrome o přístup k jedinému webu z daného požadavku. Přidáním pracovního prostoru žádáš o přístup k jeho adrese. | Když poprvé schválíš požadavek pro daný web nebo přidáš daný pracovní prostor, po dotazu Chromu |

Rozšíření čte jen stránku, kterou schválíš. Nečte ani neodesílá data o tvém prohlížení.

<!--i:eti-help-->
## Řešení problémů

- **Stále vidíš „Získat rozšíření“?** Načti kartu s Lolly znovu.
- **Na tomto webu se nic neděje?** Rozšíření funguje na `https://lolly.tools` a na adresách pracovních prostorů, které přidáš. U vlastní instalace Lolly [přidej její adresu](#use-the-extension-with-your-own-lolly) a pak kartu načti znovu. Vývojový balíček přijímá i `http://localhost:5173`.
- **Zachycení se nedaří?** Zkontroluj, že je URL dostupná a začíná `http://` nebo `https://`. Některé stránky automatické zachycení blokují. Po stisknutí **Zrušit**, zavření schvalovacího okna nebo čekání delším než 30 sekund spusť zachycení znovu.
