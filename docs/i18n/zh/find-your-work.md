# 找回你的作品

Lolly 把你的作品保存在你使用的浏览器或应用中。在表格中找到你的情况：

| 你做了什么 | 去哪里找 |
|---|---|
| 按了**另存为**或**保存** | [**项目**](#find-something-you-saved) |
| 按了**下载** | 你的[下载文件夹](#find-a-file-you-downloaded)，以及**素材** |
| 没有保存，用的是[边做边保存的工具](#which-tools-save-as-you-work) | **项目**和[**历史记录**](#go-back-to-an-earlier-version) |
| 没有保存，用的是其他工具 | 你工作的标签页，关闭之前都在 |
| 在应用中删除了它 | [**回收站**](#get-back-something-you-deleted)，保留 30 天 |

::: figure find-your-work-places
Lolly 把作品保存在哪里
:::

开启[同步](/info/sync.html)后，你的其他设备上也有你的作品。

::: details 在 Lolly Work 中查找共享作品（可选）
登录组织的 Lolly，查看**项目 → 团队项目**。在任何设备上，你都能看到自己有权访问的会话。登录不会找回你的个人作品。

在[团队协作](/info/collaborate.html#collabs-through-lolly-work-optional)中，离开之前请等待出现 **Saved to work**。如果缺少某个共享项目，请确认所在的工作区正确，然后向运营方询问访问权限。清除浏览器数据不会移除组织服务器上的副本。
:::

<!--i:eti-search-->
## 找到保存过的内容

1. 按工具左上角的**首页**。
2. 打开**项目**标签页，在手机上是文件夹图标。
3. 打开项目的文件夹，或在屏幕底部的搜索栏中输入。

项目中的每一项都以你输入的文件名命名；如果没有输入，则使用工具的名称。打开它，所有设置都会恢复。

如果找不到某一项：

- 查看[回收站](#get-back-something-you-deleted)。
- 在文件夹中搜索，范围是该文件夹及其子文件夹。选择**搜索所有项目…**可以查看其余内容。
- 换一个浏览器、使用无痕窗口或换一台设备时，一开始是空的。请使用[同步](/info/sync.html)或[转移你的作品](#move-your-work-to-another-device)。
- 确认当前打开的账号和工作区。

::: details 使用“项目”

- **文件夹。** 会话可以放进文件夹，文件夹也可以放进文件夹。把卡片拖到文件夹上，或选择**移动到…**。随后的消息会提供**撤销**。
- **查看选项**是右上角的滑块按钮，有**网格**、**卡片**和**列表**。可以按名称、添加日期、最近修改、大小排序，在文件夹中还可以按工具排序。
- **新建素材**会打开选择器。选择**模板**，可以从已保存的模板开始。
- 在桌面设备上**选择多项**：勾选卡片、拖出一个框圈住它们，或按住 Shift 点击。然后选择**渲染所选内容**、**移动到…**、**新建文件夹**或**删除**。
- **一起编辑**并排打开两到八个会话。**以表格方式编辑**把任意选择作为行在批处理网格中打开。
- **渲染文件夹**把文件夹及其子文件夹中的每个会话导出为一个 `.zip`。
- **卡片的菜单**有**分享链接**、**重命名**、**重复**（创建副本）和**移动到…**。右键点击卡片，在手机上则按 **•••**。链接不包含你设备上的图片。请参阅[分享作品](/info/using.html#sharing-your-work)。
- **查看会话**只显示用某些工具制作的作品。请先在工具库中勾选这些工具。

![“项目”中的查看选项](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## 如果你关闭了标签页或离开了工具

- **你关闭了标签页。** 未保存的作品不再保留，[边做边保存的工具](#which-tools-save-as-you-work)除外。请从**项目**中打开那件作品。
- **你重新加载了页面。** 设置会恢复。在不会边做边保存的工具中，你设备上的图片和文件会丢失，超过 150 个字符的单行文字也会丢失。
- **你在应用中按了“首页”或返回按钮。** Lolly 会询问如何处理未保存的更改。**保存并离开**会保存，**仍要离开**会放弃。

::: warning 关闭标签页时不会先询问
关闭标签页、重新加载和浏览器自己的返回按钮都不会询问。离开工具之前，请按**另存为**，或导出面板中的**保存**。
:::

**如果你误选了“仍要离开”**，请打开**历史记录**页面，在**更改**下找到这些编辑，然后按**作为副本打开**。历史记录会把放弃的编辑保留 30 天，但仅限边做边保存的工具。

::: details 哪些工具边做边保存
在网页应用中，每个制作文档的工具都会边做边保存，例如 Lolly Design、Lolly Chart、“文字”和 QR Code。你作出第一处更改时，作品就会加入**项目**。

以下情况不会边做边保存：

- 处理你带来的文件的工具，例如“打码”或“签名”。Lolly 绝不会保留那个文件的副本。
- 录制类工具，例如“录制”和 Lolly Screen Capture
- 没有可更改内容的工具，例如“倒计时”
- 桌面和移动应用
- 与其他人实时协作时的任何工具

从首页再次打开工具会开始新的创作。要打开之前的作品，请前往**项目**。

**3D 和 Lolly Darkroom** 不会保留你载入的文件，例如 3D 模型或 LUT。请保存好原件，因为工具会再次要求提供该文件。

**开启同步后**，作品会同步到你的其他设备，但较早的版本留在制作它们的设备上。

**在两个标签页中打开时**，保留最后一次保存的内容。另一份作品在历史记录的**受保护的草稿**下，可以选择**将草稿作为副本打开**。
:::

::: details 什么时候需要手动保存
编辑控件旁边的提示会说明要保存什么。

- **处理文件的工具：**保存设置，并保留原始文件。
- **录制工具，或没有“保存”的实用工具：**离开之前先保存或下载结果。
- **你加入的私密协作：**你手中是一份临时副本。请在会话结束前保存自己的一份。文档及其历史记录由邀请你的人保留。
:::

<!--i:eti-download-->
## 找到下载的文件

查看浏览器的下载列表。Lolly 无法得知浏览器把文件放在了哪里。

如果没有出现文件，请在离开工具之前按**下载**下方的**重试下载**。在 Chrome、Edge 和其他 Chromium 浏览器中，**保存文件…**可以让你选择文件夹。

Lolly 还会保留：

- **文件的副本**，位于**素材**的**你的上传**下。视频或超过 50 MB 的文件会先询问，ZIP 不会复制。如果不想要副本，请在**设置 → 偏好设置 → 你的渲染结果**中关闭**将我的渲染结果保存到我的资料库**。
- **最近 24 次下载的设置**，位于**项目**的**最近导出**下。其中不包含你设备上的图片和文件。

::: details 在桌面和移动应用中

- **桌面：**文件会存入**下载**文件夹中的 **Lolly** 文件夹。按**下载**下方的**在文件夹中显示**，或在 **Window** 或**导出记录**菜单中选择 **Open Exports Folder**。同名的第二个文件会保存为“名称 (1)”。
- **iPhone 和 iPad：**图片和视频会存入**照片**。每个文件也都在“文件”应用的 **Lolly** 下。Lolly 可以向“照片”添加内容，但不能读取你的图库。对于其他文件，或没有权限时，会打开共享表单。要更改权限，请在设备上打开**设置 → App → Lolly → 照片**。
- **Android：**会打开分享菜单，由你选择文件的去向。

在 iPhone、iPad 和 Android 上，新文件会替换之前的同名文件。
:::

<!--i:eti-history-->
## 回到较早的版本

在[边做边保存的工具](#which-tools-save-as-you-work)中：

1. 按**历史记录**，也就是**撤销**和**重做**旁边的时钟按钮。在手机上，请先按 **•••**。
2. 按日期和时间找到版本。
3. 按**作为副本打开**。副本位于**项目**中，你当前打开的作品保持不变。

要保留某个版本，请按 **Name version**，输入名称，然后按 **Keep milestone**。

在任何工具中，**撤销**都可以逐步退回最近的 100 次更改，直到你离开工具或重新加载。开启同步后，[**恢复较早的副本**](/info/sync.html#how-sync-keeps-your-work-safe)可以把设备上的一切恢复到之前的某一天。

::: details “历史记录”面板和“历史记录”页面
**面板。** 在 Lolly Design 中，**历史记录**位于顶栏。在没有**撤销**的工具中，它在**首页**旁边。

- **自动检查点**在你工作时自动记录。**已保存的版本**是你每次保存的内容。
- **受保护的草稿**是两个检查点之间的最新编辑。
- **Lolly Compare** 和**检查素材**帮助你选择版本。
- **此设备上的全部历史记录**显示每一件作品。

**页面。** 在网页应用中，按首页右上角的时钟按钮，或打开 `#/history`。

- **最近**列出你的作品，并带有**继续**。
- **更改**列出检查点、下载和 Convert 的结果。每次下载都有 **Reopen settings**。
- **Milestones** 列出已命名的版本。

在桌面和移动应用中，时钟按钮会打开**你的近期作品**，显示最近保存的会话和导出。

**版本保留多久。** Lolly 会为最近一小时每分钟保留一个自动检查点，最近一天每小时一个，30 天内每天一个，之后每周一个。保存和命名过的版本全部保留。删除作品时，它的版本会移到**回收站**。

历史记录存满时，Lolly 会先移除你 30 天没有打开过的作品中最早的自动检查点。保存的内容仍会作为当前作品保留；如果无法把某次保存留作版本，历史记录会显示提示。
:::

<!--i:eti-folder-move-->
## 把作品转移到另一台设备

| 目的 | 使用 |
|---|---|
| 让各台设备保持一致 | [同步](/info/sync.html) |
| 一次性转移所有内容 | 下文的**导出我的数据** |
| 发送一个设计或项目 | [.lolly 文件](/info/using.html#the-lolly-file) |

1. 在旧设备上，打开**设置 → 偏好设置 → 存储空间**，在**迁移到另一台设备**下按**导出我的数据**，会得到一个 `.zip` 文件。
2. 把文件复制到新设备。
3. 在新设备的同一位置按**导入数据…**，选择文件，然后按**导入**。

导入不会删除任何内容。两台设备都有的内容，保留较晚保存的版本。新设备上的个人资料会保留，空白的字段会填上。

::: details 备份文件里有什么

- **文件中包含：**个人资料、文件夹、回收站、模板和收藏；已保存的会话；上传的图片、字体和徽标；下载内容的副本；设计系统；偏好设置；Convert 的结果；以及网页应用的版本历史。
- **文件中不包含：**登录信息、密钥、同步密码短语、最近下载列表、离线下载内容和 AI 模型。
- **版本历史**只在这个文件中，不在同步或 `.lolly` 文件中。如果历史记录过大，会略去最早的自动检查点，导出时会显示略去了多少。
- **同步副本**也可以用**导入数据…**打开。加密的副本需要你的密码短语。
- **导出我的数据 & 全部渲染**会再生成一个 ZIP，把每个已保存的会话都做成成品文件。
- **终端应用**有自己的备份格式，其他应用无法读取。

[数据传输](/info/data-transfer.html)有完整的格式说明。
:::

<!--i:eti-globe-->
## 如果清除浏览器数据

::: warning 清除此网站的数据会移除你的作品
Lolly 无法找回这些作品。请先在**设置 → 偏好设置 → 存储空间**中按**导出我的数据**，并把文件保存到别处。
:::

你会失去保存的作品、图片、字体、设计系统、版本历史和离线下载内容。你仍然拥有下载过的文件、**导出我的数据**得到的文件、[同步](/info/sync.html)副本，以及分享过的链接。

![手机上“设置”中的存储空间](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

“存储空间”底部的**清除我的所有数据**会要求你输入一个词，并关闭同步。然后它会从浏览器中移除同样的内容，以及你的个人资料、设置、回收站、Convert 的结果和 AI 模型。

**空间不足时**，浏览器可能会自行清除 Lolly 的存储。要请求浏览器保留你的作品，请打开**设置 → 偏好设置 → 可离线使用**，按**保护下载内容**。如果那里显示 **Protected**，说明浏览器已经同意。如果没有，请保留一份最近的导出。

清除网页浏览器的数据不会影响桌面和移动应用。[设置](/info/dashboard.html#storage)介绍了释放空间的按钮。

::: details 桌面和移动应用把已保存的会话放在哪里
每个已保存的会话对应一个文件，位于 `saved-state` 文件夹中：

- macOS：`~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows：`%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux：`~/.local/share/tools.lolly.Desktop/saved-state/`，或 `$XDG_DATA_HOME` 下的相同路径
- iPhone、iPad 和 Android：应用自己的存储空间，“文件”应用中看不到

会话的预览图位于 `saved-state/previews/`。上传的图片和设计系统位于应用的内部存储中。终端应用和命令行[读取同一个文件夹](/info/cli-reference.html#where-saved-sessions-live)。
:::

<!--i:eti-trash-->
## 找回删除的内容

删除之后，按随即出现的消息中的**撤销**。如果之后才想起，30 天之内可以：

1. 在**项目**、**素材 → 你的上传**或**设置 → 偏好设置 → 存储空间**中打开**回收站**。
2. 按项目旁边的**还原**，它会回到原来的文件夹。

已保存的会话、文件夹、上传内容和字体会进入回收站，会话的版本历史也会保留在那里。**永久删除**和**清空回收站**会彻底移除内容。

::: warning 有些删除会立即生效
设计系统、徽标和个人头像不会进入回收站。命令行和终端应用也会直接删除。
:::

回收站里没有的内容，可以用**导出我的数据**得到的文件，或同步中的**恢复较早的副本**找回。
