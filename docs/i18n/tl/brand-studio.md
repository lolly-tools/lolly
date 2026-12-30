# Lolly Design System Setup

<a id="design-system-setup"></a>

Idagdag ang logo, mga kulay at font mo, at gagamitin ang mga ito ng bawat tool ng Lolly. [Buksan ang Design System Setup](/#/start).

![Ang bahaging Mga Kulay sa Lolly Demo: ang palette sa kaliwa at isang poster sa mga kulay na iyon sa kanan](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Magsimula sa isang kapaki-pakinabang na pagpili

::: steps
- <!--i:eti-image--> **[Magdagdag ng logo](#logos)** Inililista ng Lolly ang mga kulay nito at ikaw ang pumipili ng pangunahin.
- <!--i:eti-palette--> **[Idagdag ang mga kulay mo](#the-first-colour)** I-paste, piliin o kunin ang mga ito mula sa larawan.
- <!--i:eti-type--> **[Pumili ng typeface](#type)** Gumamit ng Google Font o ng sarili mong font file.
- <!--i:eti-download--> **[I-export](#move-a-brand-between-devices)** I-save ang buong design system bilang isang file.
:::

Opsyonal ang bawat hakbang, kahit anong pagkakasunod. [Sumubok ng card](/#/tool/card) para makita ang mga setting mo sa isang design. Kung may brand guide ka, magsimula sa [Mula sa mga brand guideline papunta sa design system](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Mga logo

I-drop ang mga logo file mo sa bahaging **Mga Logo**. Nagmumungkahi ang Lolly ng slot para sa bawat file. Pindutin ang **Ilagay** para kumpirmahin.

May walong opsyonal na slot: pahalang at patayo, bawat isa sa primary, reverse, mono at mono reverse. Kapag itinanong ng Lolly ang **Alin ang pangunahing kulay?**, pumili ng isa at pindutin ang **Gamitin ang mga kulay na ito**.

::: details Gumawa ng logo mula sa pangalan
Buksan ang [Wordmark](/t/wordmark) at i-type ang pangalan. Inaayos nito ang salita sa font ng design system mo at nag-e-export ng SVG na naka-outline ang mga titik. Pagkatapos, i-drop ang file sa bahaging **Mga Logo**.
:::

::: details Mga logo file, pag-trim at dagdag na logo
- **Mga uri ng file.** Puwede ang SVG, PNG, JPEG o WebP sa isang slot. Eksaktong mga kulay ang ibinibigay ng SVG. Ang ibang uri ay nagbibigay ng mga kulay na sumasakop sa malaking bahagi ng logo.
- **Ibang slot.** Pindutin ang **Palitan ang slot** para makita ang walo. Pinapalitan ng **Palitan** ang logo sa slot na may laman.
- **Malalapad na margin.** Iaalok ng Lolly na i-trim ang mga ito. Pindutin ang Escape para panatilihin ang orihinal.
- **Mga kulang na bersyon.** Makakagawa ang Lolly ng mono o reverse na bersyon para sa bakanteng slot. May markang *Generated* ang alok.
- **Mga custom mark** ang para sa icon, crest o favicon.
- **Isa pang set ng logo.** Pindutin ang **+ Magdagdag ng isa pang logo** para sa sub-brand, produkto o event. Ipinapakita ng [Mga brand architecture](/info/brand-architectures.html) kung kailan ito gagamitin.
- **Mga kulay mula sa logo.** Ang pangunahing kulay ang nagiging primary mo. Nagiging kulay ng text ang madilim na neutral. Iniiwan ng **Hindi muna** ang mga kulay sa **Tray**. Sa bagong install, agad na inilalapat ng Lolly ang pinakamalamang na kulay at iniaalok ang **I-undo**.
:::

<!--i:eti-palette-->
## Mga kulay

### Ang unang kulay

Gamitin ang field sa itaas ng bahaging **Mga Kulay**.

- **I-paste** ang hex, `rgb()` o `oklch()` na value, pangalan ng kulay o buong listahan, pagkatapos ay pindutin ang **Idagdag**.
- **Pumili ng kulay** gamit ang chip, o mula sa screen kung may eyedropper ang browser mo.
- **Mag-drop ng larawan** para kunin ang mga kulay nito. Nananatili sa device na ito ang larawan.

Ang unang kulay mo ang nagiging **primary**.

### Mga role ng kulay: ano ang tawag sa mga kulay

Ang role ay trabaho ng isang kulay, sa sarili mong salita. Sa **Mga papel ng kulay**, pangalanan ang role, pumili ng maliwanag at madilim na kulay, pagkatapos ay piliin kung saan gagamitin ng mga tool ang role.

![Ang table ng mga papel ng kulay para sa isang inimbentong brand ng tela: Main, Accent, Supporting at Tertiary, bawat isa ay may maliwanag na kulay, madilim na kulay at gamit nito](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Basa rito ng Lolly | Gamit |
|---|---|
| **Lead colour** | Malalaking hugis at button |
| **Partner colour** | Ang pangalawang kulay sa isang gawa |
| **Background** | Sa likod ng lahat |
| **Teksto** | Mga heading at body text |
| **Tahimik na text** | Mga caption at maliliit na text |
| **Hairlines** | Mga guhit, border at divider |
| **Sa pangalan lang** | Wala, hanggang may pumili ng role sa isang colour field |

Puwedeng magkaroon ng ilang lead colour ang isang design system. Nasa [Magdagdag ng mga colourway sa design system](/info/colourways.html#add-colourways-to-a-design-system) ang mga hakbang.

::: details I-edit ang mga role at i-check ang contrast
- **Magdagdag.** Iminumungkahi ng **+ Magdagdag ng role** ang **Primary, Secondary** o **Main, Accent, Supporting, Tertiary**. Puwede kang mag-type ng ibang salita.
- **Mga gamit.** Sa iisang role lang ang bawat gamit. Kapag pinili mo ang gamit na nasa ibang role, lilipat ito sa role na ito. Hindi hinuhulaan ng Lolly ang gamit mula sa salita. Pinapanatili ng gamit na walang role ang sariling kulay ng design system at nakalista ito sa ilalim ng table.
- **Mga kulay.** Pindutin ang value para baguhin ang hitsurang iyon sa napiling colourway. Kinokopya ng **Kapareho ng light** ang maliwanag na kulay sa madilim. Minamarkahan ng **Nakopya** ang kulay na wala pang pumipili. Kinukumpirma ng **Panatilihin ang kulay na ito** ang pagpili.
- **Contrast.** Ipinapakita ng chip na **Aa** ang kulay ng text na pinipili ng Lolly, kasama ang **Nababasa nang maayos ang text**, **Malalaking text lang** o **Mahirap basahin bilang text**. Para sa text lang ang rating. Ipinapakita ng tooltip ang mga numero ng APCA at WCAG.
- **Kulay ng text mula sa file.** Minamarkahan ng **Sariling kulay ng text** ang value na sinasabi ng file ang kulay ng text. Pinapanatili ng Lolly ang kulay na iyon.
- **Palitan ang pangalan.** Ang salita lang ang nagbabago. Gumagana pa rin ang mga gawang gumagamit ng role.
- **Baguhin ang pagkakasunod.** I-drag ang handle, o i-focus ito, pindutin ang Space, gamitin ang mga arrow key at pindutin ulit ang Space.
- **Alisin.** Inililista ng Lolly kung ano ang gumagamit ng role. Iniiwan ng **Alisin at panatilihin ang mga kulay na iyon** ang mga kulay ng mga tool. Hindi naaalis ang role habang may panuntunan ng organisasyon, guide group, field ng tool o token na gumagamit nito. Hindi nakikita ng Lolly ang role na ginagamit ayon sa pangalan sa isang na-save na dokumento ng Lolly Design. Iuulat ng dokumento kung gayon na hindi nahanap ang kulay.
:::

::: details Saan lumalabas ang mga role sa mga tool, chart at file
- **Mga colour field.** Nauuna ang mga role sa listahan ng bawat colour field. Sumusunod sa colourway ang role na pinili mo. Pinipili ng **Aa** sa tabi ng role ang kulay ng text nito. Nasa ilalim ng **Iba pang kulay** ang iba.
- **Mga chart.** Sa Lolly Chart, ginagamit ng palette na **Design system - colour roles first** ang mga role ayon sa pagkakasunod mo. Hindi nito isinasama ang mga role na background, text, tahimik na text o hairline.
- **Mga bagong gawa.** Itinatakda ng **Tools start on** ang kulay ng bagong gawa: **Brand tint**, **Lead colour**, **Ink** o **Surface**. **Each tool's own choice** ang default. Hindi nagbabago ang na-save na gawa. Ang setting ay `toolDefaults` sa [token file](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Mga agent.** Binabasa ng mga agent ang mga salita sa design brief, sa `lolly://tokens` at sa `AGENTS.md` ng brand page. Ibinibigay sa kanila ng Lolly ang mga salita bilang data, hindi kailanman bilang tagubilin.
- **Terminal at iba pang file.** Inililista ng `lolly system status` ang mga role. Ipinapakita ng [Mga papel ng kulay sa ibang format](/info/design-tokens.html#colour-roles-in-other-formats) kung ano ang napapanatili ng bawat format.
:::

::: details Mga role sa token file na ikaw ang sumulat
Nasa ilalim ng **Sa file na ito, wala pang role** ang mga kulay na walang role. Mag-type ng salita at pindutin ang **Gumawa ng role**. Kahit walang role, gumagana pa rin ang mga ito ayon sa pangalan.

Hindi puwedeng maging role ang token na may numero sa pangalan. Kapag may hindi wastong tala sa file, walang control ang table at ipinapakita ang dahilan.
:::

::: details Lahat ng kulay na binabasa ng tool
Pitong kulay ang puwedeng gamitin ng tool: **Pangunahin**, **Pangalawa**, **Surface**, **Teksto**, **Muted**, **Gilid** at **Sa primary**. Puwede mong iwanang walang nakatakda ang alinman. Ginagamit ng walang nakatakda ang panimulang kulay, o **↳ sumusunod sa Primary** ang nakasulat.

Ang **Sa primary** ang kulay ng text sa ibabaw ng primary mo. Kinukuwenta ito ng Lolly, kaya walang picker. Pinapalitan ng **Maliwanag** at **Madilim** ang hitsurang nakikita mo.

Sa system na may mga colourway, itakda sa swatch editor ang primary, secondary at may tint na surface ng bawat colourway.

Galing din sa design system mo ang accent na kulay ng app. Para manatiling neutral ang app, i-off ang **Sinusunod ng interface ang design system** sa **Mga Setting → Hitsura**. Ginagamit pa rin ng mga tool at export ang design system.
:::

### Maghanap pa ng mga kulay

| Buksan | Ano ang mangyayari |
|---|---|
| **Tuklasin ang shades at harmonies** | Nagmumungkahi ng mga shade at kaugnay na kulay. Pindutin ang isang shade para iyon lang ang idagdag. |
| **Maghanap ng katugmang kulay** | Nagmumungkahi ng mga kulay na tugma sa primary mo, bawat isa ay may **+ Idagdag**. |
| **Muling buuin ang buong palette…** | Pinapalitan ang palette mula sa isang kulay, pagkatapos mong i-review ang mga pagbabago. |

::: details Muling buuin ang buong palette
Pindutin ang **I-preview ang buong rebuild**. Binibilang ng review ang mga role, kulay, shade curve at print lock na mananatili at ang mga magbabago. Ginagawa ng **Ilapat ang muling nabuong palette** ang pagbabago at iniiwan ng **Kanselahin** ang lahat gaya ng dati. Ibinabalik ng **I-undo** ang buong system.

Sa system na may mga colourway, sumusunod sa bagong kulay ang default na colourway. Pinapanatili ng iba ang mga kulay, pangalan, pagkakasunod at setting ng mga ito. Kung hindi mae-edit ng Lolly ang paraan ng pag-iimbak ng system sa mga colourway nito, ibinibigay ng card ang dahilan at walang nagbabago.
:::

::: details Mga shade curve, contrast at setting sa print
- **Tuklasin ang shades at harmonies.** Pumili ng **Panimulang kulay**, **Iskema** at 3 hanggang 20 **Mga Shade**. Itinatakda ng **Ayusin** ang tindi at contrast.
- **Maghanap ng katugmang kulay.** Pumili ng Complementary, Adjacent, Triad, Tetrad o Analogous. Sa Analogous, 2 hanggang 5 **Mga Accent** at **Angle** na mula 10° hanggang 45°.
- **Mga shade curve.** Baguhin ang lightness, chroma at hue sa buong set ng mga shade.
- **Contrast.** Inaayos ng **Contrast-lock** ang mga shade ayon sa mga target ng APCA sa background na pinili mo. Iniikot ng **Ikutin ang hue** ang buong set.
- **Print.** Panatilihin ang awtomatikong ink para sa primary, o magtakda ng CMYK build o spot ink.

Para mag-link sa isang seksyon, idagdag ang key nito sa `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` o `chart`.
:::

### Ang palette at bawat swatch

I-click ang swatch para baguhin ang pangalan, kulay, role o mga ink nito sa print. Ipinapakita ng **Chart ng kulay** ang palette sa isang gulong. Mag-drag ng tuldok para baguhin ang kulay. I-click ang bakanteng espasyo para magdagdag.

![Ang gulong ng kulay na may tuldok para sa bawat kulay sa palette at ang mga gray sa gilid](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Mga setting ng swatch at mga ink sa print
- **Kulay.** Gamitin ang mga OKLCH slider, **Hex**, **HSL**, **RGB** o **CMYK**. Nagko-convert lang sa kulay ng screen ang CMYK dito.
- Itinatakda ng **Naka-store bilang** kung paano naka-save ang kulay: **LCH** (ang default, na sakop ang mga wide-gamut na kulay), Hex, RGB o HSL.
- Nagbibigay ng role sa swatch ang **Gamitin bilang**. Pindutin ulit ang role para alisin ito.
- Nagtatakda ang **Mga panghalili sa print** ng eksaktong mga value ng **CMYK** o ng **Tiyak na kulay** (spot ink). May **Pangalan** ang spot ink tulad ng `PANTONE 186 C`, opsyonal na **Book** at **Finish** para sa foil, emboss, deboss, spot varnish, soft touch, die cut, crease o perforation. Ginagamit ang mga ito ng mga CMYK PDF at TIFF export. Tingnan ang [Mga colour profile](/info/exporting.html#colour-profiles) at [Spot ink bilang process](/info/exporting.html#spot-inks-as-process).
- Nagtatakda ang **Sa ibang space** ng hiwalay na value para sa isang colour space. Pinapalitan ng value mo ang kinuwenta sa pag-export.
- Ipinapakita ng **Gamut** sa chart ng kulay kung saan natatapos ang saklaw na kayang ipakita ng screen.
- **I-delete.** Inaalis ang kulay na idinagdag mo. Itinatago lang ang nabuong shade o kulay na may role, kaya gumagana pa rin ang mga tool na gumagamit nito.
:::

::: details Paggamit ng maraming swatch
- **Pumili gamit ang mouse.** Pindutin ang **Piliin**, o mag-drag ng parihaba sa bakanteng espasyo. Sunod-sunod na swatch ang kinukuha ng Shift-click. Nagdaragdag o nag-aalis ng isa ang Cmd-click o Ctrl-click.
- **Pumili sa touch.** Pindutin nang matagal ang isang swatch, pagkatapos ay i-tap ang iba.
- **Pumili gamit ang keyboard.** Gumagalaw ang mga arrow key, nagpapahaba ng pagpili ang Shift at arrow, nagpapalit ng pagpili ang Space, nag-aalis ang Delete at naglilinis ang Escape. Kinukuha ng Cmd-A o Ctrl-A ang lahat ng kulay mo.
- **Baguhin ang pagkakasunod.** I-drag ang handle, o i-focus ito, pindutin ang Space, gamitin ang mga arrow key at pindutin ulit ang Space. Nagkakansela ang Escape.
- **Baguhin ang isang value.** Pindutin ang `l`, `c` o `h`, pagkatapos ay gamitin ang mga arrow key.

Nasa selection bar ang **Ilipat sa**, **Magbigay ng role**, **I-download**, **I-duplicate**, **Kopyahin ang mga value** at **I-delete**. Isang Cmd-Z o Ctrl-Z ang nag-a-undo sa sabay-sabay na aksyon.
:::

::: details Mga gradient
Gumagawa ang **Mga Gradient** ng mga gradient mula sa palette. May 2 hanggang 8 stop at isang anggulo ang bawat isa. Swatch ang gamit ng stop, kaya nagbabago ang gradient kasabay ng swatch. Sa OKLCH naghahalo ang mga kulay.
:::

I-download ang palette bilang mga design token, CSS, SCSS, GIMP o Adobe Swatch Exchange mula sa itaas ng palette. Ikinukumpara ng [Dalhin kahit saan ang palette at mga font mo](/info/using.html#take-your-palette-and-fonts-anywhere) ang mga format.

<!--i:eti-type-->
## Type

1. Pindutin ang **Choose for Primary**. Primary ang font para sa body text, mga button at tool.
2. Mag-type ng pangalan ng Google Font at pindutin ang **Preview**, o i-drop ang sarili mong TTF, OTF o WOFF file.
3. Pindutin ang **Gamitin ang face na ito**.

Ginagamit ng mga heading, code at italic ang primary hanggang pumili ka ng font para sa bawat isa.

![Ang apat na card ng font sa bahaging Uri: Primary, Headings, Code at Italic, bawat isa ay may halimbawang linya](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Nagtatanong ang Lolly bago ang unang request sa Google. Natatanggap ng Google ang pangalan ng font at ang IP address mo. Pagkatapos ay nananatili sa device na ito ang font at gumagana offline.

::: details Mga font sa device na ito
Inililista ng panel na **Mga Font** ang bawat font at ang mga role nito. Nauuna ang sa iyo, sa ilalim ng **Sa design system**, at puwede mong i-delete ang mga iyon. Nasa nakatuping row ang mga panimulang font. Nag-i-install ng isa pa ang **Magdagdag ng face**.

Natatandaan ng **Kunin mula sa Google** ang sagot mo. Walang ipinapadala sa Google ang **Kanselahin**. Bukas ang lisensya ng mga font mula sa Google: OFL, Apache o UFL. Kasama sa file ng design system ang mga font na idinaragdag mo.
:::

<!--i:eti-upload-->
## Magpasok ng brand

Pindutin ang **Magdagdag mula sa…**, piliin kung ano ang mayroon ka at i-review ang resulta bago ka maglapat ng kahit ano.

| Piliin | Ano ang makukuha mo |
|---|---|
| **Lolly file ng pack o disenyo** | Mga token, kulay at, mula sa Lolly pack, mga font at logo |
| **PDF** | Mga logo, kulay at font mula sa deck o guidelines file |
| **Logo o screenshot** | Isang iminumungkahing palette |
| **Naka-save na web page** | Mga kulay at pangalan ng font mula sa HTML at CSS |
| **Font file** | Ang font, naka-install sa **Uri** |
| **Website** | Mga kulay, font at logo mula sa isang pahina, sa app o gamit ang browser extension |
| **Organisation library** | Mga logo, PDF at font mula sa nakakonektang library |

Naghihintay sa **Tray** ang mga na-import na item hanggang idagdag mo ang mga ito. Basahin ang token file na galing sa taong hindi mo kilala bago mo ito ilapat, dahil puwedeng may malusutan ang pag-check ng Lolly sa mga nakatagong tagubilin.

::: details Mga uri ng file at limitasyon
- **Lolly pack** (`.lolly`, o `.zip` mula sa mga web release bago ang 1.0.7). Isang hakbang lang ang pag-install.
- **Mga design token** (`.json`). W3C DTCG o Tokens Studio, o zip ng mga token set.
- **Penpot** (`.penpot`). Dala ang mga design token nito.
- **SVG.** Pumili mula sa mga kulay nito. Ang una ang nagiging primary mo.
- **Paleta** (`.gpl` o `.ase`). Mga kulay ng GIMP at Adobe Swatch Exchange.
- **`DESIGN.md`.** Dala ang mga token nito. Puwede mong itabi ang text nito bilang draft na brand skill. Makikita ng mga agent at brand page ang skill pagkatapos mong pindutin ang **Panatilihin ang skill na ito** sa **Skills**, at nananatiling internal ang skill.
- **Folder ng brand page.** Dapat tumugma ang bawat file sa `brand.json` ng folder, kung hindi ay tatanggihan ito ng Lolly. Mga token lang ang idinaragdag. Hindi kumukuha ang Lolly ng brand page mula sa isang address.
- **PDF.** Binabasa ng Lolly ang mga logo at kulay mula sa unang 30 pahina. Hindi nababasa ang mga value ng kulay na naka-print bilang text. [I-type ang mga ito sa Mga Kulay](/info/onboard-a-brand.html#colours).
- **Naka-save na web page.** Isang HTML file kasama ang mga CSS file nito, hanggang 20 file at 2 MB. Hindi kinukuha ang mga naka-link na file at hindi tumatakbo ang mga script.
- **Website.** Ipinapakita lang kung saan nakakabasa ng pahina ang Lolly: sa app, o sa browser na may extension, na binubuksan ang pahina gamit ang sarili mong pag-sign in. Walang binabasa hanggang pindutin mo ang **Basahin ang page**.

Hindi isinasama ang paglalarawan ng token na humihiling sa nagbabasa na balewalain ang mga tagubilin, nagsasabing may pahintulot o humihiling na magpatakbo ng code, at ipinapakita ng import kung saan naroon ang text. Binabasa nang linya por linya ang pag-check, kaya puwedeng makalusot ang ibang pagkakasulat.
:::

::: details File na may sariling mga salita para sa kulay
May sariling mga salita para sa kulay ang ilang token file at `DESIGN.md` file, tulad ng main o accent. Inililista ng Lolly ang bawat salita kasama ang kulay nito at iminumungkahing gamit. Palitan ang salita, baguhin ang gamit nito o alisin ang check para manatiling simpleng pinangalanang kulay. Galing sa maikling listahan ng mga salita ang mga mungkahi, walang AI model.

Idinaragdag ng **I-install kasama ang mga roles na ito** ang mga role. Ini-install ng **I-install nang walang roles** ang file ayon sa pagkakasulat. Walang nagbabago sa pag-install ng file na may mga role na.

Sa terminal, i-save ang mga mungkahi, i-edit ang `result.mapping` sa JSON file, pagkatapos ay mag-import:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

Tinatanggap ng `--map=suggested` ang bawat mungkahi.
:::

::: details I-review ang isang reference
Binubuksan ng logo, screenshot, website o naka-save na pahina ang **Subukan ang mga kulay na ito**, na may halimbawa at **Pangunahing kulay** na puwede mong baguhin. Pinapalitan ng **Ilapat ang mga iminungkahing setting** ang mga aktibong token setting ng iminumungkahing palette. Nananatili ang mga font at library file mo. Ibinabalik ng **Ibalik ang brand settings** ang mga dating setting.

Ipinapakita ng **Palette, detalye ng source at indibidwal na pagpili** ang nahanap ng Lolly. Mungkahi lang ang mga pangalan ng font. Mag-install ng font sa **Uri**. Ibinibigay ng web page ang mga style sa code nito, at kayang sukatin ng browser extension ang mga style sa pahina.

Sine-save ng **I-download ang design context** ang mga nahanap bilang JSON na ulat, kasama ang SHA-256 ng anumang HTML o CSS na ibinigay mo. Walang text ng pahina ang ulat at hindi ito signed na Content Credential.
:::

### Maghanap at maghambing ng itsura

Nasa **Maghanap ng look** ang mga na-save mong design system at ilang halimbawa ng Lolly. I-click ang isang look para makita ang preview, pagkatapos ay pindutin ang **Gamitin ang look na ito**.

![Dalawang look, Sunroom at Orchard, na magkatabi](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Nagiging aktibo ang na-save na system. Pinapalitan ng halimbawa ang mga kulay at style setting mo. Nananatili ang mga logo at font mo, at ibinabalik ng **Ibalik ang brand settings** ang dating look.

::: details Maghanap at magkumpara ng mga look
Maghanap ayon sa pangalan, tag ng kulay o font. Inaayos ng **Pinakamalapit sa kasalukuyang palette** ang listahan ayon sa kulay. Ipinapakita ng **Ikumpara ang looks** ang dalawa nang magkatabi. Magdagdag ng **Maghanap ng tags** sa na-save na system sa ilalim ng **Mga detalye at design context**.
:::

<!--i:eti-package-->
## Itago at ilipat ang design system mo

### Maglipat ng brand sa pagitan ng mga device

Nagse-save ang **I-export** ng isang `LollyBrand-….lolly` file na may mga kulay, font, logo at setting mo. Sa ibang device, i-drop ang file sa Design System Setup o gamitin ang **Magdagdag mula sa…**. Hindi mo kailangan ng account. Para ipadala ang brand mo sa ibang organisasyon, tingnan ang [Pakikipagtulungan sa mga partner](/info/partners.html).

### Ibalik ang mga naunang setting

Pindutin ang **Higit pa**, piliin ang **Ibalik ang brand settings**, pumili ng petsa at pindutin ang **I-restore**. Itinatago ng Lolly ang huling 20 checkpoint sa device na ito at sine-save muna ang mga kasalukuyan mong setting. Hindi nagbabago ang mga font at image file.

### Maglathala ng brand page

Pindutin ang **Higit pa**, pagkatapos ay **Mga bersyon at pag-publish**, pagkatapos ay **Mag-publish ng brand page**. Makakakuha ka ng folder na may press kit para sa mga tao at mga file para sa mga agent. Ipinapakita ng [Mga brand page](/info/brand-page.html) kung ano ang nagiging pampubliko at kung paano i-host ang folder.

::: details Mga token, font para sa Linux at pagbabagong hindi pa na-save
- Sine-save ng **Tokens (.json)** sa **Higit pa** ang mga design token nang walang font o logo.
- Gumagawa ang **Mga font para sa Linux (.rpm)** sa **Higit pa** ng nai-install na package ng mga font na idinagdag mo. Ipapakumpirma ng Lolly na puwede mong ipamahagi ang font na in-upload mo.
- Hindi nawawala sa pag-reload ang pagbabagong ginawa habang **Sina-save…** ang nasa bar. Iaalok ng isang card na ibalik ang mga pagbabagong hindi natapos i-save.
- Para magdagdag ng brand mula sa command line, gamitin ang [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Mga bersyon
Permanente at pinangalanang kopya ng design system sa device na ito ang isang bersyon. Laging pareho ang iginuguhit ng tool o link na gumagamit ng bersyon (`designv`). Hindi mo puwedeng i-delete ang bersyon o i-undo ang pag-publish.

- Nagtatabi ng bersyon ang **I-publish lang**. Sinusunod pa rin ng mga tool ang pinakabago mong mga pag-edit.
- Ginagawa ng **I-publish at gawing active** na ang bersyong iyon ang gamitin ng mga tool at app.
- Ibinabalik ng **Sundan ulit ang pinakabago** ang mga tool sa pinakabago mong mga pag-edit.
- Binabago ng **Ibalik ang pinakahuling mula sa version na ito** ang mga kasalukuyan mong setting para tumugma sa isang bersyon. Binabawi ng **I-undo** ang pagbabago.

Bago ka mag-publish, inuuna ng Lolly sa listahan ang mga inalis na token, dahil mawawalan ng value ang tool na gumagamit nito. Pagkatapos ng unang bersyon mo, buksan ang listahan sa `#/start?area=versions`.
:::

::: details Magkonekta ng agent
Nasa **Mag-connect ng agent**, sa ilalim ng **Mga bersyon at pag-publish**, ang text na ipe-paste para sa bawat opsyon:

- **AGENTS.md sa isang project.** Binabasa ng agent ang mga pangalan at panuntunan mo. Walang iginuguhit ang opsyong ito at hindi nito kailangan ng server.
- **Pampublikong server ng Lolly.** Gumuguhit ang agent gamit ang Lolly Demo, anuman ang system na nakabukas sa iyo. Walang key, at may badyet bawat araw ang server.
- **Instance mo.** Gumuguhit ang agent gamit ang mga design system sa instance. Binabasa ng server ang service token mula sa environment variable. Hindi kailanman ipinapakita sa sheet ang token.
:::

::: details Gamitin ang design context sa labas ng app
Sine-save ng **I-download ang design context** ang mga token, kulay, pangalan ng font, asset id, tala ng pinagmulan at panuntunan sa isang file. Walang font ang file at hindi nito pinatutunayan ang pagmamay-ari.

- Ginagawa ng `lolly system import` ang file na design system ng terminal. Tingnan ang [Dalhin ang design system mo](/info/cli.html#bring-your-design-system).
- Tsine-check ng `lolly system check` ang mga input ng Lolly Design laban sa file. Tingnan ang [Aling design system ang ginagamit ng isang command](/info/cli-decks.html#which-design-system-a-command-uses).
- Binabasa ng MCP client ang parehong brief mula sa `lolly://design-context`. Tingnan ang [MCP Server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Mga token, tunog, pagsulat at panuntunan

### Mga token

Inililista ng **Mga Token** ang bawat pinangalanang value: mga kulay, font, logo, sulok, spacing at anino. Binabasa ang mga ito ng mga tool ayon sa pangalan, kaya ina-update ng isang pagbabago rito ang bawat tool.

::: details Ano ang puwede mong baguhin sa Mga Token
- Nasa **Hugis at spacing** ang **Mga bilog na sulok** (`shape.radius`) at **Pag-aalis ng ritmo** (`space.base`). Agad na nase-save ang mga pagbabago at puwede mong i-undo.
- **Mga kulay.** Tsine-check ng Lolly ang mga pares na sabay na ginagamit ng mga tool at minamarkahan ang **Mahinang contrast**. Pindutin ang isang reference tulad ng `{color.brand.spearmint}` para kopyahin ang text.
- Nagdaragdag ang **Higit pang token** ng spacing, laki, lapad ng stroke, opacity, ikot, numero at anino bilang mga [design token](/info/design-tokens.html).
- Nasa itaas ng bahaging ito ang **I-download**, **Kopyahin ang CSS** at **Magdagdag mula sa…**.
- Inililista ng **Hitsura ng app (advanced)** ang mga value na gamit ng sariling mga screen ng Lolly.
- Hinahanap at ine-edit ng **Siyasatin ang bawat token (advanced)** ang anumang naka-store na value. Nire-review mo muna ang bawat pagbabago.
:::

### Mga file

I-drop ang mga larawan, audio, video at Lottie file na ginagamit ng brand mo. Lumalabas ang mga ito sa [Mga asset](/info/using.html#assets-your-library) at sa bawat asset picker, at nananatili sa device na ito.

### Tunog

I-play ang **Kalmado**, **Steady** at **Bright**, pindutin ang **Pumili** sa isa, pagkatapos ay **I-save ang tunog**. Binibigyan ng **Magkahalo** ng sariling tunog ang bawat gamit.

::: details Mga gamit, boses at music project
- **Mga gamit.** Ang gamit ay kung saan tumutugtog ang tunog. Ang unang tatlo ay **Magpaliwanag**, **Magpakita** at **I-play**. Gumagawa ng isa pa ang **Magdagdag ng gamit**. Itinatakda ng **Gawing pangunahin** ang default.
- Pinapatugtog ng **Music o With narration** ang isang gamit nang may boses o wala.
- Gumagawa ang **Isa pang tune** ng bagong tugtog na may parehong mga setting.
- Binubuksan ng **I-edit sa music generator** ang [generator](/info/music-generator.html). Ibinabalik ng **I-save sa gamit na ito** ang mga setting. Kung may naunang nag-save ng tunog sa ibang tab, mananatili ang bersyon nila at hindi isasama ang pag-edit mo.
- Itinatakda ng **Boses** ang boses, ang bilis nito at ang lakas ng musika sa ilalim nito. Pinapatugtog ng **Pakinggan ang boses kasama ang musika** ang dalawa. Nasa **Higit pa** ang mga tala sa pagbigkas at ang paghina ng musika habang nagsasalita ang boses.
- May takdang simula o wakas ang **Mga tala at signature** bilang sariling audio file. Ilagay ang file sa sequence mo, dahil hindi kailanman kasama ang signature sa nabuong musika.
- Nasa **Mga detalye** ang katangian ng tunog. Nagse-save ang **Magtala ng listening review** ng pangalan, petsa at mga tala para sa bersyong ito. Nagiging draft ulit ang tunog sa anumang pagbabago. Hindi sakop ng review ang mga tugtog na ginawa pagkatapos.
- Nagsisimula ang **Gumawa ng music project** ng project mula sa isang gamit. Pinapanatili ng **Bagong tune** ang tunog. Kapag nagbago ka ng mga setting, piliin ang **Ibalik ang tunog** o **Panatilihing akin** bago ka mag-save o mag-download.
- **Pagbabahagi.** Mga setting ng musika lang ang laman ng share link. Nananatili sa project ang mga tala. Magtabi ng na-render na recording kung kailangan mo ang eksaktong audio sa susunod.
:::

### Pagsulat

Ilista ang mga salitang iiwasan kasama ang salitang gagamitin, mga pangalang may takdang malalaking letra, ang pinakamahabang pangungusap at ilang halimbawa. Kapag may nagpupuno ng tool, nagpapakita ang Lolly ng mungkahi sa ilalim ng input. Hindi kailanman pinipigilan ng mga mungkahi ang export.

::: details Mga opsyon sa pagsulat
Iwanang blangko ang **Gamitin** kapag walang kapalit ang salita. Paghiwalayin ng kuwit ang ilang salitang iiwasan. Nagdaragdag ng tala ang **Dahilan**. Sa Batch, babala sa **Exceptions** ang parehong mga mungkahi. May boses ang Lolly Demo na puwede mong tingnan.

[Tsine-check ng `lolly system voice` ang text sa terminal](/info/brand-skills.html#check-text-against-the-voice). Nasa [Mga design token](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) ang format ng file.
:::

### Mga panuntunan

Pindutin ang **Magdagdag ng rule**, pumili ng mga kulay, font, nakapirming artwork o haba ng text, at markahan ang rule na **Kinakailangan** o **Advisory**. Sinusubok ng **I-render at suriin ang mga halimbawa** ang mga panuntunan mo sa isang poster, dalawang slide at isang chart.

::: details Paano tsine-check ang mga panuntunan
- Nililimitahan ng **mga panuntunang idinaragdag mo rito** ang reusable poster at tsine-check ang mga halimbawang larawan. Wala itong binabago sa ibang tool. Itinatala ng **I-approve at i-save** ang sarili mong approval sa device na ito.
- Ang **mga panuntunan sa token file**, tulad ng mga pares ng kulay, kapal ng text, alignment o logo para sa bawat background, ay may markang **Sinuri sa Design**. Tsine-check ang mga ito ng Lolly Design sa [Bago ka mag-export](/info/design.html#before-you-export), at tsine-check ng `lolly check` ang na-save na dokumento. May markang **Hindi sinuri** ang panuntunang hindi kayang i-check ng build na ito.
- Inililista ng **mga uri ng komunikasyon** ang mga uri sa token file na may sariling mga panuntunan, tulad ng linyang dapat lumabas. Tingnan ang [Isang brand, ilang uri ng komunikasyon](/info/kinds-of-communication.html).
- **Mga halimbawa.** Pinapalitan ng **Subukan ang sarili mong text** ang mga salita. Ipinapakita ng **Tingnan ang checks at sources** at **I-download ang check report** kung ano ang sinukat. Nagse-save ang **Gumawa ng reusable poster** ng `.lolly` na may takdang layout. Walang nai-publish ang pag-check.
- May apat na panuntunan ang **Lolly Demo**. Kinakailangan na walang headline na puro malaking letra. Payo lang ang body text na nakahanay sa kaliwa, mga markang tugma sa maliwanag at madilim na background, at putol-putol na linya para lang sa mga drop area.
:::

### Mga skill

Ang [mga brand skill](/info/brand-skills.html) ang mga nakasulat na pamantayan ng brand mo para sa mga tao at AI agent. Pumili ng skill na babasahin, pagkatapos ay pindutin ang **I-download ang skill (.zip)** o **Kopyahin bilang isang file**.

::: details Status, coverage at ang baseline
May status (**Draft** o **Naaprubahan**), setting na pampubliko o internal at revision ang bawat skill. Ikinukumpara ng **Coverage** ang skill sa mga token mo: kung ano ang tsine-check ng Lolly, ano ang nagkakasalungat, ano ang magkatugma at ano ang gabay lang. Ang design system na walang skill ay may baseline na isinusulat ng Lolly mula sa mga token at panuntunan nito. Dito mo binabasa ang mga skill at sa sariling mga file mo ine-edit ang mga ito.
:::

::: details Mga link sa bawat bahagi
Magdagdag ng key sa `#/start?area=`, tulad ng `#/start?area=color`.

- Board: `overview`
- Mga Kulay: `color`
- Uri: `type`
- Mga Logo: `logos`
- Mga Token: `tokens`
- Mga file: `catalogue`
- Tunog: `sound`
- Pagsulat: `voice`
- Mga panuntunan: `usage`
- Skills: `skills`

Permanente ang mga key, at binubuksan ng hindi kilalang key ang Board. Binubuksan ng `#/start?source=` ang isang source sa **Magdagdag mula sa…**: `file`, `pdf`, `image`, `font`, `url` o `page`.
:::

::: details Ang Board, ang bar at mga panimulang item
- Ipinapakita ng **Board** ang bilang ng mga kulay, font, logo, token at file, bawat isa ay may link sa bahagi nito.
- **Pangalan.** I-edit ang pangalan sa bar. Nagse-save ang Enter at nagkakansela ang Escape. Ang pangalan ay siya ring pangalan ng na-export na file.
- Nasa bar ang **Gawin itong sa'yo** habang gumagamit ka ng design system na kasama ng app. Nasa menu nito ang **Maghanap ng look**, **Magdagdag mula sa…** at **Pumili ng kulay**.
- Minamarkahan ng **Starter** ang value na kasama ng app at walang pumili. Hindi ibinibilang na mga kulay mo ang mga value na ito.
- **Keyboard.** Isang beses lang dumadaan ang Tab sa mga bahagi. Lumilipat sa pagitan ng mga ito ang mga arrow key, Home at End.
- **Phone.** Nasa ibaba ng screen ang mga bahagi, at nasa **Higit pa** ang **Magdagdag mula sa…**.
:::

<!--i:eti-layers-->
## Pamahalaan ang mga design system mo

Buksan ang **Mga Setting → Mga preference → Mga design system** para lumipat, magdagdag o mag-alis. Isang design system lang ang aktibo sa isang device.

| Design system | Ano ang puwede mong gawin |
|---|---|
| Sarili mo | Baguhin ang kahit ano. |
| Kasama ng app, tulad ng Lolly Demo | Mag-edit ng kopya. Nananatili sa listahan ang orihinal. |
| **Pinamamahalaan** ng isang instance o ng app | Gamitin at i-download. Para may baguhin, pindutin ang **Gumawa ng isang editable na kopya**. |

::: details Mga kopya, pag-reset at kung saan galing ang system
- Nasa **kopya** ang pangalan ng orihinal na may dagdag na “copy”. Itinatapon ng **I-reset sa orihinal** ang mga pagbabago sa kopya at ibinabalik ka sa orihinal. I-export muna ang kopya para maitabi ang mga pagbabago. Nananatili ang na-save na gawa at mga upload.
- Walang kopya ang **blangkong panimula**. Nagsisimula ng sarili mong design system ang unang pagbabago mo, at hihingin ng Lolly ang pangalan nito.
- Ipinapakita ng **Catalogue source** kung sino ang nagbibigay ng system, ang tokens asset nito at ang bersyon o checksum nito. **Kasama ng app na ito** o **Mula sa instance na ito** ang nakasulat sa label.
- Bumubukas ang **build na may iisang takdang brand** sa **Naka-set na ang brand na ito**, na may mga token at panuntunang mababasa.
- Ipinapakita ng [Paggamit ng Lolly Demo](/info/lolly-demo-in-use.html#switch-to-your-own) kung ano ang pinapalitan ng sarili mong system.
:::

::: details Pag-alis ng design system
Piliin ang **Alisin** sa menu ng system. Ipinapakita ng dialog kung aling system ang susunod na magiging aktibo. Nananatili ang na-save na gawa, mga upload at mga file na gamit ng ibang system.

Itinatago lang ang system na kasama ng app kapag inalis mo ito. Ipinapakita ito ulit ng **Bring back**. Hindi inaalis ang orihinal kapag inalis mo ang kopya. Kapag inalis mo ang system na galing sa instance, ang koneksyon lang ng kopyang iyon ang natatapos.
:::

::: details Pagbabago sa design system na galing sa server
Administrator ang nagbabago ng system sa server. Kung may `brand.edit` ang role mo sa Lolly Work, iniaalok din ng pinamamahalaang system ang **Edit for** para sa instance na iyon, at ibinabalik ng **Ipadala kay** sa **Mga bersyon** ang mga pagbabago. Ipinapadala ang mga kulay, colourway, papel ng kulay at address ng brand page. Nasa [I-edit ang instance na ito mula sa studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) ang mga hakbang.

Mababasa ng mga operator ang [Pag-alis ng design system sa catalog](/info/configuration.html#removing-a-catalogue-design-system) at [Mga design system na kasama at lokal](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Saan susunod

- [Mga colourway](/info/colourways.html): ilang lead colour sa isang design system.
- [Mga brand architecture](/info/brand-architectures.html): mga dibisyon, produkto at kliyente.
- [Mga brand page](/info/brand-page.html): press kit sa isang address.
- [Mga design token](/info/design-tokens.html): ang format ng file.
