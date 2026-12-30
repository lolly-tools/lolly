# Confiance

Lolly crée tes fichiers sur ton propre appareil. Ces guides expliquent comment cela fonctionne et comment le vérifier par toi-même.

> **Avec Lolly, Internet est facultatif : utilise-le quand il t'aide, sans jamais céder le contrôle.** Une police que tu choisis, un lieu que tu cherches, un lien que tu partages : rien ne se passe en ligne sans que tu l'aies demandé. Rien de ce que tu crées ne quitte ton appareil, sauf si tu l'envoies ou actives une fonction qui le fait, comme Sync. L'application te demande avant de télécharger un modèle d'IA local, et Lolly Design System Setup te demande avant de récupérer une police chez Google. Personne ne t'écoute. Passe hors ligne et tout ce que tu as continue de fonctionner. **La liberté, ça a du bon.**

<!--i:eti-checklist-->
## Ce que tu peux vérifier aujourd'hui

::: cards
- <!--i:eti-lock--> **[Tes fichiers restent chez toi](/info/privacy.html)** Ni compte ni outil d'analyse. La politique de confidentialité liste chaque requête que l'application peut faire.
- <!--i:eti-stamp--> **[D'où vient un fichier](/info/content-credentials-identity.html)** Les exports sont signés par défaut avec des Content Credentials, et les attestations antérieures sont conservées.
- <!--i:eti-search--> **[Les données cachées d'un fichier](/info/verify-yourself.html)** Vois le lieu, les noms et les modifications que contient une photo ou un PDF, puis retire-les.
- <!--i:eti-sparkles--> **[Ce que l'IA a créé](/info/ai-features.html)** Les images que Lolly génère sont marquées comme créées par IA.
- <!--i:eti-award--> **[Le travail des autres](/info/creative-rights.html)** Lolly consigne la licence de chaque source et liste les crédits nécessaires.
- <!--i:eti-globe--> **[Ce qu'un serveur peut voir](/info/server-surface.html)** Chaque service, ce qu'il reçoit et combien de temps il garde les données.
:::

<!--i:eti-stamp-->
## Vérifier un fichier

Dépose un fichier sur [Lolly Verify](/#/verify). La vérification se fait sur ton appareil.

![Lolly Verify avec une image d'orage créée par IA. L'attestation est intacte et le fichier est inchangé](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Ce que Lolly Verify contrôle](/info/what-verify-checks.html) explique chaque résultat.

<!--i:eti-building-->
## Quand ton organisation gère le serveur

Un serveur Lolly Work tient un journal d'audit des connexions et des autres actions encadrées, comme les approbations. Il consigne aussi quelles versions de l'application se connectent et, quand ta session est ouverte, depuis quels appareils. Les chiffres d'utilisation listent des identifiants d'outils et des formats de fichiers, jamais ce que tu saisis, et ton organisation peut les désactiver. L'application t'informe quand tu te connectes. Voir [Télémétrie et tableaux de bord](/info/work-telemetry.html).

<!--i:eti-search-->
## Tous les guides

::: cols
## Tes fichiers et tes données

- [Politique de confidentialité](/info/privacy.html)
- [Vérifie-le toi-même](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Droits créatifs et crédits](/info/creative-rights.html)
- [Importer et emporter ton travail](/info/data-transfer.html)
- [Souveraineté du contenu](/info/content-sovereignty.html)

## Nos convictions

- [Principes](/info/tenets.html)
- [Notre position sur l'IA](/info/ai-stance.html)
- [Une contribution, pas une imposture](/info/input-not-impersonation.html)
- [Lolly sans IA](/info/without-ai.html)
- [Conception inclusive](/info/inclusive-design.html)
- [Le marché qu'on n'a jamais accepté](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Sur les épaules des géants](/info/shoulders-of-giants.html)

## Pour un audit de sécurité

- [Sécurité et vérification](/info/security.html)
- [Modèle de menaces](/info/threat-model.html)
- [Surface du serveur](/info/server-surface.html)
- [Sécurité de la plateforme Lolly Work](/info/work-security-platform.html)
- [Où les données sont stockées](/info/work-data-lifecycle.html)
- [Marquage de l'IA et règlement IA de l'UE](/info/eu-ai-act.html)
- [Tous les formats que Lolly analyse](/info/parser-inventory.html)
- [Preuves d'IA dans Lolly Verify](/info/verify-ai-evidence.html)
- [Ingénierie des Content Credentials](/info/content-credentials-engineering.html)
:::

---

Lolly est [open source](https://github.com/lolly-tools/lolly), et une version publiée reste gratuite. [Comment Lolly se compare](/info/positioning.html) donne les licences.

**Nous avons créé Lolly pour nous-mêmes.** SUSE avait besoin de milliers de fichiers conformes à sa marque, créés sans rien confier à des services externes. Nous avons donc construit un outil qui fait tout sur l'appareil et l'avons publié en open source, comme tout ce que nous créons. Nous continuons à le maintenir parce que nous l'utilisons chaque jour. **Il n'y a aucune obligation :** tout fonctionne ici avec ou sans nous.

Une page ici ne correspond pas au code ? [Ouvre un ticket](https://github.com/lolly-tools/lolly/issues) et nous corrigerons l'erreur.
