# Je werk terugvinden en herstellen

Lolly bewaart je werk in de browser of app die je hebt gebruikt. Zoek je situatie op in de tabel:

| Wat je deed | Waar je moet kijken |
|---|---|
| Op **Opslaan als** of **Opslaan** gedrukt | [**Projecten**](#find-something-you-saved) |
| Op **Downloaden** gedrukt | Je [downloadmap](#find-a-file-you-downloaded) en **Assets** |
| Niet opgeslagen, in een [tool die opslaat terwijl je werkt](#which-tools-save-as-you-work) | **Projecten** en [**Geschiedenis**](#go-back-to-an-earlier-version) |
| Niet opgeslagen, in een andere tool | Het tabblad waarin je werkte, totdat je het sluit |
| In de app verwijderd | [**Prullenbak**](#get-back-something-you-deleted), 30 dagen lang |

::: figure find-your-work-places
Waar Lolly je werk bewaart
:::

Staat [Sync](/info/sync.html) aan, dan staat je werk ook op je andere apparaten.

::: details Gedeeld werk vinden in Lolly Work (optioneel)
Meld je aan bij de Lolly van je organisatie en kijk in **Projecten → Teamprojecten**. Je ziet daar op elk apparaat de sessies waartoe je toegang hebt. Je persoonlijke werk komt niet terug door je aan te melden.

Wacht in een [samenwerking via Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) op **Saved to work** voordat je weggaat. Ontbreekt een gedeeld project, controleer dan of je in de juiste werkruimte bent en vraag de beheerder naar je toegang. Wis je je browsergegevens, dan blijft de kopie op de server van de organisatie bestaan.
:::

<!--i:eti-search-->
## Iets terugvinden dat je hebt opgeslagen

1. Druk linksboven in de tool op **Home**.
2. Open het tabblad **Projecten**, op een telefoon een mapje.
3. Open de map van het project, of typ in de zoekbalk onder aan het scherm.

Een item heeft de bestandsnaam die je hebt getypt, of de naam van de tool als je niets hebt getypt. Open je een item, dan komt elke instelling terug.

Kun je een item niet vinden:

- Kijk in de [Prullenbak](#get-back-something-you-deleted).
- Zoeken in een map doorzoekt die map en de submappen. Kies **Zoek in alle projecten…** om ook de rest te doorzoeken.
- Een andere browser, een privévenster of een ander apparaat begint leeg. Gebruik [Sync](/info/sync.html) of [zet je werk over](#move-your-work-to-another-device).
- Controleer welk account en welke werkruimte je open hebt.

::: details Werken met Projecten

- **Mappen.** Zet sessies in mappen, en mappen in mappen. Sleep een tegel naar een map of kies **Verplaatsen naar…**. Een melding biedt dan **Ongedaan maken** aan.
- **Weergaveopties**, de knop met de schuifjes rechtsboven, bevat **Raster**, **Kaart** en **Lijst**. Sorteer op naam, datum van toevoegen, laatste wijziging, grootte of, in een map, op tool.
- **Nieuw asset** opent de kiezer. Kies **Sjablonen** om met een opgeslagen sjabloon te beginnen.
- **Meerdere selecteren…** op een computer: vink tegels aan, sleep er een kader omheen of klik met Shift ingedrukt. Kies daarna **Selectie renderen**, **Verplaatsen naar…**, **Nieuwe map** of **Verwijderen**.
- **Samen bewerken** opent twee tot acht sessies naast elkaar. **Bewerken als blad** opent elke selectie als rijen in het raster van Batch.
- **Map renderen** exporteert elke sessie in een map en de submappen als één `.zip`.
- **Het menu van een tegel** bevat **Link delen**, **Hernoemen**, **Duplicaat** en **Verplaatsen naar…**. Klik met rechts op de tegel, of druk op een telefoon op **•••**. In een link zitten geen afbeeldingen van je apparaat. Zie [Je werk delen](/info/using.html#sharing-your-work).
- **Sessies bekijken** toont alleen het werk dat met bepaalde tools is gemaakt. Vink de tools eerst aan in de galerij.

![Weergaveopties in Projecten](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Als je het tabblad hebt gesloten of de tool hebt verlaten

- **Je hebt het tabblad gesloten.** Werk dat niet was opgeslagen is weg, behalve in [tools die opslaan terwijl je werkt](#which-tools-save-as-you-work). Open dat werk vanuit **Projecten**.
- **Je hebt de pagina opnieuw geladen.** Je instellingen komen terug. In een tool die niet opslaat terwijl je werkt, ben je afbeeldingen en bestanden van je apparaat kwijt, net als tekst op één regel van meer dan 150 tekens.
- **Je hebt in de app op Home of de terugknop gedrukt.** Lolly vraagt wat er met niet-opgeslagen wijzigingen moet gebeuren. **Save & leave** bewaart ze en **Toch verlaten** gooit ze weg.

::: warning Het tabblad sluiten vraagt niets
Als je het tabblad sluit, de pagina opnieuw laadt of de terugknop van je browser gebruikt, krijg je nooit een vraag. Druk op **Opslaan als**, of op **Opslaan** in het exportpaneel, voordat je een tool verlaat.
:::

**Heb je per ongeluk Toch verlaten gekozen**, open dan de pagina **Geschiedenis**, zoek je bewerkingen bij **Wijzigingen** en druk op **Openen als kopie**. Geschiedenis bewaart weggegooide bewerkingen 30 dagen, alleen in tools die opslaan terwijl je werkt.

::: details Welke tools opslaan terwijl je werkt
In de webapp slaat elke tool die een document maakt op terwijl je werkt, zoals Lolly Design, Lolly Chart, Text en QR Code. Bij je eerste wijziging komt het werk in **Projecten**.

Deze slaan niet op terwijl je werkt:

- tools die werken met een bestand dat je meebrengt, zoals Redact of Sign. Lolly bewaart nooit een kopie van dat bestand.
- tools die opnemen, zoals Record en Lolly Screen Capture
- een tool waarin je niets kunt wijzigen, zoals Countdown
- de desktop- en mobiele apps
- elke tool waarin je live met iemand anders werkt

Open je de tool opnieuw vanaf het startscherm, dan begin je iets nieuws. Het eerdere werk open je vanuit **Projecten**.

**3D en Lolly Darkroom** bewaren geen bestand dat je erin laadt, zoals een 3D-model of een LUT. Bewaar het origineel, want de tool vraagt opnieuw om dat bestand.

**Staat Sync aan**, dan gaat het werk naar je andere apparaten. Eerdere versies blijven op het apparaat waar ze zijn gemaakt.

**In twee tabbladen** blijft de laatst opgeslagen versie bewaard. Het andere werk staat in Geschiedenis onder **Beschermde concepten**, met **Concept openen als kopie**.
:::

::: details Wanneer je zelf moet opslaan
Een opmerking naast de bediening zegt wat je moet bewaren.

- **Een tool die met jouw bestand werkt:** sla je instellingen op en bewaar het originele bestand.
- **Een tool die opneemt, of een hulpprogramma zonder Opslaan:** sla het resultaat op of download het voordat je weggaat.
- **Een besloten samenwerking waaraan je meedoet:** je hebt een tijdelijke kopie. Sla je eigen kopie op voordat de sessie eindigt. Wie je heeft uitgenodigd, houdt het document en de geschiedenis.
:::

<!--i:eti-download-->
## Een gedownload bestand vinden

Kijk in de lijst met downloads van je browser. Lolly krijgt niet te horen waar de browser het bestand heeft gezet.

Is er geen bestand verschenen, druk dan op **Download opnieuw proberen**, onder **Downloaden**, voordat je de tool verlaat. In Chrome, Edge en andere Chromium-browsers kies je met **Bestand opslaan…** zelf een map.

Lolly bewaart ook:

- **Een kopie van het bestand**, in **Assets** onder **Je uploads**. Bij een video of een bestand van meer dan 50 MB vraagt Lolly het eerst, en van een zip komt geen kopie. Wil je geen kopieën, zet dan **Mijn renders opslaan in mijn bibliotheek** uit in **Instellingen → Voorkeuren → Jouw renders**.
- **De instellingen van je laatste 24 downloads**, onder **Recente exports** in **Projecten**. Afbeeldingen en bestanden van je apparaat zitten daar niet bij.

::: details In de desktop- en mobiele apps

- **Computer:** bestanden komen in een map **Lolly** in je map **Downloads**. Druk onder **Downloaden** op **Tonen in map**, of kies **Open Exports Folder** in het menu **Window** of **Exports**. Een tweede bestand met dezelfde naam wordt opgeslagen als ‘name (1)’.
- **iPhone en iPad:** afbeeldingen en video's gaan naar **Foto's**. Elk bestand staat ook in de app **Bestanden**, onder **Lolly**. Lolly kan iets aan Foto's toevoegen maar je bibliotheek niet lezen. Voor andere bestanden, of zonder toestemming, opent het deelmenu. De toestemming wijzig je op je apparaat in **Instellingen → Apps → Lolly → Foto's**.
- **Android:** het deelmenu opent. Kies waar het bestand heen gaat.

Op iPhone, iPad en Android vervangt een nieuw bestand een eerder bestand met dezelfde naam.
:::

<!--i:eti-history-->
## Terug naar een eerdere versie

In [tools die opslaan terwijl je werkt](#which-tools-save-as-you-work):

1. Druk op **Geschiedenis**, de klokknop naast **Ongedaan maken** en **Opnieuw**. Op een telefoon druk je eerst op **•••**.
2. Zoek de versie op datum en tijd.
3. Druk op **Openen als kopie**. De kopie staat in **Projecten**, en het werk dat je open had, verandert niet.

Wil je een versie bewaren, druk dan op **Name version**, typ een naam en druk op **Keep milestone**.

In elke tool loop je met **Ongedaan maken** terug door je laatste 100 wijzigingen, totdat je de tool verlaat of de pagina opnieuw laadt. Staat Sync aan, dan zet [**Een eerdere kopie herstellen**](/info/sync.html#how-sync-keeps-your-work-safe) alles op het apparaat terug naar een eerdere dag.

::: details Het paneel Geschiedenis en de pagina Geschiedenis
**Het paneel.** In Lolly Design staat **Geschiedenis** in de bovenbalk. In tools zonder **Ongedaan maken** staat het naast **Home**.

- Rijen met **Automatisch checkpoint** ontstaan terwijl je werkt. Rijen met **Opgeslagen versie** zijn de momenten waarop je hebt opgeslagen.
- **Beschermde concepten** bevat je laatste bewerkingen tussen de checkpoints.
- **Lolly Compare** en **Assets controleren** helpen je een versie te kiezen.
- **Alle geschiedenis op dit apparaat** toont alles wat je hebt gemaakt.

**De pagina.** In de webapp druk je rechtsboven op het startscherm op de klokknop, of open je `#/history`.

- **Recent** toont wat je hebt gemaakt, met **Hervatten**.
- **Wijzigingen** bevat checkpoints, downloads en resultaten van Convert. Bij een download staat **Reopen settings**.
- **Milestones** bevat versies met een naam.

In de desktop- en mobiele apps opent de klokknop **Je recente werk**, met de sessies die je het laatst hebt opgeslagen en je laatste exports.

**Hoelang versies blijven.** Lolly bewaart één automatisch checkpoint per minuut voor het laatste uur, één per uur voor de laatste dag, één per dag voor 30 dagen en daarna één per week. Opgeslagen versies en versies met een naam blijven allemaal. Verwijder je je werk, dan gaan de versies mee naar de **Prullenbak**.

Als Geschiedenis vol is, verwijdert Lolly eerst de oudste automatische checkpoints van werk dat je 30 dagen niet hebt geopend. Wat je opslaat, blijft altijd bewaard als je huidige werk. Geschiedenis toont een opmerking als het niet ook als versie bewaard kon worden.
:::

<!--i:eti-folder-move-->
## Je werk naar een ander apparaat verplaatsen

| Doel | Gebruik |
|---|---|
| Je apparaten gelijk houden | [Sync](/info/sync.html) |
| Alles één keer overzetten | **Exporteer mijn gegevens**, hieronder |
| Eén ontwerp of project versturen | [Een .lolly-bestand](/info/using.html#the-lolly-file) |

1. Open op het oude apparaat **Instellingen → Voorkeuren → Opslag** en druk onder **Verplaatsen naar een ander apparaat** op **Exporteer mijn gegevens**. Je krijgt één `.zip`-bestand.
2. Kopieer het bestand naar het nieuwe apparaat.
3. Druk op het nieuwe apparaat op dezelfde plek op **Gegevens importeren…**, kies het bestand en druk op **Importeren**.

Importeren verwijdert niets. Staat een item op beide apparaten, dan blijft de laatst opgeslagen versie. Je gegevens op het nieuwe apparaat blijven staan, en lege velden worden aangevuld.

::: details Wat er in het back-upbestand zit

- **In het bestand:** je profiel, mappen, Prullenbak, sjablonen en favorieten; opgeslagen sessies; geüploade afbeeldingen, lettertypen en logo's; kopieën van je downloads; design systems; voorkeuren; resultaten van Convert; en de versiegeschiedenis van de webapp.
- **Niet in het bestand:** aanmeldingen, sleutels, de wachtzin voor Sync, de lijst met recente downloads, offline downloads en AI-modellen.
- **De versiegeschiedenis** zit alleen in dit bestand, niet in Sync of een `.lolly`-bestand. Is ze te groot, dan vallen de oudste automatische checkpoints weg, en de export toont hoeveel.
- **Een Sync-kopie** open je ook met **Gegevens importeren…**. Voor een versleutelde kopie heb je je wachtzin nodig.
- **Export my data & render everything** voegt een tweede zip toe, met elke opgeslagen sessie als kant-en-klaar bestand.
- **De terminalapp** heeft een eigen back-upformaat dat de andere apps niet kunnen lezen.

In [Gegevensoverdracht](/info/data-transfer.html) staat het volledige formaat.
:::

<!--i:eti-globe-->
## Als je je browsergegevens wist

::: warning Wis je de gegevens van deze site, dan is je werk weg
Lolly kan je werk niet terughalen. Druk eerst op **Exporteer mijn gegevens** in **Instellingen → Voorkeuren → Opslag** en bewaar het bestand ergens anders.
:::

Je raakt opgeslagen werk, afbeeldingen, lettertypen, design systems, versiegeschiedenis en offline downloads kwijt. Wat blijft, zijn gedownloade bestanden, een bestand van **Exporteer mijn gegevens**, een kopie van [Sync](/info/sync.html) en links die je hebt gedeeld.

![Opslag in Instellingen, op een telefoon](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

Bij **Al mijn gegevens wissen**, onderaan bij Opslag, moet je een woord typen. Sync gaat uit en dezelfde dingen verdwijnen uit de browser, samen met je profiel, instellingen, Prullenbak, resultaten van Convert en AI-modellen.

**Is er weinig ruimte**, dan kan de browser de opslag van Lolly zelf leegmaken. Wil je de browser vragen je werk te bewaren, open dan **Instellingen → Voorkeuren → Offline beschikbaar** en druk op **Downloads beschermen**. Zie je daar **Protected**, dan is de browser akkoord. Zo niet, bewaar dan steeds een recente export.

Maak je een webbrowser leeg, dan merken de desktop- en mobiele apps daar niets van. In [Instellingen](/info/dashboard.html#storage) staan de knoppen om ruimte vrij te maken.

::: details Waar de desktop- en mobiele apps opgeslagen sessies bewaren
Voor elke opgeslagen sessie is er één bestand, in een map `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, of hetzelfde pad onder `$XDG_DATA_HOME`
- iPhone, iPad en Android: de eigen opslag van de app, die je in de Bestanden-app niet ziet

Afbeeldingen van de sessies staan in `saved-state/previews/`. Geüploade afbeeldingen en design systems staan in de interne opslag van de app. De terminalapp en de opdrachtregel [lezen dezelfde map](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Iets terughalen dat je hebt verwijderd

Druk op **Ongedaan maken** in de melding die na het verwijderen verschijnt. Later kan het ook, tot 30 dagen:

1. Open de **Prullenbak** in **Projecten**, in **Assets → Je uploads** of in **Instellingen → Voorkeuren → Opslag**.
2. Druk naast het item op **Herstellen**. Het gaat terug naar de map waar het stond.

Opgeslagen sessies, mappen, uploads en lettertypen gaan naar de Prullenbak, en een sessie houdt daar haar versiegeschiedenis. **Definitief verwijderen** en **Prullenbak legen** verwijderen items voorgoed.

::: warning Soms is iets meteen weg
Een design system, een logo of je profielfoto gaat niet naar de Prullenbak. Ook de opdrachtregel en de terminalapp verwijderen meteen.
:::

Met een bestand van **Exporteer mijn gegevens**, of met **Een eerdere kopie herstellen** in Sync, haal je soms terug wat niet in de Prullenbak staat.
