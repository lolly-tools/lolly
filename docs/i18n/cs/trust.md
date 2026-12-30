# Důvěra

Lolly vytváří soubory na tvém vlastním zařízení. Tyto návody vysvětlují, jak to funguje a jak si to sám ověříš.

> **Internet je u Lolly volitelný: používej ho, když pomáhá, a nikdy se nevzdávej kontroly.** Písmo, které vybereš, místo, které vyhledáš, odkaz, který sdílíš: online se věci dějí jen proto, že o to požádáš. Nic z tvé tvorby neopustí zařízení, pokud to sám nepošleš nebo nezapneš funkci, která to dělá, například Sync. Aplikace se zeptá, než do zařízení stáhne model AI, a Lolly Design System Setup se zeptá, než načte písmo od Googlu. Nikdo neposlouchá. Přejdi do režimu offline a vše, co máš, funguje dál. **Svoboda je sladká.**

<!--i:eti-checklist-->
## Co si můžeš ověřit hned dnes

::: cards
- <!--i:eti-lock--> **[Soubory zůstávají u tebe](/info/privacy.html)** Žádný účet a žádná analytika. Zásady ochrany osobních údajů vypisují každý požadavek, který aplikace může odeslat.
- <!--i:eti-stamp--> **[Odkud soubor pochází](/info/content-credentials-identity.html)** Exporty se ve výchozím stavu podepisují pomocí Content Credentials a dřívější Content Credentials v souboru zůstávají.
- <!--i:eti-search--> **[Skrytá data v souboru](/info/verify-yourself.html)** Podívej se na polohu, jména a úpravy uvnitř fotky nebo PDF a pak je odstraň.
- <!--i:eti-sparkles--> **[Co vytvořila AI](/info/ai-features.html)** Obrázky, které Lolly vygeneruje, jsou označené jako vytvořené AI.
- <!--i:eti-award--> **[Čí práci používáš](/info/creative-rights.html)** Lolly zaznamenává licenci každého zdroje a vypíše, koho musíš uvést.
- <!--i:eti-globe--> **[Co vidí server](/info/server-surface.html)** Každá služba, co dostává a jak dlouho data uchovává.
:::

<!--i:eti-stamp-->
## Zkontroluj libovolný soubor

Přetáhni soubor na [Lolly Verify](/#/verify). Kontrola běží na tvém zařízení.

![Lolly Verify s obrázkem bouře, který vytvořila AI. Záznam je neporušený a soubor se nezměnil](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

Jednotlivé výsledky vysvětluje stránka [Co Lolly Verify kontroluje](/info/what-verify-checks.html).

<!--i:eti-building-->
## Když server provozuje tvoje organizace

Server Lolly Work vede auditní záznam přihlášení a dalších řízených akcí, například schválení. Zaznamenává také, které verze aplikace se připojují, a během tvého přihlášení i ze kterých zařízení. Počty použití obsahují ID nástrojů a formáty souborů, nikdy to, co píšeš, a tvoje organizace je může vypnout. Aplikace ti to řekne při připojení. Viz [Telemetrie a dashboardy](/info/work-telemetry.html).

<!--i:eti-search-->
## Všechny návody

::: cols
## Tvoje soubory a data

- [Zásady ochrany osobních údajů](/info/privacy.html)
- [Ověř si to sám](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Tvůrčí práva a kredity](/info/creative-rights.html)
- [Přenes práci dovnitř a ven](/info/data-transfer.html)
- [Suverenita obsahu](/info/content-sovereignty.html)

## Čemu věříme

- [Zásady](/info/tenets.html)
- [Náš postoj k AI](/info/ai-stance.html)
- [Vstup, ne vydávání se za někoho](/info/input-not-impersonation.html)
- [Lolly bez AI](/info/without-ai.html)
- [Inkluzivní design](/info/inclusive-design.html)
- [Obchod, na který jsme nikdy nepřistoupili](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Na ramenou obrů](/info/shoulders-of-giants.html)

## Pro bezpečnostní posouzení

- [Zabezpečení a ověřování](/info/security.html)
- [Model hrozeb](/info/threat-model.html)
- [Serverové části](/info/server-surface.html)
- [Zabezpečení platformy Lolly Work](/info/work-security-platform.html)
- [Kde jsou data uložená](/info/work-data-lifecycle.html)
- [Označování AI a AI Act EU](/info/eu-ai-act.html)
- [Všechny formáty, které Lolly čte](/info/parser-inventory.html)
- [Důkazy o AI v Lolly Verify](/info/verify-ai-evidence.html)
- [Technika Content Credentials](/info/content-credentials-engineering.html)
:::

---

Lolly je [open source](https://github.com/lolly-tools/lolly) a vydaná verze zůstává zdarma. Licence najdeš na stránce [Jak si Lolly vede v porovnání](/info/positioning.html).

**Lolly jsme vytvořili pro sebe.** SUSE potřebovalo tisíce souborů v souladu se značkou, vytvořených bez předávání čehokoli externím službám. Proto jsme vytvořili nástroj, který vše dělá na zařízení, a vydali ho jako open source, stejně jako vše ostatní, co vytváříme. Udržujeme ho dál, protože ho používáme každý den. **Žádný závazek nevzniká:** všechno tady funguje s námi i bez nás.

Neodpovídá některá stránka kódu? [Založ issue](https://github.com/lolly-tools/lolly/issues) a chybu opravíme.
