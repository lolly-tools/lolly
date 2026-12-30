# デザインをインポート

Figma、Penpot、Illustrator、InDesign、Photoshop、AffinityのファイルをLolly Designで開き、テキスト、図形、画像を編集できます。ファイルはデバイス上で読み取られ、アップロードはされません。

::: steps
- <!--i:eti-lolly--> **インポーターを開く** [Lolly Design](/#/tool/design)で**Lollyメニュー**を開き、**デザインをインポート**を選びます。
- <!--i:eti-layers--> **取り込み方を選ぶ** **インポート形式**で、ボードの置き換え、アートボードの追加、動画の作成から選びます。
- <!--i:eti-upload--> **ファイルを選ぶ** レイヤーがそれぞれ、編集できるボックスになります。
- <!--i:eti-eye--> **比べる** フォントと色を元のファイルと見比べます。
:::

![Lolly Design。キャンバスにポスター、ツールレールの上端にLollyメニューがある](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## ファイルの取り込み方を選ぶ

| インポート形式 | できるもの |
|---|---|
| **ボードを置き換え** | ファイルと同じサイズの1ページ。長いPDFやデッキでは、どのページかを尋ねます。 |
| **アートボードとして** | すべてのページやスライドが、アートボードになります |
| **タイム付きシーンとして** | すべてのページが、タイムライン上のシーンになります |

<!--i:eti-image-upload-->
## アプリごとに取り込めるもの

| アプリ | ファイル | 取り込めるもの |
|---|---|---|
| **Figma** | *File → Save local copy*で保存した`.fig` | 編集できるレイヤー。Figmaのアカウントもプラグインも不要です |
| **Penpot** | `.penpot`または`.zip` | ボード、レイヤー、ページ、グループ。`.penpot`ファイルでは[レイアウト](#penpot-layouts-kept-or-fixed)も残ります。 |
| **Illustrator** | *PDF-compatible*で保存した`.ai`、または`.pdf` | ベクターアート、テキスト、画像 |
| **InDesign** | `.idml`。`.indd`と`.indt`は[プレビュー](#indesign-files)として | すべての見開きと、その余白 |
| **Photoshop** | `.psd`または`.psb` | テキスト、図形、パス。[ほかのレイヤー](#photoshop-files)は画像になります。 |
| **Affinity** | `.af`、`.afdesign`、`.afphoto`、`.afpub`、`.aftemplate` | [アートボード、図形、テキスト、画像](#affinity-files) |
| **PowerPoint** | `.pptx` | 1枚のスライド、またはすべて。見た目も変えるには[デッキをリブランド](/info/rebrand.html)します。 |
| **AutoCADなどのCADアプリ** | `.dxf` | [線、曲線、テキスト](#dxf-drawings-and-floor-plans)をグループごとに |
| **そのほかのデザインアプリ** | `.svg` | 図形、テキスト、画像。Figmaでは、書き出す前に*Outline text*のチェックを外します。 |

::: details Premiere、Final Cut、Bannerbearのファイル
- **Premiere**とFinal Cut Pro 7: `.xml`ファイル、またはLollyのXMLとメディアのZIP。[Premiere XMLのやり取り](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL、OpenTimelineIO、Final Cut Pro X**: `.edl`、`.otio`、`.fcpxml`ファイル(1.8から1.11)。[EDL、OpenTimelineIO、FCPXMLのやり取り](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: V5の画像テンプレートを`.json`で。[Bannerbearのテンプレート](#bannerbear-templates)

タイムラインのファイルでは**ボードを置き換え**を選びます。クリップがタイムラインに開き、適用されなかったものはインポートレポートに並びます。Lollyで開けるそのほかのファイルは、すべて[形式](/info/formats.html#bringing-files-in)にあります。
:::

手元にファイルがなければ、次のデザインを開いてみてください。

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## レイヤーの扱い

- **テキスト**は、サイズ、太さ、行揃え、色を保ったテキストのままです。
- **長方形、円、ピル形**は、塗り、不透明度、回転を保った図形のままです。
- **画像**は、デバイスの**自分の画像**に入ります。
- グラデーションやブレンドを使った**複雑なアート**は、見た目を保った画像になります。

共有する前に、結果を元のファイルと見比べてください。途切れたテキスト、足りないフォント、CMYKの色は、違って見えることがあります。

<!--i:eti-palette-->
## フォントと色をデザインシステムに合わせる

手元にないフォントは、デザインシステムのフォントに置き換わります。変更点は通知に一覧で表示され、**ブランドフォントを追加**ボタンもあります。会社のフォントを保つには、インポートの前に[Lolly Design System Setup](/info/brand-studio.html)の**タイプ**ルームでフォントを追加してください。取り込んだ色は、パレットから別の色を選ぶまで変わりません。

<!--i:eti-info-->
## アプリごとの注意点

::: details Penpotのレイアウト: 保持か固定か
`.penpot`ファイルでは、フレックスとグリッドのレイアウト、入れ子のグループ、名前付きのページ、不透明度、描画モードが残ります。コントロールは[Lolly Designのレイアウト](/info/design-layout.html)で説明しています。マスク、影、ぼかしのあるグループは、見た目を保てる場合は画像になり、対応していない組み合わせではエラーが表示されます。

Penpotの以前のZIP書き出しでは、各ページがSVGなので、すべてのレイヤーの位置が固定されます。インポート後のメッセージに、固定されたレイアウトの数が表示されます。SVGで書き出した1つのボードも同じように取り込まれますが、メッセージは出ません。
:::

::: details InDesignファイル
**`.indd`と`.indt`のインポートはプレビュー段階です。** 間隔、スタイル、効果がInDesignと異なることがあり、警告はインポートレポートに並びます。結果が重要な場合は、InDesignから`.idml`ファイルを書き出し(*File → Export → InDesign Markup*)、それをインポートしてください。

Lollyは、InDesignを使わずにデバイス上でファイルを変換します。InDesign 2.0以降のファイルを開けます。上限は、アプリでは100 MB、ターミナルでは128 MBです。変換は途中で中止できます。

- **保たれるもの:** 段落スタイルと文字スタイル、マスターページの要素、表、リスト、塗り、線、角丸、不透明度、描画モード。
- **近い形になるもの:** 両端揃えのテキストは左揃えになります。複数のサイズやフォントを使うフレームでは、いちばん多く使われているものになります。グラデーションは最初の色になります。複数のフレームに流れるテキストは、すべて最初のフレームに入ります。結合したセルの内側の罫線は消え、角丸以外の角の形は角丸で描かれます。
- **除外されるもの:** 段落前後のアキ、インデント、オールキャップス、スモールキャップス、上付き、下付き、水平比率、歪み、テキストの回り込み、影などの効果、フレーム内の垂直方向の揃え、表スタイル、テキストに固定したオブジェクト。レポートに、それぞれの件数が表示されます。
- **写真がない場合:** ナビゲーターで名前を選び、インスペクターで**画像を設定**を選んで、元の写真をアップロードします。

ターミナルでは、`lolly adobe indd document.indd --output=document.idml`でファイルを変換し、`lolly adobe idml document.indd`ですべての見開きを一覧表示します。この変換機能は、サンプルファイルをもとに作られています。[出典と注意点](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshopファイル
Lollyは、8、16、32ビットのRGB、グレースケール、CMYK、Labのドキュメントを開き、8ビットで表示します。Lollyが読み取れないテキスト、効果、スマートオブジェクトは、画像か近い形になります。Photoshopとの一致は検証していないため、結果を見比べてください。

ターミナルでは、ファイルの検査、元のままのコピーの保存、Lolly Designドキュメントの作成ができます。

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

最後のコマンドは、画像レイヤーをそれぞれPNGとして`media`に書き出します。そのため、`lolly package design.json --asset-dir=media`で`.lolly`ファイルを作れます。[Lolly Darkroom](/info/darkroom.html)でも、色を整えるためにPhotoshopとGIMPのレイヤーを開けます。
:::

::: details Affinityファイル
Affinity 1、2、3のファイルを、Affinityなしでデバイス上で開けます。

- **保たれるもの:** アートボード(またはページ)、グループとその名前、不透明度、一般的な描画モード、長方形、点を編集できる曲線、単色とグラデーションの塗り、線、ドロップシャドウ、テキストスタイル、表、画像。
- **除外されるか、近い形になるもの:** ベベル、ぼかし、光彩などの効果、調整、ライブフィルター、マスク、マスターページ、曲線の内側や外側の線、CMYK画像のカラープロファイル。インポートレポートに、それぞれの件数が表示されます。
- **テキスト**は組み直されるため、改行の位置が変わることがあります。足りないフォントは、いちばん近いものに変わります。

Affinityはファイル形式を公開していません。この読み取り機能は、公開されている説明をもとにAIの支援を受けて書かれ、Affinityでの確認は行っていません。レイヤーを読み取れない場合、ファイルは注記付きの1枚の画像として開きます。結果が重要な場合は、AffinityからSVGかPDFを書き出してください。

ファイルの上限は96 MB、デコード後で3,200万ピクセルです。アセットライブラリ、ブラシ、スタイルは開けません。ターミナルでは、`lolly affinity file.afdesign`で詳細を表示し、`--preview=preview.png`でプレビュー、`--output=design.json`でレイヤーを書き出します。[出典と来歴](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXFの図面と間取り図
AutoCAD R12から2018までで保存したASCIIとバイナリのファイルを開けます。DXFのレイヤーはそれぞれグループになり、テキストはそれぞれテキストボックスになります。図面は、長辺が約2,400ピクセルになるように縮尺が変わります。実際の縮尺は、インポートレポートに「1ピクセルはN mm」という形で示されます。単位のないファイルは、ミリメートルとして読み取ります。

- **除外され、レポートに件数が出るもの:** 外部参照(XREF)、ペーパー空間のレイアウト、ビューポート、オフまたはフリーズ状態のレイヤー、ハッチング、ソリッド、引出線、画像。外部参照は、そのファイルを別に開いてください。
- **フォント:** LollyはSHXフォントを描けないため、そのテキストには既定のフォントを使います。
- **制限:** 32 MB、グループコード200万個、エンティティ250,000個、ブロック10,000個、Lolly Designのレイヤー2,000個。ブロックは8階層まで展開します。

ターミナルでは、`lolly dxf plan.dxf`でレポートを表示します。`--output=plan.svg`でプレビュー、`--output=plan.json`でボックスを書き出し、`--layers=WALLS,DOORS`で指定したレイヤーだけを残します。
:::

::: details Bannerbearのテンプレート
V5テンプレートのJSONをダウンロードするか、[`lw render-api inventory`](/info/work-move-from-render-api.html)でそれぞれのコピーを保存します。そのファイルをここで開くか、`lolly import template.json`を実行します。

- **保たれるもの:** テキスト、長方形、円、画像枠と、その位置、サイズ、回転、不透明度。レイヤー名がIDになるため、以前のリクエストでも同じ名前を使えます。
- **近い形になるもの:** SVGの図形は、アートを入れられる単純なボックスになります。
- **一覧に出るだけで除外されるもの:** 画像とフォントは一覧に表示され、ダウンロードはされません。QRコード、バーコード、評価、Lottie、音声の波形、動く背景、グループ、非表示のレイヤー、ボックスが固定されていないレイヤーは除外されます。

このインポートは、Bannerbearの公開ドキュメントをもとに作られたもので、実際のアカウントでは動作を確認していません。結果をテンプレートのプレビューと見比べてください。Bannerbear V2とPlacidで得られるのはフィールド名とプレビューだけなので、テンプレートは見ながら作り直してください。
:::

<!--i:eti-film-->
## 動画にする

**タイム付きシーンとして**を選ぶか、ファイルをギャラリーにドロップして**フレームから動画を作成**を選びます。フレーム、ボード、ページがそれぞれ、順番にクリップになります。クリップをトリミングし、音楽やボイスオーバーを加えて、MP4、WebM、GIF、APNGで書き出します。[シーケンスエディター](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## 次のステップ

- [ルール付きでデザインを共有する](/info/create-a-tool.html): ほかの人が言葉や画像を変えられるようにする。
- [動きを付ける](/info/animating.html#choreograph-one-click-a-whole-motion-arc): 取り込んだページのレイヤーをアニメーションにする。
- [多くのバージョンを作る](/info/batch.html#make-many-versions-of-one-design): スプレッドシートの1行ごとに完成ファイルを1つ作る。
- [ファイルを書き出す](/info/exporting.html#word-opendocument-and-indesign): 印刷、Web、InDesign IDML。
- [デザイントークン](/info/design-tokens.html): PenpotやTokens Studioから色を取り込む。

<!--i:eti-shield-check-->
## 制限と安全性

- ファイルの上限は100 MB、Lolly Designドキュメントの上限は20,000レイヤーと256ページです。
- SVGアートは2,000要素までです。Lollyが警告を表示し、残りを除外します。
- Lollyは、すべてのSVGからスクリプト、イベントハンドラー、外部オブジェクトを取り除きます。ファイル内のコードが実行されることはありません。
