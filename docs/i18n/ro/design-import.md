# Importă un design

Deschide în Lolly Design un fișier din Figma, Penpot, Illustrator, InDesign, Photoshop sau Affinity și editează-i textul, formele și imaginile. Fișierul se citește pe dispozitivul tău și nu se încarcă nimic.

::: steps
- <!--i:eti-lolly--> **Deschide importul** În [Lolly Design](/#/tool/design), deschide **meniul Lolly** și alege **Importă o creație**.
- <!--i:eti-layers--> **Alege cum** La **Importă ca**, înlocuiește planșa, adaugă planșe sau fă un video.
- <!--i:eti-upload--> **Alege fișierul** Fiecare strat devine un chenar pe care îl poți edita.
- <!--i:eti-eye--> **Compară** Verifică fonturile și culorile față de original.
:::

![Lolly Design cu un afiș pe pânză și meniul Lolly în partea de sus a barei de instrumente](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Alege cum intră fișierul

| Importă ca | Ce primești |
|---|---|
| **Înlocuiește planșa** | O pagină, la dimensiunea fișierului. Un PDF sau o prezentare lungă te întreabă ce pagină vrei. |
| **Ca planșe** | Fiecare pagină sau diapozitiv ca planșă |
| **Ca scene cronometrate** | Fiecare pagină ca scenă în cronologie |

<!--i:eti-image-upload-->
## Ce se preia din fiecare aplicație

| Aplicație | Fișier | Ce se preia |
|---|---|---|
| **Figma** | `.fig`, din *File → Save local copy* | Straturi editabile, fără cont sau plugin Figma |
| **Penpot** | `.penpot` sau `.zip` | Planșe, straturi, pagini și grupuri. Un fișier `.penpot` își păstrează și [machetele](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` salvat ca *PDF-compatible* sau `.pdf` | Grafică vectorială, text și imagini |
| **InDesign** | `.idml` sau `.indd` și `.indt` ca [previzualizare](#indesign-files) | Fiecare pagină dublă cu marginile ei |
| **Photoshop** | `.psd` sau `.psb` | Text, forme și trasee. [Celelalte straturi](#photoshop-files) devin imagini. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` sau `.aftemplate` | [Planșe, forme, text și imagini](#affinity-files) |
| **PowerPoint** | `.pptx` | Un diapozitiv sau toate. [Schimbă brandul unei prezentări](/info/rebrand.html) îi schimbă și aspectul. |
| **AutoCAD și aplicații CAD** | `.dxf` | [Linii, curbe și text](#dxf-drawings-and-floor-plans), în grupuri |
| **Orice altă aplicație de design** | `.svg` | Forme, text și imagini. În Figma, debifează *Outline text* înainte să exporți. |

::: details Fișiere Premiere, Final Cut și Bannerbear
- **Premiere** și Final Cut Pro 7: un fișier `.xml` sau un ZIP Lolly cu XML și media. [Schimb XML cu Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO și Final Cut Pro X**: un fișier `.edl`, `.otio` sau `.fcpxml` (de la 1.8 la 1.11). [Schimb EDL, OpenTimelineIO și FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: un șablon de imagine V5 ca `.json`. [Șabloane Bannerbear](#bannerbear-templates)

Pentru fișierele de cronologie, alege **Înlocuiește planșa**. Clipurile se deschid în cronologie, iar raportul de import arată ce nu s-a aplicat. [Formate](/info/formats.html#bringing-files-in) are toate celelalte fișiere pe care le deschide Lolly.
:::

Nu ai un fișier la îndemână? Deschide unul dintre aceste designuri.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Ce se întâmplă cu straturile

- **Textul** rămâne text, cu dimensiunea, grosimea, alinierea și culorile lui.
- **Dreptunghiurile, cercurile și pastilele** rămân forme, cu umplerea, opacitatea și rotirea lor.
- **Imaginile** ajung în **Imaginile mele** pe dispozitivul tău.
- **Grafica complexă**, cu gradiente sau amestecuri, devine o imagine care își păstrează aspectul.

Compară rezultatul cu originalul înainte să-l partajezi. Textul decupat, fonturile lipsă și culorile CMYK pot arăta diferit.

<!--i:eti-palette-->
## Fonturile și culorile în sistemul tău de design

Un font pe care nu îl ai este înlocuit cu unul din sistemul tău de design. O notificare arată fiecare schimbare și are butonul **Adaugă fonturile brandului**. Ca să păstrezi fontul companiei tale, adaugă-l în zona **Tipografie** din [Lolly Design System Setup](/info/brand-studio.html) înainte de import. Culorile importate rămân cum sunt până alegi altele din paleta ta.

<!--i:eti-info-->
## Note pentru fiecare aplicație

::: details Machetele Penpot: păstrate sau fixate
Un fișier `.penpot` își păstrează machetele flex și grid, grupurile imbricate, paginile cu nume, opacitatea și modurile de amestecare. [Aranjarea în Lolly Design](/info/design-layout.html) explică controalele. Un grup cu mască, umbră sau estompare devine imagine acolo unde aspectul poate fi păstrat, iar o combinație neacceptată arată o eroare.

Exportul ZIP mai vechi din Penpot are fiecare pagină ca SVG, așa că fiecare strat are o poziție fixă. Mesajul de după import spune câte machete au devenit fixe. O singură planșă exportată ca SVG se importă la fel, fără mesaj.
:::

::: details Fișiere InDesign
**Importul `.indd` și `.indt` este o versiune preliminară.** Spațierea, stilurile și efectele pot fi diferite față de InDesign, iar raportul de import arată avertismentele. Când rezultatul contează, exportă un fișier `.idml` din InDesign (*File → Export → InDesign Markup*) și importă acel fișier.

Lolly convertește fișierul pe dispozitivul tău, fără InDesign. Se deschid fișiere din InDesign 2.0 și mai noi, de până la 100 MB în aplicație și 128 MB într-un terminal. Poți opri conversia.

- **Se păstrează:** stilurile de paragraf și de caracter, elementele din paginile master, tabelele, listele, umplerile, contururile, colțurile rotunjite, opacitatea și modurile de amestecare.
- **Se aproximează:** textul aliniat la ambele margini devine aliniat la stânga. Un cadru cu mai multe dimensiuni sau fonturi le folosește pe cele mai frecvente. Un gradient își folosește prima culoare. Textul care trece prin mai multe cadre ajunge tot în primul. Celulele îmbinate își pierd marginile interioare, iar formele de colț altele decât cele rotunjite se desenează rotunjite.
- **Se omit:** spațiul înainte și după paragrafe, indentările, majusculele integrale, capitalele mici, exponenții, indicii, scalarea orizontală, înclinarea, ocolirea textului, umbrele, alte efecte, alinierea verticală într-un cadru, stilurile de tabel și obiectele ancorate în text. Raportul le numără pe fiecare.
- **Fotografie lipsă:** selectează-i numele în Navigator, alege **Stabilește imaginea** în Inspector și încarcă originalul.

Într-un terminal, `lolly adobe indd document.indd --output=document.idml` convertește un fișier, iar `lolly adobe idml document.indd` afișează fiecare pagină dublă. Convertorul a fost scris pe baza unor fișiere-mostră. [Sursă și limitări](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Fișiere Photoshop
Lolly deschide documente RGB pe 8, 16 și 32 de biți, tonuri de gri, CMYK și Lab și le afișează pe 8 biți. Textul, efectele și obiectele inteligente pe care Lolly nu le poate citi devin imagini sau aproximări. Potrivirea cu Photoshop nu este verificată, deci compară rezultatul.

Într-un terminal, inspectează un fișier, păstrează o copie neatinsă sau fă un document Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Ultima comandă scrie fiecare strat de imagine ca PNG în `media`, astfel încât `lolly package design.json --asset-dir=media` poate face un fișier `.lolly`. Și [Lolly Darkroom](/info/darkroom.html) deschide straturi Photoshop și GIMP pentru corecția de culoare.
:::

::: details Fișiere Affinity
Fișierele din Affinity 1, 2 și 3 se deschid pe dispozitivul tău, fără Affinity.

- **Se păstrează:** planșele (sau paginile), grupurile și numele lor, opacitatea, modurile obișnuite de amestecare, dreptunghiurile, curbele cu puncte editabile, umplerile uniforme și cu gradient, contururile, umbrele, stilurile de text, tabelele și imaginile.
- **Se omit sau se aproximează:** relieful, estomparea, strălucirea și alte efecte, ajustările, filtrele live, măștile, paginile master, contururile din interiorul sau din exteriorul unei curbe și profilul de culoare al imaginilor CMYK. Raportul de import le arată pe fiecare, cu numărul lor.
- **Textul** se reașază, deci rândurile se pot rupe în alt loc. Un font lipsă este înlocuit cu cel mai apropiat.

Affinity nu publică formatul fișierelor sale. Cititorul a fost scris cu ajutorul AI, după o descriere publică, și nu a fost verificat în Affinity. Dacă straturile nu pot fi citite, fișierul se deschide ca o singură imagine, cu o notă. Când rezultatul contează, exportă un SVG sau un PDF din Affinity.

Un fișier poate avea până la 96 MB, cu 32 de milioane de pixeli decodați. Bibliotecile de resurse, pensulele și stilurile nu se deschid. Într-un terminal, `lolly affinity file.afdesign` afișează detaliile, `--preview=preview.png` scrie previzualizarea, iar `--output=design.json` scrie straturile. [Sursă și proveniență](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Desene DXF și planuri de etaj
Se deschid fișiere ASCII și binare salvate de AutoCAD R12 până la 2018. Fiecare strat DXF devine un grup, iar fiecare text devine o casetă de text. Desenul este scalat la aproximativ 2.400 de pixeli pe latura lungă. Raportul de import dă scara reală ca „one pixel is N mm”. Un fișier fără unități se citește în milimetri.

- **Se omit și se numără în raport:** referințele externe (XREF), machetele din spațiul hârtie, ferestrele de vizualizare, straturile dezactivate sau înghețate, hașurile, solidele, liniile de indicație și imaginile. Deschide o referință externă ca fișier separat.
- **Fonturi:** Lolly nu poate desena fonturi SHX, deci acel text folosește fontul implicit.
- **Limite:** 32 MB, 2 milioane de coduri de grup, 250.000 de entități, 10.000 de blocuri și 2.000 de straturi Lolly Design. Blocurile se extind pe cel mult opt niveluri.

Într-un terminal, `lolly dxf plan.dxf` afișează raportul. `--output=plan.svg` scrie o previzualizare, `--output=plan.json` scrie chenarele, iar `--layers=WALLS,DOORS` păstrează doar acele straturi.
:::

::: details Șabloane Bannerbear
Descarcă JSON-ul șablonului V5 sau lasă [`lw render-api inventory`](/info/work-move-from-render-api.html) să păstreze o copie a fiecăruia. Deschide fișierul aici sau rulează `lolly import template.json`.

- **Se păstrează:** textul, dreptunghiurile, cercurile și cadrele de imagine, cu poziția, dimensiunea, rotirea și opacitatea lor. Numele straturilor devin ID-uri, deci cererile vechi pot folosi aceleași nume.
- **Se aproximează:** o formă SVG devine un chenar simplu, pregătit pentru grafică.
- **Se enumeră și se omit:** imaginile și fonturile apar în listă, dar nu se descarcă. Codurile QR, codurile de bare, evaluările, Lottie, undele audio, fundalurile animate, grupurile, straturile ascunse și cele fără un chenar fix sunt omise.

Acest import a fost construit după documentația publică Bannerbear și nu a fost rulat cu un cont real. Compară rezultatul cu previzualizarea șablonului. Bannerbear V2 și Placid oferă doar numele câmpurilor și o previzualizare, deci refă acele șabloane din ochi.
:::

<!--i:eti-film-->
## Fă din el un video

Alege **Ca scene cronometrate** sau trage fișierul peste galerie și alege **Creează un video din cadrele lui**. Fiecare cadru, planșă sau pagină devine un clip, în ordine. Scurtează clipurile, adaugă muzică sau o voce, apoi exportă MP4, WebM, GIF sau APNG. [Editorul de secvențe](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Mai departe

- [Partajează un design cu reguli](/info/create-a-tool.html): îi lași pe ceilalți să schimbe cuvintele și imaginile.
- [Coregrafie](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animă straturile unei pagini importate.
- [Fă multe versiuni](/info/batch.html#make-many-versions-of-one-design): câte un fișier gata pentru fiecare rând dintr-o foaie de calcul.
- [Exportă un fișier](/info/exporting.html#word-opendocument-and-indesign): tipar, web și InDesign IDML.
- [Tokenuri de design](/info/design-tokens.html): adu-ți culorile din Penpot sau Tokens Studio.

<!--i:eti-shield-check-->
## Limite și siguranță

- Un fișier poate avea până la 100 MB, iar un document Lolly Design până la 20.000 de straturi și 256 de pagini.
- Grafica SVG se oprește la 2.000 de elemente. Lolly arată un avertisment și omite restul.
- Lolly elimină scripturile, handlerele de evenimente și obiectele străine din fiecare SVG, deci niciun cod din fișier nu rulează.
