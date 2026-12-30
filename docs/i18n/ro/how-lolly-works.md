# Cum funcționează Lolly

Un instrument Lolly conține regulile pentru un tip de fișier: macheta, tipografia, culorile și ce părți pot schimba ceilalți. Tu, un coleg, un script sau un agent AI completați câmpurile, iar fiecare fișier respectă acele reguli.

<!--i:eti-repeat-->
## Un instrument, regulile tale, multe fișiere

Configurezi instrumentul o singură dată. Apoi fiecare fișier are aceleași fonturi, culori și spațieri, de la un singur card la o foaie de calcul cu rânduri în vreo douăsprezece limbi.

![Instrumentul Wordmark cu Form scris în caseta de text și logoul text roz terminat, lângă controale](/info/shots/aud-rules-in-the-tool.svg)

Cine face al o sutălea fișier scrie doar textul, așa că e mai puțin de verificat.

<!--i:eti-users-->
## Cine lucrează cu un instrument

Trei roluri dintr-o organizație lucrează la același card de campanie.

![Un designer stabilește regulile o singură dată într-un instrument; un dezvoltator îl rulează dintr-un script și oricine îi poate completa câmpurile; ambele căi produc fișiere finalizate](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Un designer stabilește regulile.** Aranjează cardul în Lolly Design cu fonturile și culorile brandului, apoi alege ce câmpuri rămân deschise. Face asta o singură dată.
- <!--i:code--> **Un dezvoltator îl folosește la scară.** Același instrument rulează noaptea dintr-un script, prin linia de comandă. În fiecare dimineață e gata un grafic actualizat sau o versiune în altă limbă.
- <!--i:people--> **Oricine îl completează.** Un agent de vânzări aflat în avion, fără rețea și fără pregătire în design, deschide instrumentul și face cardul pentru întâlnirea de mâine.
:::

Graficul actualizat al dezvoltatorului este o randare ca aceasta, creată dintr-un șir de date și câteva setări:

![Un grafic cu arii suprapuse, cu titlu, trei serii în benzi dintr-o paletă rece, axe și legendă](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Patru căi către un fișier

Fiecare cale rulează același motor pe același instrument, așa că fișierul creat de un script corespunde celui pe care îl previzualizezi în aplicație.

Fiecare control de mai jos a fost generat dintr-un input declarat în `tool.json`. Tu scrii linia din manifest, hostul desenează widgetul, iar același model conduce și CLI-ul și URL-ul.

- <!--i:people--> **În aplicație, unul câte unul.** Deschide un instrument, completează câmpurile și apasă **Exportă**. [Fă-ți primul fișier](/info/make-something.html) te duce prin toți pașii.
- <!--i:layers--> **În aplicație, multe deodată.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) ia un tabel lipit sau importat și randează câte un fișier gata pentru fiecare rând.
- <!--i:cpu--> **Dintr-un script sau de la un agent AI.** [CLI-ul](/info/cli.html) rulează un instrument fără interfață, iar [serverul MCP](/info/mcp.html) îi permite unui agent să descopere și să ruleze instrumente. Linkul unui instrument conține și câmpurile completate.
- <!--i:server--> **Prin serverul organizației tale.** [Lolly Work](/info/organisation.html) randează pe server, cu autentificarea și politica de instrumente ale organizației tale, păstrează joburi pe care le poate relua și ține rezultatul pentru descărcare sau livrare aprobată.

Calea pe care o poate folosi o sarcină depinde de formatele instrumentului și de capacitățile gazdei. Unele formate au nevoie de un browser, așa că linia de comandă le trimite unui nivel de execuție în browser. [Randează cu CLI](/info/cli-rendering.html) listează unde se randează fiecare format.

<!--i:eti-monitor-->
## Ce rulează unde

Crearea, editarea și exportul rulează pe dispozitivul tău, fără cont. O funcție care are nevoie de un server, precum Sync sau trimiterea unui fișier către un serviciu conectat, se conectează doar când o folosești. Cu Lolly Work, proiectele partajate, editarea live în echipă, aprobările și sarcinile de pe server folosesc serverul organizației tale. [Ce rulează unde](/info/compare.html#what-runs-where) prezintă cele două părți alăturat.

<!--i:eti-graduation-cap-->
## Citește în continuare

- [Creează primul tău fișier](/info/make-something.html), ca să încerci acum.
- [Începe](/info/quickstart.html), ca să adaugi propriul sistem de design.
- [Automatizează](/info/builders.html), pentru linia de comandă, linkuri și agenți.
- [Arhitectura Lolly](/info/overview.html), pentru contribuitori: motorul, interfețele care îl găzduiesc și regulile care le țin împreună.
