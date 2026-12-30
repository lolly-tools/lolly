# Vertrouwen

Lolly maakt je bestanden op je eigen apparaat. Deze gidsen leggen uit hoe dat werkt en hoe je het zelf controleert.

> **Internet is bij Lolly optioneel: gebruik het als het helpt, geef de controle nooit uit handen.** Een lettertype dat je kiest, een plaats die je opzoekt, een link die je deelt: er gebeurt alleen iets online omdat jij erom vroeg. Niets wat je maakt verlaat je apparaat, tenzij je het verstuurt of een functie aanzet die dat doet, zoals Sync. De app vraagt het je voordat hij een AI-model voor je apparaat downloadt, en Lolly Design System Setup vraagt het je voordat het een lettertype bij Google ophaalt. Niemand luistert mee. Ga offline en alles wat je hebt, blijft werken. **Vrijheid is heerlijk.**

<!--i:eti-checklist-->
## Wat je vandaag kunt controleren

::: cards
- <!--i:eti-lock--> **[Je bestanden blijven bij jou](/info/privacy.html)** Geen account en geen analytics. In het privacybeleid staat elk verzoek dat de app kan doen.
- <!--i:eti-stamp--> **[Waar een bestand vandaan komt](/info/content-credentials-identity.html)** Exports worden standaard ondertekend met Content Credentials, en oudere credentials blijven behouden.
- <!--i:eti-search--> **[Verborgen gegevens in een bestand](/info/verify-yourself.html)** Bekijk de locatie, namen en bewerkingen in een foto of PDF en verwijder ze daarna.
- <!--i:eti-sparkles--> **[Wat AI heeft gemaakt](/info/ai-features.html)** Afbeeldingen die Lolly genereert, worden gemarkeerd als gemaakt door AI.
- <!--i:eti-award--> **[Van wie het werk is dat je gebruikt](/info/creative-rights.html)** Lolly legt de licentie van elke bron vast en somt op wie je moet vermelden.
- <!--i:eti-globe--> **[Wat een server kan zien](/info/server-surface.html)** Elke dienst, wat die ontvangt en hoelang die de gegevens bewaart.
:::

<!--i:eti-stamp-->
## Controleer elk bestand

Sleep een bestand naar [Lolly Verify](/#/verify). De controle draait op je apparaat.

![Lolly Verify met een door AI gemaakte afbeelding van een storm. De credential is intact en het bestand is ongewijzigd](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Wat Lolly Verify controleert](/info/what-verify-checks.html) legt elk resultaat uit.

<!--i:eti-building-->
## Als je organisatie de server draait

Een Lolly Work-server houdt een auditlog bij van aanmeldingen en andere handelingen die onder het beleid vallen, zoals goedkeuringen. De server legt ook vast welke appversies verbinden en, zolang je bent aangemeld, vanaf welke apparaten. Gebruiksaantallen bevatten tool-ID's en bestandsformaten, nooit wat je typt, en je organisatie kan ze uitzetten. De app vertelt je dit als je verbinding maakt. Zie [Telemetrie en dashboards](/info/work-telemetry.html).

<!--i:eti-search-->
## Alle gidsen

::: cols
## Je bestanden en gegevens

- [Privacybeleid](/info/privacy.html)
- [Controleer het zelf](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Creatieve rechten en vermeldingen](/info/creative-rights.html)
- [Je werk overzetten](/info/data-transfer.html)
- [Contentsoevereiniteit](/info/content-sovereignty.html)

## Waar we in geloven

- [Uitgangspunten](/info/tenets.html)
- [Ons standpunt over AI](/info/ai-stance.html)
- [Input, geen imitatie](/info/input-not-impersonation.html)
- [Lolly zonder AI](/info/without-ai.html)
- [Inclusief ontwerp](/info/inclusive-design.html)
- [De ruil waar we nooit mee instemden](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Op de schouders van reuzen](/info/shoulders-of-giants.html)

## Voor een beveiligingsbeoordeling

- [Beveiliging en verificatie](/info/security.html)
- [Dreigingsmodel](/info/threat-model.html)
- [Server-aanvalsoppervlak](/info/server-surface.html)
- [Platformbeveiliging van Lolly Work](/info/work-security-platform.html)
- [Waar gegevens worden bewaard](/info/work-data-lifecycle.html)
- [AI-markering en de EU AI Act](/info/eu-ai-act.html)
- [Elk formaat dat Lolly leest](/info/parser-inventory.html)
- [AI-bewijs in Lolly Verify](/info/verify-ai-evidence.html)
- [Techniek van Content Credentials](/info/content-credentials-engineering.html)
:::

---

Lolly is [open source](https://github.com/lolly-tools/lolly), en een uitgebrachte versie blijft gratis te gebruiken. In [Hoe Lolly zich verhoudt](/info/positioning.html) staan de licenties.

**We hebben Lolly voor onszelf gebouwd.** SUSE had duizenden bestanden in de eigen huisstijl nodig, gemaakt zonder iets aan externe diensten te geven. Daarom bouwden we een tool die alles op het apparaat doet en brachten die uit als open source, zoals alles wat we maken. We blijven hem onderhouden omdat we hem elke dag gebruiken. **Er is geen verplichting:** alles hier werkt met of zonder ons.

Een pagina gevonden die niet klopt met de code? [Open een issue](https://github.com/lolly-tools/lolly/issues), dan verbeteren we de fout.
