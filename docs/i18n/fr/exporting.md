# Exporter un fichier

Appuie sur **Exporter**, choisis un format et appuie sur **Télécharger**. Lolly crée le fichier sur ton appareil.

![Une affiche avec le plan des rues de Brisbane dans la variante de couleur Beach, avec le panneau d'export ouvert à côté : nom du fichier, format, taille et indication de la variante de couleur](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exporter en quatre étapes

::: steps
- <!--i:eti-upload--> **Appuie sur Exporter** C'est la moitié gauche du bouton **Exporter | Enregistrer**. Sur un téléphone, c'est le bouton **Exporter**.
- <!--i:eti-file--> **[Choisis un format](#pick-a-format)** Le menu est à côté du nom du fichier.
- <!--i:eti-crop--> **[Règle la taille](#size-and-print-units)** Utilise des pixels pour un écran et des millimètres pour l'impression.
- <!--i:eti-download--> **Appuie sur Télécharger** Ensuite, [trouve le fichier](/info/find-your-work.html#find-a-file-you-downloaded) dans tes téléchargements.
:::

Ouvre l'un de ces exemples et exportes-en une copie.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Choisir un format

| Pour | Choisis |
|---|---|
| Un écran, un message ou une diapositive | **PNG** |
| Une page, ou tout ce que tu imprimes | **PDF** |
| Un logo qui doit rester net à toutes les tailles | **SVG** |

::: figure exporting-format-chooser
Un format pour chaque usage.
:::

::: details Tous les formats et leur usage
- **PNG**, **JPG** : une image pour n'importe quelle application. Les fichiers JPG sont plus petits, et PNG ne perd aucune qualité
- **WebP**, **AVIF** : une image plus légère pour un site web
- **SVG** : un logo ou un dessin à n'importe quelle taille. Un effet que SVG ne sait pas dessiner y est inclus sous forme d'image
- **EMF** : un dessin pour PowerPoint, Word ou Google Drawings, avec du texte modifiable
- **EPS**, **EPS (CMYK)** : un dessin pour Illustrator ou un imprimeur
- **DXF** : des lignes de coupe pour une découpeuse laser, un traceur de vinyle ou une machine CNC
- **PDF** : une page qui s'imprime à sa taille réelle
- **Print PDF**, **Print TIFF** : des fichiers CMJN pour l'imprimerie
- **PowerPoint**, **Word**, **OpenDocument** : des diapositives et des documents modifiables
- **Penpot**, **InDesign IDML (static subset)** : une mise en page à ouvrir dans Penpot ou InDesign
- **MP4**, **WebM** : une vidéo
- **GIF**, **APNG**, **WebP animé** : une image animée sans son
- **Animated SVG** : un dessin animé qui tourne en boucle à n'importe quelle taille (Lottie Ad)
- **dotLottie**, **Premiere XML + media** : une chronologie Lolly Design pour les outils Lottie ou Premiere
- **MP3**, **WAV**, **M4A**, **Opus** : du son sans image
- **SRT**, **VTT** : des sous-titres pour un lecteur vidéo
- **TTML**, **SCC** : [des sous-titres pour la télédiffusion](#broadcast-captions)
- **HTML** : un e-mail, une signature d'e-mail, une page web ou une animation qui se lit dans un navigateur
- **MD**, **TXT** : du texte brut
- **ICS**, **VCF** : un événement de calendrier ou une fiche de contact
- **CSV**, **JSON** : des données à réutiliser
- **SCORM (LMS)** : [une formation](#scorm-course-packages)
- **ICO** : un favicon ou une icône d'application en plusieurs tailles
- **ZIP** : plusieurs fichiers ensemble, comme un [e-mail avec ses images](/info/create/email.html)

[Tous les formats que Lolly peut ouvrir et créer](/info/formats.html) a une carte pour chacun.
:::

::: details Du texte dans une autre langue
Quand une police de ton design system contient les lettres, SVG et PDF les dessinent en contours. Quand aucune ne les contient, Lolly utilise une [police de repli](/info/fallback-fonts.html), et le panneau d'export indique laquelle.

Un texte qu'aucune police ne couvre devient une image dans un PDF, un EPS ou un WMF, et ces mots ne peuvent être ni sélectionnés ni recherchés. Dans un SVG, les mots restent du texte actif. Le panneau d'export liste les écritures concernées. Ajoute une police qui a ces lettres pour garder les mots en texte vectoriel.
:::

::: details Un outil dans un design
Une zone d'image de Lolly Design peut montrer un autre outil, comme un graphique. Le graphique reste vectoriel en SVG et en PDF, et devient des pixels en PNG, JPG et WebP. Les fichiers HTML, Markdown et TXT laissent l'outil intégré de côté.
:::

### Transparence

Coche **Arrière-plan transparent** dans le panneau d'export. PNG, WebP, AVIF, SVG, APNG et WebP animé gardent la transparence, et GIF garde un bord dur. JPG et PDF ont toujours un fond.

<!--i:eti-crop-->
## Taille et unités d'impression

Règle la largeur, la hauteur et l'unité. En `mm`, `cm`, `in`, `pt` ou `pc`, tu règles aussi le **DPI**, qui commence à 300. Voici une page A4 :

![La ligne des dimensions réglée sur 210 par 297 mm, avec le champ DPI visible parce que l'unité est physique](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Pour une image plus détaillée, augmente la largeur et la hauteur ou le DPI.

::: details Ce que chaque format fait d'une taille d'impression
- **PDF :** une page d'exactement cette taille.
- **PNG, JPG, WebP et TIFF :** les pixels nécessaires pour cette taille au DPI que tu règles, avec la résolution inscrite dans le fichier.
- **SVG :** l'unité d'impression, avec une viewBox en pixels.

Un outil sans champs de taille s'exporte à sa propre taille en pixels.
:::

<!--i:eti-stamp-->
## Impression

Une imprimante de bureau a besoin d'un **PDF**. Un imprimeur a besoin d'un **Print PDF**, qui est en CMJN. Coche **Marks & bleed** pour ajouter un fond perdu, des traits de coupe et une barre de couleurs, et règle le fond perdu en millimètres.

::: details Profils d'impression, encre noire et repères
**Profil** définit le standard d'impression. La valeur par défaut est **Coated FOGRA39**, et le même menu contient FOGRA51, SWOP et GRACoL. Une couleur du design system qui a ses propres valeurs d'encre les garde. Les autres couleurs sont converties avec le profil FOGRA39 de Lolly, ou avec ton propre profil quand tu choisis sa ligne **Embed**. FOGRA51, SWOP et GRACoL utilisent une conversion standard.

Les gris et le noir s'impriment sur la seule plaque du noir, donc les petits caractères sont nets. Le texte noir s'imprime par-dessus la couleur qui se trouve dessous, donc un petit décalage sur la presse ne laisse pas de bord blanc.

**Print TIFF** contient des pixels CMJN, pour un imprimeur qui demande un TIFF. Print TIFF et **EPS (CMYK)** utilisent le même profil d'impression.

**Détails du tampon** imprime la date, l'outil et ton nom dans la marge. Un nom écrit avec des lettres que la police de la marge n'a pas, comme l'arabe ou le chinois, est dessiné sous forme d'image.
:::

::: details PDF de plusieurs pages et documents de notes
Booklet et les outils du même genre créent un PDF avec une couverture, autant de pages que le contenu en demande et une quatrième de couverture, en A4, US Letter ou A5. Ces fichiers sont en RGB et n'ont ni traits de coupe ni fond perdu. Dans Lolly Design, coche **Document de notes** pour avoir une page en portrait par diapositive, avec ses notes du présentateur.
:::

::: details Tons directs en quadri
Un design system peut donner à une couleur un ton direct, comme une couleur Pantone ou HLC. Le **Print PDF** imprime cette couleur sur sa propre plaque. Dans Lolly Demo, toutes les couleurs ont un ton direct sauf Sugar, Daylight et Void.

Pour un fichier en quadrichromie, coche **Imprimer les encres d'accompagnement en quadri** dans la carte **Profil**. Chaque ton direct s'imprime alors en cyan, magenta, jaune et noir, avec les valeurs CMJN du design system. Une couleur sans valeurs CMJN est convertie avec le profil d'impression. La case est décochée par défaut. Elle n'apparaît que pour **Print PDF**, et seulement si le design system a un ton direct.

Une finition, comme une dorure, un gaufrage, un vernis sélectif ou une découpe, garde sa propre plaque même quand la case est cochée.

**Print TIFF** et **EPS (CMYK)** n'ont pas de plaques de ton direct, donc toutes les encres s'impriment en quadri. Dans ces fichiers, une finition s'imprime comme une forme noire, et la carte **Avant d'exporter** signale une erreur.

Dans un lien, utilise `_spots=process`. En ligne de commande, utilise `--spots=process`. [En savoir plus sur _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Une finition tirée du visuel
La carte **Finition** ajoute au **Print PDF** une plaque pour la dorure, le vernis sélectif UV, le gaufrage, le débossage ou le toucher doux. Choisis la finition, puis tout le visuel, ses zones claires, ses zones sombres ou une seule couleur. **Seuil** définit la luminosité à laquelle la plaque commence, de 0 (noir) à 100 (blanc). Pour une seule couleur, un seuil plus élevé inclut davantage de couleurs proches.

Le visuel s'imprime sans changement et la plaque s'imprime par-dessus. Un imprimeur qui ne peut pas utiliser la plaque voit du noir plein à sa place. La plaque s'étend jusque dans le fond perdu et laisse de côté les parties transparentes du visuel. Quand aucune partie du visuel ne correspond, le fichier n'a pas de plaque de finition.

La carte commence sur **Aucun**. Un design system peut aussi marquer une couleur comme finition, et un même fichier peut avoir les deux. L'outil Finish Preview montre une finition sur une image avant que tu commandes l'impression.

Dans un lien, utilise `_finish=foil:dark:50`. [Fichiers prêts pour l'impression](/info/url-export.html#print-ready-output) donne toutes les options.
:::

::: details Vérifications avant et après l'export
**Avant d'exporter** est une carte au bas du panneau. Elle montre la taille et le fond perdu, le taux d'encrage, le nombre de plaques et le nombre de pages. Elle ne bloque jamais un export. Lolly Design montre toujours cette carte, avec [ses propres vérifications](/info/design.html#before-you-export). Pour les vérifications d'impression, active **Preflight d'impression** dans **Paramètres → Options supplémentaires**. Cette option est désactivée par défaut, et un déploiement Lolly Work peut l'activer pour ses membres.

**Après l'export**, Lolly lit le fichier terminé et le compare à tes choix : format, taille, durée, transparence, CMJN, HDR, Content Credentials et mot de passe. Le panneau liste chaque différence. La ligne de commande écrit la liste complète avec [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [compte les plaques et vérifie un travail d'impression](/info/cli-automation.html#preflight-an-export-lolly-preflight) dans un terminal.
:::

::: details Vérifications d'accessibilité d'un PDF en ligne de commande
Pour un PDF, `--export-report` liste aussi 32 vérifications d'accessibilité. Le résultat est réussi, échoué, non applicable ou à vérifier par une personne. Six vérifications demandent toujours une personne : ordre de lecture, contraste des couleurs, clignotements, scripts, limites de temps et liens répétés.

Cette liste ne prouve pas qu'un PDF respecte PDF/UA ni qu'il est utilisable avec des technologies d'assistance. Teste le fichier avec un lecteur d'écran. Un fichier qui demande un mot de passe est listé comme non vérifié. Pour vérifier un PDF que tu as reçu, dépose le fichier dans [Lolly Verify](/#/verify).
:::

::: details Le coût à partir d'une grille tarifaire
Une carte de coût peut calculer le prix d'un travail d'impression à partir d'une **grille tarifaire**, une liste de prix au format JSON fournie par ton imprimeur. L'application n'a pas de bouton pour en charger une. La grille vient du catalogue d'un déploiement, ou d'une extension facultative qu'une personne qui auto-héberge Lolly active. Sans grille tarifaire, aucun prix n'est affiché. En ligne de commande, utilise `--rate-card=<file.json>`.

Chaque ligne est le tarif de ton imprimeur multiplié par une quantité donnée par Lolly, comme `4 plate × €35.00`. Le total indique qui a émis les tarifs et leur date.

- Quand une ligne n'a pas de prix, il n'y a **pas de total**.
- Quand une quantité est un maximum, le sous-total affiche **jusqu'à**.
- Une fois les tarifs expirés, tu ne vois que les quantités jusqu'à ce que tu appuies sur **Utiliser ces tarifs quand même**.
- Quand tu ouvres un **lien**, les prix restent masqués jusqu'à ce que tu les demandes sur cet appareil.

La carte ne fait pas partie du fichier, et seul ton imprimeur peut faire un devis.
:::

<!--i:eti-pen-->
## Des fichiers qui restent modifiables ailleurs

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda et d'autres outils exportent en PowerPoint, avec une diapositive par page. Un collègue peut modifier le texte et les formes et récupérer les images.

![Le panneau d'export avec PowerPoint sélectionné : une diapositive par page, le texte et les formes restent modifiables](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Ce qui reste modifiable dans PowerPoint
- **Le texte** devient des zones de texte avec la même police, la même taille, la même couleur, la même graisse et le même alignement.
- **Les logos et les icônes** sont des images SVG. Dans PowerPoint, choisis **Convertir en forme** pour en modifier une.
- **Les images** restent séparées, en pleine résolution. Une image recadrée garde la partie masquée. Un filtre ou un mode de fusion est intégré à l'image.
- **Les fonds, les bordures et les filets** deviennent des formes. Les cercles, les ellipses et les pastilles de Lolly Design restent des formes.

La mise en page est approximative. Un filtre ou un masque complexe devient une image. Toutes les diapositives prennent la taille de la première page.

Pour importer une présentation dans Lolly, consulte [Mettre une présentation à ta marque](/info/rebrand.html) ou [Importer un design](/info/design-import.html).
:::

::: details Penpot
La plupart des outils qui exportent en SVG exportent aussi un fichier **Penpot** (`.penpot`). Dans Penpot, choisis un projet et **Importer**. Si tu connectes Penpot à Lolly, **Envoyer vers Penpot** importe le fichier pour toi.

- Le texte, les formes, les tracés, les dégradés et les images restent modifiables.
- Une couleur ou une police de ton design system est un token lié. Quand tu changes le token, toutes les formes qui l'utilisent changent.
- Le design entier est un composant dans le panneau Assets.
- Une illustration complexe ou un canevas animé devient une image.

Chaque cadre de Lolly Design devient un plan de travail. Les couleurs, les typographies et les tokens du design system sont inclus aussi. Pour récupérer un token modifié, importe le fichier dans [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument et InDesign
**Lolly Doc Studio** exporte en **Word** (DOCX) et en **OpenDocument** (ODT), avec des paragraphes et des titres modifiables. Le fichier Word utilise les polices et la couleur de texte du design system, et le format de page que tu choisis.

**Lolly Design** exporte en **InDesign IDML (static subset)** : texte, rectangles, ovales et images PNG ou JPEG, avec une planche par plan de travail. Dans InDesign, vérifie les liens des images, les polices et l'habillage du texte. Les effets, les animations, les articles composés et les formes non prises en charge arrêtent l'export, et un rapport les liste. Pour un visuel terminé, envoie un PDF.
:::

::: details Chronologies : dotLottie et Premiere
À partir d'une chronologie Lolly Design, **dotLottie** crée une animation modifiable dans les outils Lottie. [Animations Lottie](/info/sequence-editor.html#lottie-animations) liste ce que le fichier garde. **Premiere XML + media** réunit les clips et leurs médias d'origine pour Premiere. Voir [Échange XML avec Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (paquets de formation)
Active **Formation et cours** dans **Paramètres → Options supplémentaires**. Choisis ensuite **Exporter le cours** dans un outil, ou pour un dossier ou une sélection dans Projets. Dans Lolly Design, choisis **SCORM (LMS)** et appuie sur **Télécharger**.

1. Vérifie le contenu et l'ordre.
2. Choisis des pages fixes, une vidéo, de l'audio ou un téléchargement pour chaque source, et ajoute le texte des leçons et les descriptions.
3. Affiche un aperçu du cours.
4. Choisis Website, SCORM 1.2, SCORM 2004 4th Edition ou une cible xAPI expérimentale, et télécharge le ZIP.

Les personnes qui suivent le cours doivent valider chaque leçon obligatoire et choisir Finish. Le paquet ne demande pas de compte Lolly. Mets un ZIP Website sur un hébergement web, ou importe un ZIP LMS tel quel, et teste-le sur place avant de partager le cours. [Créer un cours](/info/training-creators.html) contient le guide complet.
:::

### DXF (fichiers de découpe)

Les découpeuses laser, les traceurs de vinyle et les machines CNC lisent le DXF. Un design Street Map n'est fait que de traits, donc chaque rue devient un tracé de coupe.

::: showcase
![Un rendu Street Map de Paris à l'encre sur fond crème - uniquement du dessin au trait, donc chaque trait est conservé lors du transfert vers une découpeuse](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris en sept tracés de coupe.
:::

::: details Ce qu'un fichier DXF laisse de côté
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map et Wordmark exportent en DXF au format AutoCAD R12, avec des contours en millimètres. Le texte devient des contours. Chaque couleur devient la couleur la plus proche de l'AutoCAD Color Index, qui définit souvent l'opération de la machine.

Une photo ou une zone avec un filtre n'a pas de tracé de coupe, donc l'export la laisse de côté et te prévient. Utilise SVG ou PDF pour garder les images. Un texte qu'aucune police ne couvre, [police de repli](/info/fallback-fonts.html) comprise, arrête l'export avec un message qui cite le texte.
:::

<!--i:eti-film-->
## Mouvement et son

### Vidéo

Choisis **MP4** ou **WebM**, puis règle la **Durée**. **Démarrer après** attend un instant avant d'enregistrer, pour que les polices et les animations se stabilisent.

![Les réglages temporels d'un export animé : Start after, Duration, Motion blur avec son Shutter angle et Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Pour une présentation, ouvre le menu Présenter dans Lolly Design et choisis **Exporter les diapositives en vidéo**.

::: details Qualité, codecs, sous-titres et musique
- **Qualité** propose Fichier plus petit, Équilibré et Meilleure qualité. **Avancé** contient **Codec**, **Fréquence d'images**, **Mode de débit** et **Encodeur**.
- **Flou de mouvement** (Désactivé, Qualité brouillon, Standard ou Élevé) floute les mouvements rapides et ralentit l'export. **Angle d'obturation** en règle l'intensité.
- **Enregistrer en direct** enregistre l'aperçu à l'écran en temps réel, quand le navigateur le permet.
- **Sous-titres** ajoute une **Piste intégrée**, ou des **Fichiers annexes .vtt + .srt** à côté de la vidéo.
- **Audio track** ajoute une musique qui tourne en boucle ou s'arrête avec le clip, avec des fondus et un niveau. **Duck to** baisse la musique quand le clip a du son.
- **Les diapositives** durent chacune leur propre temps, ou la **Durée** quand elles n'en ont pas. La transition entre diapositives est un fondu enchaîné.

Quand un navigateur ne peut pas créer de MP4 ou de WebM, un lien qui demande l'un te donne l'autre. Quand un long enregistrement perd des images ou de la durée, le panneau d'export indique l'écart. Dans un lien, utilise `vq`, `codec`, `fps`, `seconds` et `wait` ([Paramètres d'URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Une animation qui se lit dans un navigateur
**HTML**, depuis un document Lolly Design avec une chronologie ou depuis Snippet, est un seul fichier avec des commandes de lecture, de position et de son. Les polices, les images et le son sont dans le fichier, qui se lit hors ligne. Un film avec des scènes a aussi un menu. Une séquence avec un clip vidéo, Lottie ou 3D ne peut pas encore s'exporter en HTML, donc exporte une vidéo.
:::

::: details Images fixes d'une composition avec chronologie
Une image fixe tirée d'une chronologie [Sequence](/info/sequence-editor.html) est l'image sous la tête de lecture. Place la tête de lecture au moment voulu, puis exporte.

Pour plusieurs images fixes, règle **Images** à côté de la taille, jusqu'à 64. Lolly divise la séquence en parties égales et prend le milieu de chacune.

::: figure exporting-contact-sheet
Quatre images d'une même séquence.
:::

Les PNG, JPG, WebP et SVG arrivent dans un ZIP : `<name>-01.png`, `-02.png` et ainsi de suite. Un PDF a une page par image fixe. Dans un lien, utilise [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Sous-titres pour la télédiffusion
Captions exporte aussi en **TTML** et en **SCC**, avec les mêmes mots et les mêmes temps que les fichiers SRT et VTT.

- **TTML** suit l'IMSC1.1 Text Profile avec une seule région, en bas au centre. Il ne définit ni couleur, ni police, ni position pour chaque sous-titre.
- **SCC** contient des sous-titres CEA-608 pop-on sur le canal 1, à 29,97 images par seconde avec un timecode drop-frame. Chaque sous-titre passe à la ligne à 32 colonnes et a 15 lignes au maximum. Un caractère absent des jeux CEA-608 arrête l'export, et le message montre ce caractère. Un sous-titre qui ne peut pas se charger à temps commence avec quelques images de retard.

Lolly n'écrit pas de sous-titres roll-up ni paint-on. Le SCC n'a été vérifié ni dans un outil de télédiffusion ni sur un décodeur matériel, donc teste d'abord un fichier dans ton propre système.
:::

### Images animées

Choisis **GIF** pour le chat et les e-mails. Il se lit partout, mais il a peu de couleurs. **APNG** et **WebP animé** ont toutes les couleurs et la transparence. Aucun d'eux n'a de son.

### Audio

Lolly Audiogram enregistre ta voix, ou prend un clip que tu ajoutes, et enregistre en **MP3**, **WAV**, **M4A** ou **Opus**. Couper un WAV non compressé sans changer le volume ni ajouter de fondu garde les échantillons d'origine.

<!--i:eti-copy-->
## Plusieurs fichiers à la fois

| Tu as | Utilise |
|---|---|
| Un tableau avec une ligne par fichier | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crée un ZIP de fichiers terminés |
| Un travail enregistré dans Projets | **Rendre la sélection** ou **Rendre le dossier** |
| Un même changement pour plusieurs designs | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) les ouvre côte à côte |

::: details Outils de plusieurs pages
Booklet, Print Sheet, Lolly Doc Studio et Lolly Markdown Slides exportent en PNG, JPG, WebP et SVG avec un fichier par page, dans un ZIP. Print Sheet garde la feuille entière et ses traits de coupe au DPI que tu règles. Battlecards, dans le dossier open source `community`, transforme chaque ligne d'un tableau en une page d'un seul PDF.
:::

<!--i:eti-palette-->
## Couleur et HDR

Les fichiers pour écran utilisent sRGB et les fichiers pour l'impression utilisent CMJN. La carte **HDR** rend les couleurs de ta marque et le texte blanc plus lumineux sur un écran HDR, et les zones sombres restent sombres. La carte est désactivée par défaut.

::: details HDR (couleurs lumineuses)
La carte apparaît pour PNG, JPG, AVIF, TIFF, MP4 et WebM. Elle a quatre curseurs : **Blanc** (le point le plus lumineux, de 400 à 2000 nits), **Reach** (jusqu'où l'éclat descend dans les tons), **Dark lift** (`0` garde les tons sombres) et **Mise au point** (richesse des couleurs).

Tu vois l'éclat dans Aperçu, Coup d'œil et Safari sur les appareils Apple, ou dans Chrome sur un écran HDR. Sur un écran SDR, le fichier a un aspect normal.

::: warning Beaucoup de plateformes retirent le HDR
Une plateforme qui enregistre une nouvelle copie de ton envoi peut rendre l'image sombre ou délavée. Utilise le HDR là où tu contrôles l'écran ou le site.
:::

Dans un lien, utilise `hdr=1`, ou `hdr=1600-60-0-50` pour Blanc, Reach, Dark lift et Mise au point. En [ligne de commande](/info/cli.html), `--hdr=1` fonctionne pour PNG et JPG. Pour garder des originaux HDR pendant l'édition, consulte [Retouche en gamut étendu et HDR](/info/hdr-editing.html). [En savoir plus sur hdr](/info/url-parameters.html#more-on-hdr) liste ce que contient chaque fichier.
:::

::: details Profils de couleur
- **PNG et JPG :** sRGB, avec un profil incorporé.
- **TIFF :** sRGB non compressé.
- **Print PDF :** CMJN, avec le standard d'impression dans son output intent.
- **Print TIFF :** des pixels CMJN, avec le standard d'impression dans les métadonnées et sans profil incorporé.
- **SVG :** sRGB.
- **EMF et EPS :** RGB du périphérique. **EPS (CMYK)** est en CMJN du périphérique.
- **DXF :** l'AutoCAD Color Index.

Les deux formats TIFF demandent un ordinateur, car un navigateur de téléphone ne peut pas les afficher.

SVG, EPS et DXF transforment le texte en contours. EMF garde un texte modifiable dans Office et Google Slides, sauf si tu coches **Polices en contours**. Dans un PDF vectoriel, le texte en contours peut toujours être recherché et copié. Dans un lien, utilise [`_text`](/info/url-parameters.html#the-file) pour choisir. [La couleur dans le moteur](/info/colour-engine.html) explique comment Lolly traite la couleur.
:::

::: details PDF/X-4 et ton propre profil d'impression
Pour un Print PDF conforme à PDF/X-4, charge ton propre profil CMJN et choisis sa ligne **Embed** dans la carte **Profil**. Le profil FOGRA39 fourni convertit les couleurs mais n'est pas incorporé, car sa version est plus récente que celles que PDF/X-4 accepte. Un visuel RGB qui n'a pas pu être converti, **Détails du tampon** ou un mot de passe **Fort** empêchent aussi la mention PDF/X-4. [Quand un Print PDF se déclare PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) donne les détails.
:::

<!--i:eti-badge-check-->
## Ce qui est consigné dans le fichier

Lolly ajoute des informations sur la façon dont le fichier a été fait. Ouvre **Revendications de contenu** dans le panneau d'export pour les voir et décocher celles que tu ne veux pas.

::: figure exporting-what-travels
Chaque information, son réglage par défaut et son paramètre de lien.
:::

::: details Choisir une licence pour ton travail
**Licence** commence sur *Aucune (tous droits réservés)*. Tu peux choisir CC0 1.0, la Public Domain Mark 1.0 ou une licence Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND ou BY-NC-ND). Le nom de la licence et un lien vers elle vont dans les métadonnées du fichier et dans sa Content Credential. Lolly ne vérifie pas les conditions et ne les fait pas respecter. Le choix est enregistré avec le document. Dans un lien, utilise `licence=`. L'outil Claim a son propre champ de licence.
:::

::: details Provenance et filigrane
**Métadonnées.** Quand le format a ces champs, le fichier contient le logiciel, la source, le nom de l'outil et ta ligne de crédit. Rien n'est envoyé en ligne.

**Tampon DRAFT.** Un outil expérimental imprime un tampon visible. Décoche **Include DRAFT stamp** pour l'enlever.

**Lolly Imprint.** Ce filigrane invisible est activé par défaut en PNG, JPG, JPEG XL, WebP, AVIF, TIFF et BMP, et dans les images que Lolly dessine dans un fichier PDF ou PowerPoint. Il n'est jamais ajouté à une image qui t'appartient. Il survit à une nouvelle compression, donc [Lolly Verify](/#/verify) peut encore reconnaître une copie. C'est un indice, et il ne prouve pas d'où vient une image. Il ne contient aucune donnée personnelle. Décoche **Lolly Imprint**, ou utilise `imprint=0`. Sa résistance dans un AVIF réencodé n'a pas été mesurée. [Comment fonctionne l'Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Identifiant durable.** Ce deuxième filigrane utilise le format TrustMark, que d'autres outils savent lire. Il est désactivé par défaut, car il télécharge un modèle une fois et ralentit chaque export. Il fonctionne en PNG, JPG, WebP, AVIF et TIFF dans l'application web. Utilise `durable=1` dans un lien.
:::

::: details L'enregistrement du design system
Le fichier consigne le design system, sa version publiée et la [variante de couleur](/info/colourways.html), par exemple *Enregistre : Acme · Variante de couleur : Beach*. La carte **Design system** dans **Revendications de contenu** montre les mots exacts avant l'export, et Lolly Design les liste sous *Intégré aux exports*. Décoche la carte pour ne pas inclure cet enregistrement. Le nom d'un design system peut être celui d'un client, donc lis d'abord ces mots.

La description contient aussi la variante de couleur : *« Made with https://lolly.tools : Chart (Beach colourway) »*. Le choix entre clair et sombre n'est pas consigné.

[Lolly Verify](/#/verify) montre l'enregistrement sous **Design system**. *Recréer avec ces réglages* rouvre l'outil avec la même version et la même variante de couleur. Si cet appareil n'a pas ce design system, l'outil s'ouvre avec celui qui est actif.

Ces traitements n'incluent pas l'enregistrement : Lolly Batch, un dossier exporté depuis Projets et une collection 3D, et dans l'application de terminal un lot CSV, un export de Projets et la vue qui rend tout. Exporte un seul fichier depuis l'outil pour consigner le design system.

Dans un lien, utilise `_madewith=0` pour ne pas inclure l'enregistrement. En ligne de commande, utilise `--no-madewith`. Pour le serveur MCP, utilise `madeWith: false`.
:::

::: details Skills de marque, pages de marque et entreprises partenaires dans l'enregistrement
**Skills de marque.** Quand un agent liste les [skills de marque](/info/brand-skills.html) qu'il a suivis, l'enregistrement contient chacun d'eux avec sa révision, comme *Guidé par : acme-brand 1.0*. Lolly ne vérifie pas que la création respecte un skill. La liste ne vient que de l'argument `brandSkills` du [serveur MCP](/info/mcp.html), donc une création faite dans l'application n'en a pas. Le texte d'un skill interne n'est jamais consigné. Un PDF ou un JPEG du serveur MCP ne garde la liste que dans sa Content Credential, donc passe `c2pa` pour ces fichiers.

**Page de marque.** La personne qui publie un design system peut ajouter à l'enregistrement l'adresse de sa [page de marque](/info/brand-page.html#lead-back-from-your-files). Ce réglage est désactivé par défaut, et il l'est aussi dans un design system copié ou importé. Un design system géré garde l'adresse définie par la personne qui le gère.

**Entreprise partenaire.** Une création issue d'un programme partenaire Lolly Work consigne l'entreprise, le programme et la révision des informations de l'entreprise, comme *Partenaire : Northwind IT (Resellers, EMEA)*, ainsi que la révision de son kit partenaire. Elle ne consigne ni personne, ni coordonnées, ni adresse, ni devise. Voir [L'enregistrement du partenaire dans les fichiers](/info/manage/partner-programmes.html#the-partner-record-in-files).

Décoche la carte **Design system** pour ne rien inclure de tout cela.
:::

::: details Où chaque format garde l'enregistrement du design system
- **Content Credential :** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` et `brandPage` dans l'assertion `tools.lolly.export`.
- **PNG, JPEG, WebP et JXL :** les mêmes valeurs en propriétés `lolly:` dans le paquet XMP, dans l'espace de noms `https://lolly.tools/ns/export/1.0/`.
- **SVG :** les mêmes propriétés `lolly:` dans le bloc `<metadata>`.
- **PDF :** des mots-clés, comme *Design system: Acme* et *Colourway: Beach*.

HTML, Markdown et CSS ne gardent l'enregistrement que dans leur Content Credential. Les fichiers CSV, JSON, de calendrier, EPS, EMF, DXF et BMP ne peuvent pas en garder, donc la carte n'apparaît pas. Un PNG que la ligne de commande dessine sans navigateur ne garde l'enregistrement que dans sa Content Credential.
:::

::: details Content Credentials (C2PA)
Une Content Credential est un enregistrement [C2PA](https://c2pa.org) signé qui indique ce qui a créé le fichier et quand. Si le fichier est modifié ensuite, l'enregistrement apparaît comme rompu. La carte **C2PA** est cochée pour presque tous les outils. Décoche-la, ou utilise `c2pa=off` dans un lien, pour ne pas inclure de Content Credential. Un SVG perd alors aussi celle de tout visuel qu'il contient. Lolly signe sur ton appareil, et la clé ne le quitte jamais.

**Formats.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus et FLAC, et chacun d'eux dans un ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, les formats Office et les autres formats de texte et de données ne peuvent pas en avoir. Seul Lolly Verify peut lire la Content Credential des fichiers WebM, OGG et Opus. Pour les autres lecteurs, il faut d'abord décompresser un SVGZ.

**Ce que consigne une Content Credential**

- L'outil, l'application et l'heure, et le moteur de rendu qui a dessiné une page Lolly Design.
- Le [design system et la variante de couleur](#the-design-system-record).
- Tes réglages. Les choix de menu, les nombres, les interrupteurs et les couleurs sont consignés tels quels. Les titres, noms, notes, liens et dates que tu saisis ne sont consignés que sous forme d'empreintes, donc personne ne peut lire ces mots dans le fichier.
- Ton nom et ton e-mail comme auteur, seulement si **Utiliser mes informations pour créer** est activé dans **Paramètres → Préférences → Tes informations**.
- Les images de la page qui ont leur propre Content Credential, et toute source IA qui y est consignée. Pour Darkroom, Filter et Lolly Asset Export, l'image est consignée comme l'original.
- Les [œuvres créditées](#source-credits), comme les emoji, et les [morceaux enregistrés](/info/generated-music.html#what-a-track-records) dans un export vidéo ou audio. L'auteur d'un morceau n'est consigné que si **Utiliser mes informations pour créer** est activé.
- Pour un clip tiré d'[un enregistrement](/info/batch.html#start-from-a-recording) : le nom de fichier et l'empreinte de l'enregistrement, et le début et la fin de la coupe. Les paroles, les personnes qui parlent et le dossier n'y figurent pas.
- [Une approbation](/info/work-approvals.html#review-an-exported-file) de Lolly Work, quand il y en a une : son identifiant, la date et l'empreinte du fichier relu. Elle ne contient ni noms, ni e-mails, ni commentaires.
- Pour un fichier créé à partir d'une [intention](/info/visual-intent.html#what-goes-in-the-file) : l'objectif, l'outil et la langue. Le prompt est une empreinte, sauf si la personne ou l'agent qui lance le rendu demande à consigner les mots.

**Ce que voient les autres.** Les applications Adobe, `c2patool` et contentcredentials.org/verify peuvent lire la Content Credential. Le signataire y apparaît comme *unverified*, car la clé a été créée sur ton appareil. Pour signer avec une [identité vérifiée](/info/content-credentials-identity.html), inscris-toi dans **Paramètres → Préférences → Content Credentials**.

Pour vérifier un fichier, dépose-le sur [Lolly Verify](/#/verify) ou lance `lolly validate <file>`. Un PDF avec un mot de passe ne peut pas avoir de Content Credential. Les utilitaires qui modifient un de tes fichiers n'en ajoutent pas.
:::

::: details Crédits de source
Quand un design utilise le travail de quelqu'un d'autre, comme un jeu d'emoji, la Content Credential consigne l'œuvre, son auteur, la licence et ce qui a changé. La ligne **Crédits de source** dans **Revendications de contenu** montre ce que demande chaque source avant le téléchargement. Ensuite, Lolly lit le fichier pour confirmer les crédits. Quand une licence te laisse le choix, une carte montre les options. Lolly ne bloque jamais le téléchargement. Dans un outil dessiné en un seul SVG, les emoji viennent de ton appareil et n'ont pas de crédit. [Droits créatifs et crédits](/info/creative-rights.html) liste les licences.
:::

<!--i:eti-lock-->
## Protection par mot de passe

Pour un PDF ou un ZIP, ouvre **Mot de passe** dans **Revendications de contenu** et saisis un mot de passe. Pour un fichier confidentiel, choisis **Strong: Encrypted AES-256**. **Weak: Simple Password** n'empêche qu'une ouverture par curiosité.

::: details Ce que couvre chaque protection
- **PDF, niveau faible :** RC4 40 bits, pour un PDF RGB sans repères d'impression ni fond perdu. Le mot de passe doit être en ASCII simple, et seuls les 32 premiers caractères comptent.
- **PDF, niveau fort :** AES-256 (PDF 2.0), pour tout PDF, y compris les Print PDF et les PDF du ZIP d'un lot. Un Print PDF garde son CMJN, ses repères et son output intent, mais ne peut pas se déclarer PDF/X-4.
- **ZIP :** un export ZIP, un dossier de Projets ou un lot. Le mot de passe protège chaque fichier du ZIP, avec ZipCrypto (faible) ou AES-256 (fort). Un PDF dans le ZIP est aussi protégé en AES-256.

Un mot de passe vide signifie aucune protection. Lolly n'écrit jamais dans un lien un mot de passe que tu as saisi. Un lien avec `?password=` fonctionne une fois, et Lolly retire le mot de passe de l'adresse ([en savoir plus sur password](/info/url-parameters.html#more-on-password)).

Pour mettre un mot de passe sur un lien de partage, consulte [Partager un lien](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copier, partager ou envoyer

- <!--i:photos--> **Copier** met le fichier dans ton presse-papiers. Quand un navigateur ne peut pas copier d'images, Lolly télécharge le fichier.
- <!--i:folder--> **Keep editable** enregistre le design dans Projets, pour que tu puisses le modifier plus tard.
- <!--i:link--> **Partager** crée [un lien ou un fichier .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Envoyer à** met le fichier dans un service que tu as connecté, comme Google Drive.
- <!--i:layers--> **More ways to save and reuse** contient **Save to Projects folder…**, **Save output to Assets** et **Make many versions**.

::: details Liens de partage de Google Drive, Nextcloud, S3, Dropbox et OneDrive
Après l'envoi d'un fichier, **Créer un lien de partage** crée un lien dans ce service sans l'envoyer une deuxième fois. **Partager via ton cloud**, dans la fenêtre de partage, envoie un fichier `.lolly` et crée son lien en même temps. Le panneau indique qui peut ouvrir le lien et quand il expire.

Pour arrêter le partage, ouvre **Liens que tu as partagés** dans la fenêtre de partage. Un lien Nextcloud peut avoir un mot de passe et une date d'expiration. Un lien S3 dure de 1 à 7 jours, et tu ne peux pas l'arrêter avant. Lolly ne garde sur un serveur aucune copie du fichier ni de ta connexion. [Confidentialité](/info/privacy.html#every-network-request-the-app-can-make) liste ce que reçoit chaque service.
:::

::: details Approbations et livraison avec Lolly Work (facultatif)
Une [organisation qui utilise Lolly Work](/info/organisation.html) peut choisir les formats et les réglages que ses membres voient. Quand un fichier demande une approbation, **Demander l'approbation** remplace **Télécharger**.

Lolly Work peut aussi livrer un fichier vers des destinations S3, WebDAV et HTTP, avec des étapes d'approbation, des reçus et un enregistrement d'audit. Cette livraison envoie le fichier au service de l'organisation. Un téléchargement ordinaire reste sur ton appareil. Les opérateurs peuvent lire le [guide de livraison](/info/work-delivery.html) et [Traitement par lots et automatisation en CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Identifiants de format pour les liens et la CLI
Dans un lien, utilise `format=png`. En [ligne de commande](/info/cli.html), utilise `--export=png`. [Liens qui agissent à l'ouverture](/info/url-export.html#every-format-value) liste toutes les valeurs. La ligne de commande accepte aussi `svgz`, `wmf`, `bmp`, `aac`, `ogg` et `flac`, et les formats de paquet `rpm` et `tar.gz` mettent le fichier dans un paquet Linux.
:::
