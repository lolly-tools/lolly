# Lollyに質問する

![Ask Lolly on a phone: one sentence and a festival poster](/t/url-shot?url=%2F%23%2Fask%3Fq%3DWhat%2520is%2520Lolly%253F&width=390&height=844&dpi=96&waitMs=2600&waitSelector=.ask-picture%20img&walker=1&format=svg&dark=1&filename=ask-what-is-lolly)

![Ask Lolly on a phone: a finished social post and a button that opens Lolly Design](/t/url-shot?url=%2F%23%2Fask%3Fq%3DHow%2520do%2520I%2520make%2520a%2520social%2520post%253F&width=390&height=844&dpi=96&waitMs=2600&waitSelector=.ask-picture%20img&walker=1&format=svg&dark=1&filename=ask-social-post)

![Ask Lolly on a phone: a diagram of three ways to work together](/t/url-shot?url=%2F%23%2Fask%3Fq%3DHow%2520do%2520I%2520work%2520with%2520my%2520team%253F&width=390&height=844&dpi=96&waitMs=2600&waitSelector=.ask-picture%20img&walker=1&format=svg&dark=1&filename=ask-team)

Ask Lollyは、質問に合うガイドの節を一字一句そのまま引用して答え、出典ページと、その節への**Open in docs**リンクを示します。生成は行いません。答えはお使いのデバイス上で検索され、引用されます。

引用された節の下には、質問に合うアプリ内の場所が表示されます。ツール、ユーティリティ、保存したプロジェクト、カタログのアセット、設定、アプリのページなどです。各行は移動するだけです。回答が設定を変更したり、ファイルを開いたり、代わりに操作したりすることはありません。[Lolly Search](/info/search.html)と同じルールです。

<!--i:eti-chat-->
## 質問する

ビューの下部にある質問欄に入力し、Enterを押します。2文字未満の入力は無視されます。回答は欄の上に並び、最新のものが最後に表示されます。

![Ask Lollyを開いた空の状態: ビューの下部に質問欄があり、回答はドキュメントから取得するという注記がある](/t/url-shot?url=%2F%23%2Fask&width=1200&height=820&waitMs=2200&format=svg&walker=1&filename=ask-view)

::: note 各質問は独立しています
前の質問の文脈は引き継がれないため、書き出しについて質問した後で「PDFはどうですか」と聞いても、PDFだけについての質問として扱われます。毎回、質問の全体を入力してください。
:::

質問の最初の単語によって、回答の先頭に来るものが決まります。

| 最初の単語 | 先頭に来るもの |
|---|---|
| *where*、*find*、*open*、*show*、*go to*、*goto*、*take*、*jump*、*navigate*、*switch* | 一致するアプリ内の場所 |
| *make*、*create*、*generate*、*build*、*design*、*convert*、*resize*、*compress*、*remove*、*strip*、*export*、*render*、*add* | 一致するツール |
| *how do I*や*what is*を含む、それ以外の語句 | 既定のドキュメントの節 |

常に両方を取得するため、質問を読み違えても回答の順序が変わるだけです。

照合では、よくある質問の単語(*how*、*do*、*I*、*the*、*my*)を除外します。残った単語をいくつ含むかで節の順位を付け、次にどこで一致したかを見ます。見出しは本文より重視されます。照合は部分文字列で行い、大文字小文字とアクセント記号を区別しないため、入力ミスは修正されません。何も一致しない場合、Askはその旨を伝え、ドキュメントの索引を案内します。

**Better matching**は任意です。最初の回答の後、Askは小さな照合モデルをダウンロードサイズとともに提案することがあります。このモデルは、同じことを別の言葉で表しているガイドと質問を照合します。同意した場合だけダウンロードされ、このデバイス上で動作し、どの節が上位になるかだけを変えます。回答は引き続きドキュメントそのものの言葉です。**Settings → Preferences → Available offline**の**Ask matching model**としてダウンロードすることもできます([オフラインで利用可能](/info/dashboard.html#available-offline))。

<!--i:eti-clipboard-->
## 返ってくるもの

回答カードの順序は決まっています。

1. **節そのもの**を、ドキュメントのソースから表示します。段落、リスト、表、コード、引用があり、アプリ内と`/info`へのリンクは使えます。長い節の末尾には**Show more**があり、その場で残りを開きます。画像は省かれ、他のサイトへのリンクはプレーンテキストで表示されます。
2. **出典**である*ページ › 見出し*と、その節を直接開く**Open in docs**リンク。
3. **More in the docs**には、一致した他の節を最大4つ、リンクで表示します。
4. **アプリ内の行**は、Searchと同じグループ見出しの下に表示されます。

**docsで開く** · 回答の出典を開き、サイドバーやウィンドウでガイドをたどれます。

**このページ内** · **ページ** · **戻る** · **ドキュメントを閉じる**

<!--i:eti-pen-->
## 開いている文書を変更する

ツールや Design で英語の指示を試せます。変更は取り消せます。

`make the heading blue` → **元に戻す**

<!--i:eti-map-pin-->
## 開く場所

ルートは`#/ask`です。タブも、Utilitiesのグリッド内のタイルもありません。検索バーまたはアドレスから、このビューを開きます。

- <!--i:search--> **検索 → Ask Lolly** · `#/ask`
- <!--i:link--> **リンクから。** `#/ask?q=how%20do%20I%20export%20a%20transparent%20png`は、その質問への回答がすでにある状態でビューを開きます。ハッシュは最初の質問を設定するだけです。その後に入力する質問は、その場で回答され、アドレスは変わりません。

回答はこのセッションの間だけ残ります。ビューを離れて戻っても残っていますが、再読み込みすると消去されます。ストレージには何も書き込まれないため、管理する履歴はありません。

<!--i:eti-download-->
## オフライン

回答には公開ページの利用可能な言語版が使われます。オフラインで読むには、検索インデックスとページ、メディアをあらかじめキャッシュしておきます。

これらのファイルがない場合、回答のうちドキュメント部分は表示されず、エラーも表示されません。アプリ内の行は、すでにデバイス上にあるデータと照合するため、引き続き表示されます。

<!--i:eti-lock-->
## プライバシー

質問がデバイスの外に出ることはありません。照合は名前で取得したファイルに対してローカルで実行するため、入力した内容はどのリクエストにも含まれません。どのサーバーも質問を見ることはなく、どのアカウントにも保存されず、再読み込みした後に記録は残りません。[プライバシーポリシー](/info/privacy.html)に、アプリが取得または送信するものをすべて記載しています。

---

**関連:** 質問を引き渡すバーについては[Lolly Search](/info/search.html)。アプリのその他の部分については[Lollyを使う](/info/using.html)。先にドキュメントをオフラインで使えるようにするには[Lolly Settings](/info/dashboard.html#available-offline)。
