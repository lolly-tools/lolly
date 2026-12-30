# Hanapin at bawiin ang gawa mo

Nasa browser o app na ginamit mo ang gawa mo. Hanapin ang kaso mo sa table:

| Ang ginawa mo | Saan titingin |
|---|---|
| Pinindot ang **I-save bilang** o **I-save** | [**Mga Project**](#find-something-you-saved) |
| Pinindot ang **I-download** | Ang [downloads folder](#find-a-file-you-downloaded) mo, at **Mga asset** |
| Hindi nag-save, sa [tool na nagse-save habang gumagawa ka](#which-tools-save-as-you-work) | **Mga Project** at [**Kasaysayan**](#go-back-to-an-earlier-version) |
| Hindi nag-save, sa ibang tool | Ang tab na pinagtrabahuhan mo, hanggang isara mo ito |
| Dinelete ito sa app | [**Trash**](#get-back-something-you-deleted), sa loob ng 30 araw |

::: figure find-your-work-places
Saan itinatago ng Lolly ang gawa mo
:::

Kapag naka-on ang [Sync](/info/sync.html), nasa iba mo pang device ang gawa mo.

::: details Hanapin ang shared na gawa sa Lolly Work (opsyonal)
Mag-sign in sa Lolly ng organisasyon mo at tumingin sa **Mga Project → Mga team project**. Makikita mo ang mga session na may access ka, sa kahit anong device. Hindi ibinabalik ng pag-sign in ang personal mong gawa.

Sa [work collab](/info/collaborate.html#collabs-through-lolly-work-optional), hintayin ang **Saved to work** bago ka umalis. Kung nawawala ang isang shared na project, tingnan kung nasa tamang workspace ka, pagkatapos ay itanong sa operator nito ang access. Hindi inaalis ng pagbura ng browser data ang kopya sa server ng organisasyon.
:::

<!--i:eti-search-->
## Hanapin ang na-save mo

1. Pindutin ang **Home** sa kaliwang itaas ng tool.
2. Buksan ang tab na **Mga Project**, isang folder icon sa phone.
3. Buksan ang folder ng project, o mag-type sa search bar sa ibaba ng screen.

Ang pangalan ng file na tinype mo ang pangalan ng item, o ang pangalan ng tool kung wala kang tinype. Bumabalik ang bawat setting pagbukas mo ng item.

Kung hindi mo mahanap ang isang item:

- Tumingin sa [Trash](#get-back-something-you-deleted).
- Ang folder na iyon at ang mga subfolder nito lang ang sakop ng paghahanap sa loob ng folder. Piliin ang **Search all projects** para tumingin sa iba pa.
- Walang laman sa simula ang ibang browser, private window o ibang device. Gamitin ang [Sync](/info/sync.html) o [ilipat ang gawa mo](#move-your-work-to-another-device).
- I-check kung aling account at workspace ang nakabukas.

::: details Paggamit ng Mga Project

- **Mga folder.** Ilagay ang mga session sa folder, at ang mga folder sa ibang folder. I-drag ang tile sa folder o piliin ang **Ilipat sa…**. Iaalok pagkatapos ng mensahe ang **I-undo**.
- Nasa **Mga opsyon sa pagtingin**, ang button na may mga slider sa kanang itaas, ang **Grid**, **Card** at **Listahan**. Ayusin ayon sa pangalan, petsa ng pagdagdag, huling pagbabago, laki o, sa loob ng folder, ayon sa tool.
- Binubuksan ng **Bagong asset** ang picker. Piliin ang **Mga template** para magsimula sa na-save na template.
- **Pumili ng ilan** sa desktop: i-check ang mga tile, mag-drag ng kahon sa paligid ng mga ito o mag-Shift-click. Pagkatapos ay piliin ang **I-render ang selection**, **Ilipat sa…**, **Bagong folder** o **I-delete**.
- Binubuksan ng **I-edit nang sabay** ang dalawa hanggang walong session nang magkakatabi. Binubuksan ng **I-edit bilang sheet** ang anumang napili bilang mga row sa batch grid.
- Ine-export ng **I-render ang folder** ang bawat session sa folder at mga subfolder nito bilang isang `.zip`.
- Nasa **menu ng tile** ang **Ibahagi ang link**, **Palitan ang pangalan**, **I-duplicate** at **Ilipat sa…**. I-right-click ang tile, o pindutin ang **•••** sa phone. Hindi kasama sa link ang mga larawan mula sa device mo. Tingnan ang [Pagbabahagi ng gawa mo](/info/using.html#sharing-your-work).
- Ipinapakita lang ng **Tingnan ang mga session** ang gawang galing sa ilang tool. I-check muna ang mga tool sa gallery.

![Mga opsyon sa pagtingin sa Mga Project](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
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
## Kung isinara mo ang tab o umalis sa tool

- **Isinara mo ang tab.** Wala na ang gawang hindi na-save, maliban sa [mga tool na nagse-save habang gumagawa ka](#which-tools-save-as-you-work). Buksan ang gawang iyon mula sa **Mga Project**.
- **Ni-reload mo ang pahina.** Bumabalik ang mga setting mo. Sa tool na hindi nagse-save habang gumagawa ka, nawawala ang mga larawan at file mula sa device mo, pati ang text sa iisang linya na lampas sa 150 character.
- **Pinindot mo ang Home o ang back button sa app.** Nagtatanong ang Lolly tungkol sa mga pagbabagong hindi na-save. Sine-save ng **Save & leave** ang mga ito at itinatapon ng **Umalis pa rin**.

::: warning Hindi muna nagtatanong ang pagsara ng tab
Hindi kailanman nagtatanong ang pagsara ng tab, pag-reload at ang sariling Back button ng browser mo. Pindutin ang **I-save bilang**, o ang **I-save** sa export panel, bago ka umalis sa tool.
:::

**Kung napindot mo ang Umalis pa rin nang hindi sinasadya**, buksan ang pahinang **Kasaysayan**, hanapin ang mga pag-edit sa ilalim ng **Mga pagbabago** at pindutin ang **Buksan bilang kopya**. Itinatago ng Kasaysayan ang mga itinapong pag-edit sa loob ng 30 araw, sa mga tool lang na nagse-save habang gumagawa ka.

::: details Aling mga tool ang nagse-save habang gumagawa ka
Sa web app, nagse-save habang gumagawa ka ang bawat tool na gumagawa ng dokumento, tulad ng Lolly Design, Lolly Chart, Text at QR Code. Idinaragdag ng unang pagbabago mo ang gawa sa **Mga Project**.

Hindi nagse-save habang gumagawa ka ang mga ito:

- mga tool na gumagana sa file na dala mo, tulad ng Redact o Sign. Hindi kailanman nagtatabi ang Lolly ng kopya ng file na iyon.
- mga tool na nagre-record, tulad ng Record at Lolly Screen Capture
- tool na walang mababago, tulad ng Countdown
- ang mga desktop at mobile app
- anumang tool habang may kasabay kang gumagawa nang live

Nagsisimula ng bagong gawa ang pagbukas ulit ng tool mula sa home screen. Buksan ang nauna mula sa **Mga Project**.

**Hindi itinatago ng 3D at Lolly Darkroom** ang file na nilo-load mo sa mga ito, tulad ng 3D model o LUT. Itabi ang orihinal, dahil hihingin ulit ng tool ang file na iyon.

**Kapag naka-on ang Sync**, napupunta sa iba mong device ang gawa. Nananatili sa device kung saan ginawa ang mga naunang bersyon nito.

**Sa dalawang tab**, ang huling save ang itinatago. Nasa ilalim ng **Mga protektadong draft** sa Kasaysayan ang isa pang gawa, kasama ang **Buksan ang draft bilang kopya**.
:::

::: details Kung kailan mo kailangang ikaw ang mag-save
Ipinapakita ng tala sa tabi ng mga control sa pag-edit kung ano ang dapat itabi.

- **Tool na gumagana sa file mo:** i-save ang mga setting mo at itabi ang orihinal na file.
- **Tool na nagre-record, o utility na walang I-save:** i-save o i-download ang resulta bago ka umalis.
- **Pribadong collab na sinalihan mo:** pansamantala ang kopya mo. Mag-save ng sa iyo bago matapos ang session. Nasa taong nag-imbita sa iyo ang dokumento at ang kasaysayan nito.
:::

<!--i:eti-download-->
## Hanapin ang na-download mong file

Tingnan ang listahan ng mga download ng browser mo. Hindi nalalaman ng Lolly kung saan inilagay ng browser ang file.

Kung walang lumabas na file, pindutin ang **Subukan muli ang download**, sa ilalim ng **I-download**, bago ka umalis sa tool. Sa Chrome, Edge at iba pang Chromium browser, puwede kang pumili ng folder gamit ang **I-save ang file…**.

Itinatabi rin ng Lolly ang:

- **Isang kopya ng file**, sa **Mga asset** sa ilalim ng **Ang iyong mga upload**. Nagtatanong muna kapag video o file na lampas sa 50 MB, at hindi kinokopya ang zip. Para itigil ang mga kopya, i-off ang **I-save ang mga render ko sa library ko** sa **Mga Setting → Mga preference → Mga render mo**.
- **Ang mga setting ng huling 24 na download mo**, sa ilalim ng **Kamakailang mga export** sa **Mga Project**. Hindi kasama ang mga larawan at file mula sa device mo.

::: details Sa mga desktop at mobile app

- **Desktop:** napupunta ang mga file sa folder na **Lolly** sa loob ng **Downloads** folder mo. Pindutin ang **Ipakita sa folder** sa ilalim ng **I-download**, o piliin ang **Open Exports Folder** sa menu na **Window** o **Exports**. Naka-save bilang “name (1)” ang pangalawang file na may parehong pangalan.
- **iPhone at iPad:** napupunta sa **Photos** ang mga larawan at video. Nasa **Files** app din ang bawat file, sa ilalim ng **Lolly**. Nakakapagdagdag ang Lolly sa Photos pero hindi nito nababasa ang library mo. Para sa ibang file, o kung walang pahintulot, bumubukas ang share sheet. Para baguhin ang pahintulot, buksan ang **Settings → Apps → Lolly → Photos** sa device mo.
- **Android:** bumubukas ang share menu. Piliin kung saan pupunta ang file.

Sa iPhone, iPad at Android, pinapalitan ng bagong file ang naunang file na may parehong pangalan.
:::

<!--i:eti-history-->
## Bumalik sa naunang bersyon

Sa [mga tool na nagse-save habang gumagawa ka](#which-tools-save-as-you-work):

1. Pindutin ang **Kasaysayan**, ang button na orasan sa tabi ng **I-undo** at **I-redo**. Sa phone, pindutin muna ang **•••**.
2. Hanapin ang bersyon ayon sa petsa at oras nito.
3. Pindutin ang **Buksan bilang kopya**. Nasa **Mga Project** ang kopya, at hindi nagbabago ang gawang nakabukas.

Para magtabi ng bersyon, pindutin ang **Name version**, mag-type ng pangalan at pindutin ang **Keep milestone**.

Sa kahit anong tool, binabalikan ng **I-undo** ang huling 100 pagbabago mo hanggang umalis ka sa tool o mag-reload. Kapag naka-on ang Sync, ibinabalik ng [**Ibalik ang naunang kopya**](/info/sync.html#how-sync-keeps-your-work-safe) sa isang mas maagang araw ang lahat ng nasa device.

::: details Ang History panel at ang pahinang Kasaysayan
**Ang panel.** Sa Lolly Design, nasa bar sa itaas ang **Kasaysayan**. Sa mga tool na walang **I-undo**, nasa tabi ito ng **Home**.

- Kinukuha ang mga row na **Awtomatikong checkpoint** habang gumagawa ka. Ang mga row na **Naka-save na version** ay ang mga oras na nag-save ka.
- Nasa **Mga protektadong draft** ang mga huling pag-edit mo sa pagitan ng mga checkpoint.
- Tinutulungan ka ng **Lolly Compare** at **I-check ang mga asset** na pumili ng bersyon.
- Ipinapakita ng **Lahat ng kasaysayan sa device na ito** ang bawat gawa.

**Ang pahina.** Sa web app, pindutin ang button na orasan sa kanang itaas ng home screen, o buksan ang `#/history`.

- Nasa **Kamakailan** ang mga gawa mo, na may **Ipagpatuloy**.
- Nasa **Mga pagbabago** ang mga checkpoint, download at resulta ng Convert. May **Reopen settings** ang download.
- Nasa **Milestones** ang mga pinangalanang bersyon.

Sa mga desktop at mobile app, binubuksan ng button na orasan ang **Ang kamakailan mong gawa**, kasama ang mga pinakabago mong na-save na session at export.

**Gaano katagal itinatago ang mga bersyon.** Nagtatabi ang Lolly ng isang awtomatikong checkpoint bawat minuto para sa huling oras, isa bawat oras para sa huling araw, isa bawat araw sa loob ng 30 araw, pagkatapos ay isa bawat linggo. Nananatili ang lahat ng na-save at pinangalanang bersyon. Kapag nag-delete ka ng gawa, napupunta sa **Trash** ang mga bersyon nito.

Kapag puno na ang Kasaysayan, inuunang alisin ng Lolly ang mga pinakalumang awtomatikong checkpoint ng mga gawang 30 araw mo nang hindi binubuksan. Itinatago pa rin bilang kasalukuyang gawa ang isang save, at nagpapakita ng tala ang Kasaysayan kung hindi nito naitago ang save na iyon bilang bersyon.
:::

<!--i:eti-folder-move-->
## Ilipat ang gawa mo sa ibang device

| Para | Gamitin |
|---|---|
| Panatilihing magkakapareho ang mga device mo | [Sync](/info/sync.html) |
| Ilipat ang lahat nang isang beses | **I-export ang data ko**, sa ibaba |
| Magpadala ng isang design o project | [Isang .lolly file](/info/using.html#the-lolly-file) |

1. Sa lumang device, buksan ang **Mga Setting → Mga preference → Imbakan** at pindutin ang **I-export ang data ko** sa ilalim ng **Ilipat sa ibang device**. Makakakuha ka ng isang `.zip` file.
2. Kopyahin ang file sa bagong device.
3. Sa bagong device, pindutin ang **I-import ang data…** sa parehong lugar, piliin ang file at pindutin ang **I-import**.

Walang dine-delete ang pag-import. Kapag nasa dalawang device ang isang item, ang mas bagong save ang itinatago. Nananatili ang mga detalye mo sa bagong device, at pinupunan ang mga blangko.

::: details Ano ang nasa backup file

- **Nasa file:** profile mo, mga folder, Trash, mga template at paborito; mga na-save na session; mga na-upload na larawan, font at logo; mga kopya ng download mo; mga design system; mga preference; mga resulta ng Convert; at kasaysayan ng bersyon mula sa web app.
- **Wala sa file:** mga pag-sign in, key, sync passphrase, listahan ng mga huling download, mga download para sa offline at mga AI model.
- Sa file na ito lang nakalagay ang **kasaysayan ng bersyon**, hindi sa Sync o sa `.lolly` file. Kung napakalaki ng kasaysayan, hindi isinasama ang mga pinakalumang awtomatikong checkpoint, at ipinapakita ng export kung ilan.
- Bumubukas din sa **I-import ang data…** ang **kopya ng Sync**. Kailangan ng passphrase mo ang naka-encrypt na kopya.
- Nagdaragdag ang **Export my data & render everything** ng pangalawang zip, na may tapos na file ng bawat na-save na session.
- May sariling format ng backup ang **terminal app**, na hindi nababasa ng ibang app.

Nasa [Paglilipat ng data](/info/data-transfer.html) ang buong format.
:::

<!--i:eti-globe-->
## Kung buburahin mo ang browser data mo

::: warning Inaalis ng pagbura sa data ng site na ito ang gawa mo
Hindi maibabalik ng Lolly ang gawa mo. Pindutin muna ang **I-export ang data ko** sa **Mga Setting → Mga preference → Imbakan**, at itabi ang file sa ibang lugar.
:::

Mawawala ang na-save na gawa, mga larawan, font, design system, kasaysayan ng bersyon at mga download para sa offline. Nasa iyo pa rin ang mga file na na-download mo, ang file mula sa **I-export ang data ko**, ang kopya ng [Sync](/info/sync.html) at ang mga link na ibinahagi mo.

![Imbakan sa Mga Setting, sa phone](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

Ang **Burahin ang lahat ng aking data**, sa ibaba ng Imbakan, ay humihiling na mag-type ka ng salita at ino-off nito ang Sync. Pagkatapos ay inaalis nito ang parehong mga bagay sa browser, pati ang profile, mga setting, Trash, mga resulta ng Convert at mga AI model mo.

**Kapag kaunti na ang espasyo**, puwedeng kusang burahin ng browser ang storage ng Lolly. Para hilingin sa browser na itago ang gawa mo, buksan ang **Mga Setting → Mga preference → Magagamit offline** at pindutin ang **Protektahan ang mga download**. Kung nakikita mo roon ang **Protected**, pumayag na ang browser. Kung hindi, magtabi ng bagong export.

Hindi nagagalaw ang mga desktop at mobile app ng pagbura sa web browser. Nasa [Mga Setting](/info/dashboard.html#storage) ang mga button na nagpapaluwag ng espasyo.

::: details Saan itinatago ng mga desktop at mobile app ang mga na-save na session
May isang file para sa bawat na-save na session, sa folder na `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, o ang parehong path sa ilalim ng `$XDG_DATA_HOME`
- iPhone, iPad at Android: ang sariling storage ng app, na hindi ipinapakita ng Files app

Nasa `saved-state/previews/` ang mga larawan ng mga session. Nasa internal storage ng app ang mga na-upload na larawan at design system. [Parehong folder ang binabasa](/info/cli-reference.html#where-saved-sessions-live) ng terminal app at ng command line.
:::

<!--i:eti-trash-->
## Ibalik ang binura mo

Pindutin ang **I-undo** sa mensaheng lumalabas pagkatapos mag-delete. Kung mamaya pa, sa loob ng 30 araw:

1. Buksan ang **Trash** sa **Mga Project**, sa **Mga asset → Ang iyong mga upload** o sa **Mga Setting → Mga preference → Imbakan**.
2. Pindutin ang **I-restore** sa tabi ng item. Babalik ito sa folder nito.

Napupunta sa Trash ang mga na-save na session, folder, upload at font, at kasama ng session doon ang kasaysayan ng bersyon nito. Tuluyang nag-aalis ng mga item ang **I-delete nang tuluyan** at **I-empty ang Trash**.

::: warning Agad ang ilang pag-delete
Hindi napupunta sa Trash ang design system, logo o profile photo mo. Agad ding nagde-delete ang command line at ang terminal app.
:::

Maibabalik ng file mula sa **I-export ang data ko**, o ng **Ibalik ang naunang kopya** sa Sync, ang wala sa Trash.
