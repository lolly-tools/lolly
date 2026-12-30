# Přenos dat: balík `lolly-backup`

Záložní balík přenáší osobní knihovnu, kterou Lolly uchovává na zařízení: exportuj ho z jedné instalace, přenes soubor (USB, AirDrop, e-mailem sobě nebo přes síťové sdílení) a importuj ho do jiné. Export ani import nepotřebují server a cílové zařízení může být offline.

Toto je specifikace formátu pro lidi, kteří vytvářejí prostředí, nástroje nebo skripty pro práci se zálohami. Pokud chceš přenést vlastní práci, přečti si [Přesuň svou práci na jiné zařízení](/info/find-your-work.html#move-your-work-to-another-device).

![Dvě tlačítka pro přesun celé instalace: Export my data zapíše jeden zip, Import data ho načte zpět](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dstorage-section&width=1440&height=1800&dpi=192&waitMs=2400&css=.store-move%3Ediv%3Anth-of-type%282%29%2C.store-move%3Ep%3Alast-of-type%7Bdisplay%3Anone%7D&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dmove%5D%3Esummary&walker=1&format=svg&cropSelector=%5Bdata-store-group%3Dmove%5D&dark=1&filename=pd-transfer-controls)

::: note Rozsah
Balíček obsahuje *uživatelská data*, ne nástroje katalogu. Nástroje a assety katalogu se synchronizují samostatně a předpokládá se, že na cíli jsou, v nejhorším případě ve vyšší verzi. Nástroje vytvořené uživatelem jsou v `profile.json`. Import nikdy neinstaluje ani neaktualizuje nástroj katalogu.
:::

<!--i:eti-badge-check-->
## Cíle

- <!--i:box--> **Jeden formát, každé prostředí.** Webová aplikace, desktopové a mobilní aplikace i budoucí prostředí sdílejí stejný obal a schémata částí. Volitelné části závisejí na schopnostech jednotlivých prostředí a nepodporované části se hlásí. Každý most schopností poskytuje svůj adaptér úložiště.
- <!--i:shieldcheck--> **Přežije přenos.** Balík poškozený nebo zkrácený během přenosu při importu selže s chybou a nikdy se neobnoví jen napůl.
- <!--i:clock--> **Přežije tuto verzi.** Starší aplikace importuje části novějšího balíku, které rozpozná. Nekompatibilní formát se řádně odmítne.
- <!--i:check--> **Bezpečné sloučení.** Import do již používané instalace nikdy nesmaže nic, co nebylo v balíku.

<!--i:eti-package-->
## Obal

Balík je obyčejný `.zip`. Přežije jakýkoli přenos beze změny a jeho obsah může prozkoumat každý nástroj pro rozbalování zip.

Stažený soubor je pojmenovaný podle svého vlastníka: `LollyTools-<First>-<Last>-<YYYY-MM-DD>-<n>.zip`, například `LollyTools-Ada-Lovelace-2026-06-26-1.zip`. Jméno a příjmení pocházejí z profilu a pokud nejsou nastavené, vynechají se: bez profilu vznikne `LollyTools-2026-06-26-1.zip` a jen s křestním jménem `LollyTools-Ada-2026-06-26-1.zip`. Každé jméno se změní na token bezpečný pro název souboru (písmena a číslice Unicode zůstanou, mezery a interpunkce se odstraní, nejvýše 32 znaků). `<n>` je pořadové číslo pro daný den a zařízení, takže se opakované exporty v jednom dni nestřetnou a zachovají pořadí. Název sestavuje `backupFilename()` v `data-transfer.ts`. Název nemění obsah zip.

| Cesta | Povinné | Obsah |
|---|---|---|
| `manifest.json` | ano | ID formátu, verze, počty a kontrola integrity každé části. Čtečka čte tento soubor jako první. |
| `profile.json` | když je nastavený | Záznam uživatele `me`: jméno, kontakt, odkaz na portrét a příznaky, dále složky, koš, předlohy projektů, šablony a nástroje vytvořené uživatelem, oblíbené, skryté nástroje, jazyk a volba emoji. Čte se přes `host.profile`. |
| `sessions.json` | ano | Každá uložená relace: slot, ID a verze nástroje, popisek, miniatura (data URL) a úplná vstupní data. Čte se přes `host.state`. Na zařízení je každý obrázek uložený jen jednou, podle hashe svých bajtů, a záloha zapisuje stejné data URL jako starší sestavení, takže ho starší sestavení obnoví beze změny. |
| `assets.json` | ano | Metadata každého nahraného assetu (obrázky, písma, tokeny značky, loga, uložené kopie stažených souborů), každý záznam odkazuje na své bajty v `assets/blobs/`. |
| `assets/blobs/<n>.<ext>` | pro každý asset | Surové bajty assetu, uložené bez komprese, protože většina z nich už je v komprimovaném formátu. Přípona je jen kosmetická; rozhoduje typ MIME v `assets.json`. |
| `assets/blobs/<n>.c2pa` | když existuje | Extrahované Content Credentials jako přesné binární bajty, na které odkazuje `_credentialFile` v záznamu assetu. Nejsou to podpisové klíče zařízení. |
| `design-systems.json` | když existuje | Designové systémy vytvořené nebo přidané v této instalaci, jako `{ active, records }`. Viz [Pravidla importu](#import-rules). |
| `file-history.json` | volitelné | Verzované snímky assetů, zprávy o dokončených operacích se soubory a úplné manifesty dávek, s vlastní verzí. Poskytuje ho interní zálohovací adaptér shellu `fileHistory`. |
| `revision-history.json` | volitelné, ruční zálohy | Stálá ID prací, ponechané kontrolní body, miniatury a průběžné koncepty pro obnovu. Poskytuje ho `host.state.history.backup` tam, kde je podporován. |
| `file-history/versions/` | pro každý snímek | Předchozí bajty assetu a extrahované záznamy Content Credentials, ať už současný asset stále existuje, nebo ne. |
| `file-history/results/` | pro každou dokončenou operaci | Přesné výstupní bajty. Původní soubor vybraný k převodu se neuchovává ani nepřikládá. |
| `prefs.json` | ano | Místní předvolby patřící uživateli: `theme`, `sidebarWidth` a součet aktivity `ct-metrics`. |
| `lolly.txt` | ano | Čitelný souhrn balíku (počty, profil, název souboru) pro každého, kdo otevře zip bez Lolly. Vytváří se znovu při každém exportu a import ho rozpozná, takže se nikdy nepočítá jako vynechaná část. Zapisuje se až po mapě integrity, takže ho mapa nepokrývá. |

::: details Jak export zapisuje zip
Export zapisuje zip po jednotlivých částech (`shells/web/src/lib/zip-stream.ts`). Nahrané soubory, uložené výsledky a uložené verze assetů se čtou po blocích 4 MiB, nikdy celé. Uložené výsledky a verze se nejprve kontrolují proti svému zaznamenanému SHA-256. Každý soubor se pak přečte pro výpočet kontrolního součtu a otisku integrity a zip odkazuje na soubor na jeho místě.

Nic se znovu nekóduje. Každá část si zachovává přesné bajty a otisk, takže soubor obsahující Content Credentials zachovává bajty, které jeho podpis pokrývá. Pro stejné části a čas je zip totožný s výstupem dřívějšího zapisovače pracujícího v paměti, kromě toho, že soubor historie nad 16 MiB se komprimuje po částech. `tests/backup-streaming.test.ts` to kontroluje proti zaznamenaným referenčním otiskům.

U syntetické knihovny o velikosti 192 MiB, měřeno v Node, potřebovalo dokončení zálohy přibližně 125 až 150 MiB navíc ke knihovně oproti přibližně 850 MiB u zapisovače pracujícího v paměti (`node scripts/bench-backup-finalise.ts`). Import stále načítá celý zip do paměti.
:::

<!--i:eti-file-->
## `manifest.json`

```json
{
  "format": "lolly-backup",
  "formatVersion": 3,
  "minReader": 1,
  "app": "lolly",
  "exportedAt": "2026-06-22T09:30:00.000Z",
  "counts": { "profile": true, "sessions": 2, "userAssets": 4, "prefs": 3, "assetVersions": 1, "fileOperations": 1 },
  "integrity": {
    "profile.json": "sha256-…",
    "sessions.json": "sha256-…",
    "assets.json": "sha256-…",
    "assets/blobs/0.bin": "sha256-…",
    "file-history.json": "sha256-…",
    "file-history/versions/0.bin": "sha256-…",
    "file-history/results/0.bin": "sha256-…",
    "prefs.json": "sha256-…"
  }
}
```

| Pole | Význam |
|---|---|
| `format` | Vždy `lolly-backup`. Soubor bez něj se odmítne jako „není záloha Lolly“. |
| `formatVersion` | Uspořádání, se kterým byl tento balík **zapsán**. Zvyšuje se při každé změně sady nebo struktury částí. Čtečky se podle tohoto pole **nerozhodují**. |
| `minReader` | Minimální verze čtečky, která může tento balík **bezpečně** importovat. Podle tohoto pole se čtečky rozhodují. |
| `app` | Identifikátor aplikace, která balík vytvořila, pro diagnostiku. |
| `exportedAt` | Časové razítko ISO vytvoření balíku. |
| `counts` | Co zapisovač vložil, pro zobrazení a kontroly smysluplnosti. |
| `integrity` | Volitelné. Mapuje každou část kromě `manifest.json` na otisk jejích **nekomprimovaných** bajtů ve stylu SRI `sha256-<base64>`. |

<!--i:eti-tag-->
## Pravidla verzování

Dvě čísla verzí umožňují formátu růst, aniž by vyřadil starší instalace.

![Změna formátu balíku je buď rozšiřující, kterou mohou staré čtečky ignorovat, nebo nekompatibilní, při které chybný import poškozuje data. Rozšiřující změna zvyšuje formatVersion a ponechává minReader; nekompatibilní zvyšuje formatVersion i minReader. Čtečka importuje, když je minReader nejvýše její vlastní verze.](/info/diagrams/concepts/backup-version-gate.svg)

- Čtečka balíček importuje, když je `manifest.minReader` nejvýš její vlastní verze čtečky. Odmítne ho se zprávou „needs a newer version of the app“ jen tehdy, když balíček vyžaduje novější čtečku.
- **Rozšiřující** změna, například nová volitelná část nebo nové volitelné pole manifestu, zvýší `formatVersion` a `minReader` nechá být. Starší aplikace dál importují každou část, kterou znají, a části, které neznají, ohlásí jako přeskočené a nezahodí je potichu.
- **Nekompatibilní** změna, při které chybný import části poškodí data nebo se volitelná část stane povinnou, zvýší `minReader`. Starší aplikace pak balíček odmítnou, místo aby importovaly něco, s čím si neporadí.
- Když budoucí balíček nastaví `formatVersion`, ale vynechá `minReader`, čtečky se řídí podle `formatVersion` a změnu berou jako nekompatibilní.

::: note Orientační pravidlo pro autory
Pokud by každá existující čtečka stále postupovala správně, kdyby tvůj doplněk ignorovala, je změna rozšiřující: zvyš `formatVersion` a ponech `minReader`. Jinak zvyš `minReader`.
:::

<!--i:eti-shield-check-->
## Integrita

Když je přítomné `manifest.integrity`, čtečka kontroluje SHA-256 každé uvedené části **před jakýmkoli zápisem**. Neshoda („neprošla kontrolou integrity“) nebo chybějící část („neúplné“) zastaví import, takže nedojde k částečné obnově. To odhalí poškození při přenosu: zkrácený přenos přes AirDrop, e-mailovou bránu, která znovu zakódovala přílohu, vadný sektor USB.

Integrita se zajišťuje podle dostupných možností. Zapisuje se jen tam, kde je k dispozici Web Crypto (každý zabezpečený kontext prohlížeče a moderní Node), a kontroluje se jen tehdy, když jsou přítomné mapa i Web Crypto. Balík bez mapy, například z doby před zavedením integrity, se importuje beze změny: „nelze ověřit“ se nikdy nepovažuje za „poškozené“.

Manifest neuvádí ani sám sebe, ani znovu vygenerovaný `lolly.txt`.

<!--i:eti-download-->
## Pravidla importu

Import běží v jednom ze dvou režimů.

- **Sloučení** používá **Importovat data…** a první připojení Sync, **Přenést to do tohoto zařízení**. Data na cíli zůstanou a nic mimo balíček se nezmění.
- **Nahrazení** používá Sync k tomu, aby zařízení zůstala ve shodě. Převezme ze synchronizované kopie záznam profilu, předvolby, relace, obrázky a volbu aktivního designového systému. Odstraní jen položky, které od poslední synchronizace smazalo jiné zařízení. Obnovení dřívější kopie nejdřív uloží stav zařízení, pak ho uvede do shody s touto kopií a odstraní vše, co v ní není. Co při tom vidí uživatel, popisuje [Synchronizuj svá zařízení](/info/sync.html).

Sloučení zachází s jednotlivými druhy dat takto:

| Data | Již na cíli | Jen v balíku |
|---|---|---|
| Relace (podle slotu) a nahrané obrázky (podle identifikátoru) | Zachová se nověji uložená kopie, takže starší záloha nikdy nepřepíše novější práci. Při stejných nebo neznámých časech se zachová kopie cíle. | Přidají se |
| Složky | Zachová se název a nadřazená složka cíle a složka získá chybějící členy z balíku. Relace zařazená do složky na cíli v ní zůstane. | Přidají se |
| Oblíbené položky (nástroje, assety katalogu a položky Projects) | Sloučí se | Přidají se |
| Šablony, šablony Projects a uživatelské nástroje (podle identifikátoru) | Zachová se záznam cíle. | Přidají se |
| Položky koše | Zachová se položka cíle. | Přidají se, takže položku, kterou bylo možné obnovit v kterékoli instalaci, lze obnovit i nadále. Položka, jejíž složka se na cíli znovu používá nebo jejíž slot v koši cíl už používá, se vynechá. |
| Ostatní pole profilu (jméno, kontaktní údaje, jazyk, příznaky funkcí, skryté nástroje a další nastavení) | Zachová se hodnota cíle. | Převezmou se, pokud je pole cíle prázdné |
| Předvolby (`prefs.json`) | Zachová se hodnota cíle. | Zapíší se, pokud cíl žádné nemá |
| Designové systémy (podle identifikátoru) | Záznam z balíku nahradí záznam cíle. | Přidají se. Aktivní volba balíku se uplatní jen tehdy, když cíl nemá vlastní designový systém. |
| Historie výtvorů | Nověji uložená kopie zůstane aktuální a druhá se zachová jako chráněný koncept. | Přidá se |

**Uložené relace se automaticky znovu propojí se svými obrázky.** Odkazy na assety se uchovávají podle identifikátoru. Most je po obnovení obrázků znovu vyhodnotí, protože URL `blob:` nepřežijí opětovné načtení.

**Záznamy historie se po zápisu nikdy nemění.** Opakovaný import verzí assetů a ID operací nic nepřidá a ID, které už patří jiným bajtům nebo jiné historii, se odmítne a nepřepíše. Nový import totožného aktuálního assetu zachová jeho verzi a změněný aktuální asset musí mít jinou verzi.

**Historie práce má ještě několik pravidel.** Práce, jejíž slot cíl používá pro něco jiného, se přidá jako samostatná práce, a práce v Koši cíle tam zůstane. Když cíl používá ID kontrolního bodu pro jiný obsah, zůstane ten na cíli. Archiv, který neprojde vlastními kontrolami, zastaví import dřív, než se změní jakýkoli profil, relace, asset nebo předvolba, a totožný opakovaný import nezabere další místo.

**Shrnutí hlásí, co se stalo.** Každý import vrací `profile`, `sessions`, `userAssets`, `prefs`, `skipped` a `failedAssets`.

- `failedAssets` počítá nahrané assety, které nešlo obnovit, například protože je úložiště zařízení plné.
- `skipped` počítá části z novější verze zápisu, které toto sestavení nepoznalo. Aplikace počet ukáže („… · N newer items skipped“).
- S historií souborů přidává souhrn `assetVersions`, `fileOperations`, `fileBatches` a `failedHistory`. Plné úložiště nebo konflikt neměnného ID může vést k částečné obnově a aplikace pak požádá, aby si člověk nechal původní zálohu.
- S historií práce přidává `revisions` a `recoveryDrafts`, které počítají jen to, co přidal tento import, a `added`, `kept`, `replaced`, `copies` a `hidden` podle toho, jak se která práce sloučila. `skippedCheckpoints` počítá kontrolní body, jejichž ID cíl používá pro jiný obsah, a `historyLeftOut` starší kontrolní body a koncepty, které se do prostoru pro historii na zařízení nevešly.
- Import s nahrazením přidává `removed` a `failedRemovals`.

Obnova není jediná transakce napříč úložišti profilu, relací, assetů a historie. Cloudová synchronizace po částečné nebo nepodporované obnově **neposune** svou použitou revizi, takže kopie zůstává k dispozici pro další pokus.

<!--i:eti-unlink-->
## Co se nepřenáší

- **Mezipaměti katalogu** (stažená metadata a data assetů, index nástrojů), které si cíl synchronizuje znovu.
- **Nástroje a assety katalogu**, u kterých se předpokládá, že na cíli jsou. Tokeny značky, písma a loga přidané uživatelem jsou uživatelské assety a součástí balíčku jsou.
- **Adresy `blob:` a object URL**, které most při načtení vytvoří znovu.
- **Originály převodů, aktivní rezervace běžících operací a přístupové nebo podpisové tajné údaje uložené jen v počítači.** To není přenosná historie. Uložený výsledek je kopie a neznamená, že se zálohoval původní zdroj.
- **Počítadlo exportů**, denní počítadlo pro názvy stažených souborů v `localStorage` (`lolly-export-seq`). V `PREF_KEYS` záměrně není, takže se do balíčku nikdy nedostane.

Ukazatel úložiště používá stejné rozdělení. Saved sessions, My images a File results & versions se zahrnou do balíčku. Mezipaměť assetů, náhledy nástrojů a položky připnuté pro offline použití lze znovu vytvořit a zůstávají na zařízení.

![Ukazatel úložiště rozdělující data tohoto zařízení do pojmenovaných kategorií, se Saved sessions a My images sledovanými odděleně od Asset cache, zde v čerstvé instalaci, kde jsou všechny kategorie ještě prázdné](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=1440&height=1600&dpi=192&waitMs=2600&format=svg&css=%5Bdata-store-group%3Dmove%5D%2C.storage-actions%2C.store-selbar%7Bdisplay%3Anone%7D&cropSelector=.store-meter&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&dark=1&filename=ce-storage-categories)

<!--i:eti-building-->
## Data organizace s Lolly Work

Tento balíček zálohuje osobní knihovnu zařízení. Není to záloha instance **Lolly Work**. Účty organizace, pravidla přístupu, sdílené projekty, verze katalogu, schválení, úlohy vykreslování a auditní záznamy ukládá tato služba. Přístup ke sdílené práci získáš zpátky, když se znovu připojíš a přihlásíš. Import osobního balíčku ho nedává.

Provozovatelé zálohují, uchovávají a mažou serverová data podle vlastních průvodců Lolly Work: [Zálohování a obnova](/info/work-operations.html#backup-and-restore) a [Úložiště a životní cyklus dat Lolly Work](/info/work-data-lifecycle.html). Vymazání nebo export dat zařízení žádnou z těchto serverových operací neprovede.

<!--i:eti-monitor-->
## Napříč prostředími aplikace

`data-transfer.ts` čte a zapisuje jen přes most schopností (`host.profile`, `host.state`, `host.assets`) a sdílené předvolby v `localStorage`. Stejný modul čte a zapisuje společný obalový formát na webu i v desktopových a mobilních aplikacích, nad IndexedDB nebo souborovým úložištěm. Volitelné části historie se objeví jen tam, kde je dostupný jejich adaptér. Import označí nepodporovanou část jako přeskočenou. Sada testů bez grafického rozhraní ověřuje společné části proti mostu v paměti a transakce historie mají také testy ve skutečném prohlížeči.

Na dvě prostředí aplikace se tato záruka nevztahuje:

- **Jednorázové CLI** nemá co exportovat: jeho stav je v paměti a trvá jedno spuštění.
- **TUI** uchovává stav v `~/.lolly` (relace, složky, profil). Jeho zobrazení Profile zapisuje vlastní, jednodušší archiv zálohy: `saved-state/<slot>.json` pro každou relaci a k tomu `profile.json` a `folders.json`, bez manifestu, bez `formatVersion` a `minReader` a bez mapy integrity. Čtečka tohoto formátu takový archiv odmítne jako „not a Lolly backup“, i když jsou názvy podobné (`lolly-backup-<stamp>.zip`). O tom, že oba formáty nejsou sjednocené, víme.

<!--i:eti-clock-->
## Zatím nepřenosné

Nové druhy přenosných dat se mohou později přidat jako rozšiřující části (nové `formatVersion`, stejné `minReader`). Designové systémy už takto součástí jsou, jako `design-systems.json` spolu s uživatelskými assety.

Dva názvy jsou vyhrazené pro data, která v balíčku zatím nejsou:

- **`tokens.json`** by obsahoval dokument designových tokenů [W3C DTCG](https://tr.designtokens.org/format/) s jeho skupinami, sadami a motivy, tedy formát, který [Penpot importuje a exportuje](https://help.penpot.app/user-guide/design-systems/design-tokens/). Vlastní tokeny značky uživatele už jsou v `assets.json` jako asset `user/tokens/brand` a tokeny designového systému jsou v jeho záznamu.
- **`penpot/`** je vyhrazený pro načtený soubor Penpot nebo jeho část důležitou pro Lolly, zpřístupněnou jako nástroj.

<!--i:eti-history-->
## Části historie

Obě části historie jsou volitelné a mají vlastní verze.

::: details Historie práce (v3)
Ruční zálohy z webové instalace s historií práce obsahují `revision-history.json` s vlastním schématem `{ version: 1, documents, revisions, recoveries }`. Jsou v něm uchovaná ID, kanonické snímky vstupů, označení verzí, rastrové náhledy a oddělené koncepty jednotlivých autorů. Historie na zařízení uchovává také náhledy SVG. Ty zůstávají mimo archiv, takže soubor přijme každá čtečka formátu. Když archiv neobsahuje aktuální obrázek relace, uloží se obrázek do jejího řádku v `sessions.json` jako data URL v poli `thumb` a obnova ho vrátí do stavu této relace. Sestavení před 1.2.2 tento řádek přeskočí, stejně jako každý řádek, který archiv obsahuje, a obnoví relaci bez obrázku. Adaptér historie zachytí aktuální relace a jejich poslední verze v jedné čtecí transakci a `sessions.json` používá stejné aktuální snímky pro starší čtečky.

Obnova před uložením archivu v jediné transakci kontroluje SHA-256 dat a počty bajtů, jedinečné identity, vztahy dokumentů a nejnovějších revizí, návaznost předků, časová razítka, typy náhledů a limity. Odkazy na předky odstraněné při zhušťování mohou chybět. Stávající aktuální práce se nikdy nenahradí bez upozornění: pokud je dílo na obou stranách, strana, která nezůstane aktuální, se stane chráněným konceptem.

Archiv má limit přenosu 384 MiB. Limity úložiště se dodržují, aniž by se uchované kontrolní body zkracovaly. Export zapisuje `revision-history.json` a `sessions.json` po částech, se stejnými bajty, jaké dá jediné `JSON.stringify`, takže celý text souboru nikdy není v paměti. Soubor historie, který by limit překročil, se v tu chvíli zahodí a dál se jen počítá jeho velikost. Archiv se pak vytvoří znovu bez nejstarších automatických kontrolních bodů a souhrn exportu je uvede jako `checkpointsLeftOut`, nebo se archiv odmítne.

Prostředí aplikace bez této schopnosti obnoví běžné relace a označí část historie jako přeskočenou. Historie v nativním souborovém systému zůstává nepodporovaná, dokud její adaptér neposkytne trvalé transakce historie. Hosté v soukromé spolupráci nemají trvalou historii ani archiv pro obnovu.

Osobní synchronizace snímků vynechává historii tvorby. Použití snímku na místní dokument s historií uchová jeho předchozí pracovní stav jako samostatný koncept pro obnovu a zneplatní token pro zápis každého otevřeného editoru. Jeho neměnné kontrolní body zůstávají na zařízení. To chrání místní historii při nahrazení snímkem. Neslučuje to souběžné historie zařízení.

Historické odkazy na assety se uchovávají, vykreslování ale assety dál hledá v existující knihovně cíle. Přesné původní bajty assetů ani původní vykreslení nástrojů tento archiv zatím nezaručuje. Bajty verzí assetů a souborových výsledků mají vlastní část zálohy.
:::

::: details Uložené verze a souborové výsledky (v2)
Volitelná část s historií obsahuje `{ version: 2, assetVersions: [...], operations: [...], batches: [...] }` a čtečky přijímají i starší podobu history-v1 bez dávek. Každý snímek uvádí stálé ID assetu a přesnou verzi, čas uložení, délku v bajtech a SHA-256 v šestnáctkové soustavě a záznam assetu, jehož `_file` a volitelné `_credentialFile` odkazují na binární části. Operace obsahují původní údaje o souboru, požadavek, zprávu, časová razítka a volitelný výsledek `_file`. Názvy úložišť, popisovače OPFS a rezervace běžících operací zahrnuté nejsou. Čtečky, které znají jen historii v1, novou verzi odmítnou ještě před importem, takže se příslušnost k dávce nikdy neztratí potichu.

Manifesty dávek zaznamenají každý vybraný zdroj ještě před zpracováním, včetně souborů, které se nikdy nepřečetly, zrušených položek, případů, kdy nešlo rezervovat místo pro výsledek, a přerušené práce. Každá položka má stálé ID operace, odkaz na zdroj a údaje o něm, požadovaný název výstupu a závěrečnou zprávu. Nepřečtený zdroj má udané údaje, ne vymyšlený otisk. Import ověří identitu položky a její shodu s případnou přiloženou zprávou o operaci. Zprávy z Lolly Batch zůstanou dostupné, i když se jednotlivé výsledky odstraní, ale potvrzení neznamená, že jsou bajty výstupu stále uložené.

- **Nejprve validace.** Každý známý záznam historie, zpráva a odkazovaný soubor se ověří před jakýmkoli zápisem importu profilu nebo assetů. Chybějící bajty a neshoda SHA-256 způsobí selhání i tehdy, když obalový formát nemá mapu integrity. Extrahované údaje o původu zůstávají poli bajtů, včetně importů ze starších zapisujících klientů, které je serializovaly jako objekty s číselnými klíči.
- **Běžící práce.** Běžící operace se v záloze stanou přerušenými záznamy se zprávou o selhání a bez výsledku. Obnova nikdy znovu nespustí práci na pozadí ani neimportuje aktivní pronájem. Opakování znamená znovu vybrat původní soubor a ověřit ho podle zaznamenaného SHA-256, pokud je dostupný.
- **Úložiště.** Obnovené výsledky ukládají své bajty a metadata společně do IndexedDB. Běžné nové výsledky používají OPFS, kde je dostupné, jinak IndexedDB. Import nikdy nenahradí stávající aktivní operaci.
- **Limity zálohy.** Export průběžně zapisuje tyto bajty do archivu, ale obnova stále rozbaluje celou zálohu v paměti, takže limity zůstávají: **256 MiB dat historie**, **4 MiB metadat historie**, nejvýše **100 operací**, **100 dávek** a **2 000 snímků**. Export výslovně odmítne příliš velkou nebo neúplnou historii a nikdy ji bez upozornění nevynechá. Před odstraněním starších místních kopií si důležité verze a výsledky stáhni jednotlivě. Tyto limity nejsou zárukou maximální spotřeby paměti změřené na telefonech.
- **Místní kapacity.** Místní historie výsledků má vyhrazených 512 MiB a limit 100 záznamů. Snímky assetů mají samostatných 512 MiB a nejvýše 20 historických verzí na asset a bajty extrahovaných údajů o původu se do této kapacity započítávají. Obnova tyto limity dodržuje a nikdy bez upozornění neodstraní stávající uživatelská data.
- **Metadata dávek.** Místní metadata dávek mají samostatných 4 MiB, nejvýše 100 manifestů a 20 položek na dávku. Čekající položky rezervují kapacitu metadat s limitem 32 KiB na zprávu každé položky. Jde o logickou kapacitu, ne záruku místa na disku v prohlížeči: skutečné překročení kvóty se zobrazí a zpráva v paměti zůstává ke stažení. Opakování položky dávky vytvoří novou dávku bez přepsání staré zprávy. Odstranění záznamu dávky neodstraní bajty jednotlivých výsledků ani assety knihovny.
- **Výsledky v knihovně.** Převedené výsledky lze přidat do knihovny bez normalizace nebo nového kódování, s připojenými hashi zdroje a výstupu a vazbou na operaci. Opakované přidání znovu použije nezměněnou kopii a upravená kopie se nikdy nepřepíše. Rastrové obrázky mohou založit nový dokument Lolly Design, který používá aktuální ID assetu knihovny. Vynucování přesně určených verzí v celém běhovém prostředí Lolly Design a při práci přes URL je samostatný úkol. Výsledky SVG, HTML, PDF a ZIP se uchovávají jako souborové assety bez interpretace obsahu, nepovyšují se na důvěryhodný interaktivní nebo vektorový obsah.
- **Kde to lidé najdou.** **Convert → Recent file operations** ukazuje využití historie, zprávy, stahování a správce verzí, který najde i starší verze odstraněných assetů knihovny. Obnova snímku vytvoří novou aktuální verzi a vybraný snímek uchová. **Settings → Preferences → Storage** počítá výsledky a verze odděleně od postradatelných mezipamětí.
- **Úklid.** Výslovně spuštěný úklid dočasných souborů odstraní jen bajty vlastněné operací, na které nic neodkazuje. Aktuální záznamy chrání své soubory a nedávné soubory OPFS mají hodinovou ochrannou lhůtu. Uložené výsledky a snímky assetů se automaticky nemažou.

Starší čtečky dál přijímají obálku v2 (`minReader: 1`) a obnoví části, které znají. Nepodporované části historie započítají jako přeskočené. Úplná obnova historie potřebuje shell s adaptérem `fileHistory`. Ten je vnitřní součástí shellu, ne schopností `HostV1` dostupnou nástrojům. Skutečnou obnovu mezi dvěma zařízeními pokrývá místní testovací kontrola v Chromiu. Obnova v nainstalovaných aplikacích pro počítač, iOS a Android na samostatné převzetí teprve čeká.
:::

<!--i:eti-code-->
## Reference

- Modul: `shells/web/src/data-transfer.ts` (`exportBackup`, `importBackup`, `BACKUP_FORMAT`, `BACKUP_FORMAT_VERSION`, `BACKUP_READER_VERSION`; funkce pro pojmenování `backupFilename()` je interní).
- Test kontraktu: `tests/data-transfer.test.ts`, pokrývá export a zpětný import, slučování, integritu, dopřednou kompatibilitu a kontrolu verze čtečky.
- Testy kontraktu historie: `tests/file-history-backup.test.ts`, `tests/file-batch-history.test.ts` a `tests/file-result-library.test.ts`. Akceptační testy v prohlížeči: `tests/file-history.browser.test.ts`, `tests/file-batch-history.browser.test.ts` a `tests/file-result-reuse.browser.test.ts`.
- Použitá rozhraní mostu: `host.profile`, `host.state` a `host.assets`; viz [Host API](/info/host-api.html).
