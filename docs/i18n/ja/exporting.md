# ファイルを書き出す

**エクスポート**を押し、形式を選んで**ダウンロード**を押します。ファイルはデバイス上で作られます。

![Beachカラーウェイで描いたブリスベンの市街地図のポスター。横のエクスポートパネルに、ファイル名、形式、サイズ、カラーウェイの記録がある](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## 4つのステップで書き出す

::: steps
- <!--i:eti-upload--> **エクスポートを押す** **エクスポート | 保存**のボタンの左半分です。スマートフォンでは**エクスポート**ボタンです。
- <!--i:eti-file--> **[形式を選ぶ](#pick-a-format)** ファイル名の横にメニューがあります。
- <!--i:eti-crop--> **[サイズを設定する](#size-and-print-units)** 画面にはピクセル、印刷にはミリメートルを使います。
- <!--i:eti-download--> **ダウンロードを押す** その後、ダウンロードフォルダで[ファイルを見つけます](/info/find-your-work.html#find-a-file-you-downloaded)。
:::

次のどれかを開いて、書き出してみてください。

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## 形式を選ぶ

| 用途 | 選ぶ形式 |
|---|---|
| 画面、メッセージ、スライド | **PNG** |
| ページもの、印刷するもの | **PDF** |
| どのサイズでもくっきり見せたいロゴ | **SVG** |

::: figure exporting-format-chooser
用途ごとの形式。
:::

::: details すべての形式と用途
- **PNG**、**JPG**: どのアプリでも使える画像。JPGのほうがファイルは小さく、PNGは画質が落ちません
- **WebP**、**AVIF**: Webサイト向けの、より小さな画像
- **SVG**: どのサイズでも使えるロゴや図。SVGで描けない効果は画像として入ります
- **EMF**: PowerPoint、Word、Google図形描画向けの図。テキストを編集できます
- **EPS**、**EPS (CMYK)**: Illustratorや印刷会社向けの図
- **DXF**: レーザーカッター、カッティングプロッター、CNC加工機用のカット線
- **PDF**: 実寸で印刷できるページ
- **Print PDF**、**Print TIFF**: 印刷機向けのCMYKファイル
- **PowerPoint**、**Word**、**OpenDocument**: 編集できるスライドと文書
- **Penpot**、**InDesign IDML (static subset)**: PenpotやInDesignで開けるレイアウト
- **MP4**、**WebM**: 動画
- **GIF**、**APNG**、**アニメーションWebP**: 音のない動く画像
- **アニメーションSVG**: どのサイズでもループする動く図(Lottie Ad)
- **dotLottie**、**Premiere XML + media**: LottieのツールやPremiere向けの、Lolly Designのタイムライン
- **MP3**、**WAV**、**M4A**、**Opus**: 画像のない音声
- **SRT**、**VTT**: 動画プレーヤー用の字幕
- **TTML**、**SCC**: [放送用の字幕](#broadcast-captions)
- **HTML**: メール、メール署名、Webページ、ブラウザで再生するアニメーション
- **MD**、**TXT**: プレーンテキスト
- **ICS**、**VCF**: カレンダーの予定、連絡先カード
- **CSV**、**JSON**: 再利用するデータ
- **SCORM (LMS)**: [研修コース](#scorm-course-packages)
- **ICO**: 複数のサイズが入ったファビコンやアプリのアイコン
- **ZIP**: [画像付きのメール](/info/create/email.html)など、複数のファイルをまとめたもの

[Lollyで開ける形式と作れる形式](/info/formats.html)に、それぞれのカードがあります。
:::

::: details ほかの言語のテキスト
デザインシステムのフォントにその文字があれば、SVGとPDFではアウトラインで描かれます。どのフォントにもないときは、Lollyが[フォールバックフォント](/info/fallback-fonts.html)を使い、どれを使ったかをエクスポートパネルに表示します。

どのフォントにもない文字は、PDF、EPS、WMFでは画像になり、選択も検索もできません。SVGではテキストのまま残ります。該当する文字の種類は、エクスポートパネルに一覧で表示されます。ベクターのテキストとして残すには、その文字を含むフォントを追加してください。
:::

::: details デザインの中のツール
Lolly Designの画像ボックスには、チャートなど別のツールを表示できます。チャートは、SVGとPDFではベクターのまま、PNG、JPG、WebPではピクセルになります。HTML、Markdown、TXTのファイルでは、埋め込んだツールは除外されます。
:::

### 透明度

エクスポートパネルで**Transparent background**にチェックを入れます。PNG、WebP、AVIF、SVG、APNG、アニメーションWebPでは透過が残り、GIFでは縁がぼかしなしの透過になります。JPGとPDFには必ず背景が付きます。

<!--i:eti-crop-->
## サイズと印刷の単位

幅、高さ、単位を設定します。`mm`、`cm`、`in`、`pt`、`pc`では**DPI**も設定でき、最初は300です。次の例はA4のページです。

![寸法を210×297 mmにした行。物理単位を選んだため、DPI欄が表示されている](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

もっと細かい画像にするには、幅と高さを大きくするか、DPIを上げます。

::: details 印刷サイズに対する各形式の動作
- **PDF:** ちょうどそのサイズのページになります。
- **PNG、JPG、WebP、TIFF:** 設定したDPIでそのサイズになるピクセル数になり、解像度がファイルに記録されます。
- **SVG:** 印刷の単位と、ピクセルのviewBoxを使います。

サイズの欄がないツールは、ツール自身のピクセルサイズで書き出します。
:::

<!--i:eti-stamp-->
## 印刷

オフィスのプリンターには**PDF**、印刷会社にはCMYKの**Print PDF**を使います。**Marks & bleed**にチェックを入れると、裁ち落とし、トンボ、カラーバーが付きます。裁ち落としはミリメートルで設定します。

::: details 印刷用プロファイル、黒インキ、トンボ
**プロファイル**で、印刷の規格を決めます。既定は**Coated FOGRA39**で、同じメニューにFOGRA51、SWOP、GRACoLがあります。デザインシステムの色に独自のインキ値があれば、その値を保ちます。ほかの色は、LollyのFOGRA39プロファイルで変換されます。**Embed**の行を選ぶと、自分のプロファイルで変換されます。FOGRA51、SWOP、GRACoLでは標準の変換を使います。

グレーと黒は黒版だけで印刷されるため、小さな文字もきれいに仕上がります。黒い文字は下の色に重ねて刷られるので、印刷で版が少しずれても白い隙間が出ません。

**Print TIFF**は、TIFFを求める印刷会社向けのCMYKのピクセル画像です。Print TIFFと**EPS (CMYK)**は、同じ印刷用プロファイルを使います。

**スタンプの詳細**は、日付、ツール、名前を余白に印刷します。アラビア語や中国語のように、余白のフォントにない文字の名前は、画像として描かれます。
:::

::: details 複数ページのPDFとノートの配布資料
Bookletなどのツールは、表紙、内容に必要な数のページ、裏表紙のあるPDFを、A4、USレター、A5で作ります。これらのファイルはRGBで、トンボや裁ち落としは付きません。Lolly Designでは、**ノート配布資料**にチェックを入れると、スライドごとにスピーカーノート付きの縦長のページができます。
:::

::: details 特色インキをプロセスカラーで
デザインシステムでは、色にPantoneやHLCなどの特色インキを割り当てられます。**Print PDF**では、その色が専用の版で印刷されます。Lolly Demoでは、Sugar、Daylight、Voidを除くすべての色に特色インキがあります。

4色のファイルにするには、**プロファイル**カードの**特色インキをプロセスカラーで印刷**にチェックを入れます。特色インキは、デザインシステムのCMYK値を使って、シアン、マゼンタ、イエロー、ブラックで印刷されます。CMYK値のない色は、印刷用プロファイルで変換されます。最初はオフです。表示されるのは**Print PDF**を選び、デザインシステムに特色インキがある場合だけです。

箔、浮き出し、スポットニス、型抜きなどの加工は、チェックを入れても専用の版のままです。

**Print TIFF**と**EPS (CMYK)**には特色の版がないため、すべてのインキがプロセスカラーになります。加工はこれらのファイルで黒い形として印刷され、**書き出す前に**カードがエラーを報告します。

リンクでは`_spots=process`、コマンドラインでは`--spots=process`を使います。[_spotsの詳細](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details アートから加工の版を作る
**加工**カードは、箔、スポットUV、浮き出し、空押し、ソフトタッチの版を**Print PDF**に加えます。加工を選び、アート全体、明るい部分、暗い部分、1つの色のどれかを選びます。**しきい値**は、版が始まる明るさを0(黒)から100(白)までで設定します。1つの色を選んだ場合は、しきい値を上げるほど、近い色が多く含まれます。

アートはそのまま印刷され、加工の版がその上に重なります。版を使えない印刷会社には、その場所が黒のベタに見えます。版は裁ち落としまで広がり、アートの透けた部分は除きます。アートに当てはまる部分がないときは、ファイルに加工の版が入りません。

カードの最初の設定は**なし**です。デザインシステムで色を加工として指定することもでき、1つのファイルに両方を入れられます。Finish Previewツールを使うと、印刷を注文する前に、画像の上で加工の見え方を確かめられます。

リンクでは`_finish=foil:dark:50`を使います。すべてのオプションは[印刷用の出力](/info/url-export.html#print-ready-output)にあります。
:::

::: details 書き出しの前後の確認
**書き出す前に**は、パネルの下にあるカードです。サイズと裁ち落とし、インキ総量、版の数、ページ数が表示されます。書き出しを止めることはありません。Lolly Designではいつもカードが表示され、[独自の確認項目](/info/design.html#before-you-export)もあります。印刷の確認を使うには、**設定 → 追加オプション**で**印刷プリフライト**をオンにします。最初はオフですが、Lolly Workのデプロイではメンバー向けにオンにできます。

**After you export**では、Lollyが完成したファイルを読み取り、形式、サイズ、長さ、透過、CMYK、HDR、Content Credentials、パスワードを、選んだ内容と比べます。違いはパネルに1つずつ表示されます。コマンドラインでは、[`--export-report`](/info/cli-rendering.html)で一覧全体を書き出せます。

`lolly preflight`を使うと、ターミナルで[版の数を数え、印刷ジョブを確認](/info/cli-automation.html#preflight-an-export-lolly-preflight)できます。
:::

::: details コマンドラインでのPDFアクセシビリティ確認
PDFの場合、`--export-report`は32のアクセシビリティ項目も一覧にします。結果は、合格、不合格、対象外、人による確認が必要、のどれかです。読み上げ順、色のコントラスト、点滅、スクリプト、時間制限、繰り返しのリンクの6項目は、必ず人が確認する必要があります。

この一覧は、PDFがPDF/UAに適合することや、支援技術で使えることを示すものではありません。スクリーンリーダーで試してください。パスワードが必要なファイルは、未確認として表示されます。受け取ったPDFを確認するには、[Lolly Verify](/#/verify)にファイルをドロップします。
:::

::: details 料金表から費用を計算する
費用のカードは、印刷会社から受け取ったJSONの価格表である**料金表**を使い、印刷ジョブの価格を計算します。アプリに料金表を読み込むボタンはありません。デプロイのカタログか、自分でホストする人がオンにする任意の拡張から提供されます。料金表がなければ、価格は表示されません。コマンドラインでは`--rate-card=<file.json>`を使います。

各行は、`4 plate × €35.00`のように、印刷会社の単価にLollyが数えた数量を掛けたものです。合計には、単価の提供元と日付が付きます。

- 価格のない行があると、**合計は表示されません**。
- 数量が最大値の場合、小計には**up to**と表示されます。
- 料金の期限が切れた後は、**それでもこの料金を使用**を押すまで、数量だけが表示されます。
- **リンク**を開いた場合、価格はそのデバイスで表示を求めるまで隠れています。

このカードはファイルには含まれません。正式な見積もりを出せるのは印刷会社だけです。
:::

<!--i:eti-pen-->
## 他のアプリで編集を続けられるファイル

### PowerPoint (PPTX)

Lolly Design、Lolly Chart、Lolly Doc Studio、AgendaなどのツールはPowerPointで書き出せます。1ページが1枚のスライドになります。受け取った人は、テキストと図形を編集し、画像を取り出せます。

![PowerPointを選んだ書き出しパネル: 各ページが1スライドになり、テキストと図形は編集可能なまま残る](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details PowerPointで編集できるもの
- **テキスト**は、フォント、サイズ、色、太さ、行揃えが同じテキストボックスになります。
- **ロゴとアイコン**はSVG画像です。編集するには、PowerPointで**図形に変換**を選びます。
- **画像**は、元の解像度のまま別々に入ります。切り抜いた画像には、隠れた部分も残ります。フィルターやブレンドは、画像の一部になります。
- **背景、枠線、罫線**は図形になります。Lolly Designの円、楕円、ピル形は図形のままです。

レイアウトは近い形になります。複雑なフィルターやマスクは画像になります。すべてのスライドが、最初のページのサイズになります。

デッキをLollyに取り込むには、[デッキをリブランド](/info/rebrand.html)か[デザインをインポート](/info/design-import.html)をご覧ください。
:::

::: details Penpot
SVGを書き出せるツールのほとんどは、**Penpot**ファイル(`.penpot`)も書き出せます。Penpotでプロジェクトを選び、**インポート**を選びます。PenpotをLollyに接続している場合は、**Penpotに送信**を押すとインポートまで済みます。

- テキスト、図形、パス、グラデーション、画像は編集できます。
- デザインシステムの色やフォントは、リンクされたトークンになります。トークンを変えると、それを使うすべての図形が変わります。
- デザイン全体が、アセットパネルのコンポーネントになります。
- 複雑なイラストや動くキャンバスは、画像になります。

Lolly Designのフレームは、それぞれボードになります。デザインシステムの色、タイポグラフィ、トークンも入ります。変更したトークンを戻すには、[Lolly Design System Setup](/info/brand-studio.html)でファイルをインポートします。
:::

::: details Word、OpenDocument、InDesign
**Lolly Doc Studio**は、編集できる段落と見出しを持つ**Word**(DOCX)と**OpenDocument**(ODT)を書き出します。Wordファイルには、デザインシステムのフォントと文字色、選んだページサイズが使われます。

**Lolly Design**は、**InDesign IDML (static subset)**を書き出します。テキスト、長方形、楕円、PNGかJPEGの画像が入り、アートボードごとに見開きが1つできます。InDesignでは、画像のリンク、フォント、テキストの回り込みを確認してください。効果、アニメーション、組版済みのストーリー、対応していない図形があると書き出しは止まり、レポートに一覧で表示されます。完成したアートにはPDFを送ってください。
:::

::: details タイムライン: dotLottieとPremiere
Lolly Designのタイムラインから、**dotLottie**でLottieのツールで編集できるアニメーションを作れます。ファイルに残るものは[Lottieアニメーション](/info/sequence-editor.html#lottie-animations)に一覧があります。**Premiere XML + media**は、Premiere向けにクリップと元のメディアをまとめます。[Premiere XMLのやり取り](/info/sequence-editor.html#premiere-xml-exchange)をご覧ください。
:::

::: details SCORM(コースのパッケージ)
**設定 → 追加オプション**で**トレーニングとコース**をオンにします。その後、ツールか、プロジェクトのフォルダや選択範囲で**コースを書き出し**を選びます。Lolly Designでは、**SCORM (LMS)**を選んで**ダウンロード**を押します。

1. 内容と順番を確認します。
2. 素材ごとに、静止ページ、動画、音声、ダウンロードから選び、レッスンの文章と説明を加えます。
3. コースをプレビューします。
4. Webサイト、SCORM 1.2、SCORM 2004 4th Edition、実験的なxAPIから選び、ZIPをダウンロードします。

受講者は、必須のレッスンをそれぞれ確認済みにし、完了を選ぶ必要があります。パッケージの利用にLollyのアカウントは不要です。Webサイト用のZIPはWebホストに置き、LMS用のZIPはそのままインポートして、コースを共有する前に試してください。詳しくは[コースを作る](/info/training-creators.html)で説明しています。
:::

### DXF(カット用ファイル)

レーザーカッター、カッティングプロッター、CNC加工機はDXFを読み取ります。Street Mapのデザインはすべて線でできているので、どの道路もカット線になります。

::: showcase
![クリーム色の背景にインクで描いたパリのStreet Mapのレンダリング。純粋な線画なので、カッターに渡してもすべてのストロークが保たれる](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

7本のカット線で描いたパリ。
:::

::: details DXFファイルに入らないもの
Lolly Asset Export、Diagrams、Growth、Lolly Logo Wall、QRコード、Signage、Street Map、Wordmarkは、AutoCAD R12形式のDXFを、ミリメートル単位の輪郭で書き出します。テキストはアウトラインになります。色は、いちばん近いAutoCAD Color Indexの色になります。この色は、カッターの動作の設定によく使われます。

写真やフィルターのかかった部分にはカット線がないため、書き出しから除かれ、警告が表示されます。画像を残すには、SVGかPDFを使ってください。[フォールバックフォント](/info/fallback-fonts.html)を含むどのフォントにもない文字があると、該当するテキストを示して書き出しが止まります。
:::

<!--i:eti-film-->
## モーションと音声

### 動画

**MP4**か**WebM**を選び、**長さ**を設定します。**開始までの時間**を設定すると、フォントとアニメーションが落ち着くまで少し待ってから録画します。

![アニメーションの書き出しのタイミング設定: Start after、Duration、Shutter angle付きのMotion blur、Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

デッキの場合は、Lolly Designのプレゼンメニューを開き、**スライドを動画としてエクスポート**を選びます。

::: details 画質、コーデック、字幕、音楽
- **画質**には、小さいファイル、バランス、最高画質があります。**詳細**には、**コーデック**、**フレームレート**、**レートモード**、**エンコーダー**があります。
- **モーションブラー**(オフ、下書き品質、標準、高)は、速い動きをぼかします。書き出しは遅くなります。強さは**シャッター角度**で決めます。
- **ライブ録画**は、ブラウザが対応している場合に、画面のプレビューを実時間で録画します。
- **字幕**は、**埋め込みトラック**か、動画の横に置く**サイドカー .vtt + .srt**を加えます。
- **Audio track**は、ループするかクリップと一緒に終わる音楽を加えます。フェードと音量も設定できます。**Duck to**は、クリップに音がある間、音楽を下げます。
- **スライド**は、それぞれの時間だけ再生されます。設定がなければ**長さ**が使われます。スライドの切り替えはディゾルブになります。

ブラウザがMP4とWebMの一方を作れないときは、リンクでそれを求めても、もう一方ができます。長い録画でフレームや長さが失われたときは、エクスポートパネルに違いが表示されます。リンクでは`vq`、`codec`、`fps`、`seconds`、`wait`を使います([URLパラメーター](/info/url-parameters.html#motion-and-timed-documents))。
:::

::: details ブラウザで再生するアニメーション
時間を設定したLolly DesignドキュメントやSnippetから作る**HTML**は、再生、シーク、音のコントロールを備えた1つのファイルです。フォント、画像、音声が中に入っていて、オフラインでも再生できます。シーンのある作品にはメニューも付きます。動画、Lottie、3Dクリップを含むシーケンスは、まだHTMLで書き出せないため、動画として書き出してください。
:::

::: details タイムラインのある作品から静止画を作る
[シーケンス](/info/sequence-editor.html)のタイムラインからの静止画は、再生ヘッドの位置のフレームです。使いたい瞬間に再生ヘッドを動かしてから書き出します。

複数の静止画を作るには、サイズの横の**フレーム**を64までの数に設定します。Lollyがシーケンスを等分し、それぞれの中央を使います。

::: figure exporting-contact-sheet
1つのシーケンスから取り出した4枚のフレーム。
:::

PNG、JPG、WebP、SVGは、`<name>-01.png`、`-02.png`のような名前でZIPに入ります。PDFでは、静止画1枚が1ページになります。リンクでは[`cuts=`](/info/url-export.html#contact-sheets)を使います。
:::

::: details 放送用の字幕
Captionsは**TTML**と**SCC**も書き出します。言葉と時間は、SRTとVTTのファイルと同じです。

- **TTML**は、下中央に1つの領域を持つIMSC1.1 Text Profileです。字幕ごとの色、フォント、位置はありません。
- **SCC**は、チャンネル1のCEA-608ポップオン字幕で、毎秒29.97フレーム、ドロップフレームのタイムコードです。各字幕は32桁で折り返し、最大15行です。CEA-608の文字セットにない文字があると書き出しが止まり、その文字がメッセージに表示されます。間に合わない字幕は、数フレーム遅れて始まります。

ロールアップ字幕とペイントオン字幕は書き出しません。SCCは放送用ツールやハードウェアデコーダーで確認していないため、先にご自身のシステムで試してください。
:::

### アニメーション画像

チャットやメールには**GIF**を選びます。どこでも再生できますが、色数は少なめです。**APNG**と**アニメーションWebP**では、フルカラーと透過を使えます。どれにも音は付きません。

### 音声

Lolly Audiogramは、声を録音するか、追加したクリップを使い、**MP3**、**WAV**、**M4A**、**Opus**で保存します。非圧縮のWAVを、音量を変えず、フェードなしでトリミングした場合、元のサンプルが保たれます。

<!--i:eti-copy-->
## 多数のファイルを一度に扱う

| 手元にあるもの | 使うもの |
|---|---|
| 1行に1ファイル分の情報がある表 | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)で完成ファイルのZIPを作ります |
| プロジェクトに保存した作品 | **選択範囲をレンダリング**か**フォルダをレンダリング** |
| 複数のデザインに加える1つの変更 | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together)で並べて開きます |

::: details 複数ページのツール
Booklet、Print Sheet、Lolly Doc Studio、Lolly Markdown Slidesは、PNG、JPG、WebP、SVGをページごとに1ファイルずつ、ZIPで書き出します。Print Sheetは、設定したDPIで、シート全体と切り取り用のトンボを保ちます。オープンソースの`community`フォルダにあるBattlecardsは、表の1行を1つのPDFの1ページにします。
:::

<!--i:eti-palette-->
## 色とHDR

画面用のファイルはsRGB、印刷用のファイルはCMYKを使います。**HDR**カードを使うと、ブランドの色と白い文字がHDR画面でより明るくなり、暗い部分は暗いままです。最初はオフです。

::: details HDR(明るい色)
カードは、PNG、JPG、AVIF、TIFF、MP4、WebMで表示されます。スライダーは4つあります。**白**(最も明るい点。400から2000ニト)、**Reach**(輝きが及ぶ階調の範囲)、**Dark lift**(`0`で暗部は暗いまま)、**フォーカス**(色の豊かさ)です。

輝きは、Appleのデバイスのプレビュー、クイックルック、Safariか、HDRモニターのChromeで見られます。SDR画面では、普通の見た目になります。

::: warning HDRを取り除くプラットフォームが多くあります
アップロードを保存し直すプラットフォームでは、画像が暗くなったり、白っぽくなったりすることがあります。HDRは、画面やサイトを自分で管理できる場所で使ってください。
:::

リンクでは`hdr=1`か、白、Reach、Dark lift、フォーカスの順に`hdr=1600-60-0-50`と書きます。[コマンドライン](/info/cli.html)では、`--hdr=1`をPNGとJPGで使えます。編集中もHDRの元画像を保つには、[広色域とHDR編集](/info/hdr-editing.html)をご覧ください。各ファイルの中身は[hdrの詳細](/info/url-parameters.html#more-on-hdr)に一覧があります。
:::

::: details カラープロファイル
- **PNGとJPG:** sRGB。プロファイルを埋め込みます。
- **TIFF:** 非圧縮のsRGB。
- **Print PDF:** CMYK。印刷の規格を出力インテントに記録します。
- **Print TIFF:** CMYKのピクセル。印刷の規格をメタデータに記録し、プロファイルは埋め込みません。
- **SVG:** sRGB。
- **EMFとEPS:** デバイスRGB。**EPS (CMYK)**はデバイスCMYK。
- **DXF:** AutoCAD Color Index。

スマートフォンのブラウザはTIFFを表示できないため、どちらのTIFF形式にもパソコンが必要です。

SVG、EPS、DXFでは、テキストがアウトラインになります。EMFでは、**フォントをアウトライン化**にチェックを入れないかぎり、OfficeとGoogle Slidesで編集できるテキストが残ります。ベクターPDFでは、アウトライン化したテキストも検索とコピーができます。リンクで選ぶには[`_text`](/info/url-parameters.html#the-file)を使います。Lollyでの色の扱いは[エンジンの色](/info/colour-engine.html)で説明しています。
:::

::: details PDF/X-4と自分の印刷用プロファイル
PDF/X-4に準拠したPrint PDFを作るには、自分のCMYKプロファイルを読み込み、**プロファイル**カードでその**Embed**の行を選びます。内蔵のFOGRA39プロファイルは色を変換しますが、PDF/X-4が受け付けるものより新しいバージョンのため、埋め込まれません。変換できなかったRGBのアート、**スタンプの詳細**、**強い**パスワードがある場合も、PDF/X-4とは表示されません。詳細は[Print PDFがPDF/X-4と表示される条件](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4)にあります。
:::

<!--i:eti-badge-check-->
## ファイルに記録されるもの

Lollyは、ファイルがどう作られたかを記録に残します。エクスポートパネルで**コンテンツの主張**を開くと、内容を確認し、不要なもののチェックを外せます。

::: figure exporting-what-travels
各記録の既定の設定と、リンクのパラメーター。
:::

::: details 作品のライセンスを選ぶ
**ライセンス**の最初の設定は*なし(すべての権利を留保)*です。CC0 1.0、Public Domain Mark 1.0、クリエイティブ・コモンズ4.0のライセンス(BY、BY-SA、BY-NC、BY-NC-SA、BY-ND、BY-NC-ND)から選べます。ライセンスの名前とリンクが、ファイルのメタデータとContent Credentialに入ります。Lollyが条件を確認したり、守らせたりすることはありません。選んだ内容はドキュメントに保存されます。リンクでは`licence=`を使います。Claimツールには、独自のライセンス欄があります。
:::

::: details 来歴と透かし
**メタデータ。** 形式に欄がある場合、ソフトウェア、ソース、ツール名、クレジット行がファイルに入ります。何もアップロードされません。

**DRAFTスタンプ。** 実験的なツールは、目に見えるスタンプを付けます。付けないようにするには、**Include DRAFT stamp**のチェックを外します。

**Lolly Imprint。** この見えない透かしは、PNG、JPG、JPEG XL、WebP、AVIF、TIFF、BMPと、LollyがPDFやPowerPointのファイルに描く画像で、最初からオンです。自分で用意した画像には決して加えません。再圧縮しても残るため、[Lolly Verify](/#/verify)はコピーも見分けられます。これは手がかりであり、画像の出どころを証明するものではありません。個人データは含まれません。**Lolly Imprint**のチェックを外すか、`imprint=0`を使うとオフになります。再エンコードしたAVIFで残るかどうかは、測定していません。[Imprintのしくみ](/info/what-verify-checks.html#the-lolly-imprint)

**耐久性のある資格情報。** この2つ目の透かしは、ほかのツールでも読み取れるTrustMark形式を使います。モデルを一度ダウンロードし、書き出しが遅くなるため、最初はオフです。WebアプリのPNG、JPG、WebP、AVIF、TIFFで使えます。リンクでは`durable=1`を使います。
:::

::: details デザインシステムの記録
ファイルには、*記録: Acme · カラーウェイ: Beach*のように、デザインシステム、公開されたバージョン、[カラーウェイ](/info/colourways.html)が記録されます。書き出す前に、**コンテンツの主張**の**デザインシステム**カードで正確な文言を確認できます。Lolly Designでは*エクスポートに埋め込み*の下に並びます。記録を残さないには、カードのチェックを外します。デザインシステムの名前がクライアントの名前になっていることもあるため、先に文言を読んでください。

説明文にもカラーウェイが入ります: *"Made with https://lolly.tools : Chart (Beach colourway)"*。ライトかダークかの選択は記録されません。

[Lolly Verify](/#/verify)では、この記録が**デザインシステム**として表示されます。*Recreate with these settings*を選ぶと、同じバージョンとカラーウェイでツールがもう一度開きます。デバイスにそのデザインシステムがない場合は、有効なデザインシステムで開きます。

次の場合は、記録が残りません。Lolly Batch、プロジェクトからのフォルダの書き出し、3Dコレクション、ターミナルアプリのCSVバッチ、プロジェクトの書き出し、すべてをレンダリングする画面です。デザインシステムを記録するには、ツールから1つずつ書き出してください。

記録を残さないには、リンクでは`_madewith=0`、コマンドラインでは`--no-madewith`、MCPサーバーでは`madeWith: false`を使います。
:::

::: details 記録に入るブランドスキル、ブランドページ、パートナー企業
**ブランドスキル。** エージェントが従った[ブランドスキル](/info/brand-skills.html)を挙げると、*ガイド元: acme-brand 1.0*のように、それぞれがリビジョンとともに記録されます。Lollyが作品をスキルに照らして確かめることはありません。この一覧の出どころは[MCPサーバー](/info/mcp.html)の`brandSkills`引数だけなので、アプリで作った作品にはありません。内部用スキルの本文は決して記録されません。MCPサーバーから書き出したPDFとJPEGでは、一覧がContent Credentialにしか残らないため、これらのファイルには`c2pa`を指定してください。

**ブランドページ。** デザインシステムの公開者は、[ブランドページ](/info/brand-page.html#lead-back-from-your-files)のアドレスを記録に加えられます。最初はオフで、コピーやインポートをしたデザインシステムでもオフになります。管理対象のデザインシステムでは、管理者が設定したアドレスが残ります。

**パートナー企業。** Lolly Workのパートナープログラムの作品には、*パートナー: Northwind IT (Resellers, EMEA)*のように、企業、プログラム、企業情報のリビジョンと、パートナーキットのリビジョンが記録されます。個人、連絡先、アドレス、通貨は記録されません。[ファイルに入るパートナーの記録](/info/manage/partner-programmes.html#the-partner-record-in-files)をご覧ください。

これらをすべて残さないには、**デザインシステム**カードのチェックを外します。
:::

::: details 形式ごとのデザインシステムの記録場所
- **Content Credential:** `tools.lolly.export`アサーションの`designSystem`、`designSystemLabel`、`designVersion`、`themes`、`brandSkills`、`brandPage`。
- **PNG、JPEG、WebP、JXL:** XMPパケットの`lolly:`プロパティに同じ値。名前空間は`https://lolly.tools/ns/export/1.0/`です。
- **SVG:** `<metadata>`ブロックに同じ`lolly:`プロパティ。
- **PDF:** *Design system: Acme*や*Colourway: Beach*などのキーワード。

HTML、Markdown、CSSでは、記録はContent Credentialにだけ残ります。CSV、JSON、カレンダーのファイル、EPS、EMF、DXF、BMPには記録を残せないため、カードは表示されません。コマンドラインがブラウザなしで描くPNGでは、記録はクレデンシャルにだけ残ります。
:::

::: details Content Credentials (C2PA)
Content Credentialは、ファイルを何がいつ作ったかを示す、署名付きの[C2PA](https://c2pa.org)の記録です。後からファイルが変わると、記録が壊れたことがわかります。**C2PA**カードは、ほとんどのツールで最初からチェックが入っています。付けないようにするには、カードのチェックを外すか、リンクで`c2pa=off`を使います。その場合、SVGでは中のアートのクレデンシャルも失われます。署名はデバイス上で行われ、鍵がデバイスから出ることはありません。

**形式。** PDF、PNG、APNG、JPG、GIF、SVG、SVGZ、TIFF、WebP、AVIF、MP4、WebM、HTML、Markdown、CSS、MP3、WAV、M4A、OGG、Opus、FLACと、ZIPの中のこれらのファイルに対応します。ICO、EPS、EMF、DXF、BMP、PowerPoint、Office形式、そのほかのテキストとデータの形式には付けられません。WebM、OGG、Opusのクレデンシャルを読み取れるのはLolly Verifyだけです。ほかのツールで読むには、SVGZを先に展開する必要があります。

**クレデンシャルに記録されるもの**

- ツール、アプリ、時刻、Lolly Designのページを描いたレンダラー。
- [デザインシステムとカラーウェイ](#the-design-system-record)。
- 設定。メニューの選択、数値、スイッチ、色はそのまま記録されます。入力したタイトル、名前、メモ、リンク、日付は指紋(ハッシュ値)としてだけ記録されるため、ファイルから言葉を読み取ることはできません。
- 作者としての名前とメールアドレス。**設定 → 環境設定 → あなたの情報**で**自分の情報を使用して作成**がオンの場合だけです。
- 独自のクレデンシャルを持つページ上の画像と、そこに記録されたAIのソース。Darkroom、フィルター、Lolly Asset Exportでは、その画像が元の素材として記録されます。
- 絵文字など[クレジットのある作品](#source-credits)と、動画や音声の書き出しに使った[保存した曲](/info/generated-music.html#what-a-track-records)。曲の作者が記録されるのは、**自分の情報を使用して作成**がオンの場合だけです。
- [録音](/info/batch.html#start-from-a-recording)から切り出したクリップでは、録音のファイル名と指紋、切り出しの始まりと終わり。言葉、話者、フォルダは含まれません。
- Lolly Workで記録された[承認](/info/work-approvals.html#review-an-exported-file)。ID、日付、レビューしたファイルの指紋です。名前、メールアドレス、コメントは含まれません。
- [目的](/info/visual-intent.html#what-goes-in-the-file)から作ったファイルでは、目的、ツール、言語。プロンプトは指紋になります。レンダリングを実行する人やエージェントが求めた場合にだけ、言葉が記録されます。

**ほかの人に見えるもの。** Adobeのアプリ、`c2patool`、contentcredentials.org/verifyでクレデンシャルを読み取れます。鍵がデバイス上で作られたため、署名者は*unverified*と表示されます。[本人確認済みID](/info/content-credentials-identity.html)で署名するには、**設定 → 環境設定 → Content Credentials**で登録します。

ファイルを確認するには、[Lolly Verify](/#/verify)にドロップするか、`lolly validate <file>`を実行します。パスワード付きのPDFにはクレデンシャルを付けられません。自分のファイルを変更するユーティリティは、クレデンシャルを加えません。
:::

::: details ソースクレジット
デザインに絵文字セットなどほかの人の作品を使うと、作品、作者、ライセンス、変更点がクレデンシャルに記録されます。ダウンロードの前に、**コンテンツの主張**の**ソースクレジット**の行で、それぞれのソースが求めることを確認できます。ダウンロードの後、Lollyがファイルを読み取り、クレジットを確かめます。ライセンスに選択肢があるときは、カードに表示されます。Lollyがダウンロードを止めることはありません。1つのSVGとして描かれるツールでは、絵文字はデバイスのもので、クレジットは付きません。ライセンスの一覧は[創作物の権利とクレジット](/info/creative-rights.html)にあります。
:::

<!--i:eti-lock-->
## パスワード保護

PDFかZIPでは、**コンテンツの主張**の**パスワード**を開き、パスワードを入力します。機密のファイルには**Strong: Encrypted AES-256**を選んでください。**Weak: Simple Password**で防げるのは、気軽に開かれることだけです。

::: details それぞれのロックの範囲
- **WeakのPDF:** 40ビットのRC4です。トンボも裁ち落としもないRGBのPDFで使えます。パスワードはASCII文字だけで、最初の32文字が有効です。
- **StrongのPDF:** AES-256(PDF 2.0)です。Print PDFやバッチのZIPに入るPDFを含む、すべてのPDFで使えます。Print PDFのCMYK、トンボ、出力インテントは残りますが、PDF/X-4とは表示できません。
- **ZIP:** ZIPの書き出し、プロジェクトのフォルダ、バッチで使えます。中のすべてのファイルが、ZipCrypto(Weak)かAES-256(Strong)でロックされます。中のPDFもAES-256でロックされます。

パスワードが空なら、ロックはかかりません。入力したパスワードをLollyがリンクに書き込むことはありません。`?password=`付きのリンクは一度だけ使え、Lollyがアドレスからパスワードを取り除きます([passwordの詳細](/info/url-parameters.html#more-on-password))。

共有リンクにパスワードを付けるには、[リンクを共有する](/info/using.html#the-link)をご覧ください。
:::

<!--i:eti-link-->
## コピー、共有、送信

- <!--i:photos--> **コピー**は、ファイルをクリップボードに入れます。ブラウザが画像をコピーできない場合は、ダウンロードします。
- <!--i:folder--> **Keep editable**は、後で変更できるよう、デザインをプロジェクトに保存します。
- <!--i:link--> **共有**は、[リンクか.lollyファイル](/info/using.html#sharing-your-work)を作ります。
- <!--i:upload--> **送信先**は、Google Driveなど接続済みのサービスにファイルを入れます。
- <!--i:layers--> **More ways to save and reuse**には、**Save to Projects folder…**、**Save output to Assets**、**Make many versions**があります。

::: details Google Drive、Nextcloud、S3、Dropbox、OneDriveの共有リンク
ファイルを送った後に**共有リンクを作成**を使うと、もう一度アップロードすることなく、そのサービスのリンクができます。共有ダイアログの**クラウド経由で共有**は、`.lolly`ファイルの送信とリンクの作成を一度に行います。リンクを開ける人と有効期限は、パネルに表示されます。

共有をやめるには、共有ダイアログの**共有したリンク**を開きます。Nextcloudのリンクには、パスワードと有効期限を設定できます。S3のリンクは1日から7日で切れ、途中で止めることはできません。Lollyは、ファイルのコピーもサインイン情報もサーバーに残しません。各サービスが受け取るものは[プライバシー](/info/privacy.html#every-network-request-the-app-can-make)に一覧があります。
:::

::: details Lolly Workでの承認と配信(任意)
[Lolly Workを使う組織](/info/organisation.html)は、メンバーに表示する形式と設定を選べます。承認が必要なファイルでは、**ダウンロード**の代わりに**承認をリクエスト**が表示されます。

Lolly Workは、承認の手順、受領記録、監査記録を付けて、S3、WebDAV、HTTPの宛先にファイルを配信することもできます。この配信では、ファイルが組織のサービスに送られます。通常のダウンロードは、デバイスの中で完結します。運用者は、[配信ガイド](/info/work-delivery.html)と[CLIのバッチと自動化](/info/cli-automation.html#organisation-jobs-with-lolly-work)をお読みください。
:::

::: details リンクとCLIで使う形式のID
リンクでは`format=png`、[コマンドライン](/info/cli.html)では`--export=png`と書きます。すべての値は[開くと動作するリンク](/info/url-export.html#every-format-value)に一覧があります。コマンドラインでは`svgz`、`wmf`、`bmp`、`aac`、`ogg`、`flac`も使えます。パッケージ形式の`rpm`と`tar.gz`は、ファイルをLinuxパッケージに入れます。
:::
