# Webアドレスから画像を描く

ツールの設定をアドレスに入れると、lolly.toolsがSVGかPNGを返します。READMEやWikiにそのアドレスを使えます。アカウントもキーも不要です。

次のアドレスで、下の画像ができます。

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## アドレスの構成

| 部分 | 例 |
|---|---|
| ツール | `gradient`, `wordmark`, `qr-code` |
| 形式 | `.svg`または`.png` |
| 設定 | `?color1=fac044&color2=ef9275` |

設定の名前はツールのリンクと同じで、`&`でつなぎます。ツールを開いて見た目を変え、アドレスバーの`?`より後ろをコピーしてください。

<!--i:eti-image-->
## ページで使う

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning アドレスは公開されます
アドレスはサーバーのログに残ります。名前、メールアドレス、パスワードを入れないでください。
:::

<!--i:eti-eye-->
## 使えるツール

サーバーにはブラウザがないため、描けるのは1枚の図で完結するツールです。QRコード、Wordmark、グラデーション、Logo Wallが使えます。グラデーションはSVGのみです。Designやチャートのようにページを組むツールには、ブラウザが必要です。それらを描く方法は3つあります。

- **共有リンク。** `https://lolly.tools/t/chart?…`は、見る人のブラウザで作品を開きます。
- **[コマンドライン](/info/cli-rendering.html)。** コマンド1つでファイルを書き出します。
- **[MCP](/info/mcp.html)。** エージェントが画像をリクエストします。

自分のサーバーでこのアドレスを使うには、[ホットリンク用のレンダーURL](/info/mcp.html#hot-link-render-urls)をご覧ください。制限とキャッシュのルールもそこにあります。
