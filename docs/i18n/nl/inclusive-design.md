# Inclusief ontwerp

Je kunt beweging verminderen, het contrast verhogen, tekst vergroten, kleurige voorbeelden verbergen en Lolly in meer dan 25 talen gebruiken. Deze instellingen veranderen de app en laten je exports zoals ze zijn.

*Laatst bijgewerkt: 30 december 2026*

> **Ons ethos.** Een opensourcecommunity is er voor ons allemaal. Software die iedereen
> kan lezen, draaien en veranderen, verdient die openheid pas als iedereen haar ook echt kan
> gebruiken, wat iemand ook ziet, hoort, verwerkt, spreekt of gelooft. Daarom zien wij
> rekening houden met elkaar als iets om te vieren, nooit als een compromis: een voorkeur die
> Lolly voor iemand rustiger, luider, groter of vertrouwder maakt, is geen
> mindere versie van het product. Het is het product, dat weer een van ons ontmoet
> op de plek waar die is.

::: cards
- <!--i:eti-sliders--> **[Vier schakelaars, één kaart](#accessibility-settings)** Reduce motion, High contrast, Large text en Hide colourful previews. Elk staat uit totdat je hem aanzet, en geen ervan raakt je canvas of exports.
- <!--i:eti-volume--> **[Rustiger of rijker](#turning-it-down-turning-it-up)** Maak de interface kalmer, of zet geluid en muziek juist aan. Elke laag heeft een eigen schakelaar.
- <!--i:eti-globe--> **[Jouw taal](#your-language)** Meer dan 25 talen, lay-outs van rechts naar links en elke taal in haar eigen schrift.
:::

<!--i:eti-pen-tool-->
## Je werk blijft van jou

Lolly is een creatieve tool: mensen maken hier dingen die bij hen passen. Daaruit volgt de regel voor elke aanpassing hieronder: **pas je de app aan, dan verandert je werk niet**.

Toegankelijkheidsvoorkeuren veranderen de interface van Lolly zelf: menu's, kaarten, navigatie en letters. Ze zijn zo gebouwd dat ze nooit in het canvas van een tool of in de exportstappen komen. Geautomatiseerde tests laten de build mislukken als de stijlen van een voorkeur daar toch komen.

<!--i:eti-sliders-->
## Toegankelijkheidsinstellingen

Lolly volgt de signalen van het systeem zelf, zoals de donkere modus en de voorkeur voor minder beweging. Formuliervelden volgen ook de systeemmodi voor verhoogd contrast en geforceerde kleuren, en de app voor iPhone en iPad volgt de tekstgrootte van het systeem. Daarnaast heeft Lolly vier eigen voorkeuren die je zelf aanzet, op één eenvoudige kaart in **Instellingen**:

- <!--i:pause--> **Reduce motion** zet overgangen, schuifbewegingen en geanimeerde versiering in de app uit. De instelling voor minder beweging van je besturingssysteem wordt nooit overschreven: een van beide is genoeg om de app rustig te maken, en zet je de schakelaar van Lolly uit, dan beslist het systeem weer. Staat hij aan, dan wisselt een veeg tijdens het presenteren nog steeds van dia, zonder dat de dia je vinger volgt. Geanimeerde exports bewegen precies zoals ze zijn ontworpen.
- <!--i:sunburst--> **High contrast** maakt randen, tekst en focusringen rond je werk duidelijker. Woorden in de hoofdkleur van je design system halen APCA Lc 75, en de focusring van het toetsenbord groeit naar 3px, met aan elke kant een strook in de paginakleur. Je merkkleuren en je canvas blijven precies zoals je ze hebt ingesteld.
- <!--i:font--> **Large text** maakt de letters en pictogrammen van de app een vijfde groter, en de bovenste rij en de standaardbediening groeien mee. Ook de documentatie volgt, in de app en op lolly.tools/info. Staat op een iPhone of iPad de tekstgrootte van het systeem hoger, dan geldt de grootste van de twee.
- <!--i:eyeoff--> **Hide colourful previews** vervangt de voorbeelden in de galerij door rustige kaarten met een pictogram en tekst, en dempt de miniaturen van projecten door kleur en contrast te halveren. Zo blijven ze herkenbaar zonder de drukte van al die kleuren. De volle kleur komt terug zodra je een tool opent. Prikkelend beeld zie je dus alleen op de plek waar je zelf wilt werken.

![De kaart Toegankelijkheid in Instellingen: vier eenvoudige schakelaars - Reduce motion, Hide colourful previews, High contrast en Large text - elk met een hulptip, daarna de keuze Rechts of Links voor de dominante hand en de schakelaar Geluid met de schuifregelaar Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Wat stilstaat bij Reduce motion
Bij minder beweging, of die nu van het systeem of van de schakelaar in Lolly komt:

- toont de begroeting bij het eerste bezoek de lolly meteen af, in plaats van hem te tekenen;
- blijft het beeldmerk van Lolly stilstaan terwijl een bestand wordt gelezen of een look wordt toegepast, en staan ook de lijntekeningen van dieren in lege ruimtes stil;
- tonen geanimeerde covers in de galerij een stilstaand beeld, en geeft Cover Flow op een telefoon geen tikje als een cover het midden passeert;
- verspringen de zoomcijfers van Design in één keer in plaats van te rollen;
- start de visualizer van de Neurospicy-speler niet, en liggen de niveaumeters plat;
- draait de shuffleknop van de muziekgenerator niet meer;
- volgen Jelly effects en Wobbly windows, als je ze aanzet, dezelfde instelling;
- luisteren de documentatiepagina's naar dezelfde schakelaar.
:::

Op dezelfde kaart staat **Dominante hand**. Op een vouwtelefoon, een iPhone Duo of een bijna vierkant aanraakscherm, waar Lolly een tool in twee vlakken toont, staat de bediening aan de kant waar je tekenhand niet is ([Vouwtelefoons en iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Je kunt dit nu meteen instellen: [open je instellingen voor toegankelijkheid](/#/settings?focus=a11y-section). In Instellingen heeft Toegankelijkheid een eigen plek in de lijst aan de zijkant. De zoekfunctie van de app vindt elke schakelaar met gewone woorden, zoals motion, contrast of bigger text. Zo vindt ook iemand die de pagina nu nauwelijks kan lezen de schakelaars.

Ook los van deze voorkeuren is de app gemaakt om met een toetsenbord en een schermlezer te werken:

- **Namen en toestanden.** De bediening heeft toegankelijke namen en laat weten of iets is ingedrukt, en wijzigingen worden aan schermlezers doorgegeven.
- **Routes met het toetsenbord.** Een link **Naar de inhoud springen** zet de focus op de inhoud van de pagina. Overlays sluiten met Escape, het tekengereedschap reageert op losse toetsen, de pijltoetsen verschuiven wat je hebt geselecteerd, en de toetsenbordfocus is zichtbaar, bij hoog contrast nog duidelijker.
- **Cover Flow.** Beweeg je de Cover Flow van de galerij, dan noemt je schermlezer de tool in het midden en de positie, zoals ‘Chart, 2 van 6’, zodra de covers stilstaan.
- **De begroeting bij het eerste bezoek.** Dat is een kleine kaart in een hoek van de galerij, geen dialoogvenster, dus ze pakt de focus niet: met het toetsenbord kom je de actie in leesvolgorde tegen, en Escape sluit de begroeting.
- **Een opgeslagen document openen.** De tool wordt pas aangekondigd als de editor invoer accepteert, dus wat je meteen daarna typt, gaat niet verloren. De kaart die tijdens het openen verschijnt, zet de focus op de titel, zodat een onbedoelde druk op spatie of Enter het openen niet afbreekt.
- **Draaiknoppen op de telefoon.** De schaalregelaars die Lolly Darkroom op een telefoon toont, zijn voor hulptechnologie gewone schuifregelaars. Ze reageren op de pijltoetsen, Page Up, Page Down, Home en End.
- **Leesbare accenten.** Woorden en pictogrammen die de app in de hoofdkleur van je design system tekent, krijgen een tint die op de vlakken van de app een contrast van minstens 4,5:1 haalt.

<!--i:eti-volume-->
## Rustiger of juist rijker

Neurodivergente mensen zijn niet één groep met één behoefte. Hetzelfde brein dat op een zware dag overspoeld raakt door een muur vol kleurige miniaturen, zoekt op een andere dag misschien juist sterke prikkels. Lolly helpt daarom in beide richtingen, en altijd omdat je er zelf voor kiest:

- <!--i:moon--> **Rustiger.** Reduce motion en Hide colourful previews brengen de interface terug tot pictogrammen, tekst en één accentkleur. Navigeren is dan rustig voor mensen met ADHD, autistische mensen en mensen met dyslexie die druk, wisselend beeld lastig vinden om te overzien. Wat je nodig hebt (favorieten, vastzetten, acties) blijft in de rustigere weergave gewoon staan.
- <!--i:neurobeat--> **Rijker.** Neurospicy-modus is een bewuste laag prikkels: focusmuziek die Lolly tijdens het spelen componeert, een sfeermixer met omgevingsgeluiden die je los van elkaar regelt, een visualizer en geluidseffecten in de interface, voor mensen die zich met veel prikkels het best concentreren. De modus staat standaard uit en speelt nooit iets voordat je erom vraagt.
- <!--i:sliders--> **Geluid heeft een vorm.** Sommige mensen verdragen natte, borrelende geluiden slecht, anderen juist tikken en krassen. Met een schuifregelaar onder de schakelaar Geluid verplaats je elk geluid van de interface tussen die twee: ronde druppels en bas aan de kant van Bouba, droge tikjes en metaal aan de kant van Kiki, en belletjes ertussenin. Elke kant laat weg waar de andere uit bestaat, en geen enkel geluid van de interface gebruikt een stem.
- <!--i:sliders--> **Geluid staat los.** Elke hoorbare laag heeft een eigen schakelaar. ‘Beeld rustig, geluid rijk’ kan dus, en andersom ook.

![Een kaart van een hulpprogramma op een telefoonscherm: een rustige tegel met pictogram en tekst waarop favoriet, vastzetten en info gewoon blijven staan](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![De Neurospicy-speler vastgezet over de app: de titel van het nummer en de afspeelknoppen met volume, een apart volume voor effecten en de sfeermixer met Wind, Birdsong en Crickets omhoog](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![De visualizer geopend over de app, die de muziek als één bewegend veld schildert, met eigen afspeel- en volumeknoppen](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Jouw taal

- <!--i:globe--> De interface en documentatie van Lolly zijn vertaald in meer dan 25 talen, en we **geven talen voorrang op basis van hoeveel mensen ze spreken**, niet op basis van omzet: Hindi, Bengaals, Urdu en Indonesisch kwamen in dezelfde rondes als Frans en Duits.
- <!--i:convert--> Schriften die van rechts naar links lopen, zoals het Arabisch, hebben een volledige lay-out van rechts naar links.
- <!--i:layers--> Talen zijn verschillend, niet uitwisselbaar. Indonesisch en Maleis zijn aparte catalogi, net als Traditioneel en Vereenvoudigd Chinees. Het taalkenmerk staat al vast voordat de pagina verschijnt, zodat Chinese tekens en reserveschriften kloppen voor jouw taal, en niet voor een taal die erop lijkt.
- <!--i:checklist--> Het taalmenu toont elke taal met haar eigen naam in haar eigen schrift en kan op aantal sprekers sorteren. Je hoeft dus nooit de Engelse naam van je taal te kennen. Staat je browser in een andere taal dan Lolly, dan biedt ook de begroeting bij het eerste bezoek een taalkeuze.

Nieuwe tekst komt bij de volgende vertaalronde in de andere talen. Tot die tijd staat ze in het Engels.

![De instellingen voor het uiterlijk in het Arabisch op een telefoonscherm: een volwaardige lay-out van rechts naar links, geen gespiegelde bijzaak](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Culturele inclusie

- <!--i:palette--> lolly.tools opent in [Lolly Demo](/info/lolly-demo.html), het eigen demo-design system van Lolly, en het neutrale Lolly Starter is één keuze verder. Lolly is er om onze identiteit, ons palet en onze lettertypen in een paar minuten door die van jou te vervangen.
- <!--i:pentool--> Geüploade lettertypen en Google Fonts worden in elk schrift correct gevormd. Namen, diakritische tekens en niet-Latijnse tekst komen dus als goed getekende omtrekken in de export, niet als lege vakjes of vervangende tekens. Schriften waarvoor Lolly nog geen lettertype heeft, zoals Tamil, Ethiopisch of Syrisch, staan in een PDF, EPS of WMF als afbeelding van de woorden. De [release-opmerkingen van 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) noemen de gevallen.
- <!--i:sparkle--> Emoji in je tekst komen uit een set die je zelf kiest, niet uit de set die toevallig op de machine staat, en elke set heeft een eigen vermelding. Krijgen ze de kleuren van je merk, dan houden huidtinten, vlaggen en eigen symbolen standaard hun eigen kleur.
- <!--i:people--> De teksten vermijden uitdrukkingen en verwijzingen naar één cultuur die slecht te vertalen zijn, en vertalers krijgen teksten zonder stukjes code.

<!--i:eti-monitor-->
## Wat Lolly nodig heeft

De webapp heeft WebGPU nodig om te starten: een browser die via HTTPS een WebGPU-adapter en -apparaat kan aanmaken. Sommige oudere apparaten en browsers vallen daardoor af. Lolly legt dat uit voordat er een tool opent. De melding noemt de browsers die werken, en in [Ondersteunde omgevingen](/info/supported-environments.html) staat wat we hebben gecontroleerd.

<!--i:eti-shield-check-->
## Onze ethische toezeggingen

- <!--i:lock--> **Privacy in het ontwerp.** Je werk blijft op je apparaat, er zitten geen trackers of analytics in de code, en de weinige netwerkverzoeken staan in het [Privacybeleid](/info/privacy.html). Voorkeuren voor toegankelijkheid en taal staan op je eigen apparaat en gaan alleen mee in een back-up of Sync-kopie die je zelf maakt: iemands beperking of taal is nooit telemetrie. De app haalt wel de vertaling voor je taal op van zijn eigen adres, net als elk ander onderdeel van de app.
- <!--i:server--> **Servers van organisaties staan hier los van.** Een Lolly Work-server, die een organisatie voor haar leden draait, kan gebruiksgegevens bewaren die uit labels bestaan, zoals een tool-id. De organisatie bepaalt het niveau en welke client verbinding maakt. De apps van Lolly zelf sturen nu niets, en deze gegevens bevatten nooit instellingen voor toegankelijkheid of taal. Zie [Telemetrie en dashboards](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Herkomst.** Exports kunnen Content Credentials bevatten, en inhoud die met AI is gemaakt, krijgt dat label. Het publiek verdient te weten hoe media zijn gemaakt, en makers verdienen tools waarmee ze kunnen aantonen dat hun werk van hen is. Zie [Ons standpunt over AI](/info/ai-stance.html).
- <!--i:check--> **Geen misleidend ontwerp.** Voorkeuren zijn gewone schakelaars die uitstaan totdat je ze kiest, en we volgen de gewoonten van het platform (het eigen scrollen, sneltoetsen van de browser, standaardvensters).
- <!--i:convert--> **Goed voor ieders werk.** Wat een tool op een zware dag bruikbaar maakt, maakt hem op elke andere dag sneller. Tools met vaste regels vragen bijna geen aandacht voor keuzes die een sjabloon al had moeten maken, en doordat het renderen op je apparaat gebeurt, werk je door bij een slechte verbinding of op een vergrendelde computer. [Hoe Lolly zich verhoudt](/info/positioning.html) gaat hier dieper op in.

<!--i:eti-flask-->
## Tests houden ons hieraan

Inclusief ontwerp is hier een beleid met tests. De engine, shells en communitytools zijn openbaar, dus je kunt elke bewering op deze pagina in de broncode nagaan. De tests laten de build mislukken als er een niet meer klopt:

- elk toegankelijkheidskenmerk komt er alleen bij: staat niets aan, dan is de gewone ervaring onveranderd;
- de stijlen van een voorkeur bereiken het canvas van een tool en de exportstappen nooit;
- de twee kopieën die de app van elke voorkeur heeft, blijven gelijk.

Botsen een aanpassing en een functie, dan ontwerpen we de functie opnieuw. Toen een instelling om voorbeelden te verbergen ook de acties op de kaarten van hulpprogramma's verborg, was de oplossing om de acties te laten staan.

Sluit iets in Lolly je uit, of het nu een ontbrekende taal is, een moment dat te veel is of een aanname die er ongemerkt in is geslopen, dan is dat een fout. Laat het ons weten: [fitzy@suse.com](mailto:fitzy@suse.com).
