# 导出文件

按**导出**，选择格式，然后按**下载**。Lolly 会在你的设备上生成文件。

![采用 Beach 配色方案的布里斯班街道地图海报，旁边是打开的导出面板：文件名、格式、尺寸和配色方案记录](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## 四步导出

::: steps
- <!--i:eti-upload--> **按“导出”** 它是**导出 | 保存**按钮的左半部分。在手机上，就是**导出**按钮。
- <!--i:eti-file--> **[选择格式](#pick-a-format)** 菜单在文件名旁边。
- <!--i:eti-crop--> **[设置尺寸](#size-and-print-units)** 屏幕用像素，印刷用毫米。
- <!--i:eti-download--> **按“下载”** 然后在下载内容中[找到文件](/info/find-your-work.html#find-a-file-you-downloaded)。
:::

打开下面任意一件，导出一份副本。

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## 选择格式

| 用途 | 选择 |
|---|---|
| 屏幕、消息或幻灯片 | **PNG** |
| 页面，或任何要打印的内容 | **PDF** |
| 任何尺寸都要保持清晰的徽标 | **SVG** |

::: figure exporting-format-chooser
各种用途适合的格式。
:::

::: details 每种格式及其用途
- **PNG**、**JPG**：适用于任何应用的图片。JPG 文件更小，PNG 没有质量损失
- **WebP**、**AVIF**：用于网站的更小图片
- **SVG**：任意尺寸的徽标或图形。SVG 无法绘制的效果会以图片形式放入
- **EMF**：用于 PowerPoint、Word 或 Google 绘图的图形，文字可以编辑
- **EPS**、**EPS (CMYK)**：用于 Illustrator 或印刷厂的图形
- **DXF**：用于激光切割机、刻字机或 CNC 机床的切割线
- **PDF**：按实际尺寸打印的页面
- **Print PDF**、**Print TIFF**：用于印刷机的 CMYK 文件
- **PowerPoint**、**Word**、**OpenDocument**：可以编辑的幻灯片和文档
- **Penpot**、**InDesign IDML (static subset)**：可在 Penpot 或 InDesign 中打开的版式
- **MP4**、**WebM**：视频
- **GIF**、**APNG**、**动图 WebP**：没有声音的动态图片
- **动态 SVG**：可在任意尺寸循环播放的动态图形（Lottie 广告）
- **dotLottie**、**Premiere XML + media**：供 Lottie 工具或 Premiere 使用的 Lolly Design 时间轴
- **MP3**、**WAV**、**M4A**、**Opus**：没有画面的声音
- **SRT**、**VTT**：供视频播放器使用的字幕
- **TTML**、**SCC**：[广播字幕](#broadcast-captions)
- **HTML**：电子邮件、邮件签名、网页，或在浏览器中播放的动画
- **MD**、**TXT**：纯文本
- **ICS**、**VCF**：日历活动或联系人名片
- **CSV**、**JSON**：可再次使用的数据
- **SCORM (LMS)**：[培训课程](#scorm-course-packages)
- **ICO**：包含多种尺寸的网站图标或应用图标
- **ZIP**：打包在一起的多个文件，例如[带图片的电子邮件](/info/create/email.html)

[Lolly 能打开和生成的所有格式](/info/formats.html)为每种格式准备了一张卡片。
:::

::: details 其他语言的文字
如果设计系统中的某种字体包含这些文字，SVG 和 PDF 会把它们绘制成轮廓。如果都没有，Lolly 会使用[备用字体](/info/fallback-fonts.html)，导出面板会显示是哪一种。

没有任何字体能显示的文字，在 PDF、EPS 或 WMF 中会变成图片，无法选择或搜索。在 SVG 中，这些文字保持为可编辑文本。导出面板会列出涉及的文字系统。要让文字保持为矢量，请添加包含这些文字的字体。
:::

::: details 设计中的工具
Lolly Design 中的图片框可以显示其他工具，例如图表。图表在 SVG 和 PDF 中保持矢量，在 PNG、JPG 和 WebP 中变为像素。HTML、Markdown 和 TXT 文件不包含嵌入的工具。
:::

### 透明度

在导出面板中勾选**透明背景**。PNG、WebP、AVIF、SVG、APNG 和动图 WebP 会保留透明度，GIF 只能保留硬边缘。JPG 和 PDF 始终有背景。

<!--i:eti-crop-->
## 尺寸与印刷单位

设置宽度、高度和单位。使用 `mm`、`cm`、`in`、`pt` 或 `pc` 时，还可以设置 **DPI**，初始值为 300。下面是一张 A4 页面：

![尺寸行设为 210 × 297 mm，因为使用的是实际长度单位，所以显示 DPI 字段](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

想让图片有更多细节，请使用更大的宽度和高度，或更高的 DPI。

::: details 每种格式如何处理印刷尺寸
- **PDF：**尺寸完全相同的页面。
- **PNG、JPG、WebP 和 TIFF：**该尺寸在所设 DPI 下的像素，文件中会记录分辨率。
- **SVG：**采用印刷单位，viewBox 以像素为单位。

没有尺寸字段的工具按自身的像素尺寸导出。
:::

<!--i:eti-stamp-->
## 印刷

办公室打印机用 **PDF** 即可。印刷厂需要 CMYK 的 **Print PDF**。勾选 **Marks & bleed** 可以添加出血、裁切标记和色条，并以毫米为单位设置出血。

::: details 印刷配置文件、黑色油墨和标记
**Profile**（配置文件，应用中显示为**个人资料**）决定采用哪种印刷标准。默认是 **Coated FOGRA39**，同一菜单中还有 FOGRA51、SWOP 和 GRACoL。设计系统中自带油墨值的颜色会保留这些值。其他颜色通过 Lolly 的 FOGRA39 配置文件转换；如果选择你自己配置文件的 **Embed** 行，则通过它转换。FOGRA51、SWOP 和 GRACoL 采用标准转换。

灰色和黑色只印在黑版上，因此小字印得清晰。黑色文字会叠印在下方的颜色上，即使印刷时稍有偏移，也不会露出白边。

**Print TIFF** 是 CMYK 像素文件，供要求 TIFF 的印刷厂使用。Print TIFF 和 **EPS (CMYK)** 使用同样的印刷配置文件。

**印章详情**（Stamp details）会在页边印上日期、工具和你的姓名。如果姓名中有页边字体不支持的文字，例如阿拉伯文或中文，会绘制成图片。
:::

::: details 多页 PDF 和备注讲义
“小册子”等工具会生成带封面、若干内页（数量随内容而定）和封底的 PDF，尺寸为 A4、US Letter 或 A5。这些文件是 RGB，没有裁切标记或出血标记。在 Lolly Design 中勾选**备注讲义**，会为每张幻灯片生成一页带演讲者备注的竖版页面。
:::

::: details 以印刷色呈现专色
设计系统可以为颜色指定专色油墨，例如 Pantone 或 HLC 颜色。**Print PDF** 会把这种颜色印在单独的印版上。在 Lolly Demo 中，除 Sugar、Daylight 和 Void 之外，每种颜色都有专色油墨。

如果需要四色文件，请在 **Profile** 卡片中勾选**将专色油墨按印刷色打印**。每种专色会改用青、品红、黄、黑四色印刷，采用设计系统中的 CMYK 值。没有 CMYK 值的颜色通过印刷配置文件转换。此选项默认关闭，只在选择 **Print PDF** 且设计系统含有专色油墨时出现。

即使勾选此项，烫金、击凸、局部上光或模切等工艺仍保留自己的印版。

**Print TIFF** 和 **EPS (CMYK)** 没有专色版，因此所有油墨都以印刷色印刷。工艺在这些文件中会印成黑色形状，**导出前**卡片会报告错误。

在链接中使用 `_spots=process`。在命令行中使用 `--spots=process`。[关于 _spots 的更多信息](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details 根据图稿生成工艺版
**工艺**卡片可以为 **Print PDF** 添加烫金、局部 UV、击凸、击凹或触感膜的印版。先选择工艺，再选择整个图稿、浅色区域、深色区域或某一种颜色。**Threshold**（阈值）决定印版从哪个明度开始，范围从 0（黑）到 100（白）。对于单一颜色，阈值越高，包含的相近颜色越多。

图稿照常印刷，工艺版叠印在上面。无法使用工艺版的印刷厂会在相应位置看到实地黑色。工艺版会延伸到出血区域，并略去图稿中的透明部分。如果图稿中没有匹配的部分，文件中就没有工艺版。

卡片一开始为**无**。设计系统也可以把某种颜色标为工艺，一个文件可以同时包含两者。Finish Preview 工具可以让你在下单印刷之前，在图片上查看工艺效果。

在链接中使用 `_finish=foil:dark:50`。[印刷就绪输出](/info/url-export.html#print-ready-output)列出了每个选项。
:::

::: details 导出前后的检查
**导出前**是面板底部的一张卡片，显示尺寸和出血、油墨覆盖率、印版数量和页数。它绝不会阻止导出。Lolly Design 始终显示这张卡片，并有[自己的检查](/info/design.html#before-you-export)。要使用印刷检查，请在**设置 → 其他选项**中开启**印前检查**。它默认关闭，Lolly Work 部署可以为成员开启。

**After you export**（导出后），Lolly 会读取成品文件，并与你的选择比较：格式、尺寸、时长、透明度、CMYK、HDR、Content Credentials 和密码。面板会列出每一处差异。命令行可以用 [`--export-report`](/info/cli-rendering.html) 写出完整列表。

`lolly preflight` 可以在终端中[统计印版并检查印刷任务](/info/cli-automation.html#preflight-an-export-lolly-preflight)。
:::

::: details 在命令行中检查 PDF 无障碍
对于 PDF，`--export-report` 还会列出 32 项无障碍检查，结果为通过、未通过、不适用或需要人工判断。有六项始终需要人工判断：阅读顺序、颜色对比度、闪烁、脚本、时间限制和重复的链接。

这份列表不能说明 PDF 符合 PDF/UA，也不能说明人们可以借助辅助技术使用它。请用屏幕阅读器测试文件。需要密码的文件会列为未检查。要检查收到的 PDF，请把文件拖到 [Lolly Verify](/#/verify)。
:::

::: details 根据价目表计算费用
费用卡片可以根据**价目表**算出印刷任务的价格。价目表是印刷厂提供的 JSON 价格清单。应用中没有载入它的按钮，它来自部署的目录，或自托管者开启的可选扩展。没有价目表时不会显示价格。在命令行中使用 `--rate-card=<file.json>`。

每一行都是印刷厂的单价乘以 Lolly 得出的数量，例如 `4 plate × €35.00`。总计处会显示价格由谁发布以及日期。

- 如果某一行没有价格，则**没有总计**。
- 如果某个数量是上限，小计会显示 **up to**（最多）。
- 价格过期后只显示数量，直到你按下**仍使用这些价格**。
- 通过**链接**打开时，价格会隐藏，直到你在那台设备上要求显示。

这张卡片不属于文件内容，只有印刷厂才能正式报价。
:::

<!--i:eti-pen-->
## 可在其他应用中继续编辑的文件

### PowerPoint（PPTX）

Lolly Design、Lolly Chart、Lolly Doc Studio、“议程”和其他工具可以导出 PowerPoint，每页对应一张幻灯片。同事可以编辑文字和形状，也可以取出图片。

![选择了 PowerPoint 的导出面板：每页一张幻灯片，文字和形状保持可编辑](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details PowerPoint 中哪些内容可以编辑
- **文字**会变成文本框，字体、大小、颜色、粗细和对齐方式不变。
- **徽标和图标**是 SVG 图片。要编辑它们，请在 PowerPoint 中选择**转换为形状**。
- **图片**保持独立，并保留全分辨率。裁剪过的图片会保留隐藏的部分。滤镜或混合效果会成为图片的一部分。
- **背景、边框和线条**会变成形状。来自 Lolly Design 的圆形、椭圆和胶囊形保持为形状。

版式是近似的。复杂的滤镜或蒙版会变成图片。所有幻灯片都采用第一页的尺寸。

要把演示文稿带入 Lolly，请参阅[演示文稿品牌重塑](/info/rebrand.html)或[导入设计](/info/design-import.html)。
:::

::: details Penpot
大多数能导出 SVG 的工具也能导出 **Penpot** 文件（`.penpot`）。在 Penpot 中选择项目，然后选择 **Import**。如果已把 Penpot 连接到 Lolly，**发送到 Penpot** 会替你导入文件。

- 文字、形状、路径、渐变和图片保持可编辑。
- 来自设计系统的颜色或字体是关联的变量。更改变量后，使用它的每个形状都会随之改变。
- 整个设计会成为 Assets 面板中的一个组件。
- 复杂的插图或实时画布会变成图片。

Lolly Design 中的每个画板都会成为 Penpot 中的画板。设计系统的颜色、文字样式和变量也会一并放入。要把更改过的变量带回来，请在 [Lolly Design System Setup](/info/brand-studio.html) 中导入文件。
:::

::: details Word、OpenDocument 和 InDesign
**Lolly Doc Studio** 导出 **Word**（DOCX）和 **OpenDocument**（ODT），段落和标题都可以编辑。Word 文件使用设计系统的字体和文字颜色，以及你选择的页面尺寸。

**Lolly Design** 导出 **InDesign IDML (static subset)**：文字、矩形、椭圆，以及 PNG 或 JPEG 图片，每个画板对应一个跨页。在 InDesign 中，请检查图片链接、字体和文字换行。效果、动画、组合文章和不支持的形状会让导出停止，并在报告中列出。如果要交付成品图稿，请发送 PDF。
:::

::: details 时间轴：dotLottie 和 Premiere
**dotLottie** 会把 Lolly Design 的时间轴做成可在 Lottie 工具中编辑的动画。[Lottie 动画](/info/sequence-editor.html#lottie-animations)列出了文件会保留什么。**Premiere XML + media** 会为 Premiere 打包片段及其原始媒体。请参阅 [Premiere XML 交换](/info/sequence-editor.html#premiere-xml-exchange)。
:::

::: details SCORM（课程包）
在**设置 → 其他选项**中开启**培训与课程**。然后在工具中选择**导出课程**，也可以在“项目”中对文件夹或所选内容使用。在 Lolly Design 中，选择 **SCORM (LMS)**，然后按**下载**。

1. 检查内容和顺序。
2. 为每个来源选择静态页面、视频、音频或下载文件，并添加课程文字和说明。
3. 预览课程。
4. 选择 Website、SCORM 1.2、SCORM 2004 4th Edition 或实验性的 xAPI 目标，然后下载 ZIP。

学习者必须确认每一节必修课，并选择 Finish（完成）。课程包不需要 Lolly 账号。把 Website ZIP 放到网站主机上，或将 LMS ZIP 原样导入，并在分享课程之前先在那里测试。[创建课程](/info/training-creators.html)有完整指南。
:::

### DXF（切割文件）

激光切割机、刻字机和 CNC 机床都能读取 DXF。“街道地图”的设计全部由描边组成，因此每条道路都会成为切割路径。

::: showcase
![米色底上以深色线条渲染的巴黎街道地图：纯线稿，因此每一笔都能完整送到切割机](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

由七条切割路径组成的巴黎。
:::

::: details DXF 文件不包含哪些内容
Lolly Asset Export、“示意图”、“生长”、Lolly Logo Wall、QR Code、“导视”、“街道地图”和“文字标志”可以导出 AutoCAD R12 格式的 DXF，轮廓以毫米为单位。文字会变成轮廓。每种颜色会变成最接近的 AutoCAD 颜色索引颜色，这个颜色往往决定切割机执行的操作。

照片或加了滤镜的区域没有切割路径，因此导出时会略去并提醒你。要保留图片，请使用 SVG 或 PDF。如果有文字是任何字体（包括[备用字体](/info/fallback-fonts.html)）都无法显示的，导出会停止，并在消息中指出这些文字。
:::

<!--i:eti-film-->
## 动态与声音

### 视频

选择 **MP4** 或 **WebM**，然后设置**时长**。**延迟开始**会在录制前稍等片刻，让字体和动画稳定下来。

![动画导出的时间设置：延迟开始、时长、动态模糊及其快门角度，以及实时录制](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

对于演示文稿，请在 Lolly Design 中打开“演示”菜单，选择**将幻灯片导出为视频**。

::: details 质量、编解码器、字幕和音乐
- **质量**有更小的文件、平衡和最佳质量。**高级**中有**编解码器**、**帧率**、**码率模式**和**编码器**。
- **动态模糊**（关闭、草稿质量、标准或强烈）会让快速运动变模糊，也会让导出变慢。**快门角度**决定模糊程度。
- **实时录制**在浏览器支持时，实时录制屏幕上的预览。
- **字幕**可以添加**嵌入轨道**，或在视频旁边添加**附属文件 .vtt + .srt**。
- **音轨**添加音乐，可以循环播放或随片段结束，并可设置淡入淡出和音量。**Duck to** 会在片段有声音时降低音乐音量。
- 每张**幻灯片**按自己的时间播放；没有设定时间时，按**时长**播放。幻灯片切换以叠化呈现。

如果浏览器无法生成 MP4 或 WebM，要求其中一种的链接会给你另一种。如果长时间录制丢失了帧或时长，导出面板会显示变化。在链接中使用 `vq`、`codec`、`fps`、`seconds` 和 `wait`（[URL 参数](/info/url-parameters.html#motion-and-timed-documents)）。
:::

::: details 在浏览器中播放的动画
对于带有时间轴的 Lolly Design 文档或“代码片段”，**HTML** 是一个文件，带有播放、进度和声音控件。字体、图片和声音都在文件内，可以离线播放。带有场景的影片还有菜单。包含视频、Lottie 或 3D 片段的序列暂时不能导出为 HTML，请导出视频。
:::

::: details 从带时间轴的作品导出静态图
从[序列](/info/sequence-editor.html)时间轴导出的静态图，就是播放头处的那一帧。把播放头移到你想要的时刻，然后导出。

要导出多张静态图，请在尺寸旁边设置**帧**，最多 64。Lolly 会把序列等分，取每一段的中间画面。

::: figure exporting-contact-sheet
同一序列中的四帧。
:::

PNG、JPG、WebP 和 SVG 会打包成 ZIP：`<name>-01.png`、`-02.png`，依此类推。PDF 中每张静态图占一页。在链接中使用 [`cuts=`](/info/url-export.html#contact-sheets)。
:::

::: details 广播字幕
“字幕”工具还可以导出 **TTML** 和 **SCC**，文字和时间与 SRT 和 VTT 文件相同。

- **TTML** 采用 IMSC1.1 Text Profile，在底部居中有一个区域。它不为单条字幕设置颜色、字体或位置。
- **SCC** 在通道 1 上包含 CEA-608 弹出式字幕，每秒 29.97 帧，采用丢帧时间码。每条字幕在 32 列处换行，最多 15 行。CEA-608 字符集之外的字符会让导出停止，消息会显示该字符。来不及载入的字幕会晚几帧开始。

Lolly 不生成滚动式或逐字显示的字幕。SCC 没有在广播工具或硬件解码器上检查过，因此请先在你自己的系统中测试一个文件。
:::

### 动态图片

聊天和电子邮件请选择 **GIF**。它在哪里都能播放，但颜色很少。**APNG** 和**动图 WebP** 支持全彩和透明度。它们都没有声音。

### 音频

Lolly Audiogram 可以录制你的声音，也可以使用你添加的片段，并保存为 **MP3**、**WAV**、**M4A** 或 **Opus**。修剪未压缩的 WAV 时，如果音量不变且没有淡入淡出，会保留原始采样。

<!--i:eti-copy-->
## 一次导出多个文件

| 你手头有 | 使用 |
|---|---|
| 每个文件占一行的表格 | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 会生成成品文件的 ZIP |
| “项目”中保存的作品 | **渲染所选内容**或**渲染文件夹** |
| 多个设计需要同一处更改 | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) 把它们并排打开 |

::: details 有多个页面的工具
“小册子”、“拼版打印”、Lolly Doc Studio 和 Lolly Markdown Slides 导出 PNG、JPG、WebP 和 SVG 时，每页一个文件，打包成 ZIP。“拼版打印”会按你设置的 DPI 保留整张版面及其裁切标记。开源的 `community` 文件夹中的 Battlecards 会把表格的每一行变成同一个 PDF 中的一页。
:::

<!--i:eti-palette-->
## 颜色与 HDR

屏幕文件使用 sRGB，印刷文件使用 CMYK。**HDR** 卡片会让品牌颜色和白色文字在 HDR 屏幕上更亮，而暗部保持不变。这张卡片默认关闭。

::: details HDR（明亮的颜色）
PNG、JPG、AVIF、TIFF、MP4 和 WebM 会显示这张卡片。它有四个滑块：**白色**（最亮点，400 到 2000 尼特）、**Reach**（辉光延伸到色调的多大范围）、**Dark lift**（`0` 表示暗部保持不变）和**对焦**（Focus，色彩浓度）。

在 Apple 设备的“预览”、快速查看和 Safari 中，或在连接 HDR 显示器的 Chrome 中，可以看到辉光。在 SDR 屏幕上，文件看起来与平常一样。

::: warning 许多平台会移除 HDR
如果平台会为你上传的内容重新保存副本，图片可能会变暗或发灰。请在你能控制屏幕或网站的场合使用 HDR。
:::

在链接中使用 `hdr=1`，或用 `hdr=1600-60-0-50` 设置 White、Reach、Dark lift 和 Focus。在[命令行](/info/cli.html)中，`--hdr=1` 适用于 PNG 和 JPG。要在编辑时保留 HDR 原件，请参阅[广色域与 HDR 编辑](/info/hdr-editing.html)。[关于 hdr 的更多信息](/info/url-parameters.html#more-on-hdr)列出了每种文件包含的内容。
:::

::: details 颜色配置文件
- **PNG 和 JPG：**sRGB，带有嵌入的配置文件。
- **TIFF：**未压缩的 sRGB。
- **Print PDF：**CMYK，印刷标准写在输出意图中。
- **Print TIFF：**CMYK 像素，印刷标准写在元数据中，没有嵌入配置文件。
- **SVG：**sRGB。
- **EMF 和 EPS：**设备 RGB。**EPS (CMYK)** 是设备 CMYK。
- **DXF：**AutoCAD 颜色索引。

两种 TIFF 格式都需要在电脑上查看，因为手机浏览器无法显示。

SVG、EPS 和 DXF 会把文字转为轮廓。EMF 会保留 Office 和 Google 幻灯片可以编辑的文字，除非你勾选**轮廓字体**。在矢量 PDF 中，转为轮廓的文字仍可以搜索和复制。在链接中用 [`_text`](/info/url-parameters.html#the-file) 选择。[引擎中的颜色](/info/colour-engine.html)解释了 Lolly 如何处理颜色。
:::

::: details PDF/X-4 与你自己的印刷配置文件
要得到符合 PDF/X-4 的 Print PDF，请载入你自己的 CMYK 配置文件，并在 **Profile** 卡片中选择它的 **Embed** 行。内置的 FOGRA39 配置文件只用于转换颜色，不会嵌入，因为它的版本比 PDF/X-4 接受的版本更新。如果有无法转换的 RGB 图稿，或使用了**印章详情**或 **Strong** 密码，文件也不会声明符合 PDF/X-4。详情见[Print PDF 何时声明符合 PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4)。
:::

<!--i:eti-badge-check-->
## 文件中会记录什么

Lolly 会在文件中加入制作过程的记录。在导出面板中打开**内容声明**即可查看，并取消勾选不需要的项目。

::: figure exporting-what-travels
每项记录、它的默认值和链接参数。
:::

::: details 为作品选择许可证
**许可证**一开始是*无（保留所有权利）*。你可以选择 CC0 1.0、Public Domain Mark 1.0 或某个 Creative Commons 4.0 许可证（BY、BY-SA、BY-NC、BY-NC-SA、BY-ND 或 BY-NC-ND）。许可证的名称和链接会写入文件的元数据和 Content Credential。Lolly 不检查也不强制执行条款。这项选择会随文档保存。在链接中使用 `licence=`。“署名”工具有自己的许可证字段。
:::

::: details 来源信息与水印
**元数据。** 在格式有相应字段时，文件会包含软件、来源、工具名称和你的署名行。不会上传任何内容。

**DRAFT 印记。** 实验性工具会印上可见的印记。取消勾选 **Include DRAFT stamp** 即可去掉。

**Lolly Imprint。** 这种不可见的水印默认开启，适用于 PNG、JPG、JPEG XL、WebP、AVIF、TIFF 和 BMP，以及 Lolly 绘制到 PDF 或 PowerPoint 文件中的图片。它绝不会加到你自己的图片上。重新压缩后它仍会保留，因此 [Lolly Verify](/#/verify) 仍能认出副本。它只是一条线索，不能证明图片来自哪里。其中没有个人数据。要去掉它，请取消勾选 **Lolly Imprint**，或使用 `imprint=0`。重新编码的 AVIF 中能否保留尚未测量。[Imprint 的工作原理](/info/what-verify-checks.html#the-lolly-imprint)

**持久凭证。** 第二种水印采用 TrustMark 格式，其他工具也能读取。它默认关闭，因为需要下载一次模型，并会让每次导出变慢。它适用于网页应用中的 PNG、JPG、WebP、AVIF 和 TIFF。在链接中使用 `durable=1`。
:::

::: details 设计系统记录
文件会记录设计系统、已发布的版本和[配色方案](/info/colourways.html)，例如*记录：Acme · 配色方案：Beach*。导出之前，**内容声明**中的**设计系统**卡片会显示确切的文字，Lolly Design 则把它列在*已嵌入导出文件中*下。取消勾选卡片即可不写入记录。设计系统的名称可能就是客户的名称，请先看清这些文字。

说明文字中也有配色方案：*“Made with https://lolly.tools : Chart (Beach colourway)”*。浅色或深色的选择不会记录。

[Lolly Verify](/#/verify) 把这项记录显示为**设计系统**。*Recreate with these settings* 会以同样的版本和配色方案再次打开工具。如果这台设备上没有那套设计系统，工具会以你当前使用的系统打开。

以下情况不会写入记录：Lolly Batch、从“项目”导出的文件夹、3D 合集，以及终端应用中的 CSV 批处理、“项目”导出和全部渲染视图。要记录设计系统，请从工具中单独导出文件。

要在链接中去掉记录，请使用 `_madewith=0`。在命令行中使用 `--no-madewith`。对于 MCP 服务器，使用 `madeWith: false`。
:::

::: details 记录中的品牌技能、品牌页面和合作伙伴公司
**品牌技能。** 如果代理列出了它遵循的[品牌技能](/info/brand-skills.html)，记录会包含每项技能及其修订版本，例如*参照：acme-brand 1.0*。Lolly 不会对照技能检查作品。这份列表只来自 [MCP 服务器](/info/mcp.html)的 `brandSkills` 参数，因此在应用中制作的作品没有这份列表。内部技能的文字绝不会记录。来自 MCP 服务器的 PDF 或 JPEG 只在 Content Credential 中保存这份列表，因此请为这些文件传入 `c2pa`。

**品牌页面。** 设计系统的发布者可以把[品牌页面](/info/brand-page.html#lead-back-from-your-files)的地址加入记录。这项设置默认关闭，复制或导入的设计系统在到达时也是关闭的。托管的设计系统会保留管理者设定的地址。

**合作伙伴公司。** 来自 Lolly Work 合作伙伴计划的作品会记录公司、计划和公司信息的修订版本，例如*合作伙伴：Northwind IT（Resellers, EMEA）*，以及合作伙伴工具包的修订版本。不会记录任何个人、联系方式、地址或货币。请参阅[文件中的合作伙伴记录](/info/manage/partner-programmes.html#the-partner-record-in-files)。

取消勾选**设计系统**卡片，以上内容都不会写入。
:::

::: details 每种格式把设计系统记录存放在哪里
- **Content Credential：**`tools.lolly.export` 断言中的 `designSystem`、`designSystemLabel`、`designVersion`、`themes`、`brandSkills` 和 `brandPage`。
- **PNG、JPEG、WebP 和 JXL：**同样的值作为 `lolly:` 属性写入 XMP 数据包，命名空间为 `https://lolly.tools/ns/export/1.0/`。
- **SVG：**`<metadata>` 块中同样的 `lolly:` 属性。
- **PDF：**关键词，例如 *Design system: Acme* 和 *Colourway: Beach*。

HTML、Markdown 和 CSS 只在 Content Credential 中保存记录。CSV、JSON、日历文件、EPS、EMF、DXF 和 BMP 无法保存记录，因此不显示这张卡片。命令行不通过浏览器绘制的 PNG，只在凭证中保存记录。
:::

::: details Content Credentials（C2PA）
Content Credential 是一份带签名的 [C2PA](https://c2pa.org) 记录，说明文件由什么制作、何时制作。如果文件之后被更改，记录会显示为损坏。几乎每个工具都默认勾选 **C2PA** 卡片。要不写入凭证，请取消勾选卡片，或在链接中使用 `c2pa=off`；这时 SVG 也会失去其中图稿的凭证。Lolly 在你的设备上签名，密钥绝不会离开设备。

**格式。** PDF、PNG、APNG、JPG、GIF、SVG、SVGZ、TIFF、WebP、AVIF、MP4、WebM、HTML、Markdown、CSS、MP3、WAV、M4A、OGG、Opus 和 FLAC，以及 ZIP 中的上述文件。ICO、EPS、EMF、DXF、BMP、PowerPoint、Office 格式和其他文本及数据格式无法带有凭证。WebM、OGG 和 Opus 文件中的凭证只有 Lolly Verify 能读取。其他读取工具需要先解压 SVGZ。

**凭证会记录什么**

- 工具、应用和时间，以及由哪个渲染器绘制了 Lolly Design 页面。
- [设计系统和配色方案](#the-design-system-record)。
- 你的设置。菜单选项、数字、开关和颜色按原样记录。你输入的标题、姓名、备注、链接和日期只记录为指纹，因此没有人能从文件中读出这些文字。
- 你的姓名和邮箱作为作者，仅限在**设置 → 偏好设置 → 你的资料**中开启**使用我的资料创作**时。
- 页面上自带凭证的图片，以及其中记录的任何 AI 来源。对于 Darkroom、“滤镜”和 Lolly Asset Export，图片会记录为原件。
- 视频或音频导出中的[已署名作品](#source-credits)（例如表情符号）和[保存的曲子](/info/generated-music.html#what-a-track-records)。只有开启**使用我的资料创作**时，才会记录曲子的作者。
- 对于从[录音](/info/batch.html#start-from-a-recording)中剪出的片段：录音的文件名和指纹，以及剪辑的起点和终点。不包含文字、说话人和文件夹。
- 来自 Lolly Work 的[审批](/info/work-approvals.html#review-an-exported-file)（如果有记录）：审批 ID、日期和已审阅文件的指纹。不包含姓名、邮箱或评论。
- 对于根据[意图](/info/visual-intent.html#what-goes-in-the-file)制作的文件：用途、工具和语言。提示词只记录为指纹，除非运行渲染的人或代理要求记录原文。

**其他人看到什么。** Adobe 应用、`c2patool` 和 contentcredentials.org/verify 可以读取凭证。它们会把签名者显示为*未验证*，因为密钥是在你的设备上生成的。要以[已验证的身份](/info/content-credentials-identity.html)签名，请在**设置 → 偏好设置 → Content Credentials** 中注册。

要检查文件，请把文件拖到 [Lolly Verify](/#/verify)，或运行 `lolly validate <file>`。带密码的 PDF 无法带有凭证。更改你自己文件的实用工具不会添加凭证。
:::

::: details 来源致谢
如果设计使用了他人的作品，例如一套表情符号，凭证会记录作品、创作者、许可证和作出的更改。在下载之前，**内容声明**中的**来源致谢**一行会显示每个来源的要求。下载之后，Lolly 会读取文件，确认署名已经写入。如果许可证允许选择，会出现一张卡片显示各个选项。Lolly 绝不会阻止下载。对于绘制成单个 SVG 的工具，表情符号来自你的设备，没有署名。[创作权益与署名](/info/creative-rights.html)列出了各种许可证。
:::

<!--i:eti-lock-->
## 密码保护

对于 PDF 或 ZIP，请在**内容声明**中打开**密码**并输入密码。机密文件请选择 **Strong: Encrypted AES-256**。**Weak: Simple Password** 只能防止随手打开。

::: details 每种锁定的适用范围
- **Weak PDF：**40 位 RC4，适用于没有印刷标记或出血的 RGB PDF。密码必须是纯 ASCII 字符，只有前 32 个字符有效。
- **Strong PDF：**AES-256（PDF 2.0），适用于任何 PDF，包括 Print PDF 和批处理 ZIP 中的 PDF。Print PDF 会保留 CMYK、标记和输出意图，但不能声明符合 PDF/X-4。
- **ZIP：**ZIP 导出、“项目”中的文件夹或批处理。密码会锁定其中每个文件，采用 ZipCrypto（Weak）或 AES-256（Strong）。其中的 PDF 也会以 AES-256 锁定。

密码留空表示不加锁。Lolly 绝不会把输入的密码写入链接。带有 `?password=` 的链接只生效一次，之后 Lolly 会从地址中移除密码（[关于密码的更多信息](/info/url-parameters.html#more-on-password)）。

要为分享链接设置密码，请参阅[分享链接](/info/using.html#the-link)。
:::

<!--i:eti-link-->
## 复制、分享或发送

- <!--i:photos--> **复制**把文件放到剪贴板。如果浏览器无法复制图片，Lolly 会下载文件。
- <!--i:folder--> **Keep editable** 把设计保存到“项目”，方便以后修改。
- <!--i:link--> **分享**会生成[链接或 .lolly 文件](/info/using.html#sharing-your-work)。
- <!--i:upload--> **发送给**把文件放到你已连接的服务，例如 Google 云端硬盘。
- <!--i:layers--> **More ways to save and reuse** 中有 **Save to Projects folder…**、**Save output to Assets** 和 **Make many versions**。

::: details 来自 Google 云端硬盘、Nextcloud、S3、Dropbox 和 OneDrive 的分享链接
发送文件之后，**创建共享链接**会在该服务中生成链接，无需再次上传。“分享”对话框中的**通过你的云共享**会发送 `.lolly` 文件并同时生成链接。面板会显示谁可以打开链接，以及链接何时过期。

要停止分享，请在“分享”对话框中打开**你共享过的链接**。Nextcloud 链接可以设置密码和到期日期。S3 链接的有效期为 1 到 7 天，不能提前停止。Lolly 不会在服务器上保留文件副本或你的登录信息。[隐私](/info/privacy.html#every-network-request-the-app-can-make)列出了每个服务会收到什么。
:::

::: details 使用 Lolly Work 审批和交付（可选）
[使用 Lolly Work 的组织](/info/organisation.html)可以选择成员能看到的格式和设置。文件需要审批时，**请求审批**会代替**下载**。

Lolly Work 还可以把文件交付到 S3、WebDAV 和 HTTP 目的地，并带有审批步骤、回执和审计记录。这种交付会把文件发送到组织的服务，普通下载则留在你的设备上。运营方可以阅读[交付指南](/info/work-delivery.html)和 [CLI 批处理与自动化](/info/cli-automation.html#organisation-jobs-with-lolly-work)。
:::

::: details 链接和 CLI 使用的格式 ID
在链接中使用 `format=png`。在[命令行](/info/cli.html)中使用 `--export=png`。[打开即执行操作的链接](/info/url-export.html#every-format-value)列出了每个值。命令行还接受 `svgz`、`wmf`、`bmp`、`aac`、`ogg` 和 `flac`；软件包格式 `rpm` 和 `tar.gz` 会把文件放入 Linux 软件包。
:::
