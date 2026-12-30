# Desenhe uma imagem a partir de um endereço web

Coloque as configurações de uma ferramenta em um endereço, e o lolly.tools responde com um SVG ou PNG. Use o endereço em um README ou em uma wiki. Você não precisa de conta nem de chave.

Este endereço cria a imagem abaixo:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## O endereço

| Parte | Exemplo |
|---|---|
| A ferramenta | `gradient`, `wordmark`, `qr-code` |
| O formato | `.svg` ou `.png` |
| As configurações | `?color1=fac044&color2=ef9275` |

Cada configuração tem o mesmo nome que no link da própria ferramenta, e `&` separa uma da outra. Abra uma ferramenta, mude o visual e copie da barra de endereço a parte depois de `?`.

<!--i:eti-image-->
## Em uma página

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning O endereço é público
Os registros do servidor guardam o endereço. Não coloque nele nome, e-mail nem senha.
:::

<!--i:eti-eye-->
## Quais ferramentas funcionam

O servidor não tem navegador, então ele desenha as ferramentas que são um desenho só: QR Code, Wordmark, Gradient e Logo Wall. O Gradient sai só em SVG. Uma ferramenta que monta uma página, como Design ou Chart, precisa de um navegador. Há três formas de desenhar essas:

- **Um link de compartilhamento.** `https://lolly.tools/t/chart?…` abre a peça no navegador de quem lê.
- **[A linha de comando](/info/cli-rendering.html).** Um comando grava o arquivo.
- **[MCP](/info/mcp.html).** Um agente pede a imagem.

Para usar o endereço no seu próprio servidor, veja [URLs de renderização direta](/info/mcp.html#hot-link-render-urls). A seção também traz os limites e as regras de cache.
