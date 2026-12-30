# Commencer

Ouvre une création terminée, change le texte et exporte la tienne. Tu n'as pas besoin de compte.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[D'autres exemples](/info/examples.html) · [Créer ton premier fichier, étape par étape](/info/make-something.html) · [Qu'est-ce que Lolly ?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Ajouter ta marque

lolly.tools s'ouvre avec [Lolly Demo](/info/lolly-demo.html), un design system d'exemple. Configure le tien et chaque outil utilise tes couleurs, tes polices et ton logo.

![La salle Colours de Lolly Design System Setup sur un nouveau design system : une pastille active, un champ et toute la première décision](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Ouvre [Lolly Design System Setup](/#/start) et pars de ce que tu as :

- <!--i:palette--> **Une couleur.** Choisis ta couleur principale. Lolly en tire une palette, avec une apparence claire et une sombre.
- <!--i:upload--> **Un fichier de tokens.** **Ajouter depuis…** accepte un fichier de tokens de Penpot ou Tokens Studio, un SVG ou un pack `LollyBrand`.
- <!--i:pentool--> **Un design terminé.** Dans Lolly Design, choisis **Importer un design** et ouvre un [fichier Figma, Penpot, Illustrator, InDesign ou PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Une charte graphique.** [De la charte graphique au design system](/info/onboard-a-brand.html) couvre une identité complète.

Tu peux t'arrêter après une couleur. [Lolly Design System Setup](/info/brand-studio.html) explique chaque salle.

::: details Voir, changer et partager un design system
- **Voir le design system actif** dans **Paramètres → Design system**.
- **Changer** dans **Paramètres → Préférences → Design systems**. Une organisation peut en avoir plusieurs. [Architectures de marque](/info/brand-architectures.html) compare les configurations.
- **Partager** un design system sous forme de fichier `LollyBrand`. Un collègue importe le fichier et obtient les mêmes couleurs, polices et règles.
- **Un design system géré** vient de ton organisation et porte un cadenas. Crée une copie pour le modifier.

![L'onglet Design system dans Paramètres : le design system actif sous forme de couverture et de pages](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Pour les développeurs : créer un pack de marque en ligne de commande
`ingest:brand` lit un fichier `tokens.json`, un dossier d'ensembles de tokens avec `$metadata.json` ou une archive `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` enregistre la marque comme profil et construit son catalogue. Lance la commande avec `LOLLY_PROFILE=acme` pour utiliser le nouveau pack. Voir [Configuration](/info/configuration.html) et [Tokens de design](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Importe ce que tu as déjà

- <!--i:pentool--> **Les designs** s'ouvrent dans Lolly Design avec un texte et des calques modifiables. [Importer un design](/info/design-import.html) liste chaque format.
- <!--i:document--> **Les présentations.** Dépose un fichier PowerPoint et utilise ses diapositives, ou [fais passer toute la présentation à ton design system](/info/rebrand.html).
- <!--i:layers--> **Les données.** Colle un tableau ou dépose un fichier CSV pour remplir un graphique, un programme ou une série de billets.

Tes fichiers sont lus sur ton appareil. Un site web peut aussi [ouvrir un fichier dans Lolly à partir d'un lien](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Produis en série, partage et automatise

Une affiche et quatre lignes dans une feuille de calcul :

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Crée un fichier par ligne** dans [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Partage un lien** qui ouvre la même création sur un autre écran, ou [définis ce que les autres peuvent modifier](/info/create-a-tool.html).
- <!--i:download--> **Exporte** pour l'impression, l'écran ou la vidéo. [Exporter un fichier](/info/exporting.html) couvre les tailles et les formats.
- <!--i:cpu--> **Automatise** avec [un assistant IA](/info/collaborating-with-agents.html), [la ligne de commande](/info/cli.html) ou [MCP](/info/mcp.html).
