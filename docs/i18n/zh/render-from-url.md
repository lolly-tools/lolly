# 用网址绘制图片

把工具的设置写进网址，lolly.tools 就会返回一张 SVG 或 PNG。这个网址可以用在 README 或 Wiki 里。不需要账号，也不需要密钥。

这个网址会生成下面的图片：

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## 网址的组成

| 部分 | 示例 |
|---|---|
| 工具 | `gradient`、`wordmark`、`qr-code` |
| 格式 | `.svg` 或 `.png` |
| 设置 | `?color1=fac044&color2=ef9275` |

每项设置的名称与工具自己的链接中相同，用 `&` 连接。打开工具，调整外观，再从地址栏复制 `?` 后面的部分。

<!--i:eti-image-->
## 放进页面

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning 网址是公开的
服务器日志会保留这个网址。不要在里面写姓名、邮箱或密码。
:::

<!--i:eti-eye-->
## 哪些工具可以用

服务器上没有浏览器，所以只能绘制本身就是一幅图的工具：QR Code、“文字标志”、“渐变”和“标志墙”。“渐变”仅支持 SVG。需要排版页面的工具（例如 Design 或“图表”）需要浏览器。绘制这些工具有三种办法：

- **分享链接。** `https://lolly.tools/t/chart?…` 会在读者自己的浏览器中打开作品。
- **[命令行](/info/cli-rendering.html)。** 一条命令写出文件。
- **[MCP](/info/mcp.html)。** 由代理请求图片。

要在你自己的服务器上提供这种网址，请参阅[热链接渲染网址](/info/mcp.html#hot-link-render-urls)。那一节还有各项限制和缓存规则。
