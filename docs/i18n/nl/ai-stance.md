# Ons standpunt over AI

Lolly is gebouwd midden in de grootste verandering in hoe media worden gemaakt sinds de drukpers, door mensen die niet in paniek zijn over AI en ook niet ademloos naar de technologie kijken. Dit is het standpunt van het project, met het mechanisme achter elke toezegging, zodat je kunt controleren in plaats van vertrouwen.

> "We drinken alsof de kraan elk moment droog kan komen te staan. Dat zal niet gebeuren - de AI van vandaag is de slechtste die er ooit zal zijn. Als we de overstroming overleven, zal dat niet zijn door op te potten wat er in de roestige watertank onder aan de heuvel zit, vol bezinksel. Het zal zijn door ***ons*** land te irrigeren en terug te winnen voor een welvarende toekomst."
>
> - Andy Fitzsimon, bijdrager aan Lolly

![Een supercelstorm barst los boven een boerderij in de outback - de tank en schuren eronder, terwijl het overstromingswater al geulen trekt door het droge weiland](/info/the-flood.webp)

%file{Gemini_Generated_Image_vmy7thvmy7thvmy7.png} door %entity{Gemini} gegenereerde afbeelding %sig{signed by %entity{Google LLC}} %entity{Lolly} %act{opened}, %act{watermarked} en %act{exported to WebP} als %file{the-flood.webp} %detail{10.6 MB down to 0.8 MB} %sig{signed by %entity{Lolly}} [Controleer dit nu](/#/verify?src=%2Finfo%2Fthe-flood.webp)

Om precies te zijn, want deze pagina betoogt dat precisie ertoe doet: de afbeelding hierboven is gegenereerd, niet gefotografeerd. Er is geen camera op die boerderij gericht, want er is geen boerderij. Ze verbeeldt landelijk Queensland, Australië, met een prompt uit het Verenigd Koninkrijk, gegenereerd in een datacenter in de Verenigde Staten. Ze probeert een plek getrouw weer te geven zonder een vastlegging ervan te zijn, en dat onderscheid is de hele reden dat de afbeelding Content Credentials bevat.

Zo ziet dat eruit wanneer je het bestand controleert. Negen stappen blijven in het bestand bewaard: vijf vastgelegd door Google bij het genereren en watermerken van de afbeelding, daarna vier vastgelegd door Lolly bij het openen, aanmaken, markeren en converteren van de versie op deze pagina. Lolly heeft niets gegenereerd, en de vermelding zegt dat ook.

![De wijzigingsgeschiedenis die Lolly terugleest uit het afgewerkte bestand - vijf stappen vastgelegd door Google, daarna vier door Lolly, eindigend in de WebP op deze pagina](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1440&height=1400&dpi=192&waitMs=6000&walker=1&format=svg&waitSelector=.valid-steps&drive=click%3A.valid-steps%20%3E%20summary%3Bwait%3A600&css=.valid-steps-list%7Bmax-height%3Anone%21important%7D.valid-steps%7Bpadding%3A16px%7D&cropSelector=.valid-steps&dark=1&filename=ai-stance-change-history)

In Andy's beeld is een houding van schaarste tegenover AI bedorven tankwater drinken terwijl overstromingswater over de vlakten raast. Gegenereerde inhoud staat op het punt praktisch oneindig te worden. Wanneer iets oneindig wordt, verschuift de waarde naar wat eromheen schaars blijft: vertrouwen, herkomst, samenhang in de huisstijl en menselijk oordeel. Lolly is geen grotere emmer voor de overstroming. Het is irrigatie: kanalen die het water sturen en grond waar daadwerkelijk iets groeit.

<!--i:eti-checklist-->
## Het standpunt, in vijf toezeggingen

- <!--i:layers--> **AI is welkom als invoer, nooit onder een valse identiteit.** Agents zijn volwaardige gebruikers van Lolly: ze gebruiken dezelfde tools als mensen, via de [MCP-server](/info/mcp.html) en [URL-modus](/info/url-mode.html), binnen precies dezelfde beperkingen. Wat geen enkele agent mag doen, is zijn uitvoer voor iets anders laten doorgaan dan het is. [Invoer, geen valse identiteit](/info/input-not-impersonation.html) trekt die grens.
- <!--i:shieldcheck--> **AI maakt zichzelf kenbaar.** Wanneer AI de pixels heeft gegenereerd, vermeldt de export dat: een machineleesbare verklaring in de Content Credentials van het bestand en een zichtbaar AI-label wanneer iemand het bestand verifieert. Wanneer media die je als door AI gemaakt hebt aangemerkt in een ontwerp worden geplaatst, vermeldt de eigen credential van de export dat ook: een herkomstmarkering voor samengestelde inhoud en een ondertekende, machineleesbare AI-vermelding. Lolly leest en toont ook de AI-verklaringen van bestanden die elders zijn gemaakt, en signaleert wanneer er waarschijnlijk een SynthID-watermerk aanwezig is, door de verklaring te lezen, niet het watermerk zelf. Dezelfde regel geldt voor Lolly's eigen herschrijver op het apparaat: elke zin die hij schrijft bevat een openbaar statistisch watermerk in de woordkeuze, hier en in de tool vermeld, zodat tekst die een model schreef zichzelf blijft bekendmaken, zelfs als plattetekstkopie, en iedereen die tekst kan controleren in [Lolly Verify](/#/verify) ([hoe de controle werkt](/info/what-verify-checks.html#text-reworded-by-lolly)). De methode is bewust openbaar: verificatie voor iedereen, geheimen voor niemand. Het publiek verdient het om te weten hoe media zijn gemaakt.
- <!--i:check--> **Herkomst staat standaard aan.** Exports bevatten standaard [Content Credentials](/info/content-credentials-identity.html), niet als een weggestopte instelling. De keten omvat bewerkingen en bronmateriaal, zodat de geschiedenis van een werk met het werk meegaat. Je kunt [dit zelf controleren](/info/verify-yourself.html) bij elk bestand dat Lolly maakt.
- <!--i:people--> **Mensen blijven de auteurs.** De woorden, de afbeelding, het palet, de beslissing die een oordeel vereiste: tools schalen dat oordeel en vervangen nooit de persoon. De vervelende onderdelen worden geautomatiseerd: de huisstijlcontrole, het opnieuw exporteren op elk formaat, het handmatig lokaliseren. Wat overblijft is het auteurschap.
- <!--i:globe--> **Kanalen, geen emmers.** De modellen van vandaag zijn de ondergrens, niet het plafond, dus we weigeren iets te bouwen waarvan de waarde afhangt van het oppotten van toegang ertoe. De engine is open source, rendert op je eigen apparaat en werkt offline. Er is geen concurrentievoordeel door afgeschermde modellen, geen gebruiksmeter, geen verdienmodel op basis van schaarste rond de overstroming zelf. De blijvende investering is de infrastructuur rond het water - en die infrastructuur geven we weg.

<!--i:eti-user-check-->
## Menselijke beslissingen zijn de kern

Individuen geven vorm aan de aarde en onze geschiedenis. Hun keuzes, één voor één gemaakt, worden de wereld waarin de rest van ons leeft. Hun daden maken die wereld. Zo is alles altijd gebeurd.

Daarom stellen we mensen in staat zelf te beslissen en doen we daar nooit concessies aan. Het recht om te kiezen. Handelingsvermogen. Autonomie. Het vermogen om te beslissen en te handelen, en om die daad de jouwe te laten zijn.

Tools hier vergroten de reikwijdte van wat iemand heeft besloten en beslissen nooit stilzwijgend in diens plaats. Als automatisering een beslissing uitvoert, blijft de registratie terugleiden naar de persoon die haar in gang zette, hoeveel systemen en omwegen er onderweg ook waren.

We respecteren dat van begin tot eind en leggen het vast: voor de geschiedenis, voor verantwoording, voor vertrouwen en voor morgen.

<!--i:eti-sliders-->
## AI, op jouw voorwaarden

Je hebt hier nooit AI nodig. Als je ervoor kiest, gelden drie dingen:

- <!--i:people--> **Jij houdt de controle.** AI helpt alleen als je erom vraagt en alleen met het onderdeel dat je aanwijst. Er wordt niets voor je besloten.
- <!--i:check--> **De kosten houden op.** Als AI eenmalig helpt iets te maken, is het resultaat van jou. Opnieuw gebruiken is gratis, hoe vaak je het resultaat ook nodig hebt.
- <!--i:shieldcheck--> **Het blijft eerlijk.** Bij werk dat door AI is gemaakt, staat dat vermeld, en wat jij maakt draagt jouw naam in plaats van zich als iemand anders voor te doen. Zelfs de ingebouwde hulp werkt zo: [Ask Lolly](/info/ask.html) antwoordt met een zin uit de handleiding zelf en een link, nooit met een verzonnen antwoord.

<!--i:eti-info-->
## Wat dit niet is

- <!--i:check--> **Geen verbod.** Tools mogen AI gebruiken waar dat het werk dient, en agents zijn een ondersteunde doelgroep - zie [AI-agents](/info/ai-agents.html).
- <!--i:seal--> **Geen claim van zuiverheid.** Lolly leest herkomstgegevens in brede zin en legt ze eerlijk vast; het doet niet alsof het elke gegenereerde pixel op internet kan herkennen.
- <!--i:sunburst--> **Geen morele paniek.** De stortvloed is niet de vijand. Water zonder bekende bron wel.

<!--i:eti-search-->
## Controleer deze toezeggingen zelf

Elke toezegging hierboven wordt afgedwongen in de open codebase, niet in een beleids-PDF: het herkomstpad, de AI-labels en de garantie dat er geen trackers zijn, worden allemaal met tests geleverd. De pagina [Controleer het zelf](/info/verify-yourself.html) leidt je door het toetsen van de claims aan een echte export.
