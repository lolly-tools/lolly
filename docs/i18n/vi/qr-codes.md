# Tạo mã QR có logo của bạn

Tạo mã QR theo màu của bạn, với logo ở chính giữa. Mã mở thẳng địa chỉ của bạn và không bao giờ hết hạn. Bạn không cần tài khoản.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Tạo mã

1. Mở [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Thay địa chỉ trong **URL** bằng địa chỉ của bạn, bắt đầu bằng `https://`.
3. Đặt **Màu mô-đun** và **Nền**. Dùng màu đậm trên nền sáng để điện thoại đọc được mã.
4. Trong **Logo**, chọn logo của bạn ở **Centre logo**.
5. Trong **Modules**, đặt **Sửa lỗi** thành **Cao (30%)**. Mã vẫn quét được khi có logo nằm trên.

Trong **Modules**, **Vùng đệm** là khoảng lề trống quanh mã. Giữ lề ở mức 4 trở lên. **Encodes**, trong **Setup**, tạo mã cho mạng Wi-Fi, danh thiếp hoặc sự kiện trên lịch.

<!--i:eti-download-->
## Tải tệp xuống

Nhấn **Xuất** và chọn định dạng:

- <!--i:document--> **SVG hoặc PDF** để in, ở mọi kích thước.
- <!--i:photos--> **PNG** cho màn hình hoặc tin nhắn.

<!--i:eti-user-check-->
## Thử mã

Quét tệp bằng điện thoại trước khi chia sẻ mã. Nếu in, hãy thử một bản ở đúng kích thước cuối cùng.

<!--i:eti-repeat-->
## Tạo nhiều mã

Đặt mỗi địa chỉ vào một hàng của bảng tính và [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) tạo một tệp cho mỗi hàng. Từ [dòng lệnh](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Đọc mã

Đặt **Chế độ** thành **Scan** để đọc mã từ camera, từ ảnh hoặc từ văn bản của mã.
