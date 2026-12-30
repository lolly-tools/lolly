# 共融設計

你可以減少動態效果、提高對比、放大文字、隱藏色彩繽紛的預覽，並以超過 25 種語言使用 Lolly。這些設定只會改變應用程式，匯出檔保持不變。

*最後更新：2026 年 12 月 30 日*

> **我們的理念。** 開源社群包含我們所有人。任何人都能閱讀、執行與修改的軟體，
> 唯有在每個人都真的能使用時，才配得上這份開放，
> 無論他們看到什麼、聽到什麼、如何理解、說什麼語言，或相信什麼。
> 因此，我們將各種調整視為一種讚揚，絕不是妥協：
> 讓 Lolly 對某個人來說更平靜、更大聲、更大或更熟悉的偏好，
> 不是產品的降級模式。它就是產品本身，
> 在我們之中又一個人所在的地方與他相遇。

::: cards
- <!--i:eti-sliders--> **[四個開關，一張卡片](#accessibility-settings)** Reduce motion、High contrast、Large text 與 Hide colourful previews。預設全部關閉，也都不會影響你的畫布或匯出檔。
- <!--i:eti-volume--> **[更平靜或更豐富](#turning-it-down-turning-it-up)** 讓介面更安靜，或開啟聲音與音樂。每一層都有自己的開關。
- <!--i:eti-globe--> **[你的語言](#your-language)** 超過 25 種語言、由右至左的版面，而且每種語言都以自己的文字列出。
:::

<!--i:eti-pen-tool-->
## 你的作品始終屬於你

Lolly 是創作工具：大家來這裡製作能代表自己的作品。這決定了下面每一項調整的原則：**調整應用程式，絕不會調整你的作品**。

無障礙偏好設定只會改變 Lolly 自己的介面：選單、卡片、導覽與字型。它們在設計上絕不會影響工具畫布或匯出流程；只要某項偏好的樣式觸及其中任何一處，自動化測試就會讓建置失敗。

<!--i:eti-sliders-->
## 無障礙設定

Lolly 會遵循平台自己的訊號，例如系統的深色模式與減少動態效果偏好。表單欄位也會遵循系統的提高對比與強制色彩模式，iPhone 與 iPad 應用程式則會遵循系統的文字大小。除此之外，Lolly 還提供四個可自行開啟的偏好設定，都在**設定**中一張簡單的卡片上：

- <!--i:pause--> **Reduce motion** 會關閉應用程式中的轉場、滑動與動態裝飾。它絕不會覆寫作業系統的減少動態效果設定：只要其中一個開啟，應用程式就會平靜下來；關閉 Lolly 的開關，則交回系統設定決定。開啟後，在簡報模式中滑動仍會切換投影片，但投影片不會跟著手指移動。匯出的動畫則完全照原本的設計播放。
- <!--i:sunburst--> **High contrast** 會加強作品周圍的邊框、文字與焦點外框。以設計系統主色繪製的文字會達到 APCA Lc 75，鍵盤焦點外框加寬到 3px，兩側各有一圈頁面底色。你的品牌色彩與畫布會完全保持你設定的樣子。
- <!--i:font--> **Large text** 會將應用程式的文字與圖示放大五分之一，頂端列與標準控制項也會隨之加大。文件也會遵循這項設定，包括應用程式內與 lolly.tools/info。如果 iPhone 或 iPad 的系統文字較大，會採用兩者中較大的一個。
- <!--i:eyeoff--> **Hide colourful previews** 會將工具庫的預覽圖換成平靜的圖示與文字卡片，並將專案縮圖的色彩與對比減半，讓縮圖容易辨認，又不會色彩過多。進入工具後就會恢復完整色彩，因此刺激較強的圖像只會出現在你選擇工作的地方。

![「設定」中的「無障礙」卡片：Reduce motion、Hide colourful previews、High contrast 與 Large text 四個簡單的開關，各附說明提示；接著是可選右或左的「慣用手」，以及附有 Sound shape 滑桿的「聲音」開關](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Reduce motion 會讓哪些內容保持靜止
開啟減少動態效果時，無論來自系統或 Lolly 自己的開關：

- 首次造訪的歡迎畫面會直接顯示完成的棒棒糖，不會播放繪製過程；
- Lolly 的標誌在讀取檔案或套用風格時保持靜止，空白頁面中的線條動物也保持靜止；
- 工具庫的動態封面停在單一畫面；在手機上，封面通過中央時，封面瀏覽不會發出滴答回饋；
- Design 的縮放數字會立即改變，不會滾動；
- Neurospicy 播放器的視覺化效果不會啟動，音量表保持平直；
- 音樂生成器的隨機按鈕不再旋轉；
- 開啟 Jelly effects 與 Wobbly windows 時，也會遵循相同設定；
- 文件頁面也會讀取同一個開關。
:::

同一張卡片還有**慣用手**。在摺疊手機、iPhone Duo 或接近正方形的觸控螢幕上，Lolly 會以兩個窗格顯示工具，控制項則位於慣用手的另一側（[摺疊手機與 iPhone Duo](/info/using.html#foldables-and-iphone-duo)）。

你現在就可以設定：[開啟無障礙設定](/#/settings?focus=a11y-section)。在「設定」中，「無障礙」在側邊清單有自己的項目；應用程式的搜尋也能用大家常用的說法找到每個開關，例如動態、對比或放大文字。因此，即使幾乎無法閱讀目前的頁面，也能找到這些開關。

除了這些偏好設定之外，應用程式本身也支援鍵盤與螢幕閱讀器：

- **名稱與狀態。** 控制項帶有無障礙名稱與按下狀態，變更時會向螢幕閱讀器播報。
- **鍵盤操作路徑。** **Skip to content** 連結會將焦點移到頁面內容。覆蓋層可用 Escape 關閉，繪圖工具支援單鍵操作，方向鍵可微調選取的項目。鍵盤焦點清楚可見，開啟高對比時會更明顯。
- **封面瀏覽。** 在工具庫中移動封面瀏覽時，封面停下後，螢幕閱讀器會播報中央的工具與它的位置，例如「Chart, 2 of 6」。
- **首次造訪的歡迎畫面。** 它是工具庫角落的一張小卡片，不是對話框，因此不會搶走焦點：鍵盤會依閱讀順序到達其中的操作，按 Escape 則會收起。
- **開啟已儲存的文件。** 編輯器可以接受輸入時，才會播報工具名稱，因此緊接著輸入的內容不會遺失。開啟中的卡片會將焦點放在標題上，因此不小心按到空白鍵或 Enter 也不會取消開啟。
- **手機上的刻度盤。** Lolly Darkroom 在手機上顯示的刻度盤，對輔助科技來說就是標準滑桿，支援方向鍵、Page Up、Page Down、Home 與 End。
- **清楚易讀的強調色。** 應用程式以設計系統主色繪製的文字與圖示，會使用在應用程式底色上對比至少 4.5:1 的色調。

<!--i:eti-volume-->
## 調得更安靜，或更豐富

神經多樣性族群並不是只有一種需求的單一群體。同一個人，在狀態不好的日子可能受不了滿牆色彩繽紛的縮圖，換一天卻可能想要強烈的感官刺激。因此 Lolly 兩個方向都能調整，而且一律由你自行開啟：

- <!--i:moon--> **調得更安靜。** Reduce motion 與 Hide colourful previews 會將介面簡化為圖示、文字與一種強調色。對於 ADHD、自閉症或閱讀障礙者，如果覺得密集多樣的圖像難以瀏覽，這樣的導覽會平靜許多。你需要的功能（收藏、釘選、操作）在較平靜的介面中一樣也不少。
- <!--i:neurobeat--> **調得更豐富。** Neurospicy 模式是刻意加入的感官層次，提供 Lolly 邊播放邊作曲的專注音樂、可以逐一調整音量的環境音混音器、視覺化效果與介面音效，適合在豐富刺激下最能專注的人。它預設為關閉，絕不會在你要求之前播放。
- <!--i:sliders--> **聲音有形狀。** 有些人受不了濕潤的氣泡聲，有些人則受不了滴答與刮擦聲。因此「聲音」開關下方有一條滑桿，可以在兩者之間調整所有介面音效：Bouba 端是圓潤的水滴聲與低音，Kiki 端是清脆的滴答聲與金屬聲，中間則是鈴聲。每一端都不含另一端的聲音，也沒有任何介面音效使用人聲。
- <!--i:sliders--> **聲音可以分開控制。** 每一層聲音都有自己的開關，因此「畫面平靜、聲音豐富」或相反的組合都可以做到。

![手機寬度畫面上的工具程式卡片：平靜的圖示與文字圖磚，保留收藏、釘選與資訊操作](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![停靠在應用程式上方的 Neurospicy 播放器：曲名、播放控制與音量按鈕、獨立的 Effects 音量，以及 Atmosphere 混音器，其中 Wind、Birdsong 與 Crickets 已調高](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![在應用程式上方開啟的視覺化效果，將音樂畫成充滿動態的畫面，並有自己的播放與音量控制項](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## 你的語言

- <!--i:globe--> Lolly 的介面與文件已翻譯成超過 25 種語言，而且我們**依使用人數決定語言的優先順序**，而不是依市場營收：印地文、孟加拉文、烏爾都文與印尼文，和法文、德文在同一批推出。
- <!--i:convert--> 阿拉伯文等由右至左的文字，有完整的由右至左版面。
- <!--i:layers--> 每種語言各自獨立，不能互相替代。印尼文與馬來文是不同的翻譯，繁體中文與簡體中文也是不同的翻譯。語言屬性在第一次繪製畫面之前就已設定，因此漢字與備用字型會依你的語言正確顯示，不會變成其他地區的相似字形。
- <!--i:checklist--> 語言選單以各語言自己的名稱與文字列出，也可以依使用人數排序，因此不必知道英文名稱也能找到你的語言。如果瀏覽器的語言與 Lolly 不同，首次造訪的歡迎畫面也會提供語言選擇。

新的文字會在下一輪翻譯時加入其他語言。在那之前，上次翻譯後新增的文字會維持英文。

![手機寬度畫面上以阿拉伯文顯示的外觀設定：完整設計的由右至左版面，而不只是鏡像翻轉](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## 文化共融

- <!--i:palette--> lolly.tools 開啟時使用 [Lolly Demo](/info/lolly-demo.html)，也就是 Lolly 自己的示範設計系統，切換一下就能改用中性的 Lolly Starter。Lolly 的目的，就是讓你在幾分鐘內，用自己的識別、調色盤與字型取代我們的。
- <!--i:pentool--> 上傳的字型與 Google Fonts 會依各種文字系統正確排列，因此姓名、變音符號與非拉丁文字匯出時，會是正確繪製的外框，而不是缺字方框或替代字。Lolly 還沒有字型的文字系統，例如坦米爾文、衣索比亞文或敘利亞文，會以文字圖片的形式放入 PDF、EPS 或 WMF；[1.2.0 發行說明](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0)列出這些情況。
- <!--i:sparkle--> 文字中的表情符號來自你選擇的那一組，而不是機器剛好內建的那一組，每一組都有自己的署名。品牌處理重新上色時，膚色、旗幟與自訂符號預設會保持原色。
- <!--i:people--> 文案避免使用難以翻譯的慣用語與特定文化的典故，譯者收到的字串也不含標記片段。

<!--i:eti-monitor-->
## 執行 Lolly 需要什麼

網頁應用程式需要 WebGPU 才能啟動：瀏覽器必須能透過 HTTPS 建立 WebGPU 介面卡與裝置。因此部分較舊的裝置與瀏覽器無法使用，Lolly 會在開啟工具之前說明這項需求。通知會列出可用的瀏覽器，[支援的環境](/info/supported-environments.html)則列出我們檢查過的項目。

<!--i:eti-shield-check-->
## 倫理承諾

- <!--i:lock--> **架構即隱私。** 你的作品留在你的裝置上，程式碼中沒有追蹤器或分析工具，少數會用到網路的地方都列在[隱私權政策](/info/privacy.html)中。無障礙與語言偏好儲存在你自己的裝置上，只會複製到你自己建立的備份或同步副本：任何人的身心障礙狀況或語言，絕不會成為使用統計資料。應用程式確實會從自己的位址取得你所用語言的翻譯，和應用程式的其他部分一樣。
- <!--i:server--> **組織的伺服器是獨立的。** Lolly Work 伺服器由組織為成員營運，可以儲存由標籤（例如工具 id）組成的使用事件，詳細程度由組織設定，並來自組織連接的用戶端。Lolly 自己的應用程式目前不會傳送任何使用事件，這些事件也絕不包含無障礙或語言設定；請見[使用統計與儀表板](/info/work-telemetry.html)。
- <!--i:shieldcheck--> **來源可查。** 匯出檔可以帶有 Content Credentials，AI 生成的內容也會如實標示。觀眾有權知道媒體是如何製作的，創作者也應該有工具能證明作品出自自己之手。請見[我們對 AI 的立場](/info/ai-stance.html)。
- <!--i:check--> **沒有暗黑模式。** 偏好設定都是簡單的開關，在你選擇之前保持關閉，並尊重平台慣例（原生捲動、瀏覽器快速鍵、標準對話框）。
- <!--i:convert--> **對每個人的工作都有好處。** 讓工具在狀態不好的日子也能用的特性，在其他日子會讓工具更快。以限制為先的工具，幾乎不會讓你把注意力花在範本本來就該決定的事情上；裝置端渲染則讓你在網路不佳或受管控的電腦上也能繼續工作。[Lolly 的比較](/info/positioning.html)有更完整的說明。

<!--i:eti-flask-->
## 以測試約束自己

在這裡，共融設計是一項有測試把關的政策。引擎、外殼與社群工具都是公開的，因此本頁的每項說法都能在原始碼中查證；只要其中一項不成立，測試就會讓建置失敗：

- 每個無障礙屬性都是附加的，因此全部關閉時，一般使用體驗不會有任何改變；
- 任何偏好的樣式都不會影響工具畫布或匯出流程；
- 應用程式中每項偏好的兩份副本會保持一致。

當無障礙調整與功能衝突時，我們會重新設計功能。先前「隱藏預覽」設定也會把工具程式卡片上的操作一起隱藏，我們的修正方式就是保留這些操作。

如果 Lolly 有任何地方將你排除在外，無論是缺少你的語言、讓人難以承受的瞬間，或我們不自覺寫入的假設，那都是錯誤。請告訴我們：[fitzy@suse.com](mailto:fitzy@suse.com)。
