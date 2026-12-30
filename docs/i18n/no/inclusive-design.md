# Inkluderende design

Du kan redusere bevegelse, øke kontrasten, gjøre teksten større, skjule fargerike forhåndsvisninger og bruke Lolly på mer enn 25 språk. Disse innstillingene endrer appen og lar eksportene dine være som de er.

*Sist oppdatert: 30. desember 2026*

> **Grunntanken vår.** Et fellesskap for åpen kildekode omfatter oss alle. Programvare som hvem som helst
> kan lese, kjøre og endre, er først virkelig åpen når hvem som helst faktisk kan bruke
> den, uansett hva de ser, hører, bearbeider, snakker eller tror på. Derfor ser vi på
> tilpasning som en form for feiring, aldri som et kompromiss: en innstilling som
> gjør Lolly roligere, livligere, større eller mer kjent for noen, er ikke en
> dårligere utgave av produktet. Den er produktet, som møter enda en av oss der
> vi er.

::: cards
- <!--i:eti-sliders--> **[Fire brytere, ett kort](#accessibility-settings)** Reduce motion, High contrast, Large text og Hide colourful previews. Alle er av til du slår dem på, og ingen av dem når lerretet eller eksportene dine.
- <!--i:eti-volume--> **[Roligere eller rikere](#turning-it-down-turning-it-up)** Demp grensesnittet, eller skru opp lyd og musikk. Hvert lag har sin egen bryter.
- <!--i:eti-globe--> **[Språket ditt](#your-language)** Mer enn 25 språk, oppsett fra høyre til venstre og hvert språk skrevet med sitt eget skriftsystem.
:::

<!--i:eti-pen-tool-->
## Arbeidet ditt er fortsatt ditt

Lolly er et kreativt verktøy: folk kommer hit for å lage ting som representerer dem. Det gir regelen for alle tilpasningene nedenfor: **når du justerer appen, endres aldri arbeidet ditt**.

Innstillingene for tilgjengelighet endrer stilen på Lollys eget grensesnitt: menyer, kort, navigasjon og tekst. De er bygd for aldri å nå inn i verktøylerretet eller eksportstadiene, og automatiske tester stopper byggingen hvis stilene fra en innstilling når noen av delene.

<!--i:eti-sliders-->
## Innstillinger for tilgjengelighet

Lolly følger signalene fra plattformen, som systemets mørke modus og innstillingen for redusert bevegelse. Skjemafelt følger også systemets moduser for økt kontrast og tvungne farger, og appen for iPhone og iPad følger tekststørrelsen i systemet. I tillegg har Lolly fire egne valgfrie innstillinger, på ett enkelt kort i **Innstillinger**:

- <!--i:pause--> **Reduce motion** slår av overganger, skyvebevegelser og animert pynt i appen. Den overstyrer aldri innstillingen for redusert bevegelse i operativsystemet: det holder at én av dem er på for å roe appen, og slår du av Lollys bryter, gjelder systemets innstilling igjen. Når den er på, skifter et sveip i presentasjonsmodus fortsatt lysbilde, men lysbildet følger ikke fingeren. Animerte eksporter beveger seg akkurat som de er laget.
- <!--i:sunburst--> **High contrast** gjør kanter, tekst og fokusringer rundt arbeidet ditt tydeligere. Ord som tegnes i hovedfargen til designsystemet ditt, når APCA Lc 75, og fokusringen for tastaturet blir 3px med et bånd i sidefargen på hver side. Merkevarefargene og lerretet er akkurat som du har satt dem.
- <!--i:font--> **Large text** gjør teksten og ikonene i appen en femdel større, og den øverste raden og standardkontrollene vokser med dem. Dokumentasjonen følger også med, både i appen og på lolly.tools/info. På en iPhone eller iPad med større tekst i systemet gjelder den største av de to.
- <!--i:eyeoff--> **Hide colourful previews** bytter ut forhåndsvisningene i galleriet med rolige kort med ikon og tekst, og demper miniatyrbildene av prosjektene ved å halvere farge og kontrast, så du kjenner dem igjen uten fargestøyen. Fargene er tilbake med en gang du går inn i et verktøy, så sterke bilder vises bare der du har valgt å arbeide.

![Kortet Tilgjengelighet i Innstillinger: fire enkle brytere - Reduce motion, Hide colourful previews, High contrast og Large text - hver med et hjelpetips, og så valget Dominant hånd, høyre eller venstre, og Lyd-bryteren med glidebryteren Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Hva Reduce motion holder i ro
Med Reduce motion på, enten fra systemet eller fra Lollys egen bryter:

- viser hilsenen ved første besøk en ferdig slikkepinne i stedet for å tegne den;
- står Lolly-merket stille mens det leser en fil eller tar i bruk et utseende, og strektegningene av dyr i tomme rom står stille;
- viser animerte omslag i galleriet et stillbilde, og på en telefon gir ikke Cover Flow et lite rykk når omslagene passerer midten;
- skifter zoomtallene i Design med en gang i stedet for å rulle;
- starter ikke visualiseringen i Neurospicy-spilleren, og nivåmålerne ligger flatt;
- snurrer ikke lenger knappen for tilfeldig valg i musikkgeneratoren;
- følger Jelly effects og Wobbly windows, når du slår dem på, den samme innstillingen;
- leser dokumentasjonssidene den samme bryteren.
:::

Det samme kortet har **Dominant hånd**. På en brettetelefon, en iPhone Duo eller en nesten kvadratisk berøringsskjerm, der Lolly viser et verktøy i to ruter, er kontrollene på motsatt side av hånden du tegner med ([Brettetelefoner og iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Du kan stille inn dette med en gang: [åpne innstillingene for tilgjengelighet](/#/settings?focus=a11y-section). I Innstillinger har Tilgjengelighet sin egen linje i sidelisten, og søket i appen finner hver bryter med ordene folk bruker, som bevegelse, kontrast eller større tekst. Da kan også den som knapt kan lese siden slik den er, finne bryterne.

Appen er også bygd for å virke med tastatur og skjermleser:

- **Navn og tilstander.** Kontrollene har tilgjengelige navn og viser om de er trykket inn, og endringer blir lest opp av skjermlesere.
- **Med tastaturet.** Lenken **Skip to content** flytter fokus til innholdet på siden. Overlegg lukkes med Escape, tegneverktøyene svarer på enkelttaster, piltastene flytter det du har valgt, litt om gangen, og tastaturfokus er synlig, enda tydeligere med høy kontrast.
- **Cover Flow.** Når du flytter på Cover Flow i galleriet, leser skjermleseren opp verktøyet i midten og plassen det har, for eksempel «Chart, 2 av 6», når omslagene har stoppet.
- **Hilsenen ved første besøk.** Den er et lite kort i et hjørne av galleriet, ikke en dialog, så den tar ikke fokus: tastaturet når handlingen i leserekkefølge, og Escape legger bort hilsenen.
- **Når du åpner et lagret dokument.** Verktøyet leses opp først når redigeringen tar imot det du skriver, så ingenting du skriver rett etterpå, går tapt. Kortet som viser at dokumentet åpnes, setter fokus på tittelen, så et tilfeldig trykk på mellomrom eller Enter ikke kan avbryte.
- **Skalahjul på telefon.** Hjulene Lolly Darkroom viser på en telefon, er vanlige glidebrytere for hjelpemidler og svarer på piltastene, Page Up, Page Down, Home og End.
- **Lesbare aksentfarger.** Ord og ikoner som appen tegner i hovedfargen til designsystemet ditt, bruker en nyanse med en kontrast på minst 4,5:1 mot flatene i appen.

<!--i:eti-volume-->
## Skru ned eller skru opp

Nevrodivergente er ikke én gruppe med ett behov. Den samme hjernen som blir overveldet av en vegg av fargerike miniatyrbilder på en tung dag, kan søke sterke sanseinntrykk på en annen. Derfor tilpasser Lolly seg i begge retninger, alltid etter ditt eget valg:

- <!--i:moon--> **Skru ned.** Reduce motion og Hide colourful previews forenkler grensesnittet til ikoner, tekst og én aksentfarge. Navigasjonen blir rolig for folk med ADHD, autister og dyslektikere som synes tette, varierte bilder er vanskelige å skanne. Ingenting du trenger (favoritter, festing, handlinger), forsvinner i den roligere utgaven.
- <!--i:neurobeat--> **Skru opp.** Neurospicy-modus er et bevisst sanselag, med konsentrasjonsmusikk som Lolly komponerer mens den spilles, en atmosfæremikser med bakgrunnslyder du kan stille hver for seg, en visualisering og lydeffekter i grensesnittet, for dem som konsentrerer seg best med mange inntrykk. Den er av som standard og spiller aldri før du ber om det.
- <!--i:sliders--> **Lyden har en form.** Noen synes våte, boblende lyder er vanskelige å tåle, og andre har det slik med tikk og skrap. Derfor flytter en glidebryter under Lyd-bryteren alle lydene i grensesnittet mellom de to: runde dråper og bass i Bouba-enden, tørre tikk og metall i Kiki-enden, og klokkespill imellom. Hver ende utelater det den andre er laget av, og ingen lyd i grensesnittet bruker en stemme.
- <!--i:sliders--> **Lyden kan skilles ut.** Hvert lydlag har sin egen bryter, så «rolig bilde, rik lyd» og det motsatte er like mulig.

![Et kort for et hjelpeverktøy på en skjerm så bred som en telefon: en rolig flis med ikon og tekst som beholder favoritt, festing og info](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Neurospicy-spilleren festet over appen: tittelen på sporet og avspillingskontrollene med volumknapp, et eget Effects-volum og Atmosphere-mikseren med Wind, Birdsong og Crickets skrudd opp](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Visualiseringen åpen over appen, der musikken males som et felt i full bevegelse, med egne kontroller for avspilling og volum](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Språket ditt

- <!--i:globe--> Grensesnittet og dokumentasjonen til Lolly er oversatt til mer enn 25 språk, og vi **prioriterer språk etter hvor mange som snakker dem**, ikke etter inntekten i markedet: hindi, bengali, urdu og indonesisk kom i de samme bølgene som fransk og tysk.
- <!--i:convert--> Skriftsystemer som går fra høyre til venstre, som arabisk, har et fullt oppsett fra høyre til venstre.
- <!--i:layers--> Språk er forskjellige og kan ikke byttes om. Indonesisk og malayisk er egne kataloger, tradisjonell og forenklet kinesisk er egne kataloger, og språkattributtet settes før siden tegnes første gang, slik at han-tegn og reserveskrifter vises riktig for ditt språk og ikke for et som ligner.
- <!--i:checklist--> Språkmenyen viser hvert språk med sitt eget navn og sin egen skrift og kan sorteres etter antall som snakker det, så du trenger aldri å vite hva språket ditt heter på engelsk. Når språket i nettleseren er et annet enn det i Lolly, tilbyr også hilsenen ved første besøk et språkvalg.

Ny tekst når de andre språkene i neste oversettelsesrunde. Tekst som er lagt til siden forrige runde, står på engelsk til da.

![Innstillingene for utseende på arabisk på en skjerm så bred som en telefon: et oppsett laget for å gå fra høyre til venstre, ikke bare speilvendt i etterkant](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Kulturell inkludering

- <!--i:palette--> lolly.tools åpnes i [Lolly Demo](/info/lolly-demo.html), Lollys eget demodesignsystem, og det nøytrale Lolly Starter er bare et bytte unna. Lolly finnes for at din egen identitet, palett og skrift skal erstatte vår på noen minutter.
- <!--i:pentool--> Opplastede skrifter og Google-skrifter formes riktig i alle skriftsystemer, så navn, diakritiske tegn og ikke-latinsk tekst eksporteres som riktig tegnede omriss, ikke som tomme firkanter eller erstatninger. Skriftsystemer Lolly ikke har noen skrift for ennå, som tamil, etiopisk eller syrisk, legges i en PDF, EPS eller WMF som et bilde av ordene; [utgivelsesmerknadene for 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) lister tilfellene.
- <!--i:sparkle--> Emoji i teksten din tegnes fra et sett du velger, ikke fra det maskinen tilfeldigvis har, og hvert sett har sin egen kreditering. Når en merkevarebehandling farger dem på nytt, beholder hudtoner, flagg og egne symboler fargene sine som standard.
- <!--i:people--> Tekstene unngår idiomer og kulturbundne referanser som er vanskelige å oversette, og oversetterne får tekstene uten biter av markup.

<!--i:eti-monitor-->
## Hva Lolly trenger for å kjøre

Nettappen trenger WebGPU for å starte: en nettleser som kan opprette en WebGPU-adapter og -enhet, over HTTPS. Det utelukker noen eldre enheter og nettlesere, og Lolly forklarer kravet før et verktøy åpnes. Meldingen viser hvilke nettlesere som virker, og [Støttede miljøer](/info/supported-environments.html) viser hva som er sjekket.

<!--i:eti-shield-check-->
## Etiske forpliktelser

- <!--i:lock--> **Personvern i arkitekturen.** Arbeidet ditt blir på enheten, det er ingen sporing eller analyse i koden, og de få nettverkskontaktene står i [personvernerklæringen](/info/privacy.html). Innstillinger for tilgjengelighet og språk lagres på din egen enhet og kopieres bare til en sikkerhetskopi eller Sync-kopi du lager selv: funksjonsnedsettelsen eller språket til en person er aldri telemetri. Appen henter oversettelsen til språket ditt fra sin egen adresse, som alle andre deler av appen.
- <!--i:server--> **Organisasjonens servere er noe annet.** En Lolly Work-server, som en organisasjon drifter for medlemmene sine, kan lagre brukshendelser som består av merkelapper som ID-en til et verktøy, på et nivå organisasjonen bestemmer, fra en klient organisasjonen kobler til. Lollys egne apper sender den ingen i dag, og hendelsene inneholder aldri innstillinger for tilgjengelighet eller språk; se [Telemetri og dashbord](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Opphav.** Eksporter kan ha Content Credentials, og AI-generert innhold er merket som det. Publikum fortjener å vite hvordan noe er laget, og skapere fortjener verktøy som kan bevise at arbeidet er deres. Se [Vårt syn på AI](/info/ai-stance.html).
- <!--i:check--> **Ingen skjulte triks.** Innstillingene er enkle brytere som er av til du velger dem, og vanene fra plattformen (vanlig rulling, snarveier i nettleseren, standarddialoger) blir respektert.
- <!--i:convert--> **Bra for arbeidet til alle.** Det som gjør et verktøy brukbart på en tung dag, gjør det raskere alle andre dager. Verktøy som bygger på rammer, bruker nesten ikke av oppmerksomheten din på valg en mal burde ha tatt, og gjengivelse på enheten holder deg i arbeid på en dårlig forbindelse eller en maskin med strenge begrensninger. [Hvordan Lolly måler seg](/info/positioning.html) forklarer dette grundigere.

<!--i:eti-flask-->
## Testene holder oss til dette

Inkluderende design er her en policy med tester. Motoren, skallene og fellesverktøyene er offentlige, så alle påstander på denne siden kan kontrolleres i kildekoden, og testene stopper byggingen når en av dem ikke lenger stemmer:

- hvert tilgjengelighetsattributt er et tillegg, så når ingenting er slått på, er den vanlige opplevelsen uendret;
- ingen stiler fra en innstilling når verktøylerretet eller eksportstadiene;
- appens to kopier av hver innstilling holdes like.

Når en tilpasning og en funksjon kommer i konflikt, lager vi funksjonen på nytt. Da en innstilling for å skjule forhåndsvisninger også skjulte handlingene på kortene for hjelpeverktøy, var løsningen å beholde handlingene.

Hvis noe i Lolly stenger deg ute, enten det er et språk som mangler, et overveldende øyeblikk eller en antakelse vi har bygd inn uten å merke det, er det en feil. Si fra: [fitzy@suse.com](mailto:fitzy@suse.com).
