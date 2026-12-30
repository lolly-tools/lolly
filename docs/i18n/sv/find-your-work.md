# Hitta och återställ ditt arbete

Lolly behåller ditt arbete i webbläsaren eller appen du använde. Hitta ditt fall i tabellen:

| Vad du gjorde | Var du ska leta |
|---|---|
| Tryckte på **Spara som** eller **Spara** | [**Projekt**](#find-something-you-saved) |
| Tryckte på **Ladda ner** | Din [nedladdningsmapp](#find-a-file-you-downloaded) och **Tillgångar** |
| Sparade inte, i ett [verktyg som sparar medan du arbetar](#which-tools-save-as-you-work) | **Projekt** och [**Historik**](#go-back-to-an-earlier-version) |
| Sparade inte, i ett annat verktyg | Fliken du arbetade i, tills du stänger den |
| Raderade det i appen | [**Papperskorg**](#get-back-something-you-deleted), i 30 dagar |

::: figure find-your-work-places
Var Lolly sparar ditt arbete
:::

När [Sync](/info/sync.html) är på har dina andra enheter också ditt arbete.

::: details Hitta delat arbete i Lolly Work (valfritt)
Logga in på din organisations Lolly och titta i **Projekt → Teamprojekt**. Du ser sessionerna du har åtkomst till, på vilken enhet som helst. Ditt personliga arbete kommer inte tillbaka när du loggar in.

I ett [samarbete i Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) väntar du på **Saved to work** innan du lämnar. Om ett delat projekt saknas kontrollerar du att du är i rätt arbetsyta och frågar sedan dess operatör om åtkomst. Kopian på organisationens server finns kvar även om du rensar webbläsardata.
:::

<!--i:eti-search-->
## Hitta något du sparat

1. Tryck på **Hem** uppe till vänster i verktyget.
2. Öppna fliken **Projekt**, en mappikon på en telefon.
3. Öppna projektets mapp eller skriv i sökfältet längst ner på skärmen.

Ett objekt har filnamnet du skrev, eller verktygets namn om du inte skrev något. När du öppnar ett objekt får du tillbaka alla inställningar.

Om du inte hittar ett objekt:

- Titta i [papperskorgen](#get-back-something-you-deleted).
- Sökning i en mapp omfattar den mappen och dess undermappar. Välj **Sök i alla projekt** för att leta i resten.
- En annan webbläsare, ett privat fönster eller en annan enhet börjar tom. Använd [Sync](/info/sync.html) eller [flytta ditt arbete](#move-your-work-to-another-device).
- Kontrollera vilket konto och vilken arbetsyta du har öppna.

::: details Arbeta med Projekt

- **Mappar.** Lägg sessioner i mappar och mappar i mappar. Dra en ruta till en mapp eller välj **Flytta till…**. Ett meddelande erbjuder sedan **Ångra**.
- **Visningsalternativ**, knappen med skjutreglage uppe till höger, har **Rutnät**, **Kort** och **Lista**. Sortera efter namn, datum då det lades till, senast ändrad, storlek eller, i en mapp, verktyg.
- **Ny resurs** öppnar väljaren. Välj **Mallar** för att börja med en sparad mall.
- **Markera flera** på en dator: kryssa för rutor, dra en ram runt dem eller Skift-klicka. Välj sedan **Rendera markering**, **Flytta till…**, **Ny mapp** eller **Radera**.
- **Redigera tillsammans** öppnar två till åtta sessioner sida vid sida. **Redigera som kalkylblad** öppnar valfri markering som rader i Batch-rutnätet.
- **Rendera mapp** exporterar alla sessioner i en mapp och dess undermappar som en enda `.zip`.
- **Menyn på en ruta** har **Dela länk**, **Byt namn**, **Duplicera** och **Flytta till…**. Högerklicka på rutan, eller tryck på **•••** på en telefon. En länk innehåller inte bilder från din enhet. Se [Dela ditt arbete](/info/using.html#sharing-your-work).
- **Visa sessioner** visar bara arbetet som är gjort med vissa verktyg. Kryssa för verktygen i galleriet först.

![Visningsalternativ i Projekt](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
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
## Om du stängde fliken eller lämnade verktyget

- **Du stängde fliken.** Arbete som inte sparats är borta, utom i [verktyg som sparar medan du arbetar](#which-tools-save-as-you-work). Öppna det arbetet från **Projekt**.
- **Du laddade om sidan.** Inställningarna kommer tillbaka. I ett verktyg som inte sparar medan du arbetar försvinner bilder och filer från din enhet, och även enradig text över 150 tecken.
- **Du tryckte på Hem eller bakåtknappen i appen.** Lolly frågar om ändringar som inte har sparats. **Save & leave** sparar dem och **Lämna ändå** kastar dem.

::: warning Du får ingen fråga när du stänger fliken
Du får aldrig någon fråga när du stänger fliken, laddar om sidan eller använder webbläsarens egen bakåtknapp. Tryck på **Spara som**, eller **Spara** i exportpanelen, innan du lämnar ett verktyg.
:::

**Om du valde Lämna ändå av misstag** öppnar du sidan **Historik**, letar upp redigeringarna under **Ändringar** och trycker på **Öppna som en kopia**. Historik behåller kastade ändringar i 30 dagar, bara i verktyg som sparar medan du arbetar.

::: details Vilka verktyg som sparar medan du arbetar
I webbappen sparar alla verktyg som gör dokument medan du arbetar, till exempel Lolly Design, Lolly Chart, Text och QR Code. Din första ändring lägger till arbetet i **Projekt**.

De här sparar inte medan du arbetar:

- verktyg som arbetar med en fil du har med dig, som Redact eller Sign. Lolly behåller aldrig en kopia av den filen.
- verktyg som spelar in, som Record och Lolly Screen Capture
- ett verktyg där det inte finns något att ändra, som Countdown
- dator- och mobilapparna
- alla verktyg medan du arbetar tillsammans med någon annan i realtid

När du öppnar verktyget igen från startskärmen börjar du på något nytt. Öppna det tidigare arbetet från **Projekt**.

**3D och Lolly Darkroom** behåller inte en fil som du läser in i dem, till exempel en 3D-modell eller en LUT. Spara originalet, eftersom verktyget frågar efter filen igen.

**När Sync är på** skickas arbetet till dina andra enheter. Tidigare versioner stannar på enheten där de gjordes.

**I två flikar** behålls det som sparades senast. Det andra arbetet finns under **Skyddade utkast** i Historik, med **Öppna utkast som en kopia**.
:::

::: details När du behöver spara själv
En rad bredvid redigeringsreglagen visar vad du bör spara.

- **Ett verktyg som arbetar med din fil:** spara inställningarna och behåll originalfilen.
- **Ett inspelningsverktyg, eller ett hjälpverktyg utan Spara:** spara eller ladda ner resultatet innan du lämnar.
- **Ett privat samarbete som du har gått med i:** du har en tillfällig kopia. Spara din egen innan sessionen är slut. Personen som bjöd in dig behåller dokumentet och dess historik.
:::

<!--i:eti-download-->
## Hitta en fil du laddade ner

Titta i webbläsarens lista över nedladdningar. Lolly får inte veta var webbläsaren lade filen.

Om ingen fil dök upp trycker du på **Försök ladda ner igen**, under **Ladda ner**, innan du lämnar verktyget. I Chrome, Edge och andra Chromium-webbläsare låter **Spara fil…** dig välja en mapp.

Lolly sparar också:

- **En kopia av filen**, i **Tillgångar** under **Dina uppladdningar**. För en video eller en fil över 50 MB får du en fråga först, och en zip kopieras inte. Slå av **Spara mina renderingar i mitt bibliotek** i **Inställningar → Preferenser → Dina renderingar** om du inte vill ha kopiorna.
- **Inställningarna för dina senaste 24 nedladdningar**, under **Senaste exporter** i **Projekt**. Bilder och filer från din enhet ingår inte.

::: details I dator- och mobilapparna

- **Dator:** filer hamnar i en **Lolly**-mapp i mappen **Hämtade filer**. Tryck på **Visa i mapp** under **Ladda ner**, eller välj **Open Exports Folder** i menyn **Window** eller **Exports**. En andra fil med samma namn sparas som ”namn (1)”.
- **iPhone och iPad:** bilder och videor hamnar i **Bilder**. Varje fil finns också i appen **Filer**, under **Lolly**. Lolly kan lägga till i Bilder men inte läsa ditt bibliotek. För andra filer, eller utan behörighet, öppnas delningsmenyn. Du ändrar behörigheten i **Inställningar → Appar → Lolly → Bilder** på enheten.
- **Android:** delningsmenyn öppnas. Välj vart filen ska.

På iPhone, iPad och Android ersätter en ny fil en tidigare fil med samma namn.
:::

<!--i:eti-history-->
## Gå tillbaka till en tidigare version

I [verktyg som sparar medan du arbetar](#which-tools-save-as-you-work):

1. Tryck på **Historik**, klockknappen bredvid **Ångra** och **Gör om**. På en telefon trycker du på **•••** först.
2. Hitta versionen via datum och tid.
3. Tryck på **Öppna som en kopia**. Kopian finns i **Projekt**, och arbetet du hade öppet är oförändrat.

För att behålla en version trycker du på **Name version**, skriver ett namn och trycker på **Keep milestone**.

I alla verktyg går **Ångra** tillbaka genom dina senaste 100 ändringar tills du lämnar verktyget eller laddar om. När Sync är på återställer [**Återställ en tidigare kopia**](/info/sync.html#how-sync-keeps-your-work-safe) allt på enheten till en tidigare dag.

::: details Historikpanelen och historiksidan
**Panelen.** I Lolly Design finns **Historik** i den översta raden. I verktyg utan **Ångra** finns den bredvid **Hem**.

- Rader med **Automatisk kontrollpunkt** tas medan du arbetar. Rader med **Sparad version** är gångerna du sparade.
- **Skyddade utkast** har dina senaste ändringar mellan kontrollpunkterna.
- **Lolly Compare** och **Kontrollera tillgångar** hjälper dig att välja en version.
- **All historik på den här enheten** visar allt du har skapat.

**Sidan.** I webbappen trycker du på klockknappen uppe till höger på startskärmen eller öppnar `#/history`.

- **Senaste** har det du har skapat, med **Återuppta**.
- **Ändringar** har kontrollpunkter, nedladdningar och resultat från Convert. En nedladdning har **Reopen settings**.
- **Milestones** har namngivna versioner.

I dator- och mobilapparna öppnar klockknappen **Ditt senaste arbete**, med dina senast sparade sessioner och exporter.

**Hur länge versioner behålls.** Lolly behåller en automatisk kontrollpunkt per minut för den senaste timmen, en per timme för det senaste dygnet, en per dag i 30 dagar och sedan en per vecka. Alla sparade och namngivna versioner finns kvar. När du raderar något du har skapat flyttas dess versioner till **Papperskorg**.

När Historik är full tar Lolly först bort de äldsta automatiska kontrollpunkterna för sådant du inte har öppnat på 30 dagar. Det du sparar behålls ändå som det aktuella arbetet, och Historik visar en anteckning om det inte gick att behålla som en version.
:::

<!--i:eti-folder-move-->
## Flytta ditt arbete till en annan enhet

| För att | Använd |
|---|---|
| Hålla dina enheter likadana | [Sync](/info/sync.html) |
| Flytta allt en gång | **Exportera mina data**, nedan |
| Skicka en design eller ett projekt | [En .lolly-fil](/info/using.html#the-lolly-file) |

1. Öppna **Inställningar → Preferenser → Lagring** på den gamla enheten och tryck på **Exportera mina data** under **Flytta till en annan enhet**. Du får en enda `.zip`-fil.
2. Kopiera filen till den nya enheten.
3. Tryck på **Importera data…** på samma ställe på den nya enheten, välj filen och tryck på **Importera**.

Importen raderar ingenting. När båda enheterna har samma objekt behålls det som sparades senast. Dina uppgifter på den nya enheten finns kvar, och tomma fält fylls i.

::: details Vad säkerhetskopian innehåller

- **I filen:** din profil, mappar, papperskorgen, mallar och favoriter; sparade sessioner; uppladdade bilder, typsnitt och logotyper; kopior av dina nedladdningar; designsystem; inställningar; resultat från Convert; och versionshistorik från webbappen.
- **Inte i filen:** inloggningar, nycklar, Sync-lösenfrasen, listan över senaste nedladdningar, offlinenedladdningar och AI-modeller.
- **Versionshistoriken** finns bara i den här filen, inte i Sync eller en `.lolly`-fil. Om historiken är för stor utelämnas de äldsta automatiska kontrollpunkterna, och exporten visar hur många.
- **En Sync-kopia** går också att öppna med **Importera data…**. En krypterad kopia kräver din lösenfras.
- **Export my data & render everything** lägger till en andra zip, med varje sparad session som en färdig fil.
- **Terminalappen** har ett eget format för säkerhetskopior, som de andra apparna inte kan läsa.

[Dataöverföring](/info/data-transfer.html) beskriver hela formatet.
:::

<!--i:eti-globe-->
## Om du rensar webbläsarens data

::: warning Om du rensar webbplatsens data försvinner ditt arbete
Lolly kan inte få tillbaka det. Tryck först på **Exportera mina data** i **Inställningar → Preferenser → Lagring** och spara filen någon annanstans.
:::

Du förlorar sparat arbete, bilder, typsnitt, designsystem, versionshistorik och offlinenedladdningar. Du har fortfarande kvar filer du har laddat ner, en fil från **Exportera mina data**, en [Sync](/info/sync.html)-kopia och länkar du har delat.

![Lagring i Inställningar, på en telefon](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Rensa all min data**, längst ner i Lagring, ber dig skriva ett ord och stänger av Sync. Sedan tas samma saker bort från webbläsaren, tillsammans med din profil, dina inställningar, papperskorgen, resultat från Convert och AI-modeller.

**När utrymmet är litet** kan webbläsaren rensa Lollys lagring på egen hand. För att be webbläsaren behålla ditt arbete öppnar du **Inställningar → Preferenser → Tillgänglig offline** och trycker på **Skydda nedladdningar**. Om du ser **Protected** där har webbläsaren godkänt det. Annars bör du ha en färsk export.

Dator- och mobilapparna påverkas inte när du rensar en webbläsare. [Inställningar](/info/dashboard.html#storage) har knapparna som frigör utrymme.

::: details Var dator- och mobilapparna lagrar sparade sessioner
Det finns en fil för varje sparad session, i en `saved-state`-mapp:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, eller samma sökväg under `$XDG_DATA_HOME`
- iPhone, iPad och Android: appens egen lagring, som appen Filer inte visar

Bilder av sessionerna finns i `saved-state/previews/`. Uppladdade bilder och designsystem finns i appens interna lagring. Terminalappen och kommandoraden [läser samma mapp](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Få tillbaka något du raderat

Tryck på **Ångra** i meddelandet som visas när du har raderat något. Senare, inom 30 dagar:

1. Öppna **Papperskorg** i **Projekt**, i **Tillgångar → Dina uppladdningar** eller i **Inställningar → Preferenser → Lagring**.
2. Tryck på **Återställ** bredvid objektet. Det hamnar i sin mapp igen.

Sparade sessioner, mappar, uppladdningar och typsnitt hamnar i papperskorgen, och en session behåller sin versionshistorik där. **Ta bort permanent** och **Töm papperskorgen** tar bort objekt för gott.

::: warning Vissa raderingar sker direkt
Ett designsystem, en logotyp eller din profilbild hamnar inte i papperskorgen. Kommandoraden och terminalappen raderar också direkt.
:::

En fil från **Exportera mina data**, eller **Återställ en tidigare kopia** i Sync, kan ta tillbaka det som inte finns i papperskorgen.
