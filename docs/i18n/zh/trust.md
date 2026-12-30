# 信任

Lolly 在你自己的设备上制作文件。这些指南说明它如何做到，以及你如何自行核实。

> **使用 Lolly 时，互联网是可选的：有用时就用，但绝不交出控制权。** 你挑选的字体、你查询的地点、你分享的链接：只有在你要求时，事情才会在线发生。除非你主动发送，或开启了会发送内容的功能（如同步），否则你制作的任何内容都不会离开你的设备。应用在下载设备端 AI 模型之前会先询问，Lolly Design System Setup 在从 Google 获取字体之前也会先询问。没有人在监听。断开网络，你拥有的一切照样运行。**自由是甜的。**

<!--i:eti-checklist-->
## 今天就能核实的事

::: cards
- <!--i:eti-lock--> **[你的文件由你保管](/info/privacy.html)** 没有账号，没有分析。隐私政策列出了应用可能发出的每一个请求。
- <!--i:eti-stamp--> **[文件从何而来](/info/content-credentials-identity.html)** 导出默认带有 Content Credentials 签名，较早的凭证也会保留。
- <!--i:eti-search--> **[文件中的隐藏数据](/info/verify-yourself.html)** 查看照片或 PDF 中的位置、姓名和编辑记录，然后将其移除。
- <!--i:eti-sparkles--> **[哪些由 AI 制作](/info/ai-features.html)** Lolly 生成的图片会标记为由 AI 制作。
- <!--i:eti-award--> **[你用了谁的作品](/info/creative-rights.html)** Lolly 会记录每个来源的许可证，并列出你需要的署名。
- <!--i:eti-globe--> **[服务器能看到什么](/info/server-surface.html)** 每项服务收到什么，以及数据保留多久。
:::

<!--i:eti-stamp-->
## 检查任意文件

把文件拖到 [Lolly Verify](/#/verify) 上。检查在你的设备上进行。

![Lolly Verify 正在显示一张由 AI 制作的风暴图片。凭证完好，文件未改动](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Lolly Verify 检查什么](/info/what-verify-checks.html)解释了每一项结果。

<!--i:eti-building-->
## 当服务器由你的组织运行时

Lolly Work 服务器会保留一份审计日志，记录登录和其他受管控的操作，例如审批。它还会记录连接的应用版本，以及你登录期间使用的设备。使用次数只列出工具 ID 和文件格式，绝不包括你输入的内容，你的组织可以关闭计数。连接时应用会告知你。请参阅[遥测与仪表板](/info/work-telemetry.html)。

<!--i:eti-search-->
## 全部指南

::: cols
## 你的文件和数据

- [隐私政策](/info/privacy.html)
- [自行验证](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [创作权益与署名](/info/creative-rights.html)
- [把作品移入和移出](/info/data-transfer.html)
- [内容自主权](/info/content-sovereignty.html)

## 我们的信念

- [信条](/info/tenets.html)
- [我们的 AI 立场](/info/ai-stance.html)
- [作为输入，而非冒充](/info/input-not-impersonation.html)
- [不用 AI 的 Lolly](/info/without-ai.html)
- [包容性设计](/info/inclusive-design.html)
- [我们从未同意的交易](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [巨人的肩膀](/info/shoulders-of-giants.html)

## 供安全审查使用

- [安全与验证](/info/security.html)
- [威胁模型](/info/threat-model.html)
- [服务器攻击面](/info/server-surface.html)
- [Lolly Work 平台安全](/info/work-security-platform.html)
- [数据存储位置](/info/work-data-lifecycle.html)
- [AI 标记与欧盟《人工智能法案》](/info/eu-ai-act.html)
- [Lolly 解析的每种格式](/info/parser-inventory.html)
- [Lolly Verify 中的 AI 证据](/info/verify-ai-evidence.html)
- [Content Credentials 工程](/info/content-credentials-engineering.html)
:::

---

Lolly 是[开源的](https://github.com/lolly-tools/lolly)，已发布的版本始终可以免费使用。许可证信息见 [Lolly 与其他工具的对比](/info/positioning.html)。

**我们是为自己打造 Lolly 的。** SUSE 需要数以千计符合品牌规范的文件，又不想把任何东西交给外部服务。于是我们做了一个全部在设备上完成的工具，并像我们制作的其他一切那样，以开源方式发布。我们持续维护它，因为我们每天都在用。**你没有任何义务：**这里的一切，有没有我们都能运行。

发现这里的某个页面与代码不符？[提交 issue](https://github.com/lolly-tools/lolly/issues)，我们会更正。
