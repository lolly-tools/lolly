# 我們對 AI 的立場

Lolly 誕生於印刷機問世以來，媒體製作方式最大的變革之中。打造它的人既不對 AI 驚慌，也不為這項技術過度興奮。以下是這個專案的立場，以及每項承諾背後的機制，讓你能親自驗證，而非只能相信。

> 「我們喝水的樣子，像是水龍頭隨時會乾涸。它不會，今天的 AI，是它從今以後最差的水準。如果我們能在洪水中存活，不會是靠囤積山坡下那個生鏽水槽裡、滿是沉澱物的水，而是靠灌溉與開墾***我們的***土地，迎向繁榮的未來。」
>
> - Andy Fitzsimon，Lolly 貢獻者

![一場超級胞風暴籠罩內陸農舍，下方是水槽與棚屋，洪水已在乾燥的牧場上沖出水道](/info/the-flood.webp)

%file{Gemini_Generated_Image_vmy7thvmy7thvmy7.png} %entity{Gemini} 生成的圖片 %sig{signed by %entity{Google LLC}} %entity{Lolly} %act{opened}、%act{watermarked} 與 %act{exported to WebP}，另存為 %file{the-flood.webp} %detail{10.6 MB down to 0.8 MB} %sig{signed by %entity{Lolly}} [立即驗證](/#/verify?src=%2Finfo%2Fthe-flood.webp)

既然本頁主張精確很重要，就把這件事說清楚：上方圖片是生成的，不是拍攝的。沒有相機對準那間農舍，因為那間農舍並不存在。它描繪澳洲昆士蘭的鄉間，提示詞來自英國，圖片在美國的資料中心生成。它試圖忠於一個地方，卻不是該地的實際記錄；這個區別正是圖片帶有 Content Credentials 的全部原因。

檢查檔案時，你會看到這樣的情況。檔案中保留了九個步驟：五個由 Google 在生成圖片與加入浮水印時記錄，再加上四個由 Lolly 在開啟、建立、標記與轉換本頁版本時記錄。Lolly 沒有生成任何內容，它的記錄也如此說明。

![Lolly 從完成的檔案讀出的變更歷史記錄：先是 Google 記錄的五個步驟，再是 Lolly 的四個，最後成為本頁的 WebP](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1440&height=1400&dpi=192&waitMs=6000&walker=1&format=svg&waitSelector=.valid-steps&drive=click%3A.valid-steps%20%3E%20summary%3Bwait%3A600&css=.valid-steps-list%7Bmax-height%3Anone%21important%7D.valid-steps%7Bpadding%3A16px%7D&cropSelector=.valid-steps&dark=1&filename=ai-stance-change-history)

在 Andy 描繪的景象中，以匱乏心態面對 AI，就像洪水正奔流過平原，卻還在喝水槽裡變質的水。生成內容很快就會近乎無限。當某樣東西變得無限，它的價值就會移向周圍仍稀缺的事物：信任、來源證明、品牌一致性與人的判斷。Lolly 不是用來盛洪水的更大水桶，而是灌溉系統：引導水流的渠道，以及讓事物真正生長的土壤。

<!--i:eti-checklist-->
## 五項承諾，道出立場

- <!--i:layers--> **歡迎 AI 作為輸入，絕不允許冒充。** 代理是 Lolly 的一等使用者：透過 [MCP 伺服器](/info/mcp.html)與 [URL 模式](/info/url-mode.html)，在完全相同的限制下，執行與人相同的工具。任何代理都不得對輸出的真實性質作出虛假表示。[輸入，而非冒充](/info/input-not-impersonation.html)劃出這條界線。
- <!--i:shieldcheck--> **AI 必須表明自己。** 像素由 AI 生成時，匯出檔案就會明說：檔案的 Content Credentials 中有機器可讀的宣告，任何人驗證檔案時也會看到清楚可見的 AI 標示。當你已宣告為 AI 製作的媒體放入設計時，匯出檔案自己的憑證也會表明：包含複合來源標記，以及已簽署、機器可讀的 AI 揭露。Lolly 也會讀取並顯示其他地方製作的檔案中的 AI 宣告，並在可能存在 SynthID 浮水印時標示；它讀取的是宣告，而非浮水印本身。同一規則也約束 Lolly 自己在裝置上執行的改寫器：它寫出的每個句子，都在選詞中帶有公開的統計浮水印，並在此處與工具中揭露，因此模型寫出的文字即使複製為純文字，仍會表明來源，任何人都能在 [Lolly Verify](/#/verify) 中檢查該文字（[檢查如何運作](/info/what-verify-checks.html#text-reworded-by-lolly)）。這套方法刻意公開：人人都能驗證，無人掌握秘密。閱聽者有權知道媒體如何製作。
- <!--i:check--> **來源證明預設開啟。** 匯出預設帶有 [Content Credentials](/info/content-credentials-identity.html)，並非藏在深處的設定。這條鏈涵蓋編輯與組成素材，因此作品的歷史會隨作品傳遞。你可以對 Lolly 產生的任何檔案[自行驗證](/info/verify-yourself.html)。
- <!--i:people--> **人始終是作者。** 文字、圖片、配色、需要判斷的決定：工具擴大這份判斷的作用，絕不取代人。自動化處理的是繁瑣部分：品牌檢查、以每種尺寸重新匯出、手動在地化。留下的是創作主導權。
- <!--i:globe--> **要渠道，不要水桶。** 今天的模型是起點，不是極限，因此我們拒絕打造任何價值仰賴壟斷模型存取權的東西。引擎開放原始碼，在你自己的裝置上渲染，也能離線運作。沒有模型護城河、沒有用量計量器，也沒有圍繞洪水本身製造稀缺的生意。長久的投資在於水流周邊的基礎設施，而這些基礎設施正是我們免費提供的東西。

<!--i:eti-user-check-->
## 人的決定才是重點

個人塑造大地與我們的歷史。他們一次次做出的選擇，成為我們其他人生活的世界。他們的行動造就那個世界。歷來所有事情都是這樣發生的。

因此，我們賦予人做決定的力量，並且絕不在這點上妥協。選擇的權利。能動性。自主性。能夠決定、能夠行動，而且那個行動屬於你。

這裡的工具會擴大人所做決定的影響，而不會悄悄代替人做決定。當決定透過自動化執行時，無論途中經過多少系統與轉折，記錄仍能追溯到觸發它的人。

我們從頭到尾都遵守這一點，並將它記錄下來：為了歷史、責任、信任與明天。

<!--i:eti-sliders-->
## AI，由你決定

在這裡，你從不需要 AI。如果你選擇使用它，有三項原則不變：

- <!--i:people--> **由你掌控。** AI 只在你要求時幫忙，而且只處理你指定的部分。不會替你做任何決定。
- <!--i:check--> **不再持續收費。** 如果 AI 幫你製作了一樣東西，成果就屬於你。再次使用不收費，無論你需要用多少次。
- <!--i:shieldcheck--> **如實呈現。** AI 製作的作品會標明，而你製作的作品會署上你的名字，不會假冒他人。連內建說明也遵循這個原則：[Ask Lolly](/info/ask.html) 用手冊原有的句子和連結回答，絕不編造答案。

<!--i:eti-info-->
## 這不代表什麼

- <!--i:check--> **不是禁令。** 工具可以在有助於工作時使用 AI，代理也是支援的使用對象，請見 [AI 代理](/info/ai-agents.html)。
- <!--i:seal--> **不是宣稱純粹無 AI。** Lolly 廣泛讀取來源資訊，並如實寫入；它不會假裝能偵測網際網路上每個生成的像素。
- <!--i:sunburst--> **不是道德恐慌。** 內容洪流不是敵人。來源不明的洪流才是。

<!--i:eti-search-->
## 親自檢查這些承諾

以上每項承諾都由公開的程式碼庫落實，而不只是寫在政策 PDF 裡：來源追溯路徑、AI 標示與無追蹤器保證都附有測試，[自行驗證](/info/verify-yourself.html)頁面則帶你用實際匯出的檔案核對這些聲明。
