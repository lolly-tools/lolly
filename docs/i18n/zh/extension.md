# 浏览器扩展

网页无法读取其他网站的像素。在基于 Chromium 的浏览器（Chrome、Edge、Brave、Arc 或 Opera，Chrome 111 起）中，免费的 **Lolly URL Screenshot** 扩展程序让 Lolly 网页应用能以桌面应用所用的同一种方式截取页面。安装扩展程序后：

- **[Lolly URL Screenshot](/t/url-shot)** 会把你排好的页面保存为文件；
- 粘贴到图片槽位的网址可以变成该页面的截图，方法是选择**为此页面截图**；
- [Lolly Design System Setup](/info/brand-studio.html) 中的**网站**来源可以读取一个页面，作为设计系统的起点。

每个请求都由你批准。桌面应用不需要扩展程序就能完成同样的工作。

<!--i:eti-checklist-->
## 安装之前

没有扩展程序时，**Lolly URL Screenshot** 仍可打开，你也可以排好截图。工具控件顶部的提示会说明缺少什么。

![网页截图工具中推荐扩展程序的提示，在没有宿主可将截图保存为文件时显示](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

没有扩展程序时，所有控件都能使用：目标网址、滚动深度、稳定等待时间、裁剪边距和重新着色。只有截取这一步需要扩展程序。

![Lolly URL Screenshot 的控件，包括目标网址、滚动深度、稳定等待时间和裁剪边距，在安装扩展程序之前都可使用](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## 安装

**自行加载（开发者）。** 扩展程序的源代码位于仓库的 `shells/chrome-extension/`。打包步骤会用该文件夹构建生产包。该包可用于 `https://lolly.tools` 上的 Lolly，以及[你添加的任何工作区地址](#use-the-extension-with-your-own-lolly)。

1. 运行 `pnpm run pack:chrome-extension`。它会把包构建到 `dist/chrome-extension/`。
2. 打开 `chrome://extensions`。
3. 开启右上角的**开发者模式**。
4. 点击**加载已解压的扩展程序**，选择 `dist/chrome-extension/` 文件夹。
5. 重新加载 Lolly 标签页。Lolly 会在页面加载时检测扩展程序，“获取扩展程序”提示随之消失。此后，**Lolly URL Screenshot**（在“实用工具”下）可以把截图保存为文件，也可以在 Lolly Batch 模式中使用。

::: details 用于本地开发服务器或源文件夹
用于本地开发服务器时，请运行 `pnpm run pack:chrome-extension:dev`，并改为加载 `dist/chrome-extension-dev`。该包还接受 `http://localhost:5173`，名称中带有 **Development**。

直接加载 `shells/chrome-extension/` 文件夹也可以用于 PNG 截图。该文件夹没有页面遍历功能，这项功能由打包步骤构建进去。用该文件夹得到的 SVG 包含的是截图，而不是图形。
:::

<!--i:eti-link-->
## 在你自己的 Lolly 中使用扩展程序

如果你的组织运行自己的 Lolly，例如 `https://brand.example.com`，请添加一次该地址。扩展程序需为 0.6.0 或更高版本。

1. 在标签页中打开你所在组织的 Lolly。
2. 点击浏览器工具栏中的 **Lolly URL Screenshot** 按钮。**Lolly workspaces** 页面随即打开，地址已填好。
3. 按下 **Add workspace**。Chrome 会询问扩展程序是否可以访问该网站。选择**允许**。
4. 重新加载 Lolly 标签页。

地址须完全一致：`https://brand.example.com` 不涵盖子域名或其他端口。请使用 `https://` 地址。普通的 `http://` 只适用于你自己电脑上的服务器，例如 `http://localhost:8787`。

添加地址只是允许该网站提出请求。每个请求仍会打开批准窗口，仍需要单独按下 **Approve once**。在同一页面按下 **Remove**，即可停止某个地址的请求，Chrome 对该网站的访问权限也会同时收回。

<!--i:eti-user-check-->
## Lolly 发出请求时会发生什么

![Lolly 标签页请求一个页面，你在扩展程序的批准窗口中按下 Approve once。后台标签页打开，读取页面后关闭，然后 Lolly 标签页得到结果。](/info/diagrams/concepts/extension-request.svg)

1. **Lolly 发出请求。** 一段小脚本让 Lolly 能够检测到扩展程序，因此无需其他设置就能开始截取或读取页面。
2. **你来批准。** 扩展程序会打开自己的 **Approve page request** 窗口，显示发出请求的网站、它想要的是截图还是页面内容，以及页面地址。在你按下 **Approve once** 之前，不会读取任何内容。按下 **Cancel** 或关闭窗口即可结束请求。
3. **Chrome 对每个网站询问一次。** 你第一次批准某个网站的请求时，Chrome 还会询问扩展程序是否可以访问该网站。允许后 Chrome 会保留该权限，但之后的每个请求仍需要单独按下 **Approve once**。
4. **在后台标签页中读取页面。** 扩展程序在后台标签页中打开目标页面，通过 DevTools Protocol 截取（与桌面应用所用的 `Page.captureScreenshot` 相同），关闭标签页，再把结果交还给发出请求的 Lolly 标签页。

::: details SVG 截取的工作方式
如果是 **SVG**，扩展程序会遍历页面，而不是拍下屏幕画面。随扩展程序打包的脚本在后台标签页中读取页面布局，把页面变成图形和轮廓文字。文件在任何尺寸下都清晰，每个部分都可以编辑。页面上的图片仍是图片。凡是页面用画布、视频或 SVG 无法表达的效果绘制的内容，都会从同一时刻的截图中复制。Lolly 会对照该截图检查结果。如果两者差别太大，SVG 会改为包含截图。

为了用页面自己的字体生成文字轮廓，扩展程序会把页面加载的字体文件交给 Lolly。Chrome 不会把字体字节存放在扩展程序能读取的地方，因此扩展程序会再次向页面请求每个字体。浏览器通常会从缓存中返回，页面自身的安全策略仍适用于该请求。
:::

一次批准只涵盖一个请求，30 秒后过期。同一时间只能有一个请求在等待或运行，已批准的请求会在 55 秒后停止。如果 Lolly 页面关闭或发生变化，或目标页面跳转到其他网站，请求就会取消。

::: warning 截取时使用你的浏览器会话
页面会以你的浏览器会话加载，因此你已登录的页面可能会在结果中显示私人信息。
:::

截取在你的浏览器中、在你的网络上运行，因此 `localhost` 和内部网站都可以截取。截图不会上传。唯一的网络流量是浏览器加载你请求的页面，以及在截取 SVG 时再次加载该页面的字体文件。

截取过程中，临时标签页上可能会短暂出现*“…已开始调试此浏览器”*的横幅。它来自 DevTools Protocol，截取完成后就会消失。

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## 为 Lolly Design System Setup 读取网站

Lolly Design System Setup 中的**网站**来源可以从你现有的网站开始建立设计系统。在 Chromium 浏览器中，由扩展程序读取页面。在桌面应用中，由应用自己获取页面。在没有扩展程序的浏览器中，不会提供“网站”这一选项。

- **一个地址，一个页面。** 你批准后，扩展程序在同样的后台标签页中打开页面，读取渲染后的标记、样式表文本以及几张图标和徽标图片，然后关闭标签页。扩展程序不会跟随链接，也不会爬取网站。
- **托管在别处的样式表**（CDN 或字体服务）也会获取，因为其中包含页面的颜色和字体。跨源请求不带你的 Cookie。同源请求会使用你的 Cookie，与页面本身的行为一致。
- **一切都有上限**，样式表和图片的数量以及字节数都受限制，因此恶意或残缺的页面只会返回部分素材，而不会卡住。
- **解析在你的设备上进行。** 字节直接交回发出请求的 Lolly 标签页，由它转换为颜色、字体和徽标。

粘贴地址只会填入字段。在你开始读取并按下 **Approve once** 之前，不会读取任何内容。

<!--i:eti-lock-->
## 权限

扩展程序的 `manifest.json` 列出四项权限，另有逐个网站申请的网站访问权限。它设置了 `minimum_chrome_version: 111`，当前版本为 0.6.0。

| 权限 | 用途 | 何时授予 |
|---|---|---|
| `debugger` | 通过 DevTools Protocol 驱动后台标签页，截取截图，并在截取 SVG 时运行页面遍历。 | 安装时 |
| `tabs` | 打开临时后台标签页并在之后关闭，同时检查自你批准以来 Lolly 页面和目标页面都没有跳转。 | 安装时 |
| `scripting` | 为“网站”来源在你指定的网站中运行单页读取器，并让扩展程序能在你添加的工作区地址上回应 Lolly。 | 安装时 |
| `storage` | 记下它打开的标签页的标识，只存于会话存储，这样即使浏览器在读取途中挂起扩展程序，标签页仍会关闭。下次启动时清除。它还保存你添加的工作区地址，只存于此设备。 | 安装时 |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | 网站访问权限，安装时不授予。当你按下 **Approve once** 时，扩展程序会向 Chrome 申请访问该请求中的那一个网站。添加工作区时会申请访问该地址。 | 你第一次批准该网站的请求或添加该工作区时，经 Chrome 询问之后 |

扩展程序只读取你批准的页面，不会读取或发送你的浏览数据。

<!--i:eti-help-->
## 故障排查

- **仍然看到“获取扩展程序”？** 重新加载 Lolly 标签页。
- **在这个网站上没有反应？** 扩展程序可在 `https://lolly.tools` 和你添加的工作区地址上使用。如果是自托管的 Lolly，请[添加它的地址](#use-the-extension-with-your-own-lolly)，再重新加载标签页。开发包还接受 `http://localhost:5173`。
- **截取失败？** 检查网址是否可以访问，并以 `http://` 或 `https://` 开头。有些页面会阻止自动截取。如果你按了 **Cancel**、关闭了批准窗口，或等待超过 30 秒，请重新开始截取。
