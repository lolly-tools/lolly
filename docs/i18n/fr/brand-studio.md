# Lolly Design System Setup

<a id="design-system-setup"></a>

Ajoute ton logo, tes couleurs et tes polices, et tous les outils Lolly les utilisent. [Ouvrir Design System Setup](/#/start).

![La salle Couleurs sur Lolly Demo : la palette à gauche et une affiche dans ces couleurs à droite](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Commencer par un seul choix utile

::: steps
- <!--i:eti-image--> **[Ajoute un logo](#logos)** Lolly liste ses couleurs et tu choisis la principale.
- <!--i:eti-palette--> **[Ajoute tes couleurs](#the-first-colour)** Colle-les, choisis-les ou prends-les dans une image.
- <!--i:eti-type--> **[Choisis une police](#type)** Utilise une Google Font ou ton propre fichier de police.
- <!--i:eti-download--> **[Exporte](#move-a-brand-between-devices)** Enregistre tout le design system dans un seul fichier.
:::

Chaque étape est facultative, dans l'ordre que tu veux. [Essaie une carte](/#/tool/card) pour voir tes réglages dans un design. Si tu as une charte graphique, commence par [De la charte graphique au design system](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Dépose tes fichiers de logo dans la salle **Logos**. Lolly suggère un emplacement pour chaque fichier. Appuie sur **Placer** pour confirmer.

Il y a huit emplacements facultatifs : horizontal et vertical, chacun en version principale, inversée, mono et mono inversée. Quand Lolly demande **Quelle est la couleur principale ?**, choisis-en une et appuie sur **Utiliser ces couleurs**.

::: details Créer un logo à partir d'un nom
Ouvre [Wordmark](/t/wordmark) et tape le nom. Il compose le mot dans la police de ton design system et exporte un SVG avec les lettres en contours. Dépose ensuite le fichier dans la salle **Logos**.
:::

::: details Fichiers de logo, marges et logos supplémentaires
- **Types de fichier.** Un emplacement accepte SVG, PNG, JPEG ou WebP. Un SVG donne les couleurs exactes. Les autres types donnent les couleurs qui couvrent une grande partie du logo.
- **Un autre emplacement.** Appuie sur **Changer d'emplacement** pour voir les huit. **Remplacer** change le logo d'un emplacement rempli.
- **Marges larges.** Lolly propose de les rogner. Appuie sur Échap pour garder l'original.
- **Versions manquantes.** Lolly peut créer une version mono ou inversée pour un emplacement vide. La proposition porte la mention *Généré*.
- **Symboles personnalisés** sert à une icône, un blason ou un favicon.
- **Un autre jeu de logos.** Appuie sur **+ Ajouter un autre logo** pour une sous-marque, un produit ou un événement. [Architectures de marque](/info/brand-architectures.html) montre quand en utiliser un.
- **Couleurs du logo.** La couleur principale devient ta couleur primaire. Un neutre foncé devient la couleur du texte. **Pas maintenant** laisse les couleurs dans le **Plateau**. Sur une nouvelle installation, Lolly applique aussitôt la couleur la plus probable et propose **Annuler**.
:::

<!--i:eti-palette-->
## Couleurs

### La première couleur

Utilise le champ en haut de la salle **Couleurs**.

- **Coller** une valeur hexadécimale, `rgb()` ou `oklch()`, un nom de couleur ou toute une liste, puis appuyer sur **Ajouter**.
- **Choisir une couleur** avec la pastille, ou à l'écran si ton navigateur a une pipette.
- **Déposer une image** pour prendre ses couleurs. L'image reste sur cet appareil.

Ta première couleur devient la couleur **primaire**.

### Rôles des couleurs : comment les couleurs sont nommées

Un rôle est la fonction d'une couleur, avec tes propres mots. Dans **Rôles de couleur**, nomme le rôle, choisis une couleur claire et une foncée, puis choisis à quoi les outils utilisent ce rôle.

![Le tableau Rôles de couleur d'une marque textile inventée : Main, Accent, Supporting et Tertiary, chacun avec une couleur claire, une couleur foncée et son usage](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly le lit comme | Sert à |
|---|---|
| **Couleur principale** | Les grandes formes et les boutons |
| **Couleur du partenaire** | La deuxième couleur d'une création |
| **Arrière-plan** | Ce qui est derrière tout le reste |
| **Texte** | Les titres et le texte courant |
| **Texte discret** | Les légendes et les petits caractères |
| **Filets** | Les filets, bordures et séparateurs |
| **Par le nom seulement** | Rien, jusqu'à ce que quelqu'un choisisse le rôle dans un champ de couleur |

Un design system peut avoir plusieurs couleurs principales. [Ajouter des variantes de couleur à un design system](/info/colourways.html#add-colourways-to-a-design-system) donne les étapes.

::: details Modifier les rôles et vérifier le contraste
- **Ajouter.** **+ Ajouter un rôle** suggère **Primary, Secondary** ou **Main, Accent, Supporting, Tertiary**. Tu peux saisir d'autres mots.
- **Usages.** Chaque usage appartient à un seul rôle. Choisir un usage déjà pris par un autre rôle le déplace vers celui-ci. Lolly ne devine pas un usage à partir du mot. Un usage sans rôle garde la couleur du design system et figure sous le tableau.
- **Couleurs.** Appuie sur une valeur pour changer cet aspect dans la variante de couleur choisie. **Comme clair** copie la couleur claire vers le sombre. **Copié** signale une couleur que personne n'a encore choisie. **Garder cette couleur** confirme le choix.
- **Contraste.** La pastille **Aa** montre la couleur de texte que Lolly choisit, avec **Le texte se lit bien**, **Grand texte seulement** ou **Difficile à lire comme texte**. L'évaluation ne concerne que le texte. L'infobulle montre les valeurs APCA et WCAG.
- **Couleur de texte du fichier.** **Couleur de texte propre** signale une valeur dont le fichier indique la couleur de texte. Lolly garde cette couleur.
- **Renommer.** Seul le mot change. Les créations qui utilisent le rôle continuent de fonctionner.
- **Réordonner.** Fais glisser la poignée, ou place le focus dessus, appuie sur Espace, utilise les flèches et appuie à nouveau sur Espace.
- **Retirer.** Lolly liste ce qui utilise le rôle. **Retirer et garder ces couleurs** laisse les couleurs des outils telles quelles. Un rôle reste tant qu'une règle interne, un groupe de la charte, un champ d'outil ou un token l'utilise. Lolly ne peut pas voir un rôle utilisé par son nom dans un document Lolly Design enregistré. Le document signale alors la couleur comme non résolue.
:::

::: details Où les rôles apparaissent dans les outils, les graphiques et les fichiers
- **Champs de couleur.** Chaque champ de couleur liste d'abord les rôles. Un rôle que tu choisis suit la variante de couleur. **Aa** à côté d'un rôle prend sa couleur de texte. Le reste est sous **Autres couleurs**.
- **Graphiques.** Dans Lolly Chart, la palette **Design system - colour roles first** utilise les rôles dans ton ordre. Elle laisse de côté les rôles lus comme arrière-plan, texte, texte discret ou filets.
- **Nouvelles créations.** **Tools start on** définit le traitement de couleur d'une nouvelle création : **Brand tint**, **Couleur principale**, **Encre** ou **Surface**. **Each tool's own choice** est la valeur par défaut. Le travail enregistré ne change pas. Ce réglage est `toolDefaults` dans [le fichier de tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agents.** Les agents lisent les mots dans le brief de design, `lolly://tokens` et le `AGENTS.md` d'une page de marque. Lolly leur donne ces mots comme des données, jamais comme des instructions.
- **Terminal et autres fichiers.** `lolly system status` liste les rôles. [Les rôles de couleur dans d'autres formats](/info/design-tokens.html#colour-roles-in-other-formats) montre ce que garde chaque format.
:::

::: details Les rôles dans un fichier de tokens écrit à la main
Les couleurs sans rôle sont listées sous **Dans ce fichier, sans rôle pour l'instant**. Saisis un mot et appuie sur **Créer un rôle**. Sans rôle, elles fonctionnent toujours par leur nom.

Un token dont le nom contient un chiffre ne peut pas être un rôle. Quand un enregistrement du fichier n'est pas valide, le tableau n'a pas de commandes et affiche la raison.
:::

::: details Toutes les couleurs que lit un outil
Un outil peut utiliser sept couleurs : **Principale**, **Secondaire**, **Surface**, **Texte**, **Sourd**, **Bord** et **Sur la primaire**. Tu peux en laisser certaines non définies. Une couleur non définie utilise la couleur de départ ou affiche **↳ suit la primaire**.

**Sur la primaire** est la couleur du texte sur ta couleur primaire. Lolly la calcule, donc il n'y a pas de sélecteur. **Clair** et **Sombre** changent l'aspect que tu vois.

Dans un design system avec des variantes de couleur, règle la couleur primaire, la secondaire et la surface teintée de chaque variante dans l'éditeur d'échantillons.

La couleur d'accent de l'application vient aussi de ton design system. Pour garder l'application neutre, désactive **L'interface suit le design system** dans **Paramètres → Apparence**. Les outils et les exports utilisent toujours le design system.
:::

### Trouver plus de couleurs

| Ouvre | Résultat |
|---|---|
| **Explorer teintes et harmonies** | Suggère des nuances et des couleurs proches. Appuie sur une nuance pour n'ajouter que celle-ci. |
| **Trouver les couleurs correspondantes** | Suggère des couleurs assorties à ta couleur primaire, chacune avec **+ Ajouter**. |
| **Reconstruire toute la palette…** | Remplace la palette à partir d'une couleur, après ta relecture des changements. |

::: details Reconstruire toute la palette
Appuie sur **Prévisualiser la reconstruction complète**. La relecture compte les rôles, les couleurs, les courbes de teinte et les verrous d'impression qui restent et ceux qui changent. **Appliquer la palette reconstruite** fait le changement et **Annuler** laisse tout tel quel. Après l'application, **Annuler** restaure tout le design system.

Dans un design system avec des variantes de couleur, la variante par défaut suit la nouvelle couleur. Les autres gardent leurs couleurs, leurs noms, leur ordre et leurs réglages. Si Lolly ne peut pas modifier la façon dont un design system stocke ses variantes, la carte donne la raison et rien ne change.
:::

::: details Courbes de teinte, contraste et réglages d'impression
- **Explorer teintes et harmonies.** Choisis une **Couleur de départ**, une **Combinaison** et de 3 à 20 **Nuances**. **Affiner** règle l'intensité et le contraste.
- **Trouver les couleurs correspondantes.** Choisis complémentaire, adjacente, triade, tétrade ou analogue. Analogue prend de 2 à 5 **Accents** et un **Angle** de 10° à 45°.
- **Courbes de teinte.** Change la luminosité, la chroma et la teinte le long d'une série de nuances.
- **Contraste.** **Verrou de contraste** ajuste les nuances à des cibles APCA sur un fond que tu choisis. **Faire pivoter la teinte** tourne toute la série.
- **Impression.** Garde l'encre automatique de la couleur primaire, ou définis une composition CMJN ou un ton direct.

Pour créer un lien vers une section, ajoute sa clé à `#/start?area=color&focus=` : `generate`, `curves`, `contrast`, `print` ou `chart`.
:::

### La palette et chaque échantillon

Clique sur un échantillon pour changer son nom, sa couleur, son rôle ou ses encres d'impression. **Graphique des couleurs** montre la palette sur un cercle. Fais glisser un point pour changer une couleur. Clique sur un espace vide pour en ajouter une.

![Le cercle chromatique avec un point pour chaque couleur de la palette et les gris sur le côté](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Réglages d'un échantillon et encres d'impression
- **Couleur.** Utilise les curseurs OKLCH, **Hex**, **HSL**, **RGB** ou **CMJN**. Ici, CMJN ne fait que convertir en couleur d'écran.
- **Stocké en** définit comment la couleur est enregistrée : **LCH** (par défaut, qui inclut les couleurs à gamut étendu), Hex, RGB ou HSL.
- **Utiliser comme** donne un rôle à l'échantillon. Appuie à nouveau sur le rôle pour le retirer.
- **Substituts d'impression** définit des valeurs **CMJN** exactes ou une **Couleur ton direct**. Un ton direct a un **Nom** comme `PANTONE 186 C`, un **Nuancier** facultatif et une **Finition** : dorure, gaufrage, débossage, vernis sélectif, toucher doux, découpe, rainage ou perforation. Les exports PDF CMJN et TIFF les utilisent. Voir [Profils de couleur](/info/exporting.html#colour-profiles) et [Tons directs en quadri](/info/exporting.html#spot-inks-as-process).
- **Dans d'autres espaces** définit une valeur séparée pour un espace de couleur. Ta valeur remplace la valeur calculée à l'export.
- **Gamut**, dans le graphique des couleurs, montre où s'arrête la plage affichable.
- **Supprimer.** Une couleur que tu as ajoutée est supprimée. Une nuance générée ou une couleur de rôle est seulement masquée, donc les outils qui l'utilisent continuent de fonctionner.
:::

::: details Travailler avec beaucoup d'échantillons
- **Sélectionner à la souris.** Appuie sur **Sélectionner**, ou trace un rectangle sur un espace vide. Un clic avec Maj prend une plage. Un clic avec Cmd ou Ctrl en ajoute ou en retire un.
- **Sélectionner au doigt.** Maintiens un échantillon, puis touche les autres.
- **Sélectionner au clavier.** Les flèches déplacent, Maj et une flèche étendent, Espace coche ou décoche, Suppr supprime et Échap efface la sélection. Cmd-A ou Ctrl-A prend toutes tes couleurs.
- **Réordonner.** Fais glisser la poignée, ou place le focus dessus, appuie sur Espace, utilise les flèches et appuie à nouveau sur Espace. Échap annule.
- **Changer une valeur.** Appuie sur `l`, `c` ou `h`, puis utilise les flèches.

La barre de sélection contient **Déplacer vers**, **Donner un rôle**, **Télécharger**, **Dupliquer**, **Copier les valeurs** et **Supprimer**. Un seul Cmd-Z ou Ctrl-Z annule une action groupée.
:::

::: details Dégradés
**Dégradés** crée des dégradés à partir de la palette. Chacun a de 2 à 8 couleurs et un angle. Chaque couleur vient d'un échantillon, donc le dégradé change avec lui. Les couleurs se mélangent en OKLCH.
:::

Télécharge la palette en tokens de design, CSS, SCSS, GIMP ou Adobe Swatch Exchange depuis le haut de la palette. [Emporter ta palette et tes polices partout](/info/using.html#take-your-palette-and-fonts-anywhere) compare les formats.

<!--i:eti-type-->
## Typographie

1. Appuie sur **Choisir pour Principale**. C'est la police du texte courant, des boutons et des outils.
2. Saisis un nom de Google Fonts et appuie sur **Aperçu**, ou dépose ton propre fichier TTF, OTF ou WOFF.
3. Appuie sur **Utiliser cette graisse**.

Les titres, le code et l'italique utilisent la police principale jusqu'à ce que tu choisisses une police pour chacun.

![Les quatre cartes de police de la salle Typo : Principale, Titres, Code et Italique, chacune avec une ligne d'exemple](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly demande ton accord avant la première requête à Google. Google reçoit le nom de la police et ton adresse IP. La police reste ensuite sur cet appareil et fonctionne hors ligne.

::: details Les polices sur cet appareil
Le panneau **Polices** liste chaque police et ses rôles. Les tiennes sont en premier, sous **Dans le design system**, et tu peux les supprimer. Les polices de départ sont dans une ligne repliée. **Ajouter une graisse** en installe une autre.

**Récupérer depuis Google** retient ta réponse. **Annuler** n'envoie rien à Google. Les polices de Google ont une licence ouverte : OFL, Apache ou UFL. Les polices que tu ajoutes sont incluses dans le fichier du design system.
:::

<!--i:eti-upload-->
## Importer une marque

Appuie sur **Ajouter depuis…**, choisis ce que tu as et relis le résultat avant d'appliquer quoi que ce soit.

| Choix | Ce que tu obtiens |
|---|---|
| **Lolly fichier de conditionnement ou de conception** | Tokens, couleurs et, depuis un pack Lolly, polices et logos |
| **PDF** | Logos, couleurs et polices d'une présentation ou d'une charte |
| **Logo ou capture d'écran** | Une palette suggérée |
| **Page web enregistrée** | Couleurs et noms de police depuis le HTML et le CSS |
| **Fichier de police** | La police, installée dans **Typo** |
| **Site web** | Couleurs, polices et logos d'une page, dans l'application ou avec l'extension de navigateur |
| **Organisation library** | Logos, PDF et polices d'une bibliothèque connectée |

Les éléments importés attendent dans le **Plateau** jusqu'à ce que tu les ajoutes. Lis un fichier de tokens reçu d'une personne que tu ne connais pas avant de l'appliquer, car le contrôle de Lolly contre les instructions cachées peut manquer certaines formulations.

::: details Types de fichier et limites
- **Pack Lolly** (`.lolly`, ou `.zip` pour les versions web antérieures à 1.0.7). S'installe en une étape.
- **Tokens de design** (`.json`). W3C DTCG ou Tokens Studio, ou un zip de jeux de tokens.
- **Penpot** (`.penpot`). Apporte ses tokens de design.
- **SVG.** Choisis parmi ses couleurs. La première devient ta couleur primaire.
- **Palette** (`.gpl` ou `.ase`). Couleurs GIMP et Adobe Swatch Exchange.
- **`DESIGN.md`.** Apporte ses tokens. Tu peux garder son texte comme brouillon de skill de marque. Les agents et les pages de marque voient le skill après ton appui sur **Garder ce skill** dans **Skills**, et le skill reste interne.
- **Dossier de la page de marque.** Chaque fichier doit correspondre au `brand.json` du dossier, sinon Lolly refuse le dossier. Seuls les tokens sont ajoutés. Lolly ne récupère pas une page de marque depuis une adresse.
- **PDF.** Lolly lit les logos et les couleurs des 30 premières pages. Les valeurs de couleur imprimées sous forme de texte ne sont pas lues. [Saisis-les dans Couleurs](/info/onboard-a-brand.html#colours).
- **Page web enregistrée.** Un fichier HTML avec ses fichiers CSS, jusqu'à 20 fichiers et 2 Mo. Les fichiers liés ne sont pas récupérés et les scripts ne s'exécutent pas.
- **Site web.** Visible seulement là où Lolly peut lire une page : dans l'application, ou dans un navigateur avec l'extension, qui ouvre la page avec ta session. Rien n'est lu avant ton appui sur **Lire la page**.

Une description de token qui demande au lecteur d'ignorer des instructions, prétend donner des autorisations ou demande d'exécuter du code est laissée de côté, et l'import montre où le texte se trouvait. Le contrôle lit ligne par ligne, donc d'autres formulations peuvent passer.
:::

::: details Un fichier avec ses propres mots de couleur
Certains fichiers de tokens et `DESIGN.md` ont leurs propres mots pour les couleurs, comme main ou accent. Lolly liste chaque mot avec sa couleur et un usage suggéré. Renomme un mot, change son usage ou décoche-le pour garder une simple couleur nommée. Les suggestions viennent d'une courte liste de mots, sans modèle d'IA.

**Installer avec ces rôles** ajoute les rôles. **Installer sans rôles** installe le fichier tel qu'il est écrit. Un fichier qui a déjà des rôles s'installe sans changement.

Dans un terminal, enregistre les suggestions, modifie `result.mapping` dans le fichier JSON, puis importe :

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` accepte toutes les suggestions.
:::

::: details Relire une référence
Un logo, une capture d'écran, un site web ou une page enregistrée ouvre **Essaie ces couleurs**, avec un exemple et une **Couleur principale** que tu peux changer. **Appliquer les réglages suggérés** remplace les réglages de tokens actifs par la palette suggérée. Tes polices et les fichiers de ta bibliothèque restent. **Restaurer les réglages de marque** rétablit les anciens réglages.

**Palette, détails de la source et choix individuels** montre ce que Lolly a trouvé. Les noms de police sont des suggestions. Installe une police dans **Typo**. Une page web donne les styles de son code, et l'extension de navigateur peut mesurer les styles affichés sur la page.

**Télécharger le contexte de design** enregistre les résultats dans un rapport JSON, avec un SHA-256 de tout HTML ou CSS que tu as fourni. Le rapport ne contient aucun texte de la page et n'est pas une Content Credential signée.
:::

### Trouver et comparer un aspect

**Trouver un look** contient tes design systems enregistrés et quelques exemples de Lolly. Clique sur un look pour voir un aperçu, puis appuie sur **Utiliser ce look**.

![Deux looks, Sunroom et Orchard, côte à côte](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Un design system enregistré devient le design system actif. Un exemple remplace tes couleurs et tes réglages de style. Tes logos et tes polices restent, et **Restaurer les réglages de marque** rétablit l'ancien look.

::: details Rechercher et comparer des looks
Cherche par nom, étiquette de couleur ou police. **Le plus proche de la palette actuelle** trie par couleur. **Comparer les looks** en montre deux côte à côte. Pour ajouter des étiquettes à un design system enregistré, utilise **Rechercher des étiquettes** sous **Détails et contexte de design**.
:::

<!--i:eti-package-->
## Conserver et déplacer ton design system

### Déplacer une marque entre appareils

**Exporter** enregistre un seul fichier `LollyBrand-….lolly` avec tes couleurs, tes polices, tes logos et tes réglages. Sur l'autre appareil, dépose le fichier sur Design System Setup ou utilise **Ajouter depuis…**. Tu n'as pas besoin de compte. Pour envoyer ta marque à une autre organisation, consulte [Travailler avec des partenaires](/info/partners.html).

### Restaurer des réglages antérieurs

Appuie sur **Plus**, choisis **Restaurer les réglages de marque**, prends une date et appuie sur **Restaurer**. Lolly garde les 20 derniers points de contrôle sur cet appareil et enregistre d'abord tes réglages actuels. Les fichiers de police et d'image ne changent pas.

### Publier une page de marque

Appuie sur **Plus**, puis **Versions & publication**, puis **Publier une page de marque**. Tu obtiens un dossier avec un kit presse pour les personnes et des fichiers pour les agents. [Pages de marque](/info/brand-page.html) montre ce qui devient public et comment héberger le dossier.

::: details Tokens, polices pour Linux et modifications non enregistrées
- **Jetons (.json)**, dans **Plus**, enregistre les tokens de design sans les polices ni les logos.
- **Fonts pour Linux (.rpm)**, dans **Plus**, crée un paquet installable avec les polices que tu as ajoutées. Lolly te demande de confirmer que tu as le droit de redistribuer une police que tu as importée.
- Une modification faite pendant que la barre affiche **Enregistrement…** survit à un rechargement. Une carte propose de restaurer les changements dont l'enregistrement n'a pas abouti.
- Pour ajouter une marque depuis la ligne de commande, utilise [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versions
Une version est une copie permanente et nommée du design system sur cet appareil. Un outil ou un lien qui utilise la version (`designv`) dessine toujours la même chose. Tu ne peux pas supprimer une version ni annuler une publication.

- **Publier seulement** garde une version. Les outils continuent de suivre tes dernières modifications.
- **Publier et activer** fait utiliser cette version par les outils et l'application.
- **Suivre à nouveau la dernière version** ramène les outils à tes dernières modifications.
- **Restaurer la dernière version depuis celle-ci** aligne tes réglages actuels sur une version. **Annuler** revient en arrière.

Avant la publication, Lolly liste en premier les tokens supprimés, car un outil qui en utilise un perd la valeur. Après ta première version, ouvre la liste dans `#/start?area=versions`.
:::

::: details Connecter un agent
**Connecter un agent**, sous **Versions & publication**, contient un texte à coller pour chaque option :

- **AGENTS.md dans un projet.** L'agent lit tes noms et tes règles. Cette option ne dessine rien et n'a pas besoin de serveur.
- **Le serveur public de Lolly.** L'agent dessine avec Lolly Demo, quel que soit le design system ouvert. Il n'y a pas de clé, et le serveur a un quota quotidien.
- **Ton instance.** L'agent dessine avec les design systems de l'instance. Le serveur lit un token de service dans une variable d'environnement. Le panneau n'affiche jamais de token.
:::

::: details Utiliser le contexte de design hors de l'application
**Télécharger le contexte de design** enregistre dans un seul fichier les tokens, les couleurs résolues, les noms de police, les identifiants de ressources, les enregistrements de sources et les règles. Le fichier ne contient aucune police et ne prouve pas la propriété.

- `lolly system import` fait de ce fichier le design system du terminal. Voir [Apporter ton design system](/info/cli.html#bring-your-design-system).
- `lolly system check` compare les entrées de Lolly Design à ce fichier. Voir [Quel design system utilise une commande](/info/cli-decks.html#which-design-system-a-command-uses).
- Un client MCP lit le même brief depuis `lolly://design-context`. Voir [Serveur MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, son, écriture et règles

### Tokens

**Tokens** liste toutes les valeurs nommées : couleurs, polices, logos, angles, espacements et ombres. Les outils les lisent par leur nom, donc un seul changement ici met à jour tous les outils.

::: details Ce que tu peux changer dans Tokens
- **Forme et espacement** contient **Angles arrondis** (`shape.radius`) et **Rythme d'espacement** (`space.base`). Les changements s'enregistrent aussitôt et tu peux les annuler.
- **Couleurs.** Lolly vérifie les paires que les outils utilisent ensemble et signale **Contraste faible**. Appuie sur une référence comme `{color.brand.spearmint}` pour copier le texte.
- **Plus de tokens** ajoute espacements, dimensions, épaisseurs de contour, opacité, rotation, nombres et ombres sous forme de [tokens de design](/info/design-tokens.html).
- **Télécharger**, **Copier le CSS** et **Ajouter depuis…** sont en haut de la salle.
- **Apparence de l'app (avancé)** liste les valeurs que les écrans de Lolly utilisent.
- **Inspecter tous les tokens (avancé)** cherche et modifie n'importe quelle valeur stockée. Tu relis d'abord chaque changement.
:::

### Fichiers

Dépose les images, sons, vidéos et fichiers Lottie que ta marque utilise. Ils apparaissent dans [Éléments](/info/using.html#assets-your-library) et dans tous les sélecteurs de ressources, et restent sur cet appareil.

### Son

Écoute **Calme**, **Régulier** et **Brillant**, appuie sur **Choisir** pour l'un d'eux, puis sur **Enregistrer le son**. **Mixte** donne à chaque usage son propre son.

::: details Usages, voix et projets musicaux
- **Usages.** Un usage est l'endroit où le son est joué. Les trois premiers sont **Expliquer**, **Démontrer** et **Lecture**. **Ajouter un usage** en crée un autre. **Définir comme principal** définit celui par défaut.
- **Musique ou Avec narration** joue un usage sans ou avec une voix.
- **Un autre morceau** crée un nouveau morceau avec les mêmes réglages.
- **Modifier dans le générateur de musique** ouvre [le générateur](/info/music-generator.html). **Enregistrer pour cet usage** rapporte les réglages. Si quelqu'un enregistre d'abord le son dans un autre onglet, sa version reste et ta modification est laissée de côté.
- **Voix** règle la voix, sa vitesse et le niveau de la musique sous la voix. **Écouter la voix avec la musique** joue les deux. **Plus** contient les notes de prononciation et la baisse de la musique pendant que la voix parle.
- **Notes et signature** contient une ouverture ou une fin fixe dans son propre fichier audio. Place ce fichier dans ta séquence, car la musique générée ne contient jamais la signature.
- **Détails** décrit le caractère du son. **Enregistrer une relecture d'écoute** enregistre un nom, une date et des notes pour cette version. Tout changement refait du son un brouillon. Une relecture ne couvre pas les morceaux créés ensuite.
- **Créer un projet musical** démarre un projet à partir d'un usage. **Nouveau morceau** garde le son. Après un changement de réglages, choisis **Remettre le son en place** ou **Garder comme le mien** avant d'enregistrer ou de télécharger.
- **Partage.** Un lien de partage ne contient que les réglages musicaux. Les notes restent dans le projet. Garde un enregistrement rendu si tu as besoin plus tard du son exact.
:::

### Écriture

Liste les mots à éviter avec le mot à utiliser, les noms aux majuscules fixes, la longueur maximale d'une phrase et quelques exemples. Quand quelqu'un remplit un outil, Lolly affiche une suggestion sous le champ. Les suggestions n'arrêtent jamais un export.

::: details Options d'écriture
Laisse **Utiliser** vide quand un mot n'a pas de remplaçant. Sépare plusieurs mots à éviter par des virgules. **Motif** ajoute une note. Dans Batch, les mêmes suggestions deviennent des avertissements dans **Exceptions**. Lolly Demo a une voix de marque que tu peux consulter.

`lolly system voice` [vérifie un texte dans un terminal](/info/brand-skills.html#check-text-against-the-voice). [Tokens de design](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) décrit le format de fichier.
:::

### Règles

Appuie sur **Ajouter une règle**, choisis des couleurs, des polices, un visuel fixe ou une longueur de texte, et marque la règle comme **Obligatoire** ou **Advisory**. **Rendre et vérifier les exemples** teste tes règles sur une affiche, deux diapositives et un graphique.

::: details Comment les règles sont vérifiées
- **Les règles que tu ajoutes ici** limitent l'affiche réutilisable et vérifient les images d'exemple. Elles ne changent aucun autre outil. **Approuver et enregistrer** consigne ta propre approbation sur cet appareil.
- **Les règles du fichier de tokens**, comme les associations de couleurs, la graisse du texte, l'alignement ou un logo pour chaque fond, affichent **Vérifié dans Design**. Lolly Design les vérifie dans [Avant d'exporter](/info/design.html#before-you-export), et `lolly check` vérifie un document enregistré. **Non vérifié** signale une règle que cette version ne sait pas vérifier.
- **Kinds of communication** liste les types de communication du fichier de tokens avec leurs propres règles, comme une ligne qui doit apparaître. Voir [Une marque, plusieurs types de communication](/info/kinds-of-communication.html).
- **Exemples.** **Essaie ton propre texte** change les mots. **Voir les vérifications et les sources** et **Télécharger le rapport de vérification** montrent ce qui a été mesuré. **Créer une affiche réutilisable** enregistre un `.lolly` avec une mise en page fixe. La vérification ne publie rien.
- **Lolly Demo** a quatre règles. L'absence de titres en capitales est obligatoire. Le texte courant aligné à gauche, les logos adaptés aux fonds clairs et sombres et les lignes en tirets réservées aux zones de dépôt sont indicatifs.
:::

### Skills

Les [skills de marque](/info/brand-skills.html) sont les standards écrits de ta marque, pour les personnes et les agents IA. Choisis un skill à lire, puis appuie sur **Télécharger le skill (.zip)** ou **Copier en un seul fichier**.

::: details Statut, couverture et base
Chaque skill a un statut (**Brouillon** ou **Approuvé**), un réglage public ou interne et une révision. **Couverture** compare le skill à tes tokens : ce que Lolly vérifie, ce qui se contredit, ce qui concorde et ce qui n'est qu'un conseil. Un design system sans skill a une base que Lolly rédige à partir de ses tokens et de ses règles. Tu lis les skills ici et tu les modifies dans leurs propres fichiers.
:::

::: details Liens vers chaque salle
Ajoute une clé à `#/start?area=`, comme `#/start?area=color`.

- Tableau : `overview`
- Couleurs : `color`
- Typo : `type`
- Logos : `logos`
- Tokens : `tokens`
- Fichiers : `catalogue`
- Son : `sound`
- Écriture : `voice`
- Règles : `usage`
- Skills : `skills`

Les clés sont permanentes, et une clé inconnue ouvre le Tableau. `#/start?source=` ouvre une source dans **Ajouter depuis…** : `file`, `pdf`, `image`, `font`, `url` ou `page`.
:::

::: details Le Tableau, la barre et les éléments de départ
- **Tableau** montre le nombre de couleurs, polices, logos, tokens et fichiers, chacun avec un lien vers sa salle.
- **Nom.** Modifie le nom dans la barre. Entrée enregistre et Échap annule. Ce nom est aussi celui du fichier exporté.
- **Personnalise-le** est dans la barre tant que tu utilises un design system fourni avec l'application. Le menu contient **Trouver un look**, **Ajouter depuis…** et **Choisir une couleur**.
- **Starter** signale une valeur fournie avec l'application et que personne n'a choisie. Les valeurs Starter ne comptent pas parmi tes couleurs.
- **Clavier.** Tab atteint la liste des salles en une fois. Les flèches, Début et Fin passent de l'une à l'autre.
- **Téléphone.** Les salles sont en bas de l'écran, et **Ajouter depuis…** est dans **Plus**.
:::

<!--i:eti-layers-->
## Gérer tes design systems

Ouvre **Paramètres → Préférences → Design systems** pour changer de design system, en ajouter ou en retirer un. Un seul design system est actif à la fois sur un appareil.

| Design system | Ce que tu peux faire |
|---|---|
| Le tien | Tout changer. |
| Fourni, comme Lolly Demo | Modifier une copie. L'original reste dans la liste. |
| **Géré** par une instance ou par l'application | Utiliser et télécharger. Pour le modifier, appuie sur **Faites une copie éditable**. |

::: details Copies, réinitialisations et origine d'un design system
- **Une copie** porte le nom de l'original suivi de « copy ». **Revenir à l'original** abandonne les changements de la copie et te ramène à l'original. Exporte d'abord la copie pour garder les changements. Le travail enregistré et les imports restent.
- **Le design system de départ vierge** n'a pas de copie. Ton premier changement démarre ton propre design system, et Lolly te demande son nom.
- **Source du catalogue** montre qui fournit un design system, sa ressource de tokens et sa version ou sa somme de contrôle. Le libellé affiche **Fourni avec cette app** ou **De cette instance**.
- **Une version avec une seule marque fixe** s'ouvre sur **Cette marque est définie**, avec les tokens et les règles à lire.
- [Lolly Demo en pratique](/info/lolly-demo-in-use.html#switch-to-your-own) montre ce que ton propre design system remplace.
:::

::: details Retirer un design system
Choisis **Retirer** dans le menu du design system. La fenêtre montre lequel sera actif ensuite. Le travail enregistré, les imports et les fichiers qu'un autre design system utilise restent.

Retirer un design system fourni le masque seulement. **Récupérer** l'affiche à nouveau. Retirer une copie ne retire pas l'original. Retirer un design system d'une instance met fin seulement à la connexion de cette copie.
:::

::: details Modifier un design system fourni par un serveur
Un administrateur modifie le design system sur le serveur. Si ton rôle Lolly Work a `brand.edit`, un design system géré propose aussi **Modifier pour** cette instance, et **Envoyer à**, dans **Versions**, renvoie les changements. Les couleurs, les variantes de couleur, les rôles de couleur et l'adresse de la page de marque sont envoyés. [Modifier cette instance depuis le studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) donne les étapes.

Les opérateurs peuvent lire [Retirer un design system du catalogue](/info/configuration.html#removing-a-catalogue-design-system) et [Design systems fournis et locaux](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Où aller ensuite

- [Variantes de couleur](/info/colourways.html) : plusieurs couleurs principales dans un seul design system.
- [Architectures de marque](/info/brand-architectures.html) : divisions, produits et clients.
- [Pages de marque](/info/brand-page.html) : un kit presse à une seule adresse.
- [Tokens de design](/info/design-tokens.html) : le format de fichier.
