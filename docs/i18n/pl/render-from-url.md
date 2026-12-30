# Narysuj obrazek z adresu internetowego

Wpisz ustawienia narzędzia w adresie, a lolly.tools odpowie plikiem SVG lub PNG. Użyj adresu w README albo na wiki. Nie potrzebujesz konta ani klucza.

Ten adres daje obrazek poniżej:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adres

| Część | Przykład |
|---|---|
| Narzędzie | `gradient`, `wordmark`, `qr-code` |
| Format | `.svg` lub `.png` |
| Ustawienia | `?color1=fac044&color2=ef9275` |

Każde ustawienie nazywa się tak samo jak w linku samego narzędzia, a łączy je `&`. Otwórz narzędzie, zmień wygląd i skopiuj z paska adresu część po `?`.

<!--i:eti-image-->
## Na stronie

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adres jest publiczny
Adres zostaje w dziennikach serwera. Nie wpisuj w nim nazwiska, adresu e-mail ani hasła.
:::

<!--i:eti-eye-->
## Które narzędzia działają

Serwer nie ma przeglądarki, więc rysuje narzędzia, które są jednym rysunkiem: QR Code, Wordmark, Gradient i Logo Wall. Gradient daje tylko SVG. Narzędzie, które układa stronę, na przykład Design lub Chart, potrzebuje przeglądarki. Taki wynik dostaniesz na trzy sposoby:

- **Link do udostępniania.** `https://lolly.tools/t/chart?…` otwiera pracę w przeglądarce odbiorcy.
- **[Wiersz poleceń](/info/cli-rendering.html).** Jedno polecenie zapisuje plik.
- **[MCP](/info/mcp.html).** O obrazek prosi agent.

Jeśli chcesz obsługiwać ten adres na własnym serwerze, przeczytaj [Bezpośrednie linki do renderowania](/info/mcp.html#hot-link-render-urls). Są tam też limity i zasady pamięci podręcznej.
