# Lolly 与其他工具的对比

Lolly 在你自己的设备上制作符合品牌规范的文件，不需要账号。**Lolly Work** 是面向团队的服务器，在你的组织运行的机器上提供登录、共享项目、审批和服务器渲染。两者都是采用 MPL-2.0 的开源软件。

大多数团队会保留现有的工具：设计应用提供设计，DAM 仍是记录来源，Lolly 则把获批的输入变成成品文件。[将 Lolly 与你现有的 DAM 配合使用](/info/use-with-dam.html)介绍了这种组合。这种组合背后的理念是[内容自主权](/info/content-sovereignty.html)。

<!--i:eti-gauge-->
## 当今的工具

每个圆环显示一类产品对某项需求的满足程度。按下某一行旁边的 **?** 可查看证据，按下图例旁边的 **?** 可了解评分方式。

::: figure positioning-comparison
能力对比。竞品研究依据厂商文档，时间为 2026 年 8 月至 11 月 21 日。Lolly 和 Lolly Work 的审阅日期为 2026 年 11 月 21 日。评分：0 表示没有，25 表示需要变通，50 表示确有此功能但受限或不完整，75 表示能力强但有附带条件，100 表示核心能力。
:::

::: details 2026 年 11 月有变化的评分及其来源
- Canva：[API 更新日志](https://www.canva.dev/docs/apps/rest-apis/changelog/)、[服务应用](https://www.canva.dev/blog/developers/canva-service-accounts/)、[Brand Controls 帮助](https://www.canva.com/help/brand-control/)
- Adobe：[InDesign API 更新日志](https://developer.adobe.com/firefly-services/docs/indesign-apis/getting-started/changelog/)、[Adobe Express 定价](https://www.adobe.com/express/pricing)
- Figma：[代理和 AI 点数](https://help.figma.com/hc/en-us/articles/42614902212887)、[MCP 服务器](https://developers.figma.com/docs/figma-mcp-server/)
- Frontify 和 Bynder：[Frontify 2026 年 10 月发行说明](https://news.frontify.com/163371-what-s-new-in-october-2026)、[Frontify MCP](https://help.frontify.com/en/articles/14787214-frontify-mcp-beta)
- Bannerbear 和 Placid：[Bannerbear 定价](https://www.bannerbear.com/pricing/)、[Bannerbear 更新日志](https://www.bannerbear.com/changelog/)、[Placid 定价](https://placid.app/pricing)
- Penpot：[自托管定价](https://penpot.app/pricing/self-host)、[版本](https://github.com/penpot/penpot/releases)
- Cloudinary：[内容来源证明](https://cloudinary.com/documentation/content_provenance_and_authenticity)、[定价](https://cloudinary.com/pricing)
:::

功能和过往记录分列两行。Lolly 的首个公开版本是 2026 年 8 月 30 日发布的 1.0.1，其安全性尚未经过独立审计，采用方面的证据也只有几个月。[采用与治理](/info/adoption-governance.html#status)说明了目前的状况。

<!--i:eti-hammer-->
## 什么时候适合用 Lolly

::: cols
## 适合用 Lolly

- 一再需要同一类文件：活动图块、徽章、证书、提醒、社交卡片
- 在 [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 或 CLI 中，用一个模板和一张数据表生成许多文件
- 即使在开放的画布上，颜色、字体和素材也必须保持在设计系统之内
- 想让已完成的 Figma、Penpot、Illustrator、InDesign、Affinity 或 PDF 设计变得可编辑、可重复使用（[导入设计](/info/design-import.html)）
- 文件必须在你自己的设备或服务器上制作

## 适合用其他工具

- 工作内容是精细的照片修饰或插画
- 你在设计应用界面并制作原型
- 你从第一天起就需要大型图库和模板库
- 你需要有长期大规模运行记录的托管服务
:::

导入的设计和共享的设计变量让团队可以把 Lolly 与专业应用结合使用，而 Lolly Work 负责共享素材、审阅和交付的治理。

如果团队已有精心整理的 DAM，可以先保留该素材库及其管理员。[SUSE 使用 Brandfolder 的经验](/info/suse-brandfolder.html)记录了集成如何有助于采用和审批方面的变革管理。DAM 厂商和实施合作伙伴可以通过[合作伙伴工作流程](/info/dam-partners.html)评估同样的安排。

在 **Lolly Markdown Slides** 中，整套演示文稿以数据形式编写，实时排版，并导出为原生的可编辑 PowerPoint 文件。

![Lolly Markdown Slides 的分栏视图：左侧以区块列出演示文稿的各张幻灯片，右侧渲染排好的演示文稿](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&dark=1&filename=ov2-deck-studio-output)

<!--i:eti-shield-check-->
## 规则就在工具里

Lolly 把可反复使用的品牌规则放进工具：颜色、字体、出血、间距和允许的输入。模板会固定接收者不能更改的部分。Lolly Work 在模板之外增加群组访问权限和输入策略，并为目录提交和交付提供审批链。

一个工具只需检查一次，重复生产就会更轻松，因为每个输出都继承它的版式规则。文案、上传的图片和使用权可能仍需检查，Lolly Work 为此提供共享目录和审批步骤。对创意团队来说，工具是一道护栏：数据、文案和图片仍由你提供，工具则让每个结果都符合品牌规范。

![“文字标志”工具，文本框中输入了 Form，控件旁边是完成的粉色文字标志](/t/url-shot?url=%2F%23%2Ftool%2Fwordmark%3Ftext%3DForm%26weight%3D700%26size%3D320%26tracking%3D-10%26style%3Daccent-dot%26color%3D%257Bcolor.semantic.primary%257D%26accent%3D%257Bcolor.semantic.secondary%257D%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spring%2522%257D&width=1240&height=640&dpi=192&waitMs=2000&walker=1&format=svg&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&filename=aud-rules-in-the-tool)

还有三点不同：

- **由输入直接得到成品。** 输入内容，得到成品文件，不必“再从设计工具中另存出来修一修”。
- **工具组合工具。** 一个工具可以把另一个工具的渲染结果嵌入同一个成品文件，彼此之间没有代码耦合。
- **开源。** 引擎是开源的，工具、素材和设计变量都是文件，可以放在版本控制中，也可以在 Lolly Work 中管理，而不是别人数据库里的几行记录。

有了护栏，设计依然可以大胆。这张海报级的城市地图由真正的矢量道路和水系路径构成，只用一个下拉菜单和两个颜色字段，而且颜色不会超出设计系统的范围：

![用设计系统自己的墨色铺满画面绘制的阿姆斯特丹运河环和路网，每一笔都由模板而非手工放置](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam%26theme%3Dlight%26full&width=1440&height=900&dpi=96&waitMs=3200&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-street-map-poster)

<!--i:eti-stamp-->
## 用概率创新，用确定性扩展

**Lolly 节省时间、注意力和词元。** 模型可以帮忙做第一个文件，其余的由工具完成，不再需要模型。

大多数“AI 创意”方案都把模型放在了一条旧界线的错误一侧。界线在哪里，抄写员和插画师早就划定了。画草图时尽管放开手脚，什么都可以尝试，什么都不必定下来。然后交给印刷机，由它来定稿。艺术在草图里，印刷机负责把它传播开来；印刷品值得信赖，是因为每一张都一样。

Lolly 就是那台印刷机。构思阶段用什么都行：模型、设计师或一张草图。但当一个想法要变成许多文件时，它就会经过一个每次渲染结果都相同、输入内容任何人都能读回的环节。上面的对比，其实是在比较谁能让定稿这一步可以重复。

> 信任创作过程，以严谨来扩展。

<!--i:eti-tag-->
## 永久免费

**只要在你的设备上渲染，就永久免费。** 引擎、外壳、工具和格式都是开源的，已发布的版本无法收回。Lolly Work 也是开源的。组织只需支付自己选择的基础设施和运营费用，自托管没有按席位或按渲染次数收取的软件许可费。[问题与解答](/info/faq.html)介绍了背景。

<!--i:eti-map-pin-->
## 你的内容存放在哪里

Lolly 的创作可以在你自己的硬件上进行，它的设计变量、字体、徽标和工具都是你可以保存的文件。使用 Lolly Work 时，共享项目、素材、策略和审计记录存放在你的组织配置的存储中。[信任](/info/trust.html)解释了这为何重要；[隐私政策](/info/privacy.html)和[自行验证](/info/verify-yourself.html)让你可以核实这一说法。

<!--i:eti-grid-->
## 逐个工具对比

[Lolly 逐个工具对比](/info/compare.html)把 Lolly 与 Canva、Adobe、Figma、Penpot、品牌门户、渲染 API 和在线转换器作比较，每个一页，并说明[什么在哪里运行](/info/compare.html#what-runs-where)。
