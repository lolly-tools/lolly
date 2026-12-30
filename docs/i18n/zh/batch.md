# Lolly Batch 与 Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** 把一个设计做成多个版本，例如每个城市一张海报。**Lolly Multi-edit** 把一处更改（例如新日期）同时应用到多个已保存的设计。

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## 用一个设计制作多个版本

::: steps
- <!--i:eti-image--> **选择设计。** 在工具的导出面板中按 **Make many versions**，或打开 [Lolly Batch](/#/batch) 并选择模板。
- <!--i:eti-table--> **填写各行。** 输入内容、从电子表格粘贴单元格，或按**导入 CSV**。
- <!--i:eti-eye--> **查看一行。** 按模板旁边的眼睛图标。
- <!--i:eti-download--> **按“渲染”。** 所有行会打包成一个 `.zip` 下载。
:::

![包含四张证书的批处理表格，每行一个姓名](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

如果宣传活动涉及多个渠道、尺寸和语言，请使用 [Content Matrix 与 Campaign Factory](/info/content-factory.html)。

::: details 用 Excel、Google 表格或 Airtable 填写各行
- **粘贴**一块单元格，或导入 `.csv` 或 `.xlsx` 文件。导入时可以添加行，也可以替换整个批次。
- **连接表格：**先按**更多操作**，再按 **Connect sheet**，可以连接 Google 表格、Airtable 或工作簿。
- 网格下方的**列**按钮（应用中显示为**栏数**）可以显示更多输入项。列上的**填充**按钮会填满整列，那里的**设计令牌**可以把颜色或尺寸链接到设计变量（[一次链接多个文档](/info/token-workflows.html#link-many-documents-at-once)）。
- 如果把内容粘贴到带有导出设置的单元格，Lolly 会询问每一列对应哪个输入项。
:::

::: details 设置文件名、格式和尺寸
**渲染**旁边的**导出设置**包含 ZIP 文件名、默认格式、单位和 DPI。你也可以在那里把各行导出为 CSV，或发送到拼版打印。

打开**列**，可以为每一行单独设置宽度、高度、单位和 DPI。某一行有自己的格式、尺寸或文件名时，不使用默认值。
:::

::: details 选择行和单元格
- **行。** 勾选一行，再按住 Shift 点击另一个复选框即可选中一段范围。最上方的复选框选中当前页，**选择全部 *N* 行**会加上其他页面。然后可以使用 **Apply to selected**、**编辑输入**、**重复**（创建副本）、**移除**、**导出所选 CSV** 或**打印所选行**。**撤销移除**会找回最近移除的行。
- **单元格。** 拖动、按住 Shift 点击，或使用 Shift+方向键。**复制单元格**（Ctrl+C 或 Command+C）会复制内容，可粘贴到电子表格中。粘贴单个值时，会填入每个选中的单元格。
- **按键。** Enter 编辑单元格。Shift+空格键选中所在的行。Ctrl+A 或 Command+A 选中所有页面的每个单元格；焦点在复选框上时，则选中每一行。Escape 清除选择。
:::

::: details 保存批次，或把文件夹作为各行打开
**会话**会把网格的每一行作为一个批次保存到“项目”中。同一菜单中的 **Folders…** 会打开“项目”中的文件夹，每件已保存的作品占一行。
:::

::: details 再次使用同样的设置
下载之后，导出面板中的 **Make another** 有两个选项。**Same settings with a different file** 保留输出设置。**A different use for this piece** 在批处理中打开设计，以更改尺寸或格式。

要在批处理中保存一套设置，请选中若干行并打开**更多操作 → Saved setups**，或按 **Alt+Shift+R**。一套设置包括模板版本、格式、尺寸、单位、DPI 和你勾选的设置，不包括内容。除了最近使用的十套之外，**Pin** 还可以固定最多十套设置。

**Apply to selected** 会在渲染前显示文件名、尺寸和样例。如果某一行失败，**重试**会再次渲染原来的内容。要使用更正后的内容，请编辑该行并选择 **Review corrected row**。
:::

::: details 批处理，还是渲染文件夹
要重新渲染已保存的作品而不使用网格，请在“项目”中选中它们并选择**渲染所选内容**，或选择**渲染文件夹**（[找到保存过的内容](/info/find-your-work.html#find-something-you-saved)）。
:::

### 从录音开始

把演讲或采访变成引文卡片和音频图。

1. 选择**更多操作**，再选择 **Start from a recording**，挑选音频或视频文件。
2. **播放**每个段落，勾选要保留的。
3. 选择 **Quotes**、**Audiograms** 或两者，然后按**添加**。每个段落会成为一行。

请核对姓名和数字，因为语音识别可能听错。

::: details 文件大小、语音模型和 Content Credentials
Lolly 在你的设备上查找段落。首次运行会下载语音模型。文件最大 250 MB。段落上的箭头可以逐词移动它的起点和终点。

“引文”行会把说话人姓名留空，由你填写。“音频图”行带有字幕，渲染为 MP4，它的声音片段会保存到你的素材中。

勾选 **Content Credentials** 时，每个片段和音频图都会[记录它来自哪段录音](/info/exporting.html#content-credentials-c2pa)。在终端中，请使用 [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording)。
:::

### 每一行的配色方案和主题

在 CSV 的 `_themes` 列中，可以为每一行设置自己的配色方案，或浅色和深色。例如 `{"":"dark","colourway":"beach"}`。网格中还没有对应的控件。来自已保存作品的行会沿用作品保存时的选择。

::: details 空白单元格、错误和终端
空白单元格或 `{}` 使用设计系统的默认值。Lolly 无法读取的单元格会列为问题，该行使用默认值。

在终端中，`lolly batch rows.csv --document=card.json` 会读取同一列。

- `theme` 列填写一个名称，例如 `beach` 或 `dark`。如果设计系统中没有这个名称，批处理会在写入任何文件之前停止。
- `--theme=<name>` 或 `--_themes=<json>` 应用于每一行，但优先使用该行自己的单元格。
- `--export=<format>` 或 `--format=<format>` 设置每一行的格式，但优先使用该行自己的 `format` 单元格。
- `--themes` 不能与批处理一起使用，因为它会为每个主题写一个文件。
:::

### 为每一行设置语言

自带文字的工具（例如“证书”）可以有 `language` 列，填写 `de`、`ja` 或 `ar` 这样的代码，文字和日期就会使用该语言。阿拉伯语和乌尔都语从右到左书写。空白单元格使用应用的语言，没有译文的语言会显示英文。

### 翻译各行

1. 勾选要翻译的行，按 **Translate**。
2. 挑选语言。每一行会为每种语言得到一份副本。
3. 打开 **Exceptions**。在表格中更正草稿，或按**接受**。

电脑上的 Chrome 和 Edge 会在你的设备上生成草稿，文字不会发送到任何地方。在其他浏览器中，副本保留原文，供人工翻译。

::: details 会翻译哪些内容，以及如何与译者合作
首次使用某种语言时，浏览器会下载该语言。

链接、`{{placeholders}}`、行中姓名字段里的名字，以及设计系统 **Writing** 区域中的名称都保持不变。行内的表格，以及没有命名字段的 Design 图层，会保留原文。

**Exceptions** 会列出还没有人接受的草稿、发生变化的数字，以及被截断或非常小的文字。它无法发现文字遮住其他内容的情况，所以也请查看预览。

要交给译者，请再次按 **Translate** 并选择**导出**。译者填写 CSV 中的译文列，**导入**会把文字放回对应的行。
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## 同时编辑多个已保存的设计

1. 在**项目**中选中两到八个已保存的设计，选择**一起编辑**。在批处理中，选中若干行并选择 **Edit side by side**。
2. 在**共享**下更改输入项，所有带有该输入项的设计都会更改。
3. 点击某张卡片，只更改那一个设计。
4. 按**全部保存**，或按**全部下载**得到一个 `.zip`。

每张卡片都保留自己的配色方案，以及自己的浅色或深色外观。

::: details 共享输入项、单个设计和键盘操作
- **共享**下是两个或更多设计共有的输入项。来自同一工具的两个设计，所有输入项都共有。
- 每个设计都有一张可折叠的卡片，包含其他输入项、格式、尺寸和**下载**。
- 点击设计上的文字、价格或徽标，会跳到对应的输入项。**Alt+点击**会跳到**共享**下的同一输入项。
- **Alt+ArrowUp** 和 **Alt+ArrowDown** 移到上一个或下一个设计的同一字段。
- **筛选输入…**会同时缩小每张卡片显示的范围。**共享**下的**输入操作**可以在每个设计中链接设计变量。
- **页面**逐页查看多页设计。**Play / Pause** 和时间轴会同时播放所有视频。
:::

::: details 限制
- Lolly Multi-edit 最多打开八个设计。更多设计请在“项目”中选择**以表格方式编辑**，它们会作为行在批处理中打开。
- `#/multi` 链接只在你自己的设备上有效，不能分享。
- Multi-edit 不能打开文件夹，搜索栏也不包括 Multi-edit。
:::

<!--i:eti-map-pin-->
## 接下来看什么

- [导出文件](/info/exporting.html)
- [模板](/info/templates.html)
- [找回你的作品](/info/find-your-work.html)
