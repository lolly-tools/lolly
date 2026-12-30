# Lolly BatchとLolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch**は、都市ごとのポスターのように、1つのデザインから多くのバージョンを作ります。**Lolly Multi-edit**は、新しい日付のような1つの変更を、保存した複数のデザインにまとめて加えます。

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## 1つのデザインの多くのバリエーションを作る

::: steps
- <!--i:eti-image--> **デザインを選ぶ。** ツールのエクスポートパネルで**Make many versions**を押すか、[Lolly Batch](/#/batch)を開いてテンプレートを選びます。
- <!--i:eti-table--> **行を埋める。** 入力するか、スプレッドシートのセルを貼り付けるか、**CSVをインポート**を押します。
- <!--i:eti-eye--> **行を確認する。** テンプレートの横にある目のアイコンを押します。
- <!--i:eti-download--> **レンダリングを押す。** すべての行が1つの`.zip`でダウンロードされます。
:::

![1行に1人の名前が入った、4枚の証明書のBatchシート](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

チャネル、サイズ、言語をまたぐキャンペーンには、[コンテンツマトリックスとキャンペーンファクトリー](/info/content-factory.html)を使います。

::: details Excel、Google Sheets、Airtableから行を埋める
- セルのまとまりを**貼り付け**るか、`.csv`または`.xlsx`ファイルをインポートします。行を追加するか、バッチを置き換えるかを選べます。
- Google Sheets、Airtable、ブックを使うには、**その他の操作**、**Connect sheet**の順に押してシートを接続します。
- グリッドの下の**列**で、表示する入力項目を増やせます。列の**フィル**ボタンは列全体を埋めます。そこにある**デザイントークン**は、色やサイズをトークンに結び付けます([多くのドキュメントを一度にリンクする](/info/token-workflows.html#link-many-documents-at-once))。
- 書き出し設定の列に貼り付けると、各列をどの入力に入れるかをLollyが尋ねます。
:::

::: details ファイル名、形式、サイズを設定する
**レンダリング**の横にある**書き出し設定**で、ZIPのファイル名、既定の形式、単位、DPIを設定します。行をCSVとして書き出したり、印刷シートに送ったりすることもできます。

行ごとに幅、高さ、単位、DPIを変えるには、**列**を開きます。形式、サイズ、ファイル名を個別に設定した行には、既定値は使われません。
:::

::: details 行とセルの選択
- **行。** 行にチェックを入れます。Shiftを押しながら別のチェックボックスをクリックすると、範囲を選べます。いちばん上のチェックボックスはページ全体を選び、**N行すべてを選択**で残りのページも加わります。その後、**Apply to selected**、**入力を編集…**、**複製**、**削除**、**選択したCSVを書き出し**、**選択した行を印刷**を使えます。**削除を元に戻す**は、直前に削除した行を元に戻します。
- **セル。** ドラッグするか、Shiftを押しながらクリックするか、Shift+矢印キーを使います。**セルをコピー**(Ctrl+CまたはCommand+C)すると、スプレッドシートに貼り付けられます。1つの値を貼り付けると、選択したすべてのセルに入ります。
- **キー。** Enterでセルを編集します。Shift+Spaceで行を選択します。Ctrl+AまたはCommand+Aで、すべてのページのすべてのセルを選択します。チェックボックス上では、すべての行を選択します。Escapeで選択を解除します。
:::

::: details バッチを保存する、フォルダを行として開く
**セッション**は、グリッドのすべての行を1つのバッチとしてプロジェクトに保存します。同じメニューの**Folders…**は、プロジェクトのフォルダを開き、保存した作品を1行ずつ並べます。
:::

::: details 同じ設定をもう一度使う
ダウンロードした後、エクスポートパネルの**Make another**に2つの選択肢があります。**Same settings with a different file**は、出力設定をそのまま使います。**A different use for this piece**は、デザインをBatchで開き、サイズや形式を変えます。

Batchで設定を保存するには、行を選択して**その他の操作 → Saved setups**を開くか、**Alt+Shift+R**を押します。設定には、テンプレートのバージョン、形式、サイズ、単位、DPIと、チェックを入れた項目が入ります。内容は入りません。**Pin**を使うと、最近の10件のほかに最大10件を残せます。

**Apply to selected**では、レンダリングの前に、ファイル名、サイズ、見本を確認できます。行が失敗した場合、**再試行**は元の内容でもう一度レンダリングします。直した内容を使うには、行を編集して**Review corrected row**を選びます。
:::

::: details Batchとフォルダのレンダリング
保存した作品をグリッドなしでもう一度レンダリングするには、プロジェクトで選択して**選択範囲をレンダリング**を選ぶか、**フォルダをレンダリング**を選びます([保存したものを見つける](/info/find-your-work.html#find-something-you-saved))。
:::

### 録音から始める

講演やインタビューを、引用カードやオーディオグラムにします。

1. **その他の操作**、**Start from a recording**の順に選び、音声か動画のファイルを選びます。
2. 各部分を**再生**し、残すものにチェックを入れます。
3. **Quotes**、**Audiograms**、または両方を選び、**追加**を押します。それぞれが1行になります。

音声認識は聞き間違えることがあるため、名前と数字を確認してください。

::: details ファイルサイズ、音声モデル、Content Credentials
Lollyは、使えそうな部分をデバイス上で見つけます。初回は音声モデルをダウンロードします。250 MBまでのファイルを使えます。各部分の矢印で、始まりと終わりを1単語ずつ動かせます。

Quoteの行では、話者の名前が空欄になるので入力してください。Audiogramの行は字幕付きで、MP4としてレンダリングされます。その音声クリップはアセットに保存されます。

**Content Credentials**にチェックがあると、各クリップとオーディオグラムに[元の録音が記録されます](/info/exporting.html#content-credentials-c2pa)。ターミナルでは[`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording)を使います。
:::

### 行ごとのカラーウェイとテーマ

行ごとにカラーウェイやライトとダークを変えるには、CSVの`_themes`列を使います。たとえば`{"":"dark","colourway":"beach"}`と書きます。グリッドには、まだこのコントロールがありません。保存した作品から作った行は、保存時の選択を保ちます。

::: details 空のセル、エラー、ターミナル
空のセルや`{}`では、デザインシステムの既定値を使います。Lollyが読み取れないセルは問題として表示され、その行には既定値が使われます。

ターミナルでは、`lolly batch rows.csv --document=card.json`が同じ列を読み取ります。

- `theme`列には、`beach`や`dark`のような名前を1つ入れます。デザインシステムにない名前があると、ファイルを書き出す前にバッチが止まります。
- `--theme=<name>`または`--_themes=<json>`は、すべての行に適用されます。行に自分のセルがあれば、それが優先されます。
- `--export=<format>`または`--format=<format>`は、すべての行の形式を設定します。行に自分の`format`セルがあれば、それが優先されます。
- `--themes`はテーマごとに1ファイルを書き出すため、バッチでは使えません。
:::

### 行ごとの言語

Certificateのように独自の文言を持つツールでは、`language`列に`de`、`ja`、`ar`などのコードを入れられます。文言と日付がその言語になります。アラビア語とウルドゥー語は右から左に書かれます。空のセルではアプリの言語を使い、翻訳のない言語では英語になります。

### 行を翻訳する

1. 行にチェックを入れ、**Translate**を押します。
2. 言語を選びます。言語ごとに行のコピーができます。
3. **Exceptions**を開きます。シートで下書きを直すか、**受け入れる**を押します。

パソコンのChromeとEdgeは、下書きをデバイス上で作り、テキストをどこにも送りません。ほかのブラウザでは、人が翻訳できるよう、コピーに元のテキストが残ります。

::: details 翻訳される範囲と、翻訳者との作業
ある言語を初めて使うときは、その言語がブラウザにダウンロードされます。

リンク、`{{placeholders}}`、行の名前欄にある名前、デザインシステムの**Writing**ルームにある名前は、そのまま残ります。行の中の表と、名前付きフィールドのないDesignのレイヤーでは、元のテキストが残ります。

**Exceptions**には、まだ誰も受け入れていない下書き、変わった数字、途切れたり小さすぎたりするテキストが並びます。ほかのものに重なったテキストは見つけられないため、プレビューも確認してください。

翻訳者に渡すには、もう一度**Translate**を押し、**エクスポート**を選びます。翻訳者がCSVの翻訳列に記入したら、**インポート**で対応する行にテキストが入ります。
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## 複数の保存済みデザインを一緒に編集する

1. **プロジェクト**で保存したデザインを2つから8つ選択し、**まとめて編集**を選びます。Batchでは、行を選択して**Edit side by side**を選びます。
2. **共通**の下で入力を変えます。その入力を持つすべてのデザインが変わります。
3. カードをクリックすると、そのデザインだけを変えられます。
4. **すべて保存**を押すか、1つの`.zip`にするには**すべてダウンロード**を押します。

カードごとに、カラーウェイと、ライトかダークの見た目を保ちます。

::: details 共通の入力、個別のデザイン、キーボード操作
- **共通**には、2つ以上のデザインに共通する入力があります。同じツールで作った2つのデザインでは、すべての入力が共通になります。
- デザインごとに折りたたまれたカードがあり、そのほかの入力、形式、サイズ、**ダウンロード**が入っています。
- デザインの上のテキスト、価格、ロゴをクリックすると、その入力に移動します。**Alt+Click**では、**共通**の下の同じ入力に移動します。
- **Alt+ArrowUp**と**Alt+ArrowDown**で、前または次のデザインの同じフィールドに移動します。
- **入力項目を絞り込む…**は、すべてのカードを一度に絞り込みます。**共通**の下の**入力アクション**は、すべてのデザインにデザイントークンを結び付けます。
- **ページ**では、複数ページのデザインを1ページずつ見られます。**Play / Pause**とタイムラインは、すべての動画を同時に動かします。
:::

::: details 制限
- Lolly Multi-editで開けるデザインは8つまでです。それより多い場合は、プロジェクトで**シートとして編集**を選ぶと、Batchの行として開きます。
- `#/multi`リンクは自分のデバイスでだけ使えます。共有はできません。
- Multi-editではフォルダを開けません。検索バーもMulti-editには対応していません。
:::

<!--i:eti-map-pin-->
## 次に進むページ

- [ファイルを書き出す](/info/exporting.html)
- [テンプレート](/info/templates.html)
- [作品を探して復元する](/info/find-your-work.html)
