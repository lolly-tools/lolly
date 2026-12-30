# Bắt đầu

Mở một thiết kế hoàn chỉnh, thay chữ và xuất bản của riêng bạn. Bạn không cần tài khoản.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Thêm ví dụ](/info/examples.html) · [Tạo tệp đầu tiên của bạn, từng bước một](/info/make-something.html) · [Lolly là gì?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Đưa thương hiệu của bạn vào

lolly.tools mở ra với [Lolly Demo](/info/lolly-demo.html), một hệ thống thiết kế mẫu. Thiết lập hệ thống của bạn và mọi công cụ sẽ dùng màu, phông chữ và logo của bạn.

![Phòng Colours của Lolly Design System Setup trên hệ thống thiết kế mới: một ô màu trực tiếp, một trường và toàn bộ lựa chọn đầu tiên](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Mở [Lolly Design System Setup](/#/start) và bắt đầu với thứ bạn đang có:

- <!--i:palette--> **Một màu.** Chọn màu chính của bạn. Từ màu đó, Lolly tạo ra một bảng màu có cả diện mạo sáng và tối.
- <!--i:upload--> **Một tệp token.** **Thêm từ…** nhận tệp token từ Penpot hoặc Tokens Studio, tệp SVG hoặc gói `LollyBrand`.
- <!--i:pentool--> **Một thiết kế hoàn chỉnh.** Trong Lolly Design, chọn **Nhập thiết kế** và mở [tệp Figma, Penpot, Illustrator, InDesign hoặc PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Bộ quy chuẩn thương hiệu.** [Từ quy chuẩn thương hiệu đến hệ thống thiết kế](/info/onboard-a-brand.html) trình bày cách đưa vào cả một bộ nhận diện.

Bạn có thể dừng lại sau một màu. [Lolly Design System Setup](/info/brand-studio.html) giải thích từng phần.

::: details Xem, chuyển và chia sẻ hệ thống thiết kế
- **Xem hệ thống đang dùng** trong **Cài đặt → Hệ thống thiết kế**.
- **Chuyển hệ thống** trong **Cài đặt → Tùy chọn → Hệ thống thiết kế**. Một tổ chức có thể có nhiều hệ thống. [Kiến trúc thương hiệu](/info/brand-architectures.html) so sánh các cách sắp xếp.
- **Chia sẻ** hệ thống thiết kế dưới dạng tệp `LollyBrand`. Đồng nghiệp nhập tệp và có cùng màu, phông chữ và quy tắc.
- **Hệ thống thiết kế có quản lý** do tổ chức của bạn cung cấp và có biểu tượng khóa. Hãy tạo bản sao để chỉnh sửa.

![Thẻ Hệ thống thiết kế trong Cài đặt: hệ thống đang dùng hiện dưới dạng trang bìa và các trang](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Dành cho nhà phát triển: tạo gói thương hiệu từ dòng lệnh
`ingest:brand` đọc tệp `tokens.json`, thư mục các bộ token có `$metadata.json` hoặc tệp lưu trữ `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` đăng ký thương hiệu làm hồ sơ và dựng danh mục của thương hiệu. Chạy với `LOLLY_PROFILE=acme` để dùng gói mới. Xem [Cấu hình](/info/configuration.html) và [Token thiết kế](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Đưa vào những gì bạn đã có

- <!--i:pentool--> **Thiết kế** mở trong Lolly Design với văn bản và các lớp vẫn chỉnh sửa được. [Nhập một thiết kế](/info/design-import.html) liệt kê từng định dạng.
- <!--i:document--> **Bản trình chiếu.** Thả tệp PowerPoint vào và dùng các slide của tệp, hoặc [chuyển cả bản trình chiếu sang hệ thống thiết kế của bạn](/info/rebrand.html).
- <!--i:layers--> **Dữ liệu.** Dán một bảng hoặc thả tệp CSV để điền biểu đồ, chương trình sự kiện hoặc một bộ vé.

Tệp của bạn được đọc ngay trên thiết bị. Trang web khác cũng có thể [mở tệp trong Lolly từ một liên kết](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Tạo hàng loạt, chia sẻ và tự động hóa

Một poster và bốn hàng trong bảng tính:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Tạo một tệp cho mỗi hàng** trong [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Chia sẻ liên kết** mở đúng thiết kế đó trên màn hình khác, hoặc [đặt những phần người khác được thay đổi](/info/create-a-tool.html).
- <!--i:download--> **Xuất** để in, để hiển thị trên màn hình hoặc làm video. [Xuất tệp](/info/exporting.html) trình bày kích thước và định dạng.
- <!--i:cpu--> **Tự động hóa** bằng [trợ lý AI](/info/collaborating-with-agents.html), [dòng lệnh](/info/cli.html) hoặc [MCP](/info/mcp.html).
