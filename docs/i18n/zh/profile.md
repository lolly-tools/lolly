# 个人资料

姓名和联系方式只需输入一次，名片、电子邮件签名、胸牌或证书等工具就会自动填好。个人资料保存在你的设备上，不需要账号。

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## 个人资料里有什么

打开**设置 → 偏好设置 → 你的资料**，填写你想要的字段，然后按**保存资料**。每个字段都是可选的。

![“设置”中的“你的资料”](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **你的资料**：姓名、邮箱、电话、城市、国家/地区和头像。
- <!--i:sliders--> **你的偏好**：主题、配色方案、无障碍和[其他设置](/info/dashboard.html)。
- <!--i:folder--> **你的作品**：已保存的会话、上传的图片和活动次数。

<!--i:eti-pen-->
## 工具如何使用你的个人资料

**填写字段。** 需要姓名的工具会先填上你的姓名。你可以在工具中更改，个人资料保持不变。

**为你署名。** 开启**使用我的资料创作**后，你的姓名和联系方式会写入你导出的文件和 Lolly Batch 的渲染结果。这个开关默认关闭。关闭时，文件中仍会记录它是用 Lolly 制作的。

<!--i:eti-users-->
## 个人、团队或岗位

个人资料可以属于你自己、团队或某个岗位。团队可以使用共同的名称、公用邮箱和徽标，然后把同一个资料文件发给每个人。对于活动经理这样的岗位，可以在活动期间载入对应的资料，之后再换回自己的。

<!--i:eti-copy-->
## 可以保存多份，一次用一份

Lolly 一次只使用一份个人资料。要换成另一份，请前往**设置 → 偏好设置 → 存储空间**：

::: steps
- <!--i:eti-download--> **保存当前这份** 按**导出我的数据**，然后用资料名称命名 `.zip` 文件。
- <!--i:eti-trash--> **清空应用** 按**清除我的所有数据**。
- <!--i:eti-upload--> **载入另一份** 按**导入数据…**，选择对应的文件。
:::

::: warning 清除之前请先导出
**清除我的所有数据**会从这台设备上移除你保存的作品。导出的文件就是你的副本。
:::

::: details 同时使用两份资料，以及不清除直接导入
要同时使用两份，请使用另一个浏览器用户配置、另一个系统账号，或另外安装的网页应用。

如果不清除就导入，两份资料会合并。会话和图片会加进来；两边都有的内容，保留较晚保存的版本。你自己的资料会保留，空白字段采用文件中的值。[把作品转移到另一台设备](/info/find-your-work.html#move-your-work-to-another-device)列出了文件中的内容。
:::

<!--i:eti-lock-->
## 隐私

你的个人资料存储在这台设备上。在以下情况下，资料可能离开设备：备份或同步副本、你分享或导出的内容，以及注册 Content Credentials 时。

**清除我的所有数据**只清空这台设备，不会删除存储服务商或组织那里的副本。请参阅[隐私政策](/info/privacy.html)。

::: details 使用 Lolly Work 的组织中的个人资料
登录[组织的 Lolly](/info/organisation.html) 后，组织的策略可以填写或锁定资料字段。锁定的字段带有挂锁图标。

团队的资料文件不会让任何人成为成员，也不能代替工作账号。**使用我的资料创作**只控制导出文件中的署名。登录、共享作品、遥测和审计记录[是另外的事](/info/privacy.html#organisation-services-with-lolly-work)。
:::

::: details 个人资料、设计系统和能力

- **个人资料**：你自己、团队或岗位的信息。
- **设计系统**：每个工具使用的颜色、字体和徽标。请参阅 [Lolly Design System Setup](/info/brand-studio.html)。
- **能力**：应用中的功能和工具。
- **内容配置**（content profile）：一项构建设置，决定某个部署使用哪些工具和目录。请参阅[术语表](/info/glossary.html)。
- **链接中的 `profile`**：导出文件的[颜色配置文件](/info/url-parameters.html#print)。
- **已验证的身份**：可选的证书，把你的邮箱与你签名的导出文件关联起来。是否嵌入，由**使用我的资料创作**决定。请参阅 [Content Credentials](/info/content-credentials-identity.html)。

工具作者可以阅读 [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) 和 [`host.profile`](/info/host-api.html#host-profile)。
:::
