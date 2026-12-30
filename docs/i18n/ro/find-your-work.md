# Găsește și recuperează-ți munca

Lolly îți păstrează munca în browserul sau în aplicația pe care ai folosit-o. Găsește-ți cazul în tabel:

| Ce ai făcut | Unde să cauți |
|---|---|
| Ai apăsat **Salvează ca** sau **Salvează** | [**Proiecte**](#find-something-you-saved) |
| Ai apăsat **Descarcă** | [Folderul tău de descărcări](#find-a-file-you-downloaded) și **Resurse** |
| Nu ai salvat, într-un [instrument care salvează pe măsură ce lucrezi](#which-tools-save-as-you-work) | **Proiecte** și [**Istoric**](#go-back-to-an-earlier-version) |
| Nu ai salvat, în alt instrument | Fila în care ai lucrat, până o închizi |
| Ai șters materialul în aplicație | [**Coș de gunoi**](#get-back-something-you-deleted), timp de 30 de zile |

::: figure find-your-work-places
Unde îți păstrează Lolly munca
:::

Cu [Sync](/info/sync.html) activat, munca ta este și pe celelalte dispozitive ale tale.

::: details Găsește munca partajată în Lolly Work (opțional)
Autentifică-te în Lolly al organizației tale și caută în **Proiecte → Proiecte de echipă**. Vezi sesiunile la care ai acces, de pe orice dispozitiv. Autentificarea nu îți aduce înapoi munca personală.

Într-o [colaborare în Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional), așteaptă **Saved to work** înainte să pleci. Dacă lipsește un proiect partajat, verifică dacă ești în spațiul de lucru potrivit, apoi întreabă-l pe operator despre acces. Ștergerea datelor browserului nu elimină copia de pe serverul organizației.
:::

<!--i:eti-search-->
## Găsește ceva ce ai salvat

1. Apasă **Acasă** în stânga sus a instrumentului.
2. Deschide fila **Proiecte**, o pictogramă de folder pe telefon.
3. Deschide folderul proiectului sau scrie în bara de căutare din partea de jos a ecranului.

Un material are numele de fișier pe care l-ai scris sau numele instrumentului, dacă nu ai scris unul. Când îl deschizi, revin toate setările.

Dacă nu găsești un material:

- Caută în [Coșul de gunoi](#get-back-something-you-deleted).
- Căutarea dintr-un folder cuprinde acel folder și subfolderele lui. Alege **Search all projects** ca să cauți și în rest.
- Alt browser, o fereastră privată sau alt dispozitiv pornesc goale. Folosește [Sync](/info/sync.html) sau [mută-ți munca](#move-your-work-to-another-device).
- Verifică ce cont și ce spațiu de lucru ai deschis.

::: details Cum lucrezi cu Proiecte

- **Foldere.** Pune sesiuni în foldere și foldere în foldere. Trage o casetă peste un folder sau alege **Mută în…**. Un mesaj îți oferă apoi **Anulează**.
- **Opțiuni de vizualizare**, butonul cu glisoare din dreapta sus, are **Grilă**, **Card** și **Listă**. Sortezi după nume, data adăugării, ultima modificare, dimensiune sau, într-un folder, după instrument.
- **Element nou** deschide selectorul. Alege **Șabloane** ca să pornești de la un șablon salvat.
- **Selectezi mai multe** pe un desktop: bifezi casetele, tragi un chenar în jurul lor sau dai Shift-clic. Apoi alegi **Randează selecția**, **Mută în…**, **Folder nou** sau **Șterge**.
- **Editează împreună** deschide între două și opt sesiuni una lângă alta. **Editează ca foaie de calcul** deschide orice selecție ca rânduri în grila pentru loturi.
- **Folder de randare** exportă toate sesiunile dintr-un folder și din subfolderele lui ca un singur `.zip`.
- **Meniul unei casete** are **Distribuie linkul**, **Redenumește**, **Duplicat** și **Mută în…**. Dă clic dreapta pe casetă sau apasă **•••** pe telefon. Un link nu include imagini de pe dispozitivul tău. Vezi [Partajează-ți munca](/info/using.html#sharing-your-work).
- **Vezi sesiunile** arată doar ce ai făcut cu anumite instrumente. Bifează mai întâi instrumentele în galerie.

![Opțiuni de vizualizare în Proiecte](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Dacă ai închis fila sau ai părăsit instrumentul

- **Ai închis fila.** Ce nu ai salvat s-a pierdut, cu excepția [instrumentelor care salvează pe măsură ce lucrezi](#which-tools-save-as-you-work). Redeschide acel material din **Proiecte**.
- **Ai reîncărcat pagina.** Setările tale revin. Într-un instrument care nu salvează pe măsură ce lucrezi, se pierd imaginile și fișierele de pe dispozitiv, la fel și textul pe un singur rând de peste 150 de caractere.
- **Ai apăsat Acasă sau butonul Înapoi din aplicație.** Lolly te întreabă de modificările nesalvate. **Save & leave** le salvează, iar **Ieși oricum** renunță la ele.

::: warning Închiderea filei nu cere confirmare
Închiderea filei, reîncărcarea și butonul Înapoi al browserului nu cer niciodată confirmare. Apasă **Salvează ca** sau **Salvează** în panoul de export înainte să ieși dintr-un instrument.
:::

**Dacă ai ales din greșeală Ieși oricum**, deschide pagina **Istoric**, găsește modificările la **Modificări** și apasă **Deschide ca o copie**. Istoricul păstrează 30 de zile modificările la care ai renunțat, doar în instrumentele care salvează pe măsură ce lucrezi.

::: details Ce instrumente salvează pe măsură ce lucrezi
În aplicația web, fiecare instrument care face un document salvează pe măsură ce lucrezi, precum Lolly Design, Lolly Chart, Text și QR Code. Prima modificare adaugă materialul în **Proiecte**.

Acestea nu salvează pe măsură ce lucrezi:

- instrumentele care lucrează cu un fișier adus de tine, precum Redact sau Sign. Lolly nu păstrează niciodată o copie a acelui fișier.
- instrumentele care înregistrează, precum Record și Lolly Screen Capture
- un instrument în care nu ai ce schimba, precum Countdown
- aplicațiile desktop și mobile
- orice instrument, cât timp lucrezi live cu altcineva

Dacă redeschizi instrumentul din ecranul principal, începi un material nou. Deschide-l pe cel anterior din **Proiecte**.

**3D și Lolly Darkroom** nu păstrează un fișier pe care îl încarci în ele, precum un model 3D sau un LUT. Păstrează originalul, pentru că instrumentul îți cere din nou fișierul.

**Cu Sync activat**, munca ajunge pe celelalte dispozitive ale tale. Versiunile ei anterioare rămân pe dispozitivul pe care au fost făcute.

**În două file**, se păstrează ultima salvare. Cealaltă variantă este la **Ciorne protejate** în Istoric, cu **Deschide ciorna ca o copie**.
:::

::: details Când trebuie să salvezi manual
O notă de lângă controalele de editare arată ce să păstrezi.

- **Un instrument care lucrează cu fișierul tău:** salvează-ți setările și păstrează fișierul original.
- **Un instrument de înregistrare sau un utilitar fără Salvează:** salvează sau descarcă rezultatul înainte să pleci.
- **O colaborare privată la care te-ai alăturat:** ai o copie temporară. Salvează-ți una proprie înainte să se termine sesiunea. Persoana care te-a invitat păstrează documentul și istoricul lui.
:::

<!--i:eti-download-->
## Găsește un fișier descărcat

Uită-te în lista de descărcări a browserului. Lolly nu află unde a pus browserul fișierul.

Dacă nu a apărut niciun fișier, apasă **Reîncearcă descărcarea**, sub **Descarcă**, înainte să ieși din instrument. În Chrome, Edge și alte browsere Chromium, **Salvează fișierul…** te lasă să alegi un folder.

Lolly mai păstrează:

- **O copie a fișierului**, în **Resurse**, la **Încărcările tale**. Pentru un video sau un fișier de peste 50 MB te întreabă întâi, iar un zip nu se copiază. Ca să oprești copiile, dezactivează **Salvează randările mele în biblioteca mea** în **Setări → Preferințe → Randările tale**.
- **Setările ultimelor tale 24 de descărcări**, la **Exporturi recente** în **Proiecte**. Imaginile și fișierele de pe dispozitivul tău nu sunt incluse.

::: details În aplicațiile desktop și mobile

- **Desktop:** fișierele ajung într-un folder **Lolly** din folderul **Descărcări**. Apasă **Arată în folder** sub **Descarcă** sau alege **Open Exports Folder** în meniul **Window** sau **Exports**. Un al doilea fișier cu același nume se salvează ca „nume (1)”.
- **iPhone și iPad:** imaginile și clipurile video ajung în **Poze**. Fiecare fișier este și în aplicația **Fișiere**, la **Lolly**. Lolly poate adăuga în Poze, dar nu îți poate citi biblioteca. Pentru alte fișiere sau fără permisiune, se deschide foaia de partajare. Ca să schimbi permisiunea, deschide **Configurări → Aplicații → Lolly → Poze** pe dispozitiv.
- **Android:** se deschide meniul de partajare. Alege unde ajunge fișierul.

Pe iPhone, iPad și Android, un fișier nou înlocuiește unul anterior cu același nume.
:::

<!--i:eti-history-->
## Întoarce-te la o versiune anterioară

În [instrumentele care salvează pe măsură ce lucrezi](#which-tools-save-as-you-work):

1. Apasă **Istoric**, butonul cu ceas de lângă **Anulează** și **Refă**. Pe telefon, apasă mai întâi **•••**.
2. Găsește versiunea după dată și oră.
3. Apasă **Deschide ca o copie**. Copia este în **Proiecte**, iar materialul pe care îl aveai deschis rămâne la fel.

Ca să păstrezi o versiune, apasă **Name version**, scrie un nume și apasă **Keep milestone**.

În orice instrument, **Anulează** te duce înapoi prin ultimele 100 de modificări, până ieși din instrument sau reîncarci. Cu Sync activat, [**Restaurează o copie anterioară**](/info/sync.html#how-sync-keeps-your-work-safe) readuce tot ce este pe dispozitiv la o zi anterioară.

::: details Panoul Istoric și pagina Istoric
**Panoul.** În Lolly Design, **Istoric** este în bara de sus. În instrumentele fără **Anulează**, este lângă **Acasă**.

- Rândurile **Punct de control automat** se creează în timp ce lucrezi. Rândurile **Versiune salvată** sunt momentele în care ai salvat.
- **Ciorne protejate** are ultimele tale modificări dintre punctele de control.
- **Lolly Compare** și **Verifică resursele** te ajută să alegi o versiune.
- **Tot istoricul de pe acest dispozitiv** arată toate creațiile.

**Pagina.** În aplicația web, apasă butonul cu ceas din dreapta sus a ecranului principal sau deschide `#/history`.

- **Recente** are creațiile tale, cu **Continuă**.
- **Modificări** are punctele de control, descărcările și rezultatele Convert. O descărcare are **Reopen settings**.
- **Milestones** are versiunile cu nume.

În aplicațiile desktop și mobile, butonul cu ceas deschide **Lucrările tale recente**, cu ultimele sesiuni salvate și ultimele exporturi.

**Cât se păstrează versiunile.** Lolly păstrează câte un punct de control automat pe minut pentru ultima oră, câte unul pe oră pentru ultima zi, câte unul pe zi timp de 30 de zile, apoi câte unul pe săptămână. Versiunile salvate și cele cu nume rămân toate. Când ștergi o creație, versiunile ei trec în **Coș de gunoi**.

Când Istoricul este plin, Lolly elimină mai întâi cele mai vechi puncte de control automate ale creațiilor pe care nu le-ai deschis de 30 de zile. Ce salvezi se păstrează în continuare ca variantă curentă, iar Istoricul arată o notă dacă nu a putut păstra acea salvare ca versiune.
:::

<!--i:eti-folder-move-->
## Mută-ți munca pe alt dispozitiv

| Ca să | Folosește |
|---|---|
| Ții dispozitivele la fel | [Sync](/info/sync.html) |
| Muți totul o dată | **Exportă datele mele**, mai jos |
| Trimiți un singur design sau proiect | [Un fișier .lolly](/info/using.html#the-lolly-file) |

1. Pe dispozitivul vechi, deschide **Setări → Preferințe → Stocare** și apasă **Exportă datele mele** la **Mută pe alt dispozitiv**. Primești un singur fișier `.zip`.
2. Copiază fișierul pe dispozitivul nou.
3. Pe dispozitivul nou, apasă **Importă date…** în același loc, alege fișierul și apasă **Importă**.

Importul nu șterge nimic. Unde un material există pe ambele dispozitive, se păstrează salvarea mai recentă. Datele tale de pe dispozitivul nou rămân, iar cele goale se completează.

::: details Ce este în fișierul de backup

- **În fișier:** profilul, folderele, Coșul de gunoi, șabloanele și favoritele; sesiunile salvate; imaginile, fonturile și logourile încărcate; copii ale descărcărilor tale; sistemele de design; preferințele; rezultatele Convert; și istoricul versiunilor din aplicația web.
- **Nu sunt în fișier:** autentificările, cheile, fraza de acces Sync, lista descărcărilor recente, descărcările offline și modelele AI.
- **Istoricul versiunilor** este doar în acest fișier, nu în Sync sau într-un fișier `.lolly`. Dacă istoricul este prea mare, cele mai vechi puncte de control automate rămân pe dinafară, iar exportul arată câte.
- **O copie Sync** se deschide tot cu **Importă date…**. O copie criptată are nevoie de fraza ta de acces.
- **Export my data & render everything** adaugă un al doilea zip, cu fiecare sesiune salvată ca fișier finit.
- **Aplicația de terminal** are propriul format de backup, pe care celelalte aplicații nu îl pot citi.

[Transfer de date](/info/data-transfer.html) prezintă tot formatul.
:::

<!--i:eti-globe-->
## Dacă ștergi datele browserului

::: warning Ștergerea datelor acestui site îți elimină munca
Lolly nu ți-o poate aduce înapoi. Apasă mai întâi **Exportă datele mele** în **Setări → Preferințe → Stocare** și păstrează fișierul în altă parte.
:::

Pierzi ce ai salvat, imaginile, fonturile, sistemele de design, istoricul versiunilor și descărcările offline. Îți rămân fișierele descărcate, un fișier **Exportă datele mele**, o copie [Sync](/info/sync.html) și linkurile pe care le-ai partajat.

![Stocarea în Setări, pe un telefon](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Șterge toate datele mele**, la baza secțiunii Stocare, îți cere să scrii un cuvânt și oprește Sync. Apoi elimină aceleași lucruri din browser, împreună cu profilul, setările, Coșul de gunoi, rezultatele Convert și modelele AI.

**Când spațiul e puțin**, browserul poate goli singur stocarea Lolly. Ca să-i ceri browserului să-ți păstreze munca, deschide **Setări → Preferințe → Disponibil offline** și apasă **Protejează descărcările**. Dacă vezi acolo **Protected**, browserul a acceptat. Dacă nu, păstrează un export recent.

Golirea unui browser nu atinge aplicațiile desktop și mobile. [Setări](/info/dashboard.html#storage) are butoanele care eliberează spațiu.

::: details Unde păstrează aplicațiile desktop și mobile sesiunile salvate
Există câte un fișier pentru fiecare sesiune salvată, într-un folder `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` sau aceeași cale sub `$XDG_DATA_HOME`
- iPhone, iPad și Android: în stocarea proprie a aplicației, pe care aplicația Fișiere nu o arată

Imaginile sesiunilor sunt în `saved-state/previews/`. Imaginile încărcate și sistemele de design sunt în stocarea internă a aplicației. Aplicația de terminal și linia de comandă [citesc același folder](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Recuperează ceva ce ai șters

Apasă **Anulează** în mesajul care apare după o ștergere. Mai târziu, în primele 30 de zile:

1. Deschide **Coș de gunoi** în **Proiecte**, în **Resurse → Încărcările tale** sau în **Setări → Preferințe → Stocare**.
2. Apasă **Restaurează** lângă material. Se întoarce în folderul lui.

Sesiunile salvate, folderele, fișierele încărcate și fonturile ajung în Coșul de gunoi, iar o sesiune își păstrează acolo istoricul versiunilor. **Șterge definitiv** și **Golește coșul de gunoi** le elimină pentru totdeauna.

::: warning Unele ștergeri sunt imediate
Un sistem de design, un logo sau fotografia ta de profil nu ajung în Coșul de gunoi. Și linia de comandă și aplicația de terminal șterg imediat.
:::

Un fișier **Exportă datele mele** sau **Restaurează o copie anterioară** din Sync poate aduce înapoi ce nu este în Coșul de gunoi.
