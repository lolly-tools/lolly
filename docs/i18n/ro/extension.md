# Extensia de browser

O pagină web nu poate citi pixelii altui site. Într-un browser bazat pe Chromium (Chrome, Edge, Brave, Arc sau Opera, începând cu Chrome 111), extensia gratuită **Lolly URL Screenshot** permite aplicației web Lolly să captureze o pagină cu același mecanism de captură folosit de aplicația desktop. Cu extensia instalată:

- **[Lolly URL Screenshot](/t/url-shot)** salvează pagina pe care ai compus-o ca fișier;
- o adresă web lipită într-un câmp de imagine poate deveni o captură a acelei pagini, cu **Screenshot this page**;
- sursa **Website** din [Lolly Design System Setup](/info/brand-studio.html) poate citi o pagină pentru a iniția un sistem de design.

Aprobi fiecare cerere, iar aplicația desktop face aceleași lucruri fără extensie.

<!--i:eti-checklist-->
## Înainte de instalare

Fără extensie, **Lolly URL Screenshot** se deschide în continuare și poți compune o captură. O notă din partea de sus a comenzilor instrumentului explică ce lipsește.

![Nota instrumentului URL Screenshot care propune extensia, afișată când captura într-un fișier nu are o gazdă pe care să ruleze](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Fiecare control funcționează fără extensie: URL-ul țintă, adâncimea derulării, întârzierea pentru stabilizare, marginile de decupare și recolorarea. Doar captura are nevoie de extensie.

![Controalele Lolly URL Screenshot cu un URL țintă, adâncimea derulării, întârzierea pentru stabilizare și marginile de decupare, toate utilizabile înainte de instalarea extensiei](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Instalare

**Încarc-o singur (dezvoltatori).** Codul sursă al extensiei este în depozit, la `shells/chrome-extension/`. Etapa de împachetare construiește pachetul de producție din acel folder. Pachetul merge cu Lolly la `https://lolly.tools` și la orice [adresă de spațiu de lucru pe care o adaugi](#use-the-extension-with-your-own-lolly).

1. Rulează `pnpm run pack:chrome-extension`. Acesta construiește pachetul în `dist/chrome-extension/`.
2. Deschide `chrome://extensions`.
3. Activează **Developer mode** (dreapta sus).
4. Fă clic pe **Load unpacked** și alege dosarul `dist/chrome-extension/`.
5. Reîncarcă fila Lolly. Lolly detectează extensia la încărcarea paginii, iar mesajul „Get the extension” dispare. **Lolly URL Screenshot** (în Utilities) poate apoi salva capturi într-un fișier și funcționează în modul Lolly Batch.

::: details Pentru un server local de dezvoltare sau dosarul sursă
Pentru un server local de dezvoltare, rulează `pnpm run pack:chrome-extension:dev` și încarcă în schimb `dist/chrome-extension-dev`. Acel pachet acceptă și `http://localhost:5173` și are **Development** în nume.

Pentru capturile de ecran PNG merge și să încarci chiar folderul `shells/chrome-extension/`. Acel folder nu are parcurgerea paginii, pe care o adaugă pasul de împachetare. Un SVG din acel folder conține o captură de ecran, nu forme.
:::

<!--i:eti-link-->
## Folosește extensia cu propriul Lolly

Dacă organizația ta își rulează propriul Lolly, de exemplu `https://brand.example.com`, adaugă acea adresă o singură dată. Ai nevoie de versiunea 0.6.0 sau mai nouă a extensiei.

1. Deschide Lolly al organizației tale într-o filă.
2. Apasă butonul **Lolly URL Screenshot** din bara de instrumente a browserului. Pagina **Lolly workspaces** se deschide cu adresa completată.
3. Apasă **Add workspace**. Chrome întreabă dacă extensia poate accesa acel site. Alege **Permite**.
4. Reîncarcă fila Lolly.

Adresa este exactă: `https://brand.example.com` nu acoperă un subdomeniu sau alt port. Folosește o adresă `https://`. O adresă simplă `http://` merge doar pentru un server de pe computerul tău, cum ar fi `http://localhost:8787`.

Când adaugi o adresă, acel site poate face cereri. Fiecare cerere deschide în continuare fereastra de aprobare și are nevoie de propriul **Approve once**. Apasă **Elimină** pe aceeași pagină ca o adresă să nu mai poată cere. În același moment se retrage și accesul Chrome la acel site.

<!--i:eti-user-check-->
## Ce se întâmplă când Lolly cere acces

![Fila Lolly cere o pagină și apeși Approve once în fereastra de aprobare a extensiei. Se deschide o filă în fundal, citește pagina și se închide. Apoi fila Lolly primește rezultatul.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly întreabă.** Un mic script îi permite lui Lolly să detecteze extensia, deci o captură sau citirea unei pagini poate începe fără altă configurare.
2. **Tu aprobi.** Extensia își deschide propria fereastră **Approve page request**. Fereastra arată site-ul care cere, dacă vrea o captură de ecran sau conținutul paginii și adresa paginii. Nu se citește nimic până nu apeși **Approve once**. **Cancel** sau închiderea ferestrei încheie cererea.
3. **Chrome întreabă o dată pentru fiecare site.** Prima dată când aprobi o cerere pentru un site, Chrome întreabă și dacă extensia poate accesa acel site. După ce permiți accesul, Chrome îl păstrează, dar fiecare cerere următoare are nevoie de propriul **Approve once**.
4. **Pagina este citită într-o filă din fundal.** Extensia deschide pagina într-o filă din fundal, o captează prin DevTools Protocol (același `Page.captureScreenshot` pe care îl folosește aplicația desktop), închide fila și dă rezultatul filei Lolly care l-a cerut.

::: details Cum funcționează o captură SVG
Pentru un **SVG**, extensia parcurge pagina în loc să fotografieze ecranul. Un script împachetat cu extensia citește așezarea paginii în fila din fundal și transformă pagina în forme și text cu contururi. Fișierul rămâne clar la orice dimensiune și fiecare parte rămâne editabilă. Imaginile de pe pagină rămân imagini. Tot ce desenează pagina cu un canvas, un video sau un efect pe care SVG nu îl poate exprima se copiază dintr-o captură de ecran din același moment. Lolly compară rezultatul cu acea captură. Când diferă prea mult, SVG-ul conține captura de ecran.

Pentru a converti textul în contururi în fontul propriu al paginii, extensia îi transmite lui Lolly fișierele de font încărcate de pagină. Chrome nu păstrează octeții unui font acolo unde o extensie îi poate citi, deci extensia cere din nou paginii fiecare font. Browserul tău răspunde de obicei din cache, iar politica de securitate a paginii se aplică în continuare acelei cereri.
:::

O aprobare acoperă o cerere și expiră după 30 de secunde. O singură cerere poate aștepta sau rula la un moment dat, iar o cerere aprobată se oprește după 55 de secunde. Dacă pagina Lolly se închide sau se schimbă ori pagina țintă trece pe alt site, cererea este anulată.

::: warning Capturile folosesc sesiunea ta de browser
Pagina se încarcă folosind sesiunea ta de browser, deci o pagină pe care ești autentificat poate afișa informații private în rezultat.
:::

Captura rulează în browserul tău, în rețeaua ta, deci `localhost` și site-urile interne funcționează. Captura nu este încărcată pe un server. Singurul trafic de rețea este încărcarea de către browser a paginii cerute și, pentru un SVG, a fișierelor de font ale acelei pagini a doua oară.

În timpul unei capturi, este posibil să vezi pentru scurt timp un banner *„…a început depanarea acestui browser”* în fila temporară. Bannerul vine de la DevTools Protocol și dispare când captura este gata.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Citirea unui site pentru Lolly Design System Setup

Sursa **Website** din Lolly Design System Setup inițiază un sistem de design pornind de la un site pe care îl ai deja. Într-un browser Chromium, extensia citește pagina. În aplicația desktop, aplicația preia singură pagina. Într-un browser fără extensie, cardul Website nu este oferit.

- **O adresă, o pagină.** După ce aprobi, extensia deschide pagina în același tip de filă din fundal, citește marcajul randat, textul foilor de stil și câteva imagini de pictograme și logouri, apoi închide fila. Extensia nu urmărește linkuri și nu parcurge site-ul.
- **Foile de stil găzduite în altă parte** (un CDN sau un serviciu de fonturi) sunt și ele preluate, deoarece conțin culorile și tipografia paginii. Cererile către alte origini se trimit fără cookie-urile tale. Cererile către aceeași origine folosesc cookie-urile tale, așa cum ar face pagina.
- **Totul are limite**, cu un plafon pentru numărul de foi de stil și imagini și pentru octeți, astfel încât o pagină ostilă sau parțial defectă returnează material parțial în loc să se blocheze.
- **Parsarea are loc pe dispozitivul tău.** Octeții se întorc direct la fila Lolly care i-a cerut, care îi transformă în culori, tipografie și logouri.

Lipirea unei adrese doar completează câmpul. Nu se citește nimic până nu pornești citirea și apeși **Approve once**.

<!--i:eti-lock-->
## Permisiuni

Fișierul `manifest.json` al extensiei are patru permisiuni, plus accesul la site-uri, pe care îl cere pentru câte un site. Setează `minimum_chrome_version: 111`, iar versiunea curentă este 0.6.0.

| Permisiune | La ce folosește | Când se acordă |
|---|---|---|
| `debugger` | Controlează fila din fundal prin DevTools Protocol, care face captura și, pentru un SVG, parcurge pagina. | La instalare |
| `tabs` | Deschide fila temporară din fundal și o închide după aceea și verifică dacă pagina Lolly și pagina-țintă au rămas aceleași de când ai aprobat. | La instalare |
| `scripting` | Rulează cititorul unei singure pagini în site-ul indicat de tine, pentru sursa Website, și permite extensiei să-i răspundă lui Lolly la adresele de spațiu de lucru pe care le adaugi. | La instalare |
| `storage` | Notează id-ul unei file pe care a deschis-o, doar în stocarea sesiunii, ca fila să se închidă chiar dacă browserul suspendă extensia în timpul citirii. Se șterge la următoarea pornire. Păstrează și adresele de spațiu de lucru pe care le adaugi, doar pe acest dispozitiv. | La instalare |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Acces la site-uri, neacordat la instalare. Când apeși **Approve once**, extensia îi cere browserului Chrome acces la singurul site din acea cerere. Adăugarea unui spațiu de lucru cere acces la acea adresă. | Prima dată când aprobi o cerere pentru acel site sau adaugi acel spațiu de lucru, după ce te întreabă Chrome |

Extensia citește doar pagina pe care o aprobi. Nu citește și nu trimite datele tale de navigare.

<!--i:eti-help-->
## Depanare

- **Încă vezi „Obține extensia”?** Reîncarcă fila Lolly.
- **Nu se întâmplă nimic pe acest site?** Extensia merge la `https://lolly.tools` și la adresele de spațiu de lucru pe care le-ai adăugat. Pentru un Lolly găzduit de tine, [adaugă-i adresa](#use-the-extension-with-your-own-lolly), apoi reîncarcă fila. Pachetul de dezvoltare acceptă și `http://localhost:5173`.
- **O captură eșuează?** Verifică dacă URL-ul poate fi accesat și începe cu `http://` sau `https://`. Unele pagini blochează capturile automate. Dacă ai apăsat **Anulează**, ai închis fereastra de aprobare sau ai așteptat mai mult de 30 de secunde, pornește captura din nou.
