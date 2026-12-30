# Xóa vị trí khỏi ảnh

Một bức ảnh có thể chứa nơi chụp, thời gian và loại điện thoại. Xem bên trong có gì rồi lưu một bản sạch. Lolly đọc ảnh ngay trên thiết bị và không tải gì lên.

<!--i:eti-checklist-->
## Làm sạch ảnh

::: steps
- <!--i:eti-upload--> **[Mở Verify](/#/verify)** Thả ảnh vào trang.
- <!--i:eti-eye--> **Đọc những gì bên trong** **Siêu dữ liệu nhúng** liệt kê vị trí, thiết bị và tác giả.
- <!--i:eti-download--> **Nhấn Bản sao đã làm sạch** Tệp mới không còn những thông tin đó.
:::

::: note Ảnh từ iPhone
Ảnh HEIC chưa có bản sao đã làm sạch. Hãy [chuyển ảnh sang JPEG](/info/convert/heic-to-jpg/). Vị trí không đi theo trừ khi bạn đánh dấu **Keep location**.
:::

<!--i:eti-file-->
## Các tệp khác

Verify làm sạch tệp JPEG, PNG, SVG và PDF, cùng các tệp âm thanh như MP3 và WAV. Với tài liệu Word, hãy mở [Chuẩn bị để chia sẻ](/#/prepare) và chọn thuộc tính cần xóa.

Trên [dòng lệnh](/info/cli-files.html), việc này chỉ cần một lệnh:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Bạn sắp gửi một tài liệu có tên người trong nội dung? [Bôi đen chữ](/t/redact).
