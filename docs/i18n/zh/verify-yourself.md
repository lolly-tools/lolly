# 自行验证

本站的每一项承诺都可以核实，不需要账号。大多数检查只需要浏览器，其余的需要终端和一份源代码。如果下面某项检查没有得到所示的结果，那就是程序错误，或是我们没有兑现承诺，请告诉我们：参阅[如果检查未通过](#if-a-check-fails)。

这些检查针对的是单独使用的 Lolly。如果你的组织运行 Lolly Work，它会增加登录、共享内容、按配置启用的遥测和审计记录；请对照[服务器攻击面](/info/server-surface.html)和[隐私政策中关于组织的部分](/info/privacy.html#organisation-services-with-lolly-work)进行核实。

<!--i:eti-clock-->
## 十秒钟看到效果

打开 [`/verify`](/#/verify)，把文件拖到页面上。不用上传，不用账号，也不用等待服务器。这里检查的是“我们的 AI 立场”中那张[生成的昆士兰风暴图](/info/ai-stance.html)：由 Gemini 生成，再由 Lolly 打开、标记并转换。结果里的每一项都是在设备上根据文件自身的字节得出的。

![手机上的 Lolly Verify：风暴图片由 Lolly 制作，已签名且未经改动，并声明为 AI 制作](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=440&height=1500&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-mobile)

最先给出的是六个答案，每一个都单独检查：

- <!--i:seal--> **凭证**：签名有效，文件自签名以来字节没有变化。哪怕改动一个像素，这个答案就会不同。
- <!--i:sliders--> **制作工具**：文件中记录的软件。这里是 Google 的生成器和 Lolly。
- <!--i:sparkle--> **AI**：文件声明这张图片由机器制作。
- <!--i:document--> **许可证**、**个人数据**和**隐藏内容**：这个文件里什么都没发现。

完整的历史都在文件中。这里有九个步骤：前五个由 Google 在生成图片并添加水印时记录，后四个由 Lolly 在打开、标记和转换本页所用副本时记录。打开 **Credential journey**，就能按时间线查看。

![Lolly Verify 从风暴图片中读出的更改历史：先是 Google 记录的五个步骤，再是 Lolly 记录的四个步骤，最后是本页上的 WebP](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1440&height=1400&dpi=192&waitMs=6000&walker=1&format=svg&waitSelector=.valid-steps&drive=click%3A.valid-steps%20%3E%20summary%3Bwait%3A600&css=.valid-steps-list%7Bmax-height%3Anone%21important%7D.valid-steps%7Bpadding%3A16px%7D&cropSelector=.valid-steps&dark=1&filename=ai-stance-change-history)

以下检查是支撑上述演示的保证，每一项都可以重现。[Content Credentials](/info/content-credentials-identity.html) 解释了每一种结果。

<!--i:eti-globe-->
## 在浏览器中，无需其他工具

::: timeline
- <!--i:globe--> **1. 观察网络。** 打开 [lolly.tools](https://lolly.tools)，打开浏览器的开发者工具（F12），切换到**网络**并使用一个工具：在 [Lolly QR Code](/t/qr-code) 中输入网址，更改颜色，导出 PNG。每个请求都发往 `lolly.tools`：应用外壳、工具自己的文件和目录素材。没有分析主机，没有 CDN 信标，没有字体服务，也没有错误上报端点。你在工具中输入的内容**不会出现在任何请求中**，因为渲染在本地进行。
- <!--i:eyeoff--> **2. 断开网络。** 加载应用并打开一两个工具，然后离线（飞行模式，或开发者工具 → 网络 → 离线）并重新加载。工具库和你打开过的每个工具都照常工作，包括用你使用过的格式进行渲染和导出。工具的文件和格式的编码器在首次使用时缓存，因此在离线测试之前，请先在线使用一次该工具。这是本页最有力的一项检查：偷偷回传数据的软件，断网后就无法运行。
- <!--i:check--> **3. 数一数 Cookie。** 开发者工具 → **应用**（Firefox：**存储**）→ Cookie → `https://lolly.tools`。列表是空的：应用不设置 Cookie。把 `document.cookie` 粘贴到控制台，会得到 `""`。可选的 CA 注册会设置一个短期的 `HttpOnly` Cookie `lolly_ca_state`，作用范围限于 `/api/ca`，`document.cookie` 无法显示它。Lolly Work 实例使用自己的登录 Cookie；请与[隐私](/info/privacy.html#organisation-services-with-lolly-work)对照。
- <!--i:layers--> **4. 查看你自己的存储。** 在同一面板中，Lolly 保存的一切都摆在你面前：二十多个普通的 `localStorage` 键（主题、语言、侧边栏宽度、声音和视图设置，以及公开工具目录索引的缓存副本），以及 IndexedDB 中你自己的文档。每个值都是可读的字符串或 JSON，没有任何混淆。清除网站数据会移除这些本地记录，但不会移除同步备份或 Lolly Work 实例存储的记录。**设置 → 存储空间 → 清除我的所有数据**可以在应用中完成同样的操作，你可以看着各个存储和缓存清空。
- <!--i:lock--> **5. 检查漏洞披露的联系方式是否存在。** [`/.well-known/security.txt`](/.well-known/security.txt) 返回的是 [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116) 联系信息，而不是 HTML 页面。
:::

::: details 你在“网络”标签页中还可能看到什么
有些功能只在你使用时才会访问网络，每一项都能在同一标签页中看到：

- 在 Lolly Design System Setup 中添加 **Google Fonts** 字体，会从 Google 获取该字体系列；首次获取之前会显示一次同意对话框；
- 点击 **ICC 印刷配置预设**，会从 ICC 位于 color.org 的公开注册库获取该配置文件；
- 播放可选的内置**电台**，会从电台接收音频流；
- 在**会议规划器**中输入地点，会在 open-meteo 的地理编码服务中查询其坐标和时区，每个城市一次（结果保存在你的设备上），输入字段旁有相应说明；
- 在 **Lolly Street Map** 中查看十二个内置城市中心以外的地方，会从 openfreemap.org 下载该部分地图，每个区域一次（保存在你的设备上），“城市”字段有相应说明；
- **Lolly URL Screenshot** 会加载你输入的网址，整个过程你都能看到。

声明了网络能力的工具只能从其清单允许的主机获取内容，不在列表中的请求会直接失败。目前发布的工具都没有声明这项能力，因此上述列表由浏览器强制执行的 Content-Security-Policy 限定在相应的主机之内。[隐私政策](/info/privacy.html)中有涵盖上述所有内容的权威表格，包括受管理实例的流量，例如策略刷新和已启用的上报。
:::

<!--i:eti-code-->
## 在终端中

**6. 渲染端点只返回公开数据。** 唯一会把你输入的内容放进 URL 的服务器功能，是用于外链引用的渲染，它在这里处于启用状态。[隐私政策](/info/privacy.html)说明了这对你放入链接的内容意味着什么。

```bash
curl -s -o /dev/null -w '%{http_code}\n' 'https://lolly.tools/tool/qr-code.svg?url=test'
# 200
```

每个部署可以自行选择（`LOLLY_DISABLE_RENDER_GET=1`）：在设置了该变量的实例上，同样的探测会返回 `404`。这种差异说明设置正在生效，并不是不一致。

**7. 检查你的部署所启用的服务。** [服务器攻击面](/info/server-surface.html)列出了可选服务，并链接到各自的详细参考。如果使用 Lolly Work，请把它需要身份验证的 API、协作连接、存储和已配置的提供方一并纳入。对公开的 lolly.tools 进行探测，并不能检验组织的私有实例。

如果你运行自己的实例，[交付部署](/info/deploy-delivery.html)中有发布检查：模型完整性、边缘探测及其样本列表、显示用转换版本、私有下载网关，以及浏览器中的已签名目录。


<!--i:eti-search-->
## 在源代码中

如果部署的代码与公开的代码不同，以上一切都可能只是做做样子。所以，请检查代码。部署由[公开仓库](https://github.com/lolly-tools/lolly)构建：

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly
```

**8. 任何地方都没有跟踪器和分析 SDK。** 在发布的代码中（引擎、包括浏览器扩展程序在内的每个外壳、Tauri 桥接覆盖和 Service Worker、服务器函数以及工具包）搜索常见的可疑名称：

```bash
grep -rnF --include='*.ts' --include='*.js' --include='*.mjs' --include='*.html' \
  -e googletagmanager -e google-analytics -e posthog -e mixpanel -e hotjar \
  -e sentry.io -e segment.com -e '@vercel/analytics' \
  engine/src shells/*/src shells/chrome-extension shells/*/bridge-overrides \
  shells/web/public/sw.js services packages api community brands/*/tools
# (no output)
```

此扫描查找的是第三方跟踪 SDK，并不能证明没有第一方使用情况上报：Lolly Work 支持组织遥测和单独的审计日志，它们有各自的策略和测试。

**9. 没有第三方 DNS 解析器。** Lolly Verify 的 SEAL 检查从不通过 DNS-over-HTTPS 提供方发送查询，因为应用中没有解析器：

```bash
grep -rnF --include='*.ts' --include='*.js' --include='*.mjs' \
  -e cloudflare-dns.com -e dns.google -e /dns-query \
  engine/src shells/*/src shells/chrome-extension shells/*/bridge-overrides \
  shells/web/public/sw.js services packages api community brands/*/tools
# (no output: outside this page and its built copies, the only place those
#  hostnames appear in the repo is tests/no-trackers.test.ts, the test that
#  bans them)
```

**10. 证书服务不保留签发日志。** 身份 CA 不记录签发过什么，也不保留身份清单：没有标准输出行，没有 webhook，也没有证书存储。这一点可以通过搜索来确认：

```bash
grep -rn logIssuance services/ca api/ca
# (no output)
```

CA 确实会保留短期的工作状态：限流桶在其时间窗口内存储 IP 和电子邮件的哈希键，受管理部署的准入存储最多保留带密钥的标识符和请求摘要十分钟。详见 [Content Credentials 工程](/info/content-credentials-engineering.html#protocol)。

<!--i:eti-flask-->
## 由测试强制执行

上面的源代码检查也包含在测试套件中。[`tests/no-trackers.test.ts`](https://github.com/lolly-tools/lolly/blob/main/tests/no-trackers.test.ts) 检查的跟踪器名称比上面的扫描更多，出现以下情况时会让构建失败：

- 所扫描的已发布源代码（涵盖应用、引擎、服务器、扩展程序和工具包）中出现任何分析或跟踪 SDK；
- 该源代码中出现任何第三方 DNS-over-HTTPS 解析器；
- CA 签发日志重新出现在源代码**或**生成的服务器包中；
- 隐私政策缺少法律要求的声明（指明的控制者、法律依据、投诉权）。

请在克隆的仓库中自行运行（Node 22、24 或 26；此文件不需要 `pnpm install`）：

```bash
node --test tests/no-trackers.test.ts
# ✔ no analytics or tracking SDK appears anywhere in shipped source
# ✔ no third-party DNS-over-HTTPS resolver is contacted
# ✔ the certificate service logs no personal data
# ✔ privacy policy states a controller, a legal basis and a right to complain
```

完整的测试套件（`pnpm install && pnpm test`）还会运行数千项测试，包括[安全与验证](/info/security.html)中介绍的对抗性密码学测试。

<!--i:eti-eye-off-->
## 从外部无法验证的内容

- **托管访问日志。** 任何服务器都可以记录它响应的请求：IP 地址、路径和时间。从外部探测无法确定日志保留多久。日志记录、轮换和导出由运营方控制，运营方必须披露这些选择。本地渲染让普通编辑留在你的设备上；可选的服务器渲染和共享工作区服务则有隐私政策中说明的单独数据流。
- **部署运行的确实是这份代码。** 你可以核实源代码是干净的，以及部署后的行为与源代码一致，上述检查涵盖了这两点。Web 平台不为网页部署提供二进制级别的证明。缓解措施是公开仓库、强制执行的测试和离线检查：被篡改并偷偷回传数据的部署，会立即无法通过第 1 项和第 2 项检查。
- **工具钩子。** 内置工具的可选逻辑经过审阅，但没有沙盒隔离：除非工具选择使用 Worker，否则它在页面中运行。lolly.tools 上的每个工具都是第一方工具，发布前都经过审阅。[威胁模型](/info/threat-model.html#trust-boundaries)说明了钩子在哪里运行，以及受到哪些限制。

<!--i:eti-warning-->
## 如果检查未通过

如果本页内容与你观察到的情况有出入，这就是一份安全报告。请通过[安全与验证](/info/security.html#reporting-a-vulnerability)中的私密渠道发送。我们采用协调披露，并为报告者署名。
