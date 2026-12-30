# 用網址繪製圖片

將工具的設定寫進網址，lolly.tools 就會傳回 SVG 或 PNG。你可以將這個網址用在 README 或 wiki 中。不需要帳號，也不需要金鑰。

這個網址會產生下方的圖片：

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## 網址的組成

| 部分 | 範例 |
|---|---|
| 工具 | `gradient`、`wordmark`、`qr-code` |
| 格式 | `.svg` 或 `.png` |
| 設定 | `?color1=fac044&color2=ef9275` |

每項設定的名稱都與工具自己的連結相同，並以 `&` 連接。開啟工具、調整外觀，再從網址列複製 `?` 之後的部分即可。

<!--i:eti-image-->
## 用在頁面中

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning 這個網址是公開的
伺服器的記錄會保留網址。請勿在其中放入姓名、電子郵件地址或密碼。
:::

<!--i:eti-eye-->
## 哪些工具適用

伺服器上沒有瀏覽器，因此只能繪製由單一圖形構成的工具：QR Code、字標、漸層與標誌牆。漸層僅提供 SVG。需要編排頁面的工具，例如 Design 或圖表，則需要瀏覽器。這類作品有三種繪製方式：

- **分享連結。** `https://lolly.tools/t/chart?…` 會在讀者自己的瀏覽器中開啟作品。
- **[命令列](/info/cli-rendering.html)。** 一個命令就能寫出檔案。
- **[MCP](/info/mcp.html)。** 由代理請求圖片。

若要在自己的伺服器上提供這種網址，請見[可直接引用的渲染網址](/info/mcp.html#hot-link-render-urls)。該章節也說明限制與快取規則。
