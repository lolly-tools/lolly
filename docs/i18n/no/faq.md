# Spørsmål & svar

Vanlige spørsmål, gjengitt som utvidbare felt på `/info/start/faq.html`.

**Slik vedlikeholder du siden:** hver `##`-overskrift nedenfor er et spørsmål. Alt under overskriften,
frem til neste `##`, er svaret. Svarene bruker nettstedets enkle markdown:
skill avsnitt med en tom linje. Legg til, fjern eller endre rekkefølgen på spørsmål her og
kjør `pnpm run build:info` (eller `pnpm run dev:web`) på nytt.
Byggingen ignorerer alt over den første `##` (denne tittelen og disse merknadene).

Rekkefølgen er for førstegangsbrukere: haken først, deretter filene dine, så å hente
og kjøre Lolly, så organisasjoner, så hvordan det ble laget. Ankeret til hvert spørsmål
bygges fra det engelske spørsmålet på samme plass, så en oversettelse beholder den
engelske rekkefølgen.

## Hvorfor er det gratis? Hva er haken?

**Vi bygget Lolly for oss selv.** SUSE trengte tusenvis av filer i tråd med merkevaren, laget uten å overlate noe til eksterne tjenester. Derfor bygget vi et verktøy som gjør alt på enheten, og ga det ut som åpen kildekode, som alt annet vi lager. Vi fortsetter å vedlikeholde det fordi vi bruker det hver dag. **Det er ingen forpliktelser:** alt her fungerer med eller uten oss.

Hver utgitte versjon beholder lisensen for åpen kildekode, så ingen kan ta tilbake en kopi du allerede bruker.

## Hvor mye holder SUSE privat? (eller når trekkes teppet bort under oss)

Motoren, appene, skjemaene og de generelle verktøyene har åpen kildekode. SUSE holder varemerkene, de merkevaretilpassede verktøyene og koblingen mellom Lolly og SUSEs egne IT-systemer private.

Da et annet selskap lukket kildekoden til sin Linux for bedrifter i 2023, var SUSE med på å grunnlegge [OpenELA](https://openela.org) for å holde den koden åpen.

## Hvorfor navnet «Lolly Tools»?

I Australia, New Zealand og Storbritannia er en lolly et sukkertøy. Et verktøy ligger klart til du tar det opp, og Lolly verken kjører eller overvåker deg mellom hver gang.

## Hvorfor er alt grønt?

lolly.tools åpnes i [Lolly Demo](/info/lolly-demo.html), et eksempeldesignsystem med grønt som hovedfarge. Velg en annen [fargevariant](/info/colourways.html), eller bytt til ditt eget designsystem i [Innstillinger → Designsystemer](/#/settings?focus=design-systems-section).

## Kan jeg bruke min egen merkevare?

Ja. **Lolly Design System Setup** (`#/start`) bygger et designsystem fra én farge, en fil med designtokener eller et ferdig design. Deretter bruker alle verktøyene det designsystemet. [Legg inn merkevaren din](/info/quickstart.html#put-your-brand-in) viser stegene.

Et designsystem fra organisasjonen din har en lås og kan bare leses. Lag en redigerbar kopi hvis du vil endre det.

## Hvor er det jeg laget i går?

- **Du trykket på Lagre eller Lagre som:** åpne **Prosjekter** på startskjermen, i samme nettleser eller app.
- **Du trykket bare på Last ned:** se i nedlastingsmappen, og så i **Ressurser**.

[Finn og gjenopprett arbeidet ditt](/info/find-your-work.html) dekker alle tilfeller.

## Jeg lukket fanen. Er arbeidet mitt borte?

Lagret arbeid ligger i **Prosjekter**. Noen verktøy [lagrer mens du jobber](/info/find-your-work.html#which-tools-save-as-you-work), og ulagret arbeid fra dem ligger også i **Prosjekter**. I de andre verktøyene går ulagret arbeid tapt når du lukker fanen, så trykk på **Lagre som** først.

## Hvordan bytter jeg språk?

Åpne menyen øverst i hjørnet på startskjermen og velg **Språk**. Lolly har 27. Disse veiledningene har en egen språkknapp ved siden av søkefeltet.

## Hvordan fjerner jeg bakgrunnen i et bilde?

Legg bildet til i **Ressurser**, åpne det og velg **Fjern bakgrunn…**. Lolly lagrer en utklippet kopi, og bildet blir på enheten din. Har bildet en ensfarget bakgrunn, velger du **Fargenøkkel**. Den metoden krever ingen nedlasting.

## Kan jeg dele arbeidet mitt som en fil i stedet for en lenke?

Ja. Velg en **.lolly**-fil i delingsdialogen når arbeidet har dine egne bilder eller mye tekst. Én fil inneholder designet, bildene og, hvis du vil, verktøyet.

Navnet ditt tas med bare hvis profilen din tillater det. Lisensierte illustrasjoner utelates med mindre du tar dem med selv. [Dele arbeidet ditt](/info/using.html#sharing-your-work) forklarer hvert valg.

## Hva brukes profilopplysningene mine til?

De fyller ut verktøy som ber om dem, for eksempel navnet på et navneskilt. De blir på enheten din og tas ikke med i filene dine med mindre du slår på det valget. [Personvern](/info/privacy.html) lister opp hva Sync og Lolly Work sender.

## Hvordan får jeg mobil- eller skrivebordsappene?

[Lolly på enheten din](/info/install.html) har en veiledning og en nedlasting for hver telefon, hvert nettbrett og hver datamaskin.

Organisasjonen din kan også bygge sin egen kopi av appen: se [Byggeguiden](/info/build-guide.html).

## Lolly sier at det krever WebGPU. Hva kan jeg gjøre?

Lolly tegner med WebGPU, en grafikkfunksjon i oppdaterte nettlesere. Prøv dette i rekkefølge:

1. Oppdater nettleseren.
2. Slå på grafikk- eller maskinvareakselerasjon i innstillingene til nettleseren, og start den på nytt.
3. Bruk en [testet nettleser](/info/supported-environments.html).
4. På en Mac, iPhone eller iPad kan du [installere appen](/info/install.html).

## Kan Lolly redigere og gjengi Figma-, Penpot-, Illustrator- eller InDesign-filene mine?

Ja. I **Lolly Design** velger du **Importer et design** og deretter filen: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** eller **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, et Affinity-dokument eller **en hvilken som helst SVG**. Du trenger ingen konto, plugin eller lisens til en designapp.

Teksten kan fortsatt redigeres, og bildene legges i biblioteket ditt. [Importer et design](/info/design-import.html) lister opp hva som følger med fra hver app.

## Kan to personer arbeide på samme design uten internett?

Ja, på samme nettverk, også med mobil internettdeling. Den ene deler en invitasjon som en lenke, en QR-kode eller en kort kode, og den andre godtar den. For folk på ulike nettverk bruker du Lolly Work. Se [Jobbe sammen](/info/collaborate.html).

## Hvordan slår jeg en funksjon på eller av?

Åpne [Innstillinger → Flere alternativer](/#/settings?focus=feature-flags-section) og bruk bryterne. Organisasjonen din kan sette noen av dem for deg, og de er merket.

## Hva skiller hjelpeverktøy fra verktøy?

Et verktøy lager noe nytt. Et hjelpeverktøy gjør én jobb på en fil du allerede har, som å komprimere en PDF, konvertere et bilde eller fjerne skjulte data. Filen blir på enheten din, så en kontrakt eller et familiebilde havner ikke på et nettsted du ikke kjenner. [Se hjelpeverktøyene](/info/utilities.html).

![Fanen med hjelpeverktøy, med kort for Lolly Compare, Lolly Convert, Prepare for sharing og Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Kan organisasjonen vår bruke SSO, delte prosjekter og godkjenninger?

Ja, med **Lolly Work**, en server med åpen kildekode som organisasjonen din kjører. Den gir enkel pålogging, delte prosjekter og ressurser, godkjenninger og revisjonsposter.

Hvis organisasjonen din allerede har Lolly Work, leser du [Bruk Lolly i organisasjonen din](/info/organisation.html). Skal du sette opp en server, begynner du med [Distribuer Lolly Work](/info/work-deployment.html).

## Hvilke hindringer kan jeg vente når vi tar i bruk Lolly?

Å endre måten et team jobber på, tar lengre tid enn installasjonen. Noen må sette opp designsystemet og de første malene. Begynn med noe teamet ditt lager ofte, og sammenlign den gamle versjonen med den nye.

[Innføring og styring](/info/adoption-governance.html) handler om roller, pilotprosjekter og hva du bør måle.

## Ble Lolly «vibe-kodet»?

Mennesker og AI-modeller har bygget Lolly sammen. Et menneske laget arkitekturen, gjennomgikk koden og styrte det visuelle uttrykket. Flere modeller fra ulike selskaper hjalp til med kode, research og, mange steder, innholdet.

Et sikkerhetsvarsel med høy eller kritisk alvorlighet i en av Lollys avhengigheter stopper en utgivelse. Et unntak krever godkjenning og en skriftlig begrunnelse. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) lister opp de gjeldende og forklarer hvordan du melder fra om en sårbarhet.

Bygget avviser også formuleringer som virker skrevet av en maskin, i kodekommentarene, appen og denne dokumentasjonen, for å holde teksten enkel. En bivirkning er at en detektor kan få vanskeligere for å avgjøre hvilken tekst en modell har skrevet. Det var ikke hensikten.

**Opplysninger om generativ AI:**

- **LLM-skrevet kode:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (denne listen kan utvides)
- **LLM-utforsking:** Gemini 3.1, Fable, Codex Astra
- **Dokumentasjon:** Sonnet 5
- **Biblioteker med åpen kildekode:** De respektive forfatterne, oppgitt i SBOM-en, kommentarer og filhoder

Denne listen omfatter ikke modeller som er inkludert i Lollys kildekode.

**Menneskelige bidrag:**
- **Idéutvikling, gjennomgang og tilbakemeldinger:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot-fellesskapet, Tim Hildred (listen er ikke uttømmende)
- **Arkitektur, kunstnerisk ledelse & opprydding i KI-rusk:** Andy Fitzsimon

## Hvor ble det av verktøyene med SUSE-profil?

De ligger i et privat repositorium fordi de inneholder SUSEs varemerker. En offentlig kopi av Lolly har de generelle verktøyene og et tomt designsystem som du kan fylle ut.

## Hvilken smak har Lolly-logoen?

Lime, mint eller eple, alt etter hvem du spør.

## Hva mener Lolly med innholdssuverenitet?

Du bestemmer hvordan innholdet ditt lages, lagres og flyttes og hvilke systemer det går gjennom. [Innholdssuverenitet](/info/content-sovereignty.html) forklarer hver kontroll og hvor grensene går.

## Kan vi beholde vårt eksisterende DAM?

Ja. Et støttet DAM kan fortsatt være den autoritative kilden mens Lolly Work kobler utvalgte ressurser til Lolly-verktøy. Tilgang til kilden, tillatte endringer, bruksrettigheter og godkjenning av det ferdige resultatet er separate beslutninger. [Bruk Lolly med ditt eksisterende DAM](/info/use-with-dam.html) forklarer oppsettet, og [SUSEs erfaring med Brandfolder](/info/suse-brandfolder.html) dokumenterer vellykket bruk under innføringen.
