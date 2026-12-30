# デプロイ

Lollyは、Kubernetes、1台のサーバー、クラウドアカウント、YunoHost、静的ホストで動かせます。[lolly.tools](https://lolly.tools/)のアプリに設定は不要なので、独自のアドレス、デザインシステム、共有ワークスペースが必要なときにデプロイしてください。

## 動かせるものは2つ

- ![LollyのギャラリーにあるDesignツール](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly Webアプリ](/info/deployment.html)** どのWebサーバーにも置ける静的ファイルです。作品は各自のブラウザに残ります。
- ![Lolly Workコンソールの概要ページ](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** 同じアプリに、サインイン、共有プロジェクト、ブランドライブラリ、承認、サーバーでの書き出しを担うサーバーが加わります。

## 環境に合わせて選ぶ

::: cards
- <!--i:eti-hexagon--> **[KubernetesとRancher](/info/work-platform-deployment.html)** クラスター、PostgreSQL、IDプロバイダーが必要です。署名済みのHelmチャートからLolly Workを導入できます。
- <!--i:eti-monitor--> **[1台のサーバー](/info/work-ready-made-package.html)** Dockerの入ったLinuxマシンとドメインが必要です。HTTPSとパスワードでのサインインを備えたLolly Workを使えます。
- <!--i:eti-layers--> **[AWSまたはMulgaDC Spinifex](/info/work-aws-compatible.html)** サーバーを作成できるアカウントが必要です。クラスターまたは1台の仮想マシンでLolly Workを使えます。
- <!--i:eti-globe--> **[UpCloudまたはEvroc](/info/work-cloud-deployment.html)** アカウントと、OpenTofuまたはTerraformが必要です。Lolly Workを入れられる新しいサーバーとファイアウォールができます。
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** YunoHostサーバーと専用のドメインが必要です。YunoHostのアカウントでサインインできるLolly Workを使えます。
- <!--i:eti-file--> **[静的ホスト](/info/deployment.html#build-the-files)** 任意のWebサーバーまたはCDNが必要です。Webアプリだけを、オンラインでもファイアウォールの内側でも使えます。
:::

Webアプリだけをクラスターで動かすには、[Webアプリ専用のチャート](/info/build-kubernetes.html)を使います。デスクトップアプリとモバイルアプリを配布するには、[デバイスでLollyを使う](/info/install.html)から始めてください。

## まずLolly Workを試す

::: cards
- <!--i:eti-eye--> **[公開デモ](/info/start/what-lolly-work-does-today.html#try-the-demo)** ブラウザで、サンプルのマーケティング担当者や管理者としてサインインできます。
- <!--i:eti-hexagon--> **[Helmコマンド1つ](/info/work-platform-deployment.html#try-it-with-one-command)** サンプルユーザー入りの管理コンソールを、データベースなしで自分のクラスターに用意します。
- <!--i:eti-cpu--> **[自分のパソコン](/info/work-install.html#1-try-it-on-your-computer)** Nodeを使って、ソースからローカルに動かします。
:::

## インストールの後に

::: cols
## インスタンスを設定する

- [最初の設定](/info/work-customer-setup.html)
- [すべての設定](/info/work-configuration.html)
- [シングルサインオンとSCIM](/info/work-enterprise-identity.html)
- [署名付きの書き出し](/info/work-c2pa.html)
- [アプリが接続できる外部サービス](/info/connector-origins.html)

## 運用を続ける

- [アップグレード、バックアップ、復旧](/info/work-operations.html)
- [メトリクスとアラート](/info/work-metrics.html)
- [使用状況のダッシュボード](/info/work-telemetry.html)
- [前段にCDNを置く](/info/work-edge-cdn.html)
- [監査ログ](/info/work-audit.html)

## 確認とビルド

- [各パッケージの検証結果](/info/work-official-installations.html)
- [全体の構成](/info/work-deployment.html)
- [本番前の確認](/info/work-production-readiness.html)
- [アプリを自分でビルドする](/info/build-guide.html)
:::
