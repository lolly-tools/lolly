# Importer un design

Ouvre dans Lolly Design un fichier de Figma, Penpot, Illustrator, InDesign, Photoshop ou Affinity, et modifie son texte, ses formes et ses images. Le fichier est lu sur ton appareil et rien n'est envoyé.

::: steps
- <!--i:eti-lolly--> **Ouvre l'importateur** Dans [Lolly Design](/#/tool/design), ouvre le **menu Lolly** et choisis **Importer un design**.
- <!--i:eti-layers--> **Choisis la méthode** Sous **Importer comme**, remplace la planche, ajoute des plans de travail ou crée une vidéo.
- <!--i:eti-upload--> **Choisis le fichier** Chaque calque devient une zone que tu peux modifier.
- <!--i:eti-eye--> **Compare** Vérifie les polices et les couleurs par rapport à l'original.
:::

![Lolly Design avec une affiche sur le canevas et le menu Lolly en haut de la barre d'outils](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Choisir la méthode d'import

| Importer comme | Ce que tu obtiens |
|---|---|
| **Remplacer la planche** | Une page, à la taille du fichier. Pour un long PDF ou une présentation, Lolly demande quelle page prendre. |
| **En plans de travail** | Chaque page ou diapositive dans un plan de travail |
| **En scènes temporisées** | Chaque page dans une scène de la chronologie |

<!--i:eti-image-upload-->
## Ce qui est importé de chaque application

| Application | Fichier | Ce qui est importé |
|---|---|---|
| **Figma** | `.fig`, depuis *File → Save local copy* | Des calques modifiables, sans compte Figma ni plugin |
| **Penpot** | `.penpot` ou `.zip` | Planches, calques, pages et groupes. Un fichier `.penpot` garde aussi ses [mises en page](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` enregistré comme *compatible PDF*, ou `.pdf` | Dessins vectoriels, texte et images |
| **InDesign** | `.idml`, ou `.indd` et `.indt` en [version préliminaire](#indesign-files) | Chaque planche avec ses marges |
| **Photoshop** | `.psd` ou `.psb` | Texte, formes et tracés. Les [autres calques](#photoshop-files) deviennent des images. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` ou `.aftemplate` | [Plans de travail, formes, texte et images](#affinity-files) |
| **PowerPoint** | `.pptx` | Une diapositive ou toutes. [Mettre une présentation à ta marque](/info/rebrand.html) change aussi le style. |
| **AutoCAD et applications de CAO** | `.dxf` | [Lignes, courbes et texte](#dxf-drawings-and-floor-plans), en groupes |
| **Toute autre application de design** | `.svg` | Formes, texte et images. Dans Figma, décoche *Outline text* avant d'exporter. |

::: details Fichiers Premiere, Final Cut et Bannerbear
- **Premiere** et Final Cut Pro 7 : un fichier `.xml`, ou un ZIP Lolly avec XML et médias. [Échange Premiere XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO et Final Cut Pro X** : un fichier `.edl`, `.otio` ou `.fcpxml` (1.8 à 1.11). [Échange EDL, OpenTimelineIO et FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear** : un modèle d'image V5 en `.json`. [Modèles Bannerbear](#bannerbear-templates)

Pour les fichiers de montage, choisis **Remplacer la planche**. Les clips s'ouvrent sur la chronologie et le rapport d'import liste ce qui n'a pas été appliqué. [Formats](/info/formats.html#bringing-files-in) présente tous les autres fichiers que Lolly ouvre.
:::

Pas de fichier sous la main ? Ouvre l'un de ces designs.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Ce que deviennent les calques

- **Le texte** reste du texte, avec sa taille, sa graisse, son alignement et ses couleurs.
- **Les rectangles, cercles et pilules** restent des formes, avec leur remplissage, leur opacité et leur rotation.
- **Les images** vont dans **Mes images** sur ton appareil.
- **Les dessins complexes** avec des dégradés ou des fusions deviennent une image qui garde leur aspect.

Compare le résultat avec l'original avant de partager. Un texte coupé, des polices manquantes ou des couleurs CMJN peuvent avoir un aspect différent.

<!--i:eti-palette-->
## Polices et couleurs avec ton design system

Une police que tu n'as pas est remplacée par une police de ton design system. Un avis liste chaque remplacement et propose le bouton **Ajouter des polices de marque**. Pour garder la police de ton entreprise, ajoute-la dans la salle **Typo** de [Lolly Design System Setup](/info/brand-studio.html) avant l'import. Les couleurs importées restent telles quelles jusqu'à ce que tu en choisisses d'autres dans ta palette.

<!--i:eti-info-->
## Notes par application

::: details Mises en page Penpot : conservées ou fixes
Un fichier `.penpot` garde ses mises en page flex et grille, ses groupes imbriqués, ses pages nommées, l'opacité et les modes de fusion. [Mise en page dans Lolly Design](/info/design-layout.html) explique les commandes. Un groupe avec un masque, une ombre ou un flou devient une image quand son aspect peut être conservé, et une combinaison non prise en charge affiche une erreur.

L'ancien export ZIP de Penpot contient chaque page en SVG, donc chaque calque a une position fixe. Le message après l'import donne le nombre de mises en page devenues fixes. Une planche seule exportée en SVG s'importe de la même façon, sans message.
:::

::: details Fichiers InDesign
**L'import `.indd` et `.indt` est une version préliminaire.** Les espacements, les styles et les effets peuvent différer d'InDesign, et le rapport d'import liste les avertissements. Quand le résultat compte, exporte un fichier `.idml` depuis InDesign (*File → Export → InDesign Markup*) et importe ce fichier.

Lolly convertit le fichier sur ton appareil, sans InDesign. Les fichiers d'InDesign 2.0 et versions ultérieures s'ouvrent, jusqu'à 100 Mo dans l'application et 128 Mo dans un terminal. Tu peux annuler la conversion.

- **Conservé :** styles de paragraphe et de caractère, éléments de gabarit, tableaux, listes, remplissages, contours, angles arrondis, opacité et modes de fusion.
- **Approché :** le texte justifié est aligné à gauche. Un cadre avec plusieurs tailles ou polices utilise les plus fréquentes. Un dégradé utilise sa première couleur. Le texte qui traverse plusieurs cadres est placé dans le premier. Les cellules fusionnées perdent leurs bordures intérieures, et les formes d'angle autres qu'arrondies sont dessinées arrondies.
- **Écarté :** espace avant et après les paragraphes, retraits, tout en capitales, petites capitales, exposant, indice, échelle horizontale, inclinaison, habillage de texte, ombres, autres effets, alignement vertical dans un cadre, styles de tableau et objets ancrés dans le texte. Le rapport compte chacun d'eux.
- **Photo manquante :** sélectionne son nom dans le Navigateur, choisis **Définir l'image** dans l'Inspecteur et importe l'original.

Dans un terminal, `lolly adobe indd document.indd --output=document.idml` convertit un fichier et `lolly adobe idml document.indd` liste chaque planche. Le convertisseur a été écrit à partir de fichiers d'exemple. [Source et réserves](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Fichiers Photoshop
Lolly ouvre les documents RVB, niveaux de gris, CMJN et Lab en 8, 16 et 32 bits, et les affiche en 8 bits. Le texte, les effets et les objets dynamiques que Lolly ne sait pas lire deviennent des images ou des approximations. La correspondance avec Photoshop n'est pas vérifiée, donc compare le résultat.

Dans un terminal, inspecte un fichier, garde une copie intacte ou crée un document Lolly Design :

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

La dernière commande écrit chaque calque d'image en PNG dans `media`, pour que `lolly package design.json --asset-dir=media` puisse créer un fichier `.lolly`. [Lolly Darkroom](/info/darkroom.html) ouvre aussi les calques Photoshop et GIMP pour l'étalonnage.
:::

::: details Fichiers Affinity
Les fichiers d'Affinity 1, 2 et 3 s'ouvrent sur ton appareil, sans Affinity.

- **Conservé :** plans de travail (ou pages), groupes et leurs noms, opacité, modes de fusion courants, rectangles, courbes avec points modifiables, remplissages unis et en dégradé, contours, ombres portées, styles de texte, tableaux et images.
- **Laissé de côté ou approché :** biseau, flou, lueur et autres effets, réglages, filtres dynamiques, masques, pages maîtresses, contours à l'intérieur ou à l'extérieur d'une courbe et profil de couleur des images CMJN. Le rapport d'import liste chacun d'eux avec leur nombre.
- **Le texte** est recomposé, donc les retours à la ligne peuvent bouger. Une police manquante est remplacée par la plus proche.

Affinity ne publie pas son format de fichier. Le lecteur a été écrit avec l'aide de l'IA à partir d'une description publique et n'a pas été vérifié dans Affinity. Si les calques ne peuvent pas être lus, le fichier s'ouvre comme une seule image avec une note. Quand le résultat compte, exporte un SVG ou un PDF depuis Affinity.

Un fichier peut faire jusqu'à 96 Mo, avec 32 millions de pixels décodés. Les bibliothèques de ressources, les pinceaux et les styles ne s'ouvrent pas. Dans un terminal, `lolly affinity file.afdesign` affiche les détails, `--preview=preview.png` écrit l'aperçu et `--output=design.json` écrit les calques. [Source et provenance](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Dessins et plans d'étage DXF
Les fichiers ASCII et binaires enregistrés par AutoCAD R12 à 2018 s'ouvrent. Chaque calque DXF devient un groupe, et chaque texte une zone de texte. Le dessin est mis à l'échelle sur environ 2 400 pixels de grand côté. Le rapport d'import donne l'échelle réelle, sous la forme « un pixel vaut N mm ». Un fichier sans unité est lu en millimètres.

- **Laissé de côté, et compté dans le rapport :** références externes (XREF), présentations en espace papier, fenêtres, calques désactivés ou gelés, hachures, solides, lignes de repère et images. Ouvre une référence externe comme un fichier à part.
- **Polices :** Lolly ne peut pas dessiner les polices SHX, donc ce texte utilise la police par défaut.
- **Limites :** 32 Mo, 2 millions de codes de groupe, 250 000 entités, 10 000 blocs et 2 000 calques Lolly Design. Les blocs se développent sur huit niveaux.

Dans un terminal, `lolly dxf plan.dxf` affiche le rapport. `--output=plan.svg` écrit un aperçu, `--output=plan.json` écrit les zones et `--layers=WALLS,DOORS` ne garde que ces calques.
:::

::: details Modèles Bannerbear
Télécharge le JSON du modèle V5, ou laisse [`lw render-api inventory`](/info/work-move-from-render-api.html) garder une copie de chacun. Ouvre le fichier ici, ou exécute `lolly import template.json`.

- **Conservé :** texte, rectangles, cercles et cadres d'image, avec position, taille, rotation et opacité. Les noms des calques deviennent des identifiants, donc les anciennes requêtes peuvent utiliser les mêmes noms.
- **Approché :** une forme SVG devient une zone simple, prête à recevoir le visuel.
- **Listé et laissé de côté :** les images et les polices sont listées, mais pas téléchargées. Les QR codes, codes-barres, notations, Lottie, ondes sonores, fonds animés, groupes, calques masqués et calques sans zone fixe sont laissés de côté.

Cet import a été construit à partir de la documentation publique de Bannerbear et n'a pas été testé avec un compte réel. Compare le résultat avec l'aperçu du modèle. Bannerbear V2 et Placid ne donnent que les noms des champs et un aperçu, donc reconstruis ces modèles à l'œil.
:::

<!--i:eti-film-->
## En faire une vidéo

Choisis **En scènes temporisées**, ou dépose le fichier sur la galerie et prends **Créer une vidéo à partir de ses images**. Chaque cadre, planche ou page devient un clip, dans l'ordre. Rogne les clips, ajoute de la musique ou une voix off, puis exporte en MP4, WebM, GIF ou APNG. [L'éditeur de séquence](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Aller plus loin

- [Partager un design avec des règles](/info/create-a-tool.html) : laisse d'autres personnes changer le texte et les images.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc) : anime les calques d'une page importée.
- [Créer de nombreuses versions](/info/batch.html#make-many-versions-of-one-design) : un fichier fini pour chaque ligne d'une feuille de calcul.
- [Exporter un fichier](/info/exporting.html#word-opendocument-and-indesign) : impression, web et InDesign IDML.
- [Tokens de design](/info/design-tokens.html) : récupère tes couleurs de Penpot ou de Tokens Studio.

<!--i:eti-shield-check-->
## Limites et sécurité

- Un fichier peut faire jusqu'à 100 Mo, et un document Lolly Design jusqu'à 20 000 calques et 256 pages.
- Un dessin SVG s'arrête à 2 000 éléments. Lolly affiche un avertissement et laisse le reste de côté.
- Lolly retire les scripts, les gestionnaires d'événements et les objets étrangers de chaque SVG, donc aucun code du fichier ne s'exécute.
