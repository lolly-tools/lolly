# ロゴ入りのQRコードを作る

自分の色で、中央にロゴを入れたQRコードを作ります。コードはアドレスを直接開き、期限切れになりません。アカウントは不要です。

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## コードを作る

1. [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com)を開きます。
2. **URL**のアドレスを、`https://`で始まる自分のアドレスに置き換えます。
3. **Module colour**と**背景**を設定します。スマートフォンが読み取れるよう、明るい色の上に暗い色を使ってください。
4. **ロゴ**の**Centre logo**で、自分のロゴを選びます。
5. **Modules**で、**Error correction**を**High (30%)**にします。ロゴを重ねても読み取れます。

**Modules**にある**Quiet zone**は、コードの周りの余白です。4以上にしておいてください。**Setup**の**Encodes**では、Wi-Fiネットワーク、連絡先カード、カレンダーの予定のコードも作れます。

<!--i:eti-download-->
## ファイルをダウンロードする

**エクスポート**を押して、形式を選びます。

- <!--i:document--> 印刷用は**SVGまたはPDF**。どのサイズにも使えます。
- <!--i:photos--> 画面やメッセージ用は**PNG**。

<!--i:eti-user-check-->
## コードを試す

共有する前に、スマートフォンでファイルを読み取ってみてください。印刷するなら、実際のサイズで試し刷りをします。

<!--i:eti-repeat-->
## たくさんのコードを作る

スプレッドシートの各行にアドレスを1つずつ入れると、[Lolly Batch](/info/batch.html#make-many-versions-of-one-design)が1行ごとにファイルを作ります。[コマンドライン](/info/cli.html)では次のようにします。

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## コードを読み取る

**モード**を**Scan**にすると、カメラ、画像、コードの文字列から読み取れます。
