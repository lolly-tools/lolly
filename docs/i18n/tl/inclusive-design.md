# Inklusibong design

Puwede mong bawasan ang motion, taasan ang contrast, palakihin ang text, itago ang makukulay na preview at gamitin ang Lolly sa mahigit 25 wika. Binabago ng mga setting na ito ang app at hindi ginagalaw ang mga export mo.

*Huling na-update: 30 Disyembre 2026*

> **Ang paniniwala namin.** Kasama ang lahat sa isang open source na komunidad. Ang software na
> kayang basahin, patakbuhin at baguhin ng kahit sino ay nagiging tunay na bukas lang kapag
> kaya rin itong gamitin ng kahit sino, anuman ang nakikita, naririnig, naiintindihan, sinasabi o
> pinaniniwalaan nila. Kaya para sa amin, pagdiriwang ang pag-aangkop, hindi kailanman
> kompromiso: ang setting na nagpapakalma, nagpapalakas, nagpapalaki o nagpapapamilyar sa Lolly
> para sa isang tao ay hindi mas mababang bersyon ng produkto. Iyon mismo ang produkto,
> na sumasalubong sa isa pa sa atin kung nasaan siya.

::: cards
- <!--i:eti-sliders--> **[Apat na switch, isang card](#accessibility-settings)** Bawasan ang motion, High contrast, Large text at Itago ang makukulay na preview. Naka-off ang bawat isa hangga't hindi mo ino-on, at walang umaabot sa canvas o mga export mo.
- <!--i:eti-volume--> **[Mas kalmado o mas masigla](#turning-it-down-turning-it-up)** Pahupain ang interface, o lakasan ang tunog at musika. May sariling switch ang bawat isa.
- <!--i:eti-globe--> **[Ang wika mo](#your-language)** Mahigit 25 wika, mga layout na kanan pakaliwa at bawat wika ay nakalista sa sarili nitong script.
:::

<!--i:eti-pen-tool-->
## Sa iyo pa rin ang gawa mo

Tool sa paglikha ang Lolly: pumupunta rito ang mga tao para gumawa ng mga bagay na kumakatawan sa kanila. Iyon ang batayan ng bawat pag-aangkop sa ibaba: **hindi kailanman binabago ng pag-aayos sa app ang gawa mo**.

Binabago ng mga preference sa accessibility ang hitsura ng sariling interface ng Lolly: mga menu, card, navigation at typography. Ginawa ang mga ito para hindi kailanman umabot sa canvas ng tool o sa mga yugto ng pag-export, at pinapabagsak ng mga awtomatikong test ang build kapag umabot doon ang mga style ng isang preference.

<!--i:eti-sliders-->
## Mga setting ng accessibility

Sinusunod ng Lolly ang mga senyas ng platform, tulad ng dark mode ng system at ang kagustuhang bawasan ang motion. Sinusunod din ng mga form field ang increased-contrast at forced-colours mode ng system, at sinusunod ng iPhone at iPad app ang laki ng text ng system. Bukod sa mga iyon, may apat na opsyonal na preference ang Lolly, sa isang simpleng card sa **Mga Setting**:

- <!--i:pause--> Ino-off ng **Bawasan ang motion** ang mga transition, slide at palamuting gumagalaw sa app. Hindi nito kailanman pinapalitan ang reduced-motion setting ng operating system mo: sapat na ang alinman sa dalawa para pakalmahin ang app, at kapag in-off mo ang switch ng Lolly, ang setting ng system ang muling masusunod. Kapag naka-on ito, nagpapalit pa rin ng slide ang swipe sa present mode, pero hindi sumusunod sa daliri mo ang slide. Gumagalaw pa rin ang mga animated na export ayon sa design.
- <!--i:sunburst--> Pinapatingkad ng **High contrast** ang mga border, text at focus ring sa paligid ng gawa mo. Umaabot sa APCA Lc 75 ang mga salitang nasa pangunahing kulay ng design system mo, at nagiging 3px ang focus ring ng keyboard na may guhit ng kulay ng pahina sa magkabilang gilid. Hindi nagbabago ang mga kulay ng brand at ang canvas mo.
- <!--i:font--> Pinapalaki ng **Large text** nang ikalimang bahagi ang text at mga icon ng app, at lumalaki rin ang row sa itaas at mga karaniwang control para magkasya ang mga ito. Sumusunod din ang docs, sa app at sa lolly.tools/info. Sa iPhone o iPad na mas malaki ang text size ng system, ang mas malaki sa dalawa ang masusunod.
- <!--i:eyeoff--> Pinapalitan ng **Itago ang makukulay na preview** ang artwork sa gallery ng mga kalmadong card na icon at text, at hinahati nito ang tingkad ng kulay at contrast ng mga thumbnail ng project, kaya nakikilala pa rin ang mga ito nang walang ingay ng kulay. Bumabalik ang buong kulay pagpasok mo sa tool, kaya sa lugar lang na pinili mong pagtrabahuhan lumalabas ang matitingkad na larawan.

![Ang Accessibility card sa Mga Setting: apat na simpleng switch - Bawasan ang motion, Itago ang makukulay na preview, High contrast at Large text - na may tip ang bawat isa, saka ang pagpipiliang kanan o kaliwa sa Nangingibabaw na kamay at ang switch ng Tunog kasama ang slider na Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Ano ang hindi gumagalaw sa Bawasan ang motion
Kapag naka-on ito, galing man sa system o sa sariling switch ng Lolly:

- tapos na agad ang lollipop sa unang pagbati, sa halip na iginuguhit pa;
- hindi gumagalaw ang marka ng Lolly habang nagbabasa ito ng file o naglalapat ng hitsura, at hindi rin gumagalaw ang mga iginuhit na hayop sa mga bakanteng bahagi;
- isang frame lang ang ipinapakita ng mga animated na cover ng gallery, at sa phone, walang tik ang Cover Flow habang dumadaan sa gitna ang mga cover;
- agad na nagbabago ang mga numero ng zoom sa Design sa halip na umikot;
- hindi nagsisimula ang visualiser ng Neurospicy player, at patag ang mga level meter nito;
- hindi na umiikot ang shuffle button ng music generator;
- sinusunod din ng Jelly effects at Wobbly windows ang setting na ito, kapag in-on mo ang mga iyon;
- binabasa rin ng mga pahina ng docs ang switch na ito.
:::

Nasa parehong card ang **Nangingibabaw na kamay**. Sa foldable, iPhone Duo o halos parisukat na touch screen, kung saan dalawang pane ang tool, nasa panig na malayo sa kamay na pinangguguhit mo ang mga control ([Mga foldable at iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Puwede mong itakda ang mga ito ngayon: [buksan ang mga setting ng Accessibility](/#/settings?focus=a11y-section). May sariling lugar ang Accessibility sa listahan sa gilid ng Mga Setting, at nahahanap ng search ng app ang bawat switch gamit ang mga karaniwang salita, tulad ng motion, contrast o mas malaking text. Kaya mahahanap pa rin ang mga switch ng taong halos hindi na mabasa ang pahina.

Bukod sa mga preference, ginawa ang app para gumana sa keyboard at screen reader:

- **Mga pangalan at estado.** May accessible na pangalan at estado ng pagkapindot ang mga control, at inaanunsyo sa mga screen reader ang mga pagbabago.
- **Mga daan sa keyboard.** Inililipat ng link na **Skip to content** ang focus sa laman ng pahina. Nagsasara sa Escape ang mga overlay, isang pindot lang ang mga tool sa pagguhit, inuusog ng mga arrow key ang napili mo, at laging nakikita ang focus ng keyboard, na mas matingkad pa kapag high contrast.
- **Cover Flow.** Kapag ginalaw mo ang Cover Flow ng gallery, inaanunsyo ng screen reader mo ang tool sa gitna at ang posisyon nito, tulad ng “Chart, 2 of 6”, paghinto ng mga cover.
- **Ang unang pagbati.** Maliit na card ito sa sulok ng gallery, hindi dialog, kaya hindi nito kinukuha ang focus: naaabot ng keyboard ang button nito ayon sa pagkakasunod ng pagbasa, at isinasara ito ng Escape.
- **Pagbukas ng na-save na dokumento.** Inaanunsyo lang ang tool kapag tumatanggap na ng input ang editor, kaya walang nawawala sa agad mong tina-type. Nasa pamagat ng Opening card ang focus, kaya hindi makakansela ng aksidenteng Space o Enter ang pagbukas.
- **Mga dial sa phone.** Karaniwang slider para sa assistive technology ang mga ruler dial na ipinapakita ng Lolly Darkroom sa phone, at gumagana sa mga ito ang mga arrow key, Page Up, Page Down, Home at End.
- **Mga accent na nababasa.** Gumagamit ang mga salita at icon na nasa pangunahing kulay ng design system mo ng shade na 4.5:1 o higit pa ang contrast sa mga surface ng app.

<!--i:eti-volume-->
## Pahupain o pasiglahin

Hindi iisang grupo na may iisang pangangailangan ang mga taong neurodivergent. Ang isip na nabibigatan sa pader ng makukulay na thumbnail sa mahirap na araw ay puwedeng humanap ng malakas na sensory input sa ibang araw, kaya umaangkop ang Lolly sa dalawang direksyon, at laging ikaw ang pumipili:

- <!--i:moon--> **Pahupain.** Ibinabalik ng Bawasan ang motion at Itago ang makukulay na preview ang interface sa mga icon, text at isang accent na kulay. Kalmado ang pag-navigate para sa mga taong may ADHD, autistic at dyslexic na nahihirapang tumingin sa siksik at sari-saring larawan. Walang nawawala sa kailangan mo (mga paborito, pag-pin, mga aksyon) sa mas kalmadong hitsura.
- <!--i:neurobeat--> **Pasiglahin.** Sadyang sensory layer ang Neurospicy Mode, na may focus music na ginagawa ng Lolly habang tumutugtog, atmosphere mixer na may sariling lakas ang bawat tunog ng paligid, visualiser at mga sound effect ng interface, para sa mga taong mas nakakapokus kapag maraming input. Naka-off ito sa simula at hindi kailanman tumutugtog hangga't hindi mo hinihiling.
- <!--i:sliders--> **May hugis ang tunog.** May mga taong hindi matiis ang mga basa at mabulang tunog at may mga taong hindi matiis ang mga tik at kaluskos, kaya may slider sa ilalim ng switch ng Tunog na naglilipat ng bawat tunog ng interface sa pagitan ng dalawa: bilog na patak at bass sa dulong Bouba, tuyong tik at metal sa dulong Kiki, at mga chime sa pagitan. Wala sa isang dulo ang bumubuo sa kabila, at walang tunog ng interface na gumagamit ng boses.
- <!--i:sliders--> **Magkakahiwalay ang mga tunog.** May sariling switch ang bawat layer ng tunog, kaya puwede ang “kalmado ang nakikita, masigla ang naririnig” at ang kabaligtaran nito.

![Isang utility card sa screen na kasinlapad ng phone: isang kalmadong tile na icon at text na may mga aksyon pa rin para sa paborito, pin at info](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Ang Neurospicy player na nakadikit sa ibabaw ng app: pamagat ng tugtog at mga control na may volume button, hiwalay na volume ng Effects, at ang Atmosphere mixer na nakataas ang Wind, Birdsong at Crickets](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Ang visualiser na nakabukas sa ibabaw ng app, na iginuguhit ang musika bilang gumagalaw na larangan, na may sariling mga control sa pagtugtog at volume](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Ang wika mo

- <!--i:globe--> Isinasalin ang interface at dokumentasyon ng Lolly sa mahigit 25 wika, at **inuuna namin ang mga wika ayon sa dami ng nagsasalita**, hindi ayon sa kita ng merkado: kasabay ng French at German ang Hindi, Bengali, Urdu at Indonesian.
- <!--i:convert--> May buong layout na kanan pakaliwa ang mga script tulad ng Arabic.
- <!--i:layers--> Magkakaiba ang mga wika at hindi napagpapalit. Magkahiwalay na catalog ang Indonesian at Malay, gayundin ang Traditional at Simplified Chinese, at itinatakda ang wika bago ang unang guhit ng screen, kaya tama para sa wika mo ang mga Han character at fallback ng script, hindi ang kahawig lang.
- <!--i:checklist--> Nakalista sa menu ng wika ang bawat wika sa sarili nitong pangalan at script, at puwedeng ayusin ayon sa dami ng nagsasalita, kaya hindi mo kailangang alam ang pangalan nito sa English. Kapag iba ang wika ng browser mo sa wika ng Lolly, nag-aalok din ng pagpili ng wika ang unang pagbati.

Nakakarating sa ibang wika ang bagong text sa susunod na yugto ng pagsasalin. Nananatili sa English hanggang doon ang text na idinagdag pagkatapos ng huling yugto.

![Ang mga setting ng hitsura sa Arabic sa screen na kasinlapad ng phone: buong layout na kanan pakaliwa, hindi basta binaligtad](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Pagsasama ng iba't ibang kultura

- <!--i:palette--> Bumubukas ang lolly.tools sa [Lolly Demo](/info/lolly-demo.html), ang sariling demo na design system ng Lolly, at isang switch lang ang layo ng neutral na Lolly Starter. Nandito ang Lolly para mapalitan ng sarili mong pagkakakilanlan, palette at typography ang sa amin sa loob ng ilang minuto.
- <!--i:pentool--> Tama ang pagkakahubog ng mga na-upload na font at Google font sa iba't ibang script, kaya nae-export bilang tamang outline ang mga pangalan, diacritic at text na hindi Latin sa halip na mga kahon ng nawawalang letra o kapalit. Ang mga script na wala pang font ang Lolly, tulad ng Tamil, Ethiopic o Syriac, ay inilalagay sa PDF, EPS o WMF bilang larawan ng mga salita; nakalista ang mga kaso sa [release notes ng 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0).
- <!--i:sparkle--> Iginuguhit ang emoji sa text mo mula sa set na pinili mo sa halip na kung ano ang nasa makina, at may sariling credit ang bawat set. Kapag kinukulayan ulit ang mga ito ayon sa brand, pinapanatili ng mga skin tone, flag at custom na simbolo ang sariling kulay bilang default.
- <!--i:people--> Iniiwasan ng mga text namin ang mga idyoma at pagtukoy sa kultura na mahirap isalin, at natatanggap ng mga translator ang mga string nang walang putol-putol na markup.

<!--i:eti-monitor-->
## Ano ang kailangan ng Lolly para tumakbo

Kailangan ng web app ang WebGPU para magsimula: isang browser na nakakagawa ng WebGPU adapter at device, sa HTTPS. Hindi kasama rito ang ilang mas lumang device at browser, at ipinapaliwanag ng Lolly ang kailangan bago ito magbukas ng tool. Inililista ng abiso ang mga browser na gumagana, at inililista ng [Mga sinusuportahang environment](/info/supported-environments.html) kung ano ang na-check na.

<!--i:eti-shield-check-->
## Mga etikal na paninindigan

- <!--i:lock--> **Privacy sa mismong architecture.** Nananatili sa device mo ang gawa mo, walang tracker o analytics sa codebase, at nakalista sa [Patakaran sa Privacy](/info/privacy.html) ang iilang punto na gumagamit ng network. Naka-store sa sarili mong device ang mga preference sa accessibility at wika, at kinokopya lang sa backup o kopya ng Sync na ikaw ang gumawa: hindi kailanman telemetry ang kapansanan o wika ng isang tao. Kinukuha ng app ang salin para sa wika mo mula sa sarili nitong address, tulad ng ibang bahagi ng app.
- <!--i:server--> **Hiwalay ang mga server ng organisasyon.** Ang Lolly Work server, na pinapatakbo ng organisasyon para sa mga miyembro nito, ay puwedeng mag-imbak ng mga usage event na gawa sa mga label tulad ng tool id, sa antas na itinakda ng organisasyon, mula sa client na ikinokonekta nito. Walang ipinapadala rito ngayon ang sariling mga app ng Lolly, at hindi kailanman kasama sa mga event na iyon ang mga setting ng accessibility o wika; tingnan ang [Telemetry at mga dashboard](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Provenance.** Puwedeng magkaroon ng Content Credentials ang mga export, at may label ang content na gawa ng AI. May karapatan ang mga nanonood na malaman kung paano ginawa ang media, at may karapatan ang mga lumikha sa mga tool na makakapagpatunay na sa kanila ang gawa nila. Tingnan ang [Aming Paninindigan sa AI](/info/ai-stance.html).
- <!--i:check--> **Walang dark pattern.** Simpleng switch ang mga preference na naka-off hangga't hindi mo pinipili, at iginagalang ang mga nakasanayan sa platform (native na pag-scroll, mga shortcut ng browser, mga karaniwang dialog).
- <!--i:convert--> **Mabuti para sa gawa ng lahat.** Ang mga katangiang nagpapadali sa tool sa mahirap na araw ang nagpapabilis din dito sa lahat ng ibang araw. Halos hindi inuubos ng mga tool na inuuna ang constraint ang atensyon mo sa mga pagpiling dapat ay template na ang gumawa, at dahil sa device ang rendering, tuloy ang trabaho mo kahit mahina ang koneksyon o mahigpit ang makina. Mas malawak ang paliwanag ng [Lolly kumpara sa iba](/info/positioning.html).

<!--i:eti-flask-->
## May mga test na nagbabantay nito

Patakaran na may mga test ang inklusibong design dito. Pampubliko ang engine, mga shell at community tool, kaya masusuri sa source ang bawat sinasabi sa pahinang ito, at pinapabagsak ng mga test ang build kapag may nasira:

- dagdag lang ang bawat accessibility attribute, kaya kapag walang naka-on, hindi nagbabago ang karaniwang karanasan;
- walang style ng anumang preference na umaabot sa canvas ng tool o sa mga yugto ng pag-export;
- laging magkatugma ang dalawang kopya ng app ng bawat preference.

Kapag nagkabangga ang isang pag-aangkop at isang feature, ang feature ang binabago namin. Noong itinago rin ng setting na nagtatago ng preview ang mga aksyon sa mga utility card, ang ginawa naming solusyon ay panatilihin ang mga aksyon.

Kung may bagay sa Lolly na nagsasantabi sa iyo, nawawalang wika man, nakakabigat na sandali o akalang naisama namin nang hindi napapansin, bug iyon. Sabihin sa amin: [fitzy@suse.com](mailto:fitzy@suse.com).
