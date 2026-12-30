# Lolly 与渲染 API

Lolly 在你自己的电脑、CI 或你掌控的服务器上用模板生成图片。你可以用它取代 Bannerbear 或 Placid 等托管 API。[从托管渲染 API 迁移](/info/work-move-from-render-api.html)给出了步骤。

_上次核实：2026 年 11 月 5 日。_

<!--i:eti-award-->
## 托管渲染 API 做得更好的地方

[Bannerbear](https://www.bannerbear.com/) 和 [Placid](https://placid.app/) 是托管服务：你发送请求，服务器由别人运行。

- **没有需要运维的东西。** 没有服务器、数据库、存储、更新或容量规划。
- **托管的模板编辑器**，带有可直接改编的模板。
- **一个 API 提供更多输出类型。** 两者都有视频和 PDF 端点，Bannerbear 还记录了动画输出、WebP 和 AVIF、截图以及 AI 背景去除。
- **它们自己的集成和支持。**

如果这正是你想要的方式，这些服务是可靠的选择。

<!--i:eti-home-->
## 自托管能带来什么

- **内容留在你的系统中。** 输入、素材和输出都存放在你选择的基础设施上。在设备或 CI 中渲染不需要任何服务。
- **规则就在工具里。** 颜色、字体、徽标和锁定的输入都来自你的[设计系统](/info/brand-studio.html)，因此调用方只能更改你允许的内容。[Lolly Work](/info/compare.html#what-runs-where) 会对每个请求应用工具可见性和输入策略。
- **到处都是同一个工具。** 无论在笔记本电脑、CI 任务还是服务器上，工具都根据相同的输入渲染。大家也可以在应用中编辑同一个工具。
- **由你保留的记录。** [渲染回执](/info/work-renders.html#evidence-and-identity)、审计记录，以及在你配置签名身份时的 Content Credentials。
- **开源，没有计量收费。** 代码由你运行，你只需为自己的基础设施付费。

那些服务替你做的工作由你自己承担。长期运行的服务器需要持久的数据库和输出存储。需要浏览器的工具则需要 Chromium 工作进程。[安装 Lolly Work](/info/work-install.html)对两者都有说明。

<!--i:eti-table-->
## 各项工作如何对应

| 工作 | 托管渲染 API | Lolly |
|---|---|---|
| 用数据填充模板 | 指明模板及其图层的 API 请求 | 指明工具及其输入的 [URL](/info/url-mode.html)、[CLI](/info/cli.html) 或[服务器 API](/info/work-automation-api.html) |
| 用一张表生成许多文件 | 批处理和合集 | 设备上的[批处理](/info/batch.html)，或服务器上的[渲染批处理](/info/work-renders.html#batches-with-durable-rows) |
| 等待或轮询结果 | 轮询，或同步选项 | 可轮询的持久渲染，或即时渲染 |
| 完成后调用 webhook | 支持 | 向你允许的来源发送[带签名的回调](/info/work-renders.html) |
| 动态图片 URL | 支持 | [共享链接和 `/render` URL](/info/url-mode.html) |
| 编辑模板 | 托管的编辑器 | [设计](/info/using.html)，在你的设备上 |
| 代理 | 两者都发布了 MCP 服务器 | [MCP](/info/mcp.html)，Lolly Work 上另有受令牌策略约束的组织端点 |

Lolly 自己的输出类型列在[导出](/info/exporting.html)中。目前在 Work 服务器上，持久渲染可生成 SVG、PNG、JPG 和 PDF，[视频则由设备、CLI 和 MCP 制作](/info/work-renders.html#production-still-checks-and-permitted-repairs)。

<!--i:eti-folder-move-->
## 哪些可以迁移，哪些不能

| | Bannerbear V5 | Bannerbear V2 | Placid |
|---|---|---|---|
| 你的请求 | Work 的迁移 API 接受相同的结构 | 相同 | 相同 |
| 你的模板 | 以可编辑文档的形式**导入**，结构尚未确认的图层类型除外 | 仅字段名称和预览。每个模板都需重建 | 仅字段名称和预览。每个模板都需重建 |
| 现有的动态 URL | 不支持 | 不支持 | 更换主机后，已签名的 URL 配合你原来的私有令牌仍可使用 |
| Webhook | 不支持已注册的 webhook | `webhook_url` 可用 | `webhook_success` 可用 |
| WebP 和 AVIF 输出 | 指明格式并拒绝 | 不提供 | WebP 指明格式并拒绝 |
| 动画、视频、合集、截图 | 迁移 API 不涵盖 | 迁移 API 不涵盖 | 迁移 API 不涵盖 |

::: note 依据公开文档构建
以上内容依据各厂商的公开文档构建，尚未用真实账号运行过。如果你有账号，[迁移指南](/info/work-move-from-render-api.html#check-it-on-your-own-account)中有一份简短的检查清单。
:::

你可以只迁移一个模板，其余的留在原处。[离开 Lolly](/info/work-move-from-render-api.html#leave-lolly-too)同样开放：工具都是普通文件，CLI 不需要服务器就能渲染。

<!--i:eti-building-->
## 服务由谁运行

使用 Lolly 时，个人在本地渲染，团队则在自己的基础设施上运行 Lolly Work。服务器任务会把输入和所需素材发送到该实例。设备端途径则不会。

Bannerbear 和 Placid 是各自所有者的商标。本页依据它们的公开文档说明产品的重叠之处，与两者均无关联。
