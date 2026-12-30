# Använd Lolly i din organisation

Din organisation kan köra en egen Lolly, med egna verktyg, designsystem och delade projekt. Fråga den som sköter organisationens Lolly om webbadressen, en inbjudningslänk eller en `.lolly`-konfigurationsfil.

<!--i:eti-globe-->
## I en webbläsare

Öppna adressen och tryck på **Logga in**. Lolly öppnas då med organisationens verktyg och designsystem.

Från lolly.tools öppnar du **Inställningar → Workspace**, anger adressen och trycker på **Anslut**. Webbläsaren går till organisationens egen adress.

![Fliken Workspace i Inställningar, med fältet för organisationens adress](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dinstance-section&width=1440&height=1400&dpi=192&waitMs=2000&format=svg&cropSelector=%23instance-section&walker=1&dark=1&filename=org-instance-card)

<!--i:eti-monitor-->
## I dator- eller mobilappen

::: steps
- <!--i:sliders--> **Öppna Inställningar → Workspace.** Ange organisationens adress, till exempel `lolly.example.com`, eller klistra in en inbjudningslänk. Tryck på **Anslut**.
- <!--i:people--> **Kontrollera namnet.** Appen visar vem som driver adressen. Tryck på **Continue to sign in**, eller på **Använd den här instansen** om det inte finns någon inloggning.
- <!--i:lock--> **Logga in och godkänn koden.** Sedan laddas dina delade projekt, filer och designsystemet.
:::

Om du är inloggad på en annan enhet öppnar du adressen på skärmen där och anger koden. Koden gäller i ungefär tio minuter.

Anslut bara till en organisation du litar på, eftersom dess verktyg körs i din app. Verktyg som bara din organisation har öppnas i webbläsaren på iPhone och iPad.

Använd **Ändra** på samma flik om du vill byta till en annan organisation.

<!--i:eti-sliders-->
## Vad som är annorlunda där

- **Vissa reglage är inställda åt dig.** Du känner igen dem på **Hanteras av** och organisationens namn.
- **Vissa designsystem är låsta.** Gör en redigerbar kopia i **Inställningar → Preferenser → Designsystem** om du vill prova ändringar.
- **Du ser organisationens verktyg.** Andra verktyg listas inte.
- **Projekt har en ruta med Teamprojekt.** Öppna ett projekt för att arbeta med den delade kopian, eller [redigera tillsammans i realtid](/info/collaborate.html#collabs-through-lolly-work-optional).
- **Vissa exporter kräver godkännande.** Knappen är då **Begär godkännande** och inte **Ladda ner**.
- **Din startskärm kan öppnas med mallar.** Tryck på **Din kopia** för att börja med en. **Ny version** visas när mallen ändras. Se [Partnermallar](/info/work-partner-templates.html).

### Vad stannar var

::: cols
## På den här enheten

- Det du själv sparar, om du inte slår på [Sync](/info/sync.html)
- Designsystem som du har gjort själv
- Filer du laddar ner

## På organisationens server

- Din inloggning och enhetens namn och typ
- Teamprojekt och delad redigering
- Filer du lägger till i det delade biblioteket
- Begäranden om godkännande och godkända filer
- En logg över dina inloggningar och delade åtgärder
- Antal för de verktyg du använder och filer du exporterar, om din organisation inte stänger av dem
:::

[Integritet](/info/privacy.html#organisation-services-with-lolly-work) har hela listan och förklarar vem som styr över uppgifterna.

<!--i:eti-building-->
## Vad Lolly Work tillför

Organisationens server kör **Lolly Work**, organisationsprogramvaran från samma projekt med öppen källkod. Du behöver inget jobbkonto för att använda Lolly på egen hand.

::: details Vad Lolly Work kan tillföra
Din organisation väljer vad som är påslaget:

- **Inloggning och åtkomst** via organisationens egna konton och grupper.
- **Delat arbete:** teamprojekt och redigering i realtid.
- **Ett delat bibliotek** med filer och samlingar, med versioner och granskning.
- **Granskning och leverans:** godkännandesteg och länkar som kan sluta gälla eller stoppas.
- **Administration:** en granskningslogg och användningsdiagram.
:::

Börja med [Distribuera](/info/operate.html) om du vill sätta upp en server. Öppna den [offentliga demon](/info/start/what-lolly-work-does-today.html#try-the-demo) om du vill se dig omkring först. Demon återställs regelbundet, så lägg inget riktigt arbete där.

<!--i:eti-palette-->
## En annan organisations varumärke

En partner eller kund kan skicka sitt varumärke till dig som en `.lolly`-fil. Öppna filen för att lägga till deras designsystem bredvid ditt eget på den här enheten. Förhandsvisningen visar först vad som ändras. Se [Samarbeta med partners](/info/partners.html).

<!--i:eti-unlink-->
## Lämna

**Lämna**, i **Inställningar → Workspace**, tar bort organisationens designsystem, verktyg och katalog. Ditt eget arbete blir kvar, men designer som är gjorda med organisationens verktyg går inte att öppna förrän du ansluter igen. **Logga ut överallt** avslutar dina sessioner på alla enheter.

Filer du har sparat hos organisationen finns kvar på dess server. De raderas inte när du lämnar. I en webbläsare på organisationens adress öppnar du en annan adress för att lämna.
