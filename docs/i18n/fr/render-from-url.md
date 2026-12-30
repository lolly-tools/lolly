# Dessiner une image depuis une adresse web

Mets les réglages d'un outil dans une adresse, et lolly.tools répond avec un SVG ou un PNG. Utilise l'adresse dans un README ou un wiki. Tu n'as besoin ni de compte ni de clé.

Cette adresse produit l'image ci-dessous :

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## L'adresse

| Partie | Exemple |
|---|---|
| L'outil | `gradient`, `wordmark`, `qr-code` |
| Le format | `.svg` ou `.png` |
| Ses réglages | `?color1=fac044&color2=ef9275` |

Chaque réglage porte le même nom que dans le lien de l'outil, et `&` les relie. Ouvre un outil, change le style et copie la partie qui suit `?` dans la barre d'adresse.

<!--i:eti-image-->
## Dans une page

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning L'adresse est publique
Les journaux du serveur gardent l'adresse. N'y mets ni nom, ni e-mail, ni mot de passe.
:::

<!--i:eti-eye-->
## Quels outils fonctionnent

Le serveur n'a pas de navigateur, donc il dessine les outils qui forment un seul dessin : QR Code, Wordmark, Gradient et Logo Wall. Gradient existe en SVG uniquement. Un outil qui met une page en forme, comme Design ou Chart, a besoin d'un navigateur. Trois façons de dessiner ceux-là :

- **Un lien de partage.** `https://lolly.tools/t/chart?…` ouvre la création dans le navigateur du lecteur.
- **[La ligne de commande](/info/cli-rendering.html).** Une seule commande écrit le fichier.
- **[MCP](/info/mcp.html).** Un agent demande l'image.

Pour servir cette adresse depuis ton propre serveur, consulte [URL de rendu par lien direct](/info/mcp.html#hot-link-render-urls). Cette section contient aussi les limites et les règles de cache.
