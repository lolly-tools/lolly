# Créer un QR code avec ton logo

Crée un QR code dans tes couleurs, avec ton logo au centre. Le code ouvre directement ton adresse et n'expire jamais. Tu n'as pas besoin de compte.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Créer le code

1. Ouvre [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Remplace l'adresse dans **URL** par la tienne, en commençant par `https://`.
3. Règle **Module colour** et **Arrière-plan**. Mets une couleur foncée sur une couleur claire, pour que les téléphones puissent lire le code.
4. Sous **Logo**, choisis ton logo dans **Centre logo**.
5. Sous **Modules**, règle **Error correction** sur **High (30%)**. Le code se lit toujours avec un logo par-dessus.

Sous **Modules**, **Quiet zone** est la marge vide autour du code. Garde une marge de 4 ou plus. **Encodes**, sous **Setup**, crée des codes pour un réseau Wi-Fi, une fiche de contact ou un événement de calendrier.

<!--i:eti-download-->
## Télécharger le fichier

Appuie sur **Exporter** et choisis un format :

- <!--i:document--> **SVG ou PDF** pour l'impression, à toutes les tailles.
- <!--i:photos--> **PNG** pour un écran ou un message.

<!--i:eti-user-check-->
## Tester le code

Scanne le fichier avec un téléphone avant de partager le code. Pour l'impression, teste une copie à sa taille finale.

<!--i:eti-repeat-->
## Créer beaucoup de codes

Mets une adresse sur chaque ligne d'une feuille de calcul et [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crée un fichier par ligne. Depuis la [ligne de commande](/info/cli.html) :

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Lire un code

Règle **Mode** sur **Scan** pour lire un code depuis ta caméra, une image ou son texte.
