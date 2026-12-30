# Tillit

Lolly lager filene dine på din egen enhet. Disse veiledningene forklarer hvordan det virker, og hvordan du kan sjekke det selv.

> **Internett er valgfritt med Lolly: bruk det når det hjelper, men gi aldri fra deg kontrollen.** En skrift du velger, et sted du slår opp, en lenke du deler: ting skjer på nett bare fordi du ba om det. Ingenting du lager, forlater enheten din med mindre du sender det eller slår på en funksjon som gjør det, som Sync. Appen spør før den laster ned en AI-modell til enheten, og Lolly Design System Setup spør før det henter en skrift fra Google. Ingen lytter. Koble fra nettet, og alt du har, fortsetter å virke. **Frihet er søtt.**

<!--i:eti-checklist-->
## Dette kan du sjekke i dag

::: cards
- <!--i:eti-lock--> **[Filene dine blir hos deg](/info/privacy.html)** Ingen konto og ingen analyseverktøy. Personvernerklæringen lister opp hver forespørsel appen kan gjøre.
- <!--i:eti-stamp--> **[Hvor en fil kommer fra](/info/content-credentials-identity.html)** Eksporter signeres med Content Credentials som standard, og eldre Content Credentials beholdes.
- <!--i:eti-search--> **[Skjulte data i en fil](/info/verify-yourself.html)** Se stedet, navnene og endringene i et bilde eller en PDF, og fjern dem.
- <!--i:eti-sparkles--> **[Hva AI har laget](/info/ai-features.html)** Bilder som Lolly genererer, merkes som laget av AI.
- <!--i:eti-award--> **[Hvem som har laget det du brukte](/info/creative-rights.html)** Lolly registrerer lisensen til hver kilde og lister opp krediteringene du trenger.
- <!--i:eti-globe--> **[Hva en server kan se](/info/server-surface.html)** Hver tjeneste, hva den mottar og hvor lenge den beholder dataene.
:::

<!--i:eti-stamp-->
## Sjekk hvilken som helst fil

Slipp en fil på [Lolly Verify](/#/verify). Kontrollen kjører på enheten din.

![Lolly Verify med et bilde av et uvær laget av AI. Signaturen er intakt, og filen er uendret](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Hva Lolly Verify sjekker](/info/what-verify-checks.html) forklarer hvert resultat.

<!--i:eti-building-->
## Når organisasjonen din kjører serveren

En Lolly Work-server fører en revisjonslogg over innlogginger og andre styrte handlinger, som godkjenninger. Den registrerer også hvilke appversjoner som kobler seg til og, mens du er logget inn, fra hvilke enheter. Brukstallene viser verktøy-ID-er og filformater, aldri det du skriver, og organisasjonen din kan slå dem av. Appen sier fra når du kobler til. Se [Telemetri og dashbord](/info/work-telemetry.html).

<!--i:eti-search-->
## Alle veiledninger

::: cols
## Filene og dataene dine

- [Personvernerklæring](/info/privacy.html)
- [Verifiser selv](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Kreative rettigheter og kreditering](/info/creative-rights.html)
- [Flytt arbeidet ditt inn og ut](/info/data-transfer.html)
- [Innholdssuverenitet](/info/content-sovereignty.html)

## Hva vi tror på

- [Grunnprinsipper](/info/tenets.html)
- [Vårt syn på AI](/info/ai-stance.html)
- [Innspill, ikke etterligning](/info/input-not-impersonation.html)
- [Lolly uten AI](/info/without-ai.html)
- [Inkluderende design](/info/inclusive-design.html)
- [Byttehandelen vi aldri gikk med på](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [På skuldrene til giganter](/info/shoulders-of-giants.html)

## Til en sikkerhetsvurdering

- [Sikkerhet og verifisering](/info/security.html)
- [Trusselmodell](/info/threat-model.html)
- [Serverens angrepsflate](/info/server-surface.html)
- [Plattformsikkerhet i Lolly Work](/info/work-security-platform.html)
- [Hvor dataene lagres](/info/work-data-lifecycle.html)
- [AI-merking og EUs AI-forordning](/info/eu-ai-act.html)
- [Alle formater Lolly leser](/info/parser-inventory.html)
- [AI-bevis i Lolly Verify](/info/verify-ai-evidence.html)
- [Content Credentials-teknikk](/info/content-credentials-engineering.html)
:::

---

Lolly har [åpen kildekode](https://github.com/lolly-tools/lolly), og en utgitt versjon er alltid gratis å bruke. [Hvordan Lolly måler seg](/info/positioning.html) har lisensene.

**Vi bygget Lolly for oss selv.** SUSE trengte tusenvis av filer i tråd med merkevaren, laget uten å overlate noe til eksterne tjenester. Derfor bygget vi et verktøy som gjør alt på enheten, og ga det ut som åpen kildekode, som alt annet vi lager. Vi fortsetter å vedlikeholde det fordi vi bruker det hver dag. **Det er ingen forpliktelser:** alt her fungerer med eller uten oss.

Har du funnet en side her som ikke stemmer med koden? [Meld fra om det](https://github.com/lolly-tools/lolly/issues), så retter vi feilen.
