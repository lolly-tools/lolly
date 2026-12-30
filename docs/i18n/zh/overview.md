# Lolly 架构

![Lolly 图标：绿白相间的大棒棒糖](/info/icon.svg)

Lolly 有一个引擎、多个外壳和多组工具包。引擎绘制每一个文件，外壳在某个平台上运行引擎，工具则是任何外壳都能加载的数据文件夹。想了解 Lolly 做什么、谁在使用，请先阅读 [Lolly 如何工作](/info/how-lolly-works.html)。

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) 逐个介绍引擎的模块，由代码生成。[威胁模型与信任边界](/info/threat-model.html)从信任边界的角度描述同一架构，并列出引擎把哪些内容视为不可信。

<!--i:eti-layers-->
## 全局图景

最上层是作为数据的工具。中间的引擎不依赖任何平台。底层的外壳实现同一份契约，内容则由目录提供。

![工具向共享引擎提供清单、模板和钩子。网页、Tauri 和终端外壳实现 HostV1 能力桥接，并从目录读取工具和素材。](/info/diagrams/concepts/platform-layers.svg)

凡是能用纯数据和 Handlebars 描述的，都属于**引擎**。凡是接触 DOM、文件系统、网络或任何浏览器或操作系统 API 的，都属于**宿主**，也就是桥接中外壳的一侧。引擎是开源的。任何只与某个品牌有关的内容都不会进入引擎。

<!--i:eti-folder-shared-->
## 仓库结构

Lolly 是一个仓库。下面的每个目录都是普通目录，只有 `brands/suse` 例外：它是一个**私有** git 子模块，包含 SUSE 工具包和目录，公开克隆不会获取它。内容配置文件（`profiles.json`）决定一次构建读取哪些包。每个进程各自解析自己的配置文件，没有全局开关。[构建指南](/info/build-guide.html)给出了克隆命令，以及如何在私有包内提交更改。

| 目录 | 内容 |
|---|---|
| `engine/` | 与平台无关的核心：加载器、运行时、输入项、模板、URL 模式、单位和各格式模块 |
| `shells/` | 网页应用、Tauri 桌面和移动应用、CLI、TUI 和浏览器扩展程序 |
| `packages/` | 工具作者 SDK（`@lolly-tools/core`）、共享的 Node 外壳组件和文档渲染器等 |
| `community/` | 与品牌无关的工具，以及共享的表情符号包 |
| `brands/` | 品牌包：`lolly-demo`（Lolly Demo，lolly.tools 使用的设计系统）、`lolly-start`（空白起始包）和私有的 `suse` |
| `services/` | 可选的 MCP、证书和 Penpot 服务，以及它们共用的服务器代码 |
| `schemas/` | 用于工具清单、素材条目和素材引用的 JSON Schema |
| `scripts/`、`tests/`、`docs/`、`api/` | 构建和目录脚本、引擎测试套件、本文档，以及生成的无服务器函数包 |

::: details 你最先接触到的引擎和外壳文件
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note 仓库根目录下没有 `tools/` 或 `catalog/` 目录
`packages/node-shell/src/content-roots.ts` 根据 `profiles.json` 找到每个工具和目录。真正的 `tools/` 和 `catalog/` 只会写入构建输出，例如 `dist/`、RPM 内容或容器镜像，因为浏览器通过 HTTP 获取这两个路径。
:::

<!--i:eti-monitor-->
## Lolly 在哪里运行

每个应用都使用同一个引擎和同样的工具文件。

- **网页应用。** 一个渐进式 Web 应用。Service Worker 缓存工具和素材之后，即可离线使用。它不需要账号，状态存放在每台设备的 IndexedDB 中。桌面和手机共用一套响应式布局。在手机上，控件会变成底部面板，导出控件从悬浮按钮打开。
- **桌面和移动应用。** 用 Tauri 打包的同一网页应用，带有原生文件对话框和文件系统状态，可以完全离线使用。
- **CLI。** `lolly <tool-id> --input=value --output=file.png` 在无界面 DOM 中加载同一引擎并写入文件。它就是换了传输方式的 URL 模式。请参阅 [CLI](/info/cli.html)。
- **TUI。** 全屏、以键盘为主的终端应用。它复用 CLI 的桥接，把已保存的会话存放在磁盘上：安装了桌面应用时放在其文件夹中，否则放在 `~/.lolly` 下。只有当某种格式需要时，它才会启动一个受限范围的无界面浏览器。请参阅 [TUI](/info/tui.html)。

![桌面分栏视图：左侧是由清单生成的控件，右侧是实时画布](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

在手机宽度下，控件面板位于顶部，预览占满屏幕。

![430px 宽屏幕上的音频图：上方是控件面板，下方是完成的方形作品和悬浮导出按钮](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

网页应用还带有**批处理**（`#/batch`，`shells/web/src/pro/`），这是一个电子表格式的网格，可用一个或多个工具一次渲染许多行。请参阅 [Lolly Batch 与 Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design)。**设置 → 能力**列出了 Lolly 能做的一切。

![批处理网格，带有四块房间标牌，每行一块](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## 架构承诺

这些决定已经确定。代码库中的其他决定都以它们为基础，因此改变其中任何一项都是一项重大工程。

### 1. 声明式工具，并留有命令式出口

一个工具由清单（`tool.json`）、模板（`template.html`）和可选的 `hooks.js` 组成。**输入项由清单声明**，从不根据模板中的 Handlebars 标记推断。大多数工具只有清单和模板，因此不写代码的人也能制作。

![街道地图的侧边栏：地点部分已展开，显示城市字段和已保存的视图，下方还有五个折叠的部分，全部由清单绘制](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

需要计算数值的工具，例如二维码编码或图表成形，会添加钩子：由运行时调用的具名生命周期函数，调用时注入能力桥接。钩子是可移植性契约，而不是安全沙盒。它们在时间预算内运行。钩子经证明不依赖页面全局变量的工具会设置 `isolate: true`，在 Worker 中运行。[工具钩子](/info/tool-hooks.html)介绍了生命周期和预算。[威胁模型](/info/threat-model.html)说明了页内执行器能隔离什么、不能隔离什么。

### 2. 工具和素材是数据，而不是打包的代码

网页和 Tauri 应用在启动时获取工具目录和素材目录，将其缓存，并使用缓存的内容运行。新增工具或素材不需要发布新版应用。素材字节带有 SHA-256 校验和。缓存是否失效由素材的 `id` 和 `version` 决定。

### 3. 能力桥接是工具唯一能看到的 API

工具从不触碰模板之外的 DOM，从不直接调用 `fetch`，也从不读取文件系统。它们调用带版本的 `host.*` 方法。契约定义在 `packages/core/src/host-v1.ts` 中，属于工具作者 SDK `@lolly-tools/core`。第三方可以基于该 SDK 开发，而无需依赖引擎。`engine/src/bridge/host-v1.ts` 重新导出其类型。

| 必需的 API | 作用 |
|---|---|
| `host.profile` | 用户的个人资料；通过 `bindToProfile` 预填输入项 |
| `host.assets` | 目录查询、素材解析和宿主的选择器 |
| `host.state` | 保存和加载输入槽位：网页使用 IndexedDB，Tauri 使用文件系统，CLI 使用内存 |
| `host.clipboard` | 把文本或图片写入剪贴板，并按平台提供后备方案 |
| `host.export` | 将渲染目标栅格化或序列化，以及设备端文件转换路径 |
| `host.log` | 向宿主输出分级日志 |

其他所有 API 都是可选的附加项：`tokens`、`text`、`color`、`geom`、`pdf`、`compose`、`media`、`recorder` 等等。清单中的 `requires` 列出其钩子不经检查就调用的可选 API。缺少其中任何一项的宿主不会挂载该工具。其余的由钩子进行功能检测。有些 API（例如 `recorder`）还需要工具声明的设备能力。`packages/core/src/host-v1/apis.ts` 列出了全部 API，[宿主 API](/info/host-api.html) 逐一记录。新增方法属于次版本更新；移除或更改方法属于主版本更新，且 v2 发布后 v1 仍会继续工作。

### 4. 素材 ID 永久不变

`lolly/logo/primary` 是一份契约。ID 一旦发布，就不会改变，也不会被重复使用。字节变化会提升素材条目中的 `version`。被替换时会设置 `deprecated: true`，并可选择设置 `replacedBy`。现有引用始终能够解析，因此已保存的会话和共享链接可以持续使用多年。

### 5. URL 模式是一等公民

每个输入项都可以表示为 URL 参数，因此一个链接就是一个成品文件：

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![大字号的引文卡片：Six voices, one room, no amplification，署名 Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

改一个参数，就会得到不同的文件。这个调色板由一种种子颜色、一种和谐关系和一个阶数构成：

![四种色相、每种九阶，全部由一种种子颜色生成](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI 根据其参数构建相同的 URL 状态，并运行同一流程，因此不会与应用产生偏差。`engine/src/url-mode.ts` 负责解析和序列化 URL 状态。保留名称（`format`、`width`、`dpi`、`c2pa`、`z` 等）从不传给工具。[保留的 URL 参数](/info/url-parameters.html)列出了全部名称。素材输入项通过 `id` 传递，并在填充模板之前经由 `host.assets.get()` 解析。

### 6. 存储通过桥接进行

网页应用使用 IndexedDB，Tauri 使用文件系统，CLI 使用内存。工具只能看到 `host.state.save(slot, data)` 和 `host.state.load(slot)`，看不到 `localStorage`。用户无需账号，就能为每个工具保留多个具名会话。由于所有存储都经过桥接，这些状态也可以转移。`shells/web/src/data-transfer.ts` 把状态导出为一个 `lolly-backup` 文件，可导入任何其他安装（[数据传输](/info/data-transfer.html)）。[同步](/info/sync.html)会把同样的数据包发送到用户选择的存储。

### 7. 成熟度标签说明工具的状态

每份清单都设置 `status: official | community | experimental`。工具库按状态排序。实验性工具默认在导出中加水印：除非调用方传入 `watermark: false`，否则运行时会开启水印。设备端工具除外。团队自己的目录流程建立在这些标签之上。

### 8. 输入项在清单中声明类型

每个输入项都有一个 `type`：`text`、`longtext`、`number`、`boolean`、`color`、`select`、`asset`、`date`、`time`、`datetime-local`、`url`、`blocks`、`vector`、`table` 或 `file`。宿主为每种类型渲染控件，因此工具不需要编写控件代码。任何输入项都可以带有 `bindToProfile`。其中三种类型最为重要：

- **`asset`** 带有 `filter` 和 `allowUpload`，是通往素材系统的桥梁。`allowUpload: false` 会把槽位限制为素材库中的素材。用户上传的内容采用与素材库相同的 `AssetRef` 类型。
- **`blocks`** 是在侧边面板中编辑的重复字段组，用于议程、导视、示意图等工具。点击渲染出的区块会聚焦到对应的行。
- **`file`** 把用户自己的文件保留在内存中，供 Lolly Clean 和 Lolly Pages 等设备端实用工具使用；**`vector`** 则把固定的一组数字合并为一个控件。

### 9. 模板不含逻辑

模板采用 Handlebars，因此不写代码的人也能编写。`{{x}}` 会转义，`{{{x}}}` 则须显式选用。逻辑放在 `hooks.js` 中，便于审阅。许多模板对钩子计算出的标记使用 `{{{`，因此每个钩子都必须对交出的内容进行转义。可用的助手有 `default`、`upper`、`lower`、`eq`、`markdown`、`asset`、`framing` 和 `media`，另有 `icsStamp`、`rfcText`、`csvCell` 和 `arrow`，用于并列的 `.ics`、`.vcf` 和 `.csv` 模板。详见[模板与渲染](/info/tool-rendering.html)。

### 10. 工具可以组合工具

一个工具可以嵌入另一个工具的渲染结果，而工具之间无需相互导入。组合由引擎解析。清单可以声明 `composes: [{ id, tool, inputs }]`，并用 `{{asset <id>}}` 放置子项。可移植的嵌入网址（`https://lolly.tools/tool/<id>.svg?…`）会在本地渲染子项；Lolly Design 就是这样放置实时二维码或图表的。SVG 子项在 SVG 或 PDF 父项中保持为矢量。子项是中间产物，从不加水印或标记。无法渲染某个子项的外壳会让该槽位留空，父项仍会渲染。详见[组合与品牌叠加](/info/tool-composition.html)。

<!--i:eti-scissors-->
## 我们选择不做的事

- **模板中不允许任意 JavaScript。** 逻辑放在 `hooks.js` 中。
- **不强制使用素材服务器。** 用户在应用中把自己的文件添加到“素材”，并以会话的形式交接工作：只涉及输入和设置时用分享链接，需要附带上传内容时用 `.lolly` 文件。共享的会话可以成为工具选择器中的模板。需要受管控目录的组织，可以使用 Lolly Work 的目录、审批和策略，也可以在 git 中管理品牌包并在那里审阅更改。
- **不强制访问控制。** 开放的应用默认是公开的。品牌风险由成熟度标签和水印来应对。团队需要时，组织登录、角色和策略由 Lolly Work 提供。
- **没有中央数据库。** 用户状态留在每台设备上，可选的同步会把它复制到用户选择的存储，绝不会进入 Lolly 数据库。
- **工具与引擎之间没有共享的代码路径。** 引擎和社区工具是开源的。私有的 `brands/suse/` 等品牌包按自己的条款拥有自己的工具和目录。没有任何工具从 `engine/` 导入。

<!--i:eti-refresh-->
## 一次渲染的生命周期

有人打开 `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`：

1. **启动。** 网页应用打开 IndexedDB，建立能力桥接，并同步工具目录和素材目录，离线时则从缓存加载。
2. **路由。** 路径选定 `qr-code` 的工具视图，以查询参数作为初始值。
3. **加载。** `loadTool` 获取 `tool.json`，根据模式验证，并获取模板、样式和钩子。
4. **解析链接。** `parseUrlState` 把参数转换为输入值。素材引用（例如 `?logo=lolly/logo/primary`）会变成尚未解析的 `{ id }`。
5. **启动运行时。** `createRuntime(tool, host, initialValues)` 根据个人资料数据、默认值和链接构建输入模型，解析素材引用，加载钩子并调用 `onInit`。
6. **渲染。** 外壳订阅运行时，根据模型绘制控件，并把填充后的模板写入 `#tool-canvas`。
7. **交互。** 输入内容会调用 `runtime.setInput`，它应用约束，调用 `onInput`，再次填充模板并重新绘制。
8. **导出。** **下载**会调用 `runtime.export(node, format)`，由外壳的 `host.export` 生成文件：栅格图、来自 DOM 遍历器的矢量图、PDF、文档，或 `schemas/tool.schema.json` 中的其他格式之一。物理单位按格式转换。格式支持时，会嵌入元数据和 Content Credentials。实验性工具的水印由宿主添加，而不是由工具添加。导出步骤详见[模板与渲染](/info/tool-rendering.html)和[导出文件](/info/exporting.html)。

![?options 打开的导出面板：文件名和格式、尺寸，以及写入文件的按钮](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

同样的生命周期也在 Tauri 中运行，以及在带有无界面 DOM 的 CLI 中运行，后者的输出写入文件或标准输出。

<!--i:eti-stamp-->
## 许可证

代码（包括 `engine/`、`shells/`、`services/`、`schemas/` 和文档生成器）采用 MPL-2.0，位于同一个公开仓库 [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly) 中。文档文字采用 CC BY-SA 4.0。每个品牌包在各自的 `NOTICE.md` 中写明自己的条款：社区工具采用 MPL-2.0，私有的 SUSE 包为 SUSE 专有。完整的许可说明见[关于](/info/about.html)。
