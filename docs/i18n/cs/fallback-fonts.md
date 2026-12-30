# Záložní písma

Když písma designového systému neumějí vykreslit písmeno, Lolly ho vykreslí otevřeným písmem Noto, takže export zachová písmeno jako vektorový obrys místo obrázku. Písma Lolly Demo, Outfit pro nadpisy a SUSE pro text, neobsahují písmena cyrilice, řečtiny, arabštiny, hebrejštiny, dévanágarí, bengálštiny, thajštiny, čínštiny, japonštiny ani korejštiny.

Písma designového systému mají vždy přednost, v uvedeném pořadí. Outfit neobsahuje vietnamská písmena, takže vietnamský nadpis je přebírá ze SUSE, dalšího písma v seznamu Lolly Demo. Záložní písmo vykresluje jen znaky, které žádné z těchto písem neumí vykreslit. Písmo značky si ponechá každé písmeno, číslici i značku, kterou obsahuje, včetně čínských znaků, a to i uvnitř slova v jiném písmu.

<!--i:eti-package-->
## Co je součástí balíčku

Patnáct písem, všechna z Google Fonts z pevně určeného commitu. U každého souboru je uvedena velikost ke stažení.

| Písmo | Font | Verze | Stažení |
|---|---|---|---|
| Arabské, včetně urdských a perských písmen | Noto Sans Arabic | 2.012 | 211 KB |
| Hebrejské | Noto Sans Hebrew | 3.001 | 37 KB |
| Dévanágarí (hindština, maráthština, nepálština) | Noto Sans Devanagari | 2.007 | 151 KB |
| Bengálské | Noto Sans Bengali | 3.011 | 139 KB |
| Thajské | Noto Sans Thai | 2.002 | 62 KB |
| Cyrilice | Noto Sans, písmena cyrilice | 2.015 | 115 KB, kurzíva 132 KB |
| Řecké | Noto Sans, řecká písmena | 2.015 | 77 KB, kurzíva 83 KB |
| Latinka, včetně vietnamských a dalších písmen s diakritikou | Noto Sans, písmena latinky | 2.015 | 316 KB, kurzíva 350 KB |
| Zjednodušené čínské, znaky GB 2312 | Noto Sans SC | 2.004 | 2.0 MB |
| Tradiční čínské, znaky Big5 | Noto Sans TC | 2.004 | 3.8 MB |
| Japonské, znaky Shift_JIS | Noto Sans JP | 2.004 | 2.2 MB |
| Korejské, všechny slabiky hangulu a znaky KS X 1001 | Noto Sans KR | 2.004 | 2.5 MB |

Každé písmo si ponechává všechny tloušťky na své ose tloušťky, takže tučný čínský, japonský nebo korejský nadpis je tučný. Písma Noto Sans mají osu šířky pevně nastavenou na normální hodnotu, což zmenšuje každý soubor na polovinu. Čínská, japonská a korejská písma osu šířky nemají. Noto Sans je rozdělené podle písem, takže slovo v cyrilici stáhne jen písmena cyrilice. Obrysy se oproti zdrojovému projektu nemění.

::: details Kde jsou písma uložená a jak se sestavují
Písma jsou v jedné sdílené složce `community/fallback-fonts` a každý designový systém je dostává z `/catalog/packs/fallback-fonts/`, stejně jako sady emoji. `scripts/import-fallback-fonts.ts` sestaví soubory z původních písem pevně určených v `scripts/data/fallback-fonts.json`, zkontroluje každý původní soubor proti zaznamenanému SHA-256 a vedle písem zapíše texty licencí.
:::

<!--i:eti-globe-->
## Čínština, japonština a korejština

Nezkrácené čínské, japonské nebo korejské písmo má 9,6 MB až 17,8 MB. Každé je zkrácené na svou národní znakovou sadu spolu s interpunkcí, kanou, znaky plné šířky a symboly běžného textu:

- Zjednodušená čínština: GB 2312, 6 763 běžných znaků hanzi a její symboly, celkem 7 522 znaků.
- Tradiční čínština: Big5, jejích 13 053 znaků hanzi a její symboly, celkem 13 629 znaků. Hong Kong Supplementary Character Set není zahrnuta.
- Japonština: Shift_JIS tak, jak jej čtou Windows a web, tedy JIS X 0208 s doplňky NEC a IBM, které potřebují jména jako 髙 a 﨑, všechny znaky kany a katakana poloviční šířky, celkem 7 432 znaků.
- Korejština: všech 11 172 slabik hangulu a KS X 1001 s jejími 4 888 znaky hanja, celkem 17 082 znaků.

Tato čtyři písma vynechávají latinku, řecká písmena a cyrilici, které vykreslují písma designového systému a výše uvedená písma. Sady pocházejí z indexových souborů Encoding Standard z pevně určeného commitu, takže nové sestavení vytvoří stejné soubory.

Čínština, japonština a korejština sdílejí většinu znaků, ale mnohé z nich vykreslují odlišně. Například 直 se píše jinak v čínštině a jinak v japonštině. Jeden úsek textu přebírá všechny sdílené znaky z jednoho z těchto písem, nikdy ze dvou. Lolly vybírá písmo v tomto pořadí:

1. Jazyk úseku, podle atributu `lang` jeho prvku nebo nejbližšího nadřazeného prvku v dokumentu. Nastavuje ho volba jazyka v nástroji, například Language u certifikátu. Jazyk rozhraní Lolly ani jazyk designového systému se nepočítají, takže se dokument exportuje pro všechny stejně.
2. Písmo úseku: kana znamená japonštinu a hangul korejštinu. Když úsek neobsahuje ani jedno, čte Lolly dokument, takže nadpis psaný jen znaky kandži se v japonském dokumentu nakreslí japonsky. Dokument s kanou i hangulem v tomto kroku nic nerozhodne.
3. Znak, který používá jen tradiční čínština, například 體 nebo 說, v úseku nebo jinde v dokumentu znamená tradiční čínštinu, pokud stejný text neobsahuje i znak, který používá jen zjednodušená čínština.
4. Jinak zjednodušená čínština.

Znak, který ve zvoleném písmu chybí, se nikdy nepřebírá z některého ze zbývajících tří. Zůstane obrázkem. Kana nebo hangul, které zvolenému písmu chybí, například korejská slova v řádku označeném jako japonský, stále mohou pocházet z japonského nebo korejského písma, ale jen pokud by dané písmo nevykreslilo žádný sdílený znak řádku.

Na stránce má plátno se dvěma z těchto jazyků v seznamu obě písma a prohlížeč kreslí společné znaky tím prvním. Export kreslí každý úsek jeho vlastním písmem.

<!--i:eti-download-->
## Kdy se písmo stahuje

Nic se nestahuje, dokud dokument neobsahuje znak, který neumí nakreslit žádné písmo jeho designového systému. Symbol v anglickém řádku, například ★ nebo ※, čínské, japonské ani korejské písmo nikdy nestáhne.

Když dokument poprvé potřebuje záložní písmo, Lolly stáhne právě toto písmo a uchová ho na tvém zařízení. Japonský dokument stáhne jen japonské písmo, 2,2 MB, a dokument v tradiční čínštině písmo pro tradiční čínštinu o velikosti 3,8 MB. Od té chvíle se dané písmo vykresluje offline a zůstává i po úklidu katalogu. Písmo se uchovává se soubory katalogu, nikdy mezi tvými nahranými písmy, a neobjeví se v seznamu písem tvé značky.

Příkazový řádek, terminálová aplikace a MCP server čtou stejné soubory z disku, takže nic stahovat nepotřebují.

<!--i:eti-eye-->
## Na stránce a v exportu

Stránka používá stejné záložní písmo jako export, takže řádek s takovými znaky má v obou stejnou šířku. Jen na tomto plátně Lolly přidá záložní písmo za písma designového systému a před systémová písma. Nástroj, který si nastavuje vlastní seznam písem ve stylech nebo na prvcích, dostane záložní písmo na stejné místo. Plátno, které designový systém pokrývá, si nechá seznam písem beze změny.

Stránka ponechá seznam písem beze změny, pokud začíná systémovým písmem, například `system-ui` nebo Helvetica, protože export vykresluje tento text písmy designového systému, zatímco stránka ne.

V PDF se slova změní na obrysy v záložním písmu při jakémkoli nastavení textu, protože živý text v PDF neumí zobrazit písmo světa, které vložený font nemá. V SVG, EMF, EPS, DXF a WMF se změní na obrysy vždy, když se text převádí na obrysy. Když text zůstane živý, nakreslí je písma v zařízení čtenáře. Pokud část exportu nakreslilo záložní písmo, ukáže panel exportu poznámku, například:

> Japonský text je vykreslen písmem Noto Sans JP, protože písma tohoto designového systému tato písmena neobsahují.

Příkazový řádek vypisuje stejnou větu jako poznámku.

<!--i:eti-image-->
## Co zůstává obrázkem

Znak mimo čtyři národní sady, například 𠮷 nebo doplňkový znak pro Hongkong, záložní písmo nemá. V PDF se řádek s takovým textem vloží jako obrázek v 300 dpi a panel exportu vypíše, kterých písem světa se to týká. V SVG zůstane úsek živým textem, který nakreslí písma v zařízení čtenáře.

::: details V exportech EPS, WMF a EMF
EPS, WMF nebo EMF se zapnutým **Outline fonts** nemá živý text, který by šlo použít jako náhradu, takže se úsek také vloží jako obrázek s rozlišením 300 dpi. Obrázek vykreslí barvu textu jen tam, kde jsou písmena, takže pozadí prosvítá. Panel exportu uvede použitá písma. Obrázek se vykresluje jen vzpřímeně, takže otočený nebo zešikmený úsek zastaví export se zprávou, která tento úsek cituje. Ve WMF nebo EMF tvoří obrázek dvojice bitmapových operací, maska a vykreslení. Microsoft Office a LibreOffice je vykreslují správně. Aplikace, která je ignoruje, například Inkscape, zobrazí slova na bílém obdélníku.

EMF s vypnutou volbou **Obrysová písma** nechá takový úsek jako živý text, který nakreslí písma v zařízení čtenáře. Výjimkou je úsek, který živý text v EMF neumí zachytit, například text s prostrkáním. Ten Lolly převede na obrysy, takže úsek, který neumí nakreslit žádné písmo, se i tam vloží jako obrázek.
:::

::: warning Export DXF se zastaví u textu, který žádné písmo neumí vykreslit
DXF míří do řezacích strojů a softwaru CAD, které potřebují obrysy, takže úsek, který žádné písmo neumí vykreslit, zastaví export DXF. Zpráva úsek cituje a uvádí jeho písmo. Přidej písmo s těmito písmeny nebo exportuj SVG či PDF.
:::

<!--i:eti-checklist-->
## Kontrola před exportem

Karta **Before you export** v Lolly Design a kontroly `render` příkazu `lolly check` hlásí text, který žádné písmo neumí vykreslit. Záložní písma posuzují stejně jako export, podle stejných seznamů znaků jednotlivých písem, takže text vykreslitelný záložním písmem nehlásí. Písmo bez záložního písma, například tamilské, a čínský, japonský nebo korejský znak mimo národní sady se stále hlásí, protože je export vykresluje jako obrázek nebo živý text a export DXF se u nich zastaví. Kontrola čte tyto seznamy z katalogu a žádné písmo nestahuje.

<!--i:eti-stamp-->
## Licence a uvedení autorství

Každé záložní písmo má licenci SIL Open Font License 1.1. Každá položka katalogu tuto licenci zaznamenává s otiskem jejího textu, takže ji pravidla na stránce [Práva k dílům a uvedení autorů](/info/creative-rights.html) čtou jako u kteréhokoli jiného písma. Texty licencí leží vedle písem. Soubory Noto Sans nemají žádný Reserved Font Name. Čínské, japonské a korejské písmo je od Adobe a vyhrazuje si název Source. Zkrácené soubory si nechávají názvy Noto, které tento název nepoužívají.

Podmínky licence se nevztahují na dokumenty vytvořené s těmito písmy. Export obsahuje jen obrysy znaků, které používá, stejně jako u vlastních písem designového systému. Kvůli záložnímu písmu Lolly nepřidává žádný program písma, uvedení autora ani novou položku Content Credential.
