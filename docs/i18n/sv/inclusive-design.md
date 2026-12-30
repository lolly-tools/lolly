# Inkluderande design

Du kan minska rörelse, höja kontrasten, förstora texten, dölja färgglada förhandsvisningar och använda Lolly på över 25 språk. Inställningarna ändrar appen, och dina exporter är som de var.

*Senast uppdaterad: 30 december 2026*

> **Vår hållning.** En gemenskap kring öppen källkod omfattar oss alla. Programvara som
> vem som helst får läsa, köra och ändra är öppen på riktigt först när vem som helst
> faktiskt kan använda den, oavsett vad man ser, hör, uppfattar, talar eller tror på.
> Därför ser vi anpassning som ett sätt att fira olikheter, aldrig som en kompromiss:
> en inställning som gör Lolly lugnare, högre, större eller mer bekant för någon är
> inte ett sämre läge av produkten. Det är produkten, som möter ännu en av oss där
> hen är.

::: cards
- <!--i:eti-sliders--> **[Fyra omkopplare, ett kort](#accessibility-settings)** Reduce motion, High contrast, Large text och Hide colourful previews. Var och en är av tills du slår på den, och ingen når din rityta eller dina exporter.
- <!--i:eti-volume--> **[Lugnare eller rikare](#turning-it-down-turning-it-up)** Tona ner gränssnittet eller skruva upp ljud och musik. Varje lager har en egen omkopplare.
- <!--i:eti-globe--> **[Ditt språk](#your-language)** Över 25 språk, layouter från höger till vänster och varje språk listat med sin egen skrift.
:::

<!--i:eti-pen-tool-->
## Ditt arbete förblir ditt

Lolly är ett kreativt verktyg: man kommer hit för att göra saker som representerar en själv. Det ger regeln för alla anpassningar nedan: **när du anpassar appen ändras aldrig ditt arbete**.

Tillgänglighetsinställningarna ändrar Lollys eget gränssnitt: menyer, kort, navigering och typografi. De är byggda för att aldrig nå in i verktygets rityta eller exportstegen, och automatiska tester stoppar bygget om en inställnings stilar når någon av dem.

<!--i:eti-sliders-->
## Tillgänglighetsinställningar

Lolly följer plattformens egna signaler, som systemets mörka läge och inställningen för minskad rörelse. Formulärfält följer också systemets lägen för ökad kontrast och tvingade färger, och appen för iPhone och iPad följer systemets textstorlek. Utöver det har Lolly fyra egna valfria inställningar, på ett enkelt kort i **Inställningar**:

- <!--i:pause--> **Reduce motion** stänger av övergångar, glidande rörelser och animerade detaljer i appen. Inställningen kör aldrig över operativsystemets inställning för minskad rörelse: den ena räcker för att lugna appen, och när du slår av Lollys omkopplare är det åter systeminställningen som bestämmer. När den är på byter en svepning i presentationsläget fortfarande bild, utan att bilden följer fingret. Animerade exporter rör sig precis som de är gjorda.
- <!--i:sunburst--> **High contrast** gör kantlinjer, text och fokusringar runt ditt arbete tydligare. Ord i designsystemets huvudfärg når APCA Lc 75, och tangentbordets fokusring växer till 3 px med ett band i sidans färg på var sida. Dina varumärkesfärger och din rityta är precis som du har ställt in dem.
- <!--i:font--> **Large text** gör appens text och ikoner en femtedel större, och den översta raden och standardreglagen växer så att de får plats. Dokumentationen följer också inställningen, i appen och på lolly.tools/info. På en iPhone eller iPad med större systemtext gäller den största av de två.
- <!--i:eyeoff--> **Hide colourful previews** byter galleriets förhandsvisningar mot lugna kort med ikon och text och halverar färgen och kontrasten i projektens miniatyrer, så att de går att känna igen utan färgbruset. All färg är tillbaka i samma stund som du går in i ett verktyg, så intensiva bilder finns bara på platsen där du har valt att arbeta.

![Kortet Tillgänglighet i Inställningar: fyra enkla omkopplare - Reduce motion, Hide colourful previews, High contrast och Large text - var och en med ett hjälptips, sedan valet Dominant hand med höger eller vänster och omkopplaren Ljud med skjutreglaget Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Vad Reduce motion håller stilla
När Reduce motion är på, från systemet eller från Lollys egen omkopplare:

- visar hälsningen vid första besöket sin klubba färdig, i stället för att rita den;
- står Lollys symbol stilla medan den läser en fil eller tillämpar en look, och de tecknade djuren i tomma rum står stilla;
- visar animerade omslag i galleriet en stillbild, och på en telefon ger Cover Flow inget tick när omslag passerar mitten;
- ändras zoomsiffrorna i Design direkt i stället för att rulla;
- startar inte visualiseraren i Neurospicy-spelaren, och dess nivåmätare ligger still;
- snurrar inte musikgeneratorns blandningsknapp längre;
- följer Jelly effects och Wobbly windows samma inställning när du slår på dem;
- läser dokumentationens sidor samma omkopplare.
:::

Samma kort har **Dominant hand**. På en vikbar telefon, en iPhone Duo eller en nästan kvadratisk pekskärm, där Lolly visar ett verktyg i två paneler, ligger reglagen på sidan bort från handen du ritar med ([Vikbara telefoner och iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Du kan ställa in det här direkt: [öppna dina tillgänglighetsinställningar](/#/settings?focus=a11y-section). I Inställningar har Tillgänglighet en egen rad i sidolistan, och appens sökning hittar varje omkopplare via orden man brukar använda, som rörelse, kontrast eller större text. Då kan även den som knappt kan läsa sidan som den är hitta omkopplarna.

Utöver inställningarna är appen byggd för att fungera med tangentbord och skärmläsare:

- **Namn och lägen.** Reglagen har tillgängliga namn och nedtryckta lägen, och ändringar läses upp för skärmläsare.
- **Vägar med tangentbordet.** Länken **Hoppa till innehåll** flyttar fokus till sidans innehåll. Överlägg stängs med Escape, ritverktygen svarar på enstaka tangenter, piltangenterna knuffar det du har markerat, och tangentbordets fokus syns, ännu tydligare med hög kontrast.
- **Cover Flow.** När du bläddrar i galleriets Cover Flow läser skärmläsaren upp verktyget i mitten och dess plats, till exempel ”Chart, 2 av 6”, när omslagen har stannat.
- **Hälsningen vid första besöket.** Den är ett litet kort i ett hörn av galleriet, inte en dialogruta, så den tar inte fokus: tangentbordet når dess åtgärd i läsordningen, och Escape stänger hälsningen.
- **När du öppnar ett sparat dokument.** Verktyget läses upp först när redigeraren tar emot inmatning, så inget du skriver direkt efteråt går förlorat. Kortet som visas under öppnandet lägger fokus på sin rubrik, så ett oavsiktligt mellanslag eller Enter kan inte avbryta.
- **Rattar på telefonen.** Linjalrattarna som Lolly Darkroom visar på en telefon är vanliga skjutreglage för hjälpmedel och svarar på piltangenterna, Page Up, Page Down, Home och End.
- **Läsbara accenter.** Ord och ikoner som appen ritar i designsystemets huvudfärg har en nyans med minst 4,5:1 i kontrast mot appens ytor.

<!--i:eti-volume-->
## Skruva ner och skruva upp

Neurodivergenta personer är inte en grupp med ett enda behov. Samma hjärna som överväldigas av en vägg med färgglada miniatyrer en tung dag kan söka starka sinnesintryck en annan. Därför anpassar sig Lolly åt båda hållen, alltid valfritt:

- <!--i:moon--> **Skruva ner.** Reduce motion och Hide colourful previews skalar ner gränssnittet till ikoner, text och en accentfärg. Navigeringen blir lugn för personer med adhd, autistiska personer och personer med dyslexi som har svårt att överblicka täta och varierade bilder. Inget du behöver (favoriter, fästning, åtgärder) försvinner i det lugnare utseendet.
- <!--i:neurobeat--> **Skruva upp.** Neurospicy-läge är ett medvetet lager av sinnesintryck, med fokusmusik som Lolly komponerar medan den spelas, en atmosfärmixer med bakgrundsljud som har var sin nivå, en visualiserare och ljudeffekter i gränssnittet, för personer som fokuserar bäst med mycket intryck. Läget är av som standard och spelar aldrig något innan du ber om det.
- <!--i:sliders--> **Ljud har en form.** En del har svårt för blöta, bubblande ljud och andra för klick och skrapljud, så ett skjutreglage under omkopplaren Ljud flyttar alla gränssnittsljud mellan de två: runda droppar och bas vid Bouba, torra klick och metall vid Kiki, klockspelen däremellan. Varje ände saknar det som den andra är gjord av, och inget gränssnittsljud använder en röst.
- <!--i:sliders--> **Ljud går att dela upp.** Varje lager som hörs har en egen omkopplare, så både ”lugna bilder, mycket ljud” och tvärtom är möjligt.

![Ett hjälpverktygs kort på en telefonbred skärm: en lugn ruta med ikon och text som behåller knapparna för favorit, fästning och information](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Neurospicy-spelaren dockad över appen: låttitel och uppspelningsreglage med volymknapp, en separat volym för effekter och atmosfärmixern med vind, fågelsång och syrsor uppskruvade](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Visualiseraren öppen över appen: den målar musiken som ett fält i full rörelse, med egna reglage för uppspelning och volym](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Ditt språk

- <!--i:globe--> Lollys gränssnitt och dokumentation är översatta till över 25 språk, och vi **prioriterar språk efter hur många som talar dem**, inte efter marknadens intäkter: hindi, bengali, urdu och indonesiska kom i samma omgångar som franska och tyska.
- <!--i:convert--> Skriftsystem från höger till vänster, som arabiska, har en fullständig layout från höger till vänster.
- <!--i:layers--> Språk är olika och går inte att byta ut mot varandra. Indonesiska och malajiska är separata kataloger, traditionell och förenklad kinesiska likaså, och språkattributet sätts innan sidan ritas första gången, så att han-tecken och reservtypsnitt återges rätt för ditt språk och inte för ett som liknar det.
- <!--i:checklist--> Språkmenyn listar varje språk med dess eget namn och skrift och kan sorteras efter antal talare, så du behöver aldrig känna till det engelska namnet för att hitta ditt. När webbläsarens språk skiljer sig från Lollys erbjuder hälsningen vid första besöket också ett språkval.

Ny text når de andra språken i nästa översättningsomgång. Text som har tillkommit sedan den förra är på engelska till dess.

![Utseendeinställningarna på arabiska på en telefonbred skärm: en fullständig layout från höger till vänster, inte en spegelvänd efterhandslösning](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Kulturell inkludering

- <!--i:palette--> lolly.tools öppnas i [Lolly Demo](/info/lolly-demo.html), Lollys eget demodesignsystem, och det neutrala Lolly Starter är ett byte bort. Lolly finns för att din egen identitet, palett och typografi ska ersätta vår på några minuter.
- <!--i:pentool--> Uppladdade typsnitt och Google-typsnitt formas korrekt i olika skriftsystem, så namn, diakritiska tecken och text i andra alfabet exporteras som rätt ritade konturer i stället för tomma rutor eller ersättningstecken. Skriftsystem som Lolly ännu saknar typsnitt för, som tamil, etiopiska eller syriska, läggs in i en PDF, EPS eller WMF som en bild av orden; [versionsinformationen för 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) listar fallen.
- <!--i:sparkle--> Emoji i din text ritas från en uppsättning du väljer, inte från den som råkar finnas på datorn, och varje uppsättning har sin egen källangivelse. När varumärkets färger läggs på behåller hudtoner, flaggor och egna symboler sina egna färger som standard.
- <!--i:people--> Texterna undviker idiom och kulturbundna referenser som är svåra att översätta, och översättarna får strängar utan märkkod.

<!--i:eti-monitor-->
## Vad Lolly behöver för att köras

Webbappen behöver WebGPU för att starta: en webbläsare som kan skapa en WebGPU-adapter och -enhet, via HTTPS. Det utesluter en del äldre enheter och webbläsare, och Lolly förklarar kravet innan ett verktyg öppnas. Meddelandet listar webbläsarna som fungerar, och [Miljöer som stöds](/info/supported-environments.html) listar vad som har kontrollerats.

<!--i:eti-shield-check-->
## Etiska åtaganden

- <!--i:lock--> **Integritet genom arkitektur.** Ditt arbete stannar på din enhet, det finns inga spårare eller analysverktyg i kodbasen, och de få nätverkskontakterna är listade i [integritetspolicyn](/info/privacy.html). Tillgänglighets- och språkinställningar lagras på din egen enhet och kopieras bara till en säkerhetskopia eller Sync-kopia som du gör själv: en persons funktionsnedsättning eller språk är aldrig telemetri. Appen hämtar översättningen för ditt språk från sin egen adress, som alla andra delar av appen.
- <!--i:server--> **Organisationers servrar är separata.** En Lolly Work-server, som en organisation driver för sina medlemmar, kan lagra användningshändelser som består av etiketter, till exempel ett verktygs id, på en nivå som organisationen bestämmer, från en klient som organisationen ansluter. Lollys egna appar skickar inga till den i dag, och de händelserna innehåller aldrig tillgänglighets- eller språkinställningar; se [Telemetri och instrumentpaneler](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Ursprung.** Exporter kan ha Content Credentials, och AI-genererat innehåll märks som sådant. Publiken förtjänar att veta hur media har gjorts, och kreatörer förtjänar verktyg som kan visa att arbetet är deras. Se [Vår syn på AI](/info/ai-stance.html).
- <!--i:check--> **Inga vilseledande mönster.** Inställningarna är enkla omkopplare som är av tills du väljer dem, och plattformens konventioner (vanlig skrollning, webbläsarens kortkommandon, standarddialoger) respekteras.
- <!--i:convert--> **Bra för allas arbete.** Samma egenskaper som gör ett verktyg användbart en tung dag gör det snabbare alla andra dagar. Verktyg som utgår från begränsningar kräver nästan ingen uppmärksamhet för val som en mall borde ha gjort, och rendering på enheten låter dig fortsätta med en dålig anslutning eller på en låst dator. [Hur Lolly står sig i jämförelse](/info/positioning.html) utvecklar resonemanget.

<!--i:eti-flask-->
## Testerna håller oss till det

Inkluderande design är här en policy med tester. Motorn, skalen och gemenskapens verktyg är offentliga, så varje påstående på den här sidan går att kontrollera i källkoden, och testerna stoppar bygget när något av dem inte längre stämmer:

- varje tillgänglighetsattribut är ett tillägg, så när inget är påslaget är den vanliga upplevelsen oförändrad;
- ingen inställnings stilar når verktygets rityta eller exportstegen;
- appens två kopior av varje inställning är alltid lika.

När en anpassning och en funktion krockar gör vi om funktionen. När en inställning för att dölja förhandsvisningar också dolde åtgärderna på hjälpverktygens kort var lösningen att behålla åtgärderna.

Om något i Lolly utesluter dig, oavsett om det är ett språk som saknas, ett överväldigande ögonblick eller ett antagande vi har byggt in utan att märka det, är det en bugg. Berätta för oss: [fitzy@suse.com](mailto:fitzy@suse.com).
