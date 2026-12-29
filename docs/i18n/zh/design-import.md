# 导入设计

在 [Lolly Design](/info/design.html) 中打开 **Lolly 菜单**，选择 **Import a design**。在 **Import as** 中选择导入方式，再选择文件。文件在本机读取。

- **Replace the board** 用一页替换当前画板。导入多页 PDF 或演示文稿时可以选择页码。
- **As artboards** 将每一页变成可编辑的画板。
- **As timed scenes** 在时间轴上将每一帧变成一个场景，方便调整时长和添加旁白。

![在 Lolly 菜单中选择导入设计](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<a id="what-comes-in-from-each-app"></a>

## 你可以导入什么

| 文件 | 是什么 |
|---|---|
| **`.fig`** | 原生 Figma 文件（File → Save local copy）。完全在浏览器中解码--不涉及 Figma 账户、插件或 API 密钥。 |
| **`.penpot` / `.zip`** | 一个 Penpot 导出文件（其标准导出包）。 |
| **`.ai` / `.pdf`** | 一个 Illustrator 文件（以默认的*兼容 PDF*选项保存）或任意 PDF。矢量填充、文字和图片会直接从页面中读取。 |
| **`.idml` / `.indd` / `.indt`** | InDesign。原生文档和模板会先在本机转换为 IDML（预览功能）。 |
| **`.psd` / `.psb`** | Photoshop。文本、形状和路径仍可编辑，其他图层转为图片。 |
| **`.af` / `.afdesign` / `.afphoto` / `.afpub` / `.aftemplate`** | Affinity。若无法读取图层，可能只得到预览图片。 |
| **`.dxf` / `.pptx` / `.json`** | CAD 图纸、PowerPoint 演示文稿或 Bannerbear V5 图片模板。 |
| **`.xml` / `.edl` / `.otio` / `.fcpxml`** | 选择 **Replace the board**，在 Sequence 中打开剪辑。 |
| **`.svg`** | 任意 SVG--Figma 和 Penpot 的 SVG 导出文件，或手写的标记。*提示：若想让 Figma 的 SVG 导出保留可编辑文字，请在 Figma 的导出对话框中取消勾选“Outline text”。* |

### 各个应用如何对接

- **Figma**--用 *File → Save local copy* 得到原生 `.fig` 文件，或把一个画框导出为 SVG。（在 SVG 导出时取消勾选*Outline text*，可以让标题保持可重新输入。）
- **Penpot**--其标准的 `.penpot` 导出文件，或任意 SVG 导出。**品牌令牌**的双向往返也发生在 Penpot 这里--见下文。
- **Illustrator**--原生 `.ai`（保留默认的兼容 PDF 选项）或 `.pdf` 可以直接打开；不需要先转成 SVG。
- **InDesign** 的预览功能可能改变间距、样式和效果。请查看导入报告并与原文件对照。

## 图层会发生什么

导入器会把设计图层映射到自由画布的方框模型上，并尽可能保留可编辑性：

- **文本仍是文本。** 文字画框会变成真正的文本框--内容、字号、对齐方式、字重、行高，以及逐段的文字颜色都会保留下来--因此你可以重新输入一个标题，而不必重新绘制它。
- **形状仍是形状。** 矩形、圆角矩形、椭圆和胶囊形状都会变成原生的形状框，保留其填充、不透明度、旋转角度和圆角半径。
- **图片会被提取出来。** 位图会进入**我的图片**（你的设备端资源库），并以图片框的形式放置。
- **复杂的矢量图形会被忠实地压平。** Lolly 的方框模型无法表达的路径、渐变和其他填充效果，会被烘焙成清晰、独立的 SVG 图片框--这样即使无法保留可编辑性，视觉效果也能完整保留。
- **检查导入结果。** 尤其注意 PDF 中被裁剪的文字、字体和 CMYK 颜色。

## 字体和颜色

缺少的字体会映射到当前设计系统中的字体。查看替换通知，或使用 **Add brand fonts** 添加字体。使用取色器对齐当前配色方案。

## 渲染

导入的设计导出方式与原生设计完全相同：通过同一条确定性流水线导出为 **SVG、PDF、PNG、JPG、WebP**--真实的页面尺寸与物理单位、矢量输出中轮廓化的文字，以及在每一种可加盖标记的格式上都带有 [Content Credentials](/info/exporting.html)。这份设计的新家就是它的 URL，因此一个一次性的 Figma 文件，就此变成一个可复现、可按参数寻址的素材。

## 从一次性设计到可复用的模板

这正是“导入”不再只是格式转换，而开始成为“创作”的地方。导入的版面就是一个普通的 [Design](/info/using.html) 会话，因此原生会话能做的一切，它都能做：

- **它是任何人都能复用的模板。** 保存它，这个版面就会拥有自己的 URL。任何使用 Lolly 的人都可以打开这个 URL，修改文字、替换图片，渲染出属于自己的版本--不需要设计软件，也不需要设计技能，而作者锁定的部分依然保持锁定。导入这块画板的人，就成为它的作者；其他所有人只需要填空。
- **它可以与工具混合使用。** 任何方框都可以承载另一个 Lolly 工具，作为一个实时素材--一个能渲染自己二维码的徽章、一张带实时图表的卡片、或是通过素材选择器放入的另一个渲染结果。这些内容始终保持实时，并在加载时重新渲染；它们绝不会变成压平的图片。因此，一张导入的海报可以承载生成式的、始终保持最新的内容--而这是原始文件永远做不到的。
- **它可以像任何会话一样规模化。** 用[批量网格](/info/exporting.html)驱动它（电子表格每一行对应一份成品素材）、把它保存进[项目](/info/using.html)文件夹，或把整个文件夹渲染为一个 zip 压缩包。一份导入的设计，就此变成一整批风格一致的变体。

如果要做一个**完全声明式**的工具--侧边栏输入项、硬编码的约束条件，一应俱全--你仍然需要手写一份 `tool.json`（参见[编写工具指南](/info/authoring-tools.html)）。而导入功能能让你快速、可视化地完成 90% 的工作：一个受治理、可分享、可嵌入工具的版面，不需要编写任何清单文件。

## 品牌本身的双向往返

![The Brand Studio's import card - a Penpot export, a DTCG or Tokens Studio file, or a plain SVG all come in through the same door](/t/url-shot?url=%2F%23%2Fstart%3Fsource%3Dfile&width=1440&height=900&dpi=192&waitMs=1600&css=.start-import-modal%20.modal-msg%2C.start-import-modal%20.modal-title%7Bdisplay%3Anone%7D&cropSelector=.start-import-drop&walker=1&format=svg&dark=1&filename=bs-brand-import-formats)

导入是单向的；而**品牌的基础元素则是双向流通的**。Lolly 的颜色是 [DTCG 设计令牌](/info/design-tokens.html)--与 Penpot 原生导入/导出、以及 Tokens Studio 带入 Figma 的格式相同--因此你在 Figma/Penpot 中用来*设计*的调色板，和 Lolly *强制执行*的调色板，是同一份文档，而不是两份需要手动保持同步的列表。

## 限制与安全性

- 导入的 SVG 会被视为不可信内容：脚本、事件处理程序和外部对象会在解析**之前**被剥离，任何被压平落盘的内容，在导入时还会再次被净化处理。没有任何代码会执行，也没有任何内容会离开设备。
- SVG 最多导入 2,000 个元素。超出时会显示警告。一个 Lolly Design 文档最多包含 20,000 个图层和 256 页。

查看[支持的格式](/info/formats.html)。
