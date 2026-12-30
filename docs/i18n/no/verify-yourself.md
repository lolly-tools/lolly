# Verifiser selv

Alle løfter på dette nettstedet kan sjekkes, uten konto. De fleste sjekker trenger bare en nettleser; resten trenger en terminal og en kopi av kildekoden. Hvis en sjekk nedenfor ikke gir resultatet som vises, er det en feil eller et brutt løfte, og vi vil vite om det: se [Hvis en sjekk mislykkes](#if-a-check-fails).

Disse sjekkene dekker Lolly alene. Hvis organisasjonen din kjører Lolly Work, legger det til innlogging, delt innhold, konfigurert telemetri og revisjonsposter; sjekk disse mot [Serverflaten](/info/server-surface.html) og [organisasjonsdelen av personvernerklæringen](/info/privacy.html#organisation-services-with-lolly-work).

<!--i:eti-clock-->
## Se det fungere på ti sekunder

Åpne [`/verify`](/#/verify) og slipp en fil på siden. Ingen opplasting, ingen konto og ingen venting på en server. Her sjekker den [den genererte stormen i Queensland](/info/ai-stance.html) fra Vårt syn på AI: et bilde Gemini genererte, som Lolly åpnet, merket og konverterte. Alt i resultatet ble beregnet på enheten, fra filens egne byte.

![Lolly Verify på en telefon. Stormbildet er laget med Lolly, signert og uendret, og erklært som laget av AI](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=440&height=1500&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-mobile)

Først kommer seks svar, og hvert av dem sjekkes for seg:

- <!--i:seal--> **Credential**: signaturen er gyldig, og bytene er ikke endret siden filen ble signert. Endrer du én piksel, endres dette svaret.
- <!--i:sliders--> **Made with**: programvaren som er registrert i filen. Her Googles generator og Lolly.
- <!--i:sparkle--> **AI**: filen erklærer at en maskin har laget bildet.
- <!--i:document--> **Licence**, **Personal data** og **Hidden content**: ingenting ble funnet i denne filen.

Hele historikken er i filen. Her er det ni trinn: fem som Google registrerte da bildet ble generert og vannmerket, og så fire som Lolly registrerte da kopien på denne siden ble åpnet, merket og konvertert. Åpne **Credential journey** for å se dem som en tidslinje.

![Endringshistorikken Lolly Verify leser ut igjen fra stormbildet - fem trinn registrert av Google, så fire av Lolly, med WebP-en på denne siden til slutt](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1440&height=1400&dpi=192&waitMs=6000&walker=1&format=svg&waitSelector=.valid-steps&drive=click%3A.valid-steps%20%3E%20summary%3Bwait%3A600&css=.valid-steps-list%7Bmax-height%3Anone%21important%7D.valid-steps%7Bpadding%3A16px%7D&cropSelector=.valid-steps&dark=1&filename=ai-stance-change-history)

Sjekkene nedenfor er garantiene bak denne demonstrasjonen, og hver av dem kan gjentas. [Content Credentials](/info/content-credentials-identity.html) forklarer hvert resultat.

<!--i:eti-globe-->
## I nettleseren, uten verktøy

::: timeline
- <!--i:globe--> **1. Følg med på nettverket.** Åpne [lolly.tools](https://lolly.tools), åpne nettleserens DevTools (F12), bytt til **Network** og bruk et verktøy: skriv en nettadresse i [Lolly QR Code](/t/qr-code), endre farger, eksporter en PNG. Hver forespørsel går til `lolly.tools`: appskallet, verktøyets egne filer og katalogressurser. Det finnes ingen analysevert, intet CDN-sporingssignal, ingen skrifttjeneste og intet endepunkt for feilrapportering. Det du skriver i et verktøy, vises **ikke i noen forespørsel**, fordi gjengivelsen skjer lokalt.
- <!--i:eyeoff--> **2. Trekk ut kontakten.** Last inn appen og åpne et verktøy eller to, gå så uten nett (flymodus, eller DevTools → Network → Offline) og last på nytt. Galleriet og hvert verktøy du åpnet, fortsetter å fungere, også gjengivelse og eksport i formatene du brukte. Verktøyets filer og formatets koder bufres første gang du bruker dem, så bruk et verktøy én gang på nettet før du tester det uten nett. Dette er den sterkeste enkeltsjekken på siden: programvare som ringer hjem, overlever ikke at ledningen kuttes.
- <!--i:check--> **3. Tell informasjonskapslene.** DevTools → **Application** (Firefox: **Storage**) → Cookies → `https://lolly.tools`. Listen er tom: appen setter ingen informasjonskapsler. Lim inn `document.cookie` i konsollen, så får du `""`. Den valgfrie CA-registreringen setter en kortvarig `HttpOnly`-informasjonskapsel, `lolly_ca_state`, avgrenset til `/api/ca`, som `document.cookie` ikke kan vise. En Lolly Work-instans bruker sine egne innloggingskapsler; sammenlign dem med [Personvern](/info/privacy.html#organisation-services-with-lolly-work).
- <!--i:layers--> **4. Les din egen lagring.** I samme panel ligger alt Lolly beholder, foran deg: et par dusin vanlige `localStorage`-nøkler (tema, språk, sidefeltbredde, lyd- og visningsinnstillinger og en bufret kopi av den offentlige verktøykatalogindeksen) og dine egne dokumenter i IndexedDB. Hver verdi er en lesbar streng eller JSON, uten noe tilslørt. Tømming av nettstedsdata fjerner disse lokale postene, men ikke en Sync-sikkerhetskopi eller poster lagret av en Lolly Work-instans. **Settings → Storage → Clear all my data** gjør det samme fra appen, og du kan se lagrene og bufferne tømmes.
- <!--i:lock--> **5. Sjekk at kontakten for sårbarhetsrapportering finnes.** [`/.well-known/security.txt`](/.well-known/security.txt) svarer med en [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116)-kontaktblokk, ikke en HTML-side.
:::

::: details Hva annet du kan se i Network-fanen
Noen funksjoner bruker bare nettverket når du bruker dem, og hver av dem er synlig i samme fane:

- å legge til en **Google-skrift** i Lolly Design System Setup henter den ene skriftfamilien fra Google, etter en samtykkedialog som vises én gang, før den første hentingen;
- å klikke på et **ICC-forvalg for trykkprofil** henter den profilen fra det offentlige registeret til ICC på color.org;
- å spille den valgfrie innebygde **radioen** strømmer lyd fra radiokanalen;
- å skrive inn et sted i **Meeting Planner** slår opp stedet hos geokodingstjenesten til open-meteo for å finne koordinater og tidssone, én gang per by (svarene lagres på enheten din), med en merknad ved feltet der du skriver;
- å vise et sted i **Lolly Street Map** som ikke er blant de tolv medfølgende bysentrumene, laster ned den delen av kartet fra openfreemap.org, én gang per område (den lagres på enheten din), med en merknad ved feltet for by;
- **Lolly URL Screenshot** laster adressen du har skrevet, og du ser på mens det skjer.

Et verktøy som erklærer en nettverkskapabilitet, kan bare hente fra verter manifestet tillater, og sjekken blokkerer ved feil. Ingen verktøy som leveres i dag, erklærer en slik kapabilitet, så Content-Security-Policy som nettleseren håndhever, begrenser listen ovenfor til sine verter. [Personvernerklæringen](/info/privacy.html) har den autoritative tabellen over alle disse, inkludert trafikk fra administrerte instanser, som policyoppdateringer og aktivert rapportering.
:::

<!--i:eti-code-->
## Fra en terminal

**6. Endepunktet for gjengivelse svarer bare med offentlige data.** Den ene serverfunksjonen som legger det du skriver, i en URL, gjengivelse fra direktelenker, er aktiv her. [Personvernerklæringen](/info/privacy.html) forklarer hva det betyr for det du legger i en lenke.

```bash
curl -s -o /dev/null -w '%{http_code}\n' 'https://lolly.tools/tool/qr-code.svg?url=test'
# 200
```

Hver installasjon velger (`LOLLY_DISABLE_RENDER_GET=1`): på en instans som setter variabelen, returnerer samme probe `404`. Forskjellen viser at innstillingen virker, ikke at noe er inkonsekvent.

**7. Sjekk tjenestene installasjonen din aktiverer.** [Serverflaten](/info/server-surface.html) lister de valgfrie tjenestene og lenker til detaljerte referanser. For Lolly Work tar du med de autentiserte API-ene, samarbeidstilkoblingen, lagringen og konfigurerte leverandører. En probe mot offentlige lolly.tools tester ikke en privat organisasjonsinstans.

Hvis du kjører din egen instans, har [Leveringsinstallasjon](/info/deploy-delivery.html) utgivelsessjekkene: modellintegritet, edge-proben og eksempellisten dens, visningsversjoner, den private nedlastingsporten og den signerte katalogen i en nettleser.


<!--i:eti-search-->
## I kildekoden

Alt ovenfor kunne fortsatt vært et skuespill hvis koden i drift var forskjellig fra den offentlige koden. Så sjekk koden. Installasjonen bygges fra [det offentlige kodelageret](https://github.com/lolly-tools/lolly):

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly
```

**8. Ingen sporere og ingen analyse-SDK-er, noe sted.** Søk i koden som leveres (motoren, alle skall inkludert nettleserutvidelsen, Tauri-broens overstyringer og service workeren, serverfunksjonene og verktøypakkene) etter de vanlige mistenkte:

```bash
grep -rnF --include='*.ts' --include='*.js' --include='*.mjs' --include='*.html' \
  -e googletagmanager -e google-analytics -e posthog -e mixpanel -e hotjar \
  -e sentry.io -e segment.com -e '@vercel/analytics' \
  engine/src shells/*/src shells/chrome-extension shells/*/bridge-overrides \
  shells/web/public/sw.js services packages api community brands/*/tools
# (no output)
```

Denne skanningen ser etter tredjeparts sporings-SDK-er. Den viser ikke fravær av førsteparts bruksrapportering: Lolly Work støtter organisasjonstelemetri og en separat revisjonslogg, med egen policy og egne tester.

**9. Ingen tredjeparts DNS-resolver.** SEAL-sjekken i Lolly Verify sender aldri et oppslag gjennom en DNS-over-HTTPS-leverandør, fordi appen ikke har noen resolver:

```bash
grep -rnF --include='*.ts' --include='*.js' --include='*.mjs' \
  -e cloudflare-dns.com -e dns.google -e /dns-query \
  engine/src shells/*/src shells/chrome-extension shells/*/bridge-overrides \
  shells/web/public/sw.js services packages api community brands/*/tools
# (no output: outside this page and its built copies, the only place those
#  hostnames appear in the repo is tests/no-trackers.test.ts, the test that
#  bans them)
```

**10. Sertifikattjenesten fører ingen utstedelseslogg.** Identitets-CA-en fører ingen logg over det den har utstedt og ingen oversikt over identiteter: ingen stdout-linje, ingen webhook, intet sertifikatlager. Du kan søke etter fraværet:

```bash
grep -rn logIssuance services/ca api/ca
# (no output)
```

CA-en beholder kortvarig arbeidstilstand: bøtter for frekvensbegrensning lagrer hashede IP- og e-postnøkler i tidsvinduet sitt, og opptakslageret til en administrert installasjon beholder en nøkkelbasert identifikator og forespørselshash i høyst ti minutter. [Teknikken bak Content Credentials](/info/content-credentials-engineering.html#protocol) har detaljene.

<!--i:eti-flask-->
## Håndhevet av tester

Kildesjekkene ovenfor er også med i testsamlingen. [`tests/no-trackers.test.ts`](https://github.com/lolly-tools/lolly/blob/main/tests/no-trackers.test.ts) sjekker en lengre liste over navn på sporere enn skanningen ovenfor og stopper byggingen hvis:

- en analyse- eller sporings-SDK dukker opp noe sted i den leverte kildekoden den skanner, på tvers av kode for app, motor, server, utvidelse og verktøypakker;
- en tredjeparts DNS-over-HTTPS-resolver dukker opp i den kildekoden;
- CA-ens utstedelseslogg kommer tilbake, i kildekoden **eller** den genererte serverpakken;
- personvernerklæringen mister sine lovpålagte opplysninger (navngitt behandlingsansvarlig, rettslig grunnlag, rett til å klage).

Kjør dem selv i klonen (Node 22, 24 eller 26; denne filen trenger ikke `pnpm install`):

```bash
node --test tests/no-trackers.test.ts
# ✔ no analytics or tracking SDK appears anywhere in shipped source
# ✔ no third-party DNS-over-HTTPS resolver is contacted
# ✔ the certificate service logs no personal data
# ✔ privacy policy states a controller, a legal basis and a right to complain
```

Hele testsamlingen (`pnpm install && pnpm test`) kjører flere tusen til, inkludert kryptografitestene mot angrep som er beskrevet i [Sikkerhet & verifisering](/info/security.html).

<!--i:eti-eye-off-->
## Hva du ikke kan verifisere utenfra

- **Tilgangslogger hos verten.** Alle servere kan logge forespørslene de svarer på: IP-adresse, bane og tidspunkt. En ekstern probe kan ikke fastslå hvor lenge logger beholdes. Driftsansvarlig styrer logging, rotasjon og eksport og må opplyse om disse valgene. Lokal gjengivelse holder vanlige redigeringer på enheten din; valgfri servergjengivelse og delte arbeidsområdetjenester har de separate dataflytene personvernerklæringen beskriver.
- **At installasjonen kjører denne koden.** Du kan sjekke at kildekoden er ren og at atferden i drift samsvarer med kildekoden, og sjekkene ovenfor gjør begge deler. Nettplattformen tilbyr ikke attestering på binærnivå av en nettinstallasjon. Risikoreduserende tiltak er det offentlige kodelageret, de pålagte testene og sjekken uten nett: en manipulert installasjon som ringer hjem, feiler sjekk 1 og 2 med én gang.
- **Verktøyhooks.** Den valgfrie logikken til et innebygd verktøy gjennomgås i stedet for å isoleres i en sandkasse: den kjører i siden med mindre verktøyet velger en Worker. Alle verktøy på lolly.tools er førstepartsverktøy og gjennomgås før de leveres. [Trusselmodellen](/info/threat-model.html#trust-boundaries) beskriver hvor hooks kjører og hva som begrenser dem.

<!--i:eti-warning-->
## Hvis en sjekk mislykkes

Et avvik mellom denne siden og det du observerer, er en sikkerhetsrapport. Send den gjennom de private kanalene på [Sikkerhet & verifisering](/info/security.html#reporting-a-vulnerability). Vi praktiserer koordinert offentliggjøring og krediterer dem som rapporterer.
