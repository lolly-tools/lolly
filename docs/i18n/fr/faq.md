# Questions & réponses

Questions fréquentes, affichées sous forme d'accordéon sur `/info/start/faq.html`.

**Mise à jour :** chaque titre `##` ci-dessous est une question. Tout ce qui se trouve sous ce titre,
jusqu'au prochain `##`, est la réponse. Les réponses utilisent le markdown léger du site :
sépare les paragraphes par une ligne vide. Ajoute, supprime ou réordonne les questions ici et
relance `pnpm run build:info` (ou `pnpm run dev:web`).
Le build ignore tout ce qui précède le premier `##` (ce titre et ces notes).

L'ordre est celui d'une première découverte : le piège d'abord, puis tes fichiers, puis comment obtenir
et lancer Lolly, puis les organisations, puis comment il a été créé. L'ancre de chaque question
est construite à partir de la question anglaise à la même position, donc une traduction garde
l'ordre anglais.

## Pourquoi est-ce gratuit ? Où est le piège ?

**Nous avons créé Lolly pour nous-mêmes.** SUSE avait besoin de milliers de fichiers conformes à sa marque, créés sans rien confier à des services externes. Nous avons donc construit un outil qui fait tout sur l'appareil et l'avons publié en open source, comme tout ce que nous créons. Nous continuons à le maintenir parce que nous l'utilisons chaque jour. **Il n'y a aucune obligation :** tout fonctionne ici avec ou sans nous.

Chaque version publiée garde sa licence open source, donc personne ne peut reprendre une copie que tu utilises déjà.

## Qu'est-ce que SUSE garde privé ? (autrement dit, quand le piège se refermera-t-il ?)

Le moteur, les applications, les schémas et les outils généraux sont open source. SUSE garde privés ses marques déposées, ses outils de marque et le travail qui relie Lolly à ses propres systèmes informatiques.

Quand une autre entreprise a fermé les sources de son Linux d'entreprise en 2023, SUSE a cofondé [OpenELA](https://openela.org) pour garder ce code ouvert.

## Pourquoi le nom « Lolly Tools » ?

En Australie, en Nouvelle-Zélande et en Grande-Bretagne, un « lolly » est une friandise. Un outil attend que tu le prennes, et Lolly ne tourne pas et ne te surveille pas entre deux utilisations.

## Pourquoi tout est vert ?

lolly.tools s'ouvre avec [Lolly Demo](/info/lolly-demo.html), un design system d'exemple dont la couleur principale est le vert. Choisis une autre [variante de couleur](/info/colourways.html), ou passe à ton propre design system dans [Paramètres → Design systems](/#/settings?focus=design-systems-section).

## Puis-je utiliser ma propre marque ?

Oui. **Lolly Design System Setup** (`#/start`) construit un design system à partir d'une couleur, d'un fichier de tokens de design ou d'un design terminé. Chaque outil utilise ensuite ce design system. [Ajouter ta marque](/info/quickstart.html#put-your-brand-in) montre les étapes.

Un design system fourni par ton organisation porte un cadenas et reste en lecture seule. Crée une copie modifiable pour le changer.

## Où est ce que j'ai créé hier ?

- **Tu as appuyé sur Enregistrer ou Enregistrer sous :** ouvre **Projets** sur l'écran d'accueil, dans le même navigateur ou la même application.
- **Tu as seulement appuyé sur Télécharger :** regarde dans ton dossier de téléchargements, puis dans **Éléments**.

[Retrouver et récupérer ton travail](/info/find-your-work.html) couvre tous les cas.

## J'ai fermé l'onglet. Mon travail est-il perdu ?

Le travail enregistré est dans **Projets**. Certains outils [enregistrent pendant que tu travailles](/info/find-your-work.html#which-tools-save-as-you-work), et leur travail non enregistré est aussi dans **Projets**. Dans les autres outils, le travail non enregistré est perdu quand tu fermes l'onglet, donc appuie d'abord sur **Enregistrer sous**.

## Comment changer de langue ?

Ouvre le menu dans l'angle supérieur de l'écran d'accueil et choisis **Langue**. Lolly en propose 27. Ces guides ont leur propre bouton de langue à côté du champ de recherche.

## Comment retirer l'arrière-plan d'une photo ?

Ajoute la photo à **Éléments**, ouvre-la et choisis **Retirer l'arrière-plan…**. Lolly enregistre une copie détourée, et la photo reste sur ton appareil. Pour un fond uni, choisis **Légende des couleurs**. Cette méthode ne télécharge rien.

## Puis-je partager mon travail sous forme de fichier plutôt que de lien ?

Oui. Choisis un fichier **.lolly** dans la fenêtre de partage quand la création contient tes propres photos ou beaucoup de texte. Un seul fichier contient le design, ses images et, si tu veux, l'outil.

Ton nom n'est inclus que si ton profil l'autorise. Les visuels sous licence sont exclus, sauf si tu les inclus toi-même. [Partager ton travail](/info/using.html#sharing-your-work) explique chaque choix.

## À quoi servent les informations de mon profil ?

Elles remplissent les outils qui les demandent, comme le nom sur un badge. Elles restent sur ton appareil et ne figurent pas dans tes fichiers, sauf si tu actives cette option. [Confidentialité](/info/privacy.html) liste ce que Sync et Lolly Work envoient.

## Comment obtenir les applications mobiles ou de bureau ?

[Lolly sur ton appareil](/info/install.html) propose un guide et un téléchargement pour chaque téléphone, tablette et ordinateur.

Ton organisation peut aussi compiler sa propre copie de l'application : voir le [Guide de compilation](/info/build-guide.html).

## Lolly dit qu'il nécessite WebGPU. Que puis-je faire ?

Lolly dessine avec WebGPU, une fonction graphique des navigateurs actuels. Essaie ceci dans l'ordre :

1. Mets ton navigateur à jour.
2. Active l'accélération graphique ou matérielle dans les réglages du navigateur, puis redémarre-le.
3. Utilise un [navigateur testé](/info/supported-environments.html).
4. Sur un Mac, un iPhone ou un iPad, [installe l'application](/info/install.html).

## Lolly peut-il modifier et rendre mes fichiers Figma, Penpot, Illustrator ou InDesign ?

Oui. Dans **Lolly Design**, choisis **Importer un design** et sélectionne le fichier : Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** ou **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, un document Affinity ou **tout SVG**. Tu n'as besoin d'aucun compte, plugin ou licence d'application de design.

Le texte reste modifiable et les images rejoignent ta bibliothèque. [Importer un design](/info/design-import.html) liste ce qui est repris de chaque application.

## Deux personnes peuvent-elles travailler sur le même design sans internet ?

Oui, sur le même réseau, y compris un partage de connexion mobile. Une personne envoie une invitation par lien, QR code ou code court, et l'autre l'accepte. Pour des personnes sur des réseaux différents, utilise Lolly Work. Voir [Travailler ensemble](/info/collaborate.html).

## Comment activer ou désactiver une fonction ?

Ouvre [Paramètres → Options supplémentaires](/#/settings?focus=feature-flags-section) et utilise les interrupteurs. Ton organisation peut en régler certains pour toi, et ceux-là sont signalés.

## Qu'est-ce qui distingue les utilitaires des outils ?

Un outil crée quelque chose de nouveau. Un utilitaire fait une tâche sur un fichier que tu as déjà, comme compresser un PDF, convertir une photo ou retirer des données cachées. Ton fichier reste sur ton appareil, donc un contrat ou une photo de famille ne part pas sur un site que tu ne connais pas. [Voir les utilitaires](/info/utilities.html).

![L'onglet Utilitaires, avec des cartes pour Lolly Compare, Lolly Convert, Préparer pour le partage et Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Notre organisation peut-elle utiliser le SSO, des projets partagés et des approbations ?

Oui, avec **Lolly Work**, un serveur open source que ton organisation exploite. Il ajoute l'authentification unique, des projets et des ressources partagés, des approbations et un journal d'audit.

Si ton organisation a déjà Lolly Work, lis [Utiliser Lolly dans ton organisation](/info/organisation.html). Pour installer un serveur, commence par [Déployer Lolly Work](/info/work-deployment.html).

## Quels obstacles pourrais-je rencontrer en adoptant Lolly ?

Changer la façon de travailler d'une équipe prend plus de temps que l'installation. Quelqu'un doit configurer le design system et les premiers modèles. Commence par une création que ton équipe fait souvent, et compare l'ancienne version à la nouvelle.

[Adoption et gouvernance](/info/adoption-governance.html) couvre les rôles, les pilotes et ce qu'il faut mesurer.

## Lolly a-t-il été créé par « vibe coding » ?

Des personnes et des modèles d'IA ont construit Lolly ensemble. Une personne a conçu l'architecture, relu le code et assuré la direction artistique. Plusieurs modèles de différentes entreprises ont aidé pour le code, la recherche et, à de nombreux endroits, le contenu.

Un avis de sécurité de gravité élevée ou critique dans les dépendances de Lolly bloque une version. Une exception demande une approbation et une justification écrite. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) liste les exceptions actuelles et explique comment signaler une vulnérabilité.

Le build rejette aussi les formulations qui semblent écrites par une machine dans les commentaires du code, l'application et cette documentation, pour que le texte reste simple. Cela peut avoir pour effet secondaire qu'un détecteur ait plus de mal à reconnaître le texte écrit par un modèle. Ce n'était pas notre intention.

**Déclaration d'utilisation de l'IA générative :**

- **Code écrit par des LLM :** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (cette liste peut s'allonger)
- **Recherche avec des LLM :** Gemini 3.1, Fable, Codex Astra
- **Documentation :** Sonnet 5
- **Bibliothèques open source :** leurs auteurs respectifs, indiqués dans le SBOM, les commentaires et les en-têtes de fichiers

Cette liste n'inclut pas les modèles intégrés à Lolly.

**Contributions humaines :**
- **Idées, relecture et retours :** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, la communauté Penpot, Tim Hildred (liste non exhaustive)
- **Architecture, direction artistique & nettoyage du contenu médiocre :** Andy Fitzsimon

## Où sont passés les outils aux couleurs de SUSE ?

Ils sont dans un dépôt privé, car ils contiennent les marques déposées de SUSE. Une copie publique de Lolly contient les outils généraux et un design system vierge que tu peux remplir.

## Quel parfum a le logo de Lolly ?

Citron vert, menthe ou pomme, selon la personne à qui tu demandes.

## Qu'entend Lolly par souveraineté des contenus ?

Tu contrôles comment ton contenu est créé, stocké et déplacé, et par quels systèmes il passe. [Souveraineté du contenu](/info/content-sovereignty.html) explique chaque contrôle et ses limites.

## Peut-on garder notre DAM actuel ?

Oui. Un DAM pris en charge peut rester la source de référence pendant que Lolly Work relie les ressources sélectionnées aux outils Lolly. L'accès aux sources, les modifications autorisées, les droits d'utilisation et l'approbation du résultat final sont des décisions distinctes. [Utiliser Lolly avec ton DAM actuel](/info/use-with-dam.html) explique ce fonctionnement, et [l'expérience de SUSE avec Brandfolder](/info/suse-brandfolder.html) décrit son utilisation réussie pendant l'adoption.
