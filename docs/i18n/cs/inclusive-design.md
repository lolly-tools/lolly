# Design pro všechny

Můžeš omezit pohyb, zvýšit kontrast, zvětšit text, skrýt barevné náhledy a používat Lolly ve více než 25 jazycích. Tato nastavení mění aplikaci a tvoje exporty nechávají, jak jsou.

*Poslední aktualizace: 30. prosince 2026*

> **V co věříme.** K open source komunitě patříme všichni. Software, který může kdokoli
> číst, spouštět a měnit, si tuto otevřenost zaslouží až tehdy, když ho může kdokoli
> opravdu používat, ať vidí, slyší, vnímá, mluví nebo věří jakkoli. Přizpůsobení proto
> bereme jako způsob, jak slavit rozmanitost, nikdy jako kompromis: předvolba, díky
> které je Lolly pro někoho klidnější, hlasitější, větší nebo povědomější, není
> okleštěný režim produktu. Je to ten produkt sám, který vychází vstříc dalšímu
> z nás tam, kde právě je.

::: cards
- <!--i:eti-sliders--> **[Čtyři přepínače, jedna karta](#accessibility-settings)** Reduce motion, High contrast, Large text a Hide colourful previews. Každý je vypnutý, dokud ho nezapneš, a žádný nezasáhne tvoje plátno ani exporty.
- <!--i:eti-volume--> **[Klidnější, nebo bohatší](#turning-it-down-turning-it-up)** Ztlum rozhraní, nebo přidej zvuk a hudbu. Každá vrstva má vlastní přepínač.
- <!--i:eti-globe--> **[Tvůj jazyk](#your-language)** Více než 25 jazyků, rozvržení zprava doleva a každý jazyk zapsaný vlastním písmem.
:::

<!--i:eti-pen-tool-->
## Tvoje práce zůstává tvoje

Lolly je tvůrčí nástroj: lidé sem přicházejí vytvářet věci, které je představují. Z toho plyne pravidlo pro každé přizpůsobení níže: **úprava aplikace nikdy neupraví tvou práci**.

Předvolby přístupnosti mění vzhled samotného rozhraní Lolly: nabídek, karet, navigace a písma. Jsou navržené tak, aby nikdy nezasáhly dovnitř plátna nástroje ani do fází exportu, a pokud by tam styly některé předvolby dosáhly, automatické testy sestavení zastaví.

<!--i:eti-sliders-->
## Nastavení přístupnosti

Lolly se řídí signály samotné platformy, například systémovým tmavým režimem a předvolbou omezeného pohybu. Pole formulářů se řídí také systémovým zvýšeným kontrastem a režimem vynucených barev a aplikace pro iPhone a iPad velikostí textu v systému. K tomu Lolly přidává čtyři vlastní volitelné předvolby na jedné přehledné kartě v části **Nastavení**:

- <!--i:pause--> **Reduce motion** vypne přechody, posuny a ozdobné animace v aplikaci. Nikdy nepřebíjí nastavení omezeného pohybu v operačním systému: ke zklidnění aplikace stačí kterékoli z nich, a když přepínač v Lolly vypneš, rozhoduje zase systém. Se zapnutou volbou přejetí při prezentování snímek dál změní, jen snímek nesleduje tvůj prst. Animované exporty se hýbou přesně podle návrhu.
- <!--i:sunburst--> **High contrast** zvýrazní okraje, text a obrysy zaměření kolem tvé práce. Slova v hlavní barvě designového systému dosáhnou APCA Lc 75 a obrys zaměření klávesnicí se rozšíří na 3 px s pruhem v barvě stránky po obou stranách. Barvy tvé značky a plátno zůstanou přesně tak, jak jsou nastavené.
- <!--i:font--> **Large text** zvětší písmo a ikony aplikace o pětinu a horní řádek i běžné ovládací prvky se zvětší s nimi. Řídí se tím i dokumentace, v aplikaci i na lolly.tools/info. Na iPhonu nebo iPadu s větším systémovým textem platí ta větší z obou velikostí.
- <!--i:eyeoff--> **Hide colourful previews** nahradí náhledy v galerii klidnými kartami s ikonou a textem a zjemní náhledy projektů tím, že sníží jejich barevnost a kontrast na polovinu, takže je poznáš i bez barevného šumu. Plné barvy se vrátí, jakmile otevřeš nástroj, takže výrazné obrázky vidíš jen tam, kde chceš pracovat.

![Karta Přístupnost v Nastavení: čtyři jednoduché přepínače Reduce motion, Hide colourful previews, High contrast a Large text, každý s nápovědou, pak volba Dominantní ruka vpravo nebo vlevo a přepínač Zvuk s posuvníkem Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Co Reduce motion nechává v klidu
Při omezeném pohybu, ať vychází ze systému, nebo z přepínače v Lolly:

- uvítání při první návštěvě ukáže hotové lízátko a nekreslí ho postupně;
- značka Lolly zůstane v klidu, když Lolly čte soubor nebo použije look, a v klidu zůstanou i kreslená zvířata v prázdných místnostech;
- animované obálky v galerii ukazují statický snímek a na telefonu Cover Flow nedává odezvu, když obálky míjejí střed;
- údaj o přiblížení v Lolly Design se změní hned a čísla se neprotáčejí;
- vizualizér přehrávače Neurospicy se nespustí a jeho ukazatele hlasitosti leží na nule;
- tlačítko náhodného výběru v hudebním generátoru se netočí;
- Jelly effects a Wobbly windows se tímto nastavením řídí také, pokud je zapneš;
- stejný přepínač čtou i stránky dokumentace.
:::

Na stejné kartě je **Dominantní ruka**. Na skládacím telefonu, iPhone Duo nebo téměř čtvercové dotykové obrazovce, kde Lolly zobrazuje nástroj ve dvou panelech, je ovládání na opačné straně, než je ruka, kterou kreslíš ([Skládací telefony a iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Nastavit je můžeš hned teď: [otevři nastavení přístupnosti](/#/settings?focus=a11y-section). V Nastavení má Přístupnost vlastní položku v postranním seznamu a vyhledávání v aplikaci najde každý přepínač podle slov, která lidi napadnou, například pohyb, kontrast nebo větší text. Přepínače tak najde i ten, kdo stránku v současné podobě skoro nepřečte.

Kromě předvoleb je aplikace postavená tak, aby fungovala s klávesnicí a čtečkou obrazovky:

- **Názvy a stavy.** Ovládací prvky mají přístupné názvy a stavy stisknutí a změny se čtečkám obrazovky oznamují.
- **Ovládání klávesnicí.** Odkaz **Skip to content** přesune zaměření na obsah stránky. Překryvná okna zavře Escape, kreslicí nástroje reagují na jednotlivé klávesy, šipky posouvají vybraný objekt a zaměření klávesnicí je vidět, s vysokým kontrastem ještě výrazněji.
- **Cover Flow.** Když posuneš Cover Flow v galerii, čtečka obrazovky po zastavení obálek oznámí nástroj uprostřed a jeho pozici, například „Chart, 2 z 6“.
- **Uvítání při první návštěvě.** Je to malá karta v rohu galerie, ne dialog, takže nepřebírá zaměření: klávesnice se k jeho akci dostane v pořadí čtení a Escape uvítání zavře.
- **Otevření uloženého dokumentu.** Nástroj se oznámí až ve chvíli, kdy editor přijímá vstup, takže se neztratí nic, co hned potom napíšeš. Karta otevírání dá zaměření na svůj název, takže nechtěný mezerník nebo Enter otevírání nezruší.
- **Číselníky na telefonu.** Pravítkové číselníky, které Lolly Darkroom zobrazuje na telefonu, jsou pro asistenční technologie běžné posuvníky a reagují na šipky, Page Up, Page Down, Home a End.
- **Čitelné akcenty.** Slova a ikony, které aplikace kreslí v hlavní barvě tvého designového systému, používají odstín čitelný na plochách aplikace v poměru 4,5 : 1 nebo lepším.

<!--i:eti-volume-->
## Ztlumit, nebo přidat

Neurodivergentní lidé nejsou jedna skupina s jednou potřebou. Stejný mozek, který v těžký den zahltí stěna barevných náhledů, může jindy silné smyslové podněty vyhledávat. Lolly proto vychází vstříc oběma směry, vždy jen na tvé přání:

- <!--i:moon--> **Ztlumit.** Reduce motion a Hide colourful previews nechají z rozhraní jen ikony, text a jednu akcentovou barvu. Navigace je pak klidná pro lidi s ADHD, autisty a dyslektiky, kterým se v hustých a různorodých obrázcích špatně hledá. Nic potřebného (oblíbené, připínání, akce) z klidnějšího zobrazení nezmizí.
- <!--i:neurobeat--> **Přidat.** Režim Neurospicy je záměrná smyslová vrstva pro lidi, kteří se nejlépe soustředí s bohatými podněty: hudba na soustředění, kterou Lolly skládá při přehrávání, mixér atmosféry s nastavitelnou hlasitostí jednotlivých zvuků prostředí, vizualizér a zvukové efekty rozhraní. Ve výchozím stavu je vypnutý a nikdy nehraje, dokud o to nepožádáš.
- <!--i:sliders--> **Zvuk má tvar.** Někdo těžko snáší mokré, bublavé zvuky, jiný tikání a škrábání. Posuvník pod přepínačem Zvuk proto posouvá všechny zvuky rozhraní mezi oběma póly: kulaté kapky a basy na straně Bouba, suché tikání a kov na straně Kiki, zvonkohra mezi nimi. Každý konec vynechává to, z čeho je ten druhý, a žádný zvuk rozhraní nepoužívá hlas.
- <!--i:sliders--> **Zvuk jde oddělit.** Každá slyšitelná vrstva má vlastní přepínač, takže můžeš mít klidný obraz a bohatý zvuk i naopak.

![Karta utility na obrazovce šířky telefonu: klidná dlaždice s ikonou a textem, která si nechává akce oblíbených, připnutí a informací](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Přehrávač Neurospicy ukotvený přes aplikaci: název skladby a ovládání s tlačítkem hlasitosti, samostatná hlasitost efektů a mixér Atmosphere se zesíleným větrem, ptačím zpěvem a cvrčky](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Vizualizér otevřený přes aplikaci, který hudbu maluje jako pole v plném pohybu, s vlastním ovládáním přehrávání a hlasitosti](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Tvůj jazyk

- <!--i:globe--> Rozhraní a dokumentace Lolly jsou přeložené do více než 25 jazyků a **pořadí jazyků určujeme podle toho, kolik lidí jimi mluví**, ne podle tržeb: hindština, bengálština, urdština a indonéština přišly ve stejných vlnách jako francouzština a němčina.
- <!--i:convert--> Písma psaná zprava doleva, například arabské, mají plnohodnotné rozvržení zprava doleva.
- <!--i:layers--> Každý jazyk je svůj a nejde ho zaměnit za jiný. Indonéština a malajština mají samostatné katalogy, tradiční a zjednodušená čínština také. Atribut jazyka se nastavuje před prvním vykreslením, takže čínské znaky a záložní písma odpovídají tvému jazyku, ne jazyku, který vypadá podobně.
- <!--i:checklist--> Nabídka jazyků uvádí každý jazyk jeho vlastním názvem a písmem a jde ji seřadit podle počtu mluvčích, takže anglický název svého jazyka znát nepotřebuješ. Když se jazyk prohlížeče liší od jazyka Lolly, nabídne volbu jazyka i uvítání při první návštěvě.

Nový text se do ostatních jazyků dostane při dalším kole překladu. Text přidaný od posledního kola zůstává do té doby anglicky.

![Nastavení vzhledu v arabštině na obrazovce šířky telefonu: plnohodnotné rozvržení zprava doleva, ne dodatečně převrácená stránka](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Kulturní začlenění

- <!--i:palette--> lolly.tools se otevírá v designovém systému [Lolly Demo](/info/lolly-demo.html), vlastní ukázce Lolly, a neutrální Lolly Starter je na jedno přepnutí. Lolly je tu proto, aby naši identitu, paletu a písmo za pár minut nahradily ty tvoje.
- <!--i:pentool--> Nahraná písma a písma z Google se správně tvarují napříč abecedami, takže jména, diakritika a nelatinkový text se exportují jako správně nakreslené obrysy, ne jako prázdné čtverečky nebo náhradní znaky. Písma, pro která Lolly zatím nemá font, například tamilské, etiopské nebo syrské, se do PDF, EPS nebo WMF vloží jako obrázek slov. Tyto případy vypisují [poznámky k vydání 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0).
- <!--i:sparkle--> Emoji ve tvém textu se kreslí ze sady, kterou si vybereš, ne z té, která je zrovna v počítači, a každá sada má vlastní uvedení autorů. Když je značka přebarví, odstíny pleti, vlajky a vlastní symboly si ve výchozím nastavení nechají své barvy.
- <!--i:people--> Texty se vyhýbají idiomům a kulturně vázaným odkazům, které se špatně překládají, a překladatelé dostávají řetězce bez útržků značkovacího kódu.

<!--i:eti-monitor-->
## Co Lolly potřebuje ke spuštění

Webová aplikace potřebuje ke spuštění WebGPU: prohlížeč, který umí vytvořit adaptér a zařízení WebGPU, a připojení přes HTTPS. To vylučuje některá starší zařízení a prohlížeče a Lolly tento požadavek vysvětlí dřív, než otevře nástroj. Oznámení uvádí prohlížeče, které fungují, a co jsme ověřili, vypisují [Podporovaná prostředí](/info/supported-environments.html).

<!--i:eti-shield-check-->
## Etické závazky

- <!--i:lock--> **Soukromí dané architekturou.** Tvoje práce zůstává na tvém zařízení, v kódu nejsou žádné sledovací ani analytické nástroje a několik míst, kde se používá síť, vypisují [Zásady ochrany soukromí](/info/privacy.html). Předvolby přístupnosti a jazyka se ukládají na tvém zařízení a kopírují se jen do zálohy nebo kopie Sync, kterou si sám vytvoříš: postižení ani jazyk člověka nikdy nejsou telemetrie. Překlad do tvého jazyka si aplikace stahuje z vlastní adresy jako každou jinou svou část.
- <!--i:server--> **Servery organizací jsou oddělené.** Server Lolly Work, který organizace provozuje pro své členy, může ukládat události o používání složené z označení, například ID nástroje, na úrovni, kterou organizace nastaví, a z klienta, kterého připojí. Vlastní aplikace Lolly mu dnes neposílají žádné a tyto události nikdy neobsahují nastavení přístupnosti ani jazyka. Viz [Telemetrie a přehledy](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Provenience.** Exporty mohou mít Content Credentials a obsah vytvořený AI je tak označený. Publikum si zaslouží vědět, jak média vznikla, a tvůrci si zaslouží nástroje, které doloží, že jejich práce je jejich. Viz [Náš postoj k AI](/info/ai-stance.html).
- <!--i:check--> **Žádné manipulativní vzory.** Předvolby jsou obyčejné přepínače, které jsou vypnuté, dokud je nezapneš, a zvyklosti platformy (nativní posouvání, zkratky prohlížeče, standardní dialogy) respektujeme.
- <!--i:convert--> **Prospívá to práci každého.** Stejné vlastnosti, díky kterým jde nástroj používat v těžký den, ho zrychlují každý jiný den. Nástroje založené na omezeních neplýtvají tvou pozorností na volby, které měla udělat šablona, a vykreslování na zařízení funguje i na špatném připojení nebo zamčeném počítači. Podrobněji to rozebírá [Srovnání Lolly](/info/positioning.html).

<!--i:eti-flask-->
## Hlídají nás testy

Design pro všechny je tu zásada, kterou hlídají testy. Engine, shelly a komunitní nástroje jsou veřejné, takže každé tvrzení na této stránce jde ověřit ve zdrojovém kódu, a když některé přestane platit, testy sestavení zastaví:

- každý atribut přístupnosti jen přidává, takže když nic nezapneš, běžná podoba aplikace se nezmění;
- styly žádné předvolby nezasáhnou plátno nástroje ani fáze exportu;
- obě kopie každé předvolby v aplikaci zůstávají ve shodě.

Když se přizpůsobení a funkce dostanou do sporu, přepracujeme funkci. Když nastavení pro skrytí náhledů skrylo i akce na kartách utilit, oprava spočívala v tom, že akce zůstaly.

Pokud tě něco v Lolly vylučuje, ať je to chybějící jazyk, chvíle, která zahltí, nebo předpoklad, kterého jsme si nevšimli, je to chyba. Napiš nám: [fitzy@suse.com](mailto:fitzy@suse.com).
