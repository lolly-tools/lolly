# 写真から位置情報を削除する

写真には、撮影した場所、時刻、機種が記録されていることがあります。中身を確認して、情報を除いたコピーを保存できます。Lollyは写真をデバイス上で読み取り、何もアップロードしません。

<!--i:eti-checklist-->
## 写真の情報を取り除く

::: steps
- <!--i:eti-upload--> **[Verifyを開く](/#/verify)** ページに写真をドロップします。
- <!--i:eti-eye--> **中身を確認する** **埋め込みメタデータ**に、位置情報、機種、作成者が並びます。
- <!--i:eti-download--> **「クリーンアップしたコピー」を押す** 新しいファイルには、これらの情報が含まれません。
:::

::: note iPhoneの写真
HEICの写真は、まだ情報を除いたコピーを作れません。代わりに[JPEGに変換](/info/convert/heic-to-jpg/)してください。**位置情報を保持**にチェックを入れないかぎり、位置情報は引き継がれません。
:::

<!--i:eti-file-->
## そのほかのファイル

Verifyでは、JPEG、PNG、SVG、PDFのほか、MP3やWAVなどの音声ファイルからも情報を取り除けます。Word文書は[Prepare for sharing](/#/prepare)で開き、削除するプロパティを選びます。

[コマンドライン](/info/cli-files.html)なら、同じ作業がコマンド1つで終わります。

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

本文に名前が入った文書を送るときは、[その語句を墨消し](/t/redact)してください。
