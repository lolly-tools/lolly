# 問題與解答

常見問題，會在 `/info/start/faq.html` 渲染為手風琴式摺疊清單。

**維護方式：** 下方每個 `##` 標題都是一個問題。標題下的所有內容，
直到下一個 `##` 為止，就是答案。答案使用網站的輕量 Markdown：
以空白行分隔段落。在這裡新增、移除或重新排列問題，然後
重新執行 `pnpm run build:info`（或 `pnpm run dev:web`）。
建置會忽略第一個 `##` 之前的所有內容（此標題與這些備註）。

順序依初次使用者的需要安排：先談有沒有附帶條件，再談你的檔案，接著是取得
與執行 Lolly，再來是組織，最後是如何製作。每個問題的錨點
都由相同位置的英文問題建立，因此翻譯必須保留
英文的順序。

## 為什麼免費？有什麼附帶條件？

**我們為自己打造了 Lolly。** SUSE 需要數千個符合品牌的檔案，而且不能把任何內容交給外部服務。因此我們打造了在裝置上完成所有工作的工具，並像我們製作的其他一切一樣，以開放原始碼發布。我們持續維護，因為每天都在使用它。**沒有任何義務：** 有沒有我們，這裡的一切都能運作。

每個已發行的版本都保留它的開源授權，因此沒有人能收回你已經在使用的副本。

## SUSE 有多少內容不公開？（也就是，什麼時候會突然收回承諾）

引擎、應用程式、結構描述與通用工具都是開源的。SUSE 不公開的是自己的商標、品牌專屬工具，以及將 Lolly 連接到 SUSE 自身 IT 系統的部分。

2023 年，另一家公司關閉其企業版 Linux 原始碼時，SUSE 共同創立了 [OpenELA](https://openela.org)，讓那些程式碼維持開放。

## 為什麼取名「Lolly Tools」？

在澳洲、紐西蘭與英國，lolly 就是糖果。工具會靜靜等你拿起它；在你不使用時，Lolly 不會執行，也不會監視你。

## 為什麼到處都是綠色？

lolly.tools 開啟時使用範例設計系統 [Lolly Demo](/info/lolly-demo.html)，它的主色是綠色。你可以挑選其他[配色方案](/info/colourways.html)，或在[設定 → 設計系統](/#/settings?focus=design-systems-section)中切換到自己的設計系統。

## 可以使用自己的品牌嗎？

可以。**Lolly Design System Setup**（`#/start`）可以從一種顏色、一個設計權杖檔案或一件完成的設計建立設計系統，之後每個工具都會使用它。[加入你的品牌](/info/quickstart.html#put-your-brand-in)列有步驟。

組織提供的設計系統帶有鎖頭，而且是唯讀的。若要更改，請製作可編輯的副本。

## 昨天做的東西在哪裡？

- **你按過「儲存」或「另存為」：**在同一個瀏覽器或應用程式中，開啟首頁的**專案**。
- **你只按過「下載」：**先看看下載資料夾，再到**素材**中尋找。

[找回你的成果](/info/find-your-work.html)涵蓋每一種情況。

## 關閉分頁後，作品會不見嗎？

已儲存的作品在**專案**中。有些工具會[隨著你的操作自動儲存](/info/find-your-work.html#which-tools-save-as-you-work)，未儲存的作品也會在**專案**中。其他工具則會在你關閉分頁時遺失未儲存的作品，因此請先按下**另存為**。

## 如何更改語言？

開啟首頁上方角落的選單，選擇**語言**。Lolly 提供 27 種語言。這些指南在搜尋框旁有自己的語言按鈕。

## 如何移除照片的背景？

將照片加入**素材**，開啟照片並選擇**移除背景…**。Lolly 會儲存一份去背副本，照片則留在你的裝置上。如果背景是單一顏色，請選擇**色彩鍵**，這種方式不需要下載任何內容。

## 可以用檔案分享作品，而不是連結嗎？

可以。如果作品中有你自己的照片或大量文字，請在「分享」對話框中選擇 **.lolly** 檔案。一個檔案就包含設計、其中的圖片，以及你選擇附上的工具。

只有在你的個人資料允許時，才會加入你的姓名。除非你自行加入，否則不會附上受授權限制的圖稿。[分享你的作品](/info/using.html#sharing-your-work)說明每一個選項。

## 個人資料有什麼用途？

它們會填入需要的工具，例如徽章上的姓名。這些資料留在你的裝置上，除非你開啟該選項，否則不會寫入你的檔案。[隱私](/info/privacy.html)頁面列出同步與 Lolly Work 會傳送哪些內容。

## 如何取得行動版或桌面版應用程式？

[在你的裝置上使用 Lolly](/info/install.html) 為每種手機、平板與電腦提供指南與下載。

你的組織也可以自行建置應用程式：請見[建置指南](/info/build-guide.html)。

## Lolly 說需要 WebGPU，該怎麼辦？

Lolly 使用 WebGPU 繪製，這是目前各大瀏覽器都有的圖形功能。請依序嘗試以下方法：

1. 更新瀏覽器。
2. 在瀏覽器設定中開啟圖形加速或硬體加速，然後重新啟動瀏覽器。
3. 改用[測試過的瀏覽器](/info/supported-environments.html)。
4. 在 Mac、iPhone 或 iPad 上，[安裝應用程式](/info/install.html)。

## Lolly 可以編輯並渲染我的 Figma、Penpot、Illustrator 或 InDesign 檔案嗎？

可以。在 **Lolly Design** 中選擇**匯入設計**，再挑選檔案：Figma **.fig**、Penpot **.penpot**、Illustrator **.ai**、InDesign **.idml** 或 **.indd**、Photoshop **.psd**、PowerPoint **.pptx**、**.pdf**、**.dxf**、Affinity 文件，或**任何 SVG**。不需要帳號、外掛程式或設計應用程式的授權。

文字仍可編輯，圖片則會加入你的素材庫。[匯入設計](/info/design-import.html)列出每個應用程式能帶入哪些內容。

## 兩個人可以在沒有網際網路的情況下編輯同一份設計嗎？

可以，只要在同一個網路上，手機熱點也行。一個人以連結、QR Code 或短代碼分享邀請，另一個人接受即可。如果兩人在不同的網路上，請使用 Lolly Work。請見[一起協作](/info/collaborate.html)。

## 如何開啟或關閉某項功能？

開啟[設定 → 其他選項](/#/settings?focus=feature-flags-section)，使用其中的開關。組織可能已為你設定部分開關，這些開關會有標示。

## Utility 與工具有什麼不同？

工具用來製作新的作品。工具程式則處理你已經有的檔案，例如壓縮 PDF、轉換照片或移除隱藏資料。檔案會留在你的裝置上，因此合約或家庭照片不會傳到你不認識的網站。[看看有哪些工具程式](/info/utilities.html)。

![「工具程式」分頁，顯示 Lolly Compare、Lolly Convert、準備分享與 Lolly Verify 的卡片](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## 我們的組織可以使用 SSO、共用專案與核准功能嗎？

可以，使用 **Lolly Work**，這是由組織自行架設的開源伺服器。它提供單一登入、共用專案與素材、核准，以及稽核記錄。

如果你的組織已經有 Lolly Work，請閱讀[在你的組織中使用 Lolly](/info/organisation.html)。若要架設伺服器，請從[部署 Lolly Work](/info/work-deployment.html) 開始。

## 導入 Lolly 可能遇到什麼阻礙？

改變團隊的工作方式，比安裝花的時間更多。需要有人建立設計系統與第一批範本。先從團隊經常製作的一種作品開始，再比較舊版與新版。

[採用與治理](/info/adoption-governance.html)說明角色、試行計畫與該衡量哪些項目。

## Lolly 是用「vibe coding」寫出來的嗎？

Lolly 由人與 AI 模型共同打造。架構由人設計，程式碼由人審查，美術也由人指導。來自不同公司的多個模型協助了程式碼、研究，以及許多地方的內容。

Lolly 的相依套件若有「高」或「重大」等級的安全公告，就不能發行。例外需要核准，並寫明理由。[SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) 列出目前的例外，並說明如何回報漏洞。

建置流程也會拒絕程式碼註解、應用程式與這些文件中讀起來像機器寫的措辭，讓文字保持平實。副作用是，偵測工具可能更難分辨哪些文字出自模型。這並不是我們的本意。

**生成式 AI 揭露：**

- **LLM 撰寫的程式碼：** Opus 4.8、Gemini 3.1、Qwen3-Coder-Next、Codex Sol（此清單可能擴充）
- **LLM 探索：** Gemini 3.1、Fable、Codex Astra
- **文件：** Sonnet 5
- **開放原始碼函式庫：** 各自的作者，記載於 SBOM、註解與檔案標頭中

此清單不包含隨 Lolly 一同納入的模型。

**人類貢獻：**
- **構思、審閱與回饋：** Ravan Naidoo、Matthias Eckermann、Kelly Andrews、Ryan Kleeman、Peter Chamalian、Penpot 社群、Tim Hildred（清單未盡列）
- **架構、美術指導 & 劣質產出清理：** Andy Fitzsimon

## SUSE 品牌的工具去哪裡了？

它們放在私人儲存庫中，因為其中包含 SUSE 的商標。公開的 Lolly 有通用工具，以及一套可供你填寫的空白設計系統。

## Lolly 標誌是什麼口味？

萊姆、薄荷或青蘋果，就看你問的是誰。

## Lolly 所說的內容主權是什麼意思？

你的內容如何製作、存放與移動，又會經過哪些系統，都由你掌控。[內容自主權](/info/content-sovereignty.html)說明每一項控制及其限制。

## 我們能保留現有的 DAM 嗎？

可以。受支援的 DAM 可以繼續作為權威資料來源，由 Lolly Work 將選定的素材連接到 Lolly 工具。來源存取、允許的編輯、使用權與成品核准是分開的決策。[搭配現有的 DAM 使用 Lolly](/info/use-with-dam.html)說明這項安排，而 [SUSE 的 Brandfolder 經驗](/info/suse-brandfolder.html)記錄了導入期間的成功使用情況。
