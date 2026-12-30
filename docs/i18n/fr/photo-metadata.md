# Supprimer la position d'une photo

Une photo peut contenir le lieu de la prise de vue, l'heure et le modèle du téléphone. Regarde ce qu'elle contient, puis enregistre une copie nettoyée. Lolly lit la photo sur ton appareil et n'envoie rien.

<!--i:eti-checklist-->
## Nettoyer une photo

::: steps
- <!--i:eti-upload--> **[Ouvre Verify](/#/verify)** Dépose ta photo sur la page.
- <!--i:eti-eye--> **Lis ce qu'elle contient** **Métadonnées intégrées** indique la position, l'appareil et l'auteur.
- <!--i:eti-download--> **Appuie sur Copie nettoyée** Le nouveau fichier ne contient plus ces informations.
:::

::: note Une photo d'iPhone
Une photo HEIC n'a pas encore de copie nettoyée. [Convertis-la en JPEG](/info/convert/heic-to-jpg/) à la place. La position disparaît, sauf si tu coches **Keep location**.
:::

<!--i:eti-file-->
## Autres fichiers

Verify nettoie les fichiers JPEG, PNG, SVG et PDF, ainsi que les fichiers audio comme MP3 et WAV. Pour un document Word, ouvre [Préparer pour le partage](/#/prepare) et choisis les propriétés à supprimer.

Depuis la [ligne de commande](/info/cli-files.html), une seule commande suffit :

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Tu envoies un document avec des noms dans le texte ? [Masque ces mots](/t/redact).
