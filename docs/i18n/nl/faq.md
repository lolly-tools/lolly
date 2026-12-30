# Vragen & antwoorden

Veelgestelde vragen, weergegeven als accordeon op `/info/start/faq.html`.

**Onderhoud:** elke kop met `##` hieronder is een vraag. Alles onder de kop,
tot aan de volgende `##`, is het antwoord. Antwoorden gebruiken de eenvoudige Markdown van de site:
scheid alinea's met een lege regel. Voeg hier vragen toe, verwijder ze of wijzig hun volgorde en
voer `pnpm run build:info` (of `pnpm run dev:web`) opnieuw uit.
De build negeert alles boven de eerste `##` (deze titel en deze notities).

De volgorde is die van een nieuwe gebruiker: eerst het addertje onder het gras, dan je bestanden, dan Lolly verkrijgen
en draaien, dan organisaties en daarna hoe het is gemaakt. Het anker van elke vraag
wordt opgebouwd uit de Engelse vraag op dezelfde positie, dus een vertaling behoudt de
Engelse volgorde.

## Waarom is het gratis? Wat is het addertje onder het gras?

**We hebben Lolly voor onszelf gebouwd.** SUSE had duizenden bestanden in de eigen huisstijl nodig, gemaakt zonder iets aan externe diensten te geven. Daarom bouwden we een tool die alles op het apparaat doet en brachten die uit als open source, zoals alles wat we maken. We blijven hem onderhouden omdat we hem elke dag gebruiken. **Er is geen verplichting:** alles hier werkt met of zonder ons.

Elke uitgebrachte versie behoudt haar opensourcelicentie, dus niemand kan een exemplaar terugnemen dat je al gebruikt.

## Hoeveel houdt SUSE gesloten? (oftewel: wanneer trekt SUSE het aanbod in)

De engine, de apps, de schema's en de algemene tools zijn open source. SUSE houdt zijn handelsmerken, zijn tools in eigen huisstijl en het werk dat Lolly met SUSE's eigen IT-systemen verbindt privé.

Toen een ander bedrijf in 2023 de broncode van zijn enterprise-Linux afsloot, was SUSE medeoprichter van [OpenELA](https://openela.org) om die code open te houden.

## Waarom de naam "Lolly Tools"?

In Australië, Nieuw-Zeeland en Groot-Brittannië is een ‘lolly’ een snoepje. Een tool wacht tot je hem oppakt, en tussen twee keer gebruiken draait Lolly niet en kijkt het niet mee.

## Waarom is alles groen?

lolly.tools opent met [Lolly Demo](/info/lolly-demo.html), een voorbeeld van een design system met groen als hoofdkleur. Kies een andere [kleurvariant](/info/colourways.html) of stap over op je eigen design system onder [Instellingen → Design systems](/#/settings?focus=design-systems-section).

## Kan ik mijn eigen merk gebruiken?

Ja. **Lolly Design System Setup** (`#/start`) bouwt een design system uit één kleur, een bestand met design tokens of een kant-en-klaar ontwerp. Elke tool gebruikt daarna dat design system. In [Je eigen merk gebruiken](/info/quickstart.html#put-your-brand-in) staan de stappen.

Een design system van je organisatie heeft een slotje en is alleen-lezen. Maak een bewerkbare kopie om het te wijzigen.

## Waar is wat ik gisteren heb gemaakt?

- **Je hebt op Opslaan of Opslaan als gedrukt:** open **Projecten** op het startscherm, in dezelfde browser of app.
- **Je hebt alleen op Downloaden gedrukt:** kijk in je downloadmap en daarna in **Assets**.

[Vind en herstel je werk](/info/find-your-work.html) behandelt elk geval.

## Ik heb het tabblad gesloten. Is mijn werk weg?

Opgeslagen werk staat bij **Projecten**. Sommige tools [slaan op terwijl je werkt](/info/find-your-work.html#which-tools-save-as-you-work), en ook hun niet-opgeslagen werk staat bij **Projecten**. In de andere tools raak je niet-opgeslagen werk kwijt als je het tabblad sluit, dus druk eerst op **Opslaan als**.

## Hoe verander ik de taal?

Open het menu in de bovenhoek van het startscherm en kies **Taal**. Lolly heeft er 27. Deze gidsen hebben een eigen taalknop naast het zoekvak.

## Hoe verwijder ik de achtergrond van een foto?

Voeg de foto toe aan **Assets**, open hem en kies **Achtergrond verwijderen…**. Lolly bewaart een vrijstaande kopie, en de foto blijft op je apparaat. Voor een egale achtergrond kies je **Kleursleutel**. Daar is geen download voor nodig.

## Kan ik mijn werk als bestand delen in plaats van als link?

Ja. Kies in het venster Delen een **.lolly**-bestand als het ontwerp eigen foto's of veel tekst bevat. Eén bestand bevat het ontwerp, de afbeeldingen en, als je dat kiest, de tool.

Je naam gaat alleen mee als je profiel dat toestaat. Beeldmateriaal onder licentie blijft weg, tenzij je het zelf opneemt. [Je werk delen](/info/using.html#sharing-your-work) legt elke keuze uit.

## Wat doen mijn profielgegevens?

Ze vullen tools in die erom vragen, zoals de naam op een badge. Ze blijven op je apparaat en komen niet in je bestanden, tenzij je die optie aanzet. In [Privacy](/info/privacy.html) staat wat Sync en Lolly Work versturen.

## Hoe krijg ik de mobiele of desktopapps?

[Lolly op je apparaat](/info/install.html) heeft een gids en een download voor elke telefoon, tablet en computer.

Je organisatie kan ook een eigen versie van de app bouwen: zie de [Buildgids](/info/build-guide.html).

## Lolly zegt dat WebGPU vereist is. Wat kan ik doen?

Lolly tekent met WebGPU, een grafische functie van recente browsers. Probeer dit, in deze volgorde:

1. Werk je browser bij.
2. Zet grafische of hardwareversnelling aan in de instellingen van je browser en start de browser opnieuw.
3. Gebruik een [geteste browser](/info/supported-environments.html).
4. [Installeer de app](/info/install.html) op een Mac, iPhone of iPad.

## Kan Lolly mijn Figma-, Penpot-, Illustrator- of InDesign-bestanden bewerken en renderen?

Ja. Kies in **Lolly Design** **Ontwerp importeren** en selecteer het bestand: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** of **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, een Affinity-document of **elke SVG**. Je hebt geen account, plugin of licentie voor een designapp nodig.

Tekst blijft bewerkbaar en afbeeldingen komen in je bibliotheek. In [Een ontwerp importeren](/info/design-import.html) staat wat er uit elke app meekomt.

## Kunnen twee mensen zonder internet aan hetzelfde ontwerp werken?

Ja, op hetzelfde netwerk, ook via een telefoonhotspot. De een deelt een uitnodiging als link, QR-code of korte code, en de ander accepteert die. Voor mensen op verschillende netwerken gebruik je Lolly Work. Zie [Samenwerken](/info/collaborate.html).

## Hoe zet ik een functie aan of uit?

Open [Instellingen → Extra opties](/#/settings?focus=feature-flags-section) en gebruik de schakelaars. Je organisatie kan er een paar voor je instellen, en dat staat erbij.

## Waarin verschillen hulpprogramma's van tools?

Een tool maakt iets nieuws. Een hulpprogramma doet één taak met een bestand dat je al hebt, zoals een PDF comprimeren, een foto converteren of verborgen gegevens verwijderen. Je bestand blijft op je apparaat, dus een contract of familiefoto gaat niet naar een website die je niet kent. [Bekijk de hulpprogramma's](/info/utilities.html).

![Het tabblad Hulpprogramma's, met kaarten voor Lolly Compare, Lolly Convert, Prepare for sharing en Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Kan onze organisatie SSO, gedeelde projecten en goedkeuringen gebruiken?

Ja, met **Lolly Work**, een opensourceserver die je organisatie zelf draait. Die voegt single sign-on, gedeelde projecten en assets, goedkeuringen en auditrecords toe.

Heeft je organisatie al Lolly Work, lees dan [Lolly gebruiken bij je organisatie](/info/organisation.html). Wil je een server opzetten, begin dan bij [Lolly Work uitrollen](/info/work-deployment.html).

## Welke hindernissen kan ik verwachten bij het invoeren van Lolly?

De werkwijze van een team veranderen kost meer tijd dan de installatie. Iemand moet het design system en de eerste sjablonen inrichten. Begin met één ding dat je team vaak maakt en vergelijk de oude versie met de nieuwe.

[Adoptie en governance](/info/adoption-governance.html) behandelt rollen, pilots en wat je kunt meten.

## Is Lolly met "vibe coding" gemaakt?

Mensen en AI-modellen hebben Lolly samen gebouwd. Een mens bedacht de architectuur, beoordeelde de code en deed de artdirection. Verschillende modellen van verschillende bedrijven hielpen met code, onderzoek en op veel plekken de inhoud.

Een beveiligingsmelding van niveau hoog of kritiek in de afhankelijkheden van Lolly blokkeert een release. Een uitzondering vraagt om goedkeuring en een schriftelijke reden. In [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) staan de huidige uitzonderingen en hoe je een kwetsbaarheid meldt.

De build weigert ook bewoordingen die machinaal klinken, in de codecommentaren, de app en deze documentatie, zodat de tekst eenvoudig blijft. Een bijwerking is dat een detector misschien moeilijker kan zien welke tekst een model heeft geschreven. Dat was niet onze bedoeling.

**Verantwoording van generatieve AI:**

- **Door LLM's geschreven code:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (deze lijst kan worden uitgebreid)
- **Verkenning met LLM's:** Gemini 3.1, Fable, Codex Astra
- **Documentatie:** Sonnet 5
- **Opensourcebibliotheken:** De respectieve auteurs, vermeld in de SBOM, commentaren en bestandskoppen

Deze lijst bevat geen modellen die in Lolly zijn meegeleverd.

**Menselijke bijdragen:**
- **Ideevorming, beoordeling en feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, de Penpot Community, Tim Hildred (lijst niet volledig)
- **Architectuur, artdirection & rommelopruimer:** Andy Fitzsimon

## Waar zijn de tools met SUSE-huisstijl gebleven?

Ze staan in een privérepository, omdat ze handelsmerken van SUSE bevatten. Een openbare kopie van Lolly heeft de algemene tools en een leeg design system dat je zelf invult.

## Welke smaak heeft dat Lolly-logo?

Limoen, munt of appel, afhankelijk van wie je het vraagt.

## Wat bedoelt Lolly met contentsoevereiniteit?

Jij bepaalt hoe je content wordt gemaakt, bewaard en verplaatst, en door welke systemen die gaat. [Contentsoevereiniteit](/info/content-sovereignty.html) legt elke vorm van controle en de grenzen ervan uit.

## Kunnen we ons bestaande DAM behouden?

Ja. Een ondersteund DAM kan de gezaghebbende bron blijven terwijl Lolly Work geselecteerde assets met Lolly-tools verbindt. Toegang tot de bron, toegestane bewerkingen, gebruiksrechten en goedkeuring van de uiteindelijke uitvoer zijn aparte beslissingen. [Lolly gebruiken met je bestaande DAM](/info/use-with-dam.html) legt de opzet uit en [De ervaringen van SUSE met Brandfolder](/info/suse-brandfolder.html) beschrijft succesvol gebruik tijdens de invoering.
