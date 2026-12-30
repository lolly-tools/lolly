# 制作带徽标的二维码

用你的颜色制作二维码，把徽标放在中央。二维码直接打开你的网址，永不过期。不需要账号。

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## 制作二维码

1. 打开 [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com)。
2. 把**网址**中的地址换成你自己的，以 `https://` 开头。
3. 设置**模块颜色**和**背景**。深色配浅色背景，手机才能识别。
4. 在**徽标**下的 **Centre logo** 中选择你的徽标。
5. 在 **Modules** 下，把**纠错等级**设为**高 (30%)**。这样即使上面有徽标，二维码仍能扫描。

**Modules** 下的**静区**是二维码周围的空白边距，请保持在 4 或以上。**Setup** 下的 **Encodes** 可以为 Wi-Fi 网络、联系人名片或日历活动制作二维码。

<!--i:eti-download-->
## 下载文件

按下**导出**，选择一种格式：

- <!--i:document--> **SVG 或 PDF** 用于印刷，任意尺寸都清晰。
- <!--i:photos--> **PNG** 用于屏幕或消息。

<!--i:eti-user-check-->
## 测试二维码

分享之前，先用手机扫描文件。如果要印刷，请按最终尺寸打一份样张来测试。

<!--i:eti-repeat-->
## 批量制作二维码

在电子表格的每一行放一个网址，[Lolly Batch](/info/batch.html#make-many-versions-of-one-design) 就会为每一行生成一个文件。在[命令行](/info/cli.html)中：

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## 读取二维码

把**模式**设为**扫描**，即可从摄像头、图片或二维码文本中读取二维码。
