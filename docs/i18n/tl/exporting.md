# Mag-export ng file

Pindutin ang **I-export**, pumili ng format at pindutin ang **I-download**. Sa device mo ginagawa ng Lolly ang file.

![Isang street map poster ng Brisbane sa Beach colourway, na nakabukas sa tabi nito ang export panel: pangalan ng file, format, laki at tala ng colourway](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Mag-export sa apat na hakbang

::: steps
- <!--i:eti-upload--> **Pindutin ang I-export** Ito ang kaliwang kalahati ng pill na **I-export | I-save**. Sa phone, ito ang button na **I-export**.
- <!--i:eti-file--> **[Pumili ng format](#pick-a-format)** Nasa tabi ng pangalan ng file ang menu.
- <!--i:eti-crop--> **[Itakda ang laki](#size-and-print-units)** Gumamit ng pixel para sa screen at millimetre para sa print.
- <!--i:eti-download--> **Pindutin ang I-download** Pagkatapos ay [hanapin ang file](/info/find-your-work.html#find-a-file-you-downloaded) sa mga download mo.
:::

Buksan ang isa sa mga ito at mag-export ng kopya.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Pumili ng format

| Para sa | Piliin |
|---|---|
| Screen, mensahe o slide | **PNG** |
| Pahina, o anumang ipi-print mo | **PDF** |
| Logo na dapat manatiling malinaw sa kahit anong laki | **SVG** |

::: figure exporting-format-chooser
Mga format para sa bawat uri ng gamit.
:::

::: details Bawat format at kung para saan ito
- **PNG**, **JPG**: larawan para sa kahit anong app. Mas maliit ang mga JPG file, at walang nawawalang kalidad sa PNG
- **WebP**, **AVIF**: mas maliit na larawan para sa website
- **SVG**: logo o drawing sa kahit anong laki. Inilalagay bilang larawan ang effect na hindi kayang iguhit ng SVG
- **EMF**: drawing para sa PowerPoint, Word o Google Drawings, na may text na nae-edit mo
- **EPS**, **EPS (CMYK)**: drawing para sa Illustrator o print shop
- **DXF**: mga linyang gugupitin ng laser cutter, vinyl plotter o CNC machine
- **PDF**: pahinang napi-print sa totoong laki nito
- **Print PDF**, **Print TIFF**: mga CMYK file para sa press
- **PowerPoint**, **Word**, **OpenDocument**: mga slide at dokumentong nae-edit ng iba
- **Penpot**, **InDesign IDML (static subset)**: layout na bubuksan sa Penpot o InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animated WebP**: gumagalaw na larawan na walang tunog
- **Animated SVG**: gumagalaw na drawing na naka-loop sa kahit anong laki (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: timeline ng Lolly Design para sa mga Lottie tool o Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: tunog na walang larawan
- **SRT**, **VTT**: mga caption para sa video player
- **TTML**, **SCC**: [mga caption para sa broadcast](#broadcast-captions)
- **HTML**: email, email signature, web page o animation na tumatakbo sa browser
- **MD**, **TXT**: simpleng text
- **ICS**, **VCF**: event sa kalendaryo o contact card
- **CSV**, **JSON**: data na magagamit ulit
- **SCORM (LMS)**: [isang training course](#scorm-course-packages)
- **ICO**: favicon o app icon sa ilang laki
- **ZIP**: ilang file na magkakasama, tulad ng [email kasama ang mga larawan nito](/info/create/email.html)

May card para sa bawat isa ang [Bawat format na kayang buksan at gawin ng Lolly](/info/formats.html).
:::

::: details Text sa ibang wika
Kapag nasa isang font ng design system mo ang mga letra, iginuguhit ang mga ito ng SVG at PDF bilang outline. Kapag wala sa alinmang font, gumagamit ang Lolly ng [fallback font](/info/fallback-fonts.html), at ipinapakita ng export panel kung alin.

Nagiging larawan sa PDF, EPS o WMF ang text na walang font na sumasakop, at hindi mapipili o mahahanap ng mga tao ang mga salitang iyon. Sa SVG, nananatiling live na text ang mga salita. Inililista ng export panel ang mga script. Magdagdag ng font na may mga letrang iyon para manatiling vector na text ang mga salita.
:::

::: details Tool sa loob ng design
Puwedeng magpakita ng ibang tool ang image box sa Lolly Design, tulad ng chart. Nananatiling vector ang chart sa SVG at PDF at nagiging pixel sa PNG, JPG at WebP. Hindi isinasama ng mga HTML, Markdown at TXT file ang tool na nasa loob.
:::

### Transparency

I-check ang **Transparent na background** sa export panel. Pinapanatili ng PNG, WebP, AVIF, SVG, APNG at Animated WebP ang transparency, at matigas ang gilid sa GIF. Laging may background ang JPG at PDF.

<!--i:eti-crop-->
## Laki at mga yunit sa print

Itakda ang lapad, taas at yunit. Sa `mm`, `cm`, `in`, `pt` o `pc`, itatakda mo rin ang **DPI**, na nagsisimula sa 300. Ito ang A4 na pahina:

![Ang row ng mga sukat na nakatakda sa 210 by 297 mm, na ipinapakita ang DPI field dahil pisikal ang yunit](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Para sa larawang mas detalyado, gumamit ng mas malaking lapad at taas o mas mataas na DPI.

::: details Ano ang ginagawa ng bawat format sa laki ng print
- **PDF:** pahinang eksaktong ganoon ang laki.
- **PNG, JPG, WebP at TIFF:** ang mga pixel para sa laking iyon sa DPI na itinakda mo, at nakatala sa file ang resolution.
- **SVG:** ang yunit ng print, na may viewBox na nasa pixel.

Nag-e-export sa sarili nitong laki sa pixel ang tool na walang field para sa laki.
:::

<!--i:eti-stamp-->
## Print

**PDF** ang kailangan ng printer sa opisina. **Print PDF**, na CMYK, ang kailangan ng print shop. I-check ang **Marks & bleed** para magdagdag ng bleed, crop marks at colour bar, at itakda ang bleed sa millimetre.

::: details Mga press profile, itim na ink at mga marka
Itinatakda ng **Profile** ang pamantayan ng press. **Coated FOGRA39** ang default, at nasa parehong menu ang FOGRA51, SWOP at GRACoL. Pinapanatili ng kulay ng design system na may sariling ink value ang mga value na iyon. Kino-convert ang ibang kulay gamit ang FOGRA39 profile ng Lolly, o ang sarili mong profile kapag pinili mo ang row nitong **Embed**. Karaniwang conversion ang gamit ng FOGRA51, SWOP at GRACoL.

Sa itim na plate lang nai-print ang mga gray at itim, kaya malinis ang maliliit na text. Nag-o-overprint ang itim na text sa kulay sa ilalim, kaya walang puting gilid kahit gumalaw nang kaunti ang press.

Mga CMYK pixel ang **Print TIFF** para sa print shop na humihingi ng TIFF. Pareho ang press profile na gamit ng Print TIFF at **EPS (CMYK)**.

Inilalagay ng **Mga detalye ng stamp** sa margin ang petsa, ang tool at ang pangalan mo. Iginuguhit bilang larawan ang pangalang nasa mga letrang wala sa font ng margin, tulad ng Arabic o Chinese.
:::

::: details Mga PDF na maraming pahina at notes handout
Gumagawa ang Booklet at mga katulad na tool ng PDF na may pabalat, mga pahinang ayon sa kailangan ng content at pahina sa likod, sa A4, US Letter o A5. RGB ang mga file na ito at walang crop o bleed marks. Sa Lolly Design, i-check ang **Notes handout** para sa isang patayong pahina bawat slide kasama ang speaker notes nito.
:::

::: details Spot ink bilang process
Puwedeng bigyan ng design system ng spot ink ang isang kulay, tulad ng Pantone o HLC. Inilalagay ng **Print PDF** ang kulay na iyon sa sarili nitong plate. Sa Lolly Demo, may spot ink ang bawat kulay maliban sa Sugar, Daylight at Void.

Para sa file na apat ang kulay, i-check ang **I-print ang spot ink bilang process** sa card na **Profile**. Nai-print kung gayon ang bawat spot ink gamit ang cyan, magenta, yellow at black, ayon sa mga CMYK value mula sa design system. Kino-convert gamit ang press profile ang kulay na walang CMYK value. Naka-off ang checkbox bilang default. Lumalabas lang ito para sa **Print PDF**, at kapag may spot ink ang design system.

Ang finish, tulad ng foil, emboss, spot varnish o die cut, ay nananatili sa sariling plate kahit naka-check ito.

Walang spot plate ang **Print TIFF** at **EPS (CMYK)**, kaya process ang pag-print ng bawat ink. Lumalabas bilang itim na hugis ang finish sa mga file na iyon, at nag-uulat ng error ang card na **Bago ka mag-export**.

Sa link, gamitin ang `_spots=process`. Sa command line, gamitin ang `--spots=process`. [Higit pa tungkol sa _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Finish mula sa artwork
Nagdaragdag ang card na **Finish** ng plate para sa foil, spot UV, emboss, deboss o soft touch sa **Print PDF**. Piliin ang finish, pagkatapos ay ang buong artwork, ang maliliwanag na bahagi, ang madidilim na bahagi o isang kulay. Itinatakda ng **Threshold** ang liwanag kung saan nagsisimula ang plate, mula 0 (itim) hanggang 100 (puti). Para sa isang kulay, mas maraming katulad na kulay ang kasama kapag mas mataas ang threshold.

Hindi nagbabago ang pag-print ng artwork at nag-o-overprint ang plate. Purong itim ang makikita ng printer na hindi kayang gamitin ang plate. Umaabot sa bleed ang plate, at hindi nito isinasama ang mga bahagi ng artwork na tagusan. Kapag walang tumugmang bahagi ng artwork, walang finish plate ang file.

Sa **Wala** nagsisimula ang card. Puwede ring markahan ng design system ang isang kulay bilang finish, at puwedeng pareho ang nasa isang file. Ipinapakita ng tool na Finish Preview ang finish sa isang larawan bago ka umorder ng print.

Sa link, gamitin ang `_finish=foil:dark:50`. Nasa [Output na handa sa print](/info/url-export.html#print-ready-output) ang bawat opsyon.
:::

::: details Mga pag-check bago at pagkatapos mong mag-export
Card sa ibaba ng panel ang **Bago ka mag-export**. Ipinapakita nito ang laki at bleed, dami ng ink, bilang ng mga plate at bilang ng mga pahina. Hindi nito kailanman hinaharangan ang export. Laging ipinapakita ng Lolly Design ang card, na may [sarili nitong mga pag-check](/info/design.html#before-you-export). Para sa mga pag-check sa print, i-on ang **Print preflight** sa **Mga Setting → Karagdagang opsyon**. Naka-off ang Print preflight bilang default, at puwede itong i-on ng Lolly Work deployment para sa mga miyembro nito.

**Pagkatapos mong mag-export**, binabasa ng Lolly ang tapos na file at ikinukumpara ito sa mga pinili mo: format, laki, haba, transparency, CMYK, HDR, Content Credentials at password. Inililista ng panel ang bawat pagkakaiba. Isinusulat ng command line ang buong listahan gamit ang [`--export-report`](/info/cli-rendering.html).

Sa terminal, [binibilang ng `lolly preflight` ang mga plate at tsine-check ang ipi-print](/info/cli-automation.html#preflight-an-export-lolly-preflight).
:::

::: details Mga pag-check sa accessibility ng PDF mula sa command line
Para sa PDF, inililista rin ng `--export-report` ang 32 pag-check sa accessibility. Pumasa, bumagsak, hindi naaangkop o kailangan ng tao ang resulta. Anim na pag-check ang laging kailangan ng tao: pagkakasunod ng pagbasa, contrast ng kulay, pagkislap, mga script, limitasyon sa oras at mga paulit-ulit na link.

Hindi ipinapakita ng listahan na sumusunod ang PDF sa PDF/UA o na magagamit ito ng mga tao kasama ang assistive technology. Subukan ang file sa screen reader. Nakalistang hindi na-check ang file na humihingi ng password. Para i-check ang PDF na natanggap mo, i-drop ang file sa [Lolly Verify](/#/verify).
:::

::: details Gastos mula sa rate card
Kayang kuwentahin ng cost card ang presyo ng ipi-print mula sa isang **rate card**, isang JSON na listahan ng presyo mula sa printer mo. Walang button ang app para i-load ito. Galing ito sa catalog ng isang deployment, o sa opsyonal na extension na ino-on ng nagse-self-host. Kapag walang rate card, walang ipinapakitang presyo. Sa command line, gamitin ang `--rate-card=<file.json>`.

Bawat linya ay ang rate ng printer mo na minultiply sa bilang mula sa Lolly, tulad ng `4 plate × €35.00`. Ipinapakita ng kabuuan kung sino ang naglabas ng mga rate at ang petsa ng mga ito.

- Kapag may linyang walang presyo, **walang kabuuan**.
- Kapag pinakamarami ang isang bilang, may nakasulat na **up to** ang subtotal.
- Kapag lumipas na ang bisa ng mga rate, mga bilang lang ang makikita mo hanggang pindutin mo ang **Gamitin pa rin ang mga rate na ito**.
- Kapag nagbukas ka ng **link**, nakatago ang mga presyo hanggang hingin mo ang mga ito sa device na iyon.

Hindi bahagi ng file ang card, at ang printer mo lang ang makakapagbigay ng quote.
:::

<!--i:eti-pen-->
## Mga file na nananatiling mae-edit sa ibang app

### PowerPoint (PPTX)

Nag-e-export ng PowerPoint ang Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda at iba pang tool, na may isang slide bawat pahina. Mae-edit ng katrabaho mo ang text at mga hugis at makukuha ang mga larawan.

![Ang export panel na PowerPoint ang napili: isang slide bawat page, nananatiling mae-edit ang text at mga hugis](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Ano ang nananatiling nae-edit sa PowerPoint
- Nagiging text box ang **text** na may parehong font, laki, kulay, kapal at alignment.
- SVG na larawan ang **mga logo at icon**. Sa PowerPoint, piliin ang **Convert to Shape** para i-edit ang isa.
- Nananatiling hiwalay at buong resolution ang **mga larawan**. Nasa file pa rin ang nakatagong bahagi ng naka-crop na larawan. Nagiging bahagi ng larawan ang filter o blend.
- Nagiging hugis ang **mga background, border at guhit**. Nananatiling hugis ang mga bilog, ellipse at pill mula sa Lolly Design.

Tinatantya ang layout. Nagiging larawan ang kumplikadong filter o mask. Sinusunod ng lahat ng slide ang laki ng unang pahina.

Para magdala ng deck sa Lolly, tingnan ang [I-rebrand ang deck](/info/rebrand.html) o [Mag-import ng design](/info/design-import.html).
:::

::: details Penpot
Karamihan sa mga tool na nag-e-export ng SVG ay nag-e-export din ng **Penpot** file (`.penpot`). Sa Penpot, pumili ng project at ang **Import**. Kung ikokonekta mo ang Penpot sa Lolly, ang **Ipadala sa Penpot** na ang mag-i-import ng file para sa iyo.

- Nananatiling nae-edit ang text, mga hugis, path, gradient at larawan.
- Naka-link na token ang kulay o font mula sa design system mo. Baguhin ang token at magbabago ang bawat hugis na gumagamit nito.
- Isang component sa Assets panel ang buong design.
- Nagiging larawan ang kumplikadong ilustrasyon o live na canvas.

Nagiging board ang bawat frame mula sa Lolly Design. Kasama rin ang mga kulay, typography at token ng design system. Para ibalik ang binagong token, i-import ang file sa [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument at InDesign
Nag-e-export ang **Lolly Doc Studio** ng **Word** (DOCX) at **OpenDocument** (ODT) na may mga talata at heading na nae-edit mo. Ginagamit ng Word file ang mga font at kulay ng text ng design system at ang laki ng pahinang pinili mo.

Nag-e-export ang **Lolly Design** ng **InDesign IDML (static subset)**: text, mga parihaba, oval at PNG o JPEG na larawan, na may isang spread bawat artboard. Sa InDesign, i-check ang mga link ng larawan, ang mga font at ang pag-wrap ng text. Pinapahinto ng mga effect, animation, composed story at hindi suportadong hugis ang export, at inililista ang mga ito ng ulat. Para sa tapos na artwork, magpadala ng PDF.
:::

::: details Mga timeline: dotLottie at Premiere
Mula sa timeline ng Lolly Design, gumagawa ang **dotLottie** ng animation na nae-edit mo sa mga Lottie tool. Inililista ng [Mga Lottie animation](/info/sequence-editor.html#lottie-animations) kung ano ang napapanatili ng file. Iniimpake ng **Premiere XML + media** ang mga clip at orihinal na media ng mga ito para sa Premiere. Tingnan ang [Palitan ng Premiere XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (mga course package)
I-on ang **Training at courses** sa **Mga Setting → Karagdagang opsyon**. Pagkatapos ay piliin ang **I-export ang course** sa isang tool, o para sa folder o mga napili sa Mga Project. Sa Lolly Design, piliin ang **SCORM (LMS)** at pindutin ang **I-download**.

1. I-check ang content at ang pagkakasunod.
2. Pumili ng still na pahina, video, audio o download para sa bawat source, at magdagdag ng text at paglalarawan ng lesson.
3. I-preview ang course.
4. Piliin ang Website, SCORM 1.2, SCORM 2004 4th Edition o isang experimental na xAPI target, at i-download ang ZIP.

Dapat kilalanin ng mga nag-aaral ang bawat kinakailangang lesson at piliin ang Finish. Hindi kailangan ng Lolly account ng package. Ilagay ang Website ZIP sa isang web host, o i-import ang LMS ZIP nang walang binabago, at subukan doon bago mo ibahagi ang course. Nasa [Gumawa ng course](/info/training-creators.html) ang buong gabay.
:::

### DXF (mga file para sa pagputol)

Nagbabasa ng DXF ang mga laser cutter, vinyl plotter at CNC machine. Puro stroke ang design ng Street Map, kaya nagiging linyang gugupitin ang bawat kalsada.

::: showcase
![Render ng Paris sa Street Map na may tinta sa cream na background - purong line art, kaya napapanatili ang bawat stroke sa pagpapasa sa cutter](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Ang Paris bilang pitong linyang gugupitin.
:::

::: details Ano ang wala sa DXF file
Nag-e-export ng DXF ang Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map at Wordmark sa AutoCAD R12 na format, na nasa millimetre ang mga outline. Nagiging outline ang text. Nagiging pinakamalapit na kulay ng AutoCAD Color Index ang bawat kulay, na madalas nagtatakda ng gagawin ng cutter.

Walang linyang gugupitin ang litrato o bahaging may filter, kaya hindi ito isinasama ng export at binabalaan ka. Gumamit ng SVG o PDF para manatili ang mga larawan. Pinapahinto ang export ng text na walang font na sumasakop, pati ng [fallback font](/info/fallback-fonts.html), at binabanggit ng mensahe ang text.
:::

<!--i:eti-film-->
## Motion at tunog

### Video

Piliin ang **MP4** o **WebM**, pagkatapos ay itakda ang **Tagal**. Naghihintay sandali ang **Magsimula pagkatapos** bago mag-record, para handa na ang mga font at animation.

![Ang mga setting sa timing para sa animated na export: Start after, Duration, Motion blur kasama ang Shutter angle nito at Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Para sa deck, buksan ang Present menu sa Lolly Design at piliin ang **I-export ang mga slide bilang video**.

::: details Kalidad, mga codec, caption at musika
- May Smaller file, Balanced at Best quality ang **Kalidad**. Nasa **Advanced** ang **Codec**, **Frame rate**, **Rate mode** at **Encoder**.
- Pinapalabo ng **Motion blur** (Off, Draft quality, Standard o High) ang mabilis na galaw at pinapabagal nito ang export. Itinatakda ng **Shutter angle** kung gaano kalabo.
- Nire-record ng **Mag-record nang live** ang preview sa screen mo sa totoong oras, kung suportado ito ng browser.
- Nagdaragdag ang **Mga caption** ng **Naka-embed na track**, o ng **Sidecar .vtt + .srt** sa tabi ng video.
- Nagdaragdag ang **Audio track** ng musikang naka-loop o humihinto kasabay ng clip, na may mga fade at lakas. Pinapahina ng **Duck to** ang musika habang may tunog ang clip.
- Tumatakbo ang bawat isa sa **Mga Slide** sa sarili nitong oras, o sa **Tagal** kung walang nakatakda. Dissolve ang transition ng slide.

Kapag hindi makagawa ng MP4 o WebM ang isang browser, ibibigay sa iyo ng link na humihingi ng isa ang kabila. Kapag nawalan ng frame o haba ang mahabang recording, ipinapakita ng export panel ang pagbabago. Sa link, gamitin ang `vq`, `codec`, `fps`, `seconds` at `wait` ([Mga URL parameter](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Animation na tumatakbo sa browser
Isang file ang **HTML** mula sa dokumento ng Lolly Design na may timing, o mula sa Snippet, na may mga control sa play, seek at tunog. Nasa loob ang mga font, larawan at tunog, at tumatakbo ang file offline. May menu rin ang pelikulang may mga eksena. Hindi pa mae-export bilang HTML ang sequence na may video, Lottie o 3D clip, kaya mag-export ng video.
:::

::: details Mga still mula sa gawang may timing
Ang frame sa playhead ang still mula sa timeline ng [Sequence](/info/sequence-editor.html). Ilipat ang playhead sa sandaling gusto mo, pagkatapos ay mag-export.

Para sa ilang still, itakda ang **Mga Frame** sa tabi ng laki, hanggang 64. Hinahati ng Lolly ang sequence sa magkakapantay na bahagi at kinukuha ang gitna ng bawat isa.

::: figure exporting-contact-sheet
Apat na frame mula sa isang sequence.
:::

Nasa isang ZIP ang PNG, JPG, WebP at SVG: `<name>-01.png`, `-02.png` at iba pa. May isang pahina ang PDF para sa bawat still. Sa link, gamitin ang [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Mga caption para sa broadcast
Nag-e-export din ang Captions ng **TTML** at **SCC**, na may parehong mga salita at oras sa mga SRT at VTT file.

- **TTML** ang IMSC1.1 Text Profile na may isang region sa gitnang ibaba. Wala itong kulay, font o posisyon para sa bawat caption.
- May mga CEA-608 pop-on caption ang **SCC** sa channel 1, sa 29.97 frame bawat segundo na may drop-frame timecode. Hanggang 32 column ang linya ng bawat caption at hanggang 15 row. Pinapahinto ng character na wala sa mga set ng CEA-608 ang export, at ipinapakita ng mensahe ang character. Nahuhuli nang ilang frame ang caption na hindi umabot sa oras ng pag-load.

Hindi nagsusulat ang Lolly ng mga roll-up o paint-on na caption. Hindi pa na-check ang SCC sa isang broadcast tool o hardware decoder, kaya subukan muna ang file sa sarili mong system.
:::

### Mga animated na larawan

Piliin ang **GIF** para sa chat at email. Gumagana ito kahit saan, pero kaunti ang kulay nito. May buong kulay at transparency ang **APNG** at **Animated WebP**. Walang tunog ang alinman sa mga ito.

### Audio

Nire-record ng Lolly Audiogram ang boses mo, o kinukuha ang clip na idinagdag mo, at nagse-save ng **MP3**, **WAV**, **M4A** o **Opus**. Kapag nag-trim ka ng hindi naka-compress na WAV nang walang pagbabago sa volume at walang fade, nananatili ang mga orihinal na sample.

<!--i:eti-copy-->
## Maraming file nang sabay-sabay

| Ano ang mayroon ka | Gamitin |
|---|---|
| Isang table na may row para sa bawat file | Gumagawa ang [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) ng ZIP ng mga tapos na file |
| Na-save na gawa sa Mga Project | **I-render ang selection** o **I-render ang folder** |
| Isang pagbabago para sa ilang design | Binubuksan ng [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) ang mga ito nang magkakatabi |

::: details Mga tool na may ilang pahina
Nag-e-export ang Booklet, Print Sheet, Lolly Doc Studio at Lolly Markdown Slides ng PNG, JPG, WebP at SVG bilang isang file bawat pahina, sa isang ZIP. Pinapanatili ng Print Sheet ang buong sheet at mga cut mark nito sa DPI na itinakda mo. Ginagawa ng Battlecards, na nasa open source na folder na `community`, ang bawat row ng table na isang pahina ng iisang PDF.
:::

<!--i:eti-palette-->
## Kulay at HDR

sRGB ang gamit ng mga file na pang-screen at CMYK ang sa mga file na pang-print. Pinapatingkad ng card na **HDR** ang mga kulay ng brand at puting text mo sa HDR screen, at nananatiling madilim ang madidilim na bahagi. Naka-off ang card bilang default.

::: details HDR (matitingkad na kulay)
Lumalabas ang card para sa PNG, JPG, AVIF, TIFF, MP4 at WebM. May apat itong slider: **White** (ang pinakamaliwanag na punto, 400 hanggang 2000 nits), **Reach** (hanggang saan ang ningning sa mga tono), **Dark lift** (pinapanatiling madilim ng `0` ang madidilim) at **Focus** (tindi ng kulay).

Makikita mo ang ningning sa Preview, Quick Look at Safari sa mga Apple device, o sa Chrome sa HDR monitor. Normal ang hitsura ng file sa SDR screen.

::: warning Maraming platform ang nag-aalis ng HDR
Kapag nagse-save ang platform ng bagong kopya ng upload mo, puwedeng maging madilim o kupas ang larawan. Gamitin ang HDR kung saan ikaw ang may kontrol sa screen o site.
:::

Sa link, gamitin ang `hdr=1`, o ang `hdr=1600-60-0-50` para sa White, Reach, Dark lift at Focus. Sa [command line](/info/cli.html), gumagana ang `--hdr=1` para sa PNG at JPG. Para manatiling HDR ang mga orihinal habang nag-e-edit ka, tingnan ang [Pag-edit ng wide colour at HDR](/info/hdr-editing.html). Inililista ng [Higit pa tungkol sa hdr](/info/url-parameters.html#more-on-hdr) kung ano ang laman ng bawat file.
:::

::: details Mga colour profile
- **PNG at JPG:** sRGB, na may naka-embed na profile.
- **TIFF:** hindi naka-compress na sRGB.
- **Print PDF:** CMYK, na nasa output intent ang pamantayan ng press.
- **Print TIFF:** mga CMYK pixel, na nasa metadata ang pamantayan ng press at walang naka-embed na profile.
- **SVG:** sRGB.
- **EMF at EPS:** device RGB. Device CMYK ang **EPS (CMYK)**.
- **DXF:** ang AutoCAD Color Index.

Kailangan ng computer para sa dalawang TIFF na format, dahil hindi maipakita ng browser sa phone ang mga ito.

Ginagawang outline ng SVG, EPS at DXF ang text. Pinapanatili ng EMF ang text na nae-edit ng Office at Google Slides, maliban kung i-check mo ang **I-outline ang mga font**. Sa vector PDF, nahahanap at nakokopya pa rin ang text na ginawang outline. Sa link, gamitin ang [`_text`](/info/url-parameters.html#the-file) para pumili. Ipinapaliwanag ng [Kulay sa engine](/info/colour-engine.html) kung paano hinahawakan ng Lolly ang kulay.
:::

::: details PDF/X-4 at ang sarili mong press profile
Para sa Print PDF na sumusunod sa PDF/X-4, mag-load ng sarili mong CMYK profile at piliin ang row nitong **Embed** sa card na **Profile**. Nagko-convert ng mga kulay ang built-in na FOGRA39 profile pero hindi ito naka-embed, dahil mas bago ang bersyon nito kaysa sa tinatanggap ng PDF/X-4. Hindi rin magiging PDF/X-4 ang file kapag may RGB artwork na hindi na-convert, **Mga detalye ng stamp** o **Malakas** na password. Nasa [Kailan sinasabi ng Print PDF na PDF/X-4 ito](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) ang mga detalye.
:::

<!--i:eti-badge-check-->
## Ano ang nakatala sa file

Nagdaragdag ang Lolly ng mga tala kung paano ginawa ang file. Buksan ang **Mga content claim** sa export panel para makita ang mga ito at alisin ang check ng mga ayaw mo.

::: figure exporting-what-travels
Ang bawat tala, ang default nito at ang link parameter nito.
:::

::: details Pumili ng lisensya para sa gawa mo
Sa *None (all rights reserved)* nagsisimula ang **Lisensya**. Puwede mong piliin ang CC0 1.0, ang Public Domain Mark 1.0 o isang Creative Commons 4.0 na lisensya (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND o BY-NC-ND). Napupunta ang pangalan at link ng lisensya sa metadata ng file at sa Content Credential nito. Hindi tsine-check o ipinapatupad ng Lolly ang mga tuntunin. Naka-save kasama ng dokumento ang pinili mo. Sa link, gamitin ang `licence=`. May sariling field para sa lisensya ang tool na Claim.
:::

::: details Provenance at watermark
**Metadata.** Kung may mga field ang format, nasa file ang software, ang pinagmulan, ang pangalan ng tool at ang credit line mo. Walang ina-upload.

**DRAFT stamp.** Naglalagay ang experimental na tool ng nakikitang tatak. Alisin ang check ng **Include DRAFT stamp** para hindi ito isama.

**Lolly Imprint.** Naka-on bilang default ang hindi nakikitang watermark na ito sa PNG, JPG, JPEG XL, WebP, AVIF, TIFF at BMP, at sa mga larawang iginuguhit ng Lolly sa PDF o PowerPoint file. Hindi ito kailanman idinaragdag sa sarili mong larawan. Hindi ito nawawala kahit i-compress ulit, kaya makikilala pa rin ng [Lolly Verify](/#/verify) ang isang kopya. Pahiwatig ito at hindi patunay kung saan galing ang larawan. Wala itong personal na data. Alisin ang check ng **Lolly Imprint**, o gamitin ang `imprint=0`. Hindi pa nasusukat kung nananatili ito sa AVIF na na-encode ulit. [Paano gumagana ang Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Durable credential.** Format na TrustMark, na nababasa ng ibang tool, ang gamit ng pangalawang watermark na ito. Naka-off ito bilang default, dahil nagda-download ito ng model nang isang beses at pinapabagal ang bawat export. Gumagana ito para sa PNG, JPG, WebP, AVIF at TIFF sa web app. Gamitin ang `durable=1` sa link.
:::

::: details Ang tala ng design system
Itinatala ng file ang design system, ang na-publish na bersyon nito at ang [colourway](/info/colourways.html), tulad ng *Records: Acme · Colourway: Beach*. Ipinapakita ng card na **Design system** sa **Mga content claim** ang eksaktong mga salita bago ka mag-export, at inililista ang mga ito ng Lolly Design sa ilalim ng *Embedded in exports*. Alisin ang check ng card para hindi isama ang tala. Puwedeng pangalan ng kliyente ang pangalan ng design system, kaya basahin muna ang mga salita.

Nasa paglalarawan din ang colourway: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Hindi nakatala kung maliwanag o madilim ang pinili.

Ipinapakita ng [Lolly Verify](/#/verify) ang tala bilang **Design system**. Binubuksan ulit ng *Recreate with these settings* ang tool na may parehong bersyon at colourway. Kung wala sa device na ito ang design system na iyon, bumubukas ang tool gamit ang aktibo mo.

Hindi isinasama ng mga ito ang tala: Lolly Batch, folder na na-export mula sa Mga Project at 3D collection, at sa terminal app, ang CSV batch, export ng Projects at ang view na nagre-render ng lahat. Mag-export ng isang file mula sa tool para maitala ang design system.

Sa link, gamitin ang `_madewith=0` para hindi isama ang tala. Sa command line, gamitin ang `--no-madewith`. Para sa MCP server, gamitin ang `madeWith: false`.
:::

::: details Mga brand skill, brand page at kumpanya ng partner sa tala
**Mga brand skill.** Kapag inilista ng agent ang mga [brand skill](/info/brand-skills.html) na sinunod nito, nasa tala ang bawat isa kasama ang revision nito, tulad ng *Guided by: acme-brand 1.0*. Hindi sinusubok ng Lolly ang gawa laban sa isang skill. Galing lang ang listahan sa argument na `brandSkills` ng [MCP server](/info/mcp.html), kaya wala nito ang gawang ginawa sa app. Hindi kailanman itinatala ang text ng internal na skill. Sa Content Credential lang nakalagay ang listahan sa PDF o JPEG mula sa MCP server, kaya ipasa ang `c2pa` para sa mga file na iyon.

**Brand page.** Puwedeng idagdag sa tala ng nag-publish ng design system ang address ng [brand page](/info/brand-page.html#lead-back-from-your-files) nito. Naka-off ang setting bilang default, at naka-off din ito pagdating ng kinopya o na-import na design system. Pinapanatili ng pinamamahalaang design system ang address na itinakda ng manager nito.

**Kumpanya ng partner.** Itinatala ng gawang mula sa partner program ng Lolly Work ang kumpanya, ang program at ang revision ng mga detalye ng kumpanya, tulad ng *Partner: Northwind IT (Resellers, EMEA)*, at ang revision ng partner kit nito. Wala itong itinatalang tao, contact details, address o currency. Tingnan ang [Ang tala ng partner sa mga file](/info/manage/partner-programmes.html#the-partner-record-in-files).

Alisin ang check ng card na **Design system** para hindi isama ang lahat ng ito.
:::

::: details Saan inilalagay ng bawat format ang tala ng design system
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` at `brandPage` sa assertion na `tools.lolly.export`.
- **PNG, JPEG, WebP at JXL:** ang parehong mga value bilang mga property na `lolly:` sa XMP packet, sa namespace na `https://lolly.tools/ns/export/1.0/`.
- **SVG:** ang parehong mga property na `lolly:` sa block na `<metadata>`.
- **PDF:** mga keyword, tulad ng *Design system: Acme* at *Colourway: Beach*.

Sa Content Credential lang ng HTML, Markdown at CSS nakalagay ang tala. Hindi makapaglaman ng tala ang CSV, JSON, mga file ng kalendaryo, EPS, EMF, DXF at BMP, kaya hindi lumalabas ang card. Sa credential lang din nakalagay ang tala ng PNG na iginuhit ng command line nang walang browser.
:::

::: details Content Credentials (C2PA)
Ang Content Credential ay signed na [C2PA](https://c2pa.org) na tala kung ano ang gumawa ng file at kailan. Lumalabas na sira ang tala kapag binago ang file pagkatapos. Naka-check ang card na **C2PA** para sa halos lahat ng tool. Alisin ang check ng card, o gamitin ang `c2pa=off` sa link, para hindi isama ang credential. Mawawala rin kung gayon sa SVG ang credential ng anumang artwork sa loob nito. Sa device mo nagsa-sign ang Lolly, at hindi kailanman umaalis sa device ang key.

**Mga format.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus at FLAC, at bawat isa sa mga ito sa loob ng ZIP. Hindi puwedeng magkaroon nito ang ICO, EPS, EMF, DXF, BMP, PowerPoint, mga Office format at iba pang format ng text at data. Lolly Verify lang ang nakakabasa ng credential sa mga WebM, OGG at Opus file. Kailangan munang i-decompress ang SVGZ para mabasa ng iba.

**Ano ang itinatala ng credential**

- Ang tool, ang app at ang oras, at kung aling renderer ang gumuhit ng pahina ng Lolly Design.
- Ang [design system at colourway](#the-design-system-record).
- Ang mga setting mo. Itinatala nang buo ang mga pagpipilian sa menu, numero, switch at kulay. Bilang fingerprint lang itinatala ang mga pamagat, pangalan, tala, link at petsang tina-type mo, kaya walang makakabasa ng mga salita sa file.
- Ang pangalan at email mo bilang may-akda, kapag naka-on lang ang **Gamitin ang aking mga detalye para gumawa** sa **Mga Setting → Mga preference → Ang iyong mga detalye**.
- Mga larawan sa pahina na may sariling credential, at anumang AI source na nakatala sa mga ito. Para sa Darkroom, Filter at Lolly Asset Export, nakatala ang larawan bilang orihinal.
- [Mga gawang may credit](#source-credits), tulad ng emoji, at [mga na-save na tugtog](/info/generated-music.html#what-a-track-records) sa export ng video o audio. Itinatala lang ang gumawa ng tugtog kapag naka-on ang **Gamitin ang aking mga detalye para gumawa**.
- Para sa clip na kinuha mula sa [recording](/info/batch.html#start-from-a-recording): ang pangalan ng file at fingerprint ng recording, at ang simula at dulo ng kinuha. Hindi isinasama ang mga salita, mga nagsasalita at ang folder.
- [Isang approval](/info/work-approvals.html#review-an-exported-file) mula sa Lolly Work, kung may naitala: ang id nito, ang petsa at ang fingerprint ng ni-review na file. Wala itong mga pangalan, email o komento.
- Para sa file na ginawa mula sa isang [layunin](/info/visual-intent.html#what-goes-in-the-file): ang layunin, tool at wika. Fingerprint ang prompt, maliban kung hilingin ng tao o agent na nagre-render na itala ang mga salita.

**Ano ang nakikita ng iba.** Nababasa ng mga Adobe app, `c2patool` at contentcredentials.org/verify ang credential. Ipinapakita nila ang nag-sign bilang *unverified*, dahil sa device mo ginawa ang key. Para mag-sign gamit ang [beripikadong pagkakakilanlan](/info/content-credentials-identity.html), mag-enrol sa **Mga Setting → Mga preference → Content Credentials**.

Para i-check ang file, i-drop ito sa [Lolly Verify](/#/verify) o patakbuhin ang `lolly validate <file>`. Hindi puwedeng magkaroon ng credential ang PDF na may password. Hindi nagdaragdag ng credential ang mga utility na nagbabago ng sarili mong file.
:::

::: details Credit ng Pinagmulan
Kapag gumagamit ang design ng gawa ng iba, tulad ng emoji set, itinatala ng credential ang gawa, ang lumikha nito, ang lisensya at kung ano ang nabago. Ipinapakita ng row na **Credit ng Pinagmulan** sa **Mga content claim** kung ano ang hinihingi ng bawat source bago ka mag-download. Pagkatapos ng download, binabasa ng Lolly ang file para kumpirmahin ang mga credit. Kapag may pagpipilian sa lisensya, ipinapakita ng isang card ang mga opsyon. Hindi kailanman hinaharangan ng Lolly ang download. Sa tool na iginuhit bilang isang SVG, galing sa device mo ang emoji at walang credit. Inililista ng [Mga karapatan sa likha at credit](/info/creative-rights.html) ang mga lisensya.
:::

<!--i:eti-lock-->
## Proteksyon ng password

Para sa PDF o ZIP, buksan ang **Password** sa **Mga content claim** at mag-type ng password. Para sa kompidensiyal na file, piliin ang **Strong: Encrypted AES-256**. Basta-bastang pagbukas lang ang napipigilan ng **Weak: Simple Password**.

::: details Ano ang sakop ng bawat lock
- **Weak PDF:** 40-bit RC4, para sa RGB PDF na walang print marks o bleed. Dapat plain ASCII ang password, at ang unang 32 character lang ang binibilang.
- **Strong PDF:** AES-256 (PDF 2.0), para sa kahit anong PDF, kasama ang mga Print PDF at PDF sa batch ZIP. Pinapanatili ng Print PDF ang CMYK, mga marka at output intent nito, pero hindi ito puwedeng magsabing PDF/X-4.
- **ZIP:** ZIP export, folder mula sa Mga Project o batch. Nila-lock ng password ang bawat file sa loob, gamit ang ZipCrypto (Weak) o AES-256 (Strong). Naka-lock din sa AES-256 ang PDF sa loob.

Walang lock kapag blangko ang password. Hindi kailanman isinusulat ng Lolly sa link ang tinype na password. Isang beses lang gumagana ang link na may `?password=`, at inaalis ng Lolly ang password sa address ([higit pa tungkol sa password](/info/url-parameters.html#more-on-password)).

Para maglagay ng password sa share link, tingnan ang [Magbahagi ng link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopyahin, ibahagi o ipadala

- <!--i:photos--> Inilalagay ng **Kopyahin** ang file sa clipboard mo. Kung hindi makakopya ng larawan ang browser, dina-download ng Lolly ang file.
- <!--i:folder--> Sine-save ng **Keep editable** ang design sa Mga Project, para mabago mo pa ito.
- <!--i:link--> Gumagawa ang **Ibahagi** ng [link o .lolly file](/info/using.html#sharing-your-work).
- <!--i:upload--> Inilalagay ng **Ipadala kay** ang file sa serbisyong ikinonekta mo, tulad ng Google Drive.
- <!--i:layers--> Nasa **More ways to save and reuse** ang **Save to Projects folder…**, **Save output to Assets** at **Make many versions**.

::: details Mga share link mula sa Google Drive, Nextcloud, S3, Dropbox at OneDrive
Pagkatapos mong magpadala ng file, gumagawa ang **Gumawa ng share link** ng link sa serbisyong iyon nang hindi na nag-a-upload ulit. Ang **Magbahagi gamit ang cloud mo**, sa dialog ng Ibahagi, ay sabay na nagpapadala ng `.lolly` file at gumagawa ng link nito. Ipinapakita ng panel kung sino ang makakapagbukas ng link at kailan ito mag-e-expire.

Para itigil ang pagbabahagi, buksan ang **Mga link na ibinahagi mo** sa dialog ng Ibahagi. Puwedeng may password at petsa ng pag-expire ang link ng Nextcloud. Tumatagal ng 1 hanggang 7 araw ang link ng S3, at hindi mo ito maititigil nang maaga. Walang itinatabing kopya ng file o ng pag-sign in mo ang Lolly sa server. Inililista ng [Privacy](/info/privacy.html#every-network-request-the-app-can-make) kung ano ang natatanggap ng bawat serbisyo.
:::

::: details Mga approval at paghahatid sa Lolly Work (opsyonal)
Puwedeng piliin ng [organisasyong gumagamit ng Lolly Work](/info/organisation.html) ang mga format at setting na nakikita ng mga miyembro nito. Kapag kailangan ng approval ang file, **Humiling ng approval** ang nasa lugar ng **I-download**.

Kaya ring ihatid ng Lolly Work ang file sa mga destinasyong S3, WebDAV at HTTP, na may mga hakbang sa approval, resibo at audit record. Ipinapadala ng paghahatid na iyon ang file sa serbisyo ng organisasyon. Nananatili sa device mo ang karaniwang download. Mababasa ng mga operator ang [gabay sa paghahatid](/info/work-delivery.html) at ang [CLI batch at automation](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Mga format id para sa mga link at CLI
Sa link, gamitin ang `format=png`. Sa [command line](/info/cli.html), gamitin ang `--export=png`. Inililista ng [Mga link na may ginagawa pagbukas](/info/url-export.html#every-format-value) ang bawat value. Tinatanggap din ng command line ang `svgz`, `wmf`, `bmp`, `aac`, `ogg` at `flac`, at inilalagay ng mga package format na `rpm` at `tar.gz` ang file sa isang Linux package.
:::
