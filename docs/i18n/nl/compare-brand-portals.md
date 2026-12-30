# Lolly en merkportalen

Je kunt Lolly gebruiken naast het merkportaal dat je organisatie al heeft, zoals Bynder, Frontify, Marq of Brandfolder. Het portaal bewaart de goedgekeurde assets, en nieuwe bestanden maak je in Lolly. Lolly Work voegt aanmelden, beoordeling en regels toe op je eigen server.

_Positionering bijgewerkt: 31 oktober 2026. Voorbeeld van leveranciersmogelijkheden gecontroleerd: 28 september 2026._

<!--i:eti-folder-shared-->
## Je bestaande portaal behouden

Een bestaand DAM kan de gezaghebbende bron blijven. De catalogusconnectors van Lolly Work maken een geselecteerd deel van de bibliotheek beschikbaar in Lolly, waar mensen nieuwe bestanden maken volgens de regels van de organisatie. De ondersteunde bronbeperkingen van het DAM en de regels van Lolly Work voor beschikbaarstelling bepalen de toegang. Beoordeling van de uiteindelijke uitvoer is een afzonderlijke beslissing.

[Lolly gebruiken met je bestaande DAM](/info/use-with-dam.html) legt de verantwoordelijkheden en beperkingen uit. [De ervaring van SUSE met Brandfolder](/info/suse-brandfolder.html) beschrijft een geslaagde integratie die beheerders ondersteunde bij veranderingsbeheer vóór een geplande migratie.

Het doel van Lolly is [contentsoevereiniteit](/info/content-sovereignty.html), inclusief controle over de productie en de vrijheid om systemen te kiezen. De eigen bibliotheek en goedkeuringen dienen organisaties die ervoor kiezen die mogelijkheden zelf te beheren. [Lolly voor DAM-leveranciers en implementatiepartners](/info/dam-partners.html) beschrijft hoe de gekoppelde workflow waarde kan toevoegen aan een bestaand gezaghebbend registratiesysteem.

<!--i:eti-award-->
## Wat een gevestigd portaal beter doet

Gevestigde portalen bieden beheerde hosting, ondersteuning en uitgebreide workflows voor assetbeheer. [Het enterprise-DAM van Frontify](https://www.frontify.com/en/solution/enterprise-digital-asset-management) combineert het vinden van assets, toegangscontrole, goedkeuringsworkflows en distributie. De Lolly-stack is jonger. De goedkeuringsketens zijn sequentieel en kunnen niet willekeurig vertakken. [Status en roadmap van Lolly Work](/info/work-status.html) legt de beperkingen van de installatie vast.

<!--i:eti-blend-->
## Waar ze overlappen

Beide bieden goedgekeurde assets, vergrendelde sjablonen, toegangscontrole, beoordeling en distributie. Lolly maakt de bestanden. Sjablonen, designtokens en toegestane invoer bepalen wat iemand kan wijzigen, en renderen kan op het eigen apparaat blijven. Lolly Work voegt identiteit, gedeelde opslag, beleid, goedkeuringen en rapportage toe op infrastructuur die de organisatie beheert.

![Het actieve design system in Settings, weergegeven als omslag en pagina's: de kleuren, typografie en logo's waarmee elke tool tekent](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## Wat Lolly en Lolly Work bieden

| Behoefte | Lolly + Lolly Work |
|---|---|
| Aanmelden en provisioning | OIDC-single sign-on, meerdere identiteitsproviders, SCIM 2.0-gebruikersprovisioning en groepslidmaatschap en het uitschakelen van accounts waarbij bestaande sessies worden ingetrokken. Een identiteitsprovider die alleen SAML ondersteunt, kan verbinding maken via een OIDC-brug zoals Keycloak. |
| Goedgekeurde sjablonen | Lolly definieert de bewerkbare invoer van het sjabloon; Lolly Work past zichtbaarheid per groep en invoerbeleid toe om waarden te vergrendelen, keuzes te beperken of bedieningselementen te verbergen. |
| Gedeelde assetbibliotheek | Uploads van de instantie, collecties, aangepaste metadata en catalogi met toegangscontrole, plus connectors die bestaande DAM- en opslagbibliotheken lezen. |
| Beoordeling | Geordende goedkeuringsstappen, bevoegde groepen goedkeurders, quorumregels en functiescheiding; beoordeling kan inzendingen voor de catalogus en bezorging naar organisatiebestemmingen regelen. |
| Assetgeschiedenis en beschikbaarheid | Versies en terugzetten voor assets van de instantie, bewaartermijnen en bewaarblokkeringen, geplande beschikbaarheid, verval en intrekking. Gekoppelde aanbieders behouden hun eigen brongeschiedenis. |
| Licenties en naamsvermeldingen | Lolly legt de licentie vast van elke bron die een bestand gebruikt en bereidt de vereiste naamsvermeldingen voor; [Creatieve rechten en naamsvermelding](/info/creative-rights.html) legt uit wat het vastlegt en waar naamsvermeldingen worden geschreven. Het regelt geen rechten. |
| Rapportage | Aantallen assetgebruik en downloads, tool- en exportactiviteit, dashboards en een auditspoor. Het toeschrijven van gebruik volgt het telemetriebeleid van de installatie; de standaardinstelling voor toeschrijving vereist toestemming. |
| Distributie | Verlopende, intrekbare links, gedeelde collecties, gasttoegang en bezorging naar geconfigureerde organisatiebestemmingen. |
| Een openbare merkpagina | Lolly schrijft een statische [merkpagina](/info/brand-page.html), vanuit Lolly Design System Setup of de opdrachtregel: logo's, kleuren, typografie, regels en voorbeelden voor mensen, met tokens, `DESIGN.md` en skills voor agents. Je host de map, of een beheerder schakelt [hosting van merkpagina's](/info/work-design-system-administration.html#host-a-brand-page) in Lolly Work in, wat standaard uit staat. |

[Catalogus en inhoud](/info/work-catalog.html), [Goedkeuringen](/info/work-approvals.html) en [Beleid en governance](/info/work-governance.html) beschrijven deze functies en hun configuratie.

<!--i:eti-checklist-->
## Evalueer de gecombineerde workflow

Gebruik [de productiereeks voor evenementkaarten](/info/dam-production.html) om brontoegang, toegestane bewerkingen, uitvoerbeoordeling en bezorging te testen met je eigen bibliotheek. [Wat waar draait](/info/compare.html#what-runs-where) vermeldt de beperkingen die voor elke vergelijking gelden. Een bronverbinding op zichzelf vormt geen partnerschap met een leverancier of kwalificatie voor elke tenant.

[Hoe Lolly zich verhoudt tot andere producten](/info/positioning.html) bevat de functievergelijking. Leveranciersnamen duiden de vergeleken producten aan. Lolly heeft geen banden met hen.
