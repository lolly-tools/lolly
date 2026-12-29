# Lolly 面向构建者

技术文档--面向编写工具、将 Lolly 集成到工作流程中、自行部署，或扩展该平台的任何人。

**这对你有什么好处。** 工具只需构建一次，之后同样的需求就不会再找上你。那些占用你整个下午、不断重复的"能不能帮我做一个…"，会变成一个模板，让其他人自己填写就能正确完成，不用你插手。你的工作成果就是普通的 HTML/CSS/JS：可版本控制、可比对差异、可审查，运行在一个开放的引擎之上，没有供应商锁定，因此始终属于你。把生产流程自动化之后，你的时间就能花在有意思的问题上，而不是第一万次导出。

Lolly 是一个与平台无关的**引擎**，在多个**壳层**（web PWA、Tauri 桌面/移动端、CLI、TUI）中运行同一条渲染路径。工具是**数据，而非打包的代码**--由一个清单、一个模板加上可选的 hooks 组成--因此新工具无需应用更新即可发布。先阅读[概览](/info/overview.html)了解架构，再根据你要构建的内容选择合适的路线。

刚接触这个平台？**[快速入门](/info/quickstart.html)**能在你深入了解之前，先帮你搭建好一个品牌并完成第一次渲染。

## 理解架构



- **[概览](/info/overview.html)** - Lolly 存在的原因、引擎/壳层/工具的分离方式、能力桥接（capability bridge），以及已经确定下来的架构承诺。
- **[设计令牌](/info/design-tokens.html)** - 品牌所使用的 DTCG 令牌模型，以及工具如何使用这些令牌。

## 编写工具

下面每一个控件都是由 `tool.json` 中声明的输入项生成的。你写下清单里的那一行，宿主负责画出控件，而同一个模型也驱动着 CLI 和 URL。

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[编写工具指南](/info/authoring-tools.html)** - 完整指南：清单、模板、样式、hooks、组合方式与发布流程。
- **[编写素材指南](/info/authoring-assets.html)** - 目录素材、层级、语言区域、调色板、可主题化图标与字体。
- **[Host API](/info/host-api.html)** - 每个工具都基于其编写的 `HostV1` 能力桥接（这是工具唯一可见的 API）。
- **[URL 模式](/info/url-mode.html)** - 将每个输入都表示为 URL 参数；保留参数、紧凑编码、打包链接。

## 运行与集成

- **[CLI](/info/cli.html)** - 无界面渲染；与图形界面走相同的渲染路径，由 `--foo=bar` 形式的命令行参数驱动。
- **[TUI](/info/tui.html)** - 交互式终端壳层。
- **[MCP 服务器](/info/mcp.html)** - 让 AI 代理能够发现并运行工具的原生端点。
- **[AI 代理](/info/ai-agents.html)** - 由模型驱动 Lolly：一个 URL 就是一个 API。
- **[Chrome 扩展](/info/extension.html)** - 将实时 URL 捕获为可复用的素材。

## 发布与运维

- **[构建指南](/info/build-guide.html)** - 构建所有目标平台：CLI、TUI、桌面端、移动端。
- **[部署](/info/deployment.html)** - web 应用、各端应用与后端服务；每个部分各自运行在哪里。
- **[配置](/info/configuration.html)** - 配置文件（profiles）、品牌包、能力开关、功能标志与目录校验。

## 信任与数据

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Content Credentials Identity](/info/content-credentials-identity.html)** - 面向设备端 C2PA 的 CA 签发签名；引擎契约与运维手册。
- **[数据传输](/info/data-transfer.html)** - `lolly-backup` 包：信封结构、完整性与跨壳层保证。
- **[关于](/info/about.html)** - 项目介绍、许可边界与代码仓库。
