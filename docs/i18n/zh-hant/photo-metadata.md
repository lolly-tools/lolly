# 移除照片中的位置資訊

照片可能帶有拍攝地點、時間與手機型號。先看看裡面有什麼，再儲存一份乾淨的副本。Lolly 在你的裝置上讀取照片，不會上傳任何內容。

<!--i:eti-checklist-->
## 清理照片

::: steps
- <!--i:eti-upload--> **[開啟 Verify](/#/verify)** 將照片拖放到頁面上。
- <!--i:eti-eye--> **查看照片帶有哪些資料** **內嵌中繼資料**會列出位置、裝置與作者。
- <!--i:eti-download--> **按下「已清理的副本」** 新檔案不會帶有這些資料。
:::

::: note iPhone 照片
HEIC 照片目前還不能產生已清理的副本。請改為[轉換成 JPEG](/info/convert/heic-to-jpg/)。除非你勾選 **Keep location**，否則位置不會帶到新檔案中。
:::

<!--i:eti-file-->
## 其他檔案

Verify 可以清理 JPEG、PNG、SVG 與 PDF 檔案，也能清理 MP3 與 WAV 等音訊檔案。若是 Word 文件，請開啟 [準備分享](/#/prepare)，選擇要移除哪些屬性。

在[命令列](/info/cli-files.html)中，同樣的工作只要一個命令：

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

要傳送內文含有姓名的文件嗎？[把那些字塗黑](/t/redact)。
