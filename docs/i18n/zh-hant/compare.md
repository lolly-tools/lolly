# Lolly 與各項工具的比較

Lolly 在你自己的裝置上製作符合品牌的成品檔案。它可以取代某些設計應用程式，也能與其他應用程式並用。下面每一頁都先說明另一項產品做得更好的地方。

_最後查核：2026 年 9 月 28 日。_

<!--i:eti-grid-->
## 依產品比較

- [Lolly 與 Canva](/info/compare-canva.html) - 範本、日常設計與共用品牌製作流程。
- [Lolly 與 Adobe](/info/compare-adobe.html) - 編輯、轉換、專業輸出與 Content Credentials。
- [Lolly 與 Figma](/info/compare-figma.html) - 設計、即時協作與可重複使用的素材製作。
- [Lolly 與 Penpot](/info/compare-penpot.html) - 開源設計、共用權杖與組織工作。
- [Lolly 與品牌入口網站](/info/compare-brand-portals.html) - 已核准的素材庫、鎖定的範本、身分、審核與報表。
- [Lolly 與渲染 API](/info/compare-render-apis.html) - 在你的裝置、CI 或自己的伺服器上自動產生圖片，以及如何從 Bannerbear 或 Placid [遷移過來](/info/work-move-from-render-api.html)。
- [Lolly 與線上檔案轉換器](/info/compare-converters.html) - 在你自己的裝置上轉換格式。
- [AI 設計 MCP 比較](/info/create/compare-ai-design-mcps.html) - Lolly Tools 與 IMG.LY CoDesign 的檔案格式、託管方式、代理存取與授權。

[Lolly 功能比較](/info/positioning.html)提供逐項功能的比較。每份比較都標有日期。若某項陳述不再符合任一產品的現況，就需要更正。

<!--i:eti-map-pin-->
## 各部分在哪裡執行

每份比較都涵蓋同一個開源專案的兩個部分。**Lolly** 是引擎、應用程式與工具。**Lolly Work** 是組織伺服器，在 [lolly-work 儲存庫](https://github.com/lolly-tools/lolly-work)中維護。兩者皆採用 MPL-2.0，組織可決定開啟哪些 Lolly Work 服務。

::: cols
## 在你的裝置上：Lolly

- 獨立使用不需要帳號
- 製作、編輯、轉換與匯出
- 所需工具與素材儲存後即可離線運作
- 在裝置上簽署 Content Credentials
- 兩部裝置之間的私人協作，不需要伺服器

## 在你組織的伺服器上：Lolly Work

- 單一登入、SCIM 佈建、角色與政策
- 共用目錄、團隊專案與工作協作
- 核准、使用情況報表與稽核記錄
- 伺服器渲染、可復原的工作與經核准的交付
- 以組織身分在伺服器上簽署
:::

獨立使用時，檔案保留在裝置上。選擇共用專案、工作協作、伺服器渲染或交付時，該功能所需的資料會傳送到你組織的伺服器。

<!--i:eti-info-->
## 每份比較的前提

以下限制適用於這一系列的每個頁面：

- **Lolly Work 團隊協作目前在單一伺服器節點上執行。** 其規模與運作歷史，與營運已久的託管產品不同。[Lolly Work 現況與藍圖](/info/work-status.html)記錄目前的限制。
- **[公開示範](/info/start/what-lolly-work-does-today.html#try-the-demo)是暫時性的。** 供組織長期使用的部署需要持久儲存空間與營運者。[安裝 Lolly Work](/info/work-install.html) 說明這兩項。
- **Lolly 與自行託管的 Lolly Work 都沒有依人數計算的軟體授權費用。** 託管、儲存與營運仍需要成本。
- **有簽章不代表簽署者受信任。** 只有在驗證工具信任簽署檔案的憑證時，才會顯示簽署者受信任。[Content Credentials 身分](/info/content-credentials-identity.html)說明其中的原理。
