# 导入设计

在 Lolly Design 中打开来自 Figma、Penpot、Illustrator、InDesign、Photoshop 或 Affinity 的文件，编辑其中的文字、形状和图片。文件在你的设备上读取，不上传任何内容。

::: steps
- <!--i:eti-lolly--> **打开导入窗口** 在 [Lolly Design](/#/tool/design) 中，打开 **Lolly 菜单**，选择**导入设计**。
- <!--i:eti-layers--> **选择方式** 在**导入为**下，选择替换画板、添加画板或制作视频。
- <!--i:eti-upload--> **挑选文件** 每个图层都会变成可以编辑的方框。
- <!--i:eti-eye--> **比较** 对照原稿检查字体和颜色。
:::

![Lolly Design，画布上有一张海报，工具栏顶部是 Lolly 菜单](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## 选择导入方式

| 导入为 | 结果 |
|---|---|
| **替换画板** | 一个页面，尺寸与文件相同。对于多页 PDF 或演示文稿，会询问使用哪一页。 |
| **作为画板** | 每一页或每张幻灯片成为一个画板 |
| **作为定时场景** | 每一页成为时间轴上的一个场景 |

<!--i:eti-image-upload-->
## 每种应用会带入什么

| 应用 | 文件 | 带入的内容 |
|---|---|---|
| **Figma** | `.fig`，来自 *File → Save local copy* | 可编辑的图层，不需要 Figma 账号或插件 |
| **Penpot** | `.penpot` 或 `.zip` | 画板、图层、页面和编组。`.penpot` 文件还会保留[布局](#penpot-layouts-kept-or-fixed)。 |
| **Illustrator** | 以 *PDF-compatible*（PDF 兼容）方式保存的 `.ai`，或 `.pdf` | 矢量图稿、文字和图片 |
| **InDesign** | `.idml`，或处于[预览阶段](#indesign-files)的 `.indd` 和 `.indt` | 每个跨页及其边距 |
| **Photoshop** | `.psd` 或 `.psb` | 文字、形状和路径。[其他图层](#photoshop-files)会变成图片。 |
| **Affinity** | `.af`、`.afdesign`、`.afphoto`、`.afpub` 或 `.aftemplate` | [画板、形状、文字和图片](#affinity-files) |
| **PowerPoint** | `.pptx` | 一张或全部幻灯片。[演示文稿品牌重塑](/info/rebrand.html)还会更改外观。 |
| **AutoCAD 和 CAD 应用** | `.dxf` | [线条、曲线和文字](#dxf-drawings-and-floor-plans)，按组排列 |
| **其他任何设计应用** | `.svg` | 形状、文字和图片。在 Figma 中，请在导出前取消勾选 *Outline text*。 |

::: details Premiere、Final Cut 和 Bannerbear 文件
- **Premiere** 和 Final Cut Pro 7：`.xml` 文件，或包含 Lolly XML 和媒体的 ZIP。[Premiere XML 交换](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL、OpenTimelineIO 和 Final Cut Pro X**：`.edl`、`.otio` 或 `.fcpxml` 文件（1.8 到 1.11）。[EDL、OpenTimelineIO 和 FCPXML 交换](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**：`.json` 格式的 V5 图片模板。[Bannerbear 模板](#bannerbear-templates)

对于时间轴文件，请选择**替换画板**。片段会在时间轴上打开，导入报告会列出未能应用的内容。[格式](/info/formats.html#bringing-files-in)列出了 Lolly 能打开的其他所有文件。
:::

手边没有文件？打开下面任意一个设计。

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## 图层会怎样变化

- **文字**仍是文字，保留大小、粗细、对齐方式和颜色。
- **矩形、圆形和胶囊形**仍是形状，保留填充、不透明度和旋转角度。
- **图片**存入你设备上的**我的图片**。
- 带有渐变或混合的**复杂图稿**会变成一张外观不变的图片。

分享之前，请对照原稿检查结果。裁剪过的文字、缺少的字体和 CMYK 颜色看起来可能不同。

<!--i:eti-palette-->
## 设计系统中的字体和颜色

你没有的字体会替换为设计系统中的字体。通知会列出每一处替换，并带有**添加品牌字体**按钮。要保留公司自己的字体，请在导入前到 [Lolly Design System Setup](/info/brand-studio.html) 的**字体**区域添加。导入的颜色保持原样，直到你从调色板中选择其他颜色。

<!--i:eti-info-->
## 各应用的说明

::: details Penpot 布局：保留还是固定
`.penpot` 文件会保留弹性布局和网格布局、嵌套编组、命名页面、不透明度和混合模式。[Lolly Design 中的布局](/info/design-layout.html)介绍了相关控件。带有蒙版、阴影或模糊的编组，在外观可以保持不变时会变成图片；不支持的组合会显示错误。

Penpot 较早的 ZIP 导出把每一页存为 SVG，因此每个图层的位置都是固定的。导入后的消息会说明有多少个布局变成了固定位置。单独导出为 SVG 的画板也以同样方式导入，但不会显示消息。
:::

::: details InDesign 文件
**`.indd` 和 `.indt` 的导入处于预览阶段。** 间距、样式和效果可能与 InDesign 中不同，导入报告会列出警告。对结果要求较高时，请在 InDesign 中导出 `.idml` 文件（*File → Export → InDesign Markup*），再导入该文件。

Lolly 在你的设备上转换文件，不需要 InDesign。可以打开 InDesign 2.0 及更高版本的文件，在应用中最大 100 MB，在终端中最大 128 MB。转换可以随时取消。

- **保留：**段落样式和字符样式、主页上的项目、表格、列表、填充、描边、圆角、不透明度和混合模式。
- **近似处理：**两端对齐的文字改为左对齐。一个文本框中有多种字号或字体时，采用最常用的那种。渐变采用它的第一种颜色。跨多个文本框的文字会全部放进第一个框。合并的单元格会失去内部边框，圆角以外的角形会画成圆角。
- **不包含：**段前和段后间距、缩进、全部大写、小型大写字母、上标、下标、水平缩放、倾斜、文本绕排、阴影、其他效果、文本框内的垂直对齐、表格样式，以及锚定在文字中的对象。报告会统计每一类的数量。
- **缺少照片时：**在导航器中选择照片名称，在检查器中选择**设置图片**，然后上传原图。

在终端中，`lolly adobe indd document.indd --output=document.idml` 转换文件，`lolly adobe idml document.indd` 列出每个跨页。转换器是根据示例文件编写的。[来源和注意事项](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop 文件
Lolly 可以打开 8、16 和 32 位的 RGB、灰度、CMYK 和 Lab 文档，并以 8 位显示。Lolly 无法读取的文字、效果和智能对象会变成图片或近似结果。与 Photoshop 是否完全一致未经验证，所以请比较结果。

在终端中，可以检查文件、保留一份未改动的副本，或制作 Lolly Design 文档：

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

最后一条命令会把每个图片图层写成 `media` 中的 PNG，这样 `lolly package design.json --asset-dir=media` 就可以制作 `.lolly` 文件。[Lolly Darkroom](/info/darkroom.html) 也能打开 Photoshop 和 GIMP 图层进行调色。
:::

::: details Affinity 文件
Affinity 1、2 和 3 的文件可以直接在你的设备上打开，不需要 Affinity。

- **保留：**画板（或页面）、编组及其名称、不透明度、常见混合模式、矩形、节点可编辑的曲线、纯色和渐变填充、描边、投影、文字样式、表格和图片。
- **不包含或近似处理：**斜面、模糊、发光和其他效果、调整图层、实时滤镜、蒙版、主页、曲线内侧或外侧的描边，以及 CMYK 图片的颜色配置文件。导入报告会逐项列出并给出数量。
- **文字**会重新排版，因此换行位置可能改变。缺少的字体会替换为最接近的字体。

Affinity 没有公开它的文件格式。读取器是在 AI 协助下根据一份公开说明编写的，未在 Affinity 中核对过。如果无法读取图层，文件会作为一张图片打开，并附带说明。对结果要求较高时，请从 Affinity 导出 SVG 或 PDF。

文件最大可达 96 MB，解码后最多 3200 万像素。素材库、画笔和样式无法打开。在终端中，`lolly affinity file.afdesign` 显示详情，`--preview=preview.png` 写入预览，`--output=design.json` 写入图层。[来源与出处](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF 图纸和平面图
可以打开 AutoCAD R12 到 2018 保存的 ASCII 和二进制文件。每个 DXF 图层变成一个编组，每段文字变成一个文本框。图纸会缩放到长边约 2,400 像素。导入报告以“一个像素为 N mm”的形式给出实际比例。没有单位的文件按毫米读取。

- **不包含，但在报告中计数：**外部参照（XREF）、图纸空间布局、视口、关闭或冻结的图层、填充图案、实体、引线和图像。请把外部参照作为单独的文件打开。
- **字体：**Lolly 无法绘制 SHX 字体，因此这类文字使用默认字体。
- **限制：**32 MB、200 万个组码、250,000 个图元、10,000 个块和 2,000 个 Lolly Design 图层。块最多展开八层。

在终端中，`lolly dxf plan.dxf` 显示报告。`--output=plan.svg` 写入预览，`--output=plan.json` 写入方框，`--layers=WALLS,DOORS` 只保留这些图层。
:::

::: details Bannerbear 模板
下载 V5 模板的 JSON，或让 [`lw render-api inventory`](/info/work-move-from-render-api.html) 为每个模板保存一份副本。在这里打开文件，或运行 `lolly import template.json`。

- **保留：**文字、矩形、圆形和图片框，以及位置、大小、旋转角度和不透明度。图层名称会成为 ID，因此原有的请求可以继续使用同样的名称。
- **近似处理：**SVG 形状会变成普通方框，等待你放入图稿。
- **列出但不包含：**图片和字体会列出，但不会下载。二维码、条形码、评分、Lottie、音频波形、动态背景、编组、隐藏的图层，以及没有固定方框的图层都不包含。

这项导入根据 Bannerbear 的公开文档制作，未在真实账号上运行过。请对照模板的预览检查结果。Bannerbear V2 和 Placid 只提供字段名称和预览，所以这类模板需要对照着重新制作。
:::

<!--i:eti-film-->
## 制作成视频

选择**作为定时场景**，或把文件拖到工具库，然后选择**用它的画框制作视频**。每个画框、画板或页面会依次成为一个片段。修剪片段，添加音乐或配音，然后导出 MP4、WebM、GIF 或 APNG。[序列编辑器](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## 接下来看什么

- [分享带规则的设计](/info/create-a-tool.html)：让其他人更改文字和图片。
- [编排动画](/info/animating.html#choreograph-one-click-a-whole-motion-arc)：让导入页面中的图层动起来。
- [制作多个版本](/info/batch.html#make-many-versions-of-one-design)：电子表格的每一行得到一个成品文件。
- [导出文件](/info/exporting.html#word-opendocument-and-indesign)：印刷、网页和 InDesign IDML。
- [设计变量](/info/design-tokens.html)：从 Penpot 或 Tokens Studio 带来你的颜色。

<!--i:eti-shield-check-->
## 限制与安全

- 文件最大 100 MB，Lolly Design 文档最多 20,000 个图层和 256 页。
- SVG 图稿最多读取 2,000 个元素。超出时，Lolly 会显示警告并略去其余部分。
- Lolly 会从每个 SVG 中移除脚本、事件处理程序和外来对象，因此文件中的任何代码都不会运行。
