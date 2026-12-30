# 信任

Lolly 在你自己的裝置上製作檔案。這些指南說明運作方式，以及你可以如何親自檢查。

> **使用 Lolly 時，網際網路是可選的：有幫助時就用，但絕不交出控制權。** 你挑選的字型、你查詢的地點、你分享的連結：只有在你要求時，事情才會在線上發生。除非你主動傳送，或開啟會傳送內容的功能（例如同步），否則你製作的任何內容都不會離開裝置。應用程式在下載裝置端 AI 模型之前會先詢問，Lolly Design System Setup 在向 Google 取得字型之前也會先詢問。沒有人在監聽。斷開網路，你擁有的一切照常運作。**自由的滋味是甜的。**

<!--i:eti-checklist-->
## 今天就能檢查的項目

::: cards
- <!--i:eti-lock--> **[你的檔案由你保管](/info/privacy.html)** 沒有帳號，也沒有分析追蹤。隱私權政策列出應用程式可能發出的每一項請求。
- <!--i:eti-stamp--> **[檔案從何而來](/info/content-credentials-identity.html)** 匯出檔預設以 Content Credentials 簽署，既有的憑證也會保留。
- <!--i:eti-search--> **[檔案中的隱藏資料](/info/verify-yourself.html)** 查看照片或 PDF 中的位置、姓名與編輯記錄，然後將它們移除。
- <!--i:eti-sparkles--> **[哪些由 AI 製作](/info/ai-features.html)** Lolly 生成的圖片會標示為 AI 製作。
- <!--i:eti-award--> **[你用了誰的作品](/info/creative-rights.html)** Lolly 會記錄每個來源的授權，並列出你需要的署名。
- <!--i:eti-globe--> **[伺服器看得到什麼](/info/server-surface.html)** 每項服務會收到什麼，以及資料保留多久。
:::

<!--i:eti-stamp-->
## 檢查任何檔案

將檔案拖放到 [Lolly Verify](/#/verify)。檢查會在你的裝置上執行。

![Lolly Verify 顯示一張由 AI 製作的暴風雨圖片。憑證完整，檔案未變更](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Lolly Verify 檢查什麼](/info/what-verify-checks.html)說明每一項結果。

<!--i:eti-building-->
## 當組織自行營運伺服器

Lolly Work 伺服器會保留登入與其他受管控操作（例如核准）的稽核記錄，也會記錄有哪些版本的應用程式連線，以及你登入期間使用哪些裝置。使用次數只列出工具 id 與檔案格式，絕不包含你輸入的內容，組織也可以關閉統計。連接時，應用程式會告知你這些事。請見[遙測與儀表板](/info/work-telemetry.html)。

<!--i:eti-search-->
## 所有指南

::: cols
## 你的檔案與資料

- [隱私權政策](/info/privacy.html)
- [自行驗證](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [創作權益與署名](/info/creative-rights.html)
- [移入與移出你的作品](/info/data-transfer.html)
- [內容自主權](/info/content-sovereignty.html)

## 我們的信念

- [信條](/info/tenets.html)
- [我們的 AI 立場](/info/ai-stance.html)
- [作為輸入，而非冒充](/info/input-not-impersonation.html)
- [不用 AI 的 Lolly](/info/without-ai.html)
- [包容性設計](/info/inclusive-design.html)
- [我們從未同意的交易](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [巨人的肩膀](/info/shoulders-of-giants.html)

## 安全審查所需資料

- [安全性與驗證](/info/security.html)
- [威脅模型](/info/threat-model.html)
- [伺服器攻擊面](/info/server-surface.html)
- [Lolly Work 平台安全](/info/work-security-platform.html)
- [資料儲存位置](/info/work-data-lifecycle.html)
- [AI 標記與歐盟《人工智慧法案》](/info/eu-ai-act.html)
- [Lolly 剖析的每種格式](/info/parser-inventory.html)
- [Lolly Verify 中的 AI 證據](/info/verify-ai-evidence.html)
- [Content Credentials 工程](/info/content-credentials-engineering.html)
:::

---

Lolly 是[開源軟體](https://github.com/lolly-tools/lolly)，已發行的版本可以一直免費使用。[Lolly 的比較](/info/positioning.html)列有各項授權。

**我們為自己打造了 Lolly。** SUSE 需要數千個符合品牌的檔案，而且不能把任何內容交給外部服務。因此我們打造了在裝置上完成所有工作的工具，並像我們製作的其他一切一樣，以開放原始碼發布。我們持續維護，因為每天都在使用它。**沒有任何義務：** 有沒有我們，這裡的一切都能運作。

發現這裡有頁面與程式碼不符？[提出 issue](https://github.com/lolly-tools/lolly/issues)，我們會更正。
