# Mga tanong & sagot

Mga madalas itanong, na ni-render bilang accordion sa `/info/start/faq.html`.

**Paano panatilihin:** bawat `##` heading sa ibaba ay tanong. Lahat ng nasa ilalim ng heading,
hanggang sa susunod na `##`, ang sagot. Ginagamit ng mga sagot ang magaan na markdown ng site:
paghiwalayin ang mga talata gamit ang blangkong linya. Magdagdag, mag-alis o mag-ayos ng pagkakasunod ng mga tanong dito at
patakbuhin ulit ang `pnpm run build:info` (o `pnpm run dev:web`).
Binabalewala ng build ang lahat ng nasa itaas ng unang `##` (ang pamagat na ito at mga talang ito).

Ang pagkakasunod ay para sa baguhan: ang kapalit muna, saka ang mga file mo, saka ang pagkuha
at pagpapatakbo ng Lolly, saka ang mga organisasyon, saka kung paano ito ginawa. Ang anchor ng bawat tanong
ay binubuo mula sa tanong sa English sa parehong posisyon, kaya pinapanatili ng salin ang
pagkakasunod sa English.

## Bakit libre ito? Ano ang kapalit?

**Ginawa namin ang Lolly para sa sarili namin.** Kailangan ng SUSE ng libo-libong file na sumusunod sa brand, na ginagawa nang walang ipinapasa sa mga panlabas na serbisyo. Kaya gumawa kami ng tool na ginagawa ang lahat sa device, at inilabas ito bilang open source, tulad ng lahat ng iba pa naming ginagawa. Patuloy namin itong pinapanatili dahil ginagamit namin ito araw-araw. **Walang obligasyon:** gumagana ang lahat ng narito, kasama man kami o wala.

Pinapanatili ng bawat na-release na bersyon ang open-source na lisensya nito, kaya walang makakabawi ng kopyang ginagamit mo na.

## Gaano karami ang pinananatiling pribado ng SUSE? (o kailan ang biglaang pagbawi)

Open source ang engine, ang mga app, ang mga schema at ang mga pangkalahatang tool. Pinananatiling pribado ng SUSE ang mga trademark nito, ang mga tool na may brand nito at ang gawaing nagkokonekta sa Lolly sa sariling mga IT system ng SUSE.

Noong isinara ng ibang kumpanya ang source ng enterprise Linux nito noong 2023, isa ang SUSE sa nagtatag ng [OpenELA](https://openela.org) para manatiling bukas ang code na iyon.

## Bakit "Lolly Tools" ang pangalan?

Sa Australia, New Zealand at Britain, kendi ang lolly. Naghihintay ang tool hanggang kunin mo ito, at hindi tumatakbo o nagmamasid sa iyo ang Lolly habang hindi mo ginagamit.

## Bakit berde ang lahat?

Nagbubukas ang lolly.tools sa [Lolly Demo](/info/lolly-demo.html), isang sample na design system na berde ang pangunahing kulay. Pumili ng ibang [colourway](/info/colourways.html), o lumipat sa sarili mong design system sa [Mga Setting → Mga sistema ng disenyo](/#/settings?focus=design-systems-section).

## Puwede ko bang gamitin ang sarili kong brand?

Oo. Gumagawa ang **Lolly Design System Setup** (`#/start`) ng design system mula sa isang kulay, design tokens file o tapos na design. Gagamitin ng bawat tool ang design system na iyon. Nasa [Ilagay ang brand mo](/info/quickstart.html#put-your-brand-in) ang mga hakbang.

May lock ang design system na galing sa organisasyon mo at hanggang tingin lang ito. Gumawa ng nae-edit na kopya para mabago ito.

## Nasaan ang ginawa ko kahapon?

- **Pinindot mo ang I-save o I-save bilang:** buksan ang **Mga Project** sa home screen, sa parehong browser o app.
- **I-download lang ang pinindot mo:** tingnan ang downloads folder mo, pagkatapos ay ang **Mga asset**.

Saklaw ng [Hanapin at bawiin ang gawa mo](/info/find-your-work.html) ang bawat sitwasyon.

## Isinara ko ang tab. Nawala ba ang gawa ko?

Nasa **Mga Project** ang na-save na gawa. May mga tool na [nagse-save habang nagtatrabaho ka](/info/find-your-work.html#which-tools-save-as-you-work), at nasa **Mga Project** din ang hindi pa na-save na gawa sa mga iyon. Sa ibang tool, nawawala ang hindi na-save na gawa kapag isinara mo ang tab, kaya pindutin muna ang **I-save bilang**.

## Paano ko papalitan ang wika?

Buksan ang menu sa sulok sa itaas ng home screen at piliin ang **Wika**. May 27 wika ang Lolly. May sariling button ng wika ang mga gabay na ito sa tabi ng search box.

## Paano ko aalisin ang background ng litrato?

Idagdag ang litrato sa **Mga asset**, buksan ito at piliin ang **Tinatanggal ang background…**. Nagse-save ang Lolly ng kopyang walang background, at nananatili sa device mo ang litrato. Para sa simpleng background, piliin ang **Colour key**. Walang kailangang i-download sa paraang iyon.

## Puwede ko bang ibahagi ang gawa ko bilang file sa halip na link?

Oo. Piliin ang **.lolly** file sa dialog ng Ibahagi kapag may sarili kang mga litrato o maraming text sa gawa. Nasa isang file ang design, ang mga larawan nito at, kung gusto mo, ang tool.

Isinasama lang ang pangalan mo kung pinapayagan ng profile mo. Hindi kasama ang art na may lisensya maliban kung ikaw mismo ang magsama nito. Ipinapaliwanag ng [Pagbabahagi ng gawa mo](/info/using.html#sharing-your-work) ang bawat pagpipilian.

## Ano ang ginagawa ng mga detalye sa profile ko?

Pinupunan ng mga detalyeng iyon ang mga tool na humihingi sa kanila, tulad ng pangalan sa badge. Nananatili ang mga ito sa device mo at hindi isinasama sa mga file mo maliban kung i-on mo ang opsyong iyon. Inililista ng [Privacy](/info/privacy.html) kung ano ang ipinapadala ng Sync at Lolly Work.

## Paano ko makukuha ang mga mobile o desktop app?

May gabay at download ang [Lolly sa device mo](/info/install.html) para sa bawat phone, tablet at computer.

Puwede ring mag-build ang organisasyon mo ng sarili nitong kopya ng app: tingnan ang [Gabay sa pag-build](/info/build-guide.html).

## Sinasabi ng Lolly na kailangan nito ng WebGPU. Ano ang puwede kong gawin?

WebGPU ang gamit ng Lolly sa pagguhit, isang graphics feature ng mga kasalukuyang browser. Subukan ang mga ito ayon sa pagkakasunod:

1. I-update ang browser mo.
2. I-on ang graphics o hardware acceleration sa mga setting ng browser, pagkatapos ay i-restart ang browser.
3. Gumamit ng [browser na nasubukan na](/info/supported-environments.html).
4. Sa Mac, iPhone o iPad, [i-install ang app](/info/install.html).

## Puwede bang i-edit at i-render ng Lolly ang mga Figma, Penpot, Illustrator o InDesign file ko?

Oo. Sa **Lolly Design**, piliin ang **Mag-import ng design** at kunin ang file: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** o **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, dokumento ng Affinity o **kahit anong SVG**. Hindi mo kailangan ng account, plugin o lisensya ng design app.

Nananatiling nae-edit ang text at napupunta sa library mo ang mga larawan. Inililista ng [Mag-import ng design](/info/design-import.html) kung ano ang pumapasok mula sa bawat app.

## Puwede bang gumawa ang dalawang tao sa parehong design nang walang internet?

Oo, sa parehong network, kasama ang phone hotspot. Nagbabahagi ang isa ng imbitasyon bilang link, QR code o maikling code, at tinatanggap ito ng isa pa. Para sa mga taong nasa magkaibang network, gamitin ang Lolly Work. Tingnan ang [Pagtutulungan](/info/collaborate.html).

## Paano ako mag-o-on o mag-o-off ng feature?

Buksan ang [Mga Setting → Karagdagang opsyon](/#/settings?focus=feature-flags-section) at gamitin ang mga switch. Puwedeng itakda ng organisasyon mo ang ilan para sa iyo, at may label ang mga iyon.

## Ano ang pagkakaiba ng mga utility at mga tool?

Gumagawa ng bago ang tool. Isang gawain naman ang ginagawa ng utility sa file na mayroon ka na, tulad ng pag-compress ng PDF, pag-convert ng larawan o pag-alis ng nakatagong data. Nananatili sa device mo ang file, kaya hindi napupunta ang kontrata o larawan ng pamilya sa website na hindi mo kilala. [Tingnan ang mga utility](/info/utilities.html).

![Ang tab na Mga Utility, na may mga card para sa Lolly Compare, Lolly Convert, Ihanda para sa pagbabahagi at Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Puwede bang gumamit ang organisasyon namin ng SSO, mga pinagsasaluhang project at approval?

Oo, sa **Lolly Work**, isang open-source na server na pinapatakbo ng organisasyon mo. Nagdaragdag ito ng single sign-on, mga shared project at asset, mga approval at audit record.

Kung may Lolly Work na ang organisasyon mo, basahin ang [Gamitin ang Lolly sa organisasyon mo](/info/organisation.html). Para mag-set up ng server, magsimula sa [I-deploy ang Lolly Work](/info/work-deployment.html).

## Anong mga hadlang ang puwede kong asahan sa pag-adopt ng Lolly?

Mas matagal baguhin ang paraan ng pagtatrabaho ng team kaysa mag-install. Kailangang may mag-set up ng design system at ng mga unang template. Magsimula sa isang gawang madalas gawin ng team mo, at ikumpara ang lumang bersyon sa bago.

Saklaw ng [Pag-adopt at pamamahala](/info/adoption-governance.html) ang mga papel, mga pilot at kung ano ang susukatin.

## Ginawa ba ang Lolly gamit ang "vibe coding"?

Magkasamang binuo ng mga tao at AI model ang Lolly. Isang tao ang gumawa ng architecture, nag-review ng code at nagdirek ng sining. Ilang model mula sa iba't ibang kumpanya ang tumulong sa code, pananaliksik at, sa maraming bahagi, sa content.

Humaharang sa release ang isang high o critical na advisory sa mga dependency ng Lolly. Kailangan ng approval at nakasulat na dahilan ang isang exception. Inililista ng [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) ang mga kasalukuyan at ipinapaliwanag kung paano mag-ulat ng kahinaan sa seguridad.

Tinatanggihan din ng build ang mga salitang parang gawa ng makina sa mga komento sa code, sa app at sa mga dokumentong ito, para manatiling simple ang text. Isang side effect nito na puwedeng mas mahirapan ang isang detector na malaman kung aling text ang isinulat ng model. Hindi iyon ang pakay namin.

**Pagsisiwalat tungkol sa generative AI:**

- **Code na isinulat ng LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (puwedeng humaba ang listahang ito)
- **Pagtuklas gamit ang LLM:** Gemini 3.1, Fable, Codex Astra
- **Dokumentasyon:** Sonnet 5
- **Mga open source library:** Ang kani-kanilang may-akda, na nakasaad sa SBOM, mga komento at header ng file

Hindi kasama sa listahang ito ang mga model na isinama sa Lolly.

**Mga ambag ng tao:**
- **Pagbuo ng ideya, review at feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, ang Penpot Community, Tim Hildred (hindi kumpleto ang listahan)
- **Arkitektura, art direction & paglilinis ng slop:** Andy Fitzsimon

## Saan napunta ang mga tool na may SUSE brand?

Nasa pribadong repository ang mga tool na iyon, dahil may mga trademark ng SUSE ang mga ito. May mga pangkalahatang tool at blangkong design system ang pampublikong kopya ng Lolly na ikaw ang pupuno.

## Anong lasa ng Lolly logo na iyan?

Dayap, mint o mansanas, depende sa tatanungin mo.

## Ano ang ibig sabihin ng Lolly sa soberanya sa nilalaman?

Ikaw ang may kontrol kung paano ginagawa, iniimbak at inililipat ang content mo, at kung aling mga system ang dinadaanan nito. Ipinapaliwanag ng [Content sovereignty](/info/content-sovereignty.html) ang bawat kontrol at ang mga limitasyon nito.

## Puwede ba naming panatilihin ang umiiral naming DAM?

Oo. Puwedeng manatiling opisyal na pinagmumulan ng tala ang suportadong DAM habang ikinokonekta ng Lolly Work ang mga napiling asset sa mga tool ng Lolly. Magkakahiwalay na desisyon ang access sa pinagmulan, pinapayagang edit, karapatan sa paggamit at approval ng tapos na output. Ipinapaliwanag ng [Gamitin ang Lolly sa umiiral mong DAM](/info/use-with-dam.html) ang kaayusan, at itinatala ng [Karanasan ng SUSE sa Brandfolder](/info/suse-brandfolder.html) ang matagumpay na paggamit habang sinisimulang gamitin ito.
