# Vẽ ảnh từ một địa chỉ web

Đặt các cài đặt của công cụ vào một địa chỉ, lolly.tools sẽ trả về SVG hoặc PNG. Dùng địa chỉ đó trong README hoặc wiki. Bạn không cần tài khoản hay khóa.

Địa chỉ này tạo ra ảnh bên dưới:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Địa chỉ

| Phần | Ví dụ |
|---|---|
| Công cụ | `gradient`, `wordmark`, `qr-code` |
| Định dạng | `.svg` hoặc `.png` |
| Các cài đặt | `?color1=fac044&color2=ef9275` |

Mỗi cài đặt mang đúng tên như trong liên kết của công cụ, nối với nhau bằng `&`. Mở một công cụ, đổi diện mạo rồi sao chép phần sau dấu `?` trên thanh địa chỉ.

<!--i:eti-image-->
## Trong một trang

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Địa chỉ là công khai
Nhật ký của máy chủ giữ lại địa chỉ. Đừng đặt tên người, email hay mật khẩu vào đó.
:::

<!--i:eti-eye-->
## Công cụ nào dùng được

Máy chủ không có trình duyệt, nên chỉ vẽ những công cụ gồm một hình vẽ duy nhất: Mã QR, Chữ hiệu, Gradient và Tường logo. Gradient chỉ có SVG. Công cụ dàn cả trang như Thiết kế hoặc Biểu đồ thì cần trình duyệt. Có ba cách để vẽ chúng:

- **Liên kết chia sẻ.** `https://lolly.tools/t/chart?…` mở thiết kế trong trình duyệt của người đọc.
- **[Dòng lệnh](/info/cli-rendering.html).** Một lệnh ghi ra tệp.
- **[MCP](/info/mcp.html).** Một agent yêu cầu ảnh.

Để chạy địa chỉ này trên máy chủ của bạn, xem [URL kết xuất dùng trực tiếp](/info/mcp.html#hot-link-render-urls). Mục đó cũng nêu các giới hạn và quy tắc bộ nhớ đệm.
