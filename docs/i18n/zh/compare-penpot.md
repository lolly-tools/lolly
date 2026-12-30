# Lolly 与 Penpot

Penpot 用于设计界面和原型，Lolly 用于根据设计制作成品文件。两者都是开源的，也读取同样的设计变量，因此团队可以把两者结合使用。

_上次核实：2026 年 9 月 28 日。_

<!--i:eti-award-->
## Penpot 做得更好的地方

[Penpot](https://penpot.app/) 提供界面设计、组件、灵活布局、交互原型和开发检视，并带有实时编辑和实时光标。它提供托管和自托管两种部署方式，包括 [Docker 和 Kubernetes 安装选项](https://help.penpot.app/technical-guide/getting-started/)。要设计应用，就该用 Penpot。

<!--i:eti-blend-->
## 两者重叠的部分

[Penpot 的设计变量](https://help.penpot.app/user-guide/design-systems/design-tokens/)采用 DTCG 格式，Lolly 也能读取，因此颜色、字体和其他变量值可以在两者之间转移。Lolly 的[导入设计](/info/design-import.html)可以把 `.penpot` 导出文件打开为可编辑的版式，而 Lolly 中的**发送到 Penpot**会以 `.penpot` 归档的形式把设计送回。Lolly 还维护着 [Penpot 版 Lolly Export 插件](https://github.com/lolly-tools/lolly-plugins-penpot-export)，它使用 Lolly 的引擎，可按你的选择在设备上添加 Content Credentials。

<!--i:eti-lolly-->
## Lolly 如何完成重叠的工作

Lolly Design 画布可以制作可编辑的素材，也可以把版式变成[带规则的工具](/info/create-a-tool.html)。同一个工具在浏览器、桌面应用或 CLI 中渲染，并根据数据生成各种变体。单独使用的 Lolly 在设备上渲染和签名，不需要账号或服务器。[私密协作](/info/collaborate.html)让两台设备直接配对。

<!--i:eti-building-->
## 在组织中使用

Lolly Work 增加了单点登录、SCIM 配置、共享目录和项目、角色、审批、审计记录、团队协作和服务器渲染。两个仓库都采用 MPL-2.0，组织可以同时运行两者。[什么在哪里运行](/info/compare.html#what-runs-where)把两部分并列说明。

你可以两者都用：用 Penpot 设计界面和制作原型，用 Lolly 制作需要反复生成的文件。

Penpot 是其所有者的商标。本页说明两种产品的重叠之处，与 Penpot 没有关联。
