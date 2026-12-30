# 信頼

Lollyは、お使いのデバイス上でファイルを作ります。その仕組みと、ご自身で確かめる方法をここで説明します。

> **Lollyにとってインターネットは必須ではありません。役に立つときに使い、主導権は決して手放しません。** フォントを選ぶ、場所を調べる、リンクを共有する。オンラインで何かが起きるのは、あなたが求めたときだけです。作ったものがデバイスから出るのは、あなたが送るか、Syncのように送信する機能をオンにした場合だけです。デバイス上で動くAIモデルをダウンロードする前にはアプリが確認し、Googleからフォントを取得する前にはLolly Design System Setupが確認します。誰も聞き耳を立てていません。オフラインにしても、手元にあるものはすべて動き続けます。**自由の味は甘い。**

<!--i:eti-checklist-->
## 今すぐ確かめられること

::: cards
- <!--i:eti-lock--> **[ファイルは手元に残る](/info/privacy.html)** アカウントもアクセス解析もありません。アプリが行う可能性のあるすべてのリクエストを、プライバシーポリシーに記載しています。
- <!--i:eti-stamp--> **[ファイルの出どころ](/info/content-credentials-identity.html)** 書き出したファイルには、既定でContent Credentialsの署名が付きます。以前からあるクレデンシャルも保持します。
- <!--i:eti-search--> **[ファイル内の隠れたデータ](/info/verify-yourself.html)** 写真やPDFの中の位置情報、名前、編集履歴を確認して削除できます。
- <!--i:eti-sparkles--> **[AIが作ったもの](/info/ai-features.html)** Lollyが生成した画像には、AIが作ったことを示す印が付きます。
- <!--i:eti-award--> **[使った素材の作者](/info/creative-rights.html)** Lollyは各素材のライセンスを記録し、必要なクレジットを一覧にします。
- <!--i:eti-globe--> **[サーバーに見えるもの](/info/server-surface.html)** 各サービスが受け取る内容と、データの保持期間を説明します。
:::

<!--i:eti-stamp-->
## どんなファイルでも確認する

[Lolly Verify](/#/verify)にファイルをドロップします。確認はデバイス上で行われます。

![AIが作った嵐の画像を表示したLolly Verify。クレデンシャルは完全で、ファイルに変更はない](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

それぞれの結果の意味は、[Lolly Verifyが確認すること](/info/what-verify-checks.html)で説明しています。

<!--i:eti-building-->
## 組織がサーバーを運用する場合

Lolly Workサーバーは、サインインと、承認などの管理対象の操作を監査ログに記録します。接続したアプリのバージョンと、サインイン中に使っているデバイスも記録します。使用回数に含まれるのはツールのIDとファイル形式で、入力した内容は含まれません。組織は使用回数をオフにできます。接続するときに、アプリがこれらを知らせます。[テレメトリーとダッシュボード](/info/work-telemetry.html)をご覧ください。

<!--i:eti-search-->
## すべてのガイド

::: cols
## ファイルとデータ

- [プライバシーポリシー](/info/privacy.html)
- [自分で検証する](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [創作物の権利とクレジット](/info/creative-rights.html)
- [作品の持ち込みと持ち出し](/info/data-transfer.html)
- [コンテンツ主権](/info/content-sovereignty.html)

## 私たちの考え方

- [信条](/info/tenets.html)
- [AIに対する私たちの立場](/info/ai-stance.html)
- [なりすましではなく入力](/info/input-not-impersonation.html)
- [AIを使わないLolly](/info/without-ai.html)
- [インクルーシブデザイン](/info/inclusive-design.html)
- [同意していない取引](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [巨人の肩の上に](/info/shoulders-of-giants.html)

## セキュリティ審査向け

- [セキュリティと検証](/info/security.html)
- [脅威モデル](/info/threat-model.html)
- [サーバーの公開機能](/info/server-surface.html)
- [Lolly Workプラットフォームのセキュリティ](/info/work-security-platform.html)
- [データの保存場所](/info/work-data-lifecycle.html)
- [AI表示とEU AI法](/info/eu-ai-act.html)
- [Lollyが解析するすべての形式](/info/parser-inventory.html)
- [Lolly VerifyのAIの証拠](/info/verify-ai-evidence.html)
- [Content Credentialsの技術](/info/content-credentials-engineering.html)
:::

---

Lollyは[オープンソース](https://github.com/lolly-tools/lolly)で、公開済みのバージョンはずっと無料で使えます。ライセンスは[Lollyとほかの製品の比較](/info/positioning.html)にあります。

**Lollyは自分たちのために作りました。** SUSEは、外部サービスに何も渡さずに作れる、ブランドに沿ったファイルを何千も必要としていました。そこで、すべてをデバイス上で行うツールを作り、私たちが作る他のものと同じように、オープンソースとして公開しました。毎日使っているため、保守を続けています。**義務はありません:** ここにあるものはすべて、私たちがいてもいなくても動作します。

コードと食い違うページを見つけたら、[Issueを作成](https://github.com/lolly-tools/lolly/issues)してください。誤りを直します。
