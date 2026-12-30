# Importovat návrh

Otevři v Lolly Design soubor z Figmy, Penpotu, Illustratoru, InDesignu, Photoshopu nebo Affinity a upravuj jeho text, tvary a obrázky. Soubor se čte na tvém zařízení a nic se nenahrává.

::: steps
- <!--i:eti-lolly--> **Otevři import** V [Lolly Design](/#/tool/design) otevři **nabídku Lolly** a zvol **Importovat design**.
- <!--i:eti-layers--> **Zvol způsob** V části **Importovat jako** nahraď plátno, přidej artboardy nebo vytvoř video.
- <!--i:eti-upload--> **Vyber soubor** Z každé vrstvy bude rámeček, který můžeš upravit.
- <!--i:eti-eye--> **Porovnej** Zkontroluj písma a barvy podle originálu.
:::

![Lolly Design s plakátem na plátně a nabídkou Lolly nahoře na liště nástrojů](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Zvol, jak se soubor otevře

| Importovat jako | Co dostaneš |
|---|---|
| **Nahradit plátno** | Jednu stránku ve velikosti souboru. U dlouhého PDF nebo prezentace se Lolly zeptá, kterou. |
| **Jako artboardy** | Každou stránku nebo snímek jako samostatné plátno |
| **Jako časované scény** | Každou stránku jako scénu na časové ose |

<!--i:eti-image-upload-->
## Co se přenese z jednotlivých aplikací

| Aplikace | Soubor | Co se přenese |
|---|---|---|
| **Figma** | `.fig`, přes *File → Save local copy* | Upravitelné vrstvy, bez účtu a pluginu Figma |
| **Penpot** | `.penpot` nebo `.zip` | Plátna, vrstvy, stránky a skupiny. Soubor `.penpot` zachová i [rozvržení](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` uložený jako *PDF-compatible* nebo `.pdf` | Vektorová kresba, text a obrázky |
| **InDesign** | `.idml`, případně `.indd` a `.indt` jako [zkušební funkce](#indesign-files) | Každá dvojstrana s okraji |
| **Photoshop** | `.psd` nebo `.psb` | Text, tvary a cesty. Z [ostatních vrstev](#photoshop-files) budou obrázky. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` nebo `.aftemplate` | [Plátna, tvary, text a obrázky](#affinity-files) |
| **PowerPoint** | `.pptx` | Jeden snímek nebo všechny. [Změna značky prezentace](/info/rebrand.html) upraví i vzhled. |
| **AutoCAD a aplikace CAD** | `.dxf` | [Čáry, křivky a text](#dxf-drawings-and-floor-plans), ve skupinách |
| **Jakákoli jiná aplikace pro design** | `.svg` | Tvary, text a obrázky. Ve Figmě před exportem odškrtni *Outline text*. |

::: details Soubory z Premiere, Final Cut a Bannerbear
- **Premiere** a Final Cut Pro 7: soubor `.xml` nebo ZIP z Lolly s XML a médii. [Výměna přes Premiere XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO a Final Cut Pro X**: soubor `.edl`, `.otio` nebo `.fcpxml` (1.8 až 1.11). [Výměna přes EDL, OpenTimelineIO a FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: obrázková šablona V5 jako `.json`. [Šablony Bannerbear](#bannerbear-templates)

U souborů s časovou osou zvol **Nahradit plátno**. Klipy se otevřou na časové ose a zpráva o importu vypíše, co se nepoužilo. Všechny ostatní soubory, které Lolly otevře, uvádí stránka [Formáty](/info/formats.html#bringing-files-in).
:::

Nemáš po ruce žádný soubor? Otevři některý z těchto návrhů.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Co se stane s vrstvami

- **Text** zůstane textem se svou velikostí, tloušťkou, zarovnáním a barvami.
- **Obdélníky, kruhy a pilulky** zůstanou tvary s výplní, krytím a otočením.
- **Obrázky** se uloží do **Moje obrázky** na tvém zařízení.
- **Složitá kresba** s přechody nebo prolínáním se změní na obrázek, který vypadá stejně.

Než výsledek pošleš dál, porovnej ho s originálem. Oříznutý text, chybějící písma a barvy CMYK mohou vypadat jinak.

<!--i:eti-palette-->
## Písma a barvy v tvém designovém systému

Písmo, které nemáš, se změní na písmo z tvého designového systému. Oznámení vypíše každou změnu a má tlačítko **Přidat písma značky**. Pokud chceš zachovat firemní písmo, přidej ho před importem v části **Písmo** v [Lolly Design System Setup](/info/brand-studio.html). Importované barvy zůstanou, dokud nevybereš jiné ze své palety.

<!--i:eti-info-->
## Poznámky k jednotlivým aplikacím

::: details Rozvržení z Penpotu: zachovaná, nebo pevná
Soubor `.penpot` zachová rozvržení flex a mřížku, vnořené skupiny, pojmenované stránky, krytí a režimy prolnutí. Ovládání vysvětluje [Rozvržení v Lolly Design](/info/design-layout.html). Skupina s maskou, stínem nebo rozostřením se změní na obrázek, pokud jde vzhled zachovat, a nepodporovaná kombinace ukáže chybu.

Starší export ZIP z Penpotu má každou stránku jako SVG, takže každá vrstva má pevnou pozici. Zpráva po importu uvede, kolik rozvržení je teď pevných. Jedno plátno exportované jako SVG se importuje stejně, jen bez zprávy.
:::

::: details Soubory InDesign
**Import `.indd` a `.indt` je zkušební.** Mezery, styly a efekty se mohou od InDesignu lišit a varování vypíše zpráva o importu. Když na výsledku záleží, exportuj z InDesignu soubor `.idml` (*File → Export → InDesign Markup*) a importuj ten.

Lolly převede soubor na tvém zařízení, bez InDesignu. Otevřou se soubory z InDesignu 2.0 a novějšího, v aplikaci do 100 MB a v terminálu do 128 MB. Převod můžeš zrušit.

- **Zachová se:** styly odstavců a znaků, položky vzorových stránek, tabulky, seznamy, výplně, tahy, zaoblené rohy, krytí a režimy prolnutí.
- **Převede se přibližně:** text zarovnaný do bloku se zarovná vlevo. Rámec s několika velikostmi nebo písmy použije ty nejčastější. Přechod použije svou první barvu. Text, který přetéká mezi několika rámci, je celý v prvním. Sloučené buňky ztratí vnitřní okraje a jiné tvary rohů než zaoblené se nakreslí zaobleně.
- **Vynechá se:** mezery před odstavci a za nimi, odsazení, verzálky, kapitálky, horní a dolní index, vodorovné měřítko, zkosení, obtékání textu, stíny, další efekty, svislé zarovnání v rámci, styly tabulek a objekty ukotvené v textu. Zpráva uvede počet u každé položky.
- **Chybějící fotka:** vyber její název v Navigátoru, v Inspektoru zvol **Nastavit obrázek** a nahraj originál.

V terminálu převede soubor `lolly adobe indd document.indd --output=document.idml` a všechny dvojstrany vypíše `lolly adobe idml document.indd`. Převodník vznikl podle ukázkových souborů. [Zdroj a omezení](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Soubory Photoshop
Lolly otevře 8-, 16- a 32bitové dokumenty RGB, ve stupních šedi, CMYK a Lab a zobrazí je v 8 bitech. Text, efekty a chytré objekty, které Lolly neumí přečíst, se změní na obrázky nebo se převedou přibližně. Shoda s Photoshopem není ověřená, proto výsledek porovnej.

V terminálu můžeš soubor prohlédnout, uchovat nezměněnou kopii nebo vytvořit dokument Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Poslední příkaz zapíše každou obrázkovou vrstvu jako PNG do `media`, takže `lolly package design.json --asset-dir=media` může vytvořit soubor `.lolly`. Vrstvy z Photoshopu a GIMPu otevře pro barevné úpravy také [Lolly Darkroom](/info/darkroom.html).
:::

::: details Soubory Affinity
Soubory z Affinity 1, 2 a 3 se otevřou na tvém zařízení, bez Affinity.

- **Zachová se:** plátna (nebo stránky), skupiny a jejich názvy, krytí, běžné režimy prolnutí, obdélníky, křivky s upravitelnými body, plné výplně a přechody, tahy, vržené stíny, styly textu, tabulky a obrázky.
- **Vynechá se nebo převede přibližně:** zkosení hran, rozostření, záře a další efekty, úpravy, živé filtry, masky, vzorové stránky, tahy uvnitř nebo vně křivky a barevný profil obrázků CMYK. Zpráva o importu vypíše každou položku s počtem.
- **Text** se sází znovu, takže se mohou posunout konce řádků. Chybějící písmo se změní na nejbližší podobné.

Affinity svůj formát souboru nezveřejňuje. Čtečka vznikla s pomocí AI podle veřejného popisu a v Affinity se neověřovala. Když vrstvy nejde přečíst, otevře se soubor jako jeden obrázek s poznámkou. Když na výsledku záleží, exportuj z Affinity SVG nebo PDF.

Soubor může mít až 96 MB a 32 milionů dekódovaných pixelů. Knihovny assetů, štětce a styly se neotevřou. V terminálu vypíše podrobnosti `lolly affinity file.afdesign`, náhled zapíše `--preview=preview.png` a vrstvy `--output=design.json`. [Zdroj a původ](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Výkresy a půdorysy DXF
Otevřou se soubory ASCII i binární uložené v AutoCADu R12 až 2018. Z každé vrstvy DXF se stane skupina a z každého textu textový rámeček. Výkres se zmenší nebo zvětší na zhruba 2 400 pixelů na delší straně. Skutečné měřítko uvádí zpráva o importu jako „jeden pixel je N mm“. Soubor bez jednotek se čte v milimetrech.

- **Vynechá se a započítá do zprávy:** externí reference (XREF), rozvržení papírového prostoru, výřezy, vypnuté nebo zmrazené vrstvy, šrafy, tělesa, odkazové čáry a obrázky. Externí referenci otevři jako samostatný soubor.
- **Písma:** Lolly neumí kreslit písma SHX, takže takový text použije výchozí písmo.
- **Limity:** 32 MB, 2 miliony skupinových kódů, 250 000 entit, 10 000 bloků a 2 000 vrstev Lolly Design. Bloky se rozbalují do osmi úrovní.

V terminálu vypíše zprávu `lolly dxf plan.dxf`. `--output=plan.svg` zapíše náhled, `--output=plan.json` rámečky a `--layers=WALLS,DOORS` ponechá jen tyto vrstvy.
:::

::: details Šablony Bannerbear
Stáhni si JSON šablony V5 nebo nech [`lw render-api inventory`](/info/work-move-from-render-api.html), ať si kopii každé z nich uloží. Soubor otevři tady nebo spusť `lolly import template.json`.

- **Zachová se:** text, obdélníky, kruhy a obrázkové rámce s pozicí, velikostí, otočením a krytím. Z názvů vrstev se stanou ID, takže staré požadavky mohou používat stejné názvy.
- **Převede se přibližně:** z tvaru SVG se stane obyčejný rámeček připravený pro kresbu.
- **Vypíše se a vynechá:** obrázky a písma se vypíšou, ale nestahují. Vynechají se QR kódy, čárové kódy, hodnocení, Lottie, zvukové vlny, animovaná pozadí, skupiny, skryté vrstvy a vrstvy bez pevného rámečku.

Tento import vznikl podle veřejné dokumentace Bannerbear a na živém účtu ještě neběžel. Porovnej výsledek s náhledem šablony. Bannerbear V2 a Placid poskytují jen názvy polí a náhled, takže tyto šablony sestav znovu podle oka.
:::

<!--i:eti-film-->
## Udělej z toho video

Zvol **Jako časované scény**, nebo přetáhni soubor na galerii a vyber **Vytvořit video z jeho snímků**. Z každého rámce, plátna nebo stránky vznikne klip, v původním pořadí. Zkrať klipy, přidej hudbu nebo komentář a exportuj MP4, WebM, GIF nebo APNG. [Editor sekvencí](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Kam dál

- [Sdílej návrh s pravidly](/info/create-a-tool.html): nech ostatní měnit slova a obrázky.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): rozhýbej vrstvy importované stránky.
- [Vytvoř mnoho verzí](/info/batch.html#make-many-versions-of-one-design): jeden hotový soubor pro každý řádek tabulky.
- [Export souboru](/info/exporting.html#word-opendocument-and-indesign): tisk, web a InDesign IDML.
- [Designové tokeny](/info/design-tokens.html): přenes své barvy z Penpotu nebo Tokens Studio.

<!--i:eti-shield-check-->
## Limity a bezpečnost

- Soubor může mít až 100 MB a dokument Lolly Design až 20 000 vrstev a 256 stránek.
- Kresba SVG končí na 2 000 prvcích. Lolly ukáže varování a zbytek vynechá.
- Lolly z každého SVG odstraní skripty, obsluhu událostí a cizí objekty, takže se žádný kód ze souboru nespustí.
