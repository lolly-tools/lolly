# Începe

Deschide un material gata făcut, schimbă textul și exportă-l pe al tău. Nu ai nevoie de cont.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Mai multe exemple](/info/examples.html) · [Fă-ți primul fișier, pas cu pas](/info/make-something.html) · [Ce este Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Adaugă-ți brandul

lolly.tools se deschide în [Lolly Demo](/info/lolly-demo.html), un sistem de design demonstrativ. Configurează-l pe al tău și toate instrumentele îți folosesc culorile, fonturile și logoul.

![Secțiunea Colours din Lolly Design System Setup pentru un sistem de design nou: un chip live, un câmp și tot ce ține de prima decizie](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Deschide [Lolly Design System Setup](/#/start) și începe cu ce ai:

- <!--i:palette--> **O culoare.** Alege-ți culoarea principală. Lolly face o paletă din ea, cu un aspect luminos și unul întunecat.
- <!--i:upload--> **Un fișier de tokenuri.** **Adaugă din…** acceptă un fișier de tokenuri din Penpot sau Tokens Studio, un SVG sau un pachet `LollyBrand`.
- <!--i:pentool--> **Un design gata făcut.** În Lolly Design, alege **Importă o creație** și deschide un [fișier Figma, Penpot, Illustrator, InDesign sau PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Un manual de brand.** [De la manualul de brand la un sistem de design](/info/onboard-a-brand.html) acoperă o identitate întreagă.

Te poți opri după o singură culoare. [Lolly Design System Setup](/info/brand-studio.html) explică fiecare cameră.

::: details Vezi, schimbă și partajează un sistem de design
- **Îl vezi pe cel activ** în **Setări → Sistem de design**.
- **Îl schimbi** în **Setări → Preferințe → Sisteme de design**. O organizație poate avea mai multe. [Arhitecturi de brand](/info/brand-architectures.html) compară variantele de organizare.
- **Îl partajezi** ca fișier `LollyBrand`. Un coleg importă fișierul și primește aceleași culori, fonturi și reguli.
- **Un sistem de design gestionat** vine de la organizația ta și are un lacăt. Fă o copie ca să o poți edita.

![Fila Sistem de design din Setări: sistemul de design activ, ca o copertă și pagini](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Pentru dezvoltatori: creează un pachet de brand din linia de comandă
`ingest:brand` citește un `tokens.json`, un folder cu seturi de tokenuri și `$metadata.json` sau o arhivă `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` înregistrează brandul ca profil și îi construiește catalogul. Rulează cu `LOLLY_PROFILE=acme` ca să folosești noul pachet. Vezi [Configurare](/info/configuration.html) și [Tokenuri de design](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Adu ce ai deja

- <!--i:pentool--> **Designurile** se deschid în Lolly Design cu textul și straturile editabile. [Importă un design](/info/design-import.html) listează fiecare format.
- <!--i:document--> **Prezentările.** Trage un fișier PowerPoint și folosește-i diapozitivele sau [mută toată prezentarea pe sistemul tău de design](/info/rebrand.html).
- <!--i:layers--> **Datele.** Lipește un tabel sau trage un fișier CSV ca să completezi un grafic, o agendă sau un set de bilete.

Fișierele tale sunt citite pe dispozitivul tău. Și un site poate [deschide un fișier în Lolly dintr-un link](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Creează în serie, partajează și automatizează

Un afiș și patru rânduri într-o foaie de calcul:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Fă câte unul pentru fiecare rând** în [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Trimite un link** care deschide același material pe alt ecran sau [stabilește ce părți pot schimba ceilalți](/info/create-a-tool.html).
- <!--i:download--> **Exportă** pentru tipar, ecran sau video. [Exportă un fișier](/info/exporting.html) acoperă dimensiunile și formatele.
- <!--i:cpu--> **Automatizează** cu [un asistent AI](/info/collaborating-with-agents.html), [linia de comandă](/info/cli.html) sau [MCP](/info/mcp.html).
