# 製作帶有標誌的 QR Code

用你的色彩製作 QR Code，並將標誌放在中央。QR Code 會直接開啟你的網址，永遠不會過期，也不需要帳號。

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## 製作 QR code

1. 開啟 [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com)。
2. 將**網址**中的內容換成你的網址，以 `https://` 開頭。
3. 設定**模組顏色**與**背景**。使用淺底深色，手機才讀得到。
4. 在**標誌**下的 **Centre logo** 中選擇你的標誌。
5. 在 **Modules** 下，將**容錯等級**設為**高 (30%)**。這樣即使上面放了標誌，QR Code 仍可掃描。

**Modules** 下的**留白區**是 QR Code 周圍的空白邊界，請保持在 4 或以上。**Setup** 下的 **Encodes** 可以製作 Wi-Fi 網路、聯絡人名片或行事曆活動的 QR Code。

<!--i:eti-download-->
## 下載檔案

按下**匯出**，選擇格式：

- <!--i:document--> **SVG 或 PDF** 適合印刷，任何尺寸都清晰。
- <!--i:photos--> **PNG** 適合螢幕或訊息。

<!--i:eti-user-check-->
## 測試 QR Code

分享之前，先用手機掃描檔案。若要印刷，請以最終尺寸試印一份來測試。

<!--i:eti-repeat-->
## 製作多個 QR Code

在試算表的每一列各放一個網址，[Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 就會為每一列製作一個檔案。也可以使用[命令列](/info/cli.html)：

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## 讀取 QR Code

將**模式**設為**掃描**，就能從相機、圖片或文字讀取 QR Code。
