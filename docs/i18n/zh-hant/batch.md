# Lolly Batch 與 Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** 為同一個設計製作多個版本，例如每個城市各一張海報。**Lolly Multi-edit** 則將同一項更改（例如新的日期）套用到多個已儲存的設計。

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## 為同一份設計製作多個版本

::: steps
- <!--i:eti-image--> **選擇設計。** 在工具的匯出面板中按下 **Make many versions**，或開啟 [Lolly Batch](/#/batch) 並選擇範本。
- <!--i:eti-table--> **填入各列。** 直接輸入、貼上試算表的儲存格，或按下**匯入 CSV**。
- <!--i:eti-eye--> **查看某一列。** 按下該列範本旁的眼睛圖示。
- <!--i:eti-download--> **按下「渲染」。** 所有列會打包成一個 `.zip` 下載。
:::

![Batch 表格中有四張證書，每列一個姓名](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

若要製作涵蓋多個管道、尺寸與語言的行銷活動，請使用 [Content Matrix 與 Campaign Factory](/info/content-factory.html)。

::: details 從 Excel、Google Sheets 或 Airtable 填入各列
- **貼上**一整塊儲存格，或匯入 `.csv` 或 `.xlsx` 檔案。匯入時可以新增列，也可以取代整個批次。
- **連接試算表：**從**更多動作**選擇 **Connect sheet**，可連接 Google Sheets、Airtable 或活頁簿。
- 格線下方的**欄數**會顯示更多輸入項。每欄的 **Fill** 按鈕會填滿整欄，該處的**設計權杖**可將色彩或尺寸連結到權杖（[一次連結多份文件](/info/token-workflows.html#link-many-documents-at-once)）。
- 如果貼到含有匯出設定的儲存格，Lolly 會詢問每一欄要填入哪個輸入項。
:::

::: details 設定檔名、格式與尺寸
**渲染**旁的**匯出設定**包含 ZIP 檔名、預設格式、單位與 DPI。你也可以在那裡將各列匯出為 CSV，或傳送到列印拼版。

開啟**欄數**可為每列設定各自的寬度、高度、單位與 DPI。有自己格式、尺寸或檔名的列不會使用預設值。
:::

::: details 選取列與儲存格
- **列。** 勾選一列，或按住 Shift 再點擊另一個核取方塊來選取範圍。最上方的核取方塊會選取整頁，**Select all *N* rows** 會加入其他頁。接著使用 **Apply to selected**、**Edit input**、**重複**、**移除**、**Export selected CSV** 或 **Print selected rows**。**Undo remove** 會還原最後移除的列。
- **儲存格。** 拖曳、按住 Shift 再點擊，或使用 Shift+方向鍵。**複製儲存格**（Ctrl+C 或 Command+C）會複製內容，供試算表使用。貼上單一數值會填滿所有選取的儲存格。
- **按鍵。** Enter 會編輯儲存格。Shift+Space 會選取整列。Ctrl+A 或 Command+A 會選取每一頁的所有儲存格；從核取方塊按下時，則會選取所有列。Escape 會清除選取範圍。
:::

::: details 儲存批次，或將資料夾開啟為列
**工作階段**會將格線中的所有列存成「專案」中的一個批次。同一選單中的 **Folders…** 會開啟「專案」中的資料夾，每件已儲存的作品各占一列。
:::

::: details 重複使用相同設定
下載之後，匯出面板中的 **Make another** 提供兩種選擇。**Same settings with a different file** 會保留輸出設定。**A different use for this piece** 會在 Batch 中開啟設計，讓你更改尺寸或格式。

若要在 Batch 中儲存設定組合，請選取列並開啟**更多動作** → **Saved setups**，或按 **Alt+Shift+R**。設定組合包含範本版本、格式、尺寸、單位、DPI 與你勾選的設定，不含內容。**Pin** 最多可保留十組，列在最近使用的十組旁邊。

渲染之前，**Apply to selected** 會顯示檔名、尺寸與範例。如果某一列失敗，**重試**會再次渲染原本的內容。若要使用修正後的內容，請編輯該列，再選擇 **Review corrected row**。
:::

::: details 使用 Batch 或算圖資料夾
若要不經格線直接重新渲染已儲存的作品，請在「專案」中選取作品並選擇**算繪選取範圍**，或選擇**算圖資料夾**（[尋找已儲存的內容](/info/find-your-work.html#find-something-you-saved)）。
:::

### 從錄音開始

將演講或訪談變成引言卡與音訊圖。

1. 選擇**更多動作**，再選擇 **Start from a recording**，然後挑選音訊或影片檔案。
2. **播放**每個段落，勾選要保留的段落。
3. 選擇 **Quotes**、**Audiograms** 或兩者，再按**新增**。每個段落會成為一列。

請檢查姓名與數字，因為語音辨識可能會聽錯。

::: details 檔案大小、語音模型與 Content Credentials
Lolly 會在你的裝置上找出段落。第一次執行時會下載語音模型。檔案上限為 250 MB。段落上的箭頭可以逐字移動起點與終點。

引言列會將講者姓名留空，由你填寫。音訊圖列帶有字幕，會渲染為 MP4，其中的聲音片段會存入你的素材。

勾選 **Content Credentials** 時，每個片段與音訊圖都會[記錄來源錄音](/info/exporting.html#content-credentials-c2pa)。在終端機中，請使用 [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording)。
:::

### 各列的配色方案與主題

你可以在 CSV 的 `_themes` 欄為每列指定配色方案，或淺色與深色。例如 `{"":"dark","colourway":"beach"}`。格線目前還沒有對應的控制項。來自已儲存作品的列會保留該作品儲存時的選擇。

::: details 空白儲存格、錯誤與終端機
空白儲存格或 `{}` 會使用設計系統的預設值。Lolly 無法讀取的儲存格會列為問題，該列則使用預設值。

在終端機中，`lolly batch rows.csv --document=card.json` 會讀取同一欄。

- `theme` 欄填入一個名稱，例如 `beach` 或 `dark`。如果設計系統沒有這個名稱，批次會在寫出任何檔案之前停止。
- `--theme=<name>` 或 `--_themes=<json>` 會套用到每一列，但以各列自己的儲存格為優先。
- `--export=<format>` 或 `--format=<format>` 會設定每一列的格式，但以各列自己的 `format` 儲存格為優先。
- `--themes` 會為每個主題各寫一個檔案，因此不能與批次一起使用。
:::

### 為各列指定語言

內建文字的工具（例如證書）可以使用 `language` 欄，填入 `de`、`ja` 或 `ar` 等代碼。內建文字與日期就會使用該語言。阿拉伯文與烏爾都文會由右至左排列。空白儲存格會使用應用程式的語言；沒有翻譯的語言則以英文印出。

### 翻譯各列

1. 勾選要翻譯的列，按下 **Translate**。
2. 挑選語言。每一列會為每種語言各產生一份副本。
3. 開啟 **Exceptions**。直接在表格中修正草稿，或按下 **Accept**。

電腦上的 Chrome 與 Edge 會在你的裝置上撰寫草稿，你的文字不會傳送到任何地方。在其他瀏覽器中，副本會保留原文，由人來翻譯。

::: details 會翻譯哪些內容，以及如何與譯者合作
第一次使用某種語言時，瀏覽器會下載該語言。

連結、`{{placeholders}}`、列中姓名欄位的姓名，以及設計系統 **Writing** 頁面中的名稱都會保持原樣。列中的表格，以及沒有具名欄位的 Design 圖層，會保留原文。

**Exceptions** 會列出尚無人接受的草稿、有變動的數字，以及被截斷或非常小的文字。它不會找出遮住其他內容的文字，因此也請查看預覽。

若要交給譯者，請再次按下 **Translate** 並選擇**匯出**。譯者填寫 CSV 的翻譯欄後，用**匯入**就能將文字放回對應的列。
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## 一起編輯數份已儲存的設計

1. 在**專案**中選取二到八個已儲存的設計，選擇**一起編輯**。在 Batch 中，則選取列並選擇 **Edit side by side**。
2. 更改**共用**下的輸入項。含有該輸入項的設計都會隨之更改。
3. 點擊卡片可單獨更改那一個設計。
4. 按下**全部儲存**，或按下**全部下載**取得一個 `.zip`。

每張卡片會保留各自的配色方案，以及淺色或深色外觀。

::: details 共用輸入項、個別設計與鍵盤操作
- **共用**包含兩個以上的設計共有的輸入項。來自同一個工具的兩個設計會共用所有輸入項。
- 每個設計都有自己的摺疊卡片，內含其他輸入項、格式、尺寸與**下載**。
- 點擊設計上的文字、價格或標誌，即可前往對應的輸入項。**Alt+Click** 會前往**共用**下的同一個輸入項。
- **Alt+ArrowUp** 與 **Alt+ArrowDown** 會移到上一個或下一個設計的相同欄位。
- **篩選輸入項…**會同時縮小每張卡片的範圍。**共用**下的**輸入項動作**可在每個設計中連結設計權杖。
- **頁面**可逐頁瀏覽多頁的設計。**Play / Pause** 與時間軸會同步播放所有影片。
:::

::: details 限制
- Lolly Multi-edit 最多開啟八個設計。若有更多，請在「專案」中選擇**以試算表編輯**，在 Batch 中以列的形式開啟。
- `#/multi` 連結只能在你自己的裝置上使用，不能分享。
- Multi-edit 無法開啟資料夾，搜尋列的範圍也不包含 Multi-edit。
:::

<!--i:eti-map-pin-->
## 接下來看什麼

- [匯出檔案](/info/exporting.html)
- [範本](/info/templates.html)
- [尋找與復原你的作品](/info/find-your-work.html)
