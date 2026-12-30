# Magsimula

Magbukas ng tapos na gawa, palitan ang mga salita at i-export ang sarili mong bersyon. Hindi mo kailangan ng account.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Iba pang halimbawa](/info/examples.html) · [Gumawa ng iyong unang file, hakbang-hakbang](/info/make-something.html) · [Ano ang Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Ilagay ang brand mo

Nagbubukas ang lolly.tools sa [Lolly Demo](/info/lolly-demo.html), isang sample na design system. I-set up ang sa iyo at gagamitin ng bawat tool ang mga kulay, font at logo mo.

![Ang Colours room ng Lolly Design System Setup sa bagong design system: isang live na chip, isang field at ang buong unang desisyon](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Buksan ang [Lolly Design System Setup](/#/start) at magsimula sa kung ano ang mayroon ka:

- <!--i:palette--> **Isang kulay.** Piliin ang pangunahing kulay mo. Gagawa ang Lolly ng palette mula sa kulay na iyon, na may maliwanag at madilim na hitsura.
- <!--i:upload--> **Isang tokens file.** Tumatanggap ang **Magdagdag mula sa…** ng tokens file mula sa Penpot o Tokens Studio, ng SVG o ng `LollyBrand` pack.
- <!--i:pentool--> **Isang tapos na design.** Sa Lolly Design, piliin ang **Mag-import ng design** at buksan ang isang [Figma, Penpot, Illustrator, InDesign o PowerPoint file](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Mga brand guideline.** Saklaw ng [Mula sa mga brand guideline papunta sa design system](/info/onboard-a-brand.html) ang isang buong identity.

Puwede kang tumigil pagkatapos ng isang kulay. Ipinapaliwanag ng [Lolly Design System Setup](/info/brand-studio.html) ang bawat bahagi.

::: details Tingnan, palitan at ibahagi ang design system
- **Tingnan ang aktibo** sa **Mga Setting → Design system**.
- **Magpalit** sa **Mga Setting → Mga preference → Mga sistema ng disenyo**. Puwedeng magkaroon ng ilan ang isang organisasyon. Ikinukumpara ng [Mga brand architecture](/info/brand-architectures.html) ang mga ayos.
- **Ibahagi** ang design system bilang `LollyBrand` file. Ii-import ng katrabaho mo ang file at makukuha niya ang parehong mga kulay, font at panuntunan.
- **Ang pinamamahalaang design system** ay galing sa organisasyon mo at may lock. Gumawa ng kopya para ma-edit ito.

![Ang tab na Design system sa Mga Setting: ang aktibong design system bilang pabalat at mga pahina](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Para sa mga developer: gumawa ng brand pack mula sa command line
Binabasa ng `ingest:brand` ang isang `tokens.json`, isang folder ng mga token set na may `$metadata.json` o isang `project.penpot` archive.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

Inirerehistro ng `--activate` ang brand bilang profile at ginagawa ang catalog nito. Patakbuhin gamit ang `LOLLY_PROFILE=acme` para gamitin ang bagong pack. Tingnan ang [Configuration](/info/configuration.html) at [Mga Design Token](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Ipasok ang mayroon ka na

- <!--i:pentool--> **Mga design** na bumubukas sa Lolly Design na nae-edit ang text at mga layer. Inililista ng [Mag-import ng design](/info/design-import.html) ang bawat format.
- <!--i:document--> **Mga deck.** Mag-drop ng PowerPoint file at gamitin ang mga slide nito, o [ilipat ang buong deck sa design system mo](/info/rebrand.html).
- <!--i:layers--> **Data.** Mag-paste ng table o mag-drop ng CSV file para punan ang isang chart, agenda o set ng mga ticket.

Sa device mo binabasa ang mga file mo. Puwede ring [magbukas ng file sa Lolly mula sa link](/info/url-app-links.html#open-a-file-from-a-link) ang isang website.

<!--i:eti-repeat-->
## Gumawa ng marami, magbahagi at mag-automate

Isang poster at apat na row sa spreadsheet:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Gumawa ng isa para sa bawat row** sa [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Magbahagi ng link** na nagbubukas ng parehong gawa sa ibang screen, o [itakda kung aling mga bahagi ang puwedeng baguhin ng iba](/info/create-a-tool.html).
- <!--i:download--> **Mag-export** para sa print, screen o video. Saklaw ng [Mag-export ng file](/info/exporting.html) ang mga laki at format.
- <!--i:cpu--> **I-automate** gamit ang [AI assistant](/info/collaborating-with-agents.html), [command line](/info/cli.html) o [MCP](/info/mcp.html).
