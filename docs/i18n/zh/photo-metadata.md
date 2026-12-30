# 移除照片中的位置信息

照片里可能存有拍摄地点、时间和手机型号。先看看里面有什么，再保存一份干净的副本。Lolly 在你的设备上读取照片，不上传任何内容。

<!--i:eti-checklist-->
## 清理照片

::: steps
- <!--i:eti-upload--> **[打开 Verify](/#/verify)** 把照片拖到页面上。
- <!--i:eti-eye--> **看看里面有什么** **嵌入的元数据**会列出位置、设备和作者。
- <!--i:eti-download--> **按“已清理的副本”** 新文件不再包含这些信息。
:::

::: note iPhone 照片
HEIC 照片目前还不能生成清理后的副本，请改为[转换成 JPEG](/info/convert/heic-to-jpg/)。除非你勾选**保留位置信息**，否则位置不会带到新文件里。
:::

<!--i:eti-file-->
## 其他文件

Verify 可以清理 JPEG、PNG、SVG 和 PDF 文件，以及 MP3、WAV 等声音文件。对于 Word 文档，请打开[准备分享](/#/prepare)，选择要移除的属性。

在[命令行](/info/cli-files.html)中，同样的工作只要一条命令：

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

要发送的文档里有姓名？[涂黑这些文字](/t/redact)。
