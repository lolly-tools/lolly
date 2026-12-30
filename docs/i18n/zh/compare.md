# Lolly 逐个工具对比

Lolly 在你自己的设备上制作遵循品牌的成品文件。它可以取代一些设计应用，也可以与另一些配合使用。下面每个页面都先说明对方产品做得更好的地方。

_上次核实：2026 年 9 月 28 日。_

<!--i:eti-grid-->
## 按产品对比

- [Lolly 与 Canva](/info/compare-canva.html)：模板、日常设计和共享品牌制作。
- [Lolly 与 Adobe](/info/compare-adobe.html)：编辑、转换、专业输出和 Content Credentials。
- [Lolly 与 Figma](/info/compare-figma.html)：设计、实时协作和可反复使用的素材制作。
- [Lolly 与 Penpot](/info/compare-penpot.html)：开源设计、共享变量和组织工作。
- [Lolly 与品牌门户](/info/compare-brand-portals.html)：已批准的素材库、锁定的模板、身份、审阅和报告。
- [Lolly 与渲染 API](/info/compare-render-apis.html)：在你的设备、CI 或自己的服务器上自动生成，以及[如何迁移](/info/work-move-from-render-api.html)自 Bannerbear 或 Placid。
- [Lolly 与在线文件转换器](/info/compare-converters.html)：在你自己的设备上转换格式。
- [AI 设计 MCP 对比](/info/create/compare-ai-design-mcps.html)：Lolly Tools 与 IMG.LY CoDesign 的文件格式、托管、代理访问和许可。

[Lolly 与其他工具的对比](/info/positioning.html)提供按能力逐项对比的视图。每份对比都注明日期。任何与产品现状不符的说法都需要更正。

<!--i:eti-map-pin-->
## 什么在哪里运行

每份对比都涉及同一个开源项目的两个部分。**Lolly** 是引擎、应用和工具。**Lolly Work** 是面向组织的服务器，在 [lolly-work 仓库](https://github.com/lolly-tools/lolly-work)中维护。两者都采用 MPL-2.0，由组织决定开启哪些 Lolly Work 服务。

::: cols
## 在你的设备上：Lolly

- 单独使用不需要账号
- 制作、编辑、转换和导出
- 保存所需的工具和素材后可离线使用
- 在设备上签署 Content Credentials
- 两台设备之间的私密协作，不经过服务器

## 在你所在组织的服务器上：Lolly Work

- 单点登录、SCIM 配置、角色和策略
- 共享目录、团队项目和团队协作
- 审批、使用情况报告和审计记录
- 服务器渲染、可恢复的任务和经批准的交付
- 以组织身份进行服务器签名
:::

单独使用时，文件留在设备上。如果选择共享项目、团队协作、服务器渲染或交付，就会把该功能所需的数据发送到你所在组织的服务器。

<!--i:eti-info-->
## 每份对比的共同前提

以下限制适用于这组页面中的每一页：

- **Lolly Work 协作目前在单个服务器节点上运行。** 其规模和运行历史与历史悠久的托管产品不同。[Lolly Work 状态与路线图](/info/work-status.html)记录了目前的限制。
- **[公开演示](/info/start/what-lolly-work-does-today.html#try-the-demo)是临时的。** 要长期部署到组织中，需要持久存储和运营方。[安装 Lolly Work](/info/work-install.html)对两者都有说明。
- **Lolly 和自托管的 Lolly Work 都没有按席位收取的软件许可费。** 托管、存储和运营仍需要费用。
- **有签名不等于签名者受信任。** 只有当验证方信任签署该文件的证书时，才会显示签名者受信任。[Content Credentials 身份](/info/content-credentials-identity.html)解释了其中的原理。
