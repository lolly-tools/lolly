# Design incluziv

Poți reduce mișcarea, crește contrastul, mări textul, ascunde previzualizările colorate și folosi Lolly în peste 25 de limbi. Aceste setări schimbă aplicația și îți lasă exporturile așa cum sunt.

*Ultima actualizare: 30 decembrie 2026*

> **Crezul nostru.** O comunitate open source ne cuprinde pe toți. Un software pe care
> oricine îl poate citi, rula și modifica își merită deschiderea abia când oricine îl
> poate folosi cu adevărat, orice ar vedea, auzi, procesa, vorbi sau crede. De aceea,
> pentru noi, adaptarea este o formă de sărbătoare, niciodată un compromis: o preferință
> care face Lolly mai calm, mai vioi, mai mare sau mai familiar pentru cineva nu este o
> versiune știrbită a produsului. Este chiar produsul, care îl întâmpină pe încă unul
> dintre noi acolo unde se află.

::: cards
- <!--i:eti-sliders--> **[Patru comutatoare, un singur card](#accessibility-settings)** Reduce motion, High contrast, Large text și Hide colourful previews. Fiecare este oprit până îl pornești tu și niciunul nu ajunge la pânză sau la exporturi.
- <!--i:eti-volume--> **[Mai calm sau mai bogat](#turning-it-down-turning-it-up)** Temperează interfața sau dă drumul la sunet și muzică. Fiecare strat are propriul comutator.
- <!--i:eti-globe--> **[Limba ta](#your-language)** Peste 25 de limbi, aspect de la dreapta la stânga și fiecare limbă scrisă cu alfabetul ei.
:::

<!--i:eti-pen-tool-->
## Munca ta rămâne a ta

Lolly este un instrument creativ: oamenii vin aici să facă lucruri care îi reprezintă. De aici vine regula pentru toate adaptările de mai jos: **când ajustezi aplicația, munca ta nu se schimbă niciodată**.

Preferințele de accesibilitate schimbă stilul interfeței Lolly: meniuri, carduri, navigare și text. Sunt construite să nu ajungă niciodată în pânza instrumentului sau în etapele de export, iar testele automate opresc compilarea dacă stilurile unei preferințe ajung în vreuna dintre ele.

<!--i:eti-sliders-->
## Setări de accesibilitate

Lolly urmează semnalele platformei, precum modul întunecat al sistemului și preferința pentru mișcare redusă. Câmpurile de formular urmează și modurile de contrast crescut și de culori forțate ale sistemului, iar aplicația pentru iPhone și iPad urmează dimensiunea textului din sistem. Pe lângă acestea, Lolly are patru preferințe opționale proprii, pe un singur card din **Setări**:

- <!--i:pause--> **Reduce motion** oprește tranzițiile, glisările și efectele animate din aplicație. Nu trece niciodată peste setarea de mișcare redusă a sistemului de operare: ajunge oricare dintre ele ca să calmeze aplicația, iar dacă oprești comutatorul Lolly, alegerea revine la setarea sistemului. Cu el activ, glisarea în modul de prezentare schimbă în continuare diapozitivul, fără ca acesta să-ți urmeze degetul. Exporturile animate se mișcă exact cum au fost gândite.
- <!--i:sunburst--> **High contrast** întărește marginile, textul și contururile de focalizare din jurul muncii tale. Cuvintele desenate în culoarea principală a sistemului tău de design ajung la APCA Lc 75, iar conturul de focalizare al tastaturii crește la 3px, cu o bandă de culoarea paginii de fiecare parte. Culorile brandului și pânza rămân exact cum le-ai setat.
- <!--i:font--> **Large text** mărește textul și pictogramele aplicației cu o cincime, iar rândul de sus și controalele standard cresc odată cu ele. Și documentația îl urmează, în aplicație și la lolly.tools/info. Pe un iPhone sau iPad cu text mai mare setat în sistem, se aplică valoarea mai mare dintre cele două.
- <!--i:eyeoff--> **Hide colourful previews** înlocuiește imaginile de previzualizare din galerie cu carduri calme, cu pictogramă și text, și estompează miniaturile proiectelor, cu jumătate din culoare și contrast, ca să le recunoști fără zgomotul de culori. Culorile revin imediat ce intri într-un instrument, deci imaginile intense apar doar acolo unde ai ales să lucrezi.

![Cardul Accesibilitate din Setări: patru comutatoare simple - Reduce motion, Hide colourful previews, High contrast și Large text - fiecare cu un indiciu, apoi alegerea Mâna dominantă, dreapta sau stânga, și comutatorul Sunet cu glisorul Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Ce ține pe loc Reduce motion
Cu Reduce motion, fie că vine din sistem, fie din comutatorul Lolly:

- salutul de la prima vizită arată acadeaua gata desenată, nu cum se desenează;
- marca Lolly stă pe loc cât citește un fișier sau aplică un aspect, iar animalele desenate în linie din ecranele goale nu se mișcă;
- copertele animate din galerie rămân pe un cadru fix, iar pe telefon Cover Flow nu mai vibrează scurt când copertele trec prin centru;
- cifrele de zoom din Design se schimbă dintr-odată, fără să se rostogolească;
- vizualizatorul din playerul Neurospicy nu pornește, iar indicatoarele lui de nivel stau pe zero;
- butonul de amestecare din generatorul de muzică nu se mai rotește;
- Jelly effects și Wobbly windows, când le activezi, urmează aceeași setare;
- paginile de documentație citesc același comutator.
:::

Pe același card este **Mâna dominantă**. Pe un pliabil, pe un iPhone Duo sau pe un ecran tactil aproape pătrat, unde Lolly arată un instrument în două panouri, controalele stau pe partea opusă mâinii cu care desenezi ([Pliabile și iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Le poți seta chiar acum: [deschide setările de accesibilitate](/#/settings?focus=a11y-section). În Setări, Accesibilitate are propria intrare în lista laterală, iar căutarea din aplicație găsește fiecare comutator după cuvintele la care te gândești, precum mișcare, contrast sau text mai mare. Astfel, și cine abia poate citi pagina așa cum este găsește comutatoarele.

Dincolo de preferințe, aplicația este construită să meargă cu tastatura și cu un cititor de ecran:

- **Nume și stări.** Controalele au nume accesibile și stări de apăsare, iar modificările sunt anunțate cititoarelor de ecran.
- **Trasee din tastatură.** Un link **Skip to content** mută focalizarea la conținutul paginii. Suprapunerile se închid cu Escape, instrumentele de desen răspund la o singură tastă, tastele cu săgeți mută puțin ce ai selectat, iar focalizarea tastaturii este vizibilă, și mai clar la contrast ridicat.
- **Cover Flow.** Când miști Cover Flow din galerie, cititorul de ecran anunță instrumentul din centru și poziția lui, precum „Chart, 2 din 6”, după ce copertele se opresc.
- **Salutul de la prima vizită.** Este un card mic într-un colț al galeriei, nu un dialog, deci nu preia focalizarea: tastatura ajunge la acțiunea lui în ordinea de citire, iar Escape îl închide.
- **Deschiderea unui document salvat.** Instrumentul este anunțat abia când editorul acceptă date, deci nu se pierde nimic din ce scrii imediat după aceea. Cardul de deschidere pune focalizarea pe titlu, deci un Spațiu sau un Enter apăsat din greșeală nu poate anula deschiderea.
- **Cadrane pe telefon.** Cadranele tip riglă pe care Lolly Darkroom le arată pe telefon sunt glisoare standard pentru tehnologiile de asistare și răspund la tastele cu săgeți, Page Up, Page Down, Home și End.
- **Accente lizibile.** Cuvintele și pictogramele pe care aplicația le desenează în culoarea principală a sistemului tău de design folosesc o nuanță cu un contrast de cel puțin 4,5:1 pe suprafețele aplicației.

<!--i:eti-volume-->
## Mai calm sau mai intens

Persoanele neurodivergente nu sunt un singur public cu o singură nevoie. Același creier care este copleșit într-o zi grea de un perete de miniaturi colorate poate căuta stimuli puternici în altă zi. De aceea Lolly se adaptează în ambele direcții, mereu la alegerea ta:

- <!--i:moon--> **Mai calm.** Reduce motion și Hide colourful previews readuc interfața la pictograme, text și o singură culoare de accent. Navigarea este calmă pentru persoanele cu ADHD, autiste sau dislexice, cărora le e greu să parcurgă imagini dense și variate. Nimic din ce ai nevoie (favorite, fixare, acțiuni) nu dispare în varianta mai calmă.
- <!--i:neurobeat--> **Mai intens.** Neurospicy Mode este un strat senzorial voit, cu muzică pentru concentrare pe care Lolly o compune pe măsură ce cântă, un mixer de atmosferă cu fundaluri ambientale reglabile separat, un vizualizator și efecte sonore ale interfeței, pentru cei care se concentrează cel mai bine cu mulți stimuli. Este oprit implicit și nu pornește niciodată fără să ceri tu.
- <!--i:sliders--> **Sunetul are o formă.** Unii suportă greu sunetele umede, cu bule, iar alții ticurile și zgârieturile, așa că un glisor de sub comutatorul Sunet mută toate sunetele interfeței între cele două: picături rotunde și bas la capătul Bouba, ticuri seci și metal la capătul Kiki, clopoței între ele. Fiecare capăt lasă deoparte din ce este făcut celălalt, iar niciun sunet al interfeței nu folosește o voce.
- <!--i:sliders--> **Sunetul se poate separa.** Fiecare strat sonor are propriul comutator, deci „imagini calme, sunet bogat” și invers sunt ambele posibile.

![Un card de utilitar pe un ecran cât un telefon: o casetă calmă, cu pictogramă și text, care își păstrează acțiunile de favorit, fixare și informații](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Playerul Neurospicy fixat peste aplicație: titlul piesei și controalele de redare cu butonul de volum, un volum separat Effects și mixerul Atmosphere cu Wind, Birdsong și Crickets date mai tare](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Vizualizatorul deschis peste aplicație, care pictează muzica într-un câmp în mișcare, cu propriile controale de redare și volum](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Limba ta

- <!--i:globe--> Interfața și documentația Lolly sunt traduse în peste 25 de limbi și **alegem limbile după câți oameni le vorbesc**, nu după venitul pe piață: hindi, bengali, urdu și indoneziana au venit în aceleași valuri cu franceza și germana.
- <!--i:convert--> Scrierile de la dreapta la stânga, precum araba, au un aspect complet de la dreapta la stânga.
- <!--i:layers--> Limbile sunt distincte, nu interschimbabile. Indoneziana și malaeza sunt cataloage separate, chineza tradițională și cea simplificată sunt cataloage separate, iar atributul de limbă este setat înainte de prima afișare, ca să se redea corect caracterele Han și scrierile de rezervă pentru limba ta, nu pentru una asemănătoare.
- <!--i:checklist--> Meniul de limbi arată fiecare limbă cu numele și scrierea ei și poate fi ordonat după numărul de vorbitori, deci nu ai nevoie să știi cum se numește limba ta în engleză. Când limba browserului diferă de cea din Lolly, și salutul de la prima vizită îți propune să alegi limba.

Textul nou ajunge în celelalte limbi la următoarea rundă de traducere. Ce s-a adăugat de la ultima rundă rămâne în engleză până atunci.

![Setările de aspect în arabă, pe un ecran cât un telefon: o machetă gândită de la dreapta la stânga, nu una oglindită la final](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Incluziune culturală

- <!--i:palette--> lolly.tools se deschide în [Lolly Demo](/info/lolly-demo.html), sistemul de design demonstrativ al aplicației, iar Lolly Starter, neutru, este la un comutator distanță. Lolly există ca identitatea, paleta și fontul tău să le înlocuiască pe ale noastre în câteva minute.
- <!--i:pentool--> Fonturile încărcate și cele Google sunt așezate corect în toate scrierile, deci numele, diacriticele și textul nelatin se exportă ca forme desenate corect, nu ca pătrate goale sau înlocuiri. Scrierile pentru care Lolly nu are încă un font, precum tamila, etiopiana sau siriaca, intră într-un PDF, EPS sau WMF ca imagine a cuvintelor; [notele versiunii 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) enumeră cazurile.
- <!--i:sparkle--> Emoji din textul tău se desenează dintr-un set pe care îl alegi, nu din cel pe care se întâmplă să-l aibă dispozitivul, iar fiecare set are propriul credit. Când un tratament de brand le recolorează, nuanțele de piele, steagurile și simbolurile personalizate își păstrează implicit culorile.
- <!--i:people--> Textele evită expresiile și referințele legate de o singură cultură, care se traduc greu, iar traducătorii primesc șiruri fără fragmente de marcaj.

<!--i:eti-monitor-->
## De ce are nevoie Lolly ca să ruleze

Aplicația web are nevoie de WebGPU ca să pornească: un browser care poate crea un adaptor și un dispozitiv WebGPU, prin HTTPS. Asta lasă pe dinafară unele dispozitive și browsere mai vechi, iar Lolly explică cerința înainte să deschidă un instrument. Notificarea arată browserele care merg, iar [Medii acceptate](/info/supported-environments.html) arată ce s-a verificat.

<!--i:eti-shield-check-->
## Angajamente etice

- <!--i:lock--> **Confidențialitate din construcție.** Munca ta rămâne pe dispozitiv, codul nu are urmăritori sau analize de trafic, iar puținele contacte cu rețeaua sunt enumerate în [Politica de confidențialitate](/info/privacy.html). Preferințele de accesibilitate și de limbă se păstrează pe dispozitivul tău și se copiază doar într-un backup sau într-o copie Sync pe care o faci tu: dizabilitatea sau limba unei persoane nu este niciodată telemetrie. Aplicația ia totuși traducerea pentru limba ta de la propria adresă, ca pe orice altă parte a ei.
- <!--i:server--> **Serverele organizațiilor sunt separate.** Un server Lolly Work, pe care o organizație îl rulează pentru membrii ei, poate stoca evenimente de utilizare formate din etichete precum ID-ul unui instrument, la un nivel stabilit de organizație, de la un client pe care îl conectează organizația. Aplicațiile Lolly nu îi trimit astăzi niciunul, iar evenimentele nu includ niciodată setări de accesibilitate sau de limbă; vezi [Telemetrie și tablouri de bord](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Proveniență.** Exporturile pot avea Content Credentials, iar conținutul generat de AI este etichetat ca atare. Publicul merită să știe cum a fost făcut un material, iar creatorii merită instrumente care pot dovedi că munca lor este a lor. Vezi [Poziția noastră privind AI](/info/ai-stance.html).
- <!--i:check--> **Fără trucuri de design.** Preferințele sunt comutatoare simple, oprite până le alegi tu, iar convențiile platformei (derularea nativă, scurtăturile browserului, dialogurile standard) sunt respectate.
- <!--i:convert--> **Bun pentru munca tuturor.** Aceleași calități care fac un instrument utilizabil într-o zi grea îl fac mai rapid în toate celelalte. Instrumentele construite pe reguli nu îți consumă aproape deloc atenția cu alegeri pe care ar fi trebuit să le facă un șablon, iar randarea pe dispozitiv te ține la lucru și cu o conexiune slabă sau pe un computer cu restricții. [Cum se compară Lolly](/info/positioning.html) prezintă argumentele pe larg.

<!--i:eti-flask-->
## Testele ne țin de cuvânt

Designul incluziv este aici o politică susținută de teste. Motorul, shell-urile și instrumentele comunității sunt publice, deci fiecare afirmație de pe această pagină se poate verifica în cod, iar testele opresc compilarea când una nu mai este adevărată:

- fiecare atribut de accesibilitate doar adaugă ceva, deci cu totul oprit experiența obișnuită rămâne neschimbată;
- stilurile niciunei preferințe nu ajung la pânza instrumentului sau la etapele de export;
- cele două copii ale fiecărei preferințe din aplicație rămân sincronizate.

Când o adaptare intră în conflict cu o funcție, regândim funcția. Când o setare de ascundere a previzualizărilor ascundea și acțiunile de pe cardurile utilitarelor, soluția a fost să păstrăm acțiunile.

Dacă ceva din Lolly te exclude, fie că e o limbă lipsă, un moment copleșitor sau o presupunere pe care am strecurat-o fără să ne dăm seama, este o eroare a noastră. Scrie-ne: [fitzy@suse.com](mailto:fitzy@suse.com).
