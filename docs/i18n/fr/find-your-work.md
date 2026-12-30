# Retrouver et récupérer ton travail

Lolly garde ton travail dans le navigateur ou l'application que tu as utilisés. Trouve ton cas dans le tableau :

| Ce que tu as fait | Où regarder |
|---|---|
| Tu as appuyé sur **Enregistrer sous** ou **Enregistrer** | [**Projets**](#find-something-you-saved) |
| Tu as appuyé sur **Télécharger** | Ton [dossier de téléchargements](#find-a-file-you-downloaded), et **Éléments** |
| Tu n'as pas enregistré, dans un [outil qui enregistre pendant que tu travailles](#which-tools-save-as-you-work) | **Projets** et [**Historique**](#go-back-to-an-earlier-version) |
| Tu n'as pas enregistré, dans un autre outil | L'onglet où tu travaillais, tant que tu ne le fermes pas |
| Tu l'as supprimé dans l'application | [**Corbeille**](#get-back-something-you-deleted), pendant 30 jours |

::: figure find-your-work-places
Où Lolly garde ton travail
:::

Si [Sync](/info/sync.html) est activé, tes autres appareils ont aussi ton travail.

::: details Trouver un travail partagé dans Lolly Work (facultatif)
Connecte-toi au Lolly de ton organisation et regarde dans **Projets → Projets d'équipe**. Tu vois les sessions auxquelles tu as accès, sur n'importe quel appareil. La connexion ne fait pas revenir ton travail personnel.

Dans une [collaboration de travail](/info/collaborate.html#collabs-through-lolly-work-optional), attends **Saved to work** avant de partir. Si un projet partagé manque, vérifie que tu es dans le bon espace de travail, puis demande à son opérateur si tu y as accès. Effacer les données du navigateur ne supprime pas la copie sur le serveur de l'organisation.
:::

<!--i:eti-search-->
## Retrouver quelque chose que tu as enregistré

1. Appuie sur **Accueil** en haut à gauche de l'outil.
2. Ouvre l'onglet **Projets**, une icône de dossier sur un téléphone.
3. Ouvre le dossier du projet, ou écris dans la barre de recherche en bas de l'écran.

Un élément porte le nom de fichier que tu as saisi, ou celui de son outil si tu n'en as pas saisi. L'ouvrir rétablit tous les réglages.

Si tu ne trouves pas un élément :

- Regarde dans la [Corbeille](#get-back-something-you-deleted).
- La recherche dans un dossier couvre ce dossier et ses sous-dossiers. Choisis **Rechercher dans tous les projets…** pour chercher ailleurs.
- Un autre navigateur, une fenêtre privée ou un autre appareil commence vide. Utilise [Sync](/info/sync.html) ou [déplace ton travail](#move-your-work-to-another-device).
- Vérifie le compte et l'espace de travail ouverts.

::: details Travailler avec Projets

- **Dossiers.** Mets des sessions dans des dossiers, et des dossiers dans d'autres. Fais glisser une tuile sur un dossier ou choisis **Déplacer vers…**. Un message propose ensuite **Annuler**.
- **Options d'affichage**, le bouton à curseurs en haut à droite, contient **Grille**, **Carte** et **Liste**. Trie par nom, date d'ajout, dernière modification, taille ou, dans un dossier, par outil.
- **Nouvel asset** ouvre le sélecteur. Choisis **Modèles** pour partir d'un modèle enregistré.
- **Sélectionner plusieurs éléments** sur un ordinateur : coche les tuiles, trace un cadre autour ou clique avec Maj. Choisis ensuite **Rendre la sélection**, **Déplacer vers…**, **Nouveau dossier** ou **Supprimer**.
- **Modifier ensemble** ouvre de deux à huit sessions côte à côte. **Modifier en feuille** ouvre n'importe quelle sélection en lignes dans la grille Batch.
- **Rendre le dossier** exporte toutes les sessions d'un dossier et de ses sous-dossiers dans un seul `.zip`.
- **Le menu d'une tuile** contient **Partager le lien**, **Renommer**, **Dupliquer** et **Déplacer vers…**. Fais un clic droit sur la tuile, ou appuie sur **•••** sur un téléphone. Un lien ne contient pas les images de ton appareil. Voir [Partager ton travail](/info/using.html#sharing-your-work).
- **Voir les sessions** ne montre que le travail fait avec certains outils. Coche d'abord les outils dans la galerie.

![Options d'affichage dans Projets](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Si tu as fermé l'onglet ou quitté l'outil

- **Tu as fermé l'onglet.** Le travail non enregistré est perdu, sauf dans les [outils qui enregistrent pendant que tu travailles](#which-tools-save-as-you-work). Ouvre ce travail depuis **Projets**.
- **Tu as rechargé la page.** Tes réglages reviennent. Dans un outil qui n'enregistre pas pendant que tu travailles, les images et les fichiers de ton appareil sont perdus, comme les textes d'une ligne de plus de 150 caractères.
- **Tu as appuyé sur Accueil ou sur le bouton de retour de l'application.** Lolly demande quoi faire des modifications non enregistrées. **Save & leave** les enregistre et **Quitter quand même** les abandonne.

::: warning Fermer l'onglet ne demande pas de confirmation
Fermer l'onglet, recharger la page et utiliser le bouton Précédent du navigateur ne demandent jamais de confirmation. Appuie sur **Enregistrer sous**, ou sur **Enregistrer** dans le panneau d'export, avant de quitter un outil.
:::

**Si tu as choisi Quitter quand même par erreur**, ouvre la page **Historique**, trouve les modifications sous **Modifications** et appuie sur **Ouvrir comme copie**. L'Historique garde les modifications abandonnées pendant 30 jours, seulement dans les outils qui enregistrent pendant que tu travailles.

::: details Quels outils enregistrent pendant que tu travailles
Dans l'application web, tous les outils qui créent un document enregistrent pendant que tu travailles, comme Lolly Design, Lolly Chart, Text et QR Code. Ta première modification ajoute le travail à **Projets**.

Ceux-ci n'enregistrent pas pendant que tu travailles :

- les outils qui travaillent sur un fichier que tu apportes, comme Redact ou Sign. Lolly ne garde jamais de copie de ce fichier.
- les outils d'enregistrement, comme Record et Lolly Screen Capture
- un outil où il n'y a rien à changer, comme Countdown
- les applications de bureau et mobiles
- tout outil pendant que tu travailles en direct avec quelqu'un d'autre

Rouvrir l'outil depuis l'écran d'accueil commence une nouvelle création. Ouvre la précédente depuis **Projets**.

**3D et Lolly Darkroom** ne gardent pas un fichier que tu y charges, comme un modèle 3D ou une LUT. Garde l'original, car l'outil te redemandera ce fichier.

**Avec Sync activé**, le travail va sur tes autres appareils. Ses versions antérieures restent sur l'appareil où elles ont été faites.

**Dans deux onglets**, le dernier enregistrement est gardé. L'autre travail est sous **Brouillons protégés** dans l'Historique, avec **Ouvrir le brouillon comme copie**.
:::

::: details Quand tu dois enregistrer toi-même
Une note à côté des commandes d'édition indique ce qu'il faut garder.

- **Un outil qui travaille sur ton fichier :** enregistre tes réglages et garde le fichier d'origine.
- **Un outil d'enregistrement, ou un utilitaire sans bouton Enregistrer :** enregistre ou télécharge le résultat avant de partir.
- **Une collaboration privée que tu as rejointe :** tu as une copie temporaire. Enregistre la tienne avant la fin de la session. La personne qui t'a invité garde le document et son historique.
:::

<!--i:eti-download-->
## Retrouver un fichier téléchargé

Regarde dans la liste des téléchargements de ton navigateur. Lolly ne sait pas où le navigateur a mis le fichier.

Si aucun fichier n'est apparu, appuie sur **Réessayer le téléchargement**, sous **Télécharger**, avant de quitter l'outil. Dans Chrome, Edge et les autres navigateurs Chromium, **Enregistrer le fichier…** te laisse choisir un dossier.

Lolly garde aussi :

- **Une copie du fichier**, dans **Éléments**, sous **Tes imports**. Pour une vidéo ou un fichier de plus de 50 Mo, Lolly demande d'abord, et un zip n'est pas copié. Pour arrêter les copies, désactive **Enregistrer mes rendus dans ma bibliothèque** dans **Paramètres → Préférences → Tes rendus**.
- **Les réglages de tes 24 derniers téléchargements**, sous **Exports récents** dans **Projets**. Les images et les fichiers de ton appareil ne sont pas inclus.

::: details Dans les applications de bureau et mobiles

- **Ordinateur :** les fichiers vont dans un dossier **Lolly** de ton dossier **Téléchargements**. Appuie sur **Afficher dans le dossier** sous **Télécharger**, ou choisis **Open Exports Folder** dans le menu **Window** ou **Exports**. Un deuxième fichier du même nom est enregistré comme « nom (1) ».
- **iPhone et iPad :** les images et les vidéos vont dans **Photos**. Chaque fichier est aussi dans l'application **Fichiers**, sous **Lolly**. Lolly peut ajouter à Photos mais ne peut pas lire ta photothèque. Pour les autres fichiers, ou sans autorisation, la feuille de partage s'ouvre. Pour changer l'autorisation, ouvre **Réglages → Apps → Lolly → Photos** sur ton appareil.
- **Android :** le menu de partage s'ouvre. Choisis où va le fichier.

Sur iPhone, iPad et Android, un nouveau fichier remplace un fichier précédent de même nom.
:::

<!--i:eti-history-->
## Revenir à une version antérieure

Dans les [outils qui enregistrent pendant que tu travailles](#which-tools-save-as-you-work) :

1. Appuie sur **Historique**, le bouton horloge à côté de **Annuler** et **Rétablir**. Sur un téléphone, appuie d'abord sur **•••**.
2. Trouve la version par sa date et son heure.
3. Appuie sur **Ouvrir comme copie**. La copie est dans **Projets**, et le travail que tu avais ouvert ne change pas.

Pour garder une version, appuie sur **Name version**, saisis un nom et appuie sur **Keep milestone**.

Dans tous les outils, **Annuler** revient sur tes 100 dernières modifications jusqu'à ce que tu quittes l'outil ou recharges la page. Avec Sync activé, [**Restaurer une copie antérieure**](/info/sync.html#how-sync-keeps-your-work-safe) remet tout l'appareil dans l'état d'un jour précédent.

::: details Le panneau et la page Historique
**Le panneau.** Dans Lolly Design, **Historique** est dans la barre supérieure. Dans les outils sans **Annuler**, il est à côté de **Accueil**.

- Les lignes **Point de contrôle automatique** se créent pendant que tu travailles. Les lignes **Version enregistrée** correspondent à tes enregistrements.
- **Brouillons protégés** contient tes dernières modifications entre deux points de contrôle.
- **Lolly Compare** et **Vérifier les éléments** t'aident à choisir une version.
- **Tout l'historique sur cet appareil** montre toutes les créations.

**La page.** Dans l'application web, appuie sur le bouton horloge en haut à droite de l'écran d'accueil, ou ouvre `#/history`.

- **Récents** contient tes créations, avec **Reprendre**.
- **Modifications** contient les points de contrôle, les téléchargements et les résultats de Convert. Un téléchargement propose **Reopen settings**.
- **Milestones** contient les versions nommées.

Dans les applications de bureau et mobiles, le bouton horloge ouvre **Ton travail récent**, avec tes dernières sessions enregistrées et tes derniers exports.

**Durée de conservation des versions.** Lolly garde un point de contrôle automatique par minute pour la dernière heure, un par heure pour la dernière journée, un par jour pendant 30 jours, puis un par semaine. Les versions enregistrées et nommées restent toutes. Supprimer une création déplace ses versions dans la **Corbeille**.

Quand l'Historique est plein, Lolly supprime d'abord les plus anciens points de contrôle automatiques des créations que tu n'as pas ouvertes depuis 30 jours. Un enregistrement est toujours gardé comme travail actuel, et l'Historique affiche une note s'il n'a pas pu le garder comme version.
:::

<!--i:eti-folder-move-->
## Transférer ton travail sur un autre appareil

| Pour | Utilise |
|---|---|
| Garder tes appareils identiques | [Sync](/info/sync.html) |
| Tout déplacer une fois | **Exporter mes données**, ci-dessous |
| Envoyer un design ou un projet | [Un fichier .lolly](/info/using.html#the-lolly-file) |

1. Sur l'ancien appareil, ouvre **Paramètres → Préférences → Stockage** et appuie sur **Exporter mes données** sous **Déplacer vers un autre appareil**. Tu obtiens un seul fichier `.zip`.
2. Copie le fichier sur le nouvel appareil.
3. Sur le nouvel appareil, appuie sur **Importer les données…** au même endroit, choisis le fichier et appuie sur **Importer**.

L'import ne supprime rien. Quand les deux appareils ont un même élément, l'enregistrement le plus récent est gardé. Tes informations sur le nouvel appareil restent, et les champs vides sont remplis.

::: details Ce que contient le fichier de sauvegarde

- **Dans le fichier :** ton profil, tes dossiers, la corbeille, tes modèles et favoris ; les sessions enregistrées ; les images, polices et logos importés ; des copies de tes téléchargements ; les design systems ; les préférences ; les résultats de Convert ; et l'historique des versions de l'application web.
- **Pas dans le fichier :** les connexions, les clés, la phrase secrète de Sync, la liste des téléchargements récents, les téléchargements hors ligne et les modèles d'IA.
- **L'historique des versions** n'est que dans ce fichier, pas dans Sync ni dans un fichier `.lolly`. S'il est trop volumineux, les plus anciens points de contrôle automatiques sont laissés de côté, et l'export en indique le nombre.
- **Une copie Sync** s'ouvre aussi avec **Importer les données…**. Une copie chiffrée demande ta phrase secrète.
- **Export my data & render everything** ajoute un deuxième zip, avec chaque session enregistrée sous forme de fichier fini.
- **L'application de terminal** a son propre format de sauvegarde, que les autres applications ne peuvent pas lire.

[Transfert de données](/info/data-transfer.html) décrit tout le format.
:::

<!--i:eti-globe-->
## Si tu effaces les données de ton navigateur

::: warning Effacer les données de ce site supprime ton travail
Lolly ne peut pas faire revenir ton travail. Appuie d'abord sur **Exporter mes données** dans **Paramètres → Préférences → Stockage**, et garde le fichier ailleurs.
:::

Tu perds le travail enregistré, les images, les polices, les design systems, l'historique des versions et les téléchargements hors ligne. Tu gardes les fichiers que tu as téléchargés, un fichier d'**Exporter mes données**, une copie [Sync](/info/sync.html) et les liens que tu as partagés.

![Stockage dans les Paramètres, sur un téléphone](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Effacer toutes mes données**, en bas de Stockage, te demande de saisir un mot et désactive Sync. Les mêmes choses sont ensuite supprimées du navigateur, avec ton profil, tes réglages, la corbeille, les résultats de Convert et les modèles d'IA.

**Quand l'espace manque**, le navigateur peut vider lui-même le stockage de Lolly. Pour lui demander de garder ton travail, ouvre **Paramètres → Préférences → Disponible hors ligne** et appuie sur **Protéger les téléchargements**. Si tu y vois **Protected**, le navigateur a accepté. Sinon, garde un export récent.

Vider un navigateur web ne touche pas les applications de bureau et mobiles. [Paramètres](/info/dashboard.html#storage) présente les boutons qui libèrent de l'espace.

::: details Où les applications de bureau et mobiles gardent les sessions enregistrées
Il y a un fichier par session enregistrée, dans un dossier `saved-state` :

- macOS : `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows : `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux : `~/.local/share/tools.lolly.Desktop/saved-state/`, ou le même chemin sous `$XDG_DATA_HOME`
- iPhone, iPad et Android : le stockage propre à l'application, que l'application Fichiers n'affiche pas

Les images des sessions sont dans `saved-state/previews/`. Les images importées et les design systems sont dans le stockage interne de l'application. L'application de terminal et la ligne de commande [lisent le même dossier](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Récupérer quelque chose que tu as supprimé

Appuie sur **Annuler** dans le message qui suit une suppression. Plus tard, dans les 30 jours :

1. Ouvre la **Corbeille** dans **Projets**, dans **Éléments → Tes imports** ou dans **Paramètres → Préférences → Stockage**.
2. Appuie sur **Restaurer** à côté de l'élément. Il retourne dans son dossier.

Les sessions enregistrées, les dossiers, les imports et les polices vont dans la corbeille, et une session y garde son historique des versions. **Supprimer définitivement** et **Vider la corbeille** suppriment les éléments pour de bon.

::: warning Certaines suppressions sont immédiates
Un design system, un logo ou ta photo de profil ne va pas dans la corbeille. La ligne de commande et l'application de terminal suppriment aussi immédiatement.
:::

Un fichier d'**Exporter mes données**, ou **Restaurer une copie antérieure** dans Sync, peut faire revenir ce que la corbeille n'a pas.
