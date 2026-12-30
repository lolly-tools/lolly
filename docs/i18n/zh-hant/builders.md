# Lolly 建構者指南

用連結、指令碼、命令列或 AI 代理製作 Lolly 檔案。

::: try attendance-bars
:::

這個連結會開啟帶有你自己數據的圖表：

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## 四種開始方式

::: cards
- <!--i:eti-link--> **[連結](/info/url-mode.html)** 工具中的每個欄位都可以寫進網址。不必安裝，也不需要帳號。
- <!--i:eti-keyboard--> **[命令列](/info/cli.html)** 在指令碼或建置流程中渲染一個檔案，或整個資料夾的檔案。
- <!--i:eti-chat--> **[AI 代理](/info/mcp.html)** 連接助理，請它製作圖表、徽章或簡報。
- <!--i:eti-building--> **[組織的伺服器](/info/work-automation-api.html)** 將工作傳送到 Lolly Work API，再取回檔案。
:::

每種方式都使用相同的工具，因此指令碼與人做出來的檔案會一樣。

<!--i:eti-hammer-->
## 製作你自己的工具

工具就是一個資料夾，裡面有輸入清單、範本與一些 CSS。Lolly 會繪製表單、預覽與匯出選單。

::: steps
- <!--i:eti-pen-tool--> **[建立工具](/info/authoring-tools.html)** 跟著指南與可執行的範例操作。
- <!--i:eti-chat--> **[或請代理代勞](/info/agents-make-tools.html)** 代理會撰寫工具、檢查檔案，並打包好供你開啟。
- <!--i:eti-file-plus--> **[加入範本](/info/tool-starters.html)** 提供完成的範例，讓大家有起點可用。
:::

<!--i:eti-search-->
## 所有指南

::: cols
## 連結與代理

- [用網址繪製圖片](/info/render-from-url.html)
- [開啟即執行動作的連結](/info/url-export.html)
- [前往應用程式各處的連結](/info/url-app-links.html)
- [AI 代理](/info/ai-agents.html)
- [用代理編輯開啟中的文件](/info/open-document-agents.html)
- [邀請代理加入共用文件](/info/work-document-agents.html)
- [從作品的用途開始](/info/visual-intent.html)
- [品牌技能](/info/brand-skills.html)

## 命令列

- [使用 CLI 渲染](/info/cli-rendering.html)
- [檔案](/info/cli-files.html)
- [簡報](/info/cli-decks.html)
- [批次與工作](/info/cli-automation.html)
- [發布前檢查](/info/production-checks.html)
- [在終端機中簽署](/info/cli-signing.html)
- [終端機應用程式](/info/tui.html)

## 設計系統檔案

- [設計權杖](/info/design-tokens.html)
- [權杖工作流程](/info/token-workflows.html)
- [品牌套件](/info/brand-pack.html)
- [素材](/info/authoring-assets.html)
- [匯入設計](/info/design-import.html)
- [建立設計系統](/info/brand-studio.html)

## Lolly Work

- [API](/info/work-api.html)
- [lw 命令列](/info/work-cli.html)
- [學習管理系統](/info/learning-integration.html)
- [可續傳的上傳](/info/work-resumable-uploads.html)

## Lolly 如何打造

- [架構](/info/overview.html)
- [限制](/info/constraints.html)
- [決定性](/info/determinism.html)
- [可重現性](/info/reproducibility.html)
- [取得原始碼](/info/contributing-setup.html)
- [建置指南](/info/build-guide.html)
- [設定檔與組態](/info/configuration.html)
- [威脅模型](/info/threat-model.html)

## 參考

- [主機 API](/info/host-api.html)
- [工具清單](/info/tool-manifest.html)
- [保留的 URL 參數](/info/url-parameters.html)
- [CLI 參考](/info/cli-reference.html)
- [資料傳輸](/info/data-transfer.html)
- [詞彙表](/info/glossary.html)
:::
