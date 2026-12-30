# 尋找並復原你的作品

Lolly 會將你的作品保存在你使用的瀏覽器或應用程式中。請在下表中找到你的情況：

| 你做了什麼 | 到哪裡找 |
|---|---|
| 按下**另存為**或**儲存** | [**專案**](#find-something-you-saved) |
| 按下**下載** | 你的[下載資料夾](#find-a-file-you-downloaded)，以及**素材** |
| 沒有儲存，但使用[邊做邊存的工具](#which-tools-save-as-you-work) | **專案**與[**歷史記錄**](#go-back-to-an-earlier-version) |
| 沒有儲存，使用的是其他工具 | 當時工作的分頁，直到你關閉分頁為止 |
| 在應用程式中刪除 | [**垃圾桶**](#get-back-something-you-deleted)，保留 30 天 |

::: figure find-your-work-places
Lolly 將你的作品保存在哪裡
:::

開啟[同步](/info/sync.html)後，你的其他裝置上也會有你的作品。

::: details 在 Lolly Work 中尋找共用作品（選用）
登入組織的 Lolly，查看**專案 → 團隊專案**。無論使用哪部裝置，都能看到你有權存取的工作階段。登入不會找回你個人的作品。

在[工作協作](/info/collaborate.html#collabs-through-lolly-work-optional)中，請等到出現 **Saved to work** 再離開。如果找不到共用專案，請確認你位於正確的工作區，再向其營運者詢問存取權限。清除瀏覽器資料不會移除組織伺服器上的副本。
:::

<!--i:eti-search-->
## 尋找已儲存的內容

1. 按下工具左上角的**首頁**。
2. 開啟**專案**分頁，在手機上是資料夾圖示。
3. 開啟專案的資料夾，或在畫面底部的搜尋列中輸入。

項目會使用你輸入的檔名；若未輸入，則使用工具名稱。開啟項目會恢復所有設定。

如果找不到項目：

- 查看[垃圾桶](#get-back-something-you-deleted)。
- 在資料夾中搜尋時，範圍是該資料夾與其子資料夾。選擇**搜尋所有專案…**即可搜尋其餘部分。
- 另一個瀏覽器、無痕視窗或另一部裝置一開始是空的。請使用[同步](/info/sync.html)，或[搬移你的作品](#move-your-work-to-another-device)。
- 確認目前開啟的是哪個帳號與工作區。

::: details 使用「專案」

- **資料夾。** 將工作階段放入資料夾，也可以在資料夾中再放資料夾。將圖磚拖到資料夾上，或選擇**移至…**。之後的訊息會提供**復原**。
- 右上角滑桿圖示的**檢視選項**提供**格線**、**卡片**與**清單**。可以依名稱、新增日期、上次修改、大小排序；在資料夾中還可以依工具排序。
- **新增資產**會開啟選擇器。選擇**範本**，即可從已儲存的範本開始。
- 在電腦上**選取多個項目**：勾選圖磚、拖曳框選，或按住 Shift 再點擊。然後選擇**算繪選取範圍**、**移至…**、**新增資料夾**或**刪除**。
- **一起編輯**會並排開啟二到八個工作階段。**以試算表編輯**會將選取的項目以列的形式開啟在批次格線中。
- **算圖資料夾**會將資料夾與其子資料夾中的所有工作階段匯出為一個 `.zip`。
- **圖磚的選單**有**分享連結**、**重新命名**、**重複**與**移至…**。在圖磚上按右鍵，或在手機上按 **•••**。連結不包含你裝置上的圖片。請見[分享你的作品](/info/using.html#sharing-your-work)。
- **檢視工作階段**只會顯示以特定工具製作的作品。請先在工具庫中勾選工具。

![「專案」中的檢視選項](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## 如果你關閉了分頁或離開了工具

- **你關閉了分頁。** 未儲存的作品會消失，但[邊做邊存的工具](#which-tools-save-as-you-work)除外。請從**專案**開啟該作品。
- **你重新載入了頁面。** 你的設定會恢復。如果工具不會邊做邊存，來自裝置的圖片與檔案，以及超過 150 個字元的單行文字都會遺失。
- **你在應用程式中按了首頁或返回按鈕。** Lolly 會詢問如何處理未儲存的編輯。**Save & leave** 會儲存，**仍要離開**則會捨棄。

::: warning 關閉分頁不會先詢問
關閉分頁、重新載入與瀏覽器本身的返回按鈕都不會詢問。離開工具之前，請按下**另存為**，或匯出面板中的**儲存**。
:::

**如果你不小心選了「仍要離開」**，請開啟**歷史記錄**頁面，在**變更**下找到這些編輯，再按下**以副本開啟**。歷史記錄會保留捨棄的編輯 30 天，但只限邊做邊存的工具。

::: details 哪些工具會邊做邊存
在網頁應用程式中，每個製作文件的工具都會邊做邊存，例如 Lolly Design、Lolly Chart、文字與 QR Code。你做出第一項更改時，作品就會加入**專案**。

以下工具不會邊做邊存：

- 處理你所提供檔案的工具，例如塗黑或簽署。Lolly 絕不會保留該檔案的副本。
- 用於錄製的工具，例如錄製與 Lolly Screen Capture
- 沒有內容可更改的工具，例如倒數計時
- 桌面與行動應用程式
- 與他人即時協作時的任何工具

從首頁再次開啟工具，會開始新的作品。請從**專案**開啟先前的作品。

**3D 與 Lolly Darkroom** 不會保留你載入的檔案，例如 3D 模型或 LUT。請保留原始檔案，因為工具會再次要求提供。

**開啟同步時**，作品會傳到你的其他裝置，較早的版本則留在建立它們的裝置上。

**在兩個分頁中開啟時**，會保留最後一次儲存的內容。另一份作品位於歷史記錄的**受保護的草稿**，可選擇**以副本開啟草稿**。
:::

::: details 何時需要手動儲存
編輯控制項旁的說明會指出需要保留什麼。

- **處理你檔案的工具：**請儲存設定，並保留原始檔案。
- **錄製工具，或沒有「儲存」的工具程式：**離開之前，請先儲存或下載結果。
- **你加入的私人協作：**你手上的是暫時副本。請在工作階段結束前儲存自己的副本。邀請你的人會保留文件與其歷史記錄。
:::

<!--i:eti-download-->
## 尋找已下載的檔案

請查看瀏覽器的下載清單。瀏覽器不會告訴 Lolly 檔案放在哪裡。

如果沒有出現檔案，請在離開工具之前，按下**下載**下方的**重試下載**。在 Chrome、Edge 與其他 Chromium 瀏覽器中，**儲存檔案…**可讓你選擇資料夾。

Lolly 還會保留：

- **檔案的副本**，位於**素材**的**你的上傳項目**。影片或超過 50 MB 的檔案會先詢問，zip 則不會複製。若要停止保留副本，請在**設定 → 偏好設定 → 你的算圖**中關閉**將我的算繪結果存到我的資料庫**。
- **最近 24 次下載的設定**，位於**專案**的**最近匯出**。不包含你裝置上的圖片與檔案。

::: details 在桌面與行動應用程式中

- **桌面：**檔案會存入**下載項目**資料夾中的 **Lolly** 資料夾。按下**下載**下方的**在資料夾中顯示**，或從 **Window** 或 **Exports** 選單中選擇 **Open Exports Folder**。同名的第二個檔案會存成「name (1)」。
- **iPhone 與 iPad：**圖片與影片會存入**照片**。所有檔案也都在**檔案** App 的 **Lolly** 資料夾中。Lolly 可以將項目加入「照片」，但無法讀取你的圖庫。其他檔案，或沒有權限時，會開啟分享表單。若要更改權限，請在裝置上開啟**設定 → Apps → Lolly → 照片**。
- **Android：**會開啟分享選單，由你選擇檔案的去處。

在 iPhone、iPad 與 Android 上，新檔案會取代先前同名的檔案。
:::

<!--i:eti-history-->
## 回到較早的版本

在[邊做邊存的工具](#which-tools-save-as-you-work)中：

1. 按下**歷史記錄**，也就是**復原**與**取消復原**旁的時鐘按鈕。在手機上，請先按 **•••**。
2. 依日期與時間找到版本。
3. 按下**以副本開啟**。副本會放在**專案**中，你原本開啟的作品不變。

若要保留某個版本，請按下 **Name version**，輸入名稱，再按 **Keep milestone**。

在任何工具中，**復原**都能逐步退回最近 100 次更改，直到你離開工具或重新載入。開啟同步時，[**還原較早的副本**](/info/sync.html#how-sync-keeps-your-work-safe)會將裝置上的所有內容還原到較早的某一天。

::: details 歷史記錄面板與歷史記錄頁面
**面板。** 在 Lolly Design 中，**歷史記錄**位於頂部列。在沒有**復原**的工具中，它位於**首頁**旁。

- **自動檢查點**是工作時自動建立的記錄。**已儲存的版本**是你儲存的時間點。
- **受保護的草稿**存放兩個檢查點之間的最新編輯。
- **Lolly Compare** 與**檢查資產**可協助你選擇版本。
- **此裝置上的全部歷史記錄**會顯示每件作品。

**頁面。** 在網頁應用程式中，按下首頁右上角的時鐘按鈕，或開啟 `#/history`。

- **最近**列出你的作品，並提供**繼續**。
- **變更**列出檢查點、下載項目與 Convert 結果。下載項目提供 **Reopen settings**。
- **Milestones** 列出已命名的版本。

在桌面與行動應用程式中，時鐘按鈕會開啟**您最近的作品**，列出最近儲存的工作階段與匯出檔。

**版本保留多久。** Lolly 會保留自動檢查點：最近一小時每分鐘一份，最近一天每小時一份，30 天內每天一份，之後每週一份。已儲存與已命名的版本全部保留。刪除作品時，它的版本會移到**垃圾桶**。

歷史記錄已滿時，Lolly 會先移除 30 天未開啟的作品中最舊的自動檢查點。你儲存的內容仍會保留為目前的作品；如果無法將它保存成版本，歷史記錄會顯示說明。
:::

<!--i:eti-folder-move-->
## 將作品搬移到另一部裝置

| 想要 | 使用 |
|---|---|
| 讓各裝置保持一致 | [同步](/info/sync.html) |
| 一次搬移所有內容 | 下方的**匯出我的資料** |
| 傳送一個設計或專案 | [.lolly 檔案](/info/using.html#the-lolly-file) |

1. 在舊裝置上，開啟**設定 → 偏好設定 → 儲存空間**，在**移至其他裝置**下方按下**匯出我的資料**。你會得到一個 `.zip` 檔案。
2. 將檔案複製到新裝置。
3. 在新裝置的同一位置按下**匯入資料…**，選擇檔案，再按**匯入**。

匯入不會刪除任何內容。兩部裝置都有的項目，會保留較晚儲存的那一份。新裝置上的個人資料會保留，空白欄位則會補上。

::: details 備份檔案包含哪些內容

- **檔案中包含：**個人資料、資料夾、垃圾桶、範本與最愛；已儲存的工作階段；上傳的圖片、字型與標誌；下載檔案的副本；設計系統；偏好設定；Convert 結果；以及網頁應用程式的版本歷史。
- **檔案中不包含：**登入資訊、金鑰、同步通關密語、最近下載清單、離線下載內容與 AI 模型。
- **版本歷史**只存在於這個檔案，不在同步副本或 `.lolly` 檔案中。如果歷史過大，會略過最舊的自動檢查點，並在匯出時顯示數量。
- **同步副本**也能用**匯入資料…**開啟。加密的副本需要你的通關密語。
- **Export my data & render everything** 會另外加入一個 zip，將每個已儲存的工作階段輸出為成品檔案。
- **終端機應用程式**有自己的備份格式，其他應用程式無法讀取。

[資料傳輸](/info/data-transfer.html)說明完整格式。
:::

<!--i:eti-globe-->
## 如果你清除瀏覽器資料

::: warning 清除這個網站的資料會移除你的作品
Lolly 無法找回你的作品。請先在**設定 → 偏好設定 → 儲存空間**按下**匯出我的資料**，並將檔案保存在其他地方。
:::

你會失去已儲存的作品、圖片、字型、設計系統、版本歷史與離線下載內容。你下載過的檔案、**匯出我的資料**產生的檔案、[同步](/info/sync.html)副本與分享過的連結都還在。

![手機上「設定」中的儲存空間](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

「儲存空間」底部的**清除我的所有資料**會要求你輸入確認文字，並關閉同步。接著會從瀏覽器移除相同的內容，連同你的個人資料、設定、垃圾桶、Convert 結果與 AI 模型。

**空間不足時**，瀏覽器可能會自行清除 Lolly 的儲存空間。若要請瀏覽器保留你的作品，請開啟**設定 → 偏好設定 → 可離線使用**，按下**保護下載內容**。如果看到 **Protected**，表示瀏覽器已同意。如果沒有，請保留一份最近的匯出檔。

清除網頁瀏覽器的資料不會影響桌面與行動應用程式。[設定](/info/dashboard.html#storage)中有可以釋放空間的按鈕。

::: details 桌面與行動應用程式將已儲存的工作階段放在哪裡
每個已儲存的工作階段各有一個檔案，放在 `saved-state` 資料夾中：

- macOS：`~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows：`%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux：`~/.local/share/tools.lolly.Desktop/saved-state/`，或 `$XDG_DATA_HOME` 下的相同路徑
- iPhone、iPad 與 Android：位於應用程式自己的儲存空間，「檔案」App 不會顯示

工作階段的圖片位於 `saved-state/previews/`。上傳的圖片與設計系統位於應用程式的內部儲存空間。終端機應用程式與命令列[讀取相同的資料夾](/info/cli-reference.html#where-saved-sessions-live)。
:::

<!--i:eti-trash-->
## 找回已刪除的內容

在刪除後出現的訊息中按下**復原**即可。如果晚一點才發現，請在 30 天內：

1. 開啟**垃圾桶**，位於**專案**、**素材 → 你的上傳項目**，或**設定 → 偏好設定 → 儲存空間**。
2. 按下項目旁的**還原**，它就會回到原本的資料夾。

已儲存的工作階段、資料夾、上傳內容與字型會移到垃圾桶，工作階段在那裡仍保有版本歷史。**永久刪除**與**清空垃圾桶**會將項目永久移除。

::: warning 有些刪除會立即生效
刪除設計系統、標誌或個人資料照片時，不會移到垃圾桶。命令列與終端機應用程式也會立即刪除。
:::

垃圾桶裡沒有的內容，可以用**匯出我的資料**產生的檔案，或同步中的**還原較早的副本**找回。
