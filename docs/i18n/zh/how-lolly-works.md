# Lolly 如何工作

一个 Lolly 工具包含一类文件的规则：版式、字体、颜色，以及别人可以更改哪些部分。无论是你、同事、脚本还是 AI 代理填写字段，每个文件都遵循这些规则。

<!--i:eti-repeat-->
## 一个工具，你的规则，许多文件

工具只需设置一次。从一张卡片，到覆盖十几种语言的整张电子表格，每个文件的字体、颜色和间距都保持一致。

![“文字标志”工具，文本框中输入了 Form，控件旁边是完成的粉色文字标志](/info/shots/aud-rules-in-the-tool.svg)

制作第一百个文件的人只需输入文字，因此要检查的东西更少。

<!--i:eti-users-->
## 谁会接触工具

一个组织中的三种角色，共同制作一张推广活动卡片。

![设计师在工具中一次性设定规则；开发者从脚本运行它，任何人都可以填写字段；两者都能做出成品文件](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **设计师设定规则。** 他们用品牌的字体和颜色在 Lolly Design 中排好卡片，再选择哪些字段保持开放。这件事只做一次。
- <!--i:code--> **开发者扩大规模。** 同一个工具通过命令行在每晚的脚本中运行。每天早上，新的图表或新的语言版本就已准备好。
- <!--i:people--> **任何人填写内容。** 一位在飞机上的销售代表，没有网络，也没有设计基础，打开工具就能做出明天会议要用的卡片。
:::

开发者的新图表就是这样一次渲染，由一串数据和几项设置生成：

![带标题的堆叠面积图，三个系列以冷色调分层显示，带有坐标轴、图例和标题](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## 得到文件的四条途径

每条途径都在同一个工具上运行同一个引擎，因此脚本生成的文件与你在应用中预览的一致。

![URL 参数和命令行参数变成同一个输入模型，经由同一个共享运行时和导出桥接运行](/info/diagrams/concepts/one-render-path.svg)

- <!--i:people--> **在应用中，一次一个。** 打开工具，填写字段，按**导出**。[制作你的第一份文件](/info/make-something.html)会带你走一遍。
- <!--i:layers--> **在应用中，一次许多。** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)（`#/batch`）接收粘贴或导入的表格，每行渲染一个成品文件。
- <!--i:cpu--> **通过脚本或 AI 代理。** [CLI](/info/cli.html) 以无界面方式运行工具，[MCP 服务器](/info/mcp.html)让代理发现并运行工具。指向工具的链接也包含输入内容。
- <!--i:server--> **通过你所在组织的服务器。** [Lolly Work](/info/organisation.html) 按照组织的登录和工具策略在服务器上渲染，保留可恢复的任务，并保存输出，供下载或经审批后交付。

一项任务能走哪条途径，取决于工具的格式和宿主的能力。有些格式需要浏览器，因此命令行会把它们交给浏览器层处理。[使用 CLI 渲染](/info/cli-rendering.html)列出了哪些格式在哪里渲染。

<!--i:eti-monitor-->
## 什么在哪里运行

制作、编辑和导出都在你的设备上运行，不需要账号。需要服务器的功能，例如同步或把文件发送到已连接的服务，只有在你使用该功能时才会连接。使用 Lolly Work 时，共享项目、团队实时编辑、审批和服务器任务会使用你所在组织的服务器。[什么在哪里运行](/info/compare.html#what-runs-where)把两部分并列说明。

<!--i:eti-graduation-cap-->
## 接下来读什么

- [制作你的第一份文件](/info/make-something.html)，现在就试试。
- [开始](/info/quickstart.html)，换上你自己的设计系统。
- [自动化](/info/builders.html)，了解命令行、链接和代理。
- [Lolly 架构](/info/overview.html)，面向贡献者：引擎、外壳，以及把它们结合在一起的规则。
