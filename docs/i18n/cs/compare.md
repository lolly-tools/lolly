# Lolly ve srovnání, nástroj po nástroji

Lolly vytváří hotové soubory, které se drží tvé značky, na tvém vlastním zařízení. Některé aplikace pro design může nahradit a vedle jiných pracuje. Každá stránka níže začíná tím, co druhý produkt dělá lépe.

_Poslední kontrola: 28. září 2026._

<!--i:eti-grid-->
## Srovnání podle produktu

- [Lolly a Canva](/info/compare-canva.html) – šablony, běžný design a společná produkce pro značku.
- [Lolly a Adobe](/info/compare-adobe.html) – úpravy, převody, profesionální výstup a Content Credentials.
- [Lolly a Figma](/info/compare-figma.html) – design, živá spolupráce a opakovaná výroba podkladů.
- [Lolly a Penpot](/info/compare-penpot.html) – open source design, sdílené tokeny a práce v organizaci.
- [Lolly a značkové portály](/info/compare-brand-portals.html) – schválené knihovny, zamčené šablony, identita, kontrola a reporty.
- [Lolly a renderovací API](/info/compare-render-apis.html) – automatické generování na tvém zařízení, v CI nebo na vlastním serveru a [jak přejít](/info/work-move-from-render-api.html) z Bannerbearu nebo Placidu.
- [Lolly a online převodníky souborů](/info/compare-converters.html) – převod formátů na tvém vlastním zařízení.
- [Srovnání designových MCP pro AI](/info/create/compare-ai-design-mcps.html) – formáty souborů, hosting, přístup agentů a licence u Lolly Tools a IMG.LY CoDesign.

[Jak si Lolly stojí ve srovnání](/info/positioning.html) nabízí pohled po jednotlivých schopnostech. Každé srovnání má datum. Tvrzení, které už neodpovídá některému z produktů, je potřeba opravit.

<!--i:eti-map-pin-->
## Co kde běží

Každé srovnání pokrývá dvě části jednoho projektu s otevřeným zdrojovým kódem. **Lolly** je engine, aplikace a nástroje. **Lolly Work** je server organizace, spravovaný v [repozitáři lolly-work](https://github.com/lolly-tools/lolly-work). Obě části mají licenci MPL-2.0 a organizace rozhoduje, které služby Lolly Work zapne.

::: cols
## Na tvém zařízení: Lolly

- Samostatné použití bez účtu
- Tvorba, úpravy, převod a export
- Funguje offline, jakmile jsou uložené potřebné nástroje a assety
- Content Credentials podepsané na zařízení
- Soukromá spolupráce mezi dvěma zařízeními, bez serveru

## Na serveru tvé organizace: Lolly Work

- Jednotné přihlášení, zřizování přes SCIM, role a zásady
- Sdílené katalogy, týmové projekty a pracovní spolupráce
- Schvalování, přehledy využití a auditní záznamy
- Serverové vykreslování, obnovitelné úlohy a schválené doručení
- Serverové podepisování s identitou organizace
:::

Při samostatném použití zůstávají soubory na zařízení. Výběr sdílených projektů, pracovní spolupráce, serverového vykreslení nebo doručení odešle data potřebná pro danou funkci na server tvé organizace.

<!--i:eti-info-->
## Z čeho každé srovnání vychází

Tato omezení platí pro každou stránku v této sadě:

- **Pracovní spolupráce v Lolly Work dnes běží na jediném serverovém uzlu.** Rozsahem i délkou provozu se liší od dlouho zavedených hostovaných produktů. Současná omezení uvádí [stav a plán Lolly Work](/info/work-status.html).
- **[Veřejné demo](/info/start/what-lolly-work-does-today.html#try-the-demo) je dočasné.** Trvalé nasazení v organizaci potřebuje stálé úložiště a provozovatele. Obojí popisuje [Instalace Lolly Work](/info/work-install.html).
- **Neplatí se licence za uživatele** ani u Lolly, ani u vlastní instalace Lolly Work. Hosting, úložiště a provoz peníze stále stojí.
- **Podpis ještě neznamená důvěryhodného podepisujícího.** Ověřovací nástroj ukáže podepisujícího jako důvěryhodného, jen když důvěřuje certifikátu, kterým byl soubor podepsán. Jak to funguje, vysvětluje [Identita v Content Credentials](/info/content-credentials-identity.html).
