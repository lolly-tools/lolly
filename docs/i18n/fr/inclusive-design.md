# Conception inclusive

Tu peux réduire les animations, augmenter le contraste, agrandir le texte, masquer les aperçus colorés et utiliser Lolly dans plus de 25 langues. Ces réglages changent l'application et laissent tes exports tels quels.

*Dernière mise à jour : 30 décembre 2026*

> **Notre philosophie.** Une communauté open source nous inclut toutes et tous. Un logiciel que
> chacun peut lire, exécuter et modifier ne mérite cette ouverture que si chacun peut vraiment
> l'utiliser, quoi qu'il voie, entende, comprenne, dise ou croie. Nous traitons donc
> l'adaptation comme une forme de célébration, jamais comme un compromis : une préférence qui
> rend Lolly plus calme, plus sonore, plus grand ou plus familier pour quelqu'un n'est pas un
> mode dégradé du produit. C'est le produit, qui va à la rencontre d'une personne de plus,
> là où elle est.

::: cards
- <!--i:eti-sliders--> **[Quatre interrupteurs, une carte](#accessibility-settings)** Reduce motion, High contrast, Large text et Hide colourful previews. Chacun est désactivé jusqu'à ce que tu l'actives, et aucun n'atteint ton canevas ou tes exports.
- <!--i:eti-volume--> **[Plus calme ou plus riche](#turning-it-down-turning-it-up)** Apaise l'interface, ou monte le son et la musique. Chaque couche a son interrupteur.
- <!--i:eti-globe--> **[Ta langue](#your-language)** Plus de 25 langues, des mises en page de droite à gauche et chaque langue affichée dans sa propre écriture.
:::

<!--i:eti-pen-tool-->
## Ton travail reste le tien

Lolly est un outil de création : on y vient pour faire des choses qui nous représentent. De là vient la règle de chaque adaptation décrite ci-dessous : **ajuster l'application n'ajuste jamais ton travail**.

Les préférences d'accessibilité changent l'interface de Lolly : menus, cartes, navigation et typographie. Elles sont conçues pour ne jamais atteindre le canevas d'un outil ni les étapes d'export, et des tests automatiques bloquent la compilation si les styles d'une préférence atteignent l'un ou l'autre.

<!--i:eti-sliders-->
## Réglages d'accessibilité

Lolly suit les signaux de la plateforme, comme le mode sombre du système et la préférence de réduction des animations. Les champs de formulaire suivent aussi les modes de contraste accru et de couleurs forcées du système, et l'application iPhone et iPad suit la taille de texte du système. En plus, Lolly offre quatre préférences facultatives, sur une seule carte dans **Paramètres** :

- <!--i:pause--> **Reduce motion** désactive les transitions, les glissements et les effets animés de l'application. Ce réglage ne remplace jamais celui de ton système d'exploitation : l'un ou l'autre suffit à calmer l'application, et désactiver l'interrupteur de Lolly rend la main au réglage du système. Quand il est activé, un balayage en mode présentation change toujours de diapositive, sans que celle-ci suive ton doigt. Les exports animés gardent exactement le mouvement prévu.
- <!--i:sunburst--> **High contrast** renforce les bordures, le texte et les anneaux de focus autour de ton travail. Les mots écrits dans la couleur principale de ton design system atteignent APCA Lc 75, et l'anneau de focus du clavier passe à 3px, avec une bande de la couleur de la page de chaque côté. Les couleurs de ta marque et ton canevas restent exactement comme tu les as réglés.
- <!--i:font--> **Large text** agrandit d'un cinquième le texte et les icônes de l'application, et la barre du haut et les commandes standard grandissent pour les contenir. La documentation suit aussi ce réglage, dans l'application et sur lolly.tools/info. Sur un iPhone ou un iPad avec une taille de texte système plus grande, la plus grande des deux s'applique.
- <!--i:eyeoff--> **Hide colourful previews** remplace les visuels de la galerie par des cartes sobres avec icône et texte, et adoucit les miniatures des projets en divisant par deux leur couleur et leur contraste, pour qu'elles restent reconnaissables sans le bruit des couleurs. Les couleurs reviennent dès que tu entres dans un outil, donc les images très stimulantes n'apparaissent que là où tu as choisi de travailler.

![La carte Accessibilité dans les Paramètres : quatre interrupteurs simples - Reduce motion, Hide colourful previews, High contrast et Large text - chacun avec une bulle d'aide, puis le choix Main dominante, Droite ou Gauche, et l'interrupteur Son avec son curseur Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Ce que Reduce motion immobilise
Avec la réduction des animations, qu'elle vienne du système ou de l'interrupteur de Lolly :

- le mot d'accueil de la première visite montre sa sucette terminée, au lieu de la dessiner ;
- le logo de Lolly reste immobile pendant la lecture d'un fichier ou l'application d'un style, et les animaux dessinés au trait dans les salles vides aussi ;
- les couvertures animées de la galerie gardent une image fixe, et sur un téléphone Cover Flow ne vibre pas quand une couverture passe au centre ;
- les chiffres du zoom de Design changent d'un coup au lieu de défiler ;
- le visualiseur du lecteur Neurospicy ne démarre pas, et ses indicateurs de niveau restent à plat ;
- le bouton de mélange du générateur de musique ne tourne plus ;
- les effets Jelly et Wobbly windows, si tu les actives, suivent le même réglage ;
- les pages de documentation lisent le même interrupteur.
:::

La même carte contient **Main dominante**. Sur un pliable, un iPhone Duo ou un écran tactile presque carré, où Lolly affiche un outil en deux volets, les commandes sont du côté opposé à la main avec laquelle tu dessines ([Pliables et iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Tu peux les régler tout de suite : [ouvre tes réglages d'accessibilité](/#/settings?focus=a11y-section). Dans les Paramètres, Accessibilité a sa propre entrée dans la liste latérale, et la recherche de l'application trouve chaque interrupteur avec les mots que l'on utilise, comme mouvement, contraste ou texte plus grand. Ainsi, une personne qui peine à lire la page peut quand même trouver les interrupteurs.

Au-delà des préférences, l'application est conçue pour fonctionner avec un clavier et un lecteur d'écran :

- **Noms et états.** Les commandes ont des noms accessibles et des états enfoncés, et les changements sont annoncés aux lecteurs d'écran.
- **Navigation au clavier.** Un lien **Passer au contenu** place le focus sur le contenu de la page. Les fenêtres superposées se ferment avec Échap, les outils de dessin répondent à une seule touche, les flèches déplacent légèrement la sélection, et le focus du clavier est visible, encore plus en contraste élevé.
- **Cover Flow.** Quand tu fais défiler le Cover Flow de la galerie, ton lecteur d'écran annonce l'outil au centre et sa position, comme « Chart, 2 sur 6 », une fois les couvertures arrêtées.
- **Le mot d'accueil de la première visite.** C'est une petite carte dans un coin de la galerie, pas une boîte de dialogue, donc elle ne prend pas le focus : le clavier atteint son action dans l'ordre de lecture, et Échap ferme la carte.
- **Ouvrir un document enregistré.** L'outil n'est annoncé que lorsque l'éditeur accepte la saisie, donc rien de ce que tu tapes juste après n'est perdu. La carte d'ouverture place le focus sur son titre, donc un appui involontaire sur Espace ou Entrée ne peut pas annuler l'ouverture.
- **Molettes sur téléphone.** Les règles graduées que Lolly Darkroom affiche sur un téléphone sont des curseurs standard pour les technologies d'assistance, et répondent aux flèches et aux touches Page précédente, Page suivante, Début et Fin.
- **Accents lisibles.** Les mots et les icônes que l'application dessine dans la couleur principale de ton design system utilisent une nuance qui atteint au moins 4.5:1 sur les surfaces de l'application.

<!--i:eti-volume-->
## Apaiser ou enrichir

Les personnes neurodivergentes ne forment pas un public unique avec un besoin unique. Le même cerveau, submergé par un mur de miniatures colorées un jour difficile, peut chercher des sensations fortes un autre jour. Lolly s'adapte donc dans les deux sens, toujours sur choix :

- <!--i:moon--> **Apaiser.** Reduce motion et Hide colourful previews ramènent l'interface à des icônes, du texte et une seule couleur d'accent. La navigation est calme pour les personnes avec TDAH, autistes ou dyslexiques qui ont du mal à parcourir des images denses et variées. La présentation plus calme ne retire rien de ce dont tu as besoin (favoris, épinglage, actions).
- <!--i:neurobeat--> **Enrichir.** Le Mode Neurospicy est une couche sensorielle assumée, avec de la musique de concentration que Lolly compose pendant l'écoute, un mélangeur d'atmosphères aux ambiances réglables une par une, un visualiseur et des effets sonores d'interface, pour les personnes qui se concentrent mieux dans un environnement riche. Il est désactivé par défaut et ne joue jamais sans ton accord.
- <!--i:sliders--> **Le son a une forme.** Certaines personnes supportent mal les sons humides et pétillants, d'autres les tics et les grattements. Un curseur sous l'interrupteur Son déplace donc tous les sons de l'interface entre les deux : gouttes rondes et basses côté Bouba, tics secs et métal côté Kiki, carillons au milieu. Chaque extrémité laisse de côté ce dont l'autre est faite, et aucun son d'interface n'utilise de voix.
- <!--i:sliders--> **Le son est séparé.** Chaque couche sonore a son propre interrupteur, donc « visuel calme, son riche » et l'inverse sont tous deux possibles.

![Une carte d'utilitaire sur un écran de la largeur d'un téléphone : une tuile sobre avec icône et texte, qui garde ses actions favori, épingle et infos](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Le lecteur Neurospicy ancré par-dessus l'application : titre du morceau et commandes de lecture avec le bouton de volume, un volume Effects séparé, et le mélangeur Atmosphere avec Wind, Birdsong et Crickets relevés](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Le visualiseur ouvert par-dessus l'application, qui peint la musique comme un champ en mouvement, avec ses propres commandes de lecture et de volume](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Ta langue

- <!--i:globe--> L'interface et la documentation de Lolly sont traduites dans plus de 25 langues, et nous **donnons la priorité aux langues selon le nombre de personnes qui les parlent**, pas selon les revenus du marché : le hindi, le bengali, l'ourdou et l'indonésien sont arrivés en même temps que le français et l'allemand.
- <!--i:convert--> Les écritures de droite à gauche, comme l'arabe, ont une mise en page entièrement de droite à gauche.
- <!--i:layers--> Les langues sont distinctes, pas interchangeables. L'indonésien et le malais sont des catalogues séparés, le chinois traditionnel et le chinois simplifié aussi, et l'attribut de langue est défini avant le premier affichage, pour que les caractères han et les polices de repli s'affichent correctement dans ta langue, et non dans une langue proche.
- <!--i:checklist--> Le menu des langues liste chaque langue sous son propre nom et dans sa propre écriture, et peut être trié par nombre de locuteurs, donc trouver la tienne ne demande jamais de connaître son nom anglais. Quand la langue de ton navigateur diffère de celle de Lolly, le mot d'accueil de la première visite propose aussi un choix de langue.

Les nouveaux textes arrivent dans les autres langues à la traduction suivante. Un texte ajouté depuis la dernière reste en anglais jusque-là.

![Les réglages d'apparence affichés en arabe sur un écran de la largeur d'un téléphone : une vraie mise en page de droite à gauche, pas un simple effet miroir](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Inclusion culturelle

- <!--i:palette--> lolly.tools s'ouvre dans [Lolly Demo](/info/lolly-demo.html), le design system de démonstration de Lolly, et Lolly Starter, un design system neutre, est à un clic. Lolly est fait pour que ton identité, ta palette et ta typographie remplacent les nôtres en quelques minutes.
- <!--i:pentool--> Les polices importées et les Google Fonts sont mises en forme correctement dans toutes les écritures, donc les noms, les diacritiques et le texte non latin s'exportent en contours bien dessinés, et non en cases vides ou en substitutions. Les écritures pour lesquelles Lolly n'a pas encore de police, comme le tamoul, l'éthiopien ou le syriaque, vont dans un PDF, un EPS ou un WMF sous forme d'image du texte ; les [notes de version 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) listent les cas.
- <!--i:sparkle--> Les emoji de ton texte viennent d'un jeu que tu choisis, et non de celui que la machine se trouve avoir, et chaque jeu a son propre crédit. Quand un traitement de marque les recolore, les tons de peau, les drapeaux et les symboles personnalisés gardent leurs couleurs par défaut.
- <!--i:people--> Les textes évitent les expressions idiomatiques et les références culturelles qui se traduisent mal, et les traducteurs reçoivent des chaînes sans fragments de balisage.

<!--i:eti-monitor-->
## Ce dont Lolly a besoin pour fonctionner

L'application web a besoin de WebGPU pour démarrer : un navigateur capable de créer un adaptateur et un périphérique WebGPU, en HTTPS. Cela exclut certains appareils et navigateurs plus anciens, et Lolly explique cette exigence avant d'ouvrir un outil. L'avis liste les navigateurs qui conviennent, et [Environnements pris en charge](/info/supported-environments.html) liste ce qui a été vérifié.

<!--i:eti-shield-check-->
## Engagements éthiques

- <!--i:lock--> **Une confidentialité inscrite dans l'architecture.** Ton travail reste sur ton appareil, le code ne contient ni traceur ni outil d'analyse, et les rares accès au réseau sont listés dans la [Politique de confidentialité](/info/privacy.html). Les préférences d'accessibilité et de langue sont stockées sur ton appareil, et ne sont copiées que dans une sauvegarde ou une copie Sync que tu fais toi-même : le handicap ou la langue d'une personne ne sont jamais de la télémétrie. L'application récupère bien la traduction de ta langue depuis sa propre adresse, comme toute autre partie de l'application.
- <!--i:server--> **Les serveurs d'organisation sont séparés.** Un serveur Lolly Work, qu'une organisation gère pour ses membres, peut stocker des événements d'utilisation composés d'étiquettes comme un identifiant d'outil, au niveau que l'organisation fixe, depuis un client que l'organisation connecte. Les applications de Lolly ne lui en envoient aucun aujourd'hui, et ces événements ne contiennent jamais de réglages d'accessibilité ou de langue ; voir [Télémétrie et tableaux de bord](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Provenance.** Les exports peuvent avoir des Content Credentials, et le contenu généré par IA est signalé comme tel. Le public a le droit de savoir comment un média a été fait, et les créateurs méritent des outils qui peuvent prouver que leur travail est le leur. Voir [Notre position sur l'IA](/info/ai-stance.html).
- <!--i:check--> **Pas d'interfaces trompeuses.** Les préférences sont de simples interrupteurs, désactivés jusqu'à ce que tu les choisisses, et les conventions de la plateforme (défilement natif, raccourcis du navigateur, fenêtres standard) sont respectées.
- <!--i:convert--> **Utile au travail de tout le monde.** Ce qui rend un outil utilisable un jour difficile le rend plus rapide tous les autres jours. Les outils fondés sur des contraintes ne prennent presque rien de ton attention pour des choix qu'un modèle aurait dû faire, et le rendu sur l'appareil te permet de travailler avec une mauvaise connexion ou sur une machine verrouillée. [Comment Lolly se compare](/info/positioning.html) développe cet argument.

<!--i:eti-flask-->
## Des tests nous y obligent

Ici, la conception inclusive est une politique avec des tests. Le moteur, les shells et les outils communautaires sont publics, donc chaque affirmation de cette page peut être vérifiée dans le code source, et les tests bloquent la compilation quand l'une d'elles n'est plus vraie :

- chaque attribut d'accessibilité est additif, donc si rien n'est activé l'expérience habituelle ne change pas ;
- les styles d'une préférence n'atteignent jamais le canevas d'un outil ni les étapes d'export ;
- les deux copies de chaque préférence dans l'application restent synchronisées.

Quand une adaptation et une fonction entrent en conflit, nous repensons la fonction. Quand un réglage « masquer les aperçus » masquait aussi les actions des cartes d'utilitaires, la correction a été de garder les actions.

Si quelque chose dans Lolly t'exclut, que ce soit une langue absente, un moment trop chargé ou un présupposé que nous n'avons pas remarqué, c'est un bug. Dis-le-nous : [fitzy@suse.com](mailto:fitzy@suse.com).
