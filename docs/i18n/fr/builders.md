# Lolly pour les développeurs

Crée des fichiers Lolly à partir d'un lien, d'un script, de la ligne de commande ou d'un agent IA.

::: try attendance-bars
:::

Ce lien ouvre le graphique avec tes propres chiffres :

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## Quatre façons de commencer

::: cards
- <!--i:eti-link--> **[Un lien](/info/url-mode.html)** Tous les champs d'un outil peuvent aller dans l'adresse. Sans installation ni compte.
- <!--i:eti-keyboard--> **[La ligne de commande](/info/cli.html)** Produis un fichier ou un dossier de fichiers dans un script ou un build.
- <!--i:eti-chat--> **[Un agent IA](/info/mcp.html)** Connecte un assistant et demande un graphique, un badge ou une présentation.
- <!--i:eti-building--> **[Le serveur de ton organisation](/info/work-automation-api.html)** Envoie des tâches à l'API Lolly Work et récupère les fichiers.
:::

Toutes ces voies utilisent les mêmes outils, donc un script et une personne obtiennent le même fichier.

<!--i:eti-hammer-->
## Créer ton propre outil

Un outil est un dossier avec une liste de champs, un modèle et un peu de CSS. Lolly dessine le formulaire, l'aperçu et le menu d'export.

::: steps
- <!--i:eti-pen-tool--> **[Créer un outil](/info/authoring-tools.html)** Suis le guide avec un exemple qui fonctionne.
- <!--i:eti-chat--> **[Ou demander à un agent](/info/agents-make-tools.html)** L'agent écrit l'outil, vérifie les fichiers et les rassemble pour que tu les ouvres.
- <!--i:eti-file-plus--> **[Ajouter des modèles](/info/tool-starters.html)** Donne aux autres des exemples terminés comme point de départ.
:::

<!--i:eti-search-->
## Tous les guides

::: cols
## Liens et agents

- [Dessiner une image depuis une adresse web](/info/render-from-url.html)
- [Liens qui agissent à l'ouverture](/info/url-export.html)
- [Liens vers des endroits de l'application](/info/url-app-links.html)
- [Agents IA](/info/ai-agents.html)
- [Modifier un document ouvert avec un agent](/info/open-document-agents.html)
- [Inviter un agent dans un document partagé](/info/work-document-agents.html)
- [Partir de ce que la création doit faire](/info/visual-intent.html)
- [Skills de marque](/info/brand-skills.html)

## Ligne de commande

- [Rendre avec la CLI](/info/cli-rendering.html)
- [Fichiers](/info/cli-files.html)
- [Présentations](/info/cli-decks.html)
- [Lots et tâches](/info/cli-automation.html)
- [Vérifier avant de publier](/info/production-checks.html)
- [Signer depuis le terminal](/info/cli-signing.html)
- [L'application de terminal](/info/tui.html)

## Fichiers du design system

- [Tokens de design](/info/design-tokens.html)
- [Flux de travail des tokens](/info/token-workflows.html)
- [Packs de marque](/info/brand-pack.html)
- [Ressources](/info/authoring-assets.html)
- [Importer un design](/info/design-import.html)
- [Configurer un design system](/info/brand-studio.html)

## Lolly Work

- [L'API](/info/work-api.html)
- [La ligne de commande lw](/info/work-cli.html)
- [Systèmes de formation](/info/learning-integration.html)
- [Envois avec reprise](/info/work-resumable-uploads.html)

## Comment Lolly est construit

- [Architecture](/info/overview.html)
- [Contraintes](/info/constraints.html)
- [Déterminisme](/info/determinism.html)
- [Reproductibilité](/info/reproducibility.html)
- [Récupérer le code source](/info/contributing-setup.html)
- [Guide de compilation](/info/build-guide.html)
- [Profils et configuration](/info/configuration.html)
- [Modèle de menaces](/info/threat-model.html)

## Référence

- [API hôte](/info/host-api.html)
- [Manifeste d'outil](/info/tool-manifest.html)
- [Paramètres d'URL réservés](/info/url-parameters.html)
- [Référence de la CLI](/info/cli-reference.html)
- [Transfert de données](/info/data-transfer.html)
- [Glossaire](/info/glossary.html)
:::
