# Profiler

Skriv ditt namn och dina kontaktuppgifter en gång, så fyller verktygen i dem: ett visitkort, en e-postsignatur, en namnbricka eller ett diplom. Profilen stannar på din enhet, och du behöver inget konto.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Vad en profil innehåller

Öppna **Inställningar → Preferenser → Dina uppgifter**, fyll i de fält du vill och tryck på **Spara profil**. Alla fält är valfria.

![Dina uppgifter i Inställningar](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Dina uppgifter** - namn, e-postadress, telefon, stad, land och en porträttbild.
- <!--i:sliders--> **Dina val** - tema, färgvariant, tillgänglighet och [resten av inställningarna](/info/dashboard.html).
- <!--i:folder--> **Ditt arbete** - sparade sessioner, uppladdade bilder och antal aktiviteter.

<!--i:eti-pen-->
## Så använder verktygen din profil

**För att fylla i fält.** Ett verktyg som behöver ditt namn börjar med ditt. Ändra värdet i verktyget, så är profilen oförändrad.

**För att ange dig som upphovsperson.** Slå på **Använd mina uppgifter för att skapa** för att lägga ditt namn och dina kontaktuppgifter i filerna du exporterar och i körningar i Lolly Batch. Omkopplaren är av tills du slår på den. När den är av har filen ändå en uppgift om att den är gjord med Lolly.

<!--i:eti-users-->
## Du, ett team eller en roll

En profil kan vara till för dig, ett team eller en roll. För ett team använder du dess gemensamma namn, gruppinkorg och logotyp och skickar sedan samma profilfil till alla. För en roll, till exempel evenemangsansvarig, läser du in profilen för evenemanget och går tillbaka till din egen efteråt.

<!--i:eti-copy-->
## Behåll flera, använd en

Lolly använder en profil i taget. Byt till en annan i **Inställningar → Preferenser → Lagring**:

::: steps
- <!--i:eti-download--> **Spara den här** Tryck på **Exportera mina data** och döp `.zip`-filen efter profilen.
- <!--i:eti-trash--> **Töm appen** Tryck på **Rensa all min data**.
- <!--i:eti-upload--> **Läs in den andra** Tryck på **Importera data…** och välj dess fil.
:::

::: warning Exportera innan du rensar
**Rensa all min data** tar bort ditt sparade arbete från den här enheten. Den exporterade filen är din kopia.
:::

::: details Två profiler på en gång, och importera utan att rensa
Vill du använda två på en gång tar du en andra webbläsarprofil, ett annat användarkonto eller en installerad kopia av webbappen.

Om du importerar utan att rensa slås de två ihop. Sessioner och bilder läggs till, och den senast sparade behålls när båda har samma. Dina egna uppgifter finns kvar, och tomma fält får filens värden. [Flytta ditt arbete till en annan enhet](/info/find-your-work.html#move-your-work-to-another-device) listar vad filen innehåller.
:::

<!--i:eti-lock-->
## Integritet

Din profil lagras på den här enheten. Dina uppgifter kan lämna enheten i en säkerhetskopia eller Sync-kopia, i innehåll som du delar eller exporterar och när du registrerar dig för Content Credentials.

**Rensa all min data** rensar den här enheten. Kopior hos din lagringsleverantör eller organisation raderas inte. Se [integritetspolicyn](/info/privacy.html).

::: details Profiler i en organisation som använder Lolly Work
När du loggar in på en [organisations Lolly](/info/organisation.html) kan dess policy fylla i eller låsa profilfält. Ett låst fält har ett hänglås.

En profilfil för ett team ger inget medlemskap och ersätter inte ett arbetskonto. **Använd mina uppgifter för att skapa** styr vem som anges i dina exporter. Inloggning, delat arbete, telemetri och granskningsposter [hanteras separat](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, designsystem och funktioner

- **Profil** - du, ditt team eller din roll.
- **Designsystem** - färgerna, typsnitten och logotyperna som alla verktyg använder. Se [Lolly Design System Setup](/info/brand-studio.html).
- **Funktioner** - funktionerna och verktygen i appen.
- **Innehållsprofil** - en bygginställning som väljer verktygen och katalogen för en installation. Se [ordlistan](/info/glossary.html).
- **`profile` i en länk** - en exports [färgprofil](/info/url-parameters.html#print).
- **Verifierad identitet** - ett valfritt certifikat som kopplar din e-postadress till dina signerade exporter. **Använd mina uppgifter för att skapa** avgör om det bäddas in. Se [Content Credentials](/info/content-credentials-identity.html).

Verktygsutvecklare kan läsa om [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) och [`host.profile`](/info/host-api.html#host-profile).
:::
