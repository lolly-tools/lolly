# Webbläsartillägg

En webbsida kan inte läsa pixlarna på en annan webbplats. I en Chromium-baserad webbläsare (Chrome, Edge, Brave, Arc eller Opera, från Chrome 111) låter det kostnadsfria tillägget **Lolly URL Screenshot** Lollys webbapp ta en skärmbild av en sida med samma fångstmetod som datorappen använder. Med tillägget installerat:

- **[Lolly URL Screenshot](/t/url-shot)** sparar sidan du har komponerat som en fil;
- en webbadress som klistras in i ett bildfält kan bli en skärmbild av den sidan, med **Screenshot this page**;
- källan **Website** i [Lolly Design System Setup](/info/brand-studio.html) kan läsa en sida för att starta ett designsystem.

Du godkänner varje begäran, och datorappen gör samma jobb utan tillägget.

<!--i:eti-checklist-->
## Innan du installerar

Utan tillägget öppnas **Lolly URL Screenshot** ändå, och du kan sätta ihop en bild. En rad högst upp bland verktygets reglage förklarar vad som saknas.

![Notisen i verktyget URL Screenshot som erbjuder tillägget, visad när skärmbilder till fil saknar en värd att köras på](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Alla kontroller fungerar utan tillägget: måladressen, rulldjupet, väntetiden för stabilisering, beskärningsmåtten och omfärgningen. Bara själva fångsten kräver tillägget.

![Kontrollerna i Lolly URL Screenshot med måladress, rulldjup, väntetid för stabilisering och beskärningsmått, alla användbara innan tillägget finns](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Installera

**Läs in det själv (utvecklare).** Tilläggets källkod finns i kodförrådet under `shells/chrome-extension/`. Paketeringssteget bygger produktionspaketet från den mappen. Det paketet fungerar med Lolly på `https://lolly.tools` och på varje [arbetsyteadress som du lägger till](#use-the-extension-with-your-own-lolly).

1. Kör `pnpm run pack:chrome-extension`. Det bygger paketet i `dist/chrome-extension/`.
2. Öppna `chrome://extensions`.
3. Slå på **Developer mode** (uppe till höger).
4. Klicka på **Load unpacked** och välj mappen `dist/chrome-extension/`.
5. Ladda om Lolly-fliken. Lolly upptäcker tillägget när sidan laddas, och uppmaningen "Get the extension" försvinner. **Lolly URL Screenshot** (under Utilities) kan sedan spara skärmbilder till en fil och fungerar i Lolly Batch-läge.

::: details För en lokal utvecklingsserver, eller källkodsmappen
För en lokal utvecklingsserver kör du `pnpm run pack:chrome-extension:dev` och läser in `dist/chrome-extension-dev` i stället. Det paketet accepterar också `http://localhost:5173` och har **Development** i namnet.

Det går också att läsa in själva mappen `shells/chrome-extension/` för PNG-skärmbilder. Den mappen saknar sidgenomgången, som paketeringssteget bygger in. En SVG från den mappen innehåller en skärmbild, inte former.
:::

<!--i:eti-link-->
## Använd tillägget med din egen Lolly

Om din organisation driver en egen Lolly, till exempel `https://brand.example.com`, lägger du till adressen en gång. Du behöver version 0.6.0 eller senare av tillägget.

1. Öppna organisationens Lolly i en flik.
2. Klicka på knappen **Lolly URL Screenshot** i webbläsarens verktygsfält. Sidan **Lolly workspaces** öppnas med adressen ifylld.
3. Tryck på **Add workspace**. Chrome frågar om tillägget får komma åt webbplatsen. Välj **Tillåt**.
4. Ladda om Lolly-fliken.

En adress gäller exakt: `https://brand.example.com` omfattar inte en underdomän eller en annan port. Använd en `https://`-adress. Vanlig `http://` fungerar bara för en server på din egen dator, till exempel `http://localhost:8787`.

När du lägger till en adress får den webbplatsen skicka begäranden. Varje begäran öppnar fortfarande godkännandefönstret och kräver ett eget **Approve once**. Tryck på **Remove** på samma sida för att stoppa begäranden från en adress. Chromes åtkomst till webbplatsen lämnas tillbaka samtidigt.

<!--i:eti-user-check-->
## Vad som händer när Lolly frågar

![Lolly-fliken begär en sida och du trycker på Approve once i tilläggets godkännandefönster. En bakgrundsflik öppnas, läser sidan och stängs. Sedan får Lolly-fliken resultatet.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly frågar.** Ett litet skript låter Lolly upptäcka tillägget, så att en skärmbild eller läsning av en sida kan börja utan mer förberedelser.
2. **Du godkänner.** Tillägget öppnar sitt eget fönster **Approve page request**. Det visar vilken webbplats som frågar, om den vill ha en skärmbild eller sidans innehåll och sidans adress. Inget läses förrän du trycker på **Approve once**. **Cancel**, eller att du stänger fönstret, avslutar begäran.
3. **Chrome frågar en gång per webbplats.** Första gången du godkänner en begäran för en webbplats frågar Chrome också om tillägget får komma åt den. Chrome behåller åtkomsten när du har tillåtit den, men varje senare begäran kräver fortfarande ett eget **Approve once**.
4. **Sidan läses i en bakgrundsflik.** Tillägget öppnar målsidan i en bakgrundsflik, fångar den med DevTools Protocol (samma `Page.captureScreenshot` som datorappen använder), stänger fliken och lämnar resultatet till Lolly-fliken som frågade.

::: details Så fungerar en SVG-fångst
För en **SVG** går tillägget igenom sidan i stället för att ta en bild av skärmen. Ett skript som följer med tillägget läser sidans layout i bakgrundsfliken och gör om sidan till former och konturerad text. Filen är skarp i alla storlekar, och varje del går att redigera. Bilder på sidan förblir bilder. Allt som sidan ritar med en canvas, en video eller en effekt som SVG inte kan uttrycka kopieras från en skärmbild av samma ögonblick. Lolly kontrollerar resultatet mot den skärmbilden. När de två skiljer sig för mycket innehåller SVG-filen skärmbilden i stället.

För att kontura texten i sidans eget typsnitt ger tillägget Lolly de typsnittsfiler som sidan laddade in. Chrome lagrar inte ett typsnitts byte där ett tillägg kan läsa dem, så tillägget begär varje typsnitt från sidan igen. Din webbläsare svarar vanligtvis från sin cache, och sidans egen säkerhetspolicy gäller fortfarande för den begäran.
:::

Ett godkännande gäller en begäran och upphör efter 30 sekunder. Bara en begäran kan vänta eller köras åt gången, och en godkänd begäran stoppas efter 55 sekunder. Om Lolly-sidan stängs eller ändras, eller om målsidan flyttas till en annan webbplats, avbryts begäran.

::: warning Skärmbilder använder din webbläsarsession
Sidan laddas med din webbläsarsession, så en sida du är inloggad på kan visa privat information i resultatet.
:::

Fångsten körs i din webbläsare på ditt nätverk, så `localhost` och interna webbplatser fungerar. Skärmbilden laddas inte upp. Den enda nätverkstrafiken är att din webbläsare laddar sidan du begärde och, för en SVG, den sidans typsnittsfiler en andra gång.

Medan en fångst körs kan du kort se en banderoll med *"…started debugging this browser"* på den tillfälliga fliken. Banderollen kommer från DevTools Protocol och försvinner när bilden är klar.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Läsa en webbplats för Lolly Design System Setup

Källan **Website** i Lolly Design System Setup startar ett designsystem från en webbplats du redan har. I en Chromium-webbläsare läser tillägget sidan. I datorappen hämtar appen sidan själv. I en webbläsare utan tillägg erbjuds inte Website-kortet.

- **En adress, en sida.** När du har godkänt öppnar tillägget sidan i samma sorts bakgrundsflik, läser den renderade märkkoden, stilmallstexten och några ikon- och logotypbilder och stänger sedan fliken. Tillägget följer inga länkar och genomsöker inte webbplatsen.
- **Stilmallar som ligger någon annanstans** (ett CDN eller en typsnittstjänst) hämtas också, eftersom de innehåller sidans färger och typografi. Begäranden till andra ursprung skickas utan dina kakor. Begäranden till samma ursprung använder dina kakor, som sidan skulle göra.
- **Allt har gränser**, både antalet stilmallar och bilder och antalet byte, så en fientlig eller delvis trasig sida ger ofullständigt material i stället för att hänga sig.
- **Parsningen sker på din enhet.** Byten går direkt tillbaka till den Lolly-flik som begärde dem, och den omvandlar dem till färger, typografi och logotyper.

Att klistra in en adress fyller bara i fältet. Inget läses förrän du startar läsningen och trycker på **Approve once**.

<!--i:eti-lock-->
## Behörigheter

Tilläggets `manifest.json` listar fyra behörigheter, plus webbplatsåtkomst som det ber om för en webbplats i taget. Filen anger `minimum_chrome_version: 111`, och den aktuella versionen är 0.6.0.

| Behörighet | Vad den är till för | När den beviljas |
|---|---|---|
| `debugger` | Styr bakgrundsfliken genom DevTools Protocol, som tar skärmbilden och, för en SVG, kör sidgenomgången. | Vid installation |
| `tabs` | Öppnar den tillfälliga bakgrundsfliken och stänger den efteråt, och kontrollerar att varken Lolly-sidan eller målsidan har bytts ut sedan du godkände. | Vid installation |
| `scripting` | Kör läsaren för en enskild sida inne på den webbplats du angav, för källan Website, och låter tillägget svara Lolly på de arbetsyteadresser du lägger till. | Vid installation |
| `storage` | Antecknar id:t för en flik det öppnade, enbart i sessionslagringen, så att fliken ändå stängs om webbläsaren pausar tillägget mitt i läsningen. Rensas vid nästa start. Behåller också arbetsyteadresserna du lägger till, bara på den här enheten. | Vid installation |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Webbplatsåtkomst, beviljas inte vid installation. När du trycker på **Approve once** ber tillägget Chrome om åtkomst till den enda webbplatsen i den begäran. När du lägger till en arbetsyta begärs åtkomst till den adressen. | Första gången du godkänner en begäran för den webbplatsen eller lägger till den arbetsytan, efter att Chrome har frågat dig |

Tillägget läser bara den sida du godkänner. Det läser inte och skickar inte dina webbläsardata.

<!--i:eti-help-->
## Felsökning

- **Ser du fortfarande ”Get the extension”?** Ladda om Lolly-fliken.
- **Händer inget på den här webbplatsen?** Tillägget fungerar på `https://lolly.tools` och på arbetsyteadresserna du har lagt till. För en Lolly på egen server [lägger du till dess adress](#use-the-extension-with-your-own-lolly) och laddar sedan om fliken. Utvecklingspaketet godtar också `http://localhost:5173`.
- **Misslyckas en skärmbild?** Kontrollera att URL:en går att nå och börjar med `http://` eller `https://`. Vissa sidor blockerar automatiserade skärmbilder. Om du tryckte på **Cancel**, stängde godkännandefönstret eller väntade längre än 30 sekunder tar du skärmbilden igen.
