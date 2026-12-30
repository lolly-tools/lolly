# Lolly e Penpot

Penpot serve a progettare interfacce e prototipi, e Lolly a creare file finiti a partire da un design. Entrambi sono open source e leggono gli stessi token di design, quindi un team può usarli insieme.

_Ultima verifica: 28 settembre 2026._

<!--i:eti-award-->
## Cosa fa meglio Penpot

[Penpot](https://penpot.app/) offre design di interfacce, componenti, layout flessibili, prototipi interattivi e ispezione per gli sviluppatori, con modifica in tempo reale e cursori live. Offre installazioni ospitate e gestite in proprio, con [opzioni di installazione per Docker e Kubernetes](https://help.penpot.app/technical-guide/getting-started/). Per progettare un'applicazione, Penpot è lo strumento adatto.

<!--i:eti-blend-->
## Dove si sovrappongono

I [design token di Penpot](https://help.penpot.app/user-guide/design-systems/design-tokens/) usano il formato DTCG, che legge anche Lolly, quindi colori, caratteri e altri valori dei token passano tra i due. [Importa un design](/info/design-import.html) di Lolly apre un'esportazione `.penpot` come layout modificabile e **Send to Penpot** in Lolly invia un design in senso inverso come archivio `.penpot`. Lolly mantiene anche il [plugin Lolly Export per Penpot](https://github.com/lolly-tools/lolly-plugins-penpot-export), che usa il motore di Lolly per aggiungere Content Credentials sul dispositivo su richiesta.

<!--i:eti-lolly-->
## Come Lolly svolge il lavoro comune

La tela di Lolly Design crea risorse modificabili e può trasformare un layout in uno [strumento con regole](/info/create-a-tool.html). Lo stesso strumento renderizza nel browser, nell'app desktop o nella CLI e crea varianti dai dati. Lolly in uso autonomo renderizza e firma sul dispositivo, senza account né server. Una [collaborazione privata](/info/collaborate.html) collega direttamente due dispositivi.

<!--i:eti-building-->
## Con un'organizzazione

Lolly Work aggiunge single sign-on, provisioning SCIM, cataloghi e progetti condivisi, ruoli, approvazioni, record di audit, collaborazioni di lavoro e rendering sul server. Entrambi i repository sono MPL-2.0 e un'organizzazione può eseguirli entrambi. [Cosa viene eseguito e dove](/info/compare.html#what-runs-where) mette le due parti a confronto.

Puoi usare entrambi: Penpot per il design di interfacce e la prototipazione, Lolly per i file ripetibili.

Penpot è un marchio del suo proprietario. Questa pagina descrive dove i due prodotti si sovrappongono e non è affiliata a Penpot.
