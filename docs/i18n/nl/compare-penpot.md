# Lolly en Penpot

Penpot is voor het ontwerpen van interfaces en prototypes, en Lolly voor het maken van kant-en-klare bestanden uit een ontwerp. Beide zijn open source en lezen dezelfde design tokens, dus een team kan ze samen gebruiken.

_Laatst gecontroleerd: 28 september 2026._

<!--i:eti-award-->
## Wat Penpot beter doet

[Penpot](https://penpot.app/) biedt interfaceontwerp, componenten, flexibele lay-outs, interactieve prototypes en inspectie voor ontwikkelaars, met bewerken in realtime en live cursors. Het biedt gehoste en zelf gehoste installaties, met [installatieopties voor Docker en Kubernetes](https://help.penpot.app/technical-guide/getting-started/). Voor het ontwerpen van een toepassing is Penpot de tool.

<!--i:eti-blend-->
## Waar ze overlappen

[De designtokens van Penpot](https://help.penpot.app/user-guide/design-systems/design-tokens/) gebruiken het DTCG-formaat, dat Lolly ook leest, zodat kleuren, typografie en andere tokenwaarden tussen de twee kunnen worden uitgewisseld. Lolly's [Een ontwerp importeren](/info/design-import.html) opent een `.penpot`-export als bewerkbare lay-out, en **Send to Penpot** in Lolly stuurt een ontwerp terug als `.penpot`-archief. Lolly onderhoudt ook de [Lolly Export-plugin voor Penpot](https://github.com/lolly-tools/lolly-plugins-penpot-export), die de engine van Lolly gebruikt om op verzoek Content Credentials op het apparaat toe te voegen.

<!--i:eti-lolly-->
## Hoe Lolly het overlappende werk doet

Het canvas van Lolly Design maakt bewerkbare assets en kan van een lay-out een [tool met regels](/info/create-a-tool.html) maken. Dezelfde tool rendert in de browser, de desktopapp of de CLI en maakt varianten op basis van gegevens. Bij zelfstandig gebruik rendert en ondertekent Lolly op het apparaat, zonder account of server. Een [privésamenwerking](/info/collaborate.html) koppelt twee apparaten rechtstreeks.

<!--i:eti-building-->
## Met een organisatie

Lolly Work voegt single sign-on, SCIM-provisioning, gedeelde catalogi en projecten, rollen, goedkeuringen, auditregistraties, werksamenwerkingen en renderen op de server toe. Beide repository's vallen onder MPL-2.0 en een organisatie kan beide draaien. [Wat waar draait](/info/compare.html#what-runs-where) zet de twee delen naast elkaar.

Je kunt beide gebruiken: Penpot voor interfaceontwerp en prototyping, Lolly voor herhaalbare bestanden.

Penpot is een handelsmerk van zijn eigenaar. Deze pagina beschrijft waar de twee producten overlappen en heeft geen banden met Penpot.
