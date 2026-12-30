# Draw a picture from a web address

Put a tool's settings in an address, and lolly.tools answers with an SVG or a PNG. Use the address in a README or a wiki. You need no account and no key.

This address makes the picture below:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## The address

| Part | Example |
|---|---|
| The tool | `gradient`, `wordmark`, `qr-code` |
| The format | `.svg` or `.png` |
| Its settings | `?color1=fac044&color2=ef9275` |

Each setting has the same name as in the tool's own link, and `&` joins them. Open a tool, change the look and copy the part after `?` from the address bar.

<!--i:eti-image-->
## In a page

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning The address is public
The server's logs keep the address. Do not put a name, an email or a password in there.
:::

<!--i:eti-eye-->
## Which tools work

The server has no browser, so it draws the tools that are one drawing: QR Code, Wordmark, Gradient and Logo Wall. Gradient is SVG only. A tool that lays out a page, such as Design or Chart, needs a browser. Three ways to draw those:

- **A share link.** `https://lolly.tools/t/chart?…` opens the piece in the reader's own browser.
- **[The command line](/info/cli-rendering.html).** One command writes the file.
- **[MCP](/info/mcp.html).** An agent asks for the picture.

To run the address on your own server, see [Hot-link render URLs](/info/mcp.html#hot-link-render-urls). That section has the limits and the caching rules too.
