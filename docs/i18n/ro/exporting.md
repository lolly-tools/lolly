# Exportă un fișier

Apasă **Exportă**, alege un format și apasă **Descarcă**. Lolly face fișierul pe dispozitivul tău.

![Un afiș cu harta stradală a orașului Brisbane în varianta de culoare Beach, cu panoul de export deschis lângă afiș: numele fișierului, formatul, dimensiunea și o înregistrare a variantei de culoare](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exportă în patru pași

::: steps
- <!--i:eti-upload--> **Apasă Exportă** Este jumătatea stângă a butonului **Exportă | Salvează**. Pe telefon, este butonul **Exportă**.
- <!--i:eti-file--> **[Alege un format](#pick-a-format)** Meniul este lângă numele fișierului.
- <!--i:eti-crop--> **[Setează dimensiunea](#size-and-print-units)** Folosește pixeli pentru ecran și milimetri pentru tipar.
- <!--i:eti-download--> **Apasă Descarcă** Apoi [găsește fișierul](/info/find-your-work.html#find-a-file-you-downloaded) în descărcările tale.
:::

Deschide unul dintre acestea și exportă o copie.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Alege un format

| Pentru | Alege |
|---|---|
| Un ecran, un mesaj sau un diapozitiv | **PNG** |
| O pagină sau orice tipărești | **PDF** |
| Un logo care trebuie să rămână clar la orice dimensiune | **SVG** |

::: figure exporting-format-chooser
Formate pentru fiecare fel de utilizare.
:::

::: details Toate formatele și la ce folosesc
- **PNG**, **JPG**: o imagine pentru orice aplicație. Fișierele JPG sunt mai mici, iar PNG nu pierde din calitate
- **WebP**, **AVIF**: o imagine mai mică pentru un site
- **SVG**: un logo sau un desen la orice dimensiune. Un efect pe care SVG nu îl poate desena intră ca imagine
- **EMF**: un desen pentru PowerPoint, Word sau Google Drawings, cu text pe care îl poți edita
- **EPS**, **EPS (CMYK)**: un desen pentru Illustrator sau pentru tipografie
- **DXF**: linii de tăiere pentru o mașină de tăiat cu laser, un plotter de vinil sau o mașină CNC
- **PDF**: o pagină care se tipărește la dimensiunea ei reală
- **Print PDF**, **Print TIFF**: fișiere CMYK pentru tipografie
- **PowerPoint**, **Word**, **OpenDocument**: diapozitive și documente pe care le pot edita și alții
- **Penpot**, **InDesign IDML (static subset)**: o machetă de deschis în Penpot sau InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **WebP animat**: o imagine în mișcare, fără sunet
- **Animated SVG**: un desen în mișcare care se repetă la orice dimensiune (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: o cronologie Lolly Design pentru instrumente Lottie sau pentru Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: sunet fără imagine
- **SRT**, **VTT**: subtitrări pentru un player video
- **TTML**, **SCC**: [subtitrări pentru televiziune](#broadcast-captions)
- **HTML**: un e-mail, o semnătură de e-mail, o pagină web sau o animație care rulează în browser
- **MD**, **TXT**: text simplu
- **ICS**, **VCF**: un eveniment de calendar sau o carte de contact
- **CSV**, **JSON**: date de folosit din nou
- **SCORM (LMS)**: [un curs de instruire](#scorm-course-packages)
- **ICO**: un favicon sau o pictogramă de aplicație în mai multe dimensiuni
- **ZIP**: mai multe fișiere la un loc, precum un [e-mail cu imaginile lui](/info/create/email.html)

[Toate formatele pe care Lolly le poate deschide și crea](/info/formats.html) are câte un card pentru fiecare.
:::

::: details Text în altă limbă
Când un font din sistemul tău de design are literele, SVG și PDF le desenează ca forme. Când niciun font nu le are, Lolly folosește un [font de rezervă](/info/fallback-fonts.html), iar panoul de export arată care.

Textul pe care nu îl acoperă niciun font devine imagine într-un PDF, EPS sau WMF, iar cuvintele nu pot fi selectate sau căutate. Într-un SVG, cuvintele rămân text editabil. Panoul de export arată sistemele de scriere. Adaugă un font cu acele litere ca să păstrezi cuvintele ca text vectorial.
:::

::: details Un instrument într-un design
Un chenar de imagine din Lolly Design poate arăta alt instrument, precum un grafic. Graficul rămâne vector în SVG și PDF și devine pixeli în PNG, JPG și WebP. Fișierele HTML, Markdown și TXT lasă deoparte instrumentul încorporat.
:::

### Transparență

Bifează **Transparent background** în panoul de export. PNG, WebP, AVIF, SVG, APNG și WebP animat păstrează transparența, iar GIF păstrează o margine netă. JPG și PDF au mereu un fundal.

<!--i:eti-crop-->
## Dimensiuni și unități de tipar

Setează lățimea, înălțimea și unitatea. În `mm`, `cm`, `in`, `pt` sau `pc` setezi și **DPI**, care pornește de la 300. Aceasta este o pagină A4:

![Rândul de dimensiuni setat la 210 pe 297 mm, cu câmpul DPI afișat deoarece unitatea este fizică](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Pentru o imagine cu mai multe detalii, folosește o lățime și o înălțime mai mari sau o valoare DPI mai mare.

::: details Ce face fiecare format cu o dimensiune de tipar
- **PDF:** o pagină exact de acea dimensiune.
- **PNG, JPG, WebP și TIFF:** pixelii pentru acea dimensiune la valoarea DPI setată, cu rezoluția înregistrată în fișier.
- **SVG:** unitatea de tipar, cu un viewBox în pixeli.

Un instrument fără câmpuri de dimensiune exportă la dimensiunea lui în pixeli.
:::

<!--i:eti-stamp-->
## Tipar

O imprimantă de birou are nevoie de un **PDF**. O tipografie are nevoie de un **Print PDF**, care este CMYK. Bifează **Marks & bleed** ca să adaugi margine de tăiere, semne de tăiere și o bară de culori și setează marginea de tăiere în milimetri.

::: details Profiluri de tipar, cerneală neagră și semne
**Profil** stabilește standardul de tipar. Cel implicit este **Coated FOGRA39**, iar FOGRA51, SWOP și GRACoL sunt în același meniu. O culoare din sistemul de design cu valori proprii de cerneală le păstrează. Celelalte culori se convertesc prin profilul FOGRA39 din Lolly sau prin profilul tău, când îi alegi rândul **Embed**. FOGRA51, SWOP și GRACoL folosesc o conversie standard.

Nuanțele de gri și negrul se tipăresc doar pe placa de negru, deci textul mic iese curat. Textul negru se supratipărește peste culoarea de dedesubt, deci o mică deplasare la tipar nu lasă o margine albă.

**Print TIFF** înseamnă pixeli CMYK pentru o tipografie care cere un TIFF. Print TIFF și **EPS (CMYK)** folosesc același profil de tipar.

**Detalii ștampilă** tipărește data, instrumentul și numele tău în margine. Un nume scris cu litere pe care fontul din margine nu le are, precum arabă sau chineză, se desenează ca imagine.
:::

::: details PDF-uri cu mai multe pagini și fișe cu note
Booklet și instrumentele similare fac un PDF cu copertă, câte pagini cere conținutul și o pagină de final, în A4, US Letter sau A5. Aceste fișiere sunt RGB și nu au semne de tăiere sau margine de tăiere. În Lolly Design, bifează **Fișă cu note** pentru câte o pagină în picioare pentru fiecare diapozitiv, cu notițele vorbitorului.
:::

::: details Cerneluri spot în culori de proces
Un sistem de design poate da unei culori o cerneală spot, precum o culoare Pantone sau HLC. **Print PDF** tipărește acea culoare pe o placă proprie. În Lolly Demo, fiecare culoare are o cerneală spot, în afară de Sugar, Daylight și Void.

Pentru un fișier în patru culori, bifează **Tipărește cernelurile spot ca proces** pe cardul **Profil**. Fiecare cerneală spot se tipărește atunci cu cyan, magenta, galben și negru, cu valorile CMYK din sistemul de design. O culoare fără valori CMYK se convertește prin profilul de tipar. Caseta este debifată implicit. Apare doar pentru **Print PDF** și doar când sistemul de design are o cerneală spot.

Un finisaj, precum folia, relieful, lacul selectiv sau ștanțarea, își păstrează placa și cu caseta bifată.

**Print TIFF** și **EPS (CMYK)** nu au plăci spot, deci toate cernelurile se tipăresc în culori de proces. În aceste fișiere, un finisaj se tipărește ca formă neagră, iar cardul **Înainte să exporți** raportează o eroare.

Într-un link, folosește `_spots=process`. În linia de comandă, folosește `--spots=process`. [Mai multe despre _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Un finisaj pornind de la grafică
Cardul **Finisaj** adaugă în **Print PDF** o placă pentru folie, lac UV selectiv, relief, adâncire sau soft touch. Alege finisajul, apoi toată grafica, zonele ei deschise, zonele ei închise sau o singură culoare. **Prag** stabilește luminozitatea de la care începe placa, de la 0 (negru) la 100 (alb). Pentru o singură culoare, un prag mai mare include mai multe culori apropiate.

Grafica se tipărește neschimbată, iar placa se supratipărește. O tipografie care nu poate folosi placa vede negru plin în locul ei. Placa intră în marginea de tăiere și lasă deoparte părțile transparente ale graficii. Când nicio parte a graficii nu corespunde, fișierul nu are placă de finisaj.

Cardul pornește de la **Niciunul**. Și un sistem de design poate marca o culoare ca finisaj, iar un fișier le poate avea pe ambele. Instrumentul Finish Preview arată un finisaj pe o imagine înainte să comanzi tiparul.

Într-un link, folosește `_finish=foil:dark:50`. [Rezultat gata de tipar](/info/url-export.html#print-ready-output) are toate opțiunile.
:::

::: details Verificări înainte și după export
**Înainte să exporți** este un card de la baza panoului. Arată dimensiunea și marginea de tăiere, acoperirea cu cerneală, numărul de plăci și numărul de pagini. Nu blochează niciodată un export. Lolly Design arată mereu cardul, cu [verificări proprii](/info/design.html#before-you-export). Pentru verificările de tipar, activează **Preflight pentru tipar** în **Setări → Opțiuni suplimentare**. Opțiunea este oprită implicit, iar o implementare Lolly Work o poate activa pentru membrii ei.

**După ce exporți**, Lolly citește fișierul finit și îl compară cu alegerile tale: format, dimensiune, durată, transparență, CMYK, HDR, Content Credentials și parolă. Panoul arată fiecare diferență. Linia de comandă scrie lista completă cu [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [numără plăcile și verifică o lucrare de tipar](/info/cli-automation.html#preflight-an-export-lolly-preflight) într-un terminal.
:::

::: details Verificări de accesibilitate PDF din linia de comandă
Pentru un PDF, `--export-report` arată și 32 de verificări de accesibilitate. Rezultatul poate fi: trecută, nereușită, nu se aplică sau are nevoie de o persoană. Șase verificări au mereu nevoie de o persoană: ordinea de citire, contrastul culorilor, imaginile care clipesc, scripturile, limitele de timp și linkurile repetate.

Lista nu arată că un PDF respectă PDF/UA sau că poate fi folosit cu tehnologii de asistare. Testează fișierul cu un cititor de ecran. Un fișier care cere o parolă apare ca neverificat. Ca să verifici un PDF pe care l-ai primit, trage-l în [Lolly Verify](/#/verify).
:::

::: details Costul după o listă de tarife
Un card de cost poate calcula prețul unei lucrări de tipar după o **listă de tarife**, un fișier JSON cu prețurile tipografiei tale. Aplicația nu are un buton pentru încărcarea ei. Lista vine din catalogul unei implementări sau dintr-o extensie opțională pe care o activează cine își găzduiește singur Lolly. Fără listă de tarife nu se arată niciun preț. În linia de comandă, folosește `--rate-card=<file.json>`.

Fiecare rând este tariful tipografiei înmulțit cu un număr de la Lolly, precum `4 plate × €35.00`. Totalul arată cine a emis tarifele și data lor.

- Când un rând nu are preț, nu există **niciun total**.
- Când un număr este un maxim, subtotalul arată **cel mult**.
- După ce tarifele expiră, vezi doar numerele, până apeși **Folosește aceste tarife oricum**.
- Când deschizi un **link**, prețurile rămân ascunse până le ceri pe acel dispozitiv.

Cardul nu face parte din fișier, iar o ofertă de preț îți poate da doar tipografia.
:::

<!--i:eti-pen-->
## Fișiere care rămân editabile în alte aplicații

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda și alte instrumente exportă PowerPoint, cu câte un diapozitiv pentru fiecare pagină. Un coleg poate edita textul și formele și poate scoate imaginile.

![Panoul de export cu PowerPoint ales: un diapozitiv pentru fiecare pagină, textul și formele rămân editabile](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Ce rămâne editabil în PowerPoint
- **Textul** devine casete de text cu același font, aceeași dimensiune, culoare, grosime și aliniere.
- **Logourile și pictogramele** sunt imagini SVG. În PowerPoint, alege **Convert to Shape** ca să editezi una.
- **Imaginile** rămân separate, la rezoluție completă. O imagine decupată își păstrează partea ascunsă. Un filtru sau o amestecare devine parte din imagine.
- **Fundalurile, marginile și liniile** devin forme. Cercurile, elipsele și pastilele din Lolly Design rămân forme.

Macheta este aproximativă. Un filtru sau o mască complexă devine imagine. Toate diapozitivele iau dimensiunea primei pagini.

Ca să aduci o prezentare în Lolly, vezi [Schimbă brandul unei prezentări](/info/rebrand.html) sau [Importă un design](/info/design-import.html).
:::

::: details Penpot
Majoritatea instrumentelor care exportă SVG exportă și un fișier **Penpot** (`.penpot`). În Penpot, alege un proiect și **Import**. Dacă îți conectezi Penpot la Lolly, **Trimite către Penpot** importă fișierul în locul tău.

- Textul, formele, traseele, gradientele și imaginile rămân editabile.
- O culoare sau un font din sistemul tău de design este un token legat. Schimbă tokenul și se schimbă toate formele care îl folosesc.
- Tot designul este o componentă în panoul Assets.
- O ilustrație complexă sau o pânză live devine imagine.

Fiecare cadru din Lolly Design devine o planșă. Intră și culorile, stilurile de text și tokenurile sistemului de design. Ca să aduci înapoi un token schimbat, importă fișierul în [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument și InDesign
**Lolly Doc Studio** exportă **Word** (DOCX) și **OpenDocument** (ODT) cu paragrafe și titluri pe care le poți edita. Fișierul Word folosește fonturile și culoarea de text ale sistemului de design și dimensiunea de pagină pe care o alegi.

**Lolly Design** exportă **InDesign IDML (static subset)**: text, dreptunghiuri, elipse și imagini PNG sau JPEG, cu câte o pagină dublă pentru fiecare planșă. În InDesign, verifică linkurile imaginilor, fonturile și ruperea rândurilor. Efectele, animația, textele compuse și formele neacceptate opresc exportul, iar un raport le enumeră. Pentru o grafică finală, trimite un PDF.
:::

::: details Cronologii: dotLottie și Premiere
Dintr-o cronologie Lolly Design, **dotLottie** face o animație pe care o poți edita în instrumente Lottie. [Animații Lottie](/info/sequence-editor.html#lottie-animations) arată ce păstrează fișierul. **Premiere XML + media** împachetează clipurile și fișierele lor media originale pentru Premiere. Vezi [Schimb XML cu Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (pachete de curs)
Activează **Instruire și cursuri** în **Setări → Opțiuni suplimentare**. Apoi alege **Exportă cursul** într-un instrument sau, în Proiecte, pentru un folder ori o selecție. În Lolly Design, alege **SCORM (LMS)** și apasă **Descarcă**.

1. Verifică conținutul și ordinea.
2. Alege pagini statice, video, audio sau o descărcare pentru fiecare sursă și adaugă textul lecțiilor și descrierile.
3. Previzualizează cursul.
4. Alege Website, SCORM 1.2, SCORM 2004 4th Edition sau o țintă xAPI experimentală și descarcă ZIP-ul.

Cursanții trebuie să confirme fiecare lecție obligatorie și să aleagă Finish. Pachetul nu are nevoie de cont Lolly. Pune un ZIP Website pe o gazdă web sau importă neschimbat un ZIP pentru LMS și testează-l acolo înainte să partajezi cursul. [Construiește un curs](/info/training-creators.html) are ghidul complet.
:::

### DXF (fișiere de tăiere)

Mașinile de tăiat cu laser, plotterele de vinil și mașinile CNC citesc DXF. Un design Street Map este făcut doar din linii, deci fiecare drum devine un traseu de tăiere.

::: showcase
![O randare Street Map a Parisului în cerneală pe crem - grafică pur liniară, așa că fiecare linie se păstrează la transferul către o mașină de tăiat](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Parisul în șapte trasee de tăiere.
:::

::: details Ce omite un fișier DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map și Wordmark exportă DXF în formatul AutoCAD R12, cu contururi în milimetri. Textul devine contururi. Fiecare culoare devine cea mai apropiată culoare din AutoCAD Color Index, care stabilește adesea operațiunea mașinii.

O fotografie sau o zonă cu filtru nu are traseu de tăiere, deci exportul o lasă deoparte și te avertizează. Folosește SVG sau PDF ca să păstrezi imaginile. Un text pe care nu îl acoperă niciun font, nici măcar un [font de rezervă](/info/fallback-fonts.html), oprește exportul cu un mesaj care citează textul.
:::

<!--i:eti-film-->
## Mișcare și sunet

### Video

Alege **MP4** sau **WebM**, apoi setează **Durată**. **Începe după** așteaptă puțin înainte de înregistrare, ca să se așeze fonturile și animațiile.

![Setările de temporizare pentru un export animat: Start after, Duration, Motion blur cu Shutter angle și Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Pentru o prezentare, deschide meniul Prezintă din Lolly Design și alege **Exportă diapozitivele ca video**.

::: details Calitate, codecuri, subtitrări și muzică
- **Calitate** are Fișier mai mic, Echilibrat și Cea mai bună calitate. **Avansat** are **Codec**, **Rată de cadre**, **Mod rată** și **Encoder**.
- **Estompare de mișcare** (oprită, ciornă, standard sau ridicată) estompează mișcările rapide și încetinește exportul. **Unghi obturator** stabilește cât.
- **Înregistrează live** înregistrează în timp real previzualizarea de pe ecran, unde browserul permite.
- **Subtitrări** adaugă o **Pistă încorporată** sau un **Sidecar .vtt + .srt** lângă video.
- **Audio track** adaugă muzică ce se repetă sau se oprește odată cu clipul, cu intrări și ieșiri treptate și un nivel. **Duck to** dă muzica mai încet cât timp clipul are sunet.
- **Diapozitive**: fiecare rulează cât timpul lui sau cât **Durată**, când nu are unul. Tranziția dintre diapozitive devine o fondare.

Când un browser nu poate face MP4 sau WebM, un link care cere unul îți dă celălalt. Când o înregistrare lungă pierde cadre sau durată, panoul de export arată schimbarea. Într-un link, folosește `vq`, `codec`, `fps`, `seconds` și `wait` ([Parametri URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details O animație care rulează în browser
**HTML** dintr-un document Lolly Design cu cronologie sau din Snippet este un singur fișier cu controale de redare, derulare și sunet. Fonturile, imaginile și sunetul sunt în interior, iar fișierul rulează offline. Un film cu scene are și un meniu. O secvență cu un clip video, Lottie sau 3D nu se poate exporta încă ca HTML, deci exportă un video.
:::

::: details Cadre statice dintr-o compoziție cu cronologie
O imagine statică dintr-o cronologie [Sequence](/info/sequence-editor.html) este cadrul de la cursorul de redare. Mută cursorul de redare la momentul dorit, apoi exportă.

Pentru mai multe imagini statice, setează **Cadre** lângă dimensiune, până la 64. Lolly împarte secvența în părți egale și ia mijlocul fiecăreia.

::: figure exporting-contact-sheet
Patru cadre dintr-o singură secvență.
:::

PNG, JPG, WebP și SVG vin într-un ZIP: `<name>-01.png`, `-02.png` și așa mai departe. PDF are câte o pagină pentru fiecare imagine statică. Într-un link, folosește [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Subtitrări pentru televiziune
Captions exportă și **TTML** și **SCC**, cu aceleași cuvinte și aceiași timpi ca fișierele SRT și VTT.

- **TTML** este IMSC1.1 Text Profile, cu o singură regiune centrată jos. Nu are culoare, font sau poziție pentru fiecare subtitrare.
- **SCC** are subtitrări pop-on CEA-608 pe canalul 1, la 29,97 cadre pe secundă, cu timecode drop-frame. Fiecare subtitrare se rupe la 32 de coloane și are cel mult 15 rânduri. Un caracter din afara seturilor CEA-608 oprește exportul, iar mesajul arată caracterul. O subtitrare care nu se poate încărca la timp începe cu câteva cadre mai târziu.

Lolly nu scrie subtitrări roll-up sau paint-on. SCC nu a fost verificat într-un instrument de televiziune sau pe un decodor hardware, deci testează întâi un fișier în sistemul tău.
:::

### Imagini animate

**GIF** rulează peste tot și este potrivit pentru chat și e-mail, dar are puține culori. **APNG** și **WebP animat** au toate culorile și transparență. Niciunul nu are sunet.

### Audio

Lolly Audiogram îți înregistrează vocea sau ia un clip adăugat de tine și salvează **MP3**, **WAV**, **M4A** sau **Opus**. Dacă scurtezi un WAV necomprimat fără să schimbi volumul și fără intrări sau ieșiri treptate, mostrele originale se păstrează.

<!--i:eti-copy-->
## Mai multe fișiere deodată

| Ai | Folosește |
|---|---|
| Un tabel cu un rând pentru fiecare fișier | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) face un ZIP cu fișiere finite |
| Lucrări salvate în Proiecte | **Randează selecția** sau **Folder de randare** |
| O singură schimbare pentru mai multe designuri | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) le deschide unul lângă altul |

::: details Instrumente cu mai multe pagini
Booklet, Print Sheet, Lolly Doc Studio și Lolly Markdown Slides exportă PNG, JPG, WebP și SVG ca un fișier pentru fiecare pagină, într-un ZIP. Print Sheet păstrează coala întreagă și semnele ei de tăiere la valoarea DPI setată. Battlecards, din folderul open source `community`, face din fiecare rând al unui tabel o pagină dintr-un singur PDF.
:::

<!--i:eti-palette-->
## Culoare și HDR

Fișierele pentru ecran folosesc sRGB, iar cele pentru tipar folosesc CMYK. Cardul **HDR** face culorile brandului și textul alb mai luminoase pe un ecran HDR, iar zonele întunecate rămân întunecate. Cardul este oprit implicit.

::: details HDR (culori luminoase)
Cardul apare pentru PNG, JPG, AVIF, TIFF, MP4 și WebM. Are patru glisoare: **Alb** (cel mai luminos punct, de la 400 la 2000 de niți), **Reach** (cât de departe ajunge strălucirea în tonuri), **Dark lift** (`0` păstrează întunecate zonele întunecate) și **Focalizare** (bogăția culorilor).

Strălucirea se vede în Preview, Quick Look și Safari pe dispozitive Apple sau în Chrome pe un monitor HDR. Pe un ecran SDR, fișierul arată normal.

::: warning Multe platforme elimină HDR
O platformă care salvează o copie nouă a fișierului încărcat poate lăsa imaginea întunecată sau spălăcită. Folosește HDR unde ai control asupra ecranului sau a site-ului.
:::

Într-un link, folosește `hdr=1` sau `hdr=1600-60-0-50` pentru Alb, Reach, Dark lift și Focalizare. În [linia de comandă](/info/cli.html), `--hdr=1` merge pentru PNG și JPG. Ca să păstrezi originalele HDR în timp ce editezi, vezi [Editare în gamă extinsă și HDR](/info/hdr-editing.html). [Mai multe despre hdr](/info/url-parameters.html#more-on-hdr) arată ce conține fiecare fișier.
:::

::: details Profiluri de culoare
- **PNG și JPG:** sRGB, cu un profil încorporat.
- **TIFF:** sRGB necomprimat.
- **Print PDF:** CMYK, cu standardul de tipar în intenția de ieșire.
- **Print TIFF:** pixeli CMYK, cu standardul de tipar în metadate și fără profil încorporat.
- **SVG:** sRGB.
- **EMF și EPS:** RGB de dispozitiv. **EPS (CMYK)** este CMYK de dispozitiv.
- **DXF:** AutoCAD Color Index.

Ambele formate TIFF au nevoie de un calculator, pentru că un browser de telefon nu le poate afișa.

SVG, EPS și DXF transformă textul în contururi. EMF păstrează text pe care Office și Google Slides îl pot edita, dacă nu bifezi **Fonturi contur**. Într-un PDF vectorial, textul transformat în contururi se poate căuta și copia în continuare. Într-un link, folosește [`_text`](/info/url-parameters.html#the-file) ca să alegi. [Culoarea în motor](/info/colour-engine.html) explică felul în care lucrează Lolly cu culoarea.
:::

::: details PDF/X-4 și propriul tău profil de tipar
Pentru un Print PDF conform cu PDF/X-4, încarcă un profil CMYK al tău și alege-i rândul **Embed** pe cardul **Profil**. Profilul FOGRA39 inclus convertește culorile, dar nu se încorporează, pentru că este o versiune mai nouă decât acceptă PDF/X-4. Grafica RGB care nu a putut fi convertită, **Detalii ștampilă** sau o parolă **Strong** împiedică și ele declarația PDF/X-4. [Când declară un Print PDF conformitatea cu PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) are detaliile.
:::

<!--i:eti-badge-check-->
## Ce se înregistrează în fișier

Lolly adaugă înregistrări despre felul în care a fost făcut fișierul. Deschide **Declarații de conținut** în panoul de export ca să le vezi și debifează-le pe cele pe care nu le vrei.

::: figure exporting-what-travels
Fiecare înregistrare, setarea ei implicită și parametrul ei de link.
:::

::: details Alege o licență pentru munca ta
**Licență** pornește de la *Niciuna (toate drepturile rezervate)*. Poți alege CC0 1.0, Public Domain Mark 1.0 sau o licență Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND sau BY-NC-ND). Numele licenței și un link către ea intră în metadatele fișierului și în Content Credential. Lolly nu verifică termenii și nu îi impune. Alegerea se salvează cu documentul. Într-un link, folosește `licence=`. Instrumentul Claim are propriul câmp de licență.
:::

::: details Proveniență și filigran
**Metadate.** Unde formatul are câmpurile, fișierul conține programul, sursa, numele instrumentului și linia ta de credit. Nu se încarcă nimic.

**Ștampila DRAFT.** Un instrument experimental tipărește o ștampilă vizibilă. Debifează **Include DRAFT stamp** ca să o lași deoparte.

**Lolly Imprint.** Acest filigran invizibil este activ implicit în PNG, JPG, JPEG XL, WebP, AVIF, TIFF și BMP și în imaginile pe care Lolly le desenează într-un fișier PDF sau PowerPoint. Nu se adaugă niciodată unei imagini a ta. Rezistă la recomprimare, deci [Lolly Verify](/#/verify) poate recunoaște și o copie. Este un indiciu și nu dovedește de unde vine o imagine. Nu conține date personale. Debifează **Lolly Imprint** sau folosește `imprint=0`. Nu s-a măsurat dacă rezistă într-un AVIF recodificat. [Cum funcționează Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Acreditare durabilă.** Acest al doilea filigran folosește formatul TrustMark, pe care îl pot citi și alte instrumente. Este oprit implicit, pentru că descarcă o dată un model și încetinește fiecare export. Merge pentru PNG, JPG, WebP, AVIF și TIFF în aplicația web. Folosește `durable=1` într-un link.
:::

::: details Înregistrarea sistemului de design
Fișierul înregistrează sistemul de design, versiunea lui publicată și [varianta de culoare](/info/colourways.html), precum *Records: Acme · Colourway: Beach*. Cardul **Sistem de design** din **Declarații de conținut** arată textul exact înainte să exporți, iar Lolly Design îl arată la *Integrat în exporturi*. Debifează cardul ca să lași înregistrarea deoparte. Numele unui sistem de design poate fi numele unui client, deci citește întâi textul.

Descrierea conține și varianta de culoare: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Alegerea între luminos și întunecat nu se înregistrează.

[Lolly Verify](/#/verify) arată înregistrarea ca **Sistem de design**. *Recreate with these settings* deschide din nou instrumentul cu aceeași versiune și aceeași variantă de culoare. Dacă dispozitivul nu are acel sistem de design, instrumentul se deschide cu cel activ.

Aceste rulări lasă înregistrarea deoparte: Lolly Batch, un folder exportat din Proiecte și o colecție 3D, iar în aplicația de terminal un lot CSV, un export din Proiecte și ecranul care randează totul. Exportă un singur fișier din instrument ca să înregistrezi sistemul de design.

Într-un link, folosește `_madewith=0` ca să lași înregistrarea deoparte. În linia de comandă, folosește `--no-madewith`. Pentru serverul MCP, folosește `madeWith: false`.
:::

::: details Abilități de brand, pagini de brand și companii partenere în înregistrare
**Abilități de brand.** Când un agent enumeră [abilitățile de brand](/info/brand-skills.html) pe care le-a urmat, înregistrarea le are pe fiecare cu revizia ei, precum *Guided by: acme-brand 1.0*. Lolly nu testează materialul față de o abilitate. Lista vine doar din argumentul `brandSkills` al [serverului MCP](/info/mcp.html), deci un material făcut în aplicație nu are niciuna. Textul unei abilități interne nu se înregistrează niciodată. Un PDF sau JPEG de la serverul MCP păstrează lista doar în Content Credential, deci trimite `c2pa` pentru aceste fișiere.

**Pagină de brand.** Cine publică un sistem de design poate adăuga în înregistrare adresa [paginii de brand](/info/brand-page.html#lead-back-from-your-files). Setarea este oprită implicit, iar un sistem de design copiat sau importat vine cu setarea oprită. Un sistem de design gestionat păstrează adresa setată de administratorul lui.

**Companie parteneră.** Un material dintr-un program pentru parteneri Lolly Work înregistrează compania, programul și revizia datelor companiei, precum *Partner: Northwind IT (Resellers, EMEA)*, și revizia kitului de partener. Nu înregistrează nicio persoană, date de contact, adresă sau monedă. Vezi [Înregistrarea partenerului în fișiere](/info/manage/partner-programmes.html#the-partner-record-in-files).

Debifează cardul **Sistem de design** ca să le lași deoparte pe toate.
:::

::: details Unde ține fiecare format înregistrarea sistemului de design
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` și `brandPage` în declarația `tools.lolly.export`.
- **PNG, JPEG, WebP și JXL:** aceleași valori ca proprietăți `lolly:` în pachetul XMP, în spațiul de nume `https://lolly.tools/ns/export/1.0/`.
- **SVG:** aceleași proprietăți `lolly:` în blocul `<metadata>`.
- **PDF:** cuvinte-cheie, precum *Design system: Acme* și *Colourway: Beach*.

HTML, Markdown și CSS păstrează înregistrarea doar în Content Credential. CSV, JSON, fișierele de calendar, EPS, EMF, DXF și BMP nu pot păstra o înregistrare, deci cardul nu apare. Un PNG pe care linia de comandă îl desenează fără browser păstrează înregistrarea doar în credențial.
:::

::: details Content Credentials (C2PA)
Un Content Credential este o înregistrare [C2PA](https://c2pa.org) semnată despre ce a făcut fișierul și când. O schimbare ulterioară a fișierului apare ca înregistrare ruptă. Cardul **C2PA** este bifat pentru aproape toate instrumentele. Debifează cardul sau folosește `c2pa=off` într-un link ca să lași credențialul deoparte. Un SVG pierde atunci și credențialul oricărei grafici din interior. Lolly semnează pe dispozitivul tău, iar cheia nu părăsește niciodată dispozitivul.

**Formate.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus și FLAC și fiecare dintre ele într-un ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, formatele Office și celelalte formate de text și de date nu pot avea credențial. Doar Lolly Verify poate citi credențialul din fișierele WebM, OGG și Opus. Alte cititoare au nevoie ca un SVGZ să fie întâi decomprimat.

**Ce înregistrează un credențial**

- Instrumentul, aplicația și ora și ce motor de randare a desenat o pagină Lolly Design.
- [Sistemul de design și varianta de culoare](#the-design-system-record).
- Setările tale. Opțiunile de meniu, numerele, comutatoarele și culorile se înregistrează așa cum sunt. Titlurile, numele, notele, linkurile și datele pe care le scrii se înregistrează doar ca amprente, deci nimeni nu poate citi cuvintele în fișier.
- Numele și e-mailul tău ca autor, doar când **Folosește datele mele pentru a crea** este activat în **Setări → Preferințe → Datele tale**.
- Imaginile de pe pagină care au propriul credențial și orice sursă AI înregistrată în ele. Pentru Darkroom, Filter și Lolly Asset Export, imaginea se înregistrează ca original.
- [Lucrările creditate](#source-credits), precum emoji, și [melodiile salvate](/info/generated-music.html#what-a-track-records) într-un export video sau audio. Autorul unei melodii se înregistrează doar când **Folosește datele mele pentru a crea** este activat.
- Pentru un clip tăiat dintr-o [înregistrare](/info/batch.html#start-from-a-recording): numele și amprenta fișierului înregistrării și începutul și sfârșitul tăieturii. Cuvintele, vorbitorii și folderul rămân pe dinafară.
- [O aprobare](/info/work-approvals.html#review-an-exported-file) din Lolly Work, când a fost înregistrată: ID-ul ei, data și amprenta fișierului verificat. Nu are nume, adrese de e-mail sau comentarii.
- Pentru un fișier făcut dintr-o [intenție](/info/visual-intent.html#what-goes-in-the-file): scopul, instrumentul și limba. Promptul este o amprentă, dacă persoana sau agentul care rulează randarea nu cere înregistrarea cuvintelor.

**Ce văd ceilalți.** Aplicațiile Adobe, `c2patool` și contentcredentials.org/verify pot citi credențialul. Îl arată pe semnatar ca *unverified*, pentru că cheia a fost creată pe dispozitivul tău. Ca să semnezi cu o [identitate verificată](/info/content-credentials-identity.html), înrolează-te în **Setări → Preferințe → Content Credentials**.

Ca să verifici un fișier, trage-l în [Lolly Verify](/#/verify) sau rulează `lolly validate <file>`. Un PDF cu parolă nu poate avea credențial. Utilitarele care schimbă un fișier al tău nu adaugă credențial.
:::

::: details Credite sursă
Când un design folosește munca altcuiva, precum un set de emoji, credențialul înregistrează lucrarea, creatorul ei, licența și ce s-a schimbat. Rândul **Credite sursă** din **Declarații de conținut** arată ce cere fiecare sursă înainte să descarci. După descărcare, Lolly citește fișierul ca să confirme creditele. Când o licență îți dă de ales, un card arată opțiunile. Lolly nu blochează niciodată descărcarea. Într-un instrument desenat ca un singur SVG, emoji vin de pe dispozitivul tău și nu au credit. [Drepturi creative și credite](/info/creative-rights.html) enumeră licențele.
:::

<!--i:eti-lock-->
## Protecție prin parolă

Pentru un PDF sau un ZIP, deschide **Parolă** în **Declarații de conținut** și scrie o parolă. Pentru un fișier confidențial, alege **Strong: Encrypted AES-256**. **Weak: Simple Password** oprește doar deschiderea întâmplătoare.

::: details Ce acoperă fiecare protecție
- **PDF cu parolă slabă:** RC4 pe 40 de biți, pentru un PDF RGB fără semne de tipar sau margine de tăiere. Parola trebuie să fie ASCII simplu și contează doar primele 32 de caractere.
- **PDF cu parolă puternică:** AES-256 (PDF 2.0), pentru orice PDF, inclusiv Print PDF și PDF-uri dintr-un ZIP de lot. Un Print PDF își păstrează CMYK, semnele și intenția de ieșire, dar nu poate declara PDF/X-4.
- **ZIP:** un export ZIP, un folder din Proiecte sau un lot. Parola protejează fiecare fișier din interior, cu ZipCrypto (slabă) sau AES-256 (puternică). Un PDF din interior este protejat și el cu AES-256.

O parolă goală înseamnă fără protecție. Lolly nu scrie niciodată într-un link parola introdusă. Un link cu `?password=` merge o singură dată, iar Lolly scoate parola din adresă ([mai multe despre password](/info/url-parameters.html#more-on-password)).

Ca să pui o parolă pe un link de partajare, vezi [Partajează un link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copiază, distribuie sau trimite

- <!--i:photos--> **Copiază** pune fișierul în clipboard. Unde un browser nu poate copia imagini, Lolly descarcă fișierul.
- <!--i:folder--> **Keep editable** salvează designul în Proiecte, ca să îl poți schimba mai târziu.
- <!--i:link--> **Distribuie** face [un link sau un fișier .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Trimite către** pune fișierul într-un serviciu pe care l-ai conectat, precum Google Drive.
- <!--i:layers--> **More ways to save and reuse** are **Save to Projects folder…**, **Save output to Assets** și **Make many versions**.

::: details Linkuri de partajare din Google Drive, Nextcloud, S3, Dropbox și OneDrive
După ce trimiți un fișier, **Creează un link de partajare** face un link în acel serviciu, fără a doua încărcare. **Partajează prin cloudul tău**, din dialogul Distribuie, trimite un fișier `.lolly` și îi face și linkul. Panoul arată cine poate deschide linkul și când expiră.

Ca să oprești partajarea, deschide **Linkurile pe care le-ai partajat** în dialogul Distribuie. Un link Nextcloud poate avea o parolă și o dată de expirare. Un link S3 durează între 1 și 7 zile și nu îl poți opri mai devreme. Lolly nu păstrează pe un server nicio copie a fișierului sau a autentificării tale. [Confidențialitate](/info/privacy.html#every-network-request-the-app-can-make) arată ce primește fiecare serviciu.
:::

::: details Aprobări și livrare cu Lolly Work (opțional)
O [organizație care folosește Lolly Work](/info/organisation.html) poate alege formatele și setările pe care le văd membrii ei. Unde un fișier are nevoie de aprobare, **Cere aprobare** înlocuiește **Descarcă**.

Lolly Work poate și să livreze un fișier către destinații S3, WebDAV și HTTP, cu pași de aprobare, confirmări și o înregistrare de audit. Acea livrare trimite fișierul la serviciul organizației. O descărcare obișnuită rămâne pe dispozitivul tău. Operatorii pot citi [ghidul de livrare](/info/work-delivery.html) și [Loturi și automatizare CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details ID-uri de format pentru linkuri și CLI
Într-un link, folosește `format=png`. În [linia de comandă](/info/cli.html), folosește `--export=png`. [Linkuri care fac ceva la deschidere](/info/url-export.html#every-format-value) enumeră toate valorile. Linia de comandă acceptă și `svgz`, `wmf`, `bmp`, `aac`, `ogg` și `flac`, iar formatele de pachet `rpm` și `tar.gz` pun fișierul într-un pachet Linux.
:::
