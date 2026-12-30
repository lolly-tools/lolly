# Transfer de date: arhiva `lolly-backup`

O arhivă de backup mută biblioteca personală pe care Lolly o păstrează pe dispozitiv: export-o dintr-o instalare, transferă fișierul (USB, AirDrop, email către tine sau o partajare în rețea) și import-o în alta. Exportul și importul nu au nevoie de server, iar destinația poate fi offline.

Aceasta este specificația formatului pentru cei care construiesc interfețe gazdă, instrumente sau scripturi pentru copii de rezervă. Pentru a-ți muta propria muncă, citește [Mută-ți munca pe alt dispozitiv](/info/find-your-work.html#move-your-work-to-another-device).

![Cele două butoane care mută o instalare întreagă: Export my data scrie un singur zip, Import data îl citește înapoi](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dstorage-section&width=1440&height=1800&dpi=192&waitMs=2400&css=.store-move%3Ediv%3Anth-of-type%282%29%2C.store-move%3Ep%3Alast-of-type%7Bdisplay%3Anone%7D&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dmove%5D%3Esummary&walker=1&format=svg&cropSelector=%5Bdata-store-group%3Dmove%5D&dark=1&filename=pd-transfer-controls)

::: note Domeniu
Un pachet conține *date ale utilizatorului*, nu instrumente din catalog. Instrumentele și resursele din catalog se sincronizează separat și se presupune că există la destinație, cel mult la o versiune mai mare. Instrumentele făcute de un utilizator sunt în `profile.json`. Importul nu instalează și nu actualizează niciodată un instrument din catalog.
:::

<!--i:eti-badge-check-->
## Obiective

- <!--i:box--> **Un format, toate interfețele gazdă.** Aplicația web, aplicațiile desktop și mobile și interfețele gazdă viitoare folosesc aceeași structură externă și aceleași scheme ale componentelor. Componentele opționale depind de capabilitățile fiecărei interfețe gazdă, iar componentele neacceptate sunt raportate. Fiecare punte de capabilități furnizează adaptorul său de stocare.
- <!--i:shieldcheck--> **Rezistă la transfer.** O arhivă deteriorată sau trunchiată în timpul transferului eșuează la import cu o eroare și nu se restaurează niciodată pe jumătate.
- <!--i:clock--> **Rămâne utilizabilă după această versiune.** O aplicație mai veche importă componentele pe care le recunoaște dintr-o arhivă mai nouă. Un format incompatibil este refuzat fără probleme.
- <!--i:check--> **Combinare sigură.** Importul într-o instalare deja folosită nu șterge niciodată nimic din ce nu era în arhivă.

<!--i:eti-package-->
## Structura externă

O arhivă este un simplu `.zip`. Rămâne intactă prin orice mijloc de transfer, iar orice instrument de dezarhivare îi poate inspecta conținutul.

Descărcarea poartă numele proprietarului ei: `LollyTools-<First>-<Last>-<YYYY-MM-DD>-<n>.zip`, de exemplu `LollyTools-Ada-Lovelace-2026-06-26-1.zip`. Prenumele și numele de familie provin din profil și sunt omise când nu sunt setate: fără profil rezultă `LollyTools-2026-06-26-1.zip`, iar doar cu prenume rezultă `LollyTools-Ada-2026-06-26-1.zip`. Fiecare nume devine un token sigur pentru numele de fișiere (literele și cifrele Unicode sunt păstrate, spațiile și punctuația sunt eliminate, cel mult 32 de caractere). `<n>` este o secvență pentru fiecare zi și dispozitiv, deci exporturile repetate într-o zi nu intră în conflict și rămân în ordine. `backupFilename()` din `data-transfer.ts` construiește numele. Numele nu schimbă conținutul zipului.

| Cale | Obligatoriu | Conținut |
|---|---|---|
| `manifest.json` | da | Id-ul formatului, versiuni, numărători și integritatea fiecărei părți. Un cititor citește întâi acest fișier. |
| `profile.json` | când este setat | Înregistrarea `me` a utilizatorului: nume, contact, referința fotografiei de profil și opțiuni, plus foldere, Coș de gunoi, modele de proiect, șabloane și instrumente făcute de utilizator, favorite, instrumente ascunse, limbă și alegerea de emoji. Citit prin `host.profile`. |
| `sessions.json` | da | Fiecare sesiune salvată: slot, id-ul și versiunea instrumentului, etichetă, miniatură (URL de date) și toate datele introduse. Citit prin `host.state`. Pe dispozitiv, fiecare imagine este stocată o singură dată, după hash-ul octeților ei, iar backupul scrie același URL de date pe care îl scria o versiune mai veche, așa că o versiune mai veche îl restaurează neschimbat. |
| `assets.json` | da | Metadate pentru fiecare resursă încărcată (imagini, fonturi, tokenuri de brand, logouri, copii salvate ale descărcărilor), fiecare indicându-și octeții din `assets/blobs/`. |
| `assets/blobs/<n>.<ext>` | pentru fiecare resursă | Octeții bruți ai resursei, stocați necomprimat pentru că majoritatea sunt deja în formate comprimate. Extensia este doar orientativă; contează tipul MIME din `assets.json`. |
| `assets/blobs/<n>.c2pa` | când există | Content Credentials extrase, ca octeți binari exacți, la care trimite `_credentialFile` din înregistrarea resursei. Nu sunt chei de semnare ale dispozitivului. |
| `design-systems.json` | când există | Sistemele de design făcute sau adăugate în această instalare, ca `{ active, records }`. Vezi [Reguli de import](#import-rules). |
| `file-history.json` | opțional | Instantanee cu versiune ale resurselor, rapoarte ale operațiilor încheiate pe fișiere și manifeste complete de loturi, cu o versiune proprie. Furnizat de adaptorul intern de backup `fileHistory` al shell-ului. |
| `revision-history.json` | opțional, backupuri manuale | ID-uri de creare stabile, puncte de control păstrate, miniaturi și schițe continue de recuperare. Furnizat de `host.state.history.backup` unde este acceptat. |
| `file-history/versions/` | pentru fiecare instantaneu | Octeții anteriori ai resurselor și credențialele extrase, indiferent dacă resursa actuală mai există. |
| `file-history/results/` | pentru fiecare operație încheiată | Octeții exacți ai rezultatului. Niciun fișier original ales pentru conversie nu este păstrat sau inclus. |
| `prefs.json` | da | Preferințele locale ale utilizatorului: `theme`, `sidebarWidth` și contorul de activitate `ct-metrics`. |
| `lolly.txt` | da | Un rezumat lizibil al pachetului (numărători, profil, numele fișierului) pentru cine deschide zipul fără Lolly. Regenerat la fiecare export și recunoscut la import, deci nu se numără niciodată ca parte omisă. Este scris după harta de integritate, așa că harta nu acoperă acest fișier. |

::: details Cum scrie exportul zipul
Exportul scrie zipul componentă cu componentă (`shells/web/src/lib/zip-stream.ts`). Fișierele încărcate, rezultatele salvate și versiunile salvate ale resurselor sunt citite în segmente de 4 MiB, niciodată integral. Rezultatele și versiunile salvate sunt verificate mai întâi față de SHA-256 înregistrat. Fiecare fișier este apoi citit pentru suma de control și amprenta de integritate, iar zipul face referire la fișier în locul în care se află.

Nimic nu este recodificat. Fiecare componentă își păstrează octeții exacți și amprenta, deci un fișier care conține Content Credentials păstrează octeții acoperiți de semnătura sa. Pentru aceleași componente și același moment, zipul este identic cu cel al vechiului modul de scriere în memorie, cu excepția faptului că un fișier de istoric de peste 16 MiB este comprimat pe bucăți. `tests/backup-streaming.test.ts` verifică asta față de amprente de referință înregistrate.

Pentru o bibliotecă sintetică de 192 MiB, măsurată în Node, finalizarea copiei de rezervă a folosit aproximativ 125 până la 150 MiB în plus față de bibliotecă, comparativ cu aproximativ 850 MiB pentru modulul de scriere în memorie (`node scripts/bench-backup-finalise.ts`). Importul citește în continuare întregul zip în memorie.
:::

<!--i:eti-file-->
## `manifest.json`

```json
{
  "format": "lolly-backup",
  "formatVersion": 3,
  "minReader": 1,
  "app": "lolly",
  "exportedAt": "2026-06-22T09:30:00.000Z",
  "counts": { "profile": true, "sessions": 2, "userAssets": 4, "prefs": 3, "assetVersions": 1, "fileOperations": 1 },
  "integrity": {
    "profile.json": "sha256-…",
    "sessions.json": "sha256-…",
    "assets.json": "sha256-…",
    "assets/blobs/0.bin": "sha256-…",
    "file-history.json": "sha256-…",
    "file-history/versions/0.bin": "sha256-…",
    "file-history/results/0.bin": "sha256-…",
    "prefs.json": "sha256-…"
  }
}
```

| Câmp | Semnificație |
|---|---|
| `format` | Întotdeauna `lolly-backup`. Un fișier fără el este respins cu mesajul „nu este o copie de rezervă Lolly”. |
| `formatVersion` | Structura cu care a fost **scrisă** această arhivă. Incrementată la orice schimbare a setului sau structurii componentelor. Cititorii **nu** condiționează importul de acest câmp. |
| `minReader` | Versiunea minimă a cititorului care poate importa această arhivă **în siguranță**. Acesta este câmpul de care cititorii condiționează importul. |
| `app` | ID-ul aplicației care a produs arhiva, pentru diagnosticare. |
| `exportedAt` | Marcajul temporal ISO al creării arhivei. |
| `counts` | Ce a inclus modulul de scriere, pentru afișare și verificări de coerență. |
| `integrity` | Opțional. Asociază fiecare componentă, cu excepția `manifest.json`, cu o amprentă `sha256-<base64>` în stil SRI a octeților săi **necomprimați**. |

<!--i:eti-tag-->
## Politica de versiuni

Două numere de versiune permit formatului să se dezvolte fără să lase în urmă instalările mai vechi.

![O schimbare a formatului arhivei este fie aditivă, pe care cititoarele vechi o pot ignora, fie incompatibilă, caz în care un import greșit corupe datele. O schimbare aditivă incrementează formatVersion și păstrează minReader; una incompatibilă incrementează formatVersion și crește minReader. Un cititor importă când minReader este cel mult egal cu propria sa versiune.](/info/diagrams/concepts/backup-version-gate.svg)

- Un cititor importă un pachet când `manifest.minReader` este cel mult versiunea lui de cititor. Refuză, cu mesajul „needs a newer version of the app”, doar când pachetul cere un cititor mai nou.
- O schimbare **aditivă**, precum o parte opțională nouă sau un câmp opțional nou în manifest, crește `formatVersion` și lasă `minReader` neschimbat. Aplicațiile mai vechi importă în continuare fiecare parte pe care o recunosc, iar părțile pe care nu le recunosc sunt raportate ca omise, nu ignorate pe tăcute.
- O schimbare **incompatibilă**, în care importul greșit al unei părți strică date sau o parte opțională devine obligatorie, crește `minReader`. Aplicațiile mai vechi refuză atunci pachetul în loc să importe ceva cu care nu pot lucra.
- Dacă un pachet viitor setează `formatVersion`, dar lasă deoparte `minReader`, cititoarele se orientează după `formatVersion` și tratează schimbarea ca incompatibilă.

::: note Regulă practică pentru autori
Dacă fiecare cititor existent ar continua să funcționeze corect ignorând ceea ce adaugi, schimbarea este aditivă: incrementează `formatVersion` și păstrează `minReader`. Altfel, crește `minReader`.
:::

<!--i:eti-shield-check-->
## Integritate

Când `manifest.integrity` este prezent, un cititor verifică SHA-256 al fiecărei componente listate **înainte să scrie ceva**. O nepotrivire („nu a trecut verificarea de integritate”) sau o componentă lipsă („incomplet”) oprește importul, deci nu există restaurare parțială. Astfel sunt detectate deteriorările din timpul transferului: un transfer AirDrop trunchiat, un gateway de email care a recodificat atașamentul, un sector USB defect.

Integritatea este asigurată în limita posibilităților. Este scrisă doar unde Web Crypto este disponibil (orice context securizat de browser și Node modern) și verificată doar când sunt prezente atât harta, cât și Web Crypto. O arhivă fără hartă, precum una de dinaintea introducerii integrității, se importă neschimbată: „nu se poate verifica” nu înseamnă niciodată „corupt”.

Manifestul nu se listează nici pe sine, nici fișierul regenerat `lolly.txt`.

<!--i:eti-download-->
## Reguli de import

Un import rulează într-unul dintre două moduri.

- **Îmbinarea** este ceea ce fac **Importă date…** și prima conectare la sincronizare, **Adu-l pe acest dispozitiv**. Datele de la destinație rămân și nimic din afara pachetului nu este atins.
- **Înlocuirea** este ceea ce folosește sincronizarea dispozitivelor ca să le țină la fel. Ia din copia sincronizată înregistrarea de profil, preferințele, sesiunile, imaginile și alegerea sistemului de design activ. Elimină doar elementele șterse de alt dispozitiv de la ultima sincronizare. Restaurarea unei copii anterioare salvează întâi dispozitivul, apoi îl aduce la starea acelei copii și elimină tot ce nu este în copie. [Sincronizează-ți dispozitivele](/info/sync.html) prezintă ce vede o persoană.

O combinare tratează fiecare tip de date astfel:

| Date | Deja la destinație | Doar în arhivă |
|---|---|---|
| Sesiuni (după slot) și imagini încărcate (după ID) | Se păstrează copia salvată mai recent, deci o copie de rezervă mai veche nu suprascrie niciodată munca mai nouă. Momentele egale sau necunoscute păstrează copia de la destinație. | Adăugate |
| Foldere | Se păstrează numele și părintele de la destinație, iar folderul primește elementele din arhivă care îi lipsesc. O sesiune plasată într-un folder la destinație rămâne acolo. | Adăugate |
| Favorite (instrumente, resurse din catalog și elemente Projects) | Combinate | Adăugate |
| Șabloane, șabloane Projects și instrumente ale utilizatorului (după ID) | Se păstrează înregistrarea de la destinație. | Adăugate |
| Intrări Trash | Se păstrează intrarea de la destinație. | Adăugate, astfel încât un element care putea fi restaurat în oricare dintre instalări să poată fi restaurat în continuare. O intrare al cărei folder este din nou folosit la destinație sau al cărei slot Trash este deja folosit la destinație este omisă. |
| Alte câmpuri de profil (nume, date de contact, limbă, indicatori de funcții, instrumente ascunse și alte setări) | Se păstrează valoarea de la destinație. | Preluate unde câmpul de la destinație este gol |
| Preferințe (`prefs.json`) | Se păstrează valoarea de la destinație. | Scrise unde nu există la destinație |
| Sisteme de design (după ID) | Înregistrarea din arhivă o înlocuiește pe cea de la destinație. | Adăugate. Alegerea activă din arhivă se aplică doar când destinația nu are propriul sistem de design. |
| Istoricul creațiilor | Copia salvată mai recent rămâne curentă, iar cealaltă este păstrată ca ciornă protejată. | Adăugat |

**Sesiunile salvate se reconectează automat la imaginile lor.** Referințele la resurse sunt păstrate după ID. Puntea le rezolvă din nou după restaurarea imaginilor, deoarece URL-urile `blob:` nu rezistă la reîncărcare.

**Înregistrările din istoric nu se schimbă niciodată după ce sunt scrise.** Un import repetat al versiunilor de resurse și al ID-urilor de operații nu adaugă nimic, iar un ID folosit deja pentru alți octeți sau alt istoric este refuzat, nu suprascris. Reimportul unei resurse curente identice îi păstrează versiunea, iar o resursă curentă schimbată trebuie să aibă altă versiune.

**Istoricul creațiilor mai are câteva reguli.** O creație al cărei slot este folosit la destinație de altă creație se adaugă ca o creație separată, iar o creație din coșul de gunoi al destinației rămâne acolo. Dacă un ID de punct de control este folosit la destinație pentru alt conținut, rămâne cel de la destinație. O arhivă care nu trece propriile verificări oprește importul înainte să se schimbe vreun profil, vreo sesiune, vreo resursă sau vreo preferință, iar un import repetat identic nu ocupă spațiu în plus.

**Rezumatul raportează ce s-a întâmplat.** Fiecare import returnează `profile`, `sessions`, `userAssets`, `prefs`, `skipped` și `failedAssets`.

- `failedAssets` numără resursele încărcate care nu au putut fi restaurate, de exemplu pentru că spațiul de pe dispozitiv este plin.
- `skipped` numără părțile venite de la o versiune mai nouă pe care aceasta nu le-a recunoscut. Aplicația arată numărul („… · N newer items skipped”).
- Cu istoricul fișierelor, rezumatul adaugă `assetVersions`, `fileOperations`, `fileBatches` și `failedHistory`. Lipsa spațiului sau un conflict între ID-uri care nu se pot schimba poate duce la o restaurare parțială, iar aplicația cere atunci persoanei să păstreze copia de rezervă sursă.
- Cu istoricul creațiilor, adaugă `revisions` și `recoveryDrafts`, care numără doar ce a adăugat acest import, și `added`, `kept`, `replaced`, `copies` și `hidden`, pentru felul în care a fost îmbinată fiecare creație. `skippedCheckpoints` numără punctele de control al căror ID este folosit la destinație pentru alt conținut, iar `historyLeftOut` numără punctele de control și ciornele mai vechi care nu au încăput în spațiul de istoric al dispozitivului.
- Un import cu înlocuire adaugă `removed` și `failedRemovals`.

Restaurarea nu este o singură tranzacție pentru depozitele de profil, sesiuni, resurse și istoric. Sincronizarea în cloud **nu** avansează revizia aplicată după o restaurare parțială sau neacceptată, deci copia rămâne disponibilă pentru reîncercare.

<!--i:eti-unlink-->
## Ce nu se transferă

- **Memoriile cache ale catalogului** (metadatele și blobii resurselor descărcate, indexul instrumentelor), pe care destinația le sincronizează din nou.
- **Instrumentele și resursele din catalog**, despre care se presupune că există la destinație. Tokenurile de brand, fonturile și logourile adăugate de utilizator sunt resurse ale utilizatorului și sunt incluse.
- **URL-urile `blob:` și cele de obiect**, pe care puntea le regenerează la încărcare.
- **Originalele conversiilor, rezervările de execuție active și secretele de acces sau de semnare ale dispozitivului.** Acestea nu sunt istoric portabil. Un rezultat salvat este o copie. Nu înseamnă că sursa originală a intrat în copia de rezervă.
- **Contorul secvenței de export**, contorul zilnic pentru numele descărcărilor din `localStorage` (`lolly-export-seq`). Nu este în `PREF_KEYS`, deci nu ajunge niciodată într-un pachet.

Indicatorul de stocare arată aceeași împărțire. Saved sessions, My images și File results & versions intră într-un pachet. Cache-ul resurselor, previzualizările instrumentelor și elementele fixate pentru acces offline pot fi reconstruite și rămân în urmă.

![Indicatorul de stocare împarte datele acestui dispozitiv în categorii denumite, urmărind Saved sessions și My images separat de Asset cache, aici într-o instalare nouă în care fiecare categorie este încă goală](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=1440&height=1600&dpi=192&waitMs=2600&format=svg&css=%5Bdata-store-group%3Dmove%5D%2C.storage-actions%2C.store-selbar%7Bdisplay%3Anone%7D&cropSelector=.store-meter&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&dark=1&filename=ce-storage-categories)

<!--i:eti-building-->
## Datele organizației cu Lolly Work

Acest pachet este o copie de rezervă a bibliotecii personale de pe dispozitiv. Un pachet nu este o copie de rezervă a unei instanțe **Lolly Work**. Conturile organizației, politicile de acces, proiectele partajate, versiunile catalogului, aprobările, joburile de randare și înregistrările de audit sunt stocate de acel serviciu. Reconectează-te și autentifică-te ca să ai din nou acces la munca partajată. Importul unui pachet personal nu dă acel acces.

Operatorii fac copii de rezervă, păstrează și șterg datele de pe server folosind ghidurile proprii Lolly Work: [Copiere de rezervă și restaurare](/info/work-operations.html#backup-and-restore) și [Stocarea și ciclul de viață al datelor în Lolly Work](/info/work-data-lifecycle.html). Ștergerea datelor de pe un dispozitiv sau exportul lor nu efectuează niciuna dintre aceste operațiuni pe server.

<!--i:eti-monitor-->
## În diferitele interfețe de rulare

`data-transfer.ts` citește și scrie doar prin puntea de capabilități (`host.profile`, `host.state`, `host.assets`) și preferințele comune din `localStorage`. Același modul citește și scrie anvelopa comună pe web și în aplicațiile desktop și mobile, folosind IndexedDB sau stocarea în sistemul de fișiere. Componentele opționale de istoric apar doar acolo unde adaptorul lor este disponibil. Importul raportează o componentă neacceptată ca omisă. Suita fără interfață grafică testează componentele comune cu o punte în memorie, iar tranzacțiile de istoric au și teste într-un browser real.

Două interfețe de rulare nu intră sub această garanție:

- **CLI-ul cu o singură rulare** nu are nimic de exportat: starea lui este în memorie și durează cât o rulare.
- **TUI** își păstrează starea în `~/.lolly` (sesiuni, foldere, profil). Ecranul lui Profile scrie o arhivă de rezervă proprie, mai simplă: câte un `saved-state/<slot>.json` pentru fiecare sesiune, plus `profile.json` și `folders.json`, fără manifest, fără `formatVersion` sau `minReader` și fără hartă de integritate. Un cititor al acestui format respinge arhiva cu „not a Lolly backup”, deși numele seamănă (`lolly-backup-<stamp>.zip`). Unificarea lor este o lipsă cunoscută.

<!--i:eti-clock-->
## Încă nu sunt portabile

Tipuri noi de date portabile se pot adăuga mai târziu ca părți aditive (un `formatVersion` nou, același `minReader`). Sistemele de design sunt deja incluse așa, ca `design-systems.json` plus resursele lor de utilizator.

Două nume sunt rezervate pentru date care nu sunt încă într-un pachet:

- **`tokens.json`** ar conține un document de tokenuri de design [W3C DTCG](https://tr.designtokens.org/format/) cu grupurile, seturile și temele lui, formatul pe care [Penpot îl importă și îl exportă](https://help.penpot.app/user-guide/design-systems/design-tokens/). Tokenurile de brand ale unui utilizator sunt deja în `assets.json`, ca resursa `user/tokens/brand`, iar tokenurile unui sistem de design sunt în înregistrarea lui.
- **`penpot/`** este rezervat pentru un fișier Penpot preluat sau pentru partea lui utilă pentru Lolly, prezentată ca instrument.

<!--i:eti-history-->
## Componentele de istoric

Cele două componente de istoric sunt opționale și au propriile versiuni.

::: details Istoricul creațiilor (v3)
Copiile de rezervă manuale dintr-o instalare web cu istoric al creațiilor includ `revision-history.json`, cu propria schemă `{ version: 1, documents, revisions, recoveries }`. Conține ID-urile păstrate, instantaneele canonice ale intrărilor, marcajele de versiune, previzualizările raster și ciornele separate ale fiecărui editor. Istoricul păstrează pe dispozitiv și previzualizări SVG. Ele rămân în afara arhivei, ca orice cititor al formatului să accepte fișierul. Când arhiva nu include imaginea curentă a unei sesiuni, imaginea intră în rândul sesiunii din `sessions.json`, ca URL de date în `thumb`, iar o restaurare o dă înapoi stării acelei sesiuni. Versiunile dinainte de 1.2.2 omit acel rând, la fel ca toate rândurile pe care le include arhiva, și restaurează sesiunea fără imagine. Adaptorul de istoric captează sesiunile curente și capetele lor într-o singură tranzacție de citire, iar `sessions.json` folosește aceleași instantanee curente pentru cititoarele mai vechi.

Restaurarea verifică SHA-256 și numărul de octeți ai conținutului, identitățile unice, relațiile dintre documente și reviziile lor curente, ascendența, marcajele de timp, tipurile și limitele previzualizărilor înainte de a salva definitiv arhiva într-o singură tranzacție. Referințele la părinții eliminați prin compactare pot lipsi. Munca curentă existentă nu este niciodată înlocuită pe ascuns: când o creație există în ambele părți, partea care nu rămâne curentă devine o ciornă protejată.

Arhiva are o limită de transfer de 384 MiB. Limitele de stocare se aplică fără să scurteze punctele de control păstrate. Exportul scrie `revision-history.json` și `sessions.json` pe bucăți, cu aceiași octeți pe care îi dă un singur `JSON.stringify`, deci textul întreg al fișierului nu este niciodată în memorie. Un fișier de istoric care ar trece de limită este abandonat în acel moment și de acolo doar se numără. Arhiva se face apoi din nou, fără cele mai vechi puncte de control automate, pe care rezumatul exportului le numără ca `checkpointsLeftOut`, sau arhiva este refuzată.

O interfață de rulare fără această capabilitate restaurează sesiunile obișnuite și raportează componenta de istoric ca omisă. Istoricul nativ din sistemul de fișiere rămâne neacceptat până când adaptorul său oferă tranzacții de istoric durabile. Invitații dintr-o colaborare privată nu au istoric durabil sau arhivă de recuperare.

Sincronizarea instantaneelor personale exclude istoricul creațiilor. Aplicarea unui instantaneu unui document local cu istoric îi păstrează starea de lucru anterioară ca o ciornă de recuperare separată și invalidează tokenul de scriere al oricărui editor deschis. Punctele de control imuabile rămân pe dispozitiv. Acest lucru protejează istoricul local în timpul înlocuirii cu un instantaneu. Nu combină istoricele concurente ale dispozitivelor.

Referințele istorice la resurse se păstrează, dar randarea găsește în continuare resursele prin biblioteca existentă a destinației. Această arhivă nu garantează încă octeții exacți ai resurselor vechi sau randările vechi ale instrumentelor. Octeții versiunilor de resurse și ai rezultatelor de fișiere sunt în partea lor din copia de rezervă.
:::

::: details Versiuni salvate și rezultate de fișiere (v2)
Partea opțională de istoric conține `{ version: 2, assetVersions: [...], operations: [...], batches: [...] }`, iar cititoarele acceptă și forma mai veche history-v1, fără loturi. Fiecare instantaneu dă ID-ul stabil al resursei și versiunea exactă, momentul salvării, lungimea în octeți și SHA-256 în hexazecimal, plus o înregistrare a resursei ale cărei `_file` și, opțional, `_credentialFile` indică părți binare. Operațiile includ datele fișierului original, cererea, raportul, marcajele de timp și, opțional, `_file` al rezultatului. Nu sunt incluse numele sistemelor de stocare, referințele OPFS și rezervările de execuție. Cititoarele care acceptă doar history v1 refuză versiunea nouă de istoric înainte de import, deci apartenența la lot nu se pierde niciodată pe tăcute.

Manifestele loturilor înregistrează fiecare sursă selectată înainte de procesare, inclusiv fișierele care nu au fost citite, elementele anulate, situațiile în care nu s-a putut rezerva spațiu pentru rezultat și munca întreruptă. Fiecare element are un ID stabil de operație, referința și datele sursei, numele de ieșire cerut și raportul final. O sursă necitită are date declarate, nu o amprentă inventată. Importul validează identitatea elementelor și potrivirea cu orice raport de operație inclus. Rapoartele Lolly Batch rămân disponibile și după ce rezultatele individuale au fost eliminate, dar o confirmare nu înseamnă că octeții rezultatului sunt încă stocați.

- **Mai întâi validarea.** Fiecare înregistrare de istoric cunoscută, raport și fișier referit este validat înainte ca importul profilului sau al resurselor să scrie ceva. Octeții lipsă și valorile SHA-256 nepotrivite provoacă un eșec chiar dacă anvelopa nu are hartă de integritate. Atestările extrase rămân tablouri de octeți, inclusiv la importul din versiuni mai vechi care le serializau ca obiecte cu chei numerice.
- **Munca în curs.** Operațiunile în curs devin înregistrări întrerupte în copia de rezervă, cu un raport de eșec și fără rezultat. Restaurarea nu repornește niciodată munca în fundal și nu importă un permis temporar activ. Reîncercarea înseamnă selectarea din nou a fișierului original, verificat față de SHA-256 înregistrat când acesta este disponibil.
- **Stocare.** Rezultatele restaurate își salvează definitiv octeții și metadatele împreună în IndexedDB. Rezultatele noi obișnuite folosesc OPFS unde este disponibil, cu IndexedDB ca alternativă de rezervă. O operațiune activă existentă nu este niciodată înlocuită de un import.
- **Limitele copiei de rezervă.** Exportul transmite acești octeți în flux în arhivă, dar restaurarea încă dezarhivează o copie de rezervă întreagă în memorie, deci limitele rămân: **256 MiB de conținut de istoric**, **4 MiB de metadate de istoric**, cel mult **100 de operațiuni**, **100 de loturi** și **2.000 de instantanee**. Exportul refuză explicit istoricul supradimensionat sau incomplet și nu îl omite niciodată pe ascuns. Descarcă versiunile și rezultatele importante unul câte unul înainte de a elimina copiile locale mai vechi. Aceste limite nu reprezintă o garanție măsurată a consumului maxim de memorie pe telefoane.
- **Bugete locale.** Istoricul local al rezultatelor are un buget de 512 MiB și o limită de 100 de înregistrări. Instantaneele resurselor au un buget separat de 512 MiB și cel mult 20 de versiuni istorice pentru fiecare resursă, iar octeții atestărilor extrase intră în acel buget. Restaurarea respectă aceste limite și nu elimină niciodată pe ascuns datele existente ale utilizatorului.
- **Metadatele loturilor.** Metadatele locale ale loturilor au un buget separat de 4 MiB, cel mult 100 de manifeste și 20 de elemente per lot. Elementele în așteptare rezervă capacitate pentru metadate, cu o limită de 32 KiB pentru raportul fiecărui element. Acesta este un buget logic, nu o garanție a spațiului pe disc al browserului: o depășire reală a cotei este afișată, iar raportul din memorie rămâne disponibil pentru descărcare. Reîncercarea unui element al lotului creează un lot nou fără a suprascrie raportul vechi. Eliminarea unei înregistrări de lot nu elimină octeții rezultatelor individuale sau resursele bibliotecii.
- **Rezultatele în bibliotecă.** Rezultatele convertite pot fi adăugate în bibliotecă fără normalizare sau recodificare, cu hashurile sursei și rezultatului și relația cu operațiunea atașate. Adăugările repetate refolosesc o copie nemodificată, iar o copie editată nu este niciodată suprascrisă. Imaginile raster pot iniția un document Lolly Design nou, care folosește ID-ul curent al resursei din bibliotecă. Impunerea versiunilor fixate exact în întregul mediu de execuție și în calea URL a Lolly Design este o lucrare separată. Rezultatele SVG, HTML, PDF și ZIP sunt păstrate ca resurse de fișier opace, fără a fi promovate la conținut interactiv sau vectorial de încredere.
- **Unde se vede acest lucru.** **Convert → Recent file operations** arată spațiul folosit de istoric, rapoartele, descărcările și managerul de versiuni, care găsește și versiunile anterioare ale resurselor șterse din bibliotecă. Restaurarea unui instantaneu creează o versiune curentă nouă și păstrează instantaneul selectat. **Settings → Preferences → Storage** numără rezultatele și versiunile separat de cache-urile dispensabile.
- **Curățare.** Curățarea explicită a fișierelor temporare elimină doar octeții fără referințe care aparțin operațiunilor. Înregistrările curente își protejează fișierele, iar fișierele OPFS recente au o perioadă de grație de o oră. Rezultatele salvate și instantaneele resurselor nu sunt șterse automat.

Cititoarele mai vechi acceptă în continuare plicul v2 (`minReader: 1`) și restaurează părțile pe care le recunosc, iar părțile de istoric neacceptate le numără ca omise. Recuperarea completă a istoricului are nevoie de un shell cu adaptorul `fileHistory`, care este intern shell-ului și nu o capabilitate `HostV1` pentru instrumente. Restaurarea reală între două dispozitive este acoperită de verificarea locală în Chromium. Recuperarea în aplicațiile instalate pentru desktop, iOS și Android urmează să fie acceptată separat.
:::

<!--i:eti-code-->
## Referință

- Modul: `shells/web/src/data-transfer.ts` (`exportBackup`, `importBackup`, `BACKUP_FORMAT`, `BACKUP_FORMAT_VERSION`, `BACKUP_READER_VERSION`; funcția de denumire `backupFilename()` este internă).
- Test de contract: `tests/data-transfer.test.ts`, care acoperă transferul dus-întors, combinarea, integritatea, compatibilitatea cu versiunile viitoare și verificarea compatibilității cititorului.
- Teste de contract pentru istoric: `tests/file-history-backup.test.ts`, `tests/file-batch-history.test.ts` și `tests/file-result-library.test.ts`. Teste de acceptanță în browser: `tests/file-history.browser.test.ts`, `tests/file-batch-history.browser.test.ts` și `tests/file-result-reuse.browser.test.ts`.
- Interfața punții folosită: `host.profile`, `host.state` și `host.assets`; vezi [Host API](/info/host-api.html).
