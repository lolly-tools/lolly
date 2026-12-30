# Profils

Saisis une fois ton nom et tes coordonnées, et les outils les remplissent pour toi : une carte de visite, une signature d'e-mail, un badge ou un certificat. Ton profil reste sur ton appareil, et tu n'as pas besoin de compte.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Ce que contient un profil

Ouvre **Paramètres → Préférences → Tes informations**, remplis les champs que tu veux et appuie sur **Enregistrer le profil**. Tous les champs sont facultatifs.

![Tes informations dans les Paramètres](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Tes informations** - nom, e-mail, téléphone, ville, pays et portrait.
- <!--i:sliders--> **Tes préférences** - thème, variante de couleur, accessibilité et [le reste des Paramètres](/info/dashboard.html).
- <!--i:folder--> **Ton travail** - sessions enregistrées, images importées et compteurs d'activité.

<!--i:eti-pen-->
## Comment les outils utilisent ton profil

**Pour remplir des champs.** Un outil qui a besoin de ton nom commence avec le tien. Change la valeur dans l'outil, et ton profil reste le même.

**Pour te créditer.** Active **Utiliser mes informations pour créer** pour mettre ton nom et tes coordonnées dans les fichiers que tu exportes et dans tes lots Lolly Batch. L'interrupteur est désactivé jusqu'à ce que tu l'actives. Même désactivé, le fichier indique toujours qu'il a été fait avec Lolly.

<!--i:eti-users-->
## Toi, une équipe ou un rôle

Un profil peut servir à toi, à une équipe ou à un rôle. Pour une équipe, utilise son nom commun, sa boîte e-mail de groupe et son logo, puis envoie à tout le monde le même fichier de profil. Pour un rôle, comme responsable d'événement, charge le profil le temps de l'événement et reviens au tien ensuite.

<!--i:eti-copy-->
## En garder plusieurs, en utiliser un

Lolly utilise un profil à la fois. Pour en changer, va dans **Paramètres → Préférences → Stockage** :

::: steps
- <!--i:eti-download--> **Enregistre celui-ci** Appuie sur **Exporter mes données**, puis donne au fichier `.zip` le nom du profil.
- <!--i:eti-trash--> **Vide l'application** Appuie sur **Effacer toutes mes données**.
- <!--i:eti-upload--> **Charge l'autre** Appuie sur **Importer les données…** et choisis son fichier.
:::

::: warning Exporte avant d'effacer
**Effacer toutes mes données** retire ton travail enregistré de cet appareil. Le fichier exporté est ta copie.
:::

::: details Deux profils à la fois, et importer sans effacer
Pour en utiliser deux à la fois, prends un deuxième profil de navigateur, un autre compte utilisateur ou une autre copie installée de l'application web.

Si tu importes sans effacer, les deux sont fusionnés. Les sessions et les images s'ajoutent, et l'enregistrement le plus récent est gardé quand les deux en ont un. Tes propres informations restent, et les champs vides prennent les valeurs du fichier. [Déplacer ton travail vers un autre appareil](/info/find-your-work.html#move-your-work-to-another-device) liste ce que contient le fichier.
:::

<!--i:eti-lock-->
## Confidentialité

Ton profil est stocké sur cet appareil. Tes informations peuvent quitter l'appareil dans une sauvegarde ou une copie Sync, dans le contenu que tu partages ou exportes, et quand tu t'inscris aux Content Credentials.

**Effacer toutes mes données** vide cet appareil. Les copies chez ton fournisseur de stockage ou dans ton organisation ne sont pas effacées. Voir la [Politique de confidentialité](/info/privacy.html).

::: details Les profils dans une organisation qui utilise Lolly Work
Quand tu te connectes au [Lolly d'une organisation](/info/organisation.html), sa politique peut remplir ou verrouiller des champs du profil. Un champ verrouillé porte un cadenas.

Un fichier de profil d'équipe ne donne à personne le statut de membre et ne remplace pas un compte professionnel. **Utiliser mes informations pour créer** gère le crédit dans tes exports. La connexion, le travail partagé, la télémétrie et les enregistrements d'audit [sont séparés](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, design system et capacités

- **Profil** - toi, ton équipe ou ton rôle.
- **Design system** - les couleurs, les polices et les logos que tous les outils utilisent. Voir [Lolly Design System Setup](/info/brand-studio.html).
- **Capacités** - les fonctions et les outils de l'application.
- **Profil de contenu** - un réglage de compilation qui choisit les outils et le catalogue d'un déploiement. Voir le [Glossaire](/info/glossary.html).
- **`profile` dans un lien** - le [profil de couleur](/info/url-parameters.html#print) d'un export.
- **Identité vérifiée** - un certificat facultatif qui relie ton e-mail à tes exports signés. **Utiliser mes informations pour créer** définit s'il est intégré. Voir [Content Credentials](/info/content-credentials-identity.html).

Les auteurs d'outils peuvent consulter [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) et [`host.profile`](/info/host-api.html#host-profile).
:::
