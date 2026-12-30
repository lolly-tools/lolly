# Fonturi de rezervă

Când fonturile unui sistem de design nu pot desena o literă, Lolly o desenează cu un font Noto deschis, astfel încât exportul să păstreze litera ca un contur vectorial în loc de imagine. Fonturile Lolly Demo, Outfit pentru titluri și SUSE pentru text, nu au litere chirilice, grecești, arabe, ebraice, devanagari, bengaleze, thailandeze, chinezești, japoneze sau coreene.

Fonturile sistemului de design au întotdeauna prioritate, în ordinea listată. Outfit nu are litere vietnameze, deci un titlu în vietnameză le ia din SUSE, următorul font din lista Lolly Demo. Un font de rezervă desenează doar caracterele pe care niciunul dintre acele fonturi nu le poate desena. Un font de brand păstrează fiecare literă, cifră și semn pe care le are, inclusiv caractere chinezești, chiar și într-un cuvânt din alt sistem de scriere.

<!--i:eti-package-->
## Ce este inclus

Cincisprezece fonturi, toate din Google Fonts, la un commit fixat. Fiecare fișier este afișat cu dimensiunea descărcării.

| Sistem de scriere | Font | Versiune | Descărcare |
|---|---|---|---|
| Arab, inclusiv litere urdu și persane | Noto Sans Arabic | 2.012 | 211 KB |
| Ebraic | Noto Sans Hebrew | 3.001 | 37 KB |
| Devanagari (hindi, marathi, nepaleză) | Noto Sans Devanagari | 2.007 | 151 KB |
| Bengalez | Noto Sans Bengali | 3.011 | 139 KB |
| Thailandez | Noto Sans Thai | 2.002 | 62 KB |
| Chirilic | Noto Sans, litere chirilice | 2.015 | 115 KB, cursiv 132 KB |
| Grec | Noto Sans, litere grecești | 2.015 | 77 KB, cursiv 83 KB |
| Latin, inclusiv litere vietnameze și alte litere cu accent | Noto Sans, litere latine | 2.015 | 316 KB, cursiv 350 KB |
| Chineză simplificată, caracterele GB 2312 | Noto Sans SC | 2.004 | 2.0 MB |
| Chineză tradițională, caracterele Big5 | Noto Sans TC | 2.004 | 3.8 MB |
| Japonez, caracterele Shift_JIS | Noto Sans JP | 2.004 | 2.2 MB |
| Coreean, fiecare silabă Hangul și caracterele KS X 1001 | Noto Sans KR | 2.004 | 2.5 MB |

Fiecare font păstrează toate grosimile de pe axa sa de grosime, deci un titlu aldin în chineză, japoneză sau coreeană este aldin. Fonturile Noto Sans au axa de lățime fixată la normal, ceea ce înjumătățește fiecare fișier. Fonturile chinezești, japoneze și coreene nu au axă de lățime. Noto Sans este împărțit după sistemul de scriere, deci un cuvânt chirilic descarcă doar literele chirilice. Contururile rămân neschimbate față de sursa originală.

::: details Unde sunt fonturile și cum sunt construite
Fonturile sunt într-un singur folder comun, `community/fallback-fonts`, servit fiecărui sistem de design de la `/catalog/packs/fallback-fonts/`, la fel ca seturile de emoji. `scripts/import-fallback-fonts.ts` construiește fișierele din fonturile originale fixate în `scripts/data/fallback-fonts.json`, verifică fiecare fișier original față de SHA-256 înregistrat și scrie textele licențelor lângă fonturi.
:::

<!--i:eti-globe-->
## Chineză, japoneză și coreeană

Un font chinezesc, japonez sau coreean integral are între 9.6 MB și 17.8 MB. Fiecare este redus la setul său național de caractere, plus punctuația, kana, formele cu lățime completă și simbolurile din textul curent:

- Chineză simplificată: GB 2312, cele 6.763 de hanzi uzuale și simbolurile sale, 7.522 de caractere în total.
- Chineză tradițională: Big5, cele 13.053 de hanzi și simbolurile sale, 13.629 de caractere în total. Hong Kong Supplementary Character Set nu este inclus.
- Japoneză: Shift_JIS așa cum îl citesc Windows și webul, adică JIS X 0208 cu adăugirile NEC și IBM necesare unor nume precum 髙 și 﨑, toate caracterele kana și katakana cu jumătate de lățime, 7.432 de caractere în total.
- Coreeană: toate cele 11.172 de silabe Hangul și KS X 1001, cu cele 4.888 de hanja ale sale, 17.082 de caractere în total.

Aceste patru fonturi omit literele latine, grecești și chirilice, pe care le desenează fonturile sistemului de design și fonturile de mai sus. Seturile provin din fișierele de index ale Encoding Standard, la un commit fixat, deci o reconstruire produce aceleași fișiere.

Chineza, japoneza și coreeana au majoritatea caracterelor în comun, dar desenează multe dintre ele diferit. 直, de exemplu, se scrie într-un fel în chineză și în altul în japoneză. Un segment de text își ia toate caracterele comune dintr-un singur font dintre acestea, niciodată din două. Lolly alege acel font în această ordine:

1. Limba segmentului, din `lang` al elementului lui sau al celui mai apropiat element care îl înconjoară în document. O stabilește setarea de limbă a unui instrument, precum Language din certificat. Limba interfeței Lolly și limba sistemului de design nu contează, deci un document se exportă la fel pentru toți.
2. Sistemul de scriere al segmentului: kana înseamnă japoneză, iar Hangul înseamnă coreeană. Când segmentul nu are niciunul, Lolly citește documentul, deci un titlu doar cu kanji dintr-un document japonez se desenează în japoneză. Un document cu kana și Hangul nu stabilește nimic la acest pas.
3. Un caracter pe care îl folosește doar chineza tradițională, precum 體 sau 說, aflat în segment sau, dacă nu, în document, înseamnă chineză tradițională, în afară de cazul în care același text are și unul folosit doar de chineza simplificată.
4. În rest, chineză simplificată.

Un caracter care lipsește din fontul ales nu este luat niciodată din unul dintre celelalte trei. Rămâne o imagine. Caracterele kana sau Hangul care lipsesc din fontul ales, precum cuvinte coreene într-o linie marcată ca japoneză, pot proveni totuși din fontul japonez sau coreean, dar doar când acel font nu ar desena niciun caracter comun al liniei.

Pe pagină, o pânză cu două dintre aceste limbi are ambele fonturi în listă, iar browserul desenează caracterele comune cu primul. Exportul desenează fiecare segment cu fontul lui.

<!--i:eti-download-->
## Când se descarcă un font

Nu se descarcă nimic până când un document nu are un caracter pe care niciun font din sistemul lui de design nu îl poate desena. Un simbol dintr-un rând în engleză, precum ★ sau ※, nu descarcă niciodată un font chinezesc, japonez sau coreean.

Prima dată când un document are nevoie de un font de rezervă, Lolly descarcă doar acel font și îl păstrează pe dispozitivul tău. Un document japonez descarcă doar fontul japonez, de 2.2 MB, iar unul în chineză tradițională descarcă fontul tradițional de 3.8 MB. De atunci, sistemul de scriere se desenează offline, iar fontul rămâne când catalogul este curățat. Fontul este păstrat cu fișierele catalogului, niciodată printre fonturile încărcate de tine, și nu apare în lista de fonturi a brandului tău.

Linia de comandă, aplicația de terminal și serverul MCP citesc aceleași fișiere de pe disc, deci nu au nevoie de descărcare.

<!--i:eti-eye-->
## Pe pagină și în export

Pagina folosește același font de rezervă ca exportul, deci un rând cu astfel de litere are aceeași lățime în ambele. Doar pe acea pânză, Lolly adaugă fontul de rezervă după fonturile sistemului de design și înaintea oricărui font de sistem. Un instrument care își setează propria listă de fonturi, în stiluri sau pe elemente, primește fontul de rezervă în același loc. O pânză pe care o acoperă sistemul de design își păstrează lista de fonturi neschimbată.

Pagina lasă o listă de fonturi neschimbată când începe cu un font de sistem, precum `system-ui` sau Helvetica, deoarece exportul desenează acel text cu fonturile sistemului de design, iar pagina nu.

Într-un PDF, cuvintele devin contururi în fontul de rezervă la orice setare de text, pentru că textul editabil din PDF nu poate arăta un sistem de scriere care lipsește din fontul încorporat. În SVG, EMF, EPS, DXF și WMF devin contururi de fiecare dată când textul este transformat în contururi. Când textul rămâne text, îl desenează fonturile cititorului. Când un font de rezervă a desenat o parte din export, panoul de export arată o notă precum:

> Textul japonez este desenat cu Noto Sans JP, deoarece fonturile acestui sistem de design nu au acele litere.

Linia de comandă afișează aceeași propoziție ca notă.

<!--i:eti-image-->
## Ce rămâne o imagine

Un caracter din afara celor patru seturi naționale, precum 𠮷 sau un caracter suplimentar pentru Hong Kong, nu are font de rezervă. Într-un PDF, rândul cu un astfel de text intră ca imagine de 300 dpi, iar panoul de export arată sistemele de scriere. Într-un SVG, segmentul rămâne text, pe care îl desenează fonturile cititorului.

::: details În exporturile EPS, WMF și EMF
Un EPS, un WMF sau un EMF cu **Outline fonts** activat nu are text live la care să recurgă, deci segmentul intră tot ca imagine la 300 dpi. Imaginea aplică culoarea textului doar acolo unde sunt literele, astfel încât fundalul să se vadă prin ea. Panoul de export listează sistemele de scriere. O imagine este desenată doar drept, deci un segment rotit sau înclinat oprește exportul cu un mesaj care citează segmentul. Într-un WMF sau EMF, imaginea este o pereche de operații bitmap, o mască și o aplicare de culoare. Microsoft Office și LibreOffice le desenează așa cum trebuie. O aplicație care le ignoră, precum Inkscape, arată cuvintele pe o casetă albă.

Un EMF cu **Fonturi contur** dezactivat păstrează un astfel de segment ca text, pe care îl desenează fonturile cititorului. Excepția este un segment pe care textul EMF nu îl poate reproduce, precum textul cu spațiere între litere. Lolly transformă acel segment în contururi, deci un segment pe care nu îl poate desena niciun font intră și acolo ca imagine.
:::

::: warning Un export DXF se oprește la textul pe care niciun font nu îl poate desena
Un DXF ajunge la mașini de tăiat și software CAD, care au nevoie de contururi, deci un segment pe care niciun font nu îl poate desena oprește un export DXF. Mesajul citează segmentul și indică sistemul său de scriere. Adaugă un font cu acele litere sau exportă SVG ori PDF.
:::

<!--i:eti-checklist-->
## Verificarea înainte de export

Cardul **Before you export** din Lolly Design și verificările `render` ale `lolly check` raportează textul pe care niciun font nu îl poate desena. Iau în calcul fonturile de rezervă la fel ca un export, din aceleași liste de caractere pentru fiecare font, deci textul desenat de un font de rezervă nu este raportat. Un sistem de scriere fără font de rezervă, precum tamil, și un caracter chinezesc, japonez sau coreean din afara seturilor naționale sunt în continuare raportate, deoarece exportul le desenează ca imagine sau ca text live, iar un export DXF se oprește la ele. Verificarea citește acele liste din catalog și nu descarcă niciun font.

<!--i:eti-stamp-->
## Licențe și atribuiri

Toate fonturile de rezervă sunt sub SIL Open Font License 1.1. Fiecare intrare din catalog înregistrează licența cu un hash al textului ei, deci regulile din [Drepturi creative și credite](/info/creative-rights.html) citesc licența ca pe cea a oricărui alt font. Textele licențelor sunt lângă fonturi. Fișierele Noto Sans nu au un Reserved Font Name. Fonturile pentru chineză, japoneză și coreeană sunt ale Adobe și rezervă numele Source. Fișierele reduse își păstrează numele Noto, care nu folosesc acel nume.

Termenii licenței nu se aplică documentelor făcute cu aceste fonturi. Un export conține doar contururile literelor pe care le folosește, la fel ca la fonturile sistemului de design. Pentru un font de rezervă, Lolly nu adaugă niciun program de font, nicio linie de credit și nicio intrare nouă în Content Credentials.
