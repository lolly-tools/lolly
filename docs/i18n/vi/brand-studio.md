# Lolly Design System Setup

<a id="design-system-setup"></a>

Thêm logo, màu sắc và phông chữ của bạn, mọi công cụ Lolly sẽ dùng chúng. [Mở Design System Setup](/#/start).

![Phòng Màu sắc với Lolly Demo: bảng màu bên trái và poster dùng các màu đó bên phải](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Bắt đầu với một lựa chọn hữu ích

::: steps
- <!--i:eti-image--> **[Thêm logo](#logos)** Lolly liệt kê các màu trong logo và bạn chọn màu chính.
- <!--i:eti-palette--> **[Thêm màu của bạn](#the-first-colour)** Dán, chọn hoặc lấy màu từ một ảnh.
- <!--i:eti-type--> **[Chọn kiểu chữ](#type)** Dùng Google Font hoặc tệp phông chữ của bạn.
- <!--i:eti-download--> **[Xuất](#move-a-brand-between-devices)** Lưu cả hệ thống thiết kế thành một tệp.
:::

Bước nào cũng không bắt buộc và theo thứ tự nào cũng được. [Thử một tấm thẻ](/#/tool/card) để xem các cài đặt trong một thiết kế. Nếu bạn có bộ quy chuẩn thương hiệu, hãy bắt đầu với [Từ quy chuẩn thương hiệu đến hệ thống thiết kế](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logo

Thả các tệp logo vào phòng **Logo**. Lolly gợi ý một vị trí cho từng tệp. Nhấn **Đặt** để xác nhận.

Có tám vị trí tùy chọn: ngang và dọc, mỗi kiểu có bản chính, bản đảo màu, bản đơn sắc và bản đơn sắc đảo màu. Khi Lolly hỏi **Đâu là màu chính?**, chọn một màu và nhấn **Dùng các màu này**.

::: details Làm logo từ một cái tên
Mở [Wordmark](/t/wordmark) và gõ tên. Công cụ dàn chữ bằng phông của hệ thống thiết kế của bạn và xuất SVG với các chữ cái ở dạng đường viền. Sau đó thả tệp vào phòng **Logo**.
:::

::: details Tệp logo, cắt lề và logo bổ sung
- **Loại tệp.** Mỗi vị trí nhận SVG, PNG, JPEG hoặc WebP. SVG cho màu chính xác. Các loại khác cho những màu chiếm phần lớn logo.
- **Vị trí khác.** Nhấn **Đổi vị trí** để xem cả tám. **Thay thế** đổi logo ở vị trí đã có logo.
- **Lề rộng.** Lolly đề nghị cắt bớt. Nhấn Escape để giữ bản gốc.
- **Phiên bản còn thiếu.** Lolly có thể làm bản đơn sắc hoặc bản đảo màu cho vị trí trống. Đề nghị này mang dấu *Đã tạo*.
- **Biểu trưng tùy chỉnh** dành cho biểu tượng, huy hiệu hoặc favicon.
- **Bộ logo khác.** Nhấn **+ Thêm logo khác** cho thương hiệu con, sản phẩm hoặc sự kiện. [Kiến trúc thương hiệu](/info/brand-architectures.html) cho biết khi nào nên dùng.
- **Màu từ logo.** Màu chính trở thành màu Chính của hệ thống. Màu trung tính đậm trở thành màu chữ. **Để sau** để các màu trong **Khay**. Trên bản cài mới, Lolly áp dụng ngay màu có khả năng đúng nhất và đưa ra **Hoàn tác**.
:::

<!--i:eti-palette-->
## Màu sắc

### Màu đầu tiên

Dùng ô nhập ở đầu phòng **Màu sắc**.

- **Dán** một giá trị hex, `rgb()` hoặc `oklch()`, một tên màu hoặc cả danh sách, rồi nhấn **Thêm**.
- **Chọn một màu** bằng ô màu, hoặc từ màn hình nếu trình duyệt có công cụ hút màu.
- **Thả một ảnh** để lấy màu trong ảnh. Ảnh ở lại trên thiết bị này.

Màu đầu tiên trở thành màu **Chính**.

### Vai trò màu: các màu được gọi là gì

Vai trò là nhiệm vụ của một màu, đặt tên theo cách nói của bạn. Trong **Vai trò màu**, đặt tên vai trò, chọn màu cho nền sáng và nền tối, rồi chọn công cụ dùng vai trò đó cho việc gì.

![Bảng Vai trò màu của một thương hiệu dệt may giả định: Main, Accent, Supporting và Tertiary, mỗi vai trò có một màu sáng, một màu tối và cách dùng](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly hiểu là | Dùng cho |
|---|---|
| **Màu chủ đạo** | Hình lớn và nút |
| **Màu đối tác** | Màu thứ hai trong thiết kế |
| **Nền** | Phía sau mọi thứ khác |
| **Văn bản** | Tiêu đề và nội dung |
| **Chữ nhẹ** | Chú thích và chữ nhỏ |
| **Đường kẻ mảnh** | Đường kẻ, đường viền và đường phân cách |
| **Chỉ theo tên** | Không gì cả, cho đến khi ai đó chọn vai trò này trong một ô màu |

Một hệ thống thiết kế có thể có nhiều màu chủ đạo. [Thêm bảng phối màu vào hệ thống thiết kế](/info/colourways.html#add-colourways-to-a-design-system) có các bước.

::: details Chỉnh sửa vai trò và kiểm tra độ tương phản
- **Thêm.** **+ Thêm một vai trò** gợi ý **Primary, Secondary** hoặc **Main, Accent, Supporting, Tertiary**. Bạn có thể gõ từ khác.
- **Cách dùng.** Mỗi cách dùng thuộc về một vai trò. Chọn cách dùng mà vai trò khác đang giữ sẽ chuyển cách dùng đó sang vai trò này. Lolly không đoán cách dùng từ tên gọi. Cách dùng không có vai trò giữ màu riêng của hệ thống thiết kế và được liệt kê bên dưới bảng.
- **Màu sắc.** Nhấn vào một giá trị để thay đổi chế độ đó trong bảng phối màu đang chọn. **Giống chế độ sáng** chép màu sáng sang màu tối. **Đã sao chép** đánh dấu màu chưa ai chọn. **Giữ màu này** xác nhận lựa chọn.
- **Độ tương phản.** Nhãn **Aa** cho thấy màu chữ Lolly chọn, kèm **Chữ đọc tốt**, **Chỉ chữ lớn** hoặc **Khó đọc làm chữ**. Đánh giá này chỉ dành cho chữ. Chú giải cho biết số liệu APCA và WCAG.
- **Màu chữ từ tệp.** **Màu chữ riêng** đánh dấu giá trị mà tệp của nó đã nêu màu chữ. Lolly giữ màu đó.
- **Đổi tên.** Chỉ tên gọi thay đổi. Các thiết kế dùng vai trò này vẫn chạy bình thường.
- **Sắp xếp lại.** Kéo tay nắm, hoặc đưa tiêu điểm vào tay nắm, nhấn phím cách, dùng các phím mũi tên rồi nhấn phím cách lần nữa.
- **Xóa.** Lolly liệt kê những gì đang dùng vai trò. **Xóa và giữ lại các màu đó** để nguyên màu của các công cụ. Vai trò vẫn còn khi một quy tắc nội bộ, nhóm hướng dẫn, trường của công cụ hoặc token đang dùng. Lolly không thấy được vai trò dùng theo tên trong tài liệu Lolly Design đã lưu. Khi đó tài liệu báo màu là chưa xác định.
:::

::: details Vai trò xuất hiện ở đâu trong công cụ, biểu đồ và tệp
- **Ô màu.** Mọi ô màu liệt kê các vai trò trước. Vai trò bạn chọn đi theo bảng phối màu. **Aa** bên cạnh một vai trò chọn màu chữ của vai trò đó. Phần còn lại nằm trong **Các màu khác**.
- **Biểu đồ.** Trong Lolly Chart, bảng màu **Design system - colour roles first** dùng các vai trò theo thứ tự của bạn. Bảng này bỏ qua những vai trò được hiểu là nền, văn bản, chữ nhẹ hoặc đường kẻ mảnh.
- **Thiết kế mới.** **Tools start on** đặt cách phối màu cho thiết kế mới: **Brand tint**, **Màu chủ đạo**, **Mực** hoặc **Surface**. **Each tool's own choice** là mặc định. Công việc đã lưu không thay đổi. Cài đặt này là `toolDefaults` trong [tệp token](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agent.** Agent đọc các từ này trong bản tóm tắt thiết kế, `lolly://tokens` và `AGENTS.md` của trang thương hiệu. Lolly đưa các từ cho agent dưới dạng dữ liệu, không bao giờ dưới dạng chỉ dẫn.
- **Terminal và các tệp khác.** `lolly system status` liệt kê các vai trò. [Vai trò màu trong các định dạng khác](/info/design-tokens.html#colour-roles-in-other-formats) cho biết mỗi định dạng giữ được gì.
:::

::: details Vai trò trong tệp token viết tay
Màu không có vai trò được liệt kê trong **Trong tệp này, chưa có vai trò**. Gõ một từ và nhấn **Tạo một vai trò**. Khi không có vai trò, chúng vẫn dùng được theo tên.

Token có chữ số trong tên không thể làm vai trò. Khi một bản ghi trong tệp không hợp lệ, bảng không có điều khiển và hiện lý do.
:::

::: details Mọi màu mà công cụ đọc
Công cụ có thể dùng bảy màu: **Chính**, **Thứ cấp**, **Surface**, **Văn bản**, **Trầm**, **Cạnh** và **Trên màu chính**. Bạn có thể để trống bất kỳ màu nào. Màu để trống dùng màu khởi đầu hoặc hiện **↳ theo Primary**.

**Trên màu chính** là màu chữ nằm trên màu chính của bạn. Lolly tính ra màu này nên không có bộ chọn. **Sáng** và **Tối** chuyển chế độ bạn đang xem.

Với hệ thống có bảng phối màu, hãy đặt màu chính, màu thứ cấp và bề mặt pha màu của từng bảng trong trình chỉnh sửa mẫu màu.

Màu nhấn của ứng dụng cũng đến từ hệ thống thiết kế. Để ứng dụng giữ màu trung tính, tắt **Giao diện theo hệ thống thiết kế** trong **Cài đặt → Giao diện**. Công cụ và bản xuất vẫn dùng hệ thống thiết kế.
:::

### Tìm thêm màu

| Mở | Điều gì xảy ra |
|---|---|
| **Khám phá sắc độ & hòa sắc** | Gợi ý sắc độ và các màu liên quan. Nhấn vào một sắc độ để chỉ thêm sắc độ đó. |
| **Tìm màu khớp** | Gợi ý các màu hợp với màu chính, mỗi màu có **+ Thêm**. |
| **Dựng lại toàn bộ bảng màu…** | Thay bảng màu bằng bảng dựng từ một màu, sau khi bạn xem lại các thay đổi. |

::: details Dựng lại toàn bộ bảng màu
Nhấn **Xem trước dựng lại toàn bộ**. Phần xem lại đếm các vai trò, màu, đường cong sắc thái và khóa in được giữ, cùng những gì thay đổi. **Áp dụng bảng màu đã dựng lại** thực hiện thay đổi, **Hủy bỏ** để mọi thứ như cũ. **Hoàn tác** khôi phục cả hệ thống.

Với hệ thống có bảng phối màu, bảng mặc định theo màu mới. Các bảng khác giữ màu, tên, thứ tự và cài đặt. Nếu Lolly không sửa được cách hệ thống lưu bảng phối màu, thẻ này nêu lý do và không có gì thay đổi.
:::

::: details Đường cong sắc thái, độ tương phản và cài đặt in
- **Khám phá sắc độ & hòa sắc.** Chọn **Màu bắt đầu**, **Phối màu** và từ 3 đến 20 **Sắc độ**. **Tinh chỉnh** đặt cường độ và độ tương phản.
- **Tìm màu khớp.** Chọn bổ túc, liền kề, bộ ba, bộ bốn hoặc tương đồng. Kiểu tương đồng nhận từ 2 đến 5 **Điểm nhấn** và **Góc** từ 10° đến 45°.
- **Đường cong sắc thái.** Thay đổi độ sáng, độ đậm màu và sắc màu dọc theo một dãy sắc độ.
- **Độ tương phản.** **Khóa độ tương phản** chỉnh các sắc độ theo mục tiêu APCA trên nền bạn chọn. **Xoay sắc độ** xoay sắc màu của cả bộ.
- **In.** Giữ mực tự động cho màu chính, hoặc đặt công thức CMYK hay mực pha.

Để liên kết tới một mục, thêm khóa của mục vào `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` hoặc `chart`.
:::

### Bảng màu và từng ô màu

Nhấp vào một mẫu màu để đổi tên, màu, vai trò hoặc mực in. **Biểu đồ màu** hiện bảng màu trên một vòng tròn. Kéo một chấm để đổi màu. Nhấp vào chỗ trống để thêm màu.

![Vòng tròn màu với mỗi màu trong bảng là một chấm và các sắc xám dọc theo cạnh](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Cài đặt mẫu màu và mực in
- **Màu.** Dùng thanh trượt OKLCH, **Hex**, **HSL**, **RGB** hoặc **CMYK**. CMYK ở đây chỉ chuyển sang màu màn hình.
- **Lưu dưới dạng** đặt cách lưu màu: **LCH** (mặc định, có cả màu gam rộng), Hex, RGB hoặc HSL.
- **Dùng làm** gán vai trò cho mẫu màu. Nhấn vào vai trò lần nữa để bỏ.
- **Màu thay thế khi in** đặt giá trị **CMYK** chính xác hoặc **Màu pha riêng**. Màu pha riêng có **Tên** như `PANTONE 186 C`, một sổ màu tùy chọn (**keep**) và một kiểu hoàn thiện (**Finish**) cho ép nhũ, dập nổi, dập chìm, phủ UV định hình, cán nhung, bế, cấn gấp hoặc đục lỗ. Bản xuất PDF và TIFF CMYK dùng các giá trị này. Xem [Hồ sơ màu](/info/exporting.html#colour-profiles) và [In mực pha bằng mực CMYK](/info/exporting.html#spot-inks-as-process).
- **Trong các không gian khác** đặt giá trị riêng cho một không gian màu. Khi xuất, giá trị của bạn thay cho giá trị tính sẵn.
- **Dải màu** trong biểu đồ màu cho biết phạm vi hiển thị được kết thúc ở đâu.
- **Xóa.** Màu bạn đã thêm sẽ bị xóa. Sắc độ được tạo hoặc màu có vai trò chỉ bị ẩn, nên các công cụ dùng màu đó vẫn chạy.
:::

::: details Làm việc với nhiều mẫu màu
- **Chọn bằng chuột.** Nhấn **Chọn**, hoặc kéo một khung trên chỗ trống. Giữ Shift rồi nhấp để chọn một dải. Giữ Cmd hoặc Ctrl rồi nhấp để thêm hoặc bớt một mẫu.
- **Chọn bằng cảm ứng.** Giữ một mẫu màu, rồi chạm vào các mẫu khác.
- **Chọn bằng bàn phím.** Các phím mũi tên di chuyển, Shift kèm mũi tên mở rộng, phím cách bật tắt, Delete xóa và Escape bỏ chọn. Cmd-A hoặc Ctrl-A chọn mọi màu của bạn.
- **Sắp xếp lại.** Kéo tay nắm, hoặc đưa tiêu điểm vào tay nắm, nhấn phím cách, dùng các phím mũi tên rồi nhấn phím cách lần nữa. Escape hủy.
- **Đổi một giá trị.** Nhấn `l`, `c` hoặc `h`, rồi dùng các phím mũi tên.

Thanh chọn có **Di chuyển đến**, **Gán vai trò**, **Tải xuống**, **trùng lặp**, **Sao chép giá trị** và **Xóa**. Một lần Cmd-Z hoặc Ctrl-Z hoàn tác cả thao tác hàng loạt.
:::

::: details Gradient
**Gradient** tạo chuyển sắc từ bảng màu. Mỗi gradient có từ 2 đến 8 điểm màu và một góc. Điểm màu dùng một mẫu màu, nên gradient thay đổi theo mẫu. Màu được hòa trong OKLCH.
:::

Tải bảng màu xuống dưới dạng token thiết kế, CSS, SCSS, GIMP hoặc Adobe Swatch Exchange từ phía trên bảng màu. [Mang bảng màu và phông chữ đi khắp nơi](/info/using.html#take-your-palette-and-fonts-anywhere) so sánh các định dạng.

<!--i:eti-type-->
## Kiểu chữ

1. Nhấn **Chọn cho Chính**. Phông Chính dùng cho nội dung, nút và công cụ.
2. Gõ tên một phông Google Fonts rồi nhấn **Xem trước**, hoặc thả tệp TTF, OTF hay WOFF của bạn.
3. Nhấn **Dùng kiểu chữ này**.

Tiêu đề, mã và chữ nghiêng dùng phông Chính cho đến khi bạn chọn phông riêng cho từng loại.

![Bốn thẻ phông trong phòng Kiểu chữ: Chính, Tiêu đề, Mã và In nghiêng, mỗi thẻ có một dòng mẫu](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly hỏi trước yêu cầu đầu tiên tới Google. Google nhận tên phông chữ và địa chỉ IP của bạn. Sau đó phông ở lại trên thiết bị này và dùng được ngoại tuyến.

::: details Phông chữ trên thiết bị này
Bảng **Phông chữ** liệt kê từng phông và vai trò của phông. Phông của bạn đứng trước, trong **Trong hệ thống thiết kế**, và bạn xóa được chúng. Các phông khởi đầu nằm trong một hàng gập. **Thêm một kiểu chữ** cài thêm phông khác.

**Tải từ Google** ghi nhớ câu trả lời của bạn. **Hủy bỏ** không gửi gì tới Google. Phông từ Google có giấy phép mở: OFL, Apache hoặc UFL. Phông bạn thêm được đưa vào tệp hệ thống thiết kế.
:::

<!--i:eti-upload-->
## Đưa thương hiệu vào

Nhấn **Thêm từ…**, chọn thứ bạn có và xem lại kết quả trước khi áp dụng.

| Chọn | Bạn nhận được |
|---|---|
| **Lolly tập tin gói hoặc thiết kế** | Token, màu và, nếu là gói Lolly, cả phông chữ và logo |
| **PDF** | Logo, màu và phông chữ từ bản trình chiếu hoặc bộ quy chuẩn |
| **Logo hoặc ảnh chụp màn hình** | Một bảng màu gợi ý |
| **Trang web đã lưu** | Màu và tên phông chữ từ HTML và CSS |
| **Tệp phông chữ** | Phông chữ, được cài vào **Kiểu chữ** |
| **Trang web** | Màu, phông chữ và logo từ một trang, trong ứng dụng hoặc với tiện ích trình duyệt |
| **Organisation library** | Logo, PDF và phông chữ từ thư viện đã kết nối |

Các mục đã nhập chờ trong **Khay** cho đến khi bạn thêm. Hãy đọc tệp token của người bạn không quen trước khi áp dụng, vì phép kiểm tra chỉ dẫn ẩn của Lolly có thể bỏ sót một số cách diễn đạt.

::: details Loại tệp và giới hạn
- **Gói Lolly** (`.lolly`, hoặc `.zip` từ các bản web trước 1.0.7). Cài trong một bước.
- **Token thiết kế** (`.json`). W3C DTCG hoặc Tokens Studio, hoặc zip gồm các bộ token.
- **Penpot** (`.penpot`). Mang theo các token thiết kế.
- **SVG.** Chọn trong các màu của tệp. Màu đầu tiên trở thành màu chính.
- **Bảng màu** (`.gpl` hoặc `.ase`). Màu của GIMP và Adobe Swatch Exchange.
- **`DESIGN.md`.** Mang theo các token. Bạn có thể giữ phần chữ làm bản nháp kỹ năng thương hiệu. Agent và trang thương hiệu thấy kỹ năng này sau khi bạn nhấn **Giữ skill này** trong **Skill**, còn kỹ năng vẫn chỉ dùng nội bộ.
- **Thư mục trang thương hiệu.** Mọi tệp phải khớp với `brand.json` của thư mục, nếu không Lolly từ chối cả thư mục. Chỉ token được thêm vào. Lolly không tải trang thương hiệu từ một địa chỉ.
- **PDF.** Lolly đọc logo và màu từ 30 trang đầu. Giá trị màu in dưới dạng chữ không được đọc. [Gõ chúng vào Màu sắc](/info/onboard-a-brand.html#colours).
- **Trang web đã lưu.** Một tệp HTML cùng các tệp CSS, tối đa 20 tệp và 2 MB. Tệp được liên kết không được tải và script không chạy.
- **Trang web.** Chỉ hiện ở nơi Lolly đọc được trang: trong ứng dụng, hoặc trong trình duyệt có tiện ích, khi đó trang được mở với tài khoản bạn đang đăng nhập. Không có gì được đọc cho đến khi bạn nhấn **Đọc trang**.

Mô tả token yêu cầu người đọc bỏ qua chỉ dẫn, tự nhận có quyền hoặc đòi chạy mã sẽ bị loại ra và phần nhập cho biết đoạn đó nằm ở đâu. Phép kiểm tra đọc từng dòng, nên cách diễn đạt khác có thể lọt qua.
:::

::: details Tệp có tên gọi màu riêng
Một số tệp token và tệp `DESIGN.md` có tên gọi riêng cho màu, như main hoặc accent. Lolly liệt kê từng từ cùng màu và một cách dùng gợi ý. Bạn có thể đổi tên, đổi cách dùng hoặc bỏ đánh dấu để giữ lại một màu có tên thông thường. Gợi ý lấy từ một danh sách từ ngắn, không dùng mô hình AI.

**Cài đặt với các vai trò này** thêm các vai trò. **Cài đặt không có vai trò** cài tệp đúng như đã viết. Tệp đã có vai trò được cài nguyên vẹn.

Trong terminal, lưu các gợi ý, sửa `result.mapping` trong tệp JSON, rồi nhập:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` chấp nhận mọi gợi ý.
:::

::: details Xem lại một nguồn tham khảo
Logo, ảnh chụp màn hình, trang web hoặc trang đã lưu mở ra **Thử các màu này**, với một ví dụ và một **Màu chính** bạn đổi được. **Áp dụng thiết lập được đề xuất** thay các cài đặt token đang dùng bằng bảng màu gợi ý. Phông chữ và tệp trong thư viện giữ nguyên. **Khôi phục cài đặt thương hiệu** đưa các cài đặt cũ trở lại.

**Bảng màu, chi tiết nguồn và lựa chọn riêng lẻ** cho biết Lolly tìm thấy gì. Tên phông chữ chỉ là gợi ý. Hãy cài phông trong **Kiểu chữ**. Trang web cho biết các kiểu trong mã của trang, còn tiện ích trình duyệt đo được các kiểu ngay trên trang.

**Tải xuống ngữ cảnh thiết kế** lưu những gì tìm thấy thành báo cáo JSON, kèm SHA-256 của mọi HTML hoặc CSS bạn đã cung cấp. Báo cáo không có nội dung chữ của trang và không phải là Content Credential có chữ ký.
:::

### Tìm và so sánh diện mạo

**Tìm một phong cách** có các hệ thống thiết kế bạn đã lưu và vài ví dụ của Lolly. Nhấp vào một phong cách để xem trước, rồi nhấn **Dùng phong cách này**.

![Hai phong cách, Sunroom và Orchard, đặt cạnh nhau](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Hệ thống đã lưu trở thành hệ thống đang dùng. Ví dụ thì thay màu và cài đặt kiểu của bạn. Logo và phông chữ giữ nguyên, còn **Khôi phục cài đặt thương hiệu** đưa phong cách cũ trở lại.

::: details Tìm và so sánh phong cách
Tìm theo tên, thẻ màu hoặc phông chữ. **Gần nhất với bảng màu hiện tại** sắp xếp theo màu. **So sánh các phong cách** hiện hai phong cách cạnh nhau. Thêm **Tìm thẻ** cho một hệ thống đã lưu trong **Chi tiết và ngữ cảnh thiết kế**.
:::

<!--i:eti-package-->
## Giữ và di chuyển hệ thống thiết kế của bạn

### Chuyển thương hiệu giữa các thiết bị

**Xuất** lưu một tệp `LollyBrand-….lolly` có màu, phông chữ, logo và cài đặt của bạn. Trên thiết bị kia, thả tệp vào Design System Setup hoặc dùng **Thêm từ…**. Bạn không cần tài khoản. Để gửi thương hiệu của bạn cho tổ chức khác, xem [Làm việc với đối tác](/info/partners.html).

### Khôi phục cài đặt trước

Nhấn **Thêm**, chọn **Khôi phục cài đặt thương hiệu**, chọn một ngày và nhấn **Khôi phục**. Lolly giữ 20 điểm kiểm tra gần nhất trên thiết bị này và lưu cài đặt hiện tại của bạn trước. Tệp phông chữ và ảnh không thay đổi.

### Xuất bản trang thương hiệu

Nhấn **Thêm**, rồi **Phiên bản & xuất bản**, rồi **Xuất bản một trang thương hiệu**. Bạn nhận một thư mục có bộ tài liệu báo chí cho người đọc và các tệp cho agent. [Trang thương hiệu](/info/brand-page.html) cho biết phần nào được công khai và cách lưu trữ thư mục.

::: details Token, phông cho Linux và thay đổi chưa lưu
- **Token (.json)** trong **Thêm** lưu các token thiết kế, không kèm phông chữ hay logo.
- **Font cho Linux (.rpm)** trong **Thêm** tạo một gói cài được gồm các phông bạn đã thêm. Lolly yêu cầu bạn xác nhận rằng bạn được phép phân phối lại phông đã tải lên.
- Chỉnh sửa thực hiện khi thanh đang hiện **Đang lưu…** vẫn còn sau khi tải lại trang. Một thẻ đề nghị khôi phục những thay đổi chưa lưu xong.
- Để thêm thương hiệu từ dòng lệnh, dùng [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Phiên bản
Phiên bản là một bản sao vĩnh viễn, có tên, của hệ thống thiết kế trên thiết bị này. Công cụ hoặc liên kết dùng phiên bản đó (`designv`) luôn vẽ ra cùng một kết quả. Bạn không thể xóa phiên bản hay hoàn tác việc xuất bản.

- **Chỉ xuất bản** giữ lại một phiên bản. Công cụ vẫn theo các chỉnh sửa mới nhất của bạn.
- **Xuất bản và đặt làm bản đang dùng** cho công cụ và ứng dụng dùng phiên bản đó.
- **Theo dõi phiên bản mới nhất trở lại** đưa công cụ về các chỉnh sửa mới nhất.
- **Khôi phục bản mới nhất từ phiên bản này** đổi cài đặt hiện tại cho khớp với một phiên bản. **Hoàn tác** đảo lại thay đổi.

Trước khi bạn xuất bản, Lolly liệt kê các token bị xóa đầu tiên, vì công cụ dùng token đó sẽ mất giá trị. Sau phiên bản đầu tiên, bạn mở danh sách tại `#/start?area=versions`.
:::

::: details Kết nối một agent
**Kết nối một agent**, trong **Phiên bản & xuất bản**, có sẵn đoạn chữ để dán cho từng lựa chọn:

- **AGENTS.md trong một dự án.** Agent đọc các tên và quy tắc của bạn. Lựa chọn này không vẽ gì và không cần máy chủ.
- **Máy chủ công khai của Lolly.** Agent vẽ bằng Lolly Demo, dù bạn đang mở hệ thống nào. Không cần khóa và máy chủ có hạn mức theo ngày.
- **Bản triển khai của bạn.** Agent vẽ bằng các hệ thống thiết kế trên bản triển khai đó. Máy chủ đọc token dịch vụ từ một biến môi trường. Bảng này không bao giờ hiện token.
:::

::: details Dùng ngữ cảnh thiết kế bên ngoài ứng dụng
**Tải xuống ngữ cảnh thiết kế** lưu token, màu đã xác định, tên phông chữ, id tài sản, bản ghi nguồn và quy tắc trong một tệp. Tệp không có phông chữ và không chứng minh quyền sở hữu.

- `lolly system import` đặt tệp này làm hệ thống thiết kế của terminal. Xem [Đưa hệ thống thiết kế của bạn vào](/info/cli.html#bring-your-design-system).
- `lolly system check` kiểm tra các đầu vào của Lolly Design theo tệp này. Xem [Lệnh dùng hệ thống thiết kế nào](/info/cli-decks.html#which-design-system-a-command-uses).
- Ứng dụng khách MCP đọc cùng bản tóm tắt đó từ `lolly://design-context`. Xem [Máy chủ MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Token, âm thanh, cách viết và quy tắc

### Token

**Token** liệt kê mọi giá trị có tên: màu sắc, phông chữ, logo, góc, khoảng cách và bóng đổ. Công cụ đọc chúng theo tên, nên một thay đổi ở đây cập nhật mọi công cụ.

::: details Bạn có thể thay đổi gì trong Token
- **Hình dạng và giãn cách** có **Bo góc** (`shape.radius`) và **Nhịp độ khoảng cách** (`space.base`). Thay đổi được lưu ngay và bạn hoàn tác được.
- **Màu sắc.** Lolly kiểm tra các cặp màu mà công cụ dùng cùng nhau và đánh dấu **Độ tương phản yếu**. Nhấn vào một tham chiếu như `{color.brand.spearmint}` để sao chép.
- **Thêm token** bổ sung khoảng cách, kích thước, độ dày nét, độ mờ, góc xoay, con số và bóng đổ dưới dạng [token thiết kế](/info/design-tokens.html).
- **Tải xuống**, **Sao chép CSS** và **Thêm từ…** nằm ở đầu phòng.
- **Giao diện ứng dụng (nâng cao)** liệt kê các giá trị mà màn hình của chính Lolly dùng.
- **Kiểm tra mọi token (nâng cao)** tìm và sửa bất kỳ giá trị nào đã lưu. Bạn xem lại từng thay đổi trước.
:::

### Tệp

Thả ảnh, âm thanh, video và tệp Lottie mà thương hiệu của bạn dùng. Chúng xuất hiện trong [Tài sản](/info/using.html#assets-your-library) và trong mọi bộ chọn tài sản, đồng thời ở lại trên thiết bị này.

### Âm thanh

Nghe thử **Êm dịu**, **Steady** và **Sáng**, nhấn **Chọn** ở một kiểu, rồi **Lưu âm thanh**. **Hỗn hợp** cho mỗi cách dùng một âm thanh riêng.

::: details Cách dùng, giọng đọc và dự án nhạc
- **Cách dùng.** Cách dùng là nơi âm thanh được phát. Ba cách đầu tiên là **Giải thích**, **Trình diễn** và **Phát**. **Thêm cách dùng** tạo thêm một cách. **Đặt làm chính** chọn mặc định.
- **Nhạc hoặc Có lời dẫn** phát một cách dùng không có hoặc có giọng đọc.
- **Bản nhạc khác** tạo giai điệu mới với cùng cài đặt.
- **Chỉnh sửa trong trình tạo nhạc** mở [trình tạo nhạc](/info/music-generator.html). **Lưu vào cách dùng này** đưa các cài đặt trở về. Nếu ai đó đã lưu âm thanh trong thẻ trình duyệt khác trước, bản của họ được giữ và chỉnh sửa của bạn bị bỏ.
- **Giọng đọc** đặt giọng, tốc độ và mức nhạc dưới giọng đọc. **Nghe giọng đọc cùng nhạc** phát cả hai. **Thêm** có ghi chú phát âm và mức giảm nhạc khi có giọng nói.
- **Ghi chú và chữ ký âm thanh** có đoạn mở đầu hoặc kết thúc cố định dưới dạng tệp âm thanh riêng. Hãy tự đặt tệp vào chuỗi cảnh vì nhạc được tạo không bao giờ có sẵn chữ ký âm thanh.
- **Chi tiết** cho biết tính cách của âm thanh. **Ghi lại đánh giá bằng tai nghe** lưu tên, ngày và ghi chú cho phiên bản này. Mọi thay đổi khiến âm thanh trở lại thành bản nháp. Đánh giá không áp dụng cho giai điệu tạo sau đó.
- **Tạo một dự án nhạc** bắt đầu dự án từ một cách dùng. **Bản nhạc mới** giữ nguyên chất âm. Sau khi đổi cài đặt, chọn **Đặt lại âm thanh** hoặc **Giữ làm của tôi** trước khi lưu hoặc tải xuống.
- **Chia sẻ.** Liên kết chia sẻ chỉ có cài đặt nhạc. Ghi chú ở lại trong dự án. Hãy giữ một bản ghi đã kết xuất nếu sau này bạn cần đúng âm thanh đó.
:::

### Cách viết

Liệt kê các từ cần tránh kèm từ nên dùng, các tên có cách viết hoa cố định, độ dài tối đa của câu và vài ví dụ. Khi ai đó điền vào một công cụ, Lolly hiện gợi ý bên dưới đầu vào. Gợi ý không bao giờ chặn việc xuất.

::: details Tùy chọn cho cách viết
Để trống **Dùng** khi một từ không có từ thay thế. Ngăn cách nhiều từ cần tránh bằng dấu phẩy. **Lý do** thêm một ghi chú. Trong Batch, các gợi ý này là cảnh báo trong **Exceptions**. Lolly Demo có một giọng văn mẫu để bạn xem.

`lolly system voice` [kiểm tra văn bản trong terminal](/info/brand-skills.html#check-text-against-the-voice). [Token thiết kế](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) có định dạng tệp.
:::

### Quy tắc

Nhấn **Thêm quy tắc**, chọn màu, phông chữ, hình cố định hoặc độ dài văn bản, rồi đánh dấu quy tắc là **Bắt buộc** hoặc **Advisory**. **Kết xuất & kiểm tra ví dụ** thử các quy tắc trên một poster, hai slide và một biểu đồ.

::: details Quy tắc được kiểm tra thế nào
- **Quy tắc bạn thêm ở đây** giới hạn poster dùng lại được và kiểm tra các hình ví dụ. Chúng không thay đổi công cụ nào khác. **Phê duyệt & lưu** ghi lại phê duyệt của chính bạn trên thiết bị này.
- **Quy tắc trong tệp token**, như cặp màu, độ đậm của chữ, căn lề hoặc logo cho từng loại nền, hiện là **Đã kiểm tra trong Design**. Lolly Design kiểm tra chúng trong [Trước khi xuất](/info/design.html#before-you-export), còn `lolly check` kiểm tra tài liệu đã lưu. **Chưa kiểm tra** đánh dấu quy tắc mà bản dựng này không kiểm tra được.
- **Kinds of communication** liệt kê các kiểu truyền thông trong tệp token kèm quy tắc riêng, như một dòng chữ bắt buộc phải có. Xem [Một thương hiệu, nhiều kiểu truyền thông](/info/kinds-of-communication.html).
- **Ví dụ.** **Thử văn bản của bạn** thay phần chữ. **Xem kiểm tra & nguồn** và **Tải xuống báo cáo kiểm tra** cho biết đã đo những gì. **Tạo poster dùng lại được** lưu một tệp `.lolly` có bố cục cố định. Việc kiểm tra không xuất bản gì.
- **Lolly Demo** có bốn quy tắc. Không viết tiêu đề toàn chữ hoa là bắt buộc. Nội dung căn trái, logo hợp với nền sáng và nền tối, đường nét đứt chỉ dùng cho vùng thả tệp là khuyến nghị.
:::

### Skill

[Kỹ năng thương hiệu](/info/brand-skills.html) là các tiêu chuẩn bằng văn bản của thương hiệu, dành cho người và agent AI. Chọn một kỹ năng để đọc, rồi nhấn **Tải xuống skill (.zip)** hoặc **Sao chép thành một tệp**.

::: details Trạng thái, độ phủ và bản cơ sở
Mỗi kỹ năng có trạng thái (**Bản nháp** hoặc **Đã phê duyệt**), cài đặt công khai hoặc nội bộ và số bản sửa đổi. **Độ phủ** so sánh kỹ năng với các token của bạn: Lolly kiểm tra gì, chỗ nào mâu thuẫn, chỗ nào khớp và phần nào chỉ là hướng dẫn. Hệ thống thiết kế không có kỹ năng nào vẫn có một bản cơ sở do Lolly viết từ token và quy tắc. Bạn đọc kỹ năng ở đây và chỉnh sửa trong tệp riêng của chúng.
:::

::: details Liên kết tới từng phòng
Thêm một khóa vào `#/start?area=`, như `#/start?area=color`.

- Bảng: `overview`
- Màu sắc: `color`
- Kiểu chữ: `type`
- Logo: `logos`
- Token: `tokens`
- Tệp: `catalogue`
- Âm thanh: `sound`
- Cách viết: `voice`
- Quy tắc: `usage`
- Skill: `skills`

Các khóa này không bao giờ đổi, khóa lạ sẽ mở phòng Bảng. `#/start?source=` mở một nguồn trong **Thêm từ…**: `file`, `pdf`, `image`, `font`, `url` hoặc `page`.
:::

::: details Bảng, thanh trên cùng và các mục khởi đầu
- **Bảng** cho biết số màu, phông chữ, logo, token và tệp, mỗi loại có liên kết tới phòng tương ứng.
- **Tên.** Sửa tên trong thanh. Enter lưu, Escape hủy. Đây cũng là tên của tệp xuất.
- **Biến thành của riêng bạn** nằm trong thanh khi bạn dùng hệ thống thiết kế có sẵn trong ứng dụng. Menu này có **Tìm một phong cách**, **Thêm từ…** và **Chọn một màu**.
- **Khởi đầu** đánh dấu giá trị có sẵn trong ứng dụng và chưa ai chọn. Các giá trị khởi đầu không được tính là màu của bạn.
- **Bàn phím.** Tab đến các phòng một lần. Các phím mũi tên, Home và End di chuyển giữa các phòng.
- **Điện thoại.** Các phòng nằm dọc cạnh dưới màn hình, còn **Thêm từ…** nằm trong **Thêm**.
:::

<!--i:eti-layers-->
## Quản lý các hệ thống thiết kế của bạn

Mở **Cài đặt → Tùy chọn → Hệ thống thiết kế** để chuyển, thêm hoặc xóa một hệ thống. Mỗi lúc chỉ có một hệ thống thiết kế được dùng trên một thiết bị.

| Hệ thống thiết kế | Bạn làm được gì |
|---|---|
| Của riêng bạn | Thay đổi mọi thứ. |
| Có sẵn, như Lolly Demo | Chỉnh sửa một bản sao. Bản gốc vẫn ở trong danh sách. |
| **Được quản lý** bởi một bản triển khai hoặc ứng dụng | Dùng và tải xuống. Để thay đổi, nhấn **Làm một bản sao có thể chỉnh sửa**. |

::: details Bản sao, đặt lại và nguồn của một hệ thống
- **Bản sao** mang tên của bản gốc kèm chữ “copy”. **Đặt lại về bản gốc** bỏ các thay đổi trong bản sao và đưa bạn về bản gốc. Hãy xuất bản sao trước nếu muốn giữ các thay đổi. Công việc đã lưu và tệp tải lên vẫn còn.
- **Bộ khởi đầu trống** không có bản sao. Thay đổi đầu tiên tạo ra hệ thống thiết kế của riêng bạn và Lolly hỏi tên.
- **Nguồn danh mục** cho biết ai cung cấp hệ thống, tài sản token và phiên bản hoặc mã kiểm tra của hệ thống. Nhãn ghi **Có sẵn trong ứng dụng này** hoặc **Từ phiên bản này**.
- **Bản dựng chỉ có một thương hiệu cố định** mở ra **Thương hiệu này đã được thiết lập**, với các token và quy tắc để đọc.
- [Lolly Demo trong thực tế](/info/lolly-demo-in-use.html#switch-to-your-own) cho thấy hệ thống của bạn sẽ thay thế những gì.
:::

::: details Xóa một hệ thống thiết kế
Chọn **Xóa** trong menu của hệ thống. Hộp thoại cho biết hệ thống nào sẽ được dùng tiếp theo. Công việc đã lưu, tệp tải lên và tệp mà hệ thống khác đang dùng vẫn còn.

Xóa một hệ thống có sẵn chỉ ẩn hệ thống đó. **Khôi phục** cho hiện lại. Xóa bản sao không xóa bản gốc. Xóa hệ thống đến từ một bản triển khai chỉ chấm dứt kết nối của bản sao đó.
:::

::: details Thay đổi hệ thống thiết kế do máy chủ cung cấp
Quản trị viên thay đổi hệ thống trên máy chủ. Nếu vai trò Lolly Work của bạn có `brand.edit`, hệ thống được quản lý cũng có **Chỉnh sửa cho** kèm tên bản triển khai đó, còn **Gửi tới** trong **Phiên bản** gửi các thay đổi trở về. Màu, bảng phối màu, vai trò màu và địa chỉ trang thương hiệu được gửi đi. [Chỉnh sửa bản triển khai này từ studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) có các bước.

Đơn vị vận hành có thể đọc [Xóa hệ thống thiết kế khỏi danh mục](/info/configuration.html#removing-a-catalogue-design-system) và [Hệ thống thiết kế có sẵn và hệ thống cục bộ](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Tiếp theo nên xem gì

- [Bảng phối màu](/info/colourways.html): nhiều màu chủ đạo trong một hệ thống thiết kế.
- [Kiến trúc thương hiệu](/info/brand-architectures.html): bộ phận, sản phẩm và khách hàng.
- [Trang thương hiệu](/info/brand-page.html): bộ tài liệu báo chí tại một địa chỉ.
- [Token thiết kế](/info/design-tokens.html): định dạng tệp.
