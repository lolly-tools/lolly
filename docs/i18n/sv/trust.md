# Förtroende

Lolly skapar dina filer på din egen enhet. De här guiderna förklarar hur det fungerar och hur du kontrollerar det själv.

> **Internet är valfritt med Lolly: använd det när det hjälper, ge aldrig upp kontrollen.** Ett typsnitt du väljer, en plats du slår upp, en länk du delar: saker sker online bara för att du bad om det. Inget du skapar lämnar din enhet om du inte skickar det eller slår på en funktion som gör det, till exempel Sync. Appen frågar innan den laddar ner en AI-modell till enheten, och Lolly Design System Setup frågar innan det hämtar ett typsnitt från Google. Ingen lyssnar. Koppla från nätet, så fortsätter allt du har att fungera. **Friheten är ljuv.**

<!--i:eti-checklist-->
## Vad du kan kontrollera i dag

::: cards
- <!--i:eti-lock--> **[Dina filer stannar hos dig](/info/privacy.html)** Inget konto och ingen användaranalys. Integritetspolicyn listar varje förfrågan som appen kan göra.
- <!--i:eti-stamp--> **[Var en fil kommer ifrån](/info/content-credentials-identity.html)** Exporter signeras med Content Credentials som standard, och äldre intyg behålls.
- <!--i:eti-search--> **[Dolda data i en fil](/info/verify-yourself.html)** Se platsen, namnen och ändringarna i ett foto eller en PDF och ta sedan bort dem.
- <!--i:eti-sparkles--> **[Vad AI har skapat](/info/ai-features.html)** Bilder som Lolly genererar märks som skapade av AI.
- <!--i:eti-award--> **[Vems verk du har använt](/info/creative-rights.html)** Lolly registrerar licensen för varje källa och listar vilka du behöver ange.
- <!--i:eti-globe--> **[Vad en server kan se](/info/server-surface.html)** Varje tjänst, vad den tar emot och hur länge den behåller uppgifterna.
:::

<!--i:eti-stamp-->
## Kontrollera vilken fil som helst

Släpp en fil på [Lolly Verify](/#/verify). Kontrollen körs på din enhet.

![Lolly Verify med en AI-skapad bild av ett oväder. Intyget är intakt och filen är oförändrad](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Vad Lolly Verify kontrollerar](/info/what-verify-checks.html) förklarar varje resultat.

<!--i:eti-building-->
## När din organisation driver servern

En Lolly Work-server för en granskningslogg över inloggningar och andra styrda åtgärder, till exempel godkännanden. Den registrerar också vilka appversioner som ansluter och, medan du är inloggad, från vilka enheter. Användningssiffrorna listar verktygs-id:n och filformat, aldrig vad du skriver, och din organisation kan stänga av dem. Appen berättar detta när du ansluter. Se [Telemetri och instrumentpaneler](/info/work-telemetry.html).

<!--i:eti-search-->
## Alla guider

::: cols
## Dina filer och data

- [Integritetspolicy](/info/privacy.html)
- [Verifiera själv](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Kreativa rättigheter och krediter](/info/creative-rights.html)
- [Flytta ditt arbete in och ut](/info/data-transfer.html)
- [Innehållssuveränitet](/info/content-sovereignty.html)

## Vad vi tror på

- [Grundprinciper](/info/tenets.html)
- [Vår syn på AI](/info/ai-stance.html)
- [Input, inte imitation](/info/input-not-impersonation.html)
- [Lolly utan AI](/info/without-ai.html)
- [Inkluderande design](/info/inclusive-design.html)
- [Bytet vi aldrig gick med på](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Jättars axlar](/info/shoulders-of-giants.html)

## För en säkerhetsgranskning

- [Säkerhet och verifiering](/info/security.html)
- [Hotmodell](/info/threat-model.html)
- [Serverns attackyta](/info/server-surface.html)
- [Plattformssäkerhet i Lolly Work](/info/work-security-platform.html)
- [Var data lagras](/info/work-data-lifecycle.html)
- [AI-märkning och EU:s AI-förordning](/info/eu-ai-act.html)
- [Alla format som Lolly läser](/info/parser-inventory.html)
- [AI-belägg i Lolly Verify](/info/verify-ai-evidence.html)
- [Teknik bakom Content Credentials](/info/content-credentials-engineering.html)
:::

---

Lolly har [öppen källkod](https://github.com/lolly-tools/lolly), och en version som har släppts förblir gratis att använda. [Hur Lolly står sig](/info/positioning.html) visar licenserna.

**Vi byggde Lolly för oss själva.** SUSE behövde tusentals filer som följde varumärket, skapade utan att lämna något till externa tjänster. Så vi byggde ett verktyg som gör allt på enheten och släppte det som öppen källkod, precis som allt annat vi gör. Vi fortsätter att underhålla det eftersom vi använder det varje dag. **Du förbinder dig inte till något:** allt här fungerar med eller utan oss.

Har du hittat en sida här som inte stämmer med koden? [Öppna ett ärende](https://github.com/lolly-tools/lolly/issues), så rättar vi felet.
