# Lolly no Linux

Abra o lolly.tools no Chrome, Chromium, Edge ou Brave e escolha **Instalar app** na barra de endereço ou no menu. O Lolly ganha uma janela própria e funciona offline.

::: cards
- <!--i:globe--> **[Abra o lolly.tools](/)** A versão mais recente.
- <!--i:download--> **[Baixe um pacote](#packages)** Versão %download{tumbleweed}, para openSUSE, Debian, Ubuntu, Arch e outras distribuições.
:::

- <!--g:laptop--> ![Um cartão de código em um notebook, ao lado do código e das configurações](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## O que você pode fazer

::: cards
- <!--i:eti-code--> **Linha de comando** Crie arquivos em um script com a [linha de comando](/info/cli.html).
- <!--i:eti-keyboard--> **App de terminal** Use o Lolly em um terminal com o [app de terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Soltar uma pasta** Solte uma pasta inteira em Ativos ou Projetos.
- <!--i:eti-film--> **Screen Capture** Grave uma aba, uma janela ou a tela.
- <!--i:eti-search--> **Busca do sistema** Com um pacote, encontre seu trabalho pelo [GNOME ou KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Experimente agora

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pacotes

Os pacotes são para x86_64, a menos que o nome diga arm64. Eles continuam na versão %download{tumbleweed} porque o WebKitGTK, de que o app para Linux precisa, ainda não tem [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
O Leap 16 tem um pacote próprio:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

No Leap 15.6, use o Flatpak. O pacote precisa de um Rust mais novo que o do 15.6.
:::

::: details Debian e Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Adicione o repositório do Lolly a `/etc/pacman.conf`. O repositório ainda não tem assinatura GPG, então a linha `SigLevel` abre uma exceção só para ele.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Depois, instale e atualize com o pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Para compilar o pacote por conta própria, use a receita:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

No Hyprland e em outros compositores wlroots, o seletor de cores e o recurso de papel de parede precisam de um backend `xdg-desktop-portal`.
:::

::: details Flatpak
O Flatpak funciona em qualquer distribuição, incluindo o Fedora e desktops imutáveis.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Baixe [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), torne o arquivo executável e execute.
:::

<!--i:eti-info-->
## Bom saber

- O Lolly ainda não foi verificado em um navegador no Linux. O navegador precisa de [WebGPU](/info/supported-environments.html).
- O repositório do Arch se atualiza pelo pacman. Os outros pacotes não se atualizam sozinhos.
- Você pode [conferir um download](/info/install.html#check-a-download) antes de instalar.

Detalhes verificados em 30 de dezembro de 2026.
