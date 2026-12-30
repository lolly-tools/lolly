# Mag-import ng design

Magbukas ng file mula sa Figma, Penpot, Illustrator, InDesign, Photoshop o Affinity sa Lolly Design, at i-edit ang text, mga hugis at larawan nito. Sa device mo binabasa ang file at walang ina-upload.

::: steps
- <!--i:eti-lolly--> **Buksan ang importer** Sa [Lolly Design](/#/tool/design), buksan ang **Lolly menu** at piliin ang **Mag-import ng design**.
- <!--i:eti-layers--> **Piliin kung paano** Sa ilalim ng **I-import bilang**, palitan ang board, magdagdag ng mga artboard o gumawa ng video.
- <!--i:eti-upload--> **Kunin ang file** Nagiging box na nae-edit mo ang bawat layer.
- <!--i:eti-eye--> **Ikumpara** I-check ang mga font at kulay laban sa orihinal.
:::

![Lolly Design na may poster sa canvas at nasa itaas ng tool rail ang Lolly menu](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Piliin kung paano papasok ang file

| I-import bilang | Ano ang makukuha mo |
|---|---|
| **Palitan ang board** | Isang pahina, sa laki ng file. Kapag mahaba ang PDF o deck, itatanong kung aling pahina. |
| **Bilang mga artboard** | Bawat pahina o slide bilang artboard |
| **Bilang timed scenes** | Bawat pahina bilang eksena sa timeline |

<!--i:eti-image-upload-->
## Ano ang pumapasok mula sa bawat app

| App | File | Ano ang pumapasok |
|---|---|---|
| **Figma** | `.fig`, mula sa *File → Save local copy* | Mga layer na nae-edit, nang walang Figma account o plugin |
| **Penpot** | `.penpot` o `.zip` | Mga board, layer, pahina at grupo. Pinapanatili rin ng `.penpot` file ang mga [layout](#penpot-layouts-kept-or-fixed) nito. |
| **Illustrator** | `.ai` na na-save bilang *PDF-compatible*, o `.pdf` | Vector art, text at mga larawan |
| **InDesign** | `.idml`, o `.indd` at `.indt` bilang [preview](#indesign-files) | Bawat spread kasama ang mga margin nito |
| **Photoshop** | `.psd` o `.psb` | Text, mga hugis at path. Nagiging larawan ang [ibang layer](#photoshop-files). |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` o `.aftemplate` | [Mga artboard, hugis, text at larawan](#affinity-files) |
| **PowerPoint** | `.pptx` | Isang slide o lahat ng slide. Binabago rin ng [I-rebrand ang deck](/info/rebrand.html) ang hitsura. |
| **AutoCAD at mga CAD app** | `.dxf` | [Mga linya, kurba at text](#dxf-drawings-and-floor-plans), nakagrupo |
| **Iba pang design app** | `.svg` | Mga hugis, text at larawan. Sa Figma, alisin ang check ng *Outline text* bago ka mag-export. |

::: details Mga file ng Premiere, Final Cut at Bannerbear
- **Premiere** at Final Cut Pro 7: isang `.xml` file, o Lolly XML at media ZIP. [Palitan ng Premiere XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO at Final Cut Pro X**: isang `.edl`, `.otio` o `.fcpxml` file (1.8 hanggang 1.11). [Palitan ng EDL, OpenTimelineIO at FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: isang V5 image template bilang `.json`. [Mga template ng Bannerbear](#bannerbear-templates)

Para sa mga timeline file, piliin ang **Palitan ang board**. Bubukas ang mga clip sa timeline at ililista ng ulat ng import kung ano ang hindi nailapat. Nasa [Mga format](/info/formats.html#bringing-files-in) ang bawat iba pang file na binubuksan ng Lolly.
:::

Wala kang file? Buksan ang isa sa mga design na ito.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Ano ang nangyayari sa mga layer

- Nananatiling text ang **text**, kasama ang laki, kapal, alignment at mga kulay nito.
- Nananatiling hugis ang **mga parihaba, bilog at pill**, kasama ang fill, opacity at ikot ng mga ito.
- Napupunta ang **mga larawan** sa **Aking mga image** sa device mo.
- Nagiging larawan ang **kumplikadong art** na may mga gradient o blend, at hindi nagbabago ang hitsura nito.

Ikumpara ang resulta sa orihinal bago ka magbahagi. Puwedeng magmukhang iba ang naputol na text, nawawalang font at mga CMYK na kulay.

<!--i:eti-palette-->
## Mga font at kulay ayon sa design system mo

Ang font na wala ka ay pinapalitan ng font mula sa design system mo. Inililista ng abiso ang bawat pagpapalit at may button itong **Magdagdag ng brand fonts**. Para manatili ang font ng kumpanya mo, idagdag ito sa bahaging **Uri** ng [Lolly Design System Setup](/info/brand-studio.html) bago ka mag-import. Hindi nagbabago ang mga na-import na kulay hanggang pumili ka ng iba mula sa palette mo.

<!--i:eti-info-->
## Mga tala para sa bawat app

::: details Mga layout ng Penpot: ano ang nananatili at ano ang nagiging fixed
Pinapanatili ng `.penpot` file ang mga flex at grid layout nito, mga grupo sa loob ng grupo, mga pinangalanang pahina, opacity at mga blend mode. Ipinapaliwanag ng [Layout sa Lolly Design](/info/design-layout.html) ang mga control. Nagiging larawan ang grupong may mask, anino o blur kung saan mapapanatili ang hitsura, at nagpapakita ng error ang kombinasyong hindi suportado.

Sa mas lumang ZIP export ng Penpot, SVG ang bawat pahina, kaya fixed ang posisyon ng bawat layer. Ibinibigay ng mensahe pagkatapos ng import ang bilang ng mga layout na naging fixed. Ganito rin ang pag-import ng isang board na na-export bilang SVG, pero walang mensahe.
:::

::: details Mga InDesign file
**Preview pa lang ang pag-import ng `.indd` at `.indt`.** Puwedeng maiba sa InDesign ang spacing, mga style at effect, at inililista ng ulat ng import ang mga babala. Kapag mahalaga ang resulta, mag-export ng `.idml` file mula sa InDesign (*File → Export → InDesign Markup*) at iyon ang i-import.

Sa device mo kino-convert ng Lolly ang file, nang walang InDesign. Bumubukas ang mga file mula sa InDesign 2.0 pataas, hanggang 100 MB sa app at 128 MB sa terminal. Puwede mong kanselahin ang conversion.

- **Nananatili:** mga paragraph at character style, mga item ng master page, table, listahan, fill, stroke, bilog na sulok, opacity at mga blend mode.
- **Tinatantya:** nakahanay sa kaliwa ang justified na text. Ginagamit ng frame na may ilang laki o font ang pinakamadalas. Unang kulay ang gamit ng gradient. Nasa unang frame ang lahat ng text na dumadaloy sa ilang frame. Nawawala ang mga panloob na border ng pinagsamang cell, at iginuguhit na bilog ang ibang hugis ng sulok.
- **Hindi isinasama:** espasyo bago at pagkatapos ng talata, mga indent, all caps, small caps, superscript, subscript, horizontal scale, skew, text wrap, anino, iba pang effect, patayong alignment sa frame, mga table style at bagay na naka-anchor sa text. Binibilang ng ulat ang bawat isa.
- **Nawawalang litrato:** piliin ang pangalan nito sa Navigator, piliin ang **Itakda ang imahe** sa Inspector at i-upload ang orihinal.

Sa terminal, kino-convert ng `lolly adobe indd document.indd --output=document.idml` ang file at inililista ng `lolly adobe idml document.indd` ang bawat spread. Isinulat ang converter mula sa mga sample na file. [Pinagmulan at mga paalala](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Mga Photoshop file
Nagbubukas ang Lolly ng mga dokumentong RGB na 8, 16 at 32 bit, grayscale, CMYK at Lab, at ipinapakita ang mga ito sa 8 bit. Nagiging larawan o tantiya ang text, mga effect at smart object na hindi mabasa ng Lolly. Hindi beripikado na katugma ito ng Photoshop, kaya ikumpara ang resulta.

Sa terminal, siyasatin ang file, magtabi ng hindi nagalaw na kopya, o gumawa ng dokumento ng Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Isinusulat ng huling command ang bawat layer na larawan bilang PNG sa `media`, kaya makakagawa ng `.lolly` file ang `lolly package design.json --asset-dir=media`. Binubuksan din ng [Lolly Darkroom](/info/darkroom.html) ang mga layer ng Photoshop at GIMP para sa pag-grade.
:::

::: details Mga Affinity file
Bumubukas sa device mo ang mga file mula sa Affinity 1, 2 at 3, nang walang Affinity.

- **Nananatili:** mga artboard (o pahina), mga grupo at pangalan ng mga ito, opacity, mga karaniwang blend mode, parihaba, kurbang may mga point na nae-edit, solid at gradient na fill, stroke, drop shadow, text style, table at larawan.
- **Hindi isinasama o tinatantya:** bevel, blur, glow at iba pang effect, mga adjustment, live filter, mask, master page, stroke sa loob o labas ng kurba at ang colour profile ng mga CMYK na larawan. Inililista ng ulat ng import ang bawat isa at kung ilan.
- Muling inaayos ang **text**, kaya puwedeng lumipat ang mga putol ng linya. Pinapalitan ng pinakamalapit na font ang nawawala.

Hindi inilalathala ng Affinity ang format ng file nito. Isinulat ang reader nang may tulong ng AI mula sa isang pampublikong paglalarawan at hindi ito na-check sa Affinity. Kapag hindi mabasa ang mga layer, bumubukas ang file bilang isang larawan na may tala. Kapag mahalaga ang resulta, mag-export ng SVG o PDF mula sa Affinity.

Hanggang 96 MB ang file, na may 32 milyong decoded na pixel. Hindi bumubukas ang mga asset library, brush at style. Sa terminal, inilalabas ng `lolly affinity file.afdesign` ang mga detalye, isinusulat ng `--preview=preview.png` ang preview at isinusulat ng `--output=design.json` ang mga layer. [Pinagmulan at provenance](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Mga DXF drawing at floor plan
Bumubukas ang mga ASCII at binary na file na na-save ng AutoCAD R12 hanggang 2018. Nagiging grupo ang bawat DXF layer, at nagiging text box ang bawat piraso ng text. Iniaakma ang drawing sa mga 2,400 pixel sa mahabang gilid. Ibinibigay ng ulat ng import ang totoong scale bilang “one pixel is N mm”. Binabasa bilang millimetre ang file na walang yunit.

- **Hindi isinasama, at binibilang sa ulat:** mga external reference (XREF), paper-space layout, viewport, layer na naka-off o frozen, hatch, solid, leader at larawan. Buksan ang external reference bilang sarili nitong file.
- **Mga font:** hindi maiguhit ng Lolly ang mga SHX font, kaya default na font ang gamit ng text na iyon.
- **Mga limitasyon:** 32 MB, 2 milyong group code, 250,000 entity, 10,000 block at 2,000 layer ng Lolly Design. Hanggang walong antas ang pagpapalawak ng mga block.

Sa terminal, inilalabas ng `lolly dxf plan.dxf` ang ulat. Nagsusulat ng preview ang `--output=plan.svg`, isinusulat ng `--output=plan.json` ang mga box at ang mga layer lang na iyon ang itinitira ng `--layers=WALLS,DOORS`.
:::

::: details Mga template ng Bannerbear
I-download ang JSON ng V5 template, o hayaan ang [`lw render-api inventory`](/info/work-move-from-render-api.html) na magtabi ng kopya ng bawat isa. Buksan ang file dito, o patakbuhin ang `lolly import template.json`.

- **Nananatili:** text, mga parihaba, bilog at frame ng larawan, kasama ang posisyon, laki, ikot at opacity. Nagiging id ang mga pangalan ng layer, kaya magagamit ng mga lumang request ang parehong mga pangalan.
- **Tinatantya:** nagiging simpleng box ang SVG na hugis, handa para sa artwork.
- **Nakalista at hindi isinasama:** nakalista ang mga larawan at font pero hindi dina-download. Hindi isinasama ang mga QR code, bar code, rating, Lottie, audio wave, animated na background, grupo, nakatagong layer at layer na walang takdang box.

Ginawa ang import na ito mula sa pampublikong dokumentasyon ng Bannerbear at hindi pa napapatakbo sa totoong account. Ikumpara ang resulta sa preview ng template. Mga pangalan ng field at preview lang ang ibinibigay ng Bannerbear V2 at Placid, kaya gawin ulit ang mga template na iyon sa tingin.
:::

<!--i:eti-film-->
## Gawing video

Piliin ang **Bilang timed scenes**, o i-drop ang file sa gallery at piliin ang **Gumawa ng video mula sa mga frame nito**. Nagiging clip ang bawat frame, board o pahina, ayon sa pagkakasunod. I-trim ang mga clip, magdagdag ng musika o voiceover, pagkatapos ay mag-export ng MP4, WebM, GIF o APNG. [Ang sequence editor](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Magpatuloy

- [Magbahagi ng design na may mga panuntunan](/info/create-a-tool.html): hayaan ang iba na palitan ang mga salita at larawan.
- [Mag-choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): i-animate ang mga layer ng na-import na pahina.
- [Gumawa ng maraming bersyon](/info/batch.html#make-many-versions-of-one-design): isang tapos na file para sa bawat row ng spreadsheet.
- [Mag-export ng file](/info/exporting.html#word-opendocument-and-indesign): print, web at InDesign IDML.
- [Mga design token](/info/design-tokens.html): dalhin ang mga kulay mo mula sa Penpot o Tokens Studio.

<!--i:eti-shield-check-->
## Mga limitasyon at kaligtasan

- Hanggang 100 MB ang file, at hanggang 20,000 layer at 256 pahina ang dokumento ng Lolly Design.
- Hanggang 2,000 element ang SVG artwork. Nagpapakita ng babala ang Lolly at hindi isinasama ang iba.
- Inaalis ng Lolly ang mga script, event handler at foreign object sa bawat SVG, kaya walang tumatakbong code mula sa file.
