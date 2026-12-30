# ビルダー向け Lolly

リンク、スクリプト、コマンドライン、AIエージェントからLollyのファイルを作れます。

::: try attendance-bars
:::

このリンクを開くと、自分の数値を入れたチャートが表示されます。

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## 始め方は4つ

::: cards
- <!--i:eti-link--> **[リンク](/info/url-mode.html)** ツールのすべての項目をアドレスに入れられます。インストールもアカウントも不要です。
- <!--i:eti-keyboard--> **[コマンドライン](/info/cli.html)** スクリプトやビルドで、1つのファイルやフォルダ単位のファイルをレンダリングします。
- <!--i:eti-chat--> **[AIエージェント](/info/mcp.html)** アシスタントを接続し、チャート、バッジ、デッキを頼みます。
- <!--i:eti-building--> **[組織のサーバー](/info/work-automation-api.html)** Lolly Work APIにジョブを送り、できたファイルを受け取ります。
:::

どの方法でも同じツールを使うので、スクリプトでも人でも同じファイルになります。

<!--i:eti-hammer-->
## 自分のツールを作る

ツールは、入力の一覧、テンプレート、CSSが入ったフォルダです。入力フォーム、プレビュー、書き出しメニューはLollyが表示します。

::: steps
- <!--i:eti-pen-tool--> **[ツールを作る](/info/authoring-tools.html)** 動作する例を使ったガイドに沿って進めます。
- <!--i:eti-chat--> **[エージェントに頼む](/info/agents-make-tools.html)** エージェントがツールを書き、ファイルを確認し、開ける形にまとめます。
- <!--i:eti-file-plus--> **[テンプレートを加える](/info/tool-starters.html)** 使う人が出発点にできる完成例を用意します。
:::

<!--i:eti-search-->
## すべてのガイド

::: cols
## リンクとエージェント

- [Webアドレスから画像を描く](/info/render-from-url.html)
- [開くと動作するリンク](/info/url-export.html)
- [アプリ内の場所へのリンク](/info/url-app-links.html)
- [AIエージェント](/info/ai-agents.html)
- [開いているドキュメントをエージェントと編集する](/info/open-document-agents.html)
- [共有ドキュメントにエージェントを招待する](/info/work-document-agents.html)
- [作品の目的から始める](/info/visual-intent.html)
- [ブランドスキル](/info/brand-skills.html)

## コマンドライン

- [CLIでレンダリングする](/info/cli-rendering.html)
- [ファイル](/info/cli-files.html)
- [デッキ](/info/cli-decks.html)
- [バッチとジョブ](/info/cli-automation.html)
- [公開前の確認](/info/production-checks.html)
- [ターミナルから署名する](/info/cli-signing.html)
- [ターミナルアプリ](/info/tui.html)

## デザインシステムのファイル

- [デザイントークン](/info/design-tokens.html)
- [トークンのワークフロー](/info/token-workflows.html)
- [ブランドパック](/info/brand-pack.html)
- [アセット](/info/authoring-assets.html)
- [デザインをインポート](/info/design-import.html)
- [デザインシステムを設定する](/info/brand-studio.html)

## Lolly Work

- [API](/info/work-api.html)
- [lwコマンドライン](/info/work-cli.html)
- [学習管理システム](/info/learning-integration.html)
- [再開可能なアップロード](/info/work-resumable-uploads.html)

## Lollyの構造

- [アーキテクチャ](/info/overview.html)
- [制約](/info/constraints.html)
- [決定性](/info/determinism.html)
- [再現性](/info/reproducibility.html)
- [ソースを入手](/info/contributing-setup.html)
- [ビルドガイド](/info/build-guide.html)
- [プロファイルと設定](/info/configuration.html)
- [脅威モデル](/info/threat-model.html)

## リファレンス

- [ホストAPI](/info/host-api.html)
- [ツールマニフェスト](/info/tool-manifest.html)
- [予約済みのURLパラメーター](/info/url-parameters.html)
- [CLIリファレンス](/info/cli-reference.html)
- [データ転送](/info/data-transfer.html)
- [用語集](/info/glossary.html)
:::
