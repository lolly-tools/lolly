# デザインを読み込む

[Lolly Design](/info/design.html) で **Lolly メニュー** を開き、**Import a design** を選びます。**Import as** で読み込み方法を選んでからファイルを指定します。処理は端末内で行われます。

- **Replace the board** は現在のボードを 1 ページで置き換えます。複数ページの PDF やスライドではページを選べます。
- **As artboards** は各ページを編集可能なアートボードにします。
- **As timed scenes** は各フレームをタイムライン上のシーンにします。長さを調整したりナレーションを加えたりできます。

![Lolly メニューからデザインを読み込む](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<a id="what-comes-in-from-each-app"></a>

## インポートできるもの

| ファイル | 内容 |
|---|---|
| **`.fig`** | ネイティブの Figma ファイル（File → Save local copy）。ブラウザ内だけで完全にデコードされます - Figma アカウントもプラグインも API キーも不要です。 |
| **`.penpot` / `.zip`** | Penpot のエクスポート（標準のエクスポートバンドル）。 |
| **`.ai` / `.pdf`** | Illustrator のファイル（既定の *PDF互換* オプションで保存したもの）、または任意の PDF。ベクターの塗り、テキスト、画像はページから直接読み取られます。 |
| **`.idml` / `.indd` / `.indt`** | InDesign。ネイティブ文書とテンプレートは端末内で IDML に変換されます（プレビュー機能）。 |
| **`.psd` / `.psb`** | Photoshop。テキスト、図形、パスは編集でき、残りのレイヤーは画像になります。 |
| **`.af` / `.afdesign` / `.afphoto` / `.afpub` / `.aftemplate`** | Affinity。レイヤーが読めない場合はプレビュー画像だけが開くことがあります。 |
| **`.dxf` / `.pptx` / `.json`** | CAD 図面、PowerPoint スライド、Bannerbear V5 の画像テンプレート。 |
| **`.xml` / `.edl` / `.otio` / `.fcpxml`** | **Replace the board** を選ぶとクリップが Sequence で開きます。 |
| **`.svg`** | あらゆる SVG - Figma や Penpot の SVG エクスポート、または手書きのマークアップ。*ヒント: Figma の SVG から編集可能なテキストを得るには、Figma のエクスポートダイアログで「Outline text」のチェックを外してください。* |

### 各アプリの対応

- **Figma** - ネイティブの `.fig` には *File → Save local copy*、またはフレームを SVG としてエクスポートします。（見出しを再入力可能な状態に保つには、SVG エクスポート時に *Outline text* のチェックを外してください。）
- **Penpot** - 標準の `.penpot` エクスポート、または任意の SVG エクスポート。**ブランドトークン**が双方向で行き来する場所でもあります - 詳しくは後述します。
- **Illustrator** - ネイティブの `.ai`（既定の PDF互換設定のまま）または `.pdf` はそのまま直接開けます。SVG への変換は不要です。
- **InDesign** のプレビュー機能では間隔、スタイル、効果が変わる場合があります。読み込みレポートを確認し、元のファイルと比較してください。

## レイヤーはどうなるか

インポーターはデザインのレイヤーをフリーキャンバスのボックスモデルへマッピングし、編集可能な状態をできる限り保ちます：

- **テキストはテキストのまま。** 文字のフレームは本物のテキストボックスになります - 内容、サイズ、配置、太さ、行の高さ、そして文字単位の色までそのまま引き継がれるので、見出しは塗り直すのではなく打ち直せます。
- **図形は図形のまま。** 長方形、角丸長方形、楕円、ピル形状は、塗り、不透明度、回転、角丸半径を保持したネイティブの図形ボックスになります。
- **画像は抽出されます。** ビットマップは **My images**（お使いのデバイス上のライブラリ）に格納され、画像ボックスとして配置されます。
- **複雑なベクターアートは忠実にフラット化されます。** Lolly のボックスモデルでは表現できないパス、グラデーション、その他の塗りは、鮮明な単体の SVG 画像ボックスへ焼き込まれます。編集可能性は失われても、見た目の結果は保たれます。
- **結果を確認します。** 特に PDF の文字切れ、フォント、CMYK カラーを確認してください。

## フォントと色

不足しているフォントは現在のデザインシステムの書体に置き換わります。通知を確認し、必要なら **Add brand fonts** でフォントを追加します。カラーピッカーで配色を合わせます。

## レンダリング

インポートされたデザインは、ネイティブのデザインとまったく同じように書き出せます - **SVG、PDF、PNG、JPG、WebP** を同じ決定論的パイプラインで生成し、正確なページサイズと物理単位、ベクター出力ではアウトライン化されたタイプ、刻印可能なすべてのフォーマットに [Content Credentials](/info/exporting.html) が付与されます。デザインの新しい住まいはその URL になるため、一度限りの Figma ファイルが、再現可能でパラメータによってアドレス指定できるアセットに変わります。

## 一度限りのデザインをテンプレートへ

ここから、インポートは単なる変換ではなく*オーサリング*になります。インポートされたレイアウトは通常の [Design](/info/using.html) セッションであるため、ネイティブなセッションにできることをすべて引き継ぎます：

- **誰でも再利用できるテンプレートになります。** 保存すれば、そのレイアウトは1つの URL として存在するようになります。Lolly を使える人なら誰でもその URL を開き、文言を変更し、画像を差し替えて、自分自身のバージョンをレンダリングできます - デザインアプリもデザインスキルも不要で、作者がロックした部分はロックされたままです。アートボードをインポートした人がその作者となり、それ以外の人は空欄を埋めるだけです。
- **ツールと組み合わせられます。** どのボックスも、別の Lolly ツールをライブなアセットとして保持できます - 自身の QR コードを描画するバッジ、ライブチャートを載せたカード、アセットピッカー経由で差し込まれた別のレンダリングなど。これらはライブのままで、読み込みのたびに再描画されます。平坦化された画像になることは決してありません。そのため、インポートされたポスターは、元のファイルには決してできなかった、生成された常に最新のコンテンツを載せられます。
- **通常のセッションと同じようにスケールします。** [バッチグリッド](/info/exporting.html)（スプレッドシートの1行につき1つの完成アセット）から駆動したり、[Projects フォルダー](/info/using.html) に保管したり、フォルダー全体を1つの zip としてレンダリングしたりできます。1つのインポートされたデザインが、一貫性のあるバリエーションの一群に変わります。

*完全に宣言的な*ツール - サイドバーの入力項目、ハードコードされた制約など、そのすべて - を作るには、依然として `tool.json` を手で書く必要があります（[Authoring Tools](/info/authoring-tools.html) を参照）。インポートが得意なのは、素早く視覚的にこなせる残り90% の部分です - マニフェストを書くことなく、統制され、共有可能で、ツールを埋め込めるレイアウトを作れます。

## ブランド自体を双方向でやり取りする

![The Brand Studio's import card - a Penpot export, a DTCG or Tokens Studio file, or a plain SVG all come in through the same door](/t/url-shot?url=%2F%23%2Fstart%3Fsource%3Dfile&width=1440&height=900&dpi=192&waitMs=1600&css=.start-import-modal%20.modal-msg%2C.start-import-modal%20.modal-title%7Bdisplay%3Anone%7D&cropSelector=.start-import-drop&walker=1&format=svg&dark=1&filename=bs-brand-import-formats)

インポートは一方向の流れですが、**ブランドのプリミティブは双方向に行き来します**。Lolly の色は [DTCG デザイントークン](/info/design-tokens.html) - Penpot がネイティブにインポート・エクスポートし、Tokens Studio が Figma に持ち込むのと同じフォーマット - であるため、Figma や Penpot で*デザインに使う*パレットと、Lolly が適用するパレットは、手作業で同期させる2つのリストではなく、1つのドキュメントです。

## 制限と安全性

- インポートされた SVG は信頼できないものとして扱われます。スクリプト、イベントハンドラー、foreign object はパース**前**に取り除かれ、ディスクにフラット化されたものは取り込み時にもう一度サニタイズされます。何も実行されず、何もデバイスの外へ出ません。
- SVG は最大 2,000 要素まで読み込めます。超えると警告が表示されます。Lolly Design の文書は最大 20,000 レイヤー、256 ページです。

[対応形式の一覧](/info/formats.html)をご覧ください。
