# 開始

打開一件成品，改掉文字，再匯出你自己的版本。不需要帳號。

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[更多範例](/info/examples.html) · [一步一步製作你的第一個檔案](/info/make-something.html) · [Lolly 是什麼？](/info/what-is-lolly.html)

<!--i:eti-palette-->
## 加入你的品牌

lolly.tools 開啟時使用範例設計系統 [Lolly Demo](/info/lolly-demo.html)。設定你自己的設計系統後，每個工具都會使用你的色彩、字型與標誌。

![全新設計系統在 Lolly Design System Setup 中的 Colours 工作區：一個即時色票、一個欄位，就是第一個決定所需的一切](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

開啟 [Lolly Design System Setup](/#/start)，從你手邊現有的東西開始：

- <!--i:palette--> **一種顏色。** 挑選你的主色。Lolly 會依這個顏色產生調色盤，包含淺色與深色外觀。
- <!--i:upload--> **設計權杖檔案。** **從…新增**可以讀取 Penpot 或 Tokens Studio 的設計權杖檔案、SVG 或 `LollyBrand` 套件。
- <!--i:pentool--> **完成的設計。** 在 Lolly Design 中選擇**匯入設計**，開啟 [Figma、Penpot、Illustrator、InDesign 或 PowerPoint 檔案](/info/design-import.html#what-comes-in-from-each-app)。
- <!--i:document--> **品牌指南。** [從品牌指南到設計系統](/info/onboard-a-brand.html)涵蓋一整套識別。

只設定一種顏色也可以就此打住。[Lolly Design System Setup](/info/brand-studio.html) 說明每個區域。

::: details 查看、切換與分享設計系統
- 在**設定 → 設計系統**中**查看目前使用的設計系統**。
- 在**設定 → 偏好設定 → 設計系統**中**切換**。一個組織可以有數套設計系統，[品牌架構](/info/brand-architectures.html)比較了各種安排方式。
- 將設計系統以 `LollyBrand` 檔案**分享**出去。同事匯入檔案後，就會有相同的色彩、字型與規則。
- **受管理的設計系統**來自你的組織，並帶有鎖頭。若要編輯，請先製作副本。

![設定中的設計系統分頁：以封面與頁面呈現目前使用的設計系統](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details 開發者適用：從命令列建立品牌套件
`ingest:brand` 會讀取 `tokens.json`、含有 `$metadata.json` 的設計權杖集資料夾，或 `project.penpot` 封存檔。

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` 會將品牌註冊為設定檔，並建置它的目錄。執行時加上 `LOLLY_PROFILE=acme` 即可使用新套件。請見[設定檔說明](/info/configuration.html)與[設計權杖](/info/design-tokens.html)。
:::

<!--i:eti-folder-move-->
## 匯入現有內容

- <!--i:pentool--> **設計**會在 Lolly Design 中開啟，文字與圖層都可以編輯。[匯入設計](/info/design-import.html)列出每種格式。
- <!--i:document--> **簡報。** 拖入 PowerPoint 檔案並使用其中的投影片，或[將整份簡報移到你的設計系統](/info/rebrand.html)。
- <!--i:layers--> **資料。** 貼上表格或拖入 CSV 檔案，用來填寫圖表、議程或一組票券。

檔案都在你的裝置上讀取。網站也可以[透過連結在 Lolly 中開啟檔案](/info/url-app-links.html#open-a-file-from-a-link)。

<!--i:eti-repeat-->
## 大量製作、分享與自動化

一張海報，加上試算表的四列資料：

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> 在 [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 中**每列製作一份**。
- <!--i:link--> **分享連結**，在另一個螢幕上開啟同一件作品，或[設定別人可以更改哪些部分](/info/create-a-tool.html)。
- <!--i:download--> **匯出**供印刷、螢幕或影片使用。[匯出檔案](/info/exporting.html)說明各種尺寸與格式。
- <!--i:cpu--> 使用 [AI 助理](/info/collaborating-with-agents.html)、[命令列](/info/cli.html)或 [MCP](/info/mcp.html) **自動化**。
