# Lolly Batch et Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** crée de nombreuses versions d'un même design, comme une affiche par ville. **Lolly Multi-edit** applique une même modification, comme une nouvelle date, à plusieurs designs enregistrés.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Créer plusieurs versions d'un même design

::: steps
- <!--i:eti-image--> **Choisis un design.** Dans le panneau d'export d'un outil, appuie sur **Make many versions**, ou ouvre [Lolly Batch](/#/batch) et choisis un modèle.
- <!--i:eti-table--> **Remplis les lignes.** Écris, colle des cellules d'une feuille de calcul ou appuie sur **Importer un CSV**.
- <!--i:eti-eye--> **Regarde une ligne.** Appuie sur l'œil à côté de son modèle.
- <!--i:eti-download--> **Appuie sur Générer.** Toutes les lignes se téléchargent dans un seul `.zip`.
:::

![Une feuille Batch avec quatre certificats, un nom par ligne](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Pour une campagne sur plusieurs canaux, formats et langues, utilise [Content Matrix et Campaign Factory](/info/content-factory.html).

::: details Remplir les lignes depuis Excel, Google Sheets ou Airtable
- **Coller** un bloc de cellules, ou importer un fichier `.csv` ou `.xlsx`. L'import ajoute des lignes ou remplace le lot.
- **Connecter une feuille** avec **Plus d'actions**, puis **Connect sheet**, pour Google Sheets, Airtable ou un classeur.
- **Colonnes**, sous la grille, montre d'autres entrées. Le bouton **Remplir** d'une colonne remplit toute la colonne, et **Design token** y relie une couleur ou une taille à un token ([Relier plusieurs documents à la fois](/info/token-workflows.html#link-many-documents-at-once)).
- Si tu colles dans une cellule de réglages d'export, Lolly demande quelle entrée remplit chaque colonne.
:::

::: details Définir les noms, formats et tailles des fichiers
**Réglages d'export**, à côté de **Générer**, contient le nom du fichier ZIP, le format par défaut, les unités et les DPI. Tu peux aussi y exporter les lignes en CSV, ou les envoyer vers une planche à imprimer.

Ouvre **Colonnes** pour donner à chaque ligne sa largeur, sa hauteur, son unité et ses DPI. Une ligne qui a son propre format, sa taille ou son nom de fichier n'utilise pas les valeurs par défaut.
:::

::: details Sélectionner des lignes et des cellules
- **Lignes.** Coche une ligne, ou clique avec Maj sur une deuxième case pour une plage. La case du haut sélectionne la page, et **Select all *N* rows** ajoute les autres pages. Utilise ensuite **Apply to selected**, **Modifier l'entrée…**, **Dupliquer**, **Retirer**, **Exporter le CSV sélectionné** ou **Imprimer les lignes sélectionnées**. **Annuler le retrait** fait revenir les dernières lignes.
- **Cellules.** Fais glisser, clique avec Maj ou utilise Maj et les flèches. **Copier les cellules** (Ctrl+C ou Commande+C) les copie pour une feuille de calcul. Une valeur collée remplit toutes les cellules sélectionnées.
- **Clavier.** Entrée modifie une cellule. Maj+Espace sélectionne sa ligne. Ctrl+A ou Commande+A sélectionne toutes les cellules de toutes les pages, ou toutes les lignes depuis une case. Échap efface la sélection.
:::

::: details Enregistrer un lot, ou ouvrir un dossier en lignes
**Sessions** enregistre toutes les lignes de la grille comme un seul lot dans Projets. **Folders…**, dans le même menu, ouvre un dossier de Projets avec une ligne pour chaque création enregistrée.
:::

::: details Réutiliser les mêmes réglages
Après un téléchargement, **Make another**, dans le panneau d'export, propose deux choix. **Same settings with a different file** garde les réglages de sortie. **A different use for this piece** ouvre le design dans Batch pour changer sa taille ou son format.

Pour enregistrer une configuration dans Batch, sélectionne des lignes et ouvre **Plus d'actions → Saved setups**, ou appuie sur **Alt+Maj+R**. Une configuration contient la version du modèle, le format, la taille, l'unité, les DPI et les réglages que tu coches, sans le contenu. **Pin** garde jusqu'à dix configurations à côté des dix plus récentes.

**Apply to selected** montre les noms de fichier, les tailles et des exemples avant le rendu. Si une ligne échoue, **Réessayer** refait le rendu de l'original. Pour utiliser une correction, modifie la ligne et choisis **Review corrected row**.
:::

::: details Batch, ou Rendre le dossier
Pour refaire le rendu de créations enregistrées sans grille, sélectionne-les dans Projets et choisis **Rendre la sélection**, ou choisis **Rendre le dossier** ([Retrouver quelque chose que tu as enregistré](/info/find-your-work.html#find-something-you-saved)).
:::

### Partir d'un enregistrement

Transforme une conférence ou une interview en cartes de citation et en audiogrammes.

1. Choisis **Plus d'actions**, puis **Start from a recording**, et prends un fichier audio ou vidéo.
2. Écoute chaque passage avec **Lecture** et coche ceux que tu veux garder.
3. Choisis **Quotes**, **Audiograms** ou les deux, puis **Ajouter**. Chaque passage devient une ligne.

Vérifie les noms et les chiffres, car la reconnaissance vocale peut mal les entendre.

::: details Taille du fichier, modèle vocal et Content Credentials
Lolly trouve les passages sur ton appareil. La première utilisation télécharge le modèle vocal. Les fichiers jusqu'à 250 Mo fonctionnent. Les flèches d'un passage déplacent son début et sa fin d'un mot à la fois.

Une ligne Quote laisse vide le nom de l'orateur, à toi de le remplir. Une ligne Audiogram a des sous-titres et donne un MP4, et son extrait sonore est enregistré dans tes éléments.

Tant que **Content Credentials** est coché, chaque extrait et chaque audiogramme [consigne l'enregistrement dont il est tiré](/info/exporting.html#content-credentials-c2pa). Dans un terminal, utilise [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourways et thèmes par ligne

Donne à chaque ligne sa variante de couleur, ou le clair ou le sombre, dans la colonne `_themes` du CSV. Par exemple, `{"":"dark","colourway":"beach"}`. La grille n'a pas encore de commande pour cela. Une ligne tirée d'une création enregistrée garde les choix enregistrés avec elle.

::: details Cellules vides, erreurs et terminal
Une cellule vide ou `{}` utilise les valeurs par défaut du design system. Une cellule que Lolly ne peut pas lire est listée comme problème, et sa ligne utilise les valeurs par défaut.

Dans un terminal, `lolly batch rows.csv --document=card.json` lit la même colonne.

- Une colonne `theme` prend un nom, comme `beach` ou `dark`. Un nom que le design system n'a pas arrête le lot avant l'écriture du moindre fichier.
- `--theme=<name>` ou `--_themes=<json>` s'applique à toutes les lignes. La cellule d'une ligne passe en premier.
- `--export=<format>` ou `--format=<format>` définit le format de toutes les lignes. La cellule `format` d'une ligne passe en premier.
- `--themes` ne fonctionne pas avec un lot, car cette option écrit un fichier pour chaque thème.
:::

### Une langue par ligne

Un outil qui a ses propres mots, comme Certificate, peut avoir une colonne `language` avec un code comme `de`, `ja` ou `ar`. Les mots de l'outil et la date sont alors dans cette langue. L'arabe et l'ourdou se lisent de droite à gauche. Une cellule vide utilise la langue de l'application, et une langue sans traduction donne de l'anglais.

### Traduire des lignes

1. Coche les lignes et appuie sur **Translate**.
2. Choisis les langues. Chaque ligne reçoit une copie par langue.
3. Ouvre **Exceptions**. Corrige un brouillon dans la feuille, ou appuie sur **Accept**.

Sur un ordinateur, Chrome et Edge écrivent les brouillons sur ton appareil, et ton texte n'est envoyé nulle part. Dans les autres navigateurs, les copies gardent le texte d'origine, à traduire par une personne.

::: details Ce qui est traduit, et travailler avec un traducteur
La première utilisation d'une langue la télécharge dans le navigateur.

Les liens, les `{{placeholders}}`, les noms dans les champs de nom d'une ligne et les noms de la salle **Writing** de ton design system restent tels quels. Les tableaux à l'intérieur d'une ligne, et les calques Design sans champ nommé, gardent le texte d'origine.

**Exceptions** liste les brouillons que personne n'a acceptés, les nombres qui ont changé et le texte coupé ou très petit. La liste ne repère pas un texte qui recouvre autre chose, donc regarde aussi l'aperçu.

Pour un traducteur, appuie à nouveau sur **Translate** et choisis **Exporter**. Il remplit la colonne de traduction du CSV, et **Importer** place le texte dans les lignes correspondantes.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Modifier plusieurs designs enregistrés ensemble

1. Dans **Projets**, sélectionne de deux à huit designs enregistrés et choisis **Modifier ensemble**. Dans Batch, sélectionne des lignes et choisis **Edit side by side**.
2. Change une entrée sous **Partagés**. Tous les designs qui ont cette entrée changent.
3. Clique sur une carte pour ne changer que ce design.
4. Appuie sur **Tout enregistrer**, ou sur **Tout télécharger** pour un seul `.zip`.

Chaque carte garde sa variante de couleur et son aspect clair ou sombre.

::: details Entrées partagées, designs isolés et raccourcis clavier
- **Partagés** contient les entrées communes à deux designs ou plus. Deux designs d'un même outil partagent toutes leurs entrées.
- Chaque design a sa propre carte repliée, avec ses autres entrées, son format, sa taille et **Télécharger**.
- Clique sur un texte, un prix ou un logo d'un design pour aller à son entrée. **Alt+clic** va à la même entrée sous **Partagés**.
- **Alt+flèche haut** et **Alt+flèche bas** vont au même champ du design précédent ou suivant.
- **Filtrer les champs…** filtre toutes les cartes à la fois. **Actions d'entrée**, sous **Partagés**, relie un design token dans tous les designs.
- **Page** fait défiler les designs de plusieurs pages. **Play / Pause** et la chronologie lancent toutes les vidéos ensemble.
:::

::: details Limites
- Lolly Multi-edit ouvre jusqu'à huit designs. Pour plus, choisis **Modifier en feuille** dans Projets pour les ouvrir en lignes dans Batch.
- Un lien `#/multi` ne fonctionne que sur ton appareil. Tu ne peux pas le partager.
- Les dossiers ne s'ouvrent pas dans Multi-edit. La barre de recherche ne couvre pas Multi-edit.
:::

<!--i:eti-map-pin-->
## Où aller ensuite

- [Exporter un fichier](/info/exporting.html)
- [Modèles](/info/templates.html)
- [Retrouver et récupérer ton travail](/info/find-your-work.html)
