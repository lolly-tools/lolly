# Întrebări & răspunsuri

Întrebări frecvente, randate ca acordeon pe `/info/start/faq.html`.

**Cum se întreține:** fiecare titlu `##` de mai jos este o întrebare. Tot ce se află sub titlu,
până la următorul `##`, este răspunsul. Răspunsurile folosesc Markdownul simplificat al site-ului:
separă paragrafele cu o linie goală. Adaugă, elimină sau reordonează întrebări aici și
rulează din nou `pnpm run build:info` (sau `pnpm run dev:web`).
Procesul de build ignoră tot ce se află deasupra primului `##` (acest titlu și aceste note).

Ordinea este cea potrivită unui începător: întâi condițiile ascunse, apoi fișierele tale, apoi obținerea
și rularea Lolly, apoi organizațiile, apoi cum a fost făcut. Ancora fiecărei întrebări
este construită din întrebarea în engleză de la aceeași poziție, deci o traducere păstrează
ordinea din engleză.

## De ce este gratuit? Care e capcana?

**Am construit Lolly pentru noi.** SUSE avea nevoie de mii de fișiere care respectă brandul, create fără să trimită nimic unor servicii externe. Așa că am construit un instrument care face totul pe dispozitiv și l-am publicat ca open source, ca tot ce mai facem. Continuăm să-l întreținem pentru că îl folosim în fiecare zi. **Nu există nicio obligație:** tot ce este aici funcționează cu sau fără noi.

Fiecare versiune lansată își păstrează licența open source, așa că nimeni nu poate lua înapoi o copie pe care o folosești deja.

## Cât păstrează SUSE privat? (adică, când ne trage preșul de sub picioare)

Motorul, aplicațiile, schemele și instrumentele generale sunt open source. SUSE păstrează private mărcile sale înregistrate, instrumentele cu brandul propriu și partea care leagă Lolly de sistemele IT interne ale SUSE.

Când o altă companie a închis sursele distribuției sale Linux pentru întreprinderi, în 2023, SUSE a cofondat [OpenELA](https://openela.org) ca să țină acel cod deschis.

## De ce numele „Lolly Tools”?

În Australia, Noua Zeelandă și Marea Britanie, o lolly este o bomboană. Un instrument așteaptă până îl iei în mână, iar Lolly nu rulează și nu te urmărește între două utilizări.

## De ce este totul verde?

lolly.tools se deschide în [Lolly Demo](/info/lolly-demo.html), un sistem de design demonstrativ a cărui culoare principală este verdele. Alege altă [variantă de culoare](/info/colourways.html) sau treci la propriul sistem de design din [Setări → Sisteme de design](/#/settings?focus=design-systems-section).

## Pot folosi propriul brand?

Da. **Lolly Design System Setup** (`#/start`) construiește un sistem de design dintr-o culoare, un fișier de tokenuri de design sau un design gata făcut. Apoi toate instrumentele folosesc acel sistem de design. [Adu-ți brandul](/info/quickstart.html#put-your-brand-in) arată pașii.

Un sistem de design de la organizația ta are un lacăt și poate fi doar citit. Fă o copie editabilă ca să îl poți schimba.

## Unde este ce am făcut ieri?

- **Ai apăsat Salvează sau Salvează ca:** deschide **Proiecte** pe ecranul principal, în același browser sau în aceeași aplicație.
- **Ai apăsat doar Descarcă:** caută în folderul de descărcări, apoi în **Resurse**.

[Găsește și recuperează-ți munca](/info/find-your-work.html) acoperă toate cazurile.

## Am închis fila. Mi-am pierdut munca?

Munca salvată este în **Proiecte**. Unele instrumente [salvează în timp ce lucrezi](/info/find-your-work.html#which-tools-save-as-you-work), iar munca lor nesalvată este tot în **Proiecte**. În celelalte instrumente, munca nesalvată se pierde când închizi fila, așa că apasă mai întâi **Salvează ca**.

## Cum schimb limba?

Deschide meniul din colțul de sus al ecranului principal și alege **Limbă**. Lolly are 27. Aceste ghiduri au propriul buton pentru limbă, lângă caseta de căutare.

## Cum elimin fundalul unei fotografii?

Adaugă fotografia în **Resurse**, deschide-o și alege **Elimină fundalul…**. Lolly salvează o copie decupată, iar fotografia rămâne pe dispozitivul tău. Pentru un fundal uniform, alege **Cheie de culoare**. Această metodă nu are nevoie de descărcare.

## Pot partaja munca mea ca fișier în loc de link?

Da. Alege un fișier **.lolly** în dialogul de distribuire când materialul are fotografiile tale sau mult text. Un singur fișier conține designul, imaginile lui și, dacă vrei, instrumentul.

Numele tău intră doar dacă profilul tău permite asta. Ilustrațiile sub licență rămân pe dinafară dacă nu le incluzi chiar tu. [Partajarea muncii tale](/info/using.html#sharing-your-work) explică fiecare opțiune.

## Ce fac detaliile din profilul meu?

Completează instrumentele care le cer, de exemplu numele de pe un ecuson. Rămân pe dispozitivul tău și nu intră în fișierele tale dacă nu activezi acea opțiune. [Confidențialitate](/info/privacy.html) listează ce trimit Sync și Lolly Work.

## Cum obțin aplicațiile pentru mobil sau desktop?

[Lolly pe dispozitivul tău](/info/install.html) are un ghid și o descărcare pentru fiecare telefon, tabletă și computer.

Organizația ta își poate compila și propria copie a aplicației: vezi [Ghidul de compilare](/info/build-guide.html).

## Lolly spune că necesită WebGPU. Ce pot face?

Lolly desenează cu WebGPU, o funcție grafică a browserelor actuale. Încearcă pe rând:

1. Actualizează browserul.
2. Activează accelerarea grafică sau hardware din setările browserului, apoi repornește-l.
3. Folosește un [browser testat](/info/supported-environments.html).
4. Pe Mac, iPhone sau iPad, [instalează aplicația](/info/install.html).

## Poate Lolly să editeze și să randeze fișierele mele Figma, Penpot, Illustrator sau InDesign?

Da. În **Lolly Design**, alege **Importă o creație** și selectează fișierul: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** sau **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, un document Affinity sau **orice SVG**. Nu ai nevoie de cont, plugin sau licență pentru o aplicație de design.

Textul rămâne editabil, iar imaginile intră în biblioteca ta. [Importă un design](/info/design-import.html) listează ce se preia din fiecare aplicație.

## Pot două persoane să lucreze la același design fără internet?

Da, în aceeași rețea, inclusiv prin hotspotul unui telefon. O persoană trimite invitația ca link, cod QR sau cod scurt, iar cealaltă o acceptă. Pentru persoane din rețele diferite, folosește Lolly Work. Vezi [Lucrul împreună](/info/collaborate.html).

## Cum activez sau dezactivez o funcție?

Deschide [Setări → Opțiuni suplimentare](/#/settings?focus=feature-flags-section) și folosește comutatoarele. Organizația ta poate seta unele în locul tău, iar acelea sunt marcate.

## Prin ce se deosebesc utilitarele de instrumente?

Un instrument creează ceva nou. Un utilitar face o singură treabă cu un fișier pe care îl ai deja, cum ar fi comprimarea unui PDF, convertirea unei fotografii sau eliminarea datelor ascunse. Fișierul rămâne pe dispozitivul tău, așa că un contract sau o fotografie de familie nu ajunge pe un site pe care nu îl cunoști. [Vezi utilitarele](/info/utilities.html).

![Fila Utilitare, cu carduri pentru Lolly Compare, Lolly Convert, Prepare for sharing și Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Poate organizația noastră să folosească SSO, proiecte partajate și aprobări?

Da, cu **Lolly Work**, un server open source rulat de organizația ta. Adaugă autentificare unică, proiecte și resurse partajate, aprobări și înregistrări de audit.

Dacă organizația ta are deja Lolly Work, citește [Folosește Lolly în organizația ta](/info/organisation.html). Ca să configurezi un server, începe cu [Implementează Lolly Work](/info/work-deployment.html).

## La ce obstacole mă pot aștepta când adopt Lolly?

Schimbarea felului în care lucrează o echipă durează mai mult decât instalarea. Cineva trebuie să configureze sistemul de design și primele șabloane. Începe cu un material pe care echipa ta îl face des și compară versiunea veche cu cea nouă.

[Adoptare și guvernanță](/info/adoption-governance.html) vorbește despre roluri, proiecte-pilot și ce să măsori.

## A fost Lolly creat prin „vibe coding”?

Oameni și modele AI au construit Lolly împreună. O persoană a creat arhitectura, a revizuit codul și a condus direcția artistică. Mai multe modele, de la companii diferite, au ajutat la cod, la cercetare și, în multe locuri, la conținut.

O alertă de securitate ridicată sau critică într-o dependență Lolly blochează lansarea. O excepție are nevoie de aprobare și de un motiv scris. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) le listează pe cele actuale și explică cum raportezi o vulnerabilitate.

Buildul respinge și formulările care par scrise de mașină din comentariile codului, din aplicație și din această documentație, ca textul să rămână simplu. Un efect secundar este că un detector poate deosebi mai greu ce text a scris un model. Nu asta am urmărit.

**Declarație privind AI generativă:**

- **Cod scris de LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (această listă se poate extinde)
- **Explorare cu LLM:** Gemini 3.1, Fable, Codex Astra
- **Documentație:** Sonnet 5
- **Biblioteci open source:** Autorii lor respectivi, indicați în SBOM, comentarii și antetele fișierelor

Această listă nu include modelele încorporate în Lolly.

**Contribuții umane:**
- **Idei, revizuire și feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot Community, Tim Hildred (lista nu este exhaustivă)
- **Arhitectură, direcție artistică & curățarea conținutului de slabă calitate:** Andy Fitzsimon

## Unde au ajuns instrumentele cu marca SUSE?

Sunt într-un depozit privat, pentru că folosesc mărcile înregistrate SUSE. O copie publică Lolly are instrumentele generale și un sistem de design gol pe care îl completezi tu.

## Ce aromă are logoul Lolly?

Lămâie verde, mentă sau măr, depinde pe cine întrebi.

## Ce înțelege Lolly prin suveranitatea conținutului?

Tu controlezi cum este creat, stocat și mutat conținutul tău și prin ce sisteme trece. [Suveranitatea conținutului](/info/content-sovereignty.html) explică fiecare control și limitele lui.

## Putem păstra DAM-ul existent?

Da. Un DAM acceptat poate rămâne sursa de referință, în timp ce Lolly Work conectează resursele selectate la instrumentele Lolly. Accesul la sursă, editările permise, drepturile de utilizare și aprobarea rezultatului final sunt decizii separate. [Folosește Lolly cu DAM-ul existent](/info/use-with-dam.html) explică această configurație, iar [Experiența SUSE cu Brandfolder](/info/suse-brandfolder.html) consemnează utilizarea cu succes în timpul adoptării.
