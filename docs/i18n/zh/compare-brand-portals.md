# Lolly 与品牌门户

你可以把 Lolly 与组织现有的品牌门户一起使用，例如 Bynder、Frontify、Marq 或 Brandfolder。门户保存已批准的素材，大家在 Lolly 中制作新文件。Lolly Work 则在你自己的服务器上增加登录、审阅和规则。

_定位更新：2026 年 10 月 31 日。厂商能力示例核实：2026 年 9 月 28 日。_

<!--i:eti-folder-shared-->
## 保留现有的门户

现有的 DAM 可以继续作为记录来源。Lolly Work 的目录连接器会把其素材库中选定的部分提供给 Lolly，大家在那里按照组织的规则制作新文件。访问权限由 DAM 所支持的来源限制和 Lolly Work 的公开规则共同决定。成品审阅则是另一项单独的决定。

[将 Lolly 与你现有的 DAM 配合使用](/info/use-with-dam.html)说明了各自的职责和限制。[SUSE 使用 Brandfolder 的经验](/info/suse-brandfolder.html)记录了一次成功的集成，它在计划中的迁移之前，为管理员的变革管理提供了支持。

Lolly 的宗旨是[内容自主权](/info/content-sovereignty.html)，包括对制作过程的掌控和选择系统的自由。它自己的素材库和审批功能，服务于选择自行运行这些能力的组织。[面向 DAM 厂商和实施合作伙伴的 Lolly](/info/dam-partners.html)介绍了这种相互连接的工作流程如何为现有的记录系统增加价值。

<!--i:eti-award-->
## 成熟门户做得更好的地方

成熟的门户提供托管服务、支持和广泛的素材管理工作流程。[Frontify 的企业级 DAM](https://www.frontify.com/en/solution/enterprise-digital-asset-management) 集素材查找、访问控制、审批流程和分发于一体。Lolly 这套软件则更年轻，其审批链按顺序进行，不能任意分支。[Lolly Work 状态与路线图](/info/work-status.html)记录了它的部署限制。

<!--i:eti-blend-->
## 两者重叠的部分

两者都涵盖已批准的素材、锁定的模板、访问控制、审阅和分发。Lolly 负责制作文件：模板、设计变量和允许的输入决定了别人可以更改什么，渲染可以留在他们的设备上进行。Lolly Work 则在组织掌控的基础设施上增加身份、共享存储、策略、审批和报告。

![“设置”中当前使用的设计系统，以封面和页面形式显示：每个工具绘制时所用的颜色、字体和徽标](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## Lolly 和 Lolly Work 提供什么

| 需求 | Lolly + Lolly Work |
|---|---|
| 登录与账号配置 | OIDC 单点登录、多个身份提供方、SCIM 2.0 用户配置和群组成员关系，以及停用账号时撤销现有会话。仅支持 SAML 的身份提供方可以通过 Keycloak 等 OIDC 桥接连接。 |
| 已批准的模板 | Lolly 定义模板中可编辑的输入项；Lolly Work 应用群组可见性和输入策略，用于锁定数值、限制选项或隐藏控件。 |
| 共享素材库 | 实例自有的上传内容、合集、自定义元数据和受访问控制的目录，以及读取现有 DAM 和存储库的连接器。 |
| 审阅 | 有顺序的审批步骤、符合条件的审批群组、法定人数规则和职责分离；审阅可以管控目录提交，以及向组织目标的交付。 |
| 素材历史与可用性 | 实例自有素材的版本与回滚、保留与留存、定时可用、过期和撤销。已连接的提供方保留各自的来源历史。 |
| 许可证与署名 | Lolly 记录文件所用每个来源的许可证，并准备应有的署名；[创作权益与署名](/info/creative-rights.html)说明了它记录什么，以及署名写在哪里。它不负责取得权利许可。 |
| 报告 | 素材使用和下载计数、工具和导出活动、仪表板和审计记录。使用情况是否关联到个人取决于部署的遥测策略；默认设置需要征得同意。 |
| 分发 | 可过期、可撤销的链接，共享合集，访客访问，以及向组织配置的目的地交付。 |
| 公开的品牌页面 | Lolly 通过 Lolly Design System Setup 或命令行写出静态的[品牌页面](/info/brand-page.html)：供人阅读的徽标、颜色、字体、规则和示例，以及供代理使用的变量、`DESIGN.md` 和技能。你可以自行托管该文件夹，也可以由管理员在 Lolly Work 中开启默认关闭的[品牌页面托管](/info/work-design-system-administration.html#host-a-brand-page)。 |

[目录与内容](/info/work-catalog.html)、[审批](/info/work-approvals.html)以及[策略与治理](/info/work-governance.html)介绍了这些功能及其配置。

<!--i:eti-checklist-->
## 评估组合工作流程

用你自己的素材库，通过[活动卡片的制作流程](/info/dam-production.html)测试来源访问、允许的编辑、成品审阅和交付。[什么在哪里运行](/info/compare.html#what-runs-where)列出了每份对比共有的限制。仅有来源连接，并不代表与厂商建立了合作关系，也不代表适用于每个租户。

[Lolly 与其他工具的对比](/info/positioning.html)中有能力对比。厂商名称仅用于标明所比较的产品。Lolly 与它们没有关联。
