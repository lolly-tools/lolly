# Lolly sur Linux

Ouvre lolly.tools dans Chrome, Chromium, Edge ou Brave et choisis **Installer l'application** dans la barre d'adresse ou le menu. Lolly a sa propre fenêtre et fonctionne hors ligne.

::: cards
- <!--i:globe--> **[Ouvrir lolly.tools](/)** La version la plus récente.
- <!--i:download--> **[Télécharger un paquet](#packages)** Version %download{tumbleweed}, pour openSUSE, Debian, Ubuntu, Arch et d'autres.
:::

- <!--g:laptop--> ![Une carte de code sur un ordinateur portable, à côté du code et de ses réglages](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Ce que tu peux faire

::: cards
- <!--i:eti-code--> **Ligne de commande** Crée des fichiers depuis un script avec la [ligne de commande](/info/cli.html).
- <!--i:eti-keyboard--> **Application de terminal** Utilise Lolly dans un terminal avec l'[application de terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Déposer un dossier** Dépose un dossier entier sur Éléments ou Projets.
- <!--i:eti-film--> **Screen Capture** Enregistre un onglet, une fenêtre ou l'écran.
- <!--i:eti-search--> **Recherche du bureau** Avec un paquet, retrouve ton travail depuis [GNOME ou KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Essaie tout de suite

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Paquets

Les paquets sont pour x86_64, sauf si leur nom indique arm64. Ils restent à la version %download{tumbleweed} car WebKitGTK, dont l'application Linux a besoin, n'a pas encore [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 a son propre paquet :

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Sur Leap 15.6, utilise le Flatpak. Le paquet demande une version de Rust plus récente que celle de 15.6.
:::

::: details Debian et Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Ajoute le dépôt Lolly à `/etc/pacman.conf`. Le dépôt n'est pas encore signé avec GPG, donc la ligne `SigLevel` fait une exception pour ce seul dépôt.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Ensuite, installe et mets à jour avec pacman :

```bash
sudo pacman -Syu lolly-desktop-bin
```

Pour construire le paquet toi-même, utilise la recette :

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Sur Hyprland et les autres compositeurs wlroots, le sélecteur de couleur et la fonction de fond d'écran ont besoin d'un backend `xdg-desktop-portal`.
:::

::: details Flatpak
Le Flatpak fonctionne sur toutes les distributions, y compris Fedora et les bureaux immuables.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Télécharge [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), rends le fichier exécutable et lance-le.
:::

<!--i:eti-info-->
## Bon à savoir

- Lolly n'a pas encore été vérifié dans un navigateur sous Linux. Le navigateur a besoin de [WebGPU](/info/supported-environments.html).
- Le dépôt Arch se met à jour avec pacman. Les autres paquets ne se mettent pas à jour tout seuls.
- Tu peux [vérifier un téléchargement](/info/install.html#check-a-download) avant d'installer.

Informations vérifiées le 30 décembre 2026.
