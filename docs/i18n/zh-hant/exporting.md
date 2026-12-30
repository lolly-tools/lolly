# 匯出檔案

按下**匯出**，選擇格式，再按下**下載**。Lolly 會在你的裝置上產生檔案。

![採用 Beach 配色方案的布里斯本街道地圖海報，旁邊是開啟的匯出面板：檔名、格式、尺寸與配色方案記錄](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## 四個步驟完成匯出

::: steps
- <!--i:eti-upload--> **按下「匯出」** 它是**匯出 | 儲存**按鈕的左半邊。在手機上則是**匯出**按鈕。
- <!--i:eti-file--> **[挑選格式](#pick-a-format)** 選單位於檔名旁。
- <!--i:eti-crop--> **[設定尺寸](#size-and-print-units)** 螢幕使用像素，印刷使用公釐。
- <!--i:eti-download--> **按下「下載」** 接著在下載資料夾中[找到檔案](/info/find-your-work.html#find-a-file-you-downloaded)。
:::

開啟下面任何一個，並匯出一份副本。

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## 挑選格式

| 用途 | 選擇 |
|---|---|
| 螢幕、訊息或投影片 | **PNG** |
| 頁面，或任何要列印的內容 | **PDF** |
| 任何尺寸都必須清晰的標誌 | **SVG** |

::: figure exporting-format-chooser
各種用途適合的格式。
:::

::: details 所有格式與用途
- **PNG**、**JPG**：任何應用程式都能使用的圖片。JPG 檔案較小，PNG 不會損失品質
- **WebP**、**AVIF**：適合網站的較小圖片
- **SVG**：任何尺寸的標誌或圖形。SVG 無法繪製的效果會以圖片放入
- **EMF**：供 PowerPoint、Word 或 Google Drawings 使用的圖形，文字可編輯
- **EPS**、**EPS (CMYK)**：供 Illustrator 或印刷廠使用的圖形
- **DXF**：供雷射切割機、割字機或 CNC 機器使用的切割線
- **PDF**：以實際尺寸列印的頁面
- **Print PDF**、**Print TIFF**：供印刷機使用的 CMYK 檔案
- **PowerPoint**、**Word**、**OpenDocument**：可以編輯的投影片與文件
- **Penpot**、**InDesign IDML (static subset)**：可在 Penpot 或 InDesign 中開啟的版面
- **MP4**、**WebM**：影片
- **GIF**、**APNG**、**動畫 WebP**：沒有聲音的動態圖片
- **Animated SVG**：任何尺寸都能循環播放的動態圖形（Lottie 廣告）
- **dotLottie**、**Premiere XML + media**：供 Lottie 工具或 Premiere 使用的 Lolly Design 時間軸
- **MP3**、**WAV**、**M4A**、**Opus**：沒有畫面的聲音
- **SRT**、**VTT**：供影片播放器使用的字幕
- **TTML**、**SCC**：[廣播字幕](#broadcast-captions)
- **HTML**：電子郵件、電子郵件簽名檔、網頁，或可在瀏覽器中播放的動畫
- **MD**、**TXT**：純文字
- **ICS**、**VCF**：行事曆活動或聯絡人名片
- **CSV**、**JSON**：可重複使用的資料
- **SCORM (LMS)**：[訓練課程](#scorm-course-packages)
- **ICO**：包含多種尺寸的 favicon 或應用程式圖示
- **ZIP**：將多個檔案放在一起，例如[電子郵件與其圖片](/info/create/email.html)

[Lolly 能開啟與製作的所有格式](/info/formats.html)為每種格式提供一張卡片。
:::

::: details 其他語言的文字
如果設計系統的字型包含所需的字母，SVG 與 PDF 會將它們繪製為外框。如果都沒有，Lolly 會使用[備用字型](/info/fallback-fonts.html)，匯出面板會顯示使用了哪一個。

沒有任何字型涵蓋的文字，在 PDF、EPS 或 WMF 中會變成圖片，無法選取或搜尋。在 SVG 中則保持為可編輯的文字。匯出面板會列出這些文字系統。加入包含這些字母的字型，就能讓文字保持為向量。
:::

::: details 設計中的工具
Lolly Design 的圖片方塊可以顯示另一個工具，例如圖表。圖表在 SVG 與 PDF 中保持為向量，在 PNG、JPG 與 WebP 中則變成像素。HTML、Markdown 與 TXT 檔案不包含嵌入的工具。
:::

### 透明度

在匯出面板中勾選**透明背景**。PNG、WebP、AVIF、SVG、APNG 與動畫 WebP 會保留透明度，GIF 則只有銳利的邊緣。JPG 與 PDF 一律有背景。

<!--i:eti-crop-->
## 尺寸與列印單位

設定寬度、高度與單位。使用 `mm`、`cm`、`in`、`pt` 或 `pc` 時，還要設定 **DPI**，預設為 300。以下是一張 A4 頁面：

![尺寸列設為 210 乘 297 mm，因使用實體單位而顯示 DPI 欄位](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

若要讓圖片有更多細節，請使用較大的寬度與高度，或較高的 DPI。

::: details 各種格式如何處理印刷尺寸
- **PDF：**頁面剛好是該尺寸。
- **PNG、JPG、WebP 與 TIFF：**依你設定的 DPI 產生該尺寸的像素，解析度會記錄在檔案中。
- **SVG：**使用印刷單位，搭配以像素表示的 viewBox。

沒有尺寸欄位的工具，會以自己的像素尺寸匯出。
:::

<!--i:eti-stamp-->
## 印刷

辦公室印表機需要 **PDF**。印刷廠需要 **Print PDF**，也就是 CMYK。勾選 **Marks & bleed** 可加入出血、裁切標記與色彩導表，並以公釐設定出血。

::: details 印刷描述檔、黑色油墨與標記
**Profile** 設定印刷標準。預設為 **Coated FOGRA39**，同一選單中還有 FOGRA51、SWOP 與 GRACoL。設計系統中有自己油墨數值的色彩會保留這些數值。其他色彩會透過 Lolly 的 FOGRA39 描述檔轉換；如果選擇你自己描述檔的 **Embed** 列，則透過你的描述檔轉換。FOGRA51、SWOP 與 GRACoL 使用標準轉換。

灰色與黑色只使用黑版印刷，因此小字也能印得清楚。黑色文字會疊印在下方的色彩上，因此印刷時稍有偏移也不會露出白邊。

**Print TIFF** 是 CMYK 像素，適合要求 TIFF 的印刷廠。Print TIFF 與 **EPS (CMYK)** 使用相同的印刷描述檔。

**印章詳情**會在邊界印出日期、工具與你的姓名。如果姓名使用邊界字型沒有的文字，例如阿拉伯文或中文，會以圖片繪製。
:::

::: details 多頁 PDF 與備忘稿講義
「小冊子」與類似工具會製作含有封面、依內容所需頁數與封底的 PDF，尺寸為 A4、US Letter 或 A5。這些檔案為 RGB，沒有裁切或出血標記。在 Lolly Design 中勾選**備忘稿講義**，每張投影片都會連同講者備忘排成一張直式頁面。
:::

::: details 將特別色轉為印刷色
設計系統可以為色彩指定特別色油墨，例如 Pantone 或 HLC 色彩。**Print PDF** 會用獨立的印版印刷該色彩。在 Lolly Demo 中，除了 Sugar、Daylight 與 Void，每個色彩都有特別色油墨。

若要四色檔案，請在 **Profile** 卡片中勾選**將專色油墨按印刷色列印**。每種特別色油墨就會改用青、洋紅、黃、黑印刷，並採用設計系統中的 CMYK 數值。沒有 CMYK 數值的色彩會透過印刷描述檔轉換。這個核取方塊預設為關閉，只有在選擇 **Print PDF** 且設計系統含有特別色油墨時才會出現。

即使勾選這個核取方塊，燙金、凸壓、局部上光或模切等工藝仍會保留自己的印版。

**Print TIFF** 與 **EPS (CMYK)** 沒有特別色印版，因此所有油墨都以印刷色印刷。工藝在這些檔案中會印成黑色形狀，**匯出前**卡片會回報錯誤。

在連結中使用 `_spots=process`，在命令列中使用 `--spots=process`。[_spots 的詳細說明](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details 用圖稿產生表面加工
**工藝**卡片會在 **Print PDF** 中加入一個印版，用於燙金、局部 UV、凸壓、凹壓或觸感膜。選擇工藝，再選擇整個圖稿、淺色區域、深色區域或單一色彩。**閾值**設定印版從哪個明度開始，範圍從 0（黑）到 100（白）。選擇單一色彩時，閾值越高，包含的相近色彩越多。

圖稿會照原樣印刷，印版則疊印在上方。如果印刷廠無法使用這個印版，該處會看到實心黑色。印版會延伸到出血區，並略過圖稿的透明部分。如果圖稿中沒有相符的部分，檔案就不會有工藝印版。

卡片預設為**無**。設計系統也可以將色彩標示為工藝，一個檔案可以同時包含兩者。「表面加工」工具可在送印之前，在圖片上顯示加工效果。

在連結中使用 `_finish=foil:dark:50`。[可直接印刷的輸出](/info/url-export.html#print-ready-output)列出所有選項。
:::

::: details 匯出前後的檢查
**匯出前**是面板底部的卡片，顯示尺寸與出血、油墨覆蓋率、印版數量與頁數。它絕不會阻止匯出。Lolly Design 一律會顯示這張卡片，並有[自己的檢查項目](/info/design.html#before-you-export)。若要使用印刷檢查，請在**設定 → 其他選項**中開啟**印前檢查**。印前檢查預設為關閉，Lolly Work 部署可以為成員開啟。

**匯出後**，Lolly 會讀取完成的檔案，並與你的選擇比對：格式、尺寸、長度、透明度、CMYK、HDR、Content Credentials 與密碼。面板會列出每項差異。命令列則可用 [`--export-report`](/info/cli-rendering.html) 寫出完整清單。

`lolly preflight` 可在終端機中[計算印版數量並檢查印刷工作](/info/cli-automation.html#preflight-an-export-lolly-preflight)。
:::

::: details 從命令列檢查 PDF 無障礙
對於 PDF，`--export-report` 還會列出 32 項無障礙檢查。結果分為通過、未通過、不適用或需要人工判斷。有六項一律需要人工判斷：閱讀順序、色彩對比、閃爍、指令碼、時間限制與重複的連結。

這份清單不代表 PDF 符合 PDF/UA，也不代表使用輔助科技的人可以順利使用。請用螢幕閱讀器測試檔案。需要密碼的檔案會列為未檢查。若要檢查收到的 PDF，請將檔案拖放到 [Lolly Verify](/#/verify)。
:::

::: details 用價目表計算費用
費用卡片可以根據**價目表**（印刷廠提供的 JSON 價格清單）計算印刷工作的價格。應用程式沒有載入價目表的按鈕；它來自部署的目錄，或自行託管者開啟的選用擴充功能。沒有價目表時，不會顯示價格。在命令列中請使用 `--rate-card=<file.json>`。

每一行都是印刷廠的單價乘以 Lolly 計算出的數量，例如 `4 plate × €35.00`。總計會顯示單價由誰提供，以及日期。

- 只要有一行沒有價格，就**不會顯示總計**。
- 如果數量是上限值，小計會標示**最多**。
- 單價過期後，只會顯示數量，直到你按下**仍使用這些價格**。
- 開啟**連結**時，價格會保持隱藏，直到你在該裝置上要求顯示。

這張卡片不屬於檔案的一部分，只有印刷廠才能提供報價。
:::

<!--i:eti-pen-->
## 在其他應用程式中仍可編輯的檔案

### PowerPoint (PPTX)

Lolly Design、Lolly Chart、Lolly Doc Studio、議程與其他工具都能匯出 PowerPoint，每頁一張投影片。同事可以編輯文字與形狀，也可以取出圖片。

![匯出面板選擇 PowerPoint：每頁對應一張投影片，文字與圖形保留為可編輯內容](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details PowerPoint 中仍可編輯的內容
- **文字**會成為文字方塊，字型、字級、色彩、粗細與對齊都相同。
- **標誌與圖示**是 SVG 圖片。若要編輯，請在 PowerPoint 中選擇**轉換成圖形**。
- **圖片**以完整解析度各自獨立。裁切過的圖片會保留隱藏的部分。濾鏡或混合效果會成為圖片的一部分。
- **背景、邊框與線條**會成為形狀。來自 Lolly Design 的圓形、橢圓與膠囊形仍是形狀。

版面為近似結果。複雜的濾鏡或遮罩會變成圖片。所有投影片都採用第一頁的尺寸。

若要將簡報帶入 Lolly，請見[為簡報換上新品牌](/info/rebrand.html)或[匯入設計](/info/design-import.html)。
:::

::: details Penpot
大多數可匯出 SVG 的工具也能匯出 **Penpot** 檔案（`.penpot`）。在 Penpot 中選擇專案，再選擇**匯入**。如果將 Penpot 連接到 Lolly，**傳送到 Penpot** 會替你匯入檔案。

- 文字、形狀、路徑、漸層與圖片都可以編輯。
- 設計系統中的色彩或字型是連結的權杖。更改權杖後，所有使用它的形狀都會改變。
- 整個設計是「Assets」面板中的一個元件。
- 複雜的插圖或即時畫布會變成圖片。

Lolly Design 的每個畫框都會成為一個畫板。設計系統的色彩、文字樣式與權杖也會一併匯入。若要將更改過的權杖帶回來，請在 [Lolly Design System Setup](/info/brand-studio.html) 中匯入檔案。
:::

::: details Word、OpenDocument 與 InDesign
**Lolly Doc Studio** 可匯出 **Word**（DOCX）與 **OpenDocument**（ODT），段落與標題都可以編輯。Word 檔案會使用設計系統的字型與文字色彩，以及你選擇的頁面尺寸。

**Lolly Design** 可匯出 **InDesign IDML (static subset)**：文字、矩形、橢圓，以及 PNG 或 JPEG 圖片，每個畫板各占一個跨頁。在 InDesign 中，請檢查圖片連結、字型與文字換行。效果、動畫、串接的內文與不支援的形狀會讓匯出停止，並在報告中列出。若是完成稿，請傳送 PDF。
:::

::: details 時間軸：dotLottie 與 Premiere
從 Lolly Design 的時間軸匯出時，**dotLottie** 會產生可在 Lottie 工具中編輯的動畫。[Lottie 動畫](/info/sequence-editor.html#lottie-animations)列出檔案保留的內容。**Premiere XML + media** 會將片段與原始媒體打包，供 Premiere 使用。請見 [Premiere XML 交換](/info/sequence-editor.html#premiere-xml-exchange)。
:::

::: details SCORM（課程套件）
在**設定 → 其他選項**中開啟**訓練與課程**。然後在工具中，或在「專案」中為資料夾或選取的項目選擇**匯出課程**。在 Lolly Design 中，請選擇 **SCORM (LMS)** 並按下**下載**。

1. 檢查內容與順序。
2. 為每個來源選擇靜態頁面、影片、音訊或下載檔案，並加入課程文字與說明。
3. 預覽課程。
4. 選擇 Website、SCORM 1.2、SCORM 2004 4th Edition 或實驗性的 xAPI 目標，再下載 ZIP。

學習者必須確認每個必修單元，並選擇 Finish。課程套件不需要 Lolly 帳號。將 Website ZIP 放到網頁主機，或將 LMS ZIP 原封不動匯入，分享課程之前請先在那裡測試。[建立課程](/info/training-creators.html)有完整指南。
:::

### DXF（切割檔案）

雷射切割機、割字機與 CNC 機器可讀取 DXF。街道地圖的設計全由筆畫構成，因此每條道路都會成為切割路徑。

::: showcase
![Street Map 渲染的巴黎地圖，以墨色繪於奶油色背景：純線條圖，因此每個筆畫都能完整送到切割機](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

由七條切割路徑組成的巴黎。
:::

::: details DXF 檔案不包含哪些內容
Lolly Asset Export、示意圖、Growth、Lolly Logo Wall、QR Code、導視、街道地圖與字標都能匯出 AutoCAD R12 格式的 DXF，外框以公釐為單位。文字會變成外框。每種色彩會對應到最接近的 AutoCAD Color Index 色彩，切割機通常依此決定加工方式。

照片或套用濾鏡的區域沒有切割路徑，因此匯出時會略過並提出警告。若要保留圖片，請使用 SVG 或 PDF。如果文字連[備用字型](/info/fallback-fonts.html)都無法涵蓋，匯出會停止，並在訊息中引用該文字。
:::

<!--i:eti-film-->
## 動態與聲音

### 影片

選擇 **MP4** 或 **WebM**，再設定**時長**。**延遲開始**會在錄製前稍等片刻，讓字型與動畫穩定下來。

![動畫匯出的時間設定：Start after、Duration、Motion blur 及其 Shutter angle，以及 Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

若是簡報，請在 Lolly Design 中開啟「呈現」選單，選擇**將投影片匯出為影片**。

::: details 品質、編碼器、字幕與音樂
- **品質**有較小的檔案、平衡與最佳品質。**進階**中有兩個**編碼器**選單（Codec 與 Encoder）、**影格速率**與**速率模式**。
- **動態模糊**（關閉、Draft quality、標準或高）會讓快速移動的畫面變模糊，匯出也會較慢。**快門角度**設定模糊的程度。
- **即時錄製**會即時錄下螢幕上的預覽（需要瀏覽器支援）。
- **字幕**可加入**內嵌字幕軌**，或在影片旁附上**外掛字幕 .vtt + .srt**。
- **音軌**可加入循環播放或隨影片結束的音樂，並可設定淡入淡出與音量。**Duck to** 會在影片有聲音時降低音樂音量。
- **投影片**會各自播放設定的時間；沒有設定時，則使用**時長**。投影片轉場以溶接方式播放。

如果瀏覽器無法製作 MP4 或 WebM 其中一種，要求該格式的連結會改為提供另一種。如果較長的錄製遺失影格或長度，匯出面板會顯示差異。在連結中請使用 `vq`、`codec`、`fps`、`seconds` 與 `wait`（[URL 參數](/info/url-parameters.html#motion-and-timed-documents)）。
:::

::: details 可在瀏覽器中播放的動畫
從有時間設定的 Lolly Design 文件或「程式碼片段」匯出的 **HTML** 是單一檔案，附有播放、跳轉與聲音控制項。字型、圖片與聲音都在檔案內，可以離線播放。含有多個場景的影片還會有選單。含有影片、Lottie 或 3D 片段的序列目前還不能匯出為 HTML，請改為匯出影片。
:::

::: details 從時間軸作品匯出靜態圖片
從[序列](/info/sequence-editor.html)時間軸匯出的靜態圖片，就是播放頭所在的影格。將播放頭移到想要的時間點，再匯出即可。

若需要多張靜態圖片，請在尺寸旁設定**影格**，最多 64 張。Lolly 會將序列平均分割，並取每一段的中間點。

::: figure exporting-contact-sheet
同一段序列中的四個影格。
:::

PNG、JPG、WebP 與 SVG 會放在 ZIP 中：`<name>-01.png`、`-02.png`，依此類推。PDF 則每張靜態圖片各占一頁。在連結中請使用 [`cuts=`](/info/url-export.html#contact-sheets)。
:::

::: details 廣播字幕
「字幕」也能匯出 **TTML** 與 **SCC**，文字與時間和 SRT、VTT 檔案相同。

- **TTML** 是 IMSC1.1 Text Profile，在底部中央有一個區域。個別字幕沒有色彩、字型或位置設定。
- **SCC** 是第 1 頻道的 CEA-608 pop-on 字幕，每秒 29.97 格，使用 drop-frame 時間碼。每則字幕每行 32 欄，最多 15 行。如果有 CEA-608 字元集以外的字元，匯出會停止，訊息會顯示該字元。來不及載入的字幕會晚幾格開始。

Lolly 不會寫出 roll-up 或 paint-on 字幕。SCC 還沒有在廣播工具或硬體解碼器上檢查過，因此請先在自己的系統中測試檔案。
:::

### 動態圖片

聊天與電子郵件請選擇 **GIF**。它到處都能播放，但色彩較少。**APNG** 與**動畫 WebP** 有完整色彩與透明度。三者都沒有聲音。

### 音訊

Lolly Audiogram 可以錄下你的聲音，或使用你加入的片段，並儲存為 **MP3**、**WAV**、**M4A** 或 **Opus**。修剪未壓縮的 WAV 時，只要音量不變且沒有淡入淡出，就會保留原始取樣。

<!--i:eti-copy-->
## 一次處理多個檔案

| 你有 | 使用 |
|---|---|
| 每個檔案各占一列的表格 | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 會將完成的檔案製作成 ZIP |
| 「專案」中已儲存的作品 | **算繪選取範圍**或**算圖資料夾** |
| 要套用到多個設計的同一項更改 | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) 會並排開啟這些設計 |

::: details 有多個頁面的工具
小冊子、列印拼版、Lolly Doc Studio 與 Lolly Markdown Slides 匯出 PNG、JPG、WebP 與 SVG 時，每頁各產生一個檔案，並放在 ZIP 中。列印拼版會依你設定的 DPI 保留完整紙張與裁切標記。開源 `community` 資料夾中的 Battlecards，會將表格的每一列變成同一份 PDF 中的一頁。
:::

<!--i:eti-palette-->
## 色彩與 HDR

螢幕用的檔案使用 sRGB，印刷用的檔案使用 CMYK。**HDR** 卡片會讓品牌色彩與白色文字在 HDR 螢幕上更亮，深色區域則保持深色。這張卡片預設為關閉。

::: details HDR（明亮色彩）
選擇 PNG、JPG、AVIF、TIFF、MP4 與 WebM 時會出現這張卡片。它有四個滑桿：**White**（最亮點，400 到 2000 nit）、**Reach**（光暈延伸到多深的階調）、**Dark lift**（`0` 會讓深色保持深色）與 **Focus**（色彩濃郁度）。

你可以在 Apple 裝置的「預覽程式」、「快速查看」與 Safari 中，或在 HDR 螢幕上的 Chrome 中看到發亮效果。在 SDR 螢幕上，檔案看起來與一般檔案相同。

::: warning 許多平台會移除 HDR
有些平台會將你上傳的檔案重新存成新的副本，圖片可能因此變暗或褪色。請在你能掌控螢幕或網站的地方使用 HDR。
:::

在連結中使用 `hdr=1`，或使用 `hdr=1600-60-0-50` 依序設定 White、Reach、Dark lift 與 Focus。在[命令列](/info/cli.html)中，`--hdr=1` 適用於 PNG 與 JPG。若要在編輯時保留 HDR 原始檔，請見[廣色域與 HDR 編輯](/info/hdr-editing.html)。[hdr 的詳細說明](/info/url-parameters.html#more-on-hdr)列出每種檔案包含的內容。
:::

::: details 色彩描述檔
- **PNG 與 JPG：**sRGB，內嵌描述檔。
- **TIFF：**未壓縮的 sRGB。
- **Print PDF：**CMYK，印刷標準寫在輸出意圖中。
- **Print TIFF：**CMYK 像素，印刷標準寫在中繼資料中，沒有內嵌描述檔。
- **SVG：**sRGB。
- **EMF 與 EPS：**裝置 RGB。**EPS (CMYK)** 為裝置 CMYK。
- **DXF：**AutoCAD Color Index。

兩種 TIFF 格式都需要在電腦上使用，因為手機瀏覽器無法顯示 TIFF。

SVG、EPS 與 DXF 會將文字轉為外框。EMF 會保留 Office 與 Google 簡報可編輯的文字，除非你勾選**字型轉外框**。在向量 PDF 中，轉為外框的文字仍可搜尋與複製。在連結中請使用 [`_text`](/info/url-parameters.html#the-file) 選擇。[引擎中的色彩](/info/colour-engine.html)說明 Lolly 如何處理色彩。
:::

::: details PDF/X-4 與你自己的印刷描述檔
若要讓 Print PDF 符合 PDF/X-4，請載入你自己的 CMYK 描述檔，並在 **Profile** 卡片中選擇它的 **Embed** 列。內建的 FOGRA39 描述檔可轉換色彩，但不會嵌入，因為它的版本比 PDF/X-4 接受的更新。無法轉換的 RGB 圖稿、**印章詳情**或 **Strong** 密碼，也會讓檔案無法宣告 PDF/X-4。詳情請見 [Print PDF 何時宣告 PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4)。
:::

<!--i:eti-badge-check-->
## 檔案中記錄了什麼

Lolly 會加入檔案製作方式的記錄。在匯出面板中開啟**內容宣告**即可查看，並可取消勾選不需要的項目。

::: figure exporting-what-travels
每項記錄、其預設值與連結參數。
:::

::: details 為作品選擇授權
**授權**預設為 *None (all rights reserved)*。你可以選擇 CC0 1.0、Public Domain Mark 1.0，或創用 CC 4.0 授權（BY、BY-SA、BY-NC、BY-NC-SA、BY-ND 或 BY-NC-ND）。授權名稱與連結會寫入檔案的中繼資料與 Content Credential。Lolly 不會檢查或強制執行授權條款。這項選擇會隨文件儲存。在連結中使用 `licence=`。Claim 工具有自己的授權欄位。
:::

::: details 來源與浮水印
**中繼資料。** 在有相應欄位的格式中，檔案會記錄軟體、來源、工具名稱與你的署名行。不會上傳任何內容。

**DRAFT 印記。** 實驗性工具會印上看得見的印記。取消勾選 **Include DRAFT stamp** 即可移除。

**Lolly Imprint。** 這種看不見的浮水印在 PNG、JPG、JPEG XL、WebP、AVIF、TIFF 與 BMP 中預設為開啟，Lolly 繪製到 PDF 或 PowerPoint 檔案中的圖片也是如此。它絕不會加到你自己的圖片上。重新壓縮之後浮水印仍會保留，因此 [Lolly Verify](/#/verify) 仍可辨識副本。它只是線索，無法證明圖片的來源，也不包含個人資料。若要關閉，請取消勾選 **Lolly Imprint**，或使用 `imprint=0`。它在重新編碼的 AVIF 中能否保留，目前還沒有量測過。[Imprint 的運作方式](/info/what-verify-checks.html#the-lolly-imprint)

**持久憑證。** 這是第二種浮水印，使用 TrustMark 格式，其他工具也能讀取。它預設為關閉，因為需要下載一次模型，而且會讓每次匯出變慢。它適用於網頁應用程式中的 PNG、JPG、WebP、AVIF 與 TIFF。在連結中使用 `durable=1`。
:::

::: details 設計系統記錄
檔案會記錄設計系統、已發布的版本與[配色方案](/info/colourways.html)，例如 *Records: Acme · Colourway: Beach*。**內容宣告**中的**設計系統**卡片會在匯出前顯示實際的文字，Lolly Design 則將它列在 *已嵌入匯出檔案中* 下。取消勾選卡片即可略過這項記錄。設計系統的名稱可能是客戶名稱，因此請先看過文字。

描述中也包含配色方案：*「Made with https://lolly.tools : Chart (Beach colourway)」*。淺色或深色的選擇不會記錄。

[Lolly Verify](/#/verify) 會以**設計系統**顯示這項記錄。*Recreate with these settings* 會用相同的版本與配色方案重新開啟工具。如果這部裝置沒有該設計系統，工具會以你使用中的設計系統開啟。

以下執行方式不會寫入這項記錄：Lolly Batch、從「專案」匯出的資料夾與 3D 集合，以及終端機應用程式中的 CSV 批次、「專案」匯出與全部渲染的檢視。若要記錄設計系統，請從工具匯出單一檔案。

若要略過這項記錄，在連結中使用 `_madewith=0`，在命令列中使用 `--no-madewith`，在 MCP 伺服器中使用 `madeWith: false`。
:::

::: details 記錄中的品牌技能、品牌頁面與合作夥伴公司
**品牌技能。** 代理列出自己遵循的[品牌技能](/info/brand-skills.html)時，記錄會包含每項技能與修訂編號，例如 *Guided by: acme-brand 1.0*。Lolly 不會依技能檢測作品。清單只來自 [MCP 伺服器](/info/mcp.html)的 `brandSkills` 引數，因此在應用程式中製作的作品沒有這份清單。內部技能的文字絕不會記錄。由 MCP 伺服器產生的 PDF 或 JPEG，只會將清單放在 Content Credential 中，因此請為這些檔案傳入 `c2pa`。

**品牌頁面。** 設計系統的發布者可以將[品牌頁面](/info/brand-page.html#lead-back-from-your-files)的網址加入記錄。這項設定預設為關閉，複製或匯入設計系統時也會是關閉狀態。受管理的設計系統會保留管理者設定的網址。

**合作夥伴公司。** 透過 Lolly Work 合作夥伴計畫製作的作品，會記錄公司、計畫與公司資料的修訂編號，例如 *Partner: Northwind IT (Resellers, EMEA)*，以及合作夥伴套件的修訂編號。不會記錄人員、聯絡資料、地址或貨幣。請見[檔案中的合作夥伴記錄](/info/manage/partner-programmes.html#the-partner-record-in-files)。

取消勾選**設計系統**卡片，即可略過以上所有項目。
:::

::: details 各種格式將設計系統記錄存在哪裡
- **Content Credential：**`tools.lolly.export` 宣告中的 `designSystem`、`designSystemLabel`、`designVersion`、`themes`、`brandSkills` 與 `brandPage`。
- **PNG、JPEG、WebP 與 JXL：**相同的數值，以 `lolly:` 屬性存在 XMP 封包中，命名空間為 `https://lolly.tools/ns/export/1.0/`。
- **SVG：**相同的 `lolly:` 屬性，存在 `<metadata>` 區塊中。
- **PDF：**關鍵字，例如 *Design system: Acme* 與 *Colourway: Beach*。

HTML、Markdown 與 CSS 只將記錄放在 Content Credential 中。CSV、JSON、行事曆檔案、EPS、EMF、DXF 與 BMP 無法保存記錄，因此不會出現這張卡片。命令列在沒有瀏覽器的情況下繪製的 PNG，也只將記錄放在憑證中。
:::

::: details Content Credentials (C2PA)
Content Credential 是經過簽署的 [C2PA](https://c2pa.org) 記錄，說明檔案由什麼工具在何時製作。之後若更改檔案，記錄會顯示為已損壞。幾乎所有工具都會勾選 **C2PA** 卡片。取消勾選卡片，或在連結中使用 `c2pa=off`，即可不加入憑證；這時 SVG 也會失去內部圖稿的憑證。Lolly 在你的裝置上簽署，金鑰絕不會離開裝置。

**格式。** PDF、PNG、APNG、JPG、GIF、SVG、SVGZ、TIFF、WebP、AVIF、MP4、WebM、HTML、Markdown、CSS、MP3、WAV、M4A、OGG、Opus 與 FLAC，以及 ZIP 中的上述各種檔案。ICO、EPS、EMF、DXF、BMP、PowerPoint、Office 格式，以及其他文字與資料格式無法加入憑證。WebM、OGG 與 Opus 檔案中的憑證只有 Lolly Verify 能讀取。其他讀取工具需要先將 SVGZ 解壓縮。

**憑證記錄的內容**

- 工具、應用程式與時間，以及 Lolly Design 頁面由哪個渲染器繪製。
- [設計系統與配色方案](#the-design-system-record)。
- 你的設定。選單選項、數字、開關與色彩會照原樣記錄。你輸入的標題、姓名、備註、連結與日期只記錄為指紋，因此沒有人能從檔案中讀出文字。
- 你的姓名與電子郵件（作為作者），只有在**設定 → 偏好設定 → 你的資料**中開啟**使用我的資料來建立**時才會記錄。
- 頁面上本身帶有憑證的圖片，以及其中記錄的任何 AI 來源。在 Darkroom、濾鏡與 Lolly Asset Export 中，圖片會記錄為原始檔。
- 影片或音訊匯出中的[已署名作品](#source-credits)（例如表情符號）與[已儲存的曲子](/info/generated-music.html#what-a-track-records)。只有在開啟**使用我的資料來建立**時，才會記錄曲子的作者。
- 從[錄音](/info/batch.html#start-from-a-recording)剪出的片段：錄音的檔名與指紋，以及片段的起點與終點。不會包含文字內容、說話者與資料夾。
- 來自 Lolly Work 的[核准](/info/work-approvals.html#review-an-exported-file)（如有記錄）：核准 id、日期與受審檔案的指紋。不含姓名、電子郵件或留言。
- 從[意圖](/info/visual-intent.html#what-goes-in-the-file)製作的檔案：用途、工具與語言。提示只記錄為指紋，除非執行渲染的人或代理要求記錄文字。

**其他人會看到什麼。** Adobe 應用程式、`c2patool` 與 contentcredentials.org/verify 都能讀取憑證。它們會將簽署者顯示為 *unverified*（未驗證），因為金鑰是在你的裝置上產生的。若要以[已驗證的身分](/info/content-credentials-identity.html)簽署，請在**設定 → 偏好設定 → Content Credentials** 中註冊。

若要檢查檔案，請將檔案拖放到 [Lolly Verify](/#/verify)，或執行 `lolly validate <file>`。設有密碼的 PDF 無法加入憑證。用來更改你自己檔案的工具程式不會加入憑證。
:::

::: details 來源署名
如果設計使用了別人的作品，例如一套表情符號，憑證會記錄該作品、創作者、授權與更改之處。**內容宣告**中的**來源致謝**列會在下載前顯示每個來源的要求。下載後，Lolly 會讀取檔案以確認署名。如果授權提供不同選擇，會有卡片顯示選項。Lolly 絕不會阻止下載。在以單一 SVG 繪製的工具中，表情符號來自你的裝置，因此沒有署名。[創作權利與署名](/info/creative-rights.html)列出各種授權。
:::

<!--i:eti-lock-->
## 密碼保護

若要為 PDF 或 ZIP 加上密碼，請在**內容宣告**中開啟**密碼**並輸入密碼。機密檔案請選擇 **Strong: Encrypted AES-256**。**Weak: Simple Password** 只能防止別人隨手開啟。

::: details 各種鎖定方式的適用範圍
- **Weak PDF：**40 位元 RC4，適用於沒有印刷標記或出血的 RGB PDF。密碼必須是純 ASCII，而且只計算前 32 個字元。
- **Strong PDF：**AES-256（PDF 2.0），適用於任何 PDF，包括 Print PDF 與批次 ZIP 中的 PDF。Print PDF 會保留 CMYK、標記與輸出意圖，但無法宣告 PDF/X-4。
- **ZIP：**ZIP 匯出、「專案」中的資料夾或批次。密碼會鎖定其中每個檔案，使用 ZipCrypto（Weak）或 AES-256（Strong）。其中的 PDF 也會以 AES-256 鎖定。

密碼留空表示不鎖定。Lolly 絕不會將輸入的密碼寫入連結。含有 `?password=` 的連結只能使用一次，Lolly 會從網址中移除密碼（[password 的詳細說明](/info/url-parameters.html#more-on-password)）。

若要為分享連結加上密碼，請見[分享連結](/info/using.html#the-link)。
:::

<!--i:eti-link-->
## 複製、分享或傳送

- <!--i:photos--> **複製**會將檔案放到剪貼簿。如果瀏覽器無法複製圖片，Lolly 會改為下載檔案。
- <!--i:folder--> **Keep editable** 會將設計儲存到「專案」，方便日後更改。
- <!--i:link--> **分享**會建立[連結或 .lolly 檔案](/info/using.html#sharing-your-work)。
- <!--i:upload--> **傳送給**會將檔案放到你已連接的服務，例如 Google 雲端硬碟。
- <!--i:layers--> **More ways to save and reuse** 中有 **Save to Projects folder…**、**Save output to Assets** 與 **Make many versions**。

::: details Google 雲端硬碟、Nextcloud、S3、Dropbox 與 OneDrive 的分享連結
傳送檔案之後，**建立分享連結**會在該服務中建立連結，不需要再次上傳。「分享」對話框中的**透過你的雲端分享**，會一次完成傳送 `.lolly` 檔案與建立連結。面板會顯示誰可以開啟連結，以及連結何時到期。

若要停止分享，請在「分享」對話框中開啟**你分享過的連結**。Nextcloud 連結可以設定密碼與到期日。S3 連結的有效期為 1 到 7 天，而且無法提前停止。Lolly 不會在伺服器上保留檔案或你的登入資料。[隱私](/info/privacy.html#every-network-request-the-app-can-make)列出每項服務會收到的內容。
:::

::: details 使用 Lolly Work 核准與交付（選用）
[使用 Lolly Work 的組織](/info/organisation.html)可以選擇成員看到的格式與設定。檔案需要核准時，**要求核准**會取代**下載**。

Lolly Work 也能將檔案交付到 S3、WebDAV 與 HTTP 目的地，並附有核准步驟、回條與稽核記錄。這種交付會將檔案傳送到組織的服務，一般下載則留在你的裝置上。營運者可以閱讀[交付指南](/info/work-delivery.html)與 [CLI 批次與自動化](/info/cli-automation.html#organisation-jobs-with-lolly-work)。
:::

::: details 連結與 CLI 使用的格式 id
在連結中使用 `format=png`，在[命令列](/info/cli.html)中使用 `--export=png`。[開啟時執行動作的連結](/info/url-export.html#every-format-value)列出所有可用的值。命令列還接受 `svgz`、`wmf`、`bmp`、`aac`、`ogg` 與 `flac`，套件格式 `rpm` 與 `tar.gz` 則會將檔案放入 Linux 套件。
:::
