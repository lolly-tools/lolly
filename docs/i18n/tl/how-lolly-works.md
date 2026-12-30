# Paano gumagana ang Lolly

Nasa Lolly tool ang mga panuntunan para sa isang uri ng file: ang layout, typography, mga kulay at kung aling mga bahagi ang puwedeng baguhin ng iba. Ikaw, ang katrabaho mo, isang script o AI agent ang pumupuno sa mga field, at sumusunod ang bawat file sa mga panuntunang iyon.

<!--i:eti-repeat-->
## Isang tool, mga patakaran mo, maraming file

Isang beses lang i-set up ang tool. Mula noon, pareho na ang typography, kulay at spacing ng bawat file, mula sa isang card hanggang sa spreadsheet na puno ng mga row sa isang dosenang wika.

![Ang Wordmark tool na may Form na naka-type sa text box at ang tapos na pink na wordmark sa tabi ng mga control](/info/shots/aud-rules-in-the-tool.svg)

Mga salita lang ang ita-type ng gagawa ng ika-isandaang file, kaya mas kaunti ang kailangang i-check.

<!--i:eti-users-->
## Sino ang gumagamit ng tool

Tatlong tungkulin sa organisasyon ang nagtutulungan sa iisang campaign card.

![Isang beses itinatakda ng designer ang mga patakaran sa tool; pinapatakbo ito ng developer mula sa script at kahit sino ay puwedeng pumuno sa mga field nito; kapwa gumagawa ng mga tapos na file](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Itinatakda ng designer ang mga panuntunan.** Inaayos niya ang card sa Lolly Design gamit ang typography at mga kulay ng brand, pagkatapos ay pinipili kung aling mga field ang mananatiling bukas. Isang beses lang niya itong ginagawa.
- <!--i:code--> **Pinaparami ito ng developer.** Tumatakbo ang parehong tool sa gabi-gabing script sa pamamagitan ng command line. May bagong chart o bersyon sa ibang wika na handa tuwing umaga.
- <!--i:people--> **Kahit sino ang pumupuno.** Isang sales rep na nasa eroplano, walang network at walang pagsasanay sa design, ang nagbubukas ng tool at gumagawa ng card para sa meeting bukas.
:::

Ang bagong chart ng developer ay render na tulad nito, na ginawa mula sa isang data string at ilang setting:

![Stacked area chart na may pamagat, tatlong series sa malamig na palette, mga axis at legend](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Apat na paraan para gumawa ng file

Ginagamit ng bawat paraan ang parehong engine sa parehong tool, kaya tumutugma ang file na ginagawa ng script sa pini-preview mo sa app.

Bawat kontrol sa ibaba ay ginawa mula sa isang declared input sa `tool.json`. Isusulat mo ang linya sa manifest, iginuguhit ng host ang widget, at ang parehong model ang nagpapatakbo sa CLI at sa URL.

- <!--i:people--> **Sa app, isa-isa.** Magbukas ng tool, punan ang mga field at pindutin ang **I-export**. Gagabayan ka ng [Gumawa ng iyong unang file](/info/make-something.html) sa paggawa ng isa.
- <!--i:layers--> **Sa app, marami nang sabay.** Tumatanggap ang [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) ng na-paste o na-import na table at nagre-render ng isang tapos na file bawat row.
- <!--i:cpu--> **Mula sa script o AI agent.** Pinapatakbo ng [CLI](/info/cli.html) ang tool nang walang interface, at hinahayaan ng [MCP server](/info/mcp.html) ang agent na maghanap at magpatakbo ng mga tool. Nasa link ng tool rin ang mga input.
- <!--i:server--> **Sa server ng organisasyon mo.** Nagre-render ang [Lolly Work](/info/organisation.html) sa server sa ilalim ng sign-in at patakaran sa tool ng organisasyon mo, nagtatago ng mga job na puwede nitong ituloy at hinahawakan ang output para sa download o aprubadong paghahatid.

Nakadepende sa mga format ng tool at sa kakayahan ng host kung aling paraan ang magagamit ng job. Kailangan ng ilang format ng browser, kaya ipinapasa ng command line ang mga iyon sa browser tier. Inililista ng [Mag-render gamit ang CLI](/info/cli-rendering.html) kung saan nire-render ang bawat format.

<!--i:eti-monitor-->
## Ano ang tumatakbo kung saan

Sa device mo tumatakbo ang paggawa, pag-edit at pag-export, nang walang account. Kumokonekta lang ang feature na nangangailangan ng server, tulad ng Sync o pagpapadala ng file sa nakakonektang serbisyo, kapag ginagamit mo ang feature na iyon. Sa Lolly Work, ginagamit ng mga shared project, live na pag-edit ng team, approval at server job ang server ng organisasyon mo. Pinagtatabi ng [Ano ang tumatakbo kung saan](/info/compare.html#what-runs-where) ang dalawang bahagi.

<!--i:eti-graduation-cap-->
## Susunod na babasahin

- [Gawin ang una mong file](/info/make-something.html), para subukan ito ngayon.
- [Magsimula](/info/quickstart.html), para ipasok ang sarili mong design system.
- [Mag-automate](/info/builders.html), para sa command line, mga link at agent.
- [Arkitektura ng Lolly](/info/overview.html), para sa mga contributor: ang engine, mga shell at ang mga patakarang nag-uugnay sa mga ito.
