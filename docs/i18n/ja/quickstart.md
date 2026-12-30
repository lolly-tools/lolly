# 始める

完成した作品を開き、言葉を差し替えて、自分のものとして書き出してください。アカウントは不要です。

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[ほかのサンプル](/info/examples.html) · [最初のファイルを順を追って作る](/info/make-something.html) · [Lollyとは](/info/what-is-lolly.html)

<!--i:eti-palette-->
## ブランドを取り入れる

lolly.toolsは、サンプルのデザインシステム[Lolly Demo](/info/lolly-demo.html)で開きます。自分のデザインシステムを設定すると、すべてのツールが自分の色、フォント、ロゴを使います。

![新しいデザインシステムでのLolly Design System SetupのColoursルーム: 1つのライブチップ、1つの入力欄、最初に決めることのすべて](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start)を開き、手元にあるものから始めます。

- <!--i:palette--> **1つの色。** メインの色を選びます。Lollyがその色から、ライトとダークの外観を備えたパレットを作ります。
- <!--i:upload--> **トークンファイル。** **追加元…**で、PenpotやTokens Studioのトークンファイル、SVG、`LollyBrand`パックを読み込めます。
- <!--i:pentool--> **完成したデザイン。** Lolly Designで**デザインをインポート**を選び、[Figma、Penpot、Illustrator、InDesign、PowerPointのファイル](/info/design-import.html#what-comes-in-from-each-app)を開きます。
- <!--i:document--> **ブランドガイドライン。** [ブランドガイドラインからデザインシステムへ](/info/onboard-a-brand.html)で、アイデンティティ全体の取り込み方を説明しています。

1つの色だけで終えてもかまいません。各ルームは[Lolly Design System Setup](/info/brand-studio.html)で説明しています。

::: details デザインシステムの表示、切り替え、共有
- **使用中のものを見る**には、**設定 → デザインシステム**を開きます。
- **切り替える**には、**設定 → 環境設定 → デザインシステム**を開きます。1つの組織が複数を持つこともできます。[ブランドアーキテクチャ](/info/brand-architectures.html)で構成を比べています。
- デザインシステムは`LollyBrand`ファイルとして**共有**できます。同僚がファイルを読み込むと、同じ色、フォント、ルールになります。
- **管理対象のデザインシステム**は組織が提供するもので、鍵のマークが付きます。編集するには、コピーを作ります。

![設定の「デザインシステム」タブ。使用中のデザインシステムが表紙とページで表示されている](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details 開発者向け: コマンドラインでブランドパックを作る
`ingest:brand`は、`tokens.json`、`$metadata.json`のあるトークンセットのフォルダ、`project.penpot`アーカイブを読み取ります。

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate`を付けると、ブランドをプロファイルとして登録し、カタログをビルドします。新しいパックを使うには、`LOLLY_PROFILE=acme`を付けて実行します。[設定](/info/configuration.html)と[デザイントークン](/info/design-tokens.html)をご覧ください。
:::

<!--i:eti-folder-move-->
## すでにあるものを取り込む

- <!--i:pentool--> **デザイン**は、テキストとレイヤーを編集できる状態でLolly Designに開きます。各形式は[デザインをインポート](/info/design-import.html)に一覧があります。
- <!--i:document--> **デッキ。** PowerPointファイルをドロップしてスライドを使うか、[デッキ全体を自分のデザインシステムに移します](/info/rebrand.html)。
- <!--i:layers--> **データ。** 表を貼り付けるかCSVファイルをドロップして、チャート、プログラム、チケットの一式に流し込みます。

ファイルはデバイス上で読み取ります。Webサイトから[リンクでファイルをLollyに開く](/info/url-app-links.html#open-a-file-from-a-link)こともできます。

<!--i:eti-repeat-->
## まとめて作り、共有し、自動化する

1枚のポスターと、スプレッドシートの4行:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)で**1行ごとに1つ作る**。
- <!--i:link--> 別の画面で同じ作品が開く**リンクを共有する**。[ほかの人が変更できる部分を決める](/info/create-a-tool.html)こともできます。
- <!--i:download--> 印刷、画面、動画用に**書き出す**。サイズと形式は[ファイルを書き出す](/info/exporting.html)で説明しています。
- <!--i:cpu--> [AIアシスタント](/info/collaborating-with-agents.html)、[コマンドライン](/info/cli.html)、[MCP](/info/mcp.html)で**自動化する**。
