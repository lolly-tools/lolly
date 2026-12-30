# Otázky & odpovědi

Často kladené otázky, vykreslované jako rozbalovací seznam na `/info/start/faq.html`.

**Jak udržovat:** každý nadpis `##` níže je otázka. Vše pod nadpisem
až po další `##` je odpověď. Odpovědi používají jednoduchý Markdown tohoto webu:
odstavce odděluj prázdným řádkem. Zde přidávej, odebírej nebo přeřazuj otázky a
znovu spusť `pnpm run build:info` (nebo `pnpm run dev:web`).
Sestavení ignoruje vše nad prvním `##` (tento název a tyto poznámky).

Pořadí odpovídá potřebám nováčka: nejdřív háček, pak tvé soubory, pak získání
a spuštění Lolly, potom organizace a nakonec způsob vzniku. Kotva každé otázky
vzniká z anglické otázky na stejné pozici, takže překlad zachovává
anglické pořadí.

## Proč je to zdarma? V čem je háček?

**Lolly jsme vytvořili pro sebe.** SUSE potřebovalo tisíce souborů v souladu se značkou, vytvořených bez předávání čehokoli externím službám. Proto jsme vytvořili nástroj, který vše dělá na zařízení, a vydali ho jako open source, stejně jako vše ostatní, co vytváříme. Udržujeme ho dál, protože ho používáme každý den. **Žádný závazek nevzniká:** všechno tady funguje s námi i bez nás.

Každá vydaná verze si drží svou open source licenci, takže kopii, kterou už používáš, ti nikdo nemůže vzít.

## Co všechno si SUSE nechává neveřejné? (aneb kdy přijde podraz)

Engine, aplikace, schémata a obecné nástroje jsou open source. SUSE si nechává neveřejné své ochranné známky, značkové nástroje a práci, která propojuje Lolly s vlastními IT systémy SUSE.

Když jiná společnost v roce 2023 uzavřela zdrojové kódy svého podnikového Linuxu, SUSE spoluzaložilo [OpenELA](https://openela.org), aby tento kód zůstal otevřený.

## Proč název „Lolly Tools“?

V Austrálii, na Novém Zélandu a v Británii je lolly sladkost. Nástroj čeká, až ho vezmeš do ruky, a Lolly mezi použitími neběží ani tě nesleduje.

## Proč je všechno zelené?

lolly.tools se otevírá v [Lolly Demo](/info/lolly-demo.html), ukázkovém designovém systému, jehož hlavní barva je zelená. Vyber jinou [barevnou variantu](/info/colourways.html) nebo přejdi na vlastní designový systém v [Nastavení → Designové systémy](/#/settings?focus=design-systems-section).

## Můžu použít vlastní značku?

Ano. **Lolly Design System Setup** (`#/start`) sestaví designový systém z jedné barvy, souboru designových tokenů nebo hotového návrhu. Všechny nástroje ho pak používají. Kroky ukazuje [Přidej svou značku](/info/quickstart.html#put-your-brand-in).

Designový systém od tvé organizace má zámek a je jen pro čtení. Pokud ho chceš změnit, vytvoř si upravitelnou kopii.

## Kde je to, co jsem včera vytvořil?

- **Po stisknutí Uložit nebo Uložit jako:** otevři **Projekty** na domovské obrazovce, ve stejném prohlížeči nebo aplikaci.
- **Jen po stisknutí Stáhnout:** podívej se do složky se staženými soubory a pak do části **Assety**.

Všechny případy popisuje [Najdi a obnov svou práci](/info/find-your-work.html).

## Zavřel jsem kartu. Je moje práce pryč?

Uložená práce je v části **Projekty**. Některé nástroje [ukládají při práci](/info/find-your-work.html#which-tools-save-as-you-work) a v části **Projekty** je i jejich neuložená práce. V ostatních nástrojích se neuložená práce zavřením karty ztratí, takže nejdřív stiskni **Uložit jako**.

## Jak změním jazyk?

Otevři nabídku v horním rohu domovské obrazovky a zvol **Jazyk**. Lolly jich má 27. Tyto návody mají vlastní tlačítko jazyka vedle vyhledávacího pole.

## Jak odstraním pozadí fotky?

Přidej fotku do části **Assety**, otevři ji a zvol **Odstranit pozadí…**. Lolly uloží vyříznutou kopii a fotka zůstane na tvém zařízení. Pro jednolité pozadí zvol **Barevný klíč**. Tato metoda nic nestahuje.

## Můžu svou práci sdílet jako soubor místo odkazu?

Ano. Pokud máš v práci vlastní fotky nebo hodně textu, zvol v dialogu sdílení soubor **.lolly**. V jednom souboru je návrh, jeho obrázky, a pokud chceš, i nástroj.

Tvoje jméno se přidá, jen když to dovolí tvůj profil. Licencovaná grafika se vynechá, pokud ji výslovně nepřidáš. Jednotlivé volby vysvětluje [Sdílení práce](/info/using.html#sharing-your-work).

## K čemu slouží údaje v mém profilu?

Vyplňují nástroje, které je požadují, například jméno na jmenovce. Zůstávají na tvém zařízení a do souborů se nepřidají, pokud tu možnost nezapneš. Co posílají Sync a Lolly Work, uvádějí [Zásady ochrany osobních údajů](/info/privacy.html).

## Jak získám mobilní nebo desktopové aplikace?

[Lolly na tvém zařízení](/info/install.html) má návod a soubor ke stažení pro každý telefon, tablet i počítač.

Tvoje organizace si také může sestavit vlastní kopii aplikace: viz [Průvodce sestavením](/info/build-guide.html).

## Lolly hlásí, že vyžaduje WebGPU. Co můžu udělat?

Lolly kreslí pomocí WebGPU, grafické funkce současných prohlížečů. Zkus postupně toto:

1. Aktualizuj prohlížeč.
2. V nastavení prohlížeče zapni grafickou nebo hardwarovou akceleraci a pak prohlížeč restartuj.
3. Použij [otestovaný prohlížeč](/info/supported-environments.html).
4. Na Macu, iPhonu nebo iPadu si [nainstaluj aplikaci](/info/install.html).

## Může Lolly upravovat a vykreslovat mé soubory Figma, Penpot, Illustrator nebo InDesign?

Ano. V **Lolly Design** zvol **Importovat design** a vyber soubor: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** nebo **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, dokument Affinity nebo **libovolné SVG**. Nepotřebuješ účet, plugin ani licenci návrhové aplikace.

Text zůstává upravitelný a obrázky se přidají do tvé knihovny. Co se přenese z které aplikace, uvádí [Importovat návrh](/info/design-import.html).

## Můžou dva lidé pracovat na stejném návrhu bez internetu?

Ano, ve stejné síti, i přes hotspot telefonu. Jeden člověk pošle pozvánku jako odkaz, QR kód nebo krátký kód a druhý ji přijme. Pro lidi v různých sítích použij Lolly Work. Viz [Společná práce](/info/collaborate.html).

## Jak zapnu nebo vypnu funkci?

Otevři [Nastavení → Další možnosti](/#/settings?focus=feature-flags-section) a použij přepínače. Některé za tebe může nastavit tvoje organizace a ty jsou označené.

## Čím se utility liší od nástrojů?

Nástroj vytváří něco nového. Utilita udělá jednu věc se souborem, který už máš, například zmenší PDF, převede fotku nebo odstraní skrytá data. Soubor zůstává na tvém zařízení, takže smlouva ani rodinná fotka neputuje na web, který neznáš. [Prohlédni si utility](/info/utilities.html).

![Karta Utility s nástroji Lolly Compare, Lolly Convert, Prepare for sharing a Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Může naše organizace používat SSO, sdílené projekty a schvalování?

Ano, s **Lolly Work**, open source serverem, který provozuje tvoje organizace. Přidává jednotné přihlášení, sdílené projekty a assety, schvalování a auditní záznamy.

Pokud už tvoje organizace Lolly Work má, přečti si [Používej Lolly ve své organizaci](/info/organisation.html). Pokud chceš server zřídit, začni stránkou [Nasazení Lolly Work](/info/work-deployment.html).

## Jaké překážky můžu při zavádění Lolly očekávat?

Změnit způsob práce týmu trvá déle než instalace. Někdo musí připravit designový systém a první šablony. Začni jednou věcí, kterou tým vytváří často, a porovnej starou verzi s novou.

Role, zkušební provoz a co měřit popisuje [Zavedení a řízení](/info/adoption-governance.html).

## Vznikla Lolly pomocí „vibe codingu“?

Lolly vytvořili lidé a modely AI společně. Architekturu navrhl člověk, který také kontroloval kód a vedl výtvarnou stránku. S kódem, rešeršemi a na mnoha místech i s obsahem pomáhalo několik modelů od různých firem.

Vydání zablokuje každé bezpečnostní upozornění na vysokou nebo kritickou závažnost v závislostech Lolly. Výjimka potřebuje schválení a písemné zdůvodnění. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) uvádí ty současné a vysvětluje, jak nahlásit zranitelnost.

Sestavení také odmítá formulace, které působí strojově, v komentářích kódu, v aplikaci i v této dokumentaci, aby text zůstal prostý. Vedlejším účinkem je, že detektor může hůř poznat, který text napsal model. To jsme neměli v úmyslu.

**Informace o použití generativní AI:**

- **Kód napsaný LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (tento seznam se může rozšířit)
- **Průzkum s LLM:** Gemini 3.1, Fable, Codex Astra
- **Dokumentace:** Sonnet 5
- **Open source knihovny:** Jejich příslušní autoři, uvedení v SBOM, komentářích a hlavičkách souborů

Tento seznam nezahrnuje modely přibalené přímo do Lolly.

**Lidský podíl:**
- **Nápady, revize a zpětná vazba:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, komunita Penpot, Tim Hildred (seznam není úplný)
- **Architektura, umělecké vedení & úklid balastu:** Andy Fitzsimon

## Kam se poděly nástroje se značkou SUSE?

Jsou v neveřejném repozitáři, protože obsahují ochranné známky SUSE. Veřejná kopie Lolly má obecné nástroje a prázdný designový systém, který si vyplníš.

## Jakou příchuť má logo Lolly?

Limetka, máta nebo jablko, podle toho, koho se zeptáš.

## Co Lolly myslí suverenitou obsahu?

Určuješ, jak tvůj obsah vzniká, kde se ukládá, kam se přesouvá a kterými systémy prochází. Jednotlivé možnosti a jejich meze vysvětluje [Suverenita obsahu](/info/content-sovereignty.html).

## Můžeme si ponechat stávající DAM?

Ano. Podporovaný DAM může zůstat autoritativním zdrojem, zatímco Lolly Work propojí vybrané assety s nástroji Lolly. Přístup ke zdroji, povolené úpravy, práva k použití a schválení hotového výstupu jsou samostatná rozhodnutí. [Používej Lolly se stávajícím DAM](/info/use-with-dam.html) vysvětluje toto uspořádání a [Zkušenost SUSE s Brandfolder](/info/suse-brandfolder.html) zaznamenává úspěšné použití při zavádění.
