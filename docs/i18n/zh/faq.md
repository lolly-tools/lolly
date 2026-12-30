# 问题与解答

常见问题，以折叠面板的形式呈现在 `/info/start/faq.html`。

**维护方法：**下面的每个 `##` 标题都是一个问题。标题之下、
直到下一个 `##` 之前的内容就是答案。答案使用本站的轻量 Markdown：
段落之间用空行分隔。在这里添加、删除或重新排序问题，然后
重新运行 `pnpm run build:info`（或 `pnpm run dev:web`）。
构建时会忽略第一个 `##` 之前的所有内容（此标题和这些说明）。

顺序按初次使用者的关注点排列：先是代价，再是你的文件，然后是获取
和运行 Lolly，接着是组织，最后是它如何制作。每个问题的锚点
由相同位置的英文问题生成，因此译文须保持
英文的顺序。

## 为什么免费？有什么代价？

**我们是为自己打造 Lolly 的。** SUSE 需要数以千计符合品牌规范的文件，又不想把任何东西交给外部服务。于是我们做了一个全部在设备上完成的工具，并像我们制作的其他一切那样，以开源方式发布。我们持续维护它，因为我们每天都在用。**你没有任何义务：**这里的一切，有没有我们都能运行。

每个已发布的版本都保留其开源许可证，因此没有人可以收回你已在使用的副本。

## SUSE 保留了多少不公开？（也就是说，什么时候会变卦？）

引擎、应用、模式定义和通用工具都是开源的。SUSE 不公开的是其商标、带有 SUSE 品牌的工具，以及把 Lolly 接入 SUSE 自身 IT 系统的部分。

2023 年，另一家公司关闭其企业 Linux 源代码时，SUSE 参与创立了 [OpenELA](https://openela.org)，让这些代码保持开放。

## 为什么叫“Lolly Tools”？

在澳大利亚、新西兰和英国，lolly 就是糖果。工具会等你拿起它才工作；在两次使用之间，Lolly 不会运行，也不会监视你。

## 为什么到处都是绿色？

lolly.tools 打开时使用示例设计系统 [Lolly Demo](/info/lolly-demo.html)，它的主色是绿色。你可以挑选其他[配色方案](/info/colourways.html)，或在[设置 → 设计系统](/#/settings?focus=design-systems-section)中切换到自己的设计系统。

## 可以使用我自己的品牌吗？

可以。**Lolly Design System Setup**（`#/start`）可以用一种颜色、一个设计变量文件或一件成品设计来建立设计系统。之后每个工具都会使用该设计系统。[换上你的品牌](/info/quickstart.html#put-your-brand-in)给出了步骤。

来自你所在组织的设计系统带有锁形标记，只能读取。要更改，请创建可编辑的副本。

## 我昨天做的东西在哪里？

- **你按过“保存”或“另存为”：**在同一浏览器或应用中，打开首页的**项目**。
- **你只按过“下载”：**先查看下载文件夹，再查看**素材**。

[找回你的作品](/info/find-your-work.html)涵盖了各种情况。

## 我关掉了标签页，作品没了吗？

已保存的作品在**项目**中。有些工具会[边做边保存](/info/find-your-work.html#which-tools-save-as-you-work)，它们未保存的作品也在**项目**中。在其他工具中，关闭标签页就会丢失未保存的作品，因此请先按下**另存为**。

## 如何更改语言？

打开首页上方角落的菜单，选择**语言**。Lolly 有 27 种语言。这些指南在搜索框旁边另有语言按钮。

## 如何去除照片背景？

把照片添加到**素材**，打开照片，选择**去除背景…**。Lolly 会保存一份抠图副本，照片不会离开你的设备。如果背景是纯色，请选择色度键（应用中显示为**配色说明**），这种方法不需要下载。

## 能不能用文件代替链接来分享作品？

可以。如果作品中有你自己的照片或大量文字，请在“分享”对话框中选择 **.lolly** 文件。一个文件就包含设计及其图片，还可以按你的选择包含工具。

只有当你的个人资料允许时，才会写入你的姓名。受许可限制的图稿不会包含在内，除非你自己选择加入。[分享你的作品](/info/using.html#sharing-your-work)解释了每个选项。

## 我的个人资料有什么用？

它们会自动填入需要这些信息的工具，例如徽章上的姓名。它们留在你的设备上，除非你开启相应选项，否则不会写入你的文件。[隐私](/info/privacy.html)列出了同步和 Lolly Work 会发送什么。

## 怎么获取移动或桌面应用？

[你设备上的 Lolly](/info/install.html) 为每种手机、平板和电脑提供了指南和下载。

你的组织也可以构建自己的应用版本：请参阅[构建指南](/info/build-guide.html)。

## Lolly 说需要 WebGPU，我该怎么办？

Lolly 使用 WebGPU 绘图，这是现代浏览器具备的图形功能。请依次尝试：

1. 更新浏览器。
2. 在浏览器设置中开启图形加速或硬件加速，然后重启浏览器。
3. 使用[经过测试的浏览器](/info/supported-environments.html)。
4. 在 Mac、iPhone 或 iPad 上，[安装应用](/info/install.html)。

## Lolly 能编辑和渲染我的 Figma、Penpot、Illustrator 或 InDesign 文件吗？

可以。在 **Lolly Design** 中选择**导入设计**，然后选取文件：Figma **.fig**、Penpot **.penpot**、Illustrator **.ai**、InDesign **.idml** 或 **.indd**、Photoshop **.psd**、PowerPoint **.pptx**、**.pdf**、**.dxf**、Affinity 文档或**任何 SVG**。不需要账号、插件或设计应用的许可证。

文字仍可编辑，图片会加入你的素材库。[导入设计](/info/design-import.html)列出了每种应用能带入的内容。

## 没有互联网，两个人能一起做同一个设计吗？

可以，只要在同一网络中，手机热点也行。一个人以链接、二维码或短代码的形式分享邀请，另一个人接受。如果处于不同网络，请使用 Lolly Work。请参阅[协同工作](/info/collaborate.html)。

## 怎么开启或关闭某项功能？

打开[设置 → 其他选项](/#/settings?focus=feature-flags-section)，使用其中的开关。你的组织可以替你设定其中一些，这些选项会有标注。

## 实用工具和工具有什么不同？

工具制作新内容。实用工具则对你已有的文件完成一项工作，例如压缩 PDF、转换照片或移除隐藏数据。文件留在你的设备上，因此合同或家庭照片不会传到你不了解的网站。[查看实用工具](/info/utilities.html)。

![“实用工具”标签页，有 Lolly Compare、Lolly Convert、“准备分享”和 Lolly Verify 的卡片](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## 我们的组织能使用 SSO、共享项目和审批吗？

可以，使用 **Lolly Work** 即可。这是由你的组织运行的开源服务器，提供单点登录、共享项目和素材、审批和审计记录。

如果你的组织已经有 Lolly Work，请阅读[在你的组织中使用 Lolly](/info/organisation.html)。要设置服务器，请从[部署 Lolly Work](/info/work-deployment.html) 开始。

## 采用 Lolly 可能会遇到哪些困难？

改变团队的工作方式比安装花的时间更长。需要有人设置设计系统和第一批模板。先从团队经常制作的一种作品入手，再把旧版本与新版本作比较。

[采用与治理](/info/adoption-governance.html)介绍了角色分工、试点和衡量指标。

## Lolly 是“氛围编程”做出来的吗？

Lolly 由人和 AI 模型共同打造。架构由人设计，代码由人审阅，美术由人指导。来自不同公司的多个模型协助完成了代码、研究，以及许多地方的内容。

Lolly 的依赖项一旦出现高危或严重安全公告，就会阻止发布。例外需要批准并写明理由。[SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) 列出了当前的例外情况，并说明如何报告漏洞。

构建流程还会拒绝代码注释、应用和本文档中读起来像机器写的措辞，让文字保持平实。副作用是检测器可能更难分辨哪些文字出自模型。这并不是我们的本意。

**生成式 AI 披露：**

- **由 LLM 编写的代码：**Opus 4.8、Gemini 3.1、Qwen3-Coder-Next、Codex Sol（此列表可能会增加）
- **LLM 探索：**Gemini 3.1、Fable、Codex Astra
- **文档：**Sonnet 5
- **开源库：**归各自作者所有，见 SBOM、注释和文件头

此列表不包括内置在 Lolly 中的模型。

**人类贡献：**
- **构思、审阅与反馈：**Ravan Naidoo、Matthias Eckermann、Kelly Andrews、Ryan Kleeman、Peter Chamalian、Penpot 社区、Tim Hildred（未能逐一列出）
- **架构、美术指导兼 AI 废话清洁工：**Andy Fitzsimon

## 带有 SUSE 品牌的工具去哪里了？

它们在一个私有仓库中，因为其中包含 SUSE 的商标。公开的 Lolly 副本包含通用工具和一套空白的设计系统，由你自己填充。

## Lolly 的徽标是什么口味？

青柠、薄荷或苹果，看你问的是谁。

## Lolly 所说的内容自主权是什么意思？

内容如何制作、存储和转移，以及经过哪些系统，都由你掌控。[内容自主权](/info/content-sovereignty.html)解释了每一项控制及其局限。

## 我们能保留现有的 DAM 吗？

可以。受支持的 DAM 可以继续作为记录来源，由 Lolly Work 把选定的素材连接到 Lolly 工具。来源访问、允许的编辑、使用权和成品审批是各自独立的决定。[将 Lolly 与你现有的 DAM 配合使用](/info/use-with-dam.html)说明了这种安排，[SUSE 使用 Brandfolder 的经验](/info/suse-brandfolder.html)记录了采用期间的成功实践。
