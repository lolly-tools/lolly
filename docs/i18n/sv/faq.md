# Frågor & svar

Vanliga frågor, renderade som de hopfällbara avsnitten på `/info/start/faq.html`.

**Så underhåller du sidan:** varje `##`-rubrik nedan är en fråga. Allt under rubriken,
fram till nästa `##`, är svaret. Svaren använder webbplatsens enkla markdown:
skilj stycken åt med en tom rad. Lägg till, ta bort eller ändra ordningen på frågor här och
kör `pnpm run build:info` (eller `pnpm run dev:web`) igen.
Bygget ignorerar allt ovanför den första `##` (den här titeln och de här anteckningarna).

Ordningen är för en nybörjare: först haken, sedan dina filer, sedan att skaffa
och köra Lolly, sedan organisationer och till sist hur det skapades. Varje frågas ankare
byggs från den engelska frågan på samma position, så en översättning behåller den
engelska ordningen.

## Varför är det gratis? Vad är haken?

**Vi byggde Lolly för oss själva.** SUSE behövde tusentals filer som följde varumärket, skapade utan att lämna något till externa tjänster. Så vi byggde ett verktyg som gör allt på enheten och släppte det som öppen källkod, precis som allt annat vi gör. Vi fortsätter att underhålla det eftersom vi använder det varje dag. **Du förbinder dig inte till något:** allt här fungerar med eller utan oss.

Varje version som har släppts behåller sin licens för öppen källkod, så ingen kan ta tillbaka ett exemplar du redan använder.

## Hur mycket håller SUSE privat? (alltså, när drar ni undan mattan?)

Motorn, apparna, schemana och de allmänna verktygen har öppen källkod. SUSE håller sina varumärken, sina varumärkesanpassade verktyg och arbetet som ansluter Lolly till SUSE:s egna IT-system privata.

När ett annat företag stängde källkoden till sitt Linux för företag 2023 var SUSE med och grundade [OpenELA](https://openela.org) för att hålla den koden öppen.

## Varför namnet ”Lolly Tools”?

I Australien, Nya Zeeland och Storbritannien är en ”lolly” en godisbit. Ett verktyg väntar tills du tar upp det, och Lolly varken körs eller övervakar dig när du inte använder det.

## Varför är allt grönt?

lolly.tools öppnas i [Lolly Demo](/info/lolly-demo.html), ett designsystem som exempel med grönt som huvudfärg. Välj en annan [färgvariant](/info/colourways.html) eller byt till ditt eget designsystem i [Inställningar → Designsystem](/#/settings?focus=design-systems-section).

## Kan jag använda mitt eget varumärke?

Ja. **Lolly Design System Setup** (`#/start`) bygger ett designsystem från en färg, en fil med designtokens eller en färdig design. Alla verktyg använder sedan det designsystemet. [Lägg in ditt varumärke](/info/quickstart.html#put-your-brand-in) visar stegen.

Ett designsystem från din organisation har ett lås och är skrivskyddat. Gör en redigerbar kopia om du vill ändra det.

## Var är det jag gjorde igår?

- **Du tryckte på Spara eller Spara som:** öppna **Projekt** på startskärmen, i samma webbläsare eller app.
- **Du tryckte bara på Ladda ner:** titta i nedladdningsmappen och sedan i **Tillgångar**.

[Hitta och återfå ditt arbete](/info/find-your-work.html) går igenom alla fall.

## Jag stängde fliken. Är mitt arbete borta?

Sparat arbete finns i **Projekt**. Vissa verktyg [sparar medan du arbetar](/info/find-your-work.html#which-tools-save-as-you-work), och även deras osparade arbete finns i **Projekt**. I de andra verktygen går osparat arbete förlorat när du stänger fliken, så tryck på **Spara som** först.

## Hur byter jag språk?

Öppna menyn i det övre hörnet på startskärmen och välj **Språk**. Lolly har 27. De här guiderna har en egen språkknapp bredvid sökrutan.

## Hur tar jag bort bakgrunden från ett foto?

Lägg till fotot i **Tillgångar**, öppna det och välj **Tar bort bakgrund…**. Lolly sparar en frilagd kopia, och fotot stannar på din enhet. För en enfärgad bakgrund väljer du **Färgnyckel**. Den metoden kräver ingen nedladdning.

## Kan jag dela mitt arbete som en fil i stället för en länk?

Ja. Välj en **.lolly**-fil i dialogrutan Dela när designen har egna foton eller mycket text. En enda fil innehåller designen, bilderna och, om du väljer det, verktyget.

Ditt namn följer med bara om din profil tillåter det. Licensierat bildmaterial utelämnas om du inte själv tar med det. [Dela ditt arbete](/info/using.html#sharing-your-work) förklarar varje val.

## Vad används mina profiluppgifter till?

De fyller i verktyg som frågar efter dem, till exempel namnet på en namnbricka. De stannar på din enhet och tas inte med i dina filer om du inte slår på det alternativet. [Integritet](/info/privacy.html) listar vad Sync och Lolly Work skickar.

## Hur skaffar jag apparna för mobil eller dator?

[Lolly på din enhet](/info/install.html) har en guide och en nedladdning för varje telefon, surfplatta och dator.

Din organisation kan också bygga en egen version av appen: se [Byggguiden](/info/build-guide.html).

## Lolly säger att WebGPU krävs. Vad kan jag göra?

Lolly ritar med WebGPU, en grafikfunktion i dagens webbläsare. Prova det här i ordning:

1. Uppdatera webbläsaren.
2. Slå på grafik- eller maskinvaruacceleration i webbläsarens inställningar och starta sedan om webbläsaren.
3. Använd en [testad webbläsare](/info/supported-environments.html).
4. [Installera appen](/info/install.html) på en Mac, iPhone eller iPad.

## Kan Lolly redigera och rendera mina Figma-, Penpot-, Illustrator- eller InDesign-filer?

Ja. Välj **Importera en design** i **Lolly Design** och välj filen: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** eller **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, ett Affinity-dokument eller **valfri SVG**. Du behöver inget konto, inget insticksprogram och ingen licens för en designapp.

Text går fortfarande att redigera, och bilder läggs till i ditt bibliotek. [Importera en design](/info/design-import.html) listar vad som följer med från varje app.

## Kan två personer arbeta med samma design utan internet?

Ja, på samma nätverk, även via en telefons internetdelning. En person delar en inbjudan som en länk, en QR-kod eller en kort kod, och den andra accepterar. För personer på olika nätverk använder du Lolly Work. Se [Arbeta tillsammans](/info/collaborate.html).

## Hur slår jag på eller av en funktion?

Öppna [Inställningar → Fler alternativ](/#/settings?focus=feature-flags-section) och använd omkopplarna. Din organisation kan ställa in några av dem åt dig, och de är märkta.

## Vad skiljer hjälpverktyg från verktyg?

Ett verktyg skapar något nytt. Ett hjälpverktyg gör ett enda jobb med en fil du redan har, till exempel komprimerar en PDF, konverterar ett foto eller tar bort dolda data. Filen stannar på din enhet, så ett avtal eller ett familjefoto hamnar inte på en webbplats du inte känner till. [Se hjälpverktygen](/info/utilities.html).

![Fliken med hjälpverktyg, med kort för Lolly Compare, Lolly Convert, Prepare for sharing och Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Kan vår organisation använda SSO, delade projekt och godkännanden?

Ja, med **Lolly Work**, en server med öppen källkod som din organisation driver. Den ger enkel inloggning, delade projekt och tillgångar, godkännanden och granskningsposter.

Om din organisation redan har Lolly Work läser du [Använd Lolly i din organisation](/info/organisation.html). Vill du sätta upp en server börjar du med [Distribuera Lolly Work](/info/work-deployment.html).

## Vilka hinder kan jag möta när jag inför Lolly?

Att ändra hur ett team arbetar tar längre tid än installationen. Någon behöver ställa in designsystemet och de första mallarna. Börja med något som teamet gör ofta och jämför den gamla versionen med den nya.

[Införande och styrning](/info/adoption-governance.html) går igenom roller, pilotprojekt och vad du kan mäta.

## Blev Lolly ”vibekodat”?

Människor och AI-modeller har byggt Lolly tillsammans. En människa skapade arkitekturen, granskade koden och stod för art direction. Flera modeller från olika företag hjälpte till med kod, research och på många ställen innehållet.

En säkerhetsvarning på nivån hög eller kritisk i Lollys beroenden stoppar en version. Ett undantag kräver godkännande och en skriftlig motivering. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) listar de aktuella undantagen och förklarar hur du rapporterar en sårbarhet.

Bygget avvisar också formuleringar som låter maskinskrivna i kodkommentarerna, appen och den här dokumentationen, för att hålla texten enkel. En bieffekt är att en detektor kan få svårare att avgöra vilken text en modell har skrivit. Det var inte vår avsikt.

**Redovisning av generativ AI:**

- **LLM-skriven kod:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (listan kan utökas)
- **LLM-baserad utforskning:** Gemini 3.1, Fable, Codex Astra
- **Dokumentation:** Sonnet 5
- **Bibliotek med öppen källkod:** Deras respektive upphovspersoner, angivna i SBOM, kommentarer och filhuvuden

Den här listan innehåller inte modeller som medföljer Lolly.

**Mänskliga bidrag:**
- **Idéer, granskning och återkoppling:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot Community, Tim Hildred (listan är inte uttömmande)
- **Arkitektur, konstnärlig ledning & skräpstädning:** Andy Fitzsimon

## Vart tog verktygen med SUSE:s varumärke vägen?

De ligger i ett privat kodförråd, eftersom de innehåller SUSE:s varumärken. En offentlig kopia av Lolly har de allmänna verktygen och ett tomt designsystem som du fyller i.

## Vilken smak har Lolly-logotypen?

Lime, mint eller äpple, beroende på vem du frågar.

## Vad menar Lolly med innehållssuveränitet?

Du styr hur ditt innehåll skapas, lagras och flyttas och vilka system det passerar. [Innehållssuveränitet](/info/content-sovereignty.html) förklarar varje form av kontroll och dess gränser.

## Kan vi behålla vårt befintliga DAM?

Ja. Ett DAM som stöds kan förbli den auktoritativa källan medan Lolly Work kopplar utvalda tillgångar till Lollys verktyg. Åtkomst till källan, tillåtna ändringar, användningsrättigheter och godkännande av det färdiga resultatet är separata beslut. [Använd Lolly med ditt befintliga DAM](/info/use-with-dam.html) förklarar upplägget och [SUSE:s erfarenhet av Brandfolder](/info/suse-brandfolder.html) dokumenterar framgångsrik användning under införandet.
