# Lolly Design System Setup

<a id="design-system-setup"></a>

Adaugă-ți logoul, culorile și fonturile, iar toate instrumentele Lolly le folosesc. [Deschide Design System Setup](/#/start).

![Zona Culori cu Lolly Demo: paleta în stânga și un afiș în acele culori în dreapta](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Începe cu o singură alegere utilă

::: steps
- <!--i:eti-image--> **[Adaugă un logo](#logos)** Lolly îi arată culorile, iar tu o alegi pe cea principală.
- <!--i:eti-palette--> **[Adaugă-ți culorile](#the-first-colour)** Lipește-le, alege-le sau ia-le dintr-o imagine.
- <!--i:eti-type--> **[Alege un font](#type)** Folosește un font Google sau propriul fișier de font.
- <!--i:eti-download--> **[Exportă](#move-a-brand-between-devices)** Salvează tot sistemul de design ca un singur fișier.
:::

Toți pașii sunt opționali, în orice ordine. [Încearcă un card](/#/tool/card) ca să-ți vezi setările într-un design. Dacă ai un manual de brand, începe cu [De la manualul de brand la un sistem de design](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logouri

Trage fișierele cu logourile în zona **Logo-uri**. Lolly sugerează un loc pentru fiecare fișier. Apasă **Plasează** ca să confirmi.

Există opt locuri opționale: orizontal și vertical, fiecare în variantă principală, inversă, mono și mono inversă. Când Lolly întreabă **Care este culoarea principală?**, alege una și apasă **Folosește aceste culori**.

::: details Fă un logo dintr-un nume
Deschide [Wordmark](/t/wordmark) și scrie numele. El așază cuvântul în fontul sistemului tău de design și exportă un SVG cu literele ca contururi. Apoi trage fișierul în zona **Logo-uri**.
:::

::: details Fișiere de logo, tăierea marginilor și logouri suplimentare
- **Tipuri de fișiere.** Un loc acceptă SVG, PNG, JPEG sau WebP. Un SVG dă culorile exacte. Celelalte tipuri dau culorile care acoperă o parte mare din logo.
- **Alt loc.** Apasă **Schimbă slotul** ca să le vezi pe toate opt. **Înlocuiește** schimbă logoul dintr-un loc ocupat.
- **Margini late.** Lolly îți propune să le taie. Apasă Escape ca să păstrezi originalul.
- **Versiuni lipsă.** Lolly poate face o versiune mono sau inversă pentru un loc gol. Propunerea este marcată *Generat*.
- **Semne personalizate** sunt pentru o pictogramă, o emblemă sau un favicon.
- **Alt set de logouri.** Apasă **+ Adaugă alt logo** pentru un sub-brand, un produs sau un eveniment. [Arhitecturi de brand](/info/brand-architectures.html) arată când să folosești unul.
- **Culorile din logo.** Culoarea principală devine culoarea ta primară. Un neutru închis devine culoarea textului. **Nu acum** lasă culorile în **Tavă**. La o instalare nouă, Lolly aplică imediat culoarea cea mai probabilă și îți oferă **Anulează**.
:::

<!--i:eti-palette-->
## Culori

### Prima culoare

Folosește câmpul din partea de sus a zonei **Culori**.

- **Lipește** o valoare hex, `rgb()` sau `oklch()`, numele unei culori sau o listă întreagă, apoi apasă **Adaugă**.
- **Alege o culoare** cu pastila sau de pe ecran, dacă browserul tău are o pipetă.
- **Trage o imagine** ca să-i iei culorile. Imaginea rămâne pe acest dispozitiv.

Prima ta culoare devine **culoarea primară**.

### Rolurile culorilor: cum se numesc culorile

Un rol este treaba unei culori, în cuvintele tale. În **Roluri de culoare**, dă un nume rolului, alege o culoare pentru luminos și una pentru întunecat, apoi alege pentru ce folosesc instrumentele rolul.

![Tabelul Roluri de culoare al unui brand textil inventat: Main, Accent, Supporting și Tertiary, fiecare cu o culoare pentru luminos, una pentru întunecat și utilizarea ei](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly îl citește ca | Folosit pentru |
|---|---|
| **Culoare principală** | Forme mari și butoane |
| **Culoarea partenerului** | A doua culoare dintr-un material |
| **Fundal** | În spatele a tot |
| **Text** | Titluri și text curent |
| **Text discret** | Legende și text mărunt |
| **Linii fine** | Linii, margini și separatoare |
| **Doar după nume** | Nimic, până când cineva alege rolul într-un câmp de culoare |

Un sistem de design poate avea mai multe culori principale. [Adaugă variante de culoare într-un sistem de design](/info/colourways.html#add-colourways-to-a-design-system) prezintă pașii.

::: details Editează rolurile și verifică contrastul
- **Adaugi.** **+ Adaugă un rol** sugerează **Primary, Secondary** sau **Main, Accent, Supporting, Tertiary**. Poți scrie și alte cuvinte.
- **Utilizări.** Fiecare utilizare ține de un singur rol. Dacă alegi o utilizare pe care o are alt rol, ea trece la acesta. Lolly nu ghicește utilizarea după cuvânt. O utilizare fără rol păstrează culoarea proprie a sistemului de design și apare sub tabel.
- **Culori.** Apasă pe o valoare ca să schimbi acel aspect în varianta de culoare aleasă. **La fel ca la luminos** copiază culoarea de la luminos la întunecat. **Copiat** marchează o culoare pe care nu a ales-o încă nimeni. **Păstrează această culoare** confirmă alegerea.
- **Contrast.** Pastila **Aa** arată culoarea de text aleasă de Lolly, cu **Textul se citește bine**, **Doar text mare** sau **Greu de citit ca text**. Evaluarea privește doar textul. Indiciul arată valorile APCA și WCAG.
- **Culoarea textului din fișier.** **Culoare proprie a textului** marchează o valoare al cărei fișier precizează culoarea textului. Lolly păstrează acea culoare.
- **Redenumești.** Se schimbă doar cuvântul. Materialele care folosesc rolul merg în continuare.
- **Reordonezi.** Trage de mâner sau focalizează mânerul, apasă Spațiu, folosește tastele cu săgeți și apasă din nou Spațiu.
- **Elimini.** Lolly arată ce folosește rolul. **Elimină și păstrează acele culori** lasă culorile instrumentelor cum sunt. Un rol rămâne cât timp îl folosește o regulă a organizației, un grup din ghid, un câmp al unui instrument sau un token. Lolly nu poate vedea un rol folosit după nume într-un document Lolly Design salvat. Documentul raportează atunci culoarea ca nerezolvată.
:::

::: details Unde apar rolurile în instrumente, grafice și fișiere
- **Câmpuri de culoare.** Fiecare câmp de culoare arată întâi rolurile. Un rol pe care îl alegi urmează varianta de culoare. **Aa** de lângă un rol îi alege culoarea textului. Restul sunt la **Alte culori**.
- **Grafice.** În Lolly Chart, paleta **Design system - colour roles first** folosește rolurile în ordinea ta. Lasă deoparte rolurile citite ca fundal, text, text discret sau linii fine.
- **Materiale noi.** **Tools start on** stabilește tratamentul de culoare al unui material nou: **Brand tint**, **Culoare principală**, **Cerneală** sau **Suprafață**. **Each tool's own choice** este opțiunea implicită. Ce ai salvat deja nu se schimbă. Setarea este `toolDefaults` în [fișierul de tokenuri](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenți.** Agenții citesc cuvintele în brieful de design, în `lolly://tokens` și în `AGENTS.md` al unei pagini de brand. Lolly le dă cuvintele ca date, niciodată ca instrucțiuni.
- **Terminal și alte fișiere.** `lolly system status` afișează rolurile. [Rolurile de culoare în alte formate](/info/design-tokens.html#colour-roles-in-other-formats) arată ce păstrează fiecare format.
:::

::: details Roluri într-un fișier de tokenuri scris de mână
Culorile fără rol apar la **În acest fișier, încă fără rol**. Scrie un cuvânt și apasă **Creează un rol**. Fără rol, merg în continuare după nume.

Un token cu o cifră în nume nu poate fi rol. Când o înregistrare din fișier nu este validă, tabelul nu are controale și arată motivul.
:::

::: details Toate culorile pe care le citește un instrument
Un instrument poate folosi șapte culori: **Principal**, **Secundar**, **Suprafață**, **Text**, **Estompat**, **Margine** și **Pe primar**. Pe oricare o poți lăsa nesetată. O culoare nesetată folosește culoarea de pornire sau arată **↳ urmează Primar**.

**Pe primar** este culoarea textului de pe culoarea ta primară. Lolly o calculează, deci nu are selector. **Luminos** și **Întunecat** schimbă aspectul pe care îl vezi.

Într-un sistem cu variante de culoare, setează culoarea primară, cea secundară și suprafața nuanțată ale fiecărei variante în editorul de eșantioane.

Și culoarea de accent a aplicației vine din sistemul tău de design. Ca să ții aplicația neutră, dezactivează **Interfața urmează sistemul de design** în **Setări → Aspect**. Instrumentele și exporturile folosesc în continuare sistemul de design.
:::

### Găsește mai multe culori

| Deschide | Ce se întâmplă |
|---|---|
| **Explorează nuanțe și armonii** | Sugerează nuanțe și culori înrudite. Apasă pe o nuanță ca să o adaugi doar pe ea. |
| **Găsește culori potrivite** | Sugerează culori care se potrivesc cu culoarea ta primară, fiecare cu **+ Adaugă**. |
| **Reconstruiește toată paleta…** | Înlocuiește paleta pornind de la o singură culoare, după ce verifici modificările. |

::: details Reconstruiește toată paleta
Apasă **Previzualizează reconstruirea completă**. Verificarea numără rolurile, culorile, curbele de nuanță și valorile de tipar blocate care rămân și pe cele care se schimbă. **Aplică paleta reconstruită** face schimbarea, iar **Anulează** lasă totul cum era. După aceea, **Anulează** din notificare readuce tot sistemul.

Într-un sistem cu variante de culoare, varianta implicită urmează noua culoare. Celelalte își păstrează culorile, numele, ordinea și setările. Dacă Lolly nu poate edita felul în care un sistem își stochează variantele, cardul spune motivul și nu se schimbă nimic.
:::

::: details Curbe de nuanță, contrast și setări de tipar
- **Explorează nuanțe și armonii.** Alege o **Culoare de pornire**, o **Schemă** și între 3 și 20 de **Nuanțe**. **Ajustare fină** stabilește intensitatea și contrastul.
- **Găsește culori potrivite.** Alege Complementary, Adjacent, Triad, Tetrad sau Analogous. Analogous acceptă între 2 și 5 **Accente** și un **Unghi** între 10° și 45°.
- **Curbe de nuanță.** Schimbă luminozitatea, cromatica și nuanța de-a lungul unui set de nuanțe.
- **Contrast.** **Blocaj de contrast** ajustează nuanțele la ținte APCA pe un fundal ales de tine. **Rotește nuanța** întoarce tot setul.
- **Tipar.** Păstrează cerneala automată pentru culoarea primară sau setează o compoziție CMYK ori o cerneală spot.

Ca să trimiți la o secțiune, adaugă-i cheia la `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` sau `chart`.
:::

### Paleta și fiecare mostră

Dă clic pe un eșantion ca să-i schimbi numele, culoarea, rolul sau cernelurile de tipar. **Diagramă de culori** arată paleta pe un cerc cromatic. Trage un punct ca să schimbi o culoare. Dă clic pe spațiul gol ca să adaugi una.

![Cercul cromatic cu câte un punct pentru fiecare culoare din paletă și cu nuanțele de gri pe lateral](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Setările unui eșantion și cernelurile de tipar
- **Culoare.** Folosește glisoarele OKLCH, **Hex**, **HSL**, **RGB** sau **CMYK**. Aici, CMYK doar se convertește într-o culoare de ecran.
- **Stocat ca** stabilește cum se salvează culoarea: **LCH** (implicit, include culori din gama extinsă), Hex, RGB sau HSL.
- **Folosește ca** dă un rol eșantionului. Apasă din nou pe rol ca să-l elimini.
- **Înlocuitori pentru tipar** stabilește valori **CMYK** exacte sau o **Culoare directă**. O culoare directă are un **Nume**, precum `PANTONE 186 C`, o **Carte** opțională și un **Finisaj** pentru folie, relief, adâncire, lac selectiv, soft touch, ștanțare, biguire sau perforare. Le folosesc exporturile CMYK PDF și TIFF. Vezi [Profiluri de culoare](/info/exporting.html#colour-profiles) și [Cerneluri spot în culori de proces](/info/exporting.html#spot-inks-as-process).
- **În alte spații** stabilește o valoare separată pentru un spațiu de culoare. La export, valoarea ta o înlocuiește pe cea calculată.
- **Gamut** din diagrama de culori arată unde se termină gama afișabilă.
- **Ștergi.** O culoare adăugată de tine dispare. O nuanță generată sau o culoare cu rol este doar ascunsă, deci instrumentele care o folosesc merg în continuare.
:::

::: details Lucrul cu multe eșantioane
- **Selectezi cu mouse-ul.** Apasă **Selectează** sau trage un dreptunghi pe spațiul gol. Shift-clic ia un interval. Cmd-clic sau Ctrl-clic adaugă sau scoate câte unul.
- **Selectezi prin atingere.** Ține apăsat pe un eșantion, apoi atinge altele.
- **Selectezi din tastatură.** Tastele cu săgeți te mută, Shift și o săgeată extind selecția, Spațiu comută, Delete elimină, iar Escape golește selecția. Cmd-A sau Ctrl-A ia toate culorile tale.
- **Reordonezi.** Trage de mâner sau focalizează mânerul, apasă Spațiu, folosește tastele cu săgeți și apasă din nou Spațiu. Escape renunță.
- **Schimbi o singură valoare.** Apasă `l`, `c` sau `h`, apoi folosește tastele cu săgeți.

Bara de selecție are **Mută în**, **Atribuie un rol**, **Descarcă**, **Duplicat**, **Copiază valorile** și **Șterge**. Un singur Cmd-Z sau Ctrl-Z anulează o acțiune în masă.
:::

::: details Gradiente
**Gradienți** face gradiente din paletă. Fiecare are între 2 și 8 opriri și un unghi. O oprire folosește un eșantion, deci gradientul se schimbă odată cu el. Culorile se amestecă în OKLCH.
:::

Descarcă paleta ca tokenuri de design, CSS, SCSS, GIMP sau Adobe Swatch Exchange din partea de sus a paletei. [Ia-ți paleta și fonturile oriunde](/info/using.html#take-your-palette-and-fonts-anywhere) compară formatele.

<!--i:eti-type-->
## Tipografie

1. Apasă **Choose for Primary**. Primary este fontul pentru textul curent, butoane și instrumente.
2. Scrie numele unui font Google și apasă **Previzualizare** sau trage propriul fișier TTF, OTF ori WOFF.
3. Apasă **Folosește acest font**.

Titlurile, codul și cursivele folosesc fontul Primary până alegi câte un font pentru fiecare.

![Cele patru carduri de font din zona Tipografie: Primary, Headings, Code și Italic, fiecare cu un rând de probă](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly te întreabă înainte de prima cerere către Google. Google primește numele fontului și adresa ta IP. Fontul rămâne apoi pe acest dispozitiv și merge offline.

::: details Fonturile de pe acest dispozitiv
Panoul **Fonturi** arată fiecare font și rolurile lui. Ale tale sunt primele, la **În sistemul de design**, și le poți șterge. Fonturile de pornire sunt într-un rând restrâns. **Adaugă un font** mai instalează unul.

**Preia de la Google** îți ține minte răspunsul. **Anulează** nu trimite nimic către Google. Fonturile de la Google au o licență deschisă: OFL, Apache sau UFL. Fonturile pe care le adaugi intră în fișierul sistemului de design.
:::

<!--i:eti-upload-->
## Importă un brand

Apasă **Adaugă din…**, alege ce ai și verifică rezultatul înainte să aplici ceva.

| Alegi | Ce primești |
|---|---|
| **Pachet Lolly sau fișier de design** | Tokenuri, culori și, dintr-un pachet Lolly, fonturi și logouri |
| **PDF** | Logouri, culori și fonturi dintr-o prezentare sau dintr-un manual de brand |
| **Logo sau captură de ecran** | O paletă sugerată |
| **Pagină web salvată** | Culori și nume de fonturi din HTML și CSS |
| **Fișier font** | Fontul, instalat în **Tipografie** |
| **Website** | Culori, fonturi și logouri dintr-o singură pagină, în aplicație sau cu extensia de browser |
| **Organisation library** | Logouri, PDF-uri și fonturi dintr-o bibliotecă conectată |

Elementele importate așteaptă în **Tavă** până le adaugi. Citește un fișier de tokenuri de la cineva pe care nu îl cunoști înainte să-l aplici, pentru că verificarea Lolly a instrucțiunilor ascunse poate rata unele formulări.

::: details Tipuri de fișiere și limite
- **Pachet Lolly** (`.lolly` sau `.zip` din versiunile web dinainte de 1.0.7). Se instalează dintr-un singur pas.
- **Tokenuri de design** (`.json`). W3C DTCG sau Tokens Studio ori un zip cu seturi de tokenuri.
- **Penpot** (`.penpot`). Aduce tokenurile lui de design.
- **SVG.** Alegi dintre culorile lui. Prima devine culoarea ta primară.
- **Paletă** (`.gpl` sau `.ase`). Culori GIMP și Adobe Swatch Exchange.
- **`DESIGN.md`.** Își aduce tokenurile. Îi poți păstra textul ca schiță de abilitate de brand. Agenții și paginile de brand văd abilitatea după ce apeși **Păstrează această abilitate** în **Skilluri**, iar ea rămâne internă.
- **Folderul paginii de brand.** Fiecare fișier trebuie să corespundă cu `brand.json` din folder, altfel Lolly refuză folderul. Se adaugă doar tokenurile. Lolly nu preia o pagină de brand de la o adresă.
- **PDF.** Lolly citește logouri și culori din primele 30 de pagini. Valorile de culoare tipărite ca text nu se citesc. [Scrie-le în Culori](/info/onboard-a-brand.html#colours).
- **Pagină web salvată.** Un fișier HTML cu fișierele lui CSS, cel mult 20 de fișiere și 2 MB. Fișierele legate nu se descarcă, iar scripturile nu rulează.
- **Website.** Apare doar unde Lolly poate citi o pagină: în aplicație sau într-un browser cu extensia, care deschide pagina cu autentificarea ta. Nu se citește nimic până nu apeși **Citește pagina**.

O descriere de token care îi cere cititorului să ignore instrucțiuni, pretinde permisiuni sau cere să ruleze cod este omisă, iar importul arată unde era textul. Verificarea se face rând cu rând, deci alte formulări pot trece.
:::

::: details Un fișier cu propriile cuvinte pentru culori
Unele fișiere de tokenuri și fișiere `DESIGN.md` au propriile cuvinte pentru culori, precum main sau accent. Lolly arată fiecare cuvânt cu culoarea lui și o utilizare sugerată. Redenumește un cuvânt, schimbă-i utilizarea sau debifează-l ca să păstrezi o simplă culoare cu nume. Sugestiile vin dintr-o listă scurtă de cuvinte, fără model AI.

**Instalează cu aceste roluri** adaugă rolurile. **Instalează fără roluri** instalează fișierul așa cum e scris. Un fișier care are deja roluri se instalează neschimbat.

Într-un terminal, salvează sugestiile, editează `result.mapping` în fișierul JSON, apoi importă:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` acceptă toate sugestiile.
:::

::: details Verifică o referință
Un logo, o captură de ecran, un site sau o pagină salvată deschide **Încearcă aceste culori**, cu un exemplu și o **Culoare principală** pe care o poți schimba. **Aplică setările sugerate** înlocuiește setările active ale tokenurilor cu paleta sugerată. Fonturile și fișierele din bibliotecă rămân. **Restaurează setările mărcii** aduce înapoi setările vechi.

**Paletă, detalii despre sursă și alegeri individuale** arată ce a găsit Lolly. Numele de fonturi sunt sugestii. Instalează un font în **Tipografie**. O pagină web dă stilurile din codul ei, iar extensia de browser poate măsura stilurile de pe pagină.

**Descarcă contextul de design** salvează constatările ca raport JSON, cu un SHA-256 pentru orice HTML sau CSS pe care l-ai dat. Raportul nu are text din pagină și nu este un Content Credential semnat.
:::

### Găsește și compară un aspect

**Găsește un look** conține sistemele tale de design salvate și câteva exemple Lolly. Dă clic pe un aspect ca să vezi o previzualizare, apoi apasă **Folosește acest aspect**.

![Două aspecte, Sunroom și Orchard, unul lângă altul](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Un sistem salvat devine cel activ. Un exemplu îți înlocuiește culorile și setările de stil. Logourile și fonturile tale rămân, iar **Restaurează setările mărcii** aduce înapoi aspectul vechi.

::: details Caută și compară aspecte
Caută după nume, etichetă de culoare sau font. **Cea mai apropiată de paleta curentă** sortează după culoare. **Compară look-urile** arată două unul lângă altul. Adaugă **Caută etichete** la un sistem salvat, la **Detalii și context de design**.
:::

<!--i:eti-package-->
## Păstrează și mută sistemul tău de design

### Mută un brand între dispozitive

**Exportă** salvează un singur fișier `LollyBrand-….lolly` cu culorile, fonturile, logourile și setările tale. Pe celălalt dispozitiv, trage fișierul peste Design System Setup sau folosește **Adaugă din…**. Nu ai nevoie de cont. Ca să trimiți brandul tău altei organizații, vezi [Lucrul cu partenerii](/info/partners.html).

### Restaurează setări anterioare

Apasă **Mai multe**, alege **Restaurează setările mărcii**, apoi o dată, și apasă **Restaurează**. Lolly păstrează ultimele 20 de puncte de control pe acest dispozitiv și îți salvează întâi setările curente. Fișierele de font și de imagine nu se schimbă.

### Publică o pagină de brand

Apasă **Mai multe**, apoi **Versiuni & publicare**, apoi **Publică o pagină de brand**. Primești un folder cu un kit de presă pentru oameni și fișiere pentru agenți. [Pagini de brand](/info/brand-page.html) arată ce devine public și cum găzduiești folderul.

::: details Tokenuri, fonturi pentru Linux și modificări nesalvate
- **Tokenuri (.json)** din **Mai multe** salvează tokenurile de design, fără fonturi și logouri.
- **Fonts for Linux (.rpm)** din **Mai multe** face un pachet instalabil cu fonturile adăugate de tine. Lolly îți cere să confirmi că ai voie să redistribui un font pe care l-ai încărcat.
- O modificare făcută cât bara arată **Se salvează…** rezistă la o reîncărcare. Un card îți propune să restaurezi modificările care nu au apucat să se salveze.
- Ca să adaugi un brand din linia de comandă, folosește [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versiuni
O versiune este o copie permanentă, cu nume, a sistemului de design de pe acest dispozitiv. Un instrument sau un link care folosește versiunea (`designv`) desenează mereu același lucru. Nu poți șterge o versiune și nu poți anula publicarea.

- **Doar publicare** păstrează o versiune. Instrumentele urmează în continuare ultimele tale modificări.
- **Publică și activează** face instrumentele și aplicația să folosească acea versiune.
- **Urmărește din nou cea mai recentă** readuce instrumentele la ultimele tale modificări.
- **Restaurează cea mai recentă din această versiune** îți schimbă setările curente ca să corespundă unei versiuni. **Anulează** revine asupra schimbării.

Înainte să publici, Lolly arată întâi tokenurile eliminate, pentru că un instrument care folosește unul își pierde valoarea. După prima versiune, deschide lista la `#/start?area=versions`.
:::

::: details Conectează un agent
**Conectează un agent**, la **Versiuni & publicare**, are un text de lipit pentru fiecare opțiune:

- **AGENTS.md într-un proiect.** Agentul îți citește numele și regulile. Opțiunea nu desenează nimic și nu are nevoie de server.
- **Serverul public Lolly.** Agentul desenează cu Lolly Demo, indiferent ce sistem ai deschis. Nu există cheie, iar serverul are un buget zilnic.
- **Instanța ta.** Agentul desenează cu sistemele de design de pe instanță. Serverul citește un token de serviciu dintr-o variabilă de mediu. Panoul nu arată niciodată un token.
:::

::: details Folosește contextul de design în afara aplicației
**Descarcă contextul de design** salvează într-un singur fișier tokenurile, culorile rezolvate, numele fonturilor, ID-urile resurselor, înregistrările surselor și regulile. Fișierul nu are fonturi și nu dovedește proprietatea.

- `lolly system import` face din fișier sistemul de design al terminalului. Vezi [Adu-ți sistemul de design](/info/cli.html#bring-your-design-system).
- `lolly system check` verifică datele Lolly Design față de fișier. Vezi [Ce sistem de design folosește o comandă](/info/cli-decks.html#which-design-system-a-command-uses).
- Un client MCP citește același brief din `lolly://design-context`. Vezi [Server MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokenuri, sunet, scriere și reguli

### Tokenuri

**Tokenuri** arată fiecare valoare cu nume: culori, fonturi, logouri, colțuri, spațiere și umbre. Instrumentele le citesc după nume, deci o singură schimbare aici le actualizează pe toate.

::: details Ce poți schimba în Tokenuri
- **Formă și spațiere** are **Colțuri rotunjite** (`shape.radius`) și **Ritm de spaţiu** (`space.base`). Modificările se salvează imediat și le poți anula.
- **Culori.** Lolly verifică perechile pe care instrumentele le folosesc împreună și marchează **Contrast slab**. Apasă pe o referință, precum `{color.brand.spearmint}`, ca să copiezi textul.
- **Mai multe tokenuri** adaugă spațiere, dimensiuni, grosimea conturului, opacitate, rotire, numere și umbre ca [tokenuri de design](/info/design-tokens.html).
- **Descarcă**, **Copiază CSS** și **Adaugă din…** sunt în partea de sus a zonei.
- **App appearance (advanced)** arată valorile folosite de ecranele aplicației Lolly.
- **Inspect every token (advanced)** caută și editează orice valoare stocată. Verifici întâi fiecare modificare.
:::

### Fișiere

Trage aici imaginile, fișierele audio, video și Lottie pe care le folosește brandul tău. Apar în [Resurse](/info/using.html#assets-your-library) și în fiecare selector de resurse și rămân pe acest dispozitiv.

### Sunet

Ascultă **Calm**, **Constant** și **Luminos**, apasă **Alege** la unul, apoi **Salvează sunetul**. **Mixt** dă fiecărei utilizări propriul sunet.

::: details Utilizări, voci și proiecte muzicale
- **Utilizări.** O utilizare este locul în care se aude sunetul. Primele trei sunt **Explică**, **Demonstrează** și **Redă**. **Adaugă o utilizare** mai face una. **Fă principal** o alege pe cea implicită.
- **Muzică sau Cu narațiune** redă o utilizare cu sau fără voce.
- **Altă melodie** face o melodie nouă cu aceleași setări.
- **Editează în generatorul de muzică** deschide [generatorul](/info/music-generator.html). **Salvează la această utilizare** aduce setările înapoi. Dacă cineva salvează întâi sunetul în altă filă, versiunea lui rămâne, iar modificarea ta nu intră.
- **Voce** stabilește vocea, viteza ei și nivelul muzicii de sub voce. **Ascultă vocea împreună cu muzica** le redă pe ambele. **Mai multe** are note de pronunție și cât scade muzica în timp ce se vorbește.
- **Note și semnătură** conține o intrare sau o încheiere fixă, ca fișier audio separat. Pune fișierul în secvența ta, pentru că muzica generată nu include niciodată semnătura.
- **Detalii** descrie caracterul sunetului. **Înregistrează o recenzie de ascultare** salvează un nume, o dată și note pentru această versiune. Orice schimbare face din sunet din nou o ciornă. O recenzie nu acoperă melodiile făcute ulterior.
- **Creează un proiect muzical** pornește un proiect dintr-o utilizare. **Melodie nouă** păstrează sunetul. După ce schimbi setările, alege **Pune sunetul la loc** sau **Păstrează ca a mea** înainte să salvezi sau să descarci.
- **Partajare.** Un link de partajare conține doar setările muzicii. Notele rămân în proiect. Păstrează o înregistrare randată dacă ai nevoie mai târziu exact de același sunet.
:::

### Scriere

Înșiră cuvintele de evitat, cu ce să fie înlocuite, numele cu majuscule fixe, lungimea maximă a unei propoziții și câteva exemple. Când cineva completează un instrument, Lolly arată o sugestie sub câmp. Sugestiile nu opresc niciodată un export.

::: details Opțiuni de scriere
Lasă **Folosește** gol când un cuvânt nu are înlocuitor. Separă cu virgule mai multe cuvinte de evitat. **Motiv** adaugă o notă. În Lolly Batch, aceleași sugestii apar ca avertismente în **Exceptions**. Lolly Demo are un ton al vocii pe care îl poți vedea.

`lolly system voice` [verifică un text într-un terminal](/info/brand-skills.html#check-text-against-the-voice). [Tokenuri de design](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) descrie formatul fișierului.
:::

### Reguli

Apasă **Adaugă regulă**, alege culori, fonturi, grafică fixă sau lungimea textului și marchează regula ca **Obligatoriu** sau **Advisory**. **Randează și verifică exemplele** îți testează regulile pe un afiș, două diapozitive și un grafic.

::: details Cum se verifică regulile
- **Regulile pe care le adaugi aici** limitează afișul reutilizabil și verifică imaginile de exemplu. Nu schimbă niciun alt instrument. **Aprobă și salvează** înregistrează aprobarea ta pe acest dispozitiv.
- **Regulile din fișierul de tokenuri**, precum perechile de culori, grosimea textului, alinierea sau un logo pentru fiecare fundal, arată **Verificat în Design**. Lolly Design le verifică în [Înainte să exporți](/info/design.html#before-you-export), iar `lolly check` verifică un document salvat. **Necercetat** marchează o regulă pe care această versiune nu o poate verifica.
- **Kinds of communication** arată tipurile din fișierul de tokenuri cu regulile lor, precum un rând care trebuie să apară. Vezi [Un brand, mai multe feluri de comunicare](/info/kinds-of-communication.html).
- **Exemple.** **Încearcă propriul text** schimbă cuvintele. **Vezi verificările și sursele** și **Descarcă raportul de verificare** arată ce s-a măsurat. **Fă afiș reutilizabil** salvează un `.lolly` cu machetă fixă. Verificarea nu publică nimic.
- **Lolly Demo** are patru reguli. Una este obligatorie: niciun titlu cu majuscule. Trei sunt orientative: text curent aliniat la stânga, mărci potrivite cu fundalurile deschise și închise și linii întrerupte doar pentru zonele în care tragi fișiere.
:::

### Abilități

[Abilitățile de brand](/info/brand-skills.html) sunt normele scrise ale brandului tău, pentru oameni și pentru agenți AI. Alege o abilitate de citit, apoi apasă **Download skill (.zip)** sau **Copiază ca un singur fișier**.

::: details Stare, acoperire și varianta de bază
Fiecare abilitate are o stare (**Ciornă** sau **Aprobat**), o setare publică sau internă și o revizie. **Acoperire** compară abilitatea cu tokenurile tale: ce verifică Lolly, ce intră în conflict, ce se potrivește și ce este doar îndrumare. Un sistem de design fără abilități are o variantă de bază pe care Lolly o scrie din tokenurile și regulile lui. Aici citești abilitățile, iar editarea se face în fișierele lor.
:::

::: details Linkuri către fiecare zonă
Adaugă o cheie la `#/start?area=`, precum `#/start?area=color`.

- Panou: `overview`
- Culori: `color`
- Tipografie: `type`
- Logo-uri: `logos`
- Tokenuri: `tokens`
- Fișiere: `catalogue`
- Sunet: `sound`
- Scriere: `voice`
- Reguli: `usage`
- Skilluri: `skills`

Cheile sunt permanente, iar o cheie necunoscută deschide Panoul. `#/start?source=` deschide o singură sursă în **Adaugă din…**: `file`, `pdf`, `image`, `font`, `url` sau `page`.
:::

::: details Panoul, bara și elementele de pornire
- **Panou** arată numărul de culori, fonturi, logouri, tokenuri și fișiere, fiecare cu un link către zona lui.
- **Nume.** Editează numele în bară. Enter salvează, iar Escape renunță. Este și numele fișierului exportat.
- **Fă-l al tău** este în bară cât timp folosești un sistem de design venit cu aplicația. Meniul are **Găsește un look**, **Adaugă din…** și **Alege o culoare**.
- **De bază** marchează o valoare venită cu aplicația, pe care nu a ales-o nimeni. Aceste valori nu se numără printre culorile tale.
- **Tastatură.** Tab ajunge o singură dată la zone. Tastele cu săgeți, Home și End te mută între ele.
- **Telefon.** Zonele sunt în partea de jos a ecranului, iar **Adaugă din…** este în **Mai multe**.
:::

<!--i:eti-layers-->
## Gestionează sistemele tale de design

Deschide **Setări → Preferințe → Sisteme de design** ca să schimbi, să adaugi sau să elimini unul. Pe un dispozitiv este activ un singur sistem de design.

| Sistem de design | Ce poți face |
|---|---|
| Al tău | Schimbi orice. |
| Furnizat, precum Lolly Demo | Editezi o copie. Originalul rămâne în listă. |
| **Gestionat** de o instanță sau de aplicație | Îl folosești și îl descarci. Ca să faci modificări, apasă **Fă o copie editabilă**. |

::: details Copii, resetări și de unde vine un sistem
- **O copie** are numele originalului, cu „copy” adăugat. **Resetează la original** renunță la modificările din copie și te întoarce la original. Exportă întâi copia ca să păstrezi modificările. Materialele salvate și fișierele încărcate rămân.
- **Punctul de pornire gol** nu are copie. Prima ta modificare începe un sistem de design propriu, iar Lolly îți cere un nume pentru el.
- **Sursa catalogului** arată cine furnizează un sistem, resursa lui de tokenuri și versiunea sau suma de control. Eticheta este **A venit cu această aplicație** sau **Din această instanță**.
- **O versiune cu un singur brand fix** se deschide la **Această marcă este definită**, cu tokenurile și regulile de citit.
- [Lolly Demo în utilizare](/info/lolly-demo-in-use.html#switch-to-your-own) arată ce înlocuiește propriul tău sistem.
:::

::: details Eliminarea unui sistem de design
Alege **Elimină** din meniul sistemului. Dialogul arată care sistem va fi activ în continuare. Materialele salvate, fișierele încărcate și cele folosite de alt sistem rămân.

Eliminarea unui sistem furnizat doar îl ascunde. **Bring back** îl arată din nou. Eliminarea unei copii nu elimină originalul. Eliminarea unui sistem venit de la o instanță încheie doar conexiunea acelei copii.
:::

::: details Schimbarea unui sistem de design furnizat de un server
Un administrator schimbă un sistem pe server. Dacă rolul tău din Lolly Work are `brand.edit`, un sistem gestionat îți oferă și **Edit for** pentru acea instanță, iar **Trimite către** din **Versiuni** trimite modificările înapoi. Se trimit culorile, variantele de culoare, rolurile de culoare și adresa paginii de brand. [Editează această instanță din studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) prezintă pașii.

Operatorii pot citi [Eliminarea unui sistem de design din catalog](/info/configuration.html#removing-a-catalogue-design-system) și [Sisteme de design furnizate și locale](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Unde mergi mai departe

- [Variante de culoare](/info/colourways.html): mai multe culori principale într-un singur sistem de design.
- [Arhitecturi de brand](/info/brand-architectures.html): divizii, produse și clienți.
- [Pagini de brand](/info/brand-page.html): un kit de presă la o singură adresă.
- [Tokenuri de design](/info/design-tokens.html): formatul fișierului.
