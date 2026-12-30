# 匯入設計

在 Lolly Design 中開啟 Figma、Penpot、Illustrator、InDesign、Photoshop 或 Affinity 的檔案，並編輯其中的文字、形狀與圖片。檔案在你的裝置上讀取，不會上傳任何內容。

::: steps
- <!--i:eti-lolly--> **開啟匯入工具** 在 [Lolly Design](/#/tool/design) 中開啟 **Lolly 選單**，選擇**匯入設計**。
- <!--i:eti-layers--> **選擇方式** 在**匯入為**下方，選擇取代看板、新增畫板或製作影片。
- <!--i:eti-upload--> **挑選檔案** 每個圖層都會成為可編輯的方塊。
- <!--i:eti-eye--> **比較** 將字型與色彩和原始檔案對照。
:::

![Lolly Design，畫布上是一張海報，工具列頂端是 Lolly 選單](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## 選擇檔案的匯入方式

| 匯入為 | 結果 |
|---|---|
| **取代看板** | 一頁，尺寸與檔案相同。多頁的 PDF 或簡報會詢問要用哪一頁。 |
| **作為畫板** | 每一頁或每張投影片各成為一個畫板 |
| **以計時場景方式** | 每一頁各成為時間軸上的一個場景 |

<!--i:eti-image-upload-->
## 各應用程式可匯入的內容

| 應用程式 | 檔案 | 匯入的內容 |
|---|---|---|
| **Figma** | `.fig`，來自 *File → Save local copy* | 可編輯的圖層，不需要 Figma 帳號或外掛 |
| **Penpot** | `.penpot` 或 `.zip` | 畫板、圖層、頁面與群組。`.penpot` 檔案也會保留[版面配置](#penpot-layouts-kept-or-fixed)。 |
| **Illustrator** | 以 *PDF-compatible* 儲存的 `.ai`，或 `.pdf` | 向量圖稿、文字與圖片 |
| **InDesign** | `.idml`，或以[預覽功能](#indesign-files)開啟的 `.indd` 與 `.indt` | 每個跨頁與其邊界 |
| **Photoshop** | `.psd` 或 `.psb` | 文字、形狀與路徑。[其他圖層](#photoshop-files)會變成圖片。 |
| **Affinity** | `.af`、`.afdesign`、`.afphoto`、`.afpub` 或 `.aftemplate` | [畫板、形狀、文字與圖片](#affinity-files) |
| **PowerPoint** | `.pptx` | 一張投影片或全部。[為簡報換上新品牌](/info/rebrand.html)還會更改外觀。 |
| **AutoCAD 與 CAD 應用程式** | `.dxf` | [線條、曲線與文字](#dxf-drawings-and-floor-plans)，以群組形式匯入 |
| **其他任何設計應用程式** | `.svg` | 形狀、文字與圖片。在 Figma 中，匯出前請取消勾選 *Outline text*。 |

::: details Premiere、Final Cut 與 Bannerbear 檔案
- **Premiere** 與 Final Cut Pro 7：`.xml` 檔案，或 Lolly 的 XML 與媒體 ZIP。[Premiere XML 交換](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL、OpenTimelineIO 與 Final Cut Pro X**：`.edl`、`.otio` 或 `.fcpxml` 檔案（1.8 至 1.11）。[EDL、OpenTimelineIO 與 FCPXML 交換](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**：V5 圖片範本，格式為 `.json`。[Bannerbear 範本](#bannerbear-templates)

若是時間軸檔案，請選擇**取代看板**。片段會在時間軸上開啟，匯入報告會列出未套用的內容。[格式](/info/formats.html#bringing-files-in)列出 Lolly 能開啟的所有其他檔案。
:::

手邊沒有檔案？開啟下面任何一個設計試試。

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## 圖層會如何處理

- **文字**仍是文字，保留字級、粗細、對齊與色彩。
- **矩形、圓形與膠囊形**仍是形狀，保留填色、不透明度與旋轉。
- **圖片**會存入你裝置上的**我的圖片**。
- 帶有漸層或混合效果的**複雜圖稿**會變成圖片，外觀保持不變。

分享之前，請先將結果與原始檔案比較。裁切過的文字、缺少的字型與 CMYK 色彩可能看起來不同。

<!--i:eti-palette-->
## 套用設計系統的字型與色彩

你沒有的字型會改用設計系統中的字型。通知會列出每項更改，並提供**新增品牌字型**按鈕。若要保留公司的字型，請在匯入之前，先到 [Lolly Design System Setup](/info/brand-studio.html) 的**字體排印**頁面加入該字型。匯入的色彩會保持原樣，直到你從調色盤中另選。

<!--i:eti-info-->
## 各應用程式的注意事項

::: details Penpot 版面配置：保留或固定
`.penpot` 檔案會保留 flex 與 grid 版面配置、巢狀群組、具名頁面、不透明度與混合模式。[Lolly Design 的版面配置](/info/design-layout.html)說明各項控制項。帶有遮罩、陰影或模糊的群組，如果能保留外觀，會變成圖片；不支援的組合則會顯示錯誤。

Penpot 較舊的 ZIP 匯出檔將每一頁存成 SVG，因此每個圖層的位置都是固定的。匯入後的訊息會說明有多少個版面配置變成固定位置。匯出成 SVG 的單一畫板也以相同方式匯入，但不會顯示訊息。
:::

::: details InDesign 檔案
**`.indd` 與 `.indt` 的匯入是預覽功能。** 間距、樣式與效果可能與 InDesign 不同，匯入報告會列出警告。結果很重要時，請從 InDesign 匯出 `.idml` 檔案（*File → Export → InDesign Markup*），再匯入該檔案。

Lolly 會在你的裝置上轉換檔案，不需要 InDesign。可開啟 InDesign 2.0 及以上版本的檔案，在應用程式中上限為 100 MB，在終端機中為 128 MB。轉換過程可以取消。

- **保留：**段落與字元樣式、主版頁面項目、表格、清單、填色、筆畫、圓角、不透明度與混合模式。
- **近似處理：**左右對齊的文字會改為靠左對齊。含有多種字級或字型的文字框會使用最常見的那一種。漸層使用第一個顏色。串接多個文字框的內文會全部放在第一個文字框。合併的儲存格會失去內框線，圓角以外的轉角形狀則繪製為圓角。
- **不納入：**段落前後間距、縮排、全大寫、小型大寫字、上標、下標、水平縮放、傾斜、文字繞圖、陰影、其他效果、文字框內的垂直對齊、表格樣式，以及錨定在文字中的物件。報告會列出每一項的數量。
- **缺少照片時：**在導覽器中選取照片名稱，在檢查器中選擇**設定圖片**，再上傳原始檔案。

在終端機中，`lolly adobe indd document.indd --output=document.idml` 會轉換檔案，`lolly adobe idml document.indd` 則會列出每個跨頁。這個轉換器是根據範例檔案撰寫的。[來源與注意事項](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop 檔案
Lolly 可以開啟 8、16 與 32 位元的 RGB、灰階、CMYK 與 Lab 文件，並以 8 位元顯示。Lolly 無法讀取的文字、效果與智慧型物件會變成圖片或近似結果。我們沒有驗證結果是否與 Photoshop 一致，因此請自行比較。

在終端機中，你可以檢查檔案、保留一份原封不動的副本，或製作 Lolly Design 文件：

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

最後一個命令會將每個圖片圖層以 PNG 寫入 `media`，因此 `lolly package design.json --asset-dir=media` 就能製作 `.lolly` 檔案。[Lolly Darkroom](/info/darkroom.html) 也能開啟 Photoshop 與 GIMP 圖層來調色。
:::

::: details Affinity 檔案
Affinity 1、2 與 3 的檔案可以在你的裝置上開啟，不需要 Affinity。

- **保留：**畫板（或頁面）、群組與其名稱、不透明度、常見的混合模式、矩形、可編輯節點的曲線、單色與漸層填色、筆畫、投影、文字樣式、表格與圖片。
- **不納入或近似處理：**斜角、模糊、光暈與其他效果、調整、即時濾鏡、遮罩、主版頁面、曲線內側或外側的筆畫，以及 CMYK 圖片的色彩描述檔。匯入報告會列出每一項與數量。
- **文字**會重新排版，因此換行位置可能改變。缺少的字型會改用最接近的字型。

Affinity 沒有公開檔案格式。這個讀取器是在 AI 協助下，根據公開說明撰寫的，沒有在 Affinity 中檢查過。如果無法讀取圖層，檔案會以單一圖片開啟，並附上說明。結果很重要時，請從 Affinity 匯出 SVG 或 PDF。

檔案上限為 96 MB，解碼後最多 3,200 萬像素。素材庫、筆刷與樣式無法開啟。在終端機中，`lolly affinity file.afdesign` 會印出詳細資料，`--preview=preview.png` 會寫出預覽，`--output=design.json` 則會寫出圖層。[來源與出處](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF 圖面與平面圖
可開啟由 AutoCAD R12 至 2018 儲存的 ASCII 與二進位檔案。每個 DXF 圖層會成為一個群組，每段文字會成為一個文字方塊。圖面會縮放到長邊約 2,400 像素。匯入報告會以「一個像素等於 N mm」說明實際比例。沒有單位的檔案會以公釐讀取。

- **不納入，但會在報告中計數：**外部參照（XREF）、圖紙空間配置、檢視埠、關閉或凍結的圖層、剖面線、實體、引線與圖片。外部參照請當作獨立檔案開啟。
- **字型：**Lolly 無法繪製 SHX 字型，因此這類文字會使用預設字型。
- **限制：**32 MB、200 萬個群組碼、250,000 個圖元、10,000 個圖塊與 2,000 個 Lolly Design 圖層。圖塊最多展開八層。

在終端機中，`lolly dxf plan.dxf` 會印出報告。`--output=plan.svg` 會寫出預覽，`--output=plan.json` 會寫出方塊，`--layers=WALLS,DOORS` 則只保留這些圖層。
:::

::: details Bannerbear 範本
下載 V5 範本的 JSON，或讓 [`lw render-api inventory`](/info/work-move-from-render-api.html) 為每個範本保留一份副本。在這裡開啟檔案，或執行 `lolly import template.json`。

- **保留：**文字、矩形、圓形與圖片框，以及它們的位置、大小、旋轉與不透明度。圖層名稱會成為 id，因此舊的請求可以沿用相同名稱。
- **近似處理：**SVG 形狀會變成一般方塊，等你放入圖稿。
- **列出但不納入：**圖片與字型會列出，但不會下載。QR Code、條碼、評分、Lottie、音訊波形、動態背景、群組、隱藏的圖層，以及沒有固定方塊的圖層都不納入。

這項匯入功能是根據 Bannerbear 的公開文件建置的，沒有用實際帳號執行過。請將結果與範本的預覽比較。Bannerbear V2 與 Placid 只提供欄位名稱與預覽，因此這些範本請對照預覽重新製作。
:::

<!--i:eti-film-->
## 製作成影片

選擇**以計時場景方式**，或將檔案拖放到工具庫，再選擇**用它的影格製作影片**。每個畫框、畫板或頁面會依序成為一個片段。修剪片段、加入音樂或旁白，再匯出 MP4、WebM、GIF 或 APNG。[序列編輯器](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## 接下來

- [依規則分享設計](/info/create-a-tool.html)：讓其他人更改文字與圖片。
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc)：為匯入頁面的圖層加入動畫。
- [製作多個版本](/info/batch.html#make-many-versions-of-one-design)：試算表的每一列各產生一個完成的檔案。
- [匯出檔案](/info/exporting.html#word-opendocument-and-indesign)：印刷、網頁與 InDesign IDML。
- [設計權杖](/info/design-tokens.html)：從 Penpot 或 Tokens Studio 帶入你的色彩。

<!--i:eti-shield-check-->
## 限制與安全

- 檔案上限為 100 MB，Lolly Design 文件最多可有 20,000 個圖層與 256 頁。
- SVG 圖稿上限為 2,000 個元素。Lolly 會顯示警告，並略過其餘部分。
- Lolly 會從每個 SVG 中移除指令碼、事件處理常式與外部物件，因此檔案中的程式碼不會執行。
