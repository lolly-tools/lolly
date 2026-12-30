# 开始

打开一件成品，改改文字，导出你自己的版本。不需要账号。

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[更多示例](/info/examples.html) · [一步步制作你的第一份文件](/info/make-something.html) · [Lolly 是什么？](/info/what-is-lolly.html)

<!--i:eti-palette-->
## 换上你的品牌

lolly.tools 打开时使用示例设计系统 [Lolly Demo](/info/lolly-demo.html)。设置好你自己的设计系统后，每个工具都会使用你的颜色、字体和徽标。

![新设计系统在 Lolly Design System Setup 中的颜色区域：一个实时色块、一个字段，第一步要做的决定尽在其中](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

打开 [Lolly Design System Setup](/#/start)，从你现有的东西开始：

- <!--i:palette--> **一种颜色。** 选定你的主色。Lolly 会由此生成调色板，并带有浅色和深色外观。
- <!--i:upload--> **变量文件。** **从…添加**可接收来自 Penpot 或 Tokens Studio 的变量文件、SVG 或 `LollyBrand` 包。
- <!--i:pentool--> **一件成品设计。** 在 Lolly Design 中选择**导入设计**，打开 [Figma、Penpot、Illustrator、InDesign 或 PowerPoint 文件](/info/design-import.html#what-comes-in-from-each-app)。
- <!--i:document--> **品牌指南。** [从品牌指南到设计系统](/info/onboard-a-brand.html)涵盖整套品牌识别。

只设一种颜色也可以就此停下。[Lolly Design System Setup](/info/brand-studio.html) 介绍了每个区域。

::: details 查看、切换和分享设计系统
- 在**设置 → 设计系统**中**查看当前使用的设计系统**。
- 在**设置 → 偏好设置 → 设计系统**中**切换**。一个组织可以有多套。[品牌架构](/info/brand-architectures.html)比较了各种安排方式。
- 以 `LollyBrand` 文件的形式**分享**设计系统。同事导入该文件后，就会得到相同的颜色、字体和规则。
- **受管理的设计系统**来自你的组织，带有锁形标记。要编辑，请先创建副本。

![“设置”中的设计系统标签页：以封面和页面形式显示当前使用的设计系统](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details 面向开发者：用命令行构建品牌包
`ingest:brand` 可读取 `tokens.json`、带有 `$metadata.json` 的变量集文件夹，或 `project.penpot` 归档。

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` 会把该品牌注册为配置文件并构建其目录。用 `LOLLY_PROFILE=acme` 运行即可使用新的品牌包。请参阅[配置](/info/configuration.html)和[设计变量](/info/design-tokens.html)。
:::

<!--i:eti-folder-move-->
## 带入你已有的内容

- <!--i:pentool--> **设计稿**会在 Lolly Design 中打开，文本和图层都可以编辑。[导入设计](/info/design-import.html)列出了每种格式。
- <!--i:document--> **演示文稿。** 拖入 PowerPoint 文件并使用其中的幻灯片，或[把整套演示文稿迁移到你的设计系统](/info/rebrand.html)。
- <!--i:layers--> **数据。** 粘贴表格或拖入 CSV 文件，即可填充图表、议程或一组门票。

你的文件在你的设备上读取。网站也可以[通过链接在 Lolly 中打开文件](/info/url-app-links.html#open-a-file-from-a-link)。

<!--i:eti-repeat-->
## 批量制作、分享和自动化

一张海报和电子表格中的四行：

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> 在 [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 中**为每一行制作一份**。
- <!--i:link--> **分享链接**，在另一块屏幕上打开同一件作品，或[设定别人可以更改哪些部分](/info/create-a-tool.html)。
- <!--i:download--> **导出**用于印刷、屏幕或视频的文件。[导出文件](/info/exporting.html)介绍了尺寸和格式。
- <!--i:cpu--> 用 [AI 助手](/info/collaborating-with-agents.html)、[命令行](/info/cli.html)或 [MCP](/info/mcp.html) 实现**自动化**。
