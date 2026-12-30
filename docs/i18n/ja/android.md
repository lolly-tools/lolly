# AndroidでLollyを使う

Chromeでlolly.toolsを開き、メニューから**Install app**または**Add to Home screen**を選びます。Lolly専用のアイコンができ、オフラインでも使えます。

::: cards
- <!--i:globe--> **[lolly.toolsを開く](/)** 最新バージョンです。
- <!--i:download--> **[APKをダウンロード](https://lolli.li/lolly-latest.apk)** バージョン%download{android}。Android 7以降に対応しています。
:::

- <!--g:phone--> ![Androidスマートフォンに表示したブリスベンの市街地図。上に場所の設定がある](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.primary%257D%26waterColor%3D%2523ef9275%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D8%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522afternoon%2522%257D&width=412&height=915&dpi=96&waitMs=5000&touch=1&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-android-map) **ストリートマップ**
- <!--g:cover--> ![開いた折りたたみスマートフォンの右半分に広がっていく輪の模様、左半分にコントロール](/t/url-shot?url=%2F%23%2Ftool%2Fgrowth%3FseedShape%3Dring%26symmetry%3Dradial-6%26seed%3D27%26density%3D34%26steps%3D150%26weight%3D7%26color1%3D%25237476e0%26color2%3D%2523b6f1f1%26color3%3D%2523fdec9e%26background%3D%252309141a%26_themes%3D%257B%2522%2522%253A%2522dark%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=884&height=852&dpi=96&waitMs=5000&touch=1&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-fold-pattern) **開いた折りたたみスマートフォン** コントロールは作品の横にあります。
- <!--g:phone--> ![黄色から青へのグラデーション。上に色の設定がある](/t/url-shot?url=%2F%23%2Ftool%2Fgradient%3Fcount%3D4%26color1%3D%2523fac044%26color2%3D%2523ef9275%26color3%3D%2523f39dbd%26color4%3D%25235fcaff%26blend%3Dnormal%26spread%3D95%26blur%3D14%26grain%3D20%26pos1.x%3D12%26pos1.y%3D88%26pos2.x%3D46%26pos2.y%3D62%26pos3.x%3D78%26pos3.y%3D40%26pos4.x%3D88%26pos4.y%3D6%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D&width=412&height=915&dpi=96&waitMs=5000&touch=1&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-android-gradient) **グラデーション**

::: note スマートフォンにWebGPUが必要です
WebGPUは、新しめのスマートフォンが備えるグラフィックス機能です。私たちが試したAndroid 11のスマートフォンにはWebGPUがありませんでした。Android 12以降のスマートフォンでは、まだ確認していません。

ChromeでLollyが起動しないときは、APKをインストールしてください。APKは、WebGPUなしで動く少し前のバージョンです。
:::

<!--i:eti-checklist-->
## できること

::: cards
- <!--i:eti-upload--> **Lollyに共有** ほかのアプリから画像をLollyに共有できます。
- <!--i:eti-lolly--> **アイコンを長押し** QRコードやバッチをすぐに始められます。
- <!--i:eti-download--> **オフライン** [オフラインで利用可能](/#/settings?focus=offline-section)でツールを保存します。
:::

<!--i:eti-sparkles-->
## 今すぐ試す

::: try foyer-sign dawn-gradient brisbane-map
:::

<!--i:eti-crop-->
## ジェスチャー

| したいこと | 操作 |
|---|---|
| コントロールの高さを変える | 下にあるつまみをドラッグします。 |
| ズームする | キャンバスをピンチします。 |
| Lolly Designで項目のサイズや角度を変える | 選んだ項目の上で2本の指を使います。 |
| Lolly Designでキャンバスを移動する | 項目の外側で2本の指を使います。 |

<!--i:eti-info-->
## 知っておきたいこと

- APK版には折りたたみスマートフォン用のレイアウトがなく、自動では更新されません。
- APKをインストールするには、ファイルを開き、ブラウザにアプリのインストールを許可します。先に[ファイルを確認](/info/install.html#check-a-download)できます。
- 折りたたみ用のレイアウトは、パソコンのブラウザで確認しました。折りたたみスマートフォンの実機では、まだ確認していません。

2026年12月30日に内容を確認しました。
