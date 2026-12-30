# Lolly sammenlignet, verktøy for verktøy

Lolly lager ferdige filer som følger merkevaren din, på din egen enhet. Lolly kan erstatte noen designapper og virker sammen med andre. Hver side nedenfor begynner med det det andre produktet gjør bedre.

_Sist sjekket: 28. september 2026._

<!--i:eti-grid-->
## Sammenlign etter produkt

- [Lolly og Canva](/info/compare-canva.html) - maler, hverdagsdesign og felles produksjon for merkevaren.
- [Lolly og Adobe](/info/compare-adobe.html) - redigering, konvertering, profesjonelle resultater og Content Credentials.
- [Lolly og Figma](/info/compare-figma.html) - design, samarbeid i sanntid og produksjon av ressurser til gjenbruk.
- [Lolly og Penpot](/info/compare-penpot.html) - design med åpen kildekode, delte tokener og arbeid i organisasjoner.
- [Lolly og merkevareportaler](/info/compare-brand-portals.html) - godkjente biblioteker, låste maler, identitet, gjennomgang og rapportering.
- [Lolly og render-API-er](/info/compare-render-apis.html) - automatisk produksjon på enheten din, i CI eller på din egen server, og [hvordan du bytter](/info/work-move-from-render-api.html) fra Bannerbear eller Placid.
- [Lolly og filkonverterere på nett](/info/compare-converters.html) - konvertering av formater på din egen enhet.
- [Sammenligning av MCP-er for AI-design](/info/create/compare-ai-design-mcps.html) - filformater, drift, tilgang for agenter og lisensiering for Lolly Tools og IMG.LY CoDesign.

[Slik sammenlignes Lolly](/info/positioning.html) viser funksjonene side om side. Hver sammenligning er datert. En påstand som ikke lenger stemmer for et av produktene, må rettes.

<!--i:eti-map-pin-->
## Hva kjører hvor

Hver sammenligning dekker to deler av ett prosjekt med åpen kildekode. **Lolly** er motoren, appene og verktøyene. **Lolly Work** er organisasjonsserveren, som vedlikeholdes i [lolly-work-kodelageret](https://github.com/lolly-tools/lolly-work). Begge er MPL-2.0, og en organisasjon bestemmer hvilke Lolly Work-tjenester som skal slås på.

::: cols
## På enheten din: Lolly

- Ingen konto for frittstående bruk
- Oppretting, redigering, konvertering og eksport
- Fungerer uten nett når verktøyene og ressursene som trengs, er lagret
- Content Credentials signert på enheten
- Private samarbeid mellom to enheter, uten server

## På organisasjonens server: Lolly Work

- Engangspålogging, SCIM-provisjonering, roller og policyer
- Delte kataloger, teamprosjekter og arbeidssamarbeid
- Godkjenninger, bruksrapportering og revisjonsposter
- Gjengivelse på server, gjenopprettbare jobber og godkjent levering
- Serversignering med organisasjonens identitet
:::

Frittstående bruk holder filene på enheten. Hvis du velger delte prosjekter, et arbeidssamarbeid, en gjengivelse på server eller levering, sendes dataene funksjonen trenger til organisasjonens server.

<!--i:eti-info-->
## Hva alle sammenligninger forutsetter

Disse begrensningene gjelder alle sidene i denne samlingen:

- **Samarbeid i Lolly Work kjører i dag på én servernode.** Omfanget og driftshistorikken er annerledes enn for de veletablerte skytjenestene. [Status og veikart for Lolly Work](/info/work-status.html) beskriver dagens begrensninger.
- **Den [offentlige demoen](/info/start/what-lolly-work-does-today.html#try-the-demo) er midlertidig.** En varig installasjon for en organisasjon trenger permanent lagring og en driftsansvarlig. [Installer Lolly Work](/info/work-install.html) dekker begge deler.
- **Det er ingen programvarelisens per bruker** for Lolly eller for en Lolly Work du drifter selv. Vertstjenester, lagring og drift koster fortsatt penger.
- **En signatur er ikke det samme som en betrodd signatar.** En kontroll viser signataren som betrodd bare når den stoler på sertifikatet som signerte filen. [Identitet i Content Credentials](/info/content-credentials-identity.html) forklarer hvordan.
