# Nhập một thiết kế

Mở tệp từ Figma, Penpot, Illustrator, InDesign, Photoshop hoặc Affinity trong Lolly Design, rồi chỉnh sửa chữ, hình và ảnh. Tệp được đọc trên thiết bị của bạn và không có gì được tải lên.

::: steps
- <!--i:eti-lolly--> **Mở trình nhập** Trong [Lolly Design](/#/tool/design), mở **menu Lolly** và chọn **Nhập thiết kế**.
- <!--i:eti-layers--> **Chọn cách nhập** Trong **Nhập dưới dạng**, thay bảng vẽ, thêm bảng vẽ hoặc làm video.
- <!--i:eti-upload--> **Chọn tệp** Mỗi lớp trở thành một hộp bạn chỉnh sửa được.
- <!--i:eti-eye--> **So sánh** Kiểm tra phông chữ và màu so với bản gốc.
:::

![Lolly Design với một poster trên canvas và menu Lolly ở đầu thanh công cụ](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Chọn cách đưa tệp vào

| Nhập dưới dạng | Bạn nhận được |
|---|---|
| **Thay bảng vẽ** | Một trang, theo kích thước của tệp. PDF hoặc bản trình chiếu dài sẽ hỏi trang nào. |
| **Dưới dạng khung vẽ** | Mỗi trang hoặc slide là một bảng vẽ |
| **Dưới dạng cảnh theo thời lượng** | Mỗi trang là một cảnh trên dòng thời gian |

<!--i:eti-image-upload-->
## Mỗi ứng dụng mang vào những gì

| Ứng dụng | Tệp | Những gì được đưa vào |
|---|---|---|
| **Figma** | `.fig`, từ *File → Save local copy* | Các lớp chỉnh sửa được, không cần tài khoản hay plugin Figma |
| **Penpot** | `.penpot` hoặc `.zip` | Bảng vẽ, lớp, trang và nhóm. Tệp `.penpot` còn giữ [bố cục](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` lưu dạng *PDF-compatible*, hoặc `.pdf` | Hình vector, văn bản và ảnh |
| **InDesign** | `.idml`, hoặc `.indd` và `.indt` dưới dạng [bản xem trước](#indesign-files) | Mọi trang đôi cùng lề |
| **Photoshop** | `.psd` hoặc `.psb` | Văn bản, hình và đường. [Các lớp khác](#photoshop-files) trở thành ảnh. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` hoặc `.aftemplate` | [Bảng vẽ, hình, văn bản và ảnh](#affinity-files) |
| **PowerPoint** | `.pptx` | Một slide hoặc tất cả. [Đổi thương hiệu cho bản trình chiếu](/info/rebrand.html) đổi cả diện mạo. |
| **AutoCAD và ứng dụng CAD** | `.dxf` | [Đường thẳng, đường cong và văn bản](#dxf-drawings-and-floor-plans), theo nhóm |
| **Ứng dụng thiết kế khác** | `.svg` | Hình, văn bản và ảnh. Trong Figma, bỏ chọn *Outline text* trước khi xuất. |

::: details Tệp Premiere, Final Cut và Bannerbear
- **Premiere** và Final Cut Pro 7: tệp `.xml`, hoặc ZIP gồm XML và phương tiện của Lolly. [Trao đổi XML với Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO và Final Cut Pro X**: tệp `.edl`, `.otio` hoặc `.fcpxml` (1.8 đến 1.11). [Trao đổi EDL, OpenTimelineIO và FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: mẫu ảnh V5 dạng `.json`. [Mẫu Bannerbear](#bannerbear-templates)

Với các tệp dòng thời gian, chọn **Thay bảng vẽ**. Các clip mở trên dòng thời gian và báo cáo nhập liệt kê những gì không được áp dụng. [Định dạng](/info/formats.html#bringing-files-in) có mọi loại tệp khác mà Lolly mở được.
:::

Chưa có sẵn tệp? Mở một trong những thiết kế này.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Các lớp sẽ ra sao

- **Văn bản** vẫn là văn bản, giữ cỡ chữ, độ đậm, căn lề và màu.
- **Hình chữ nhật, hình tròn và hình viên thuốc** vẫn là hình, giữ màu tô, độ mờ và góc xoay.
- **Ảnh** được đưa vào **Ảnh của tôi** trên thiết bị.
- **Hình phức tạp** có gradient hoặc hòa trộn trở thành ảnh và giữ nguyên diện mạo.

So sánh kết quả với bản gốc trước khi chia sẻ. Chữ bị cắt, phông chữ thiếu và màu CMYK có thể trông khác.

<!--i:eti-palette-->
## Phông chữ và màu theo hệ thống thiết kế của bạn

Phông chữ bạn không có sẽ được đổi sang một phông trong hệ thống thiết kế. Một thông báo liệt kê từng thay đổi và có nút **Thêm phông thương hiệu**. Để giữ phông của công ty, hãy thêm phông trong phòng **Kiểu chữ** của [Lolly Design System Setup](/info/brand-studio.html) trước khi nhập. Màu đã nhập giữ nguyên cho đến khi bạn chọn màu khác từ bảng màu.

<!--i:eti-info-->
## Ghi chú cho từng ứng dụng

::: details Bố cục Penpot: giữ lại hoặc cố định
Tệp `.penpot` giữ bố cục flex và lưới, nhóm lồng nhau, trang có tên, độ mờ và chế độ hòa trộn. [Bố cục trong Lolly Design](/info/design-layout.html) giải thích các điều khiển. Nhóm có mặt nạ, bóng đổ hoặc độ nhòe trở thành ảnh khi giữ được diện mạo, còn tổ hợp không hỗ trợ sẽ báo lỗi.

Bản xuất ZIP kiểu cũ của Penpot chứa mỗi trang dưới dạng SVG, nên mọi lớp có vị trí cố định. Thông báo sau khi nhập cho biết bao nhiêu bố cục đã bị cố định. Một bảng vẽ xuất dưới dạng SVG cũng được nhập như vậy, không có thông báo.
:::

::: details Tệp InDesign
**Việc nhập `.indd` và `.indt` đang ở giai đoạn thử.** Khoảng cách, kiểu và hiệu ứng có thể khác InDesign, báo cáo nhập liệt kê các cảnh báo. Khi kết quả quan trọng, hãy xuất tệp `.idml` từ InDesign (*File → Export → InDesign Markup*) rồi nhập tệp đó.

Lolly chuyển đổi tệp ngay trên thiết bị, không cần InDesign. Tệp từ InDesign 2.0 trở lên mở được, tối đa 100 MB trong ứng dụng và 128 MB trong terminal. Bạn có thể hủy việc chuyển đổi.

- **Giữ lại:** kiểu đoạn và kiểu ký tự, các mục trên trang chủ đạo, bảng, danh sách, màu tô, nét, góc bo, độ mờ và chế độ hòa trộn.
- **Gần đúng:** văn bản căn đều hai bên thành căn trái. Khung có nhiều cỡ chữ hoặc phông chữ dùng loại phổ biến nhất. Gradient dùng màu đầu tiên. Văn bản chảy qua nhiều khung nằm hết trong khung đầu. Ô gộp mất đường viền bên trong và các kiểu góc khác bo tròn được vẽ thành góc bo tròn.
- **Đã loại ra:** khoảng cách trước và sau đoạn, thụt lề, chữ hoa toàn bộ, chữ hoa nhỏ, chỉ số trên, chỉ số dưới, co giãn ngang, nghiêng, văn bản bao quanh, bóng đổ, các hiệu ứng khác, căn dọc trong khung, kiểu bảng và đối tượng neo trong văn bản. Báo cáo đếm từng loại.
- **Thiếu ảnh:** chọn tên ảnh trong Bộ điều hướng, chọn **Đặt hình ảnh** trong Bảng kiểm tra và tải ảnh gốc lên.

Trong terminal, `lolly adobe indd document.indd --output=document.idml` chuyển đổi một tệp và `lolly adobe idml document.indd` liệt kê mọi trang đôi. Trình chuyển đổi được viết dựa trên các tệp mẫu. [Nguồn và lưu ý](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Tệp Photoshop
Lolly mở tài liệu RGB, thang xám, CMYK và Lab ở 8, 16 và 32 bit, rồi hiển thị ở 8 bit. Văn bản, hiệu ứng và đối tượng thông minh mà Lolly không đọc được trở thành ảnh hoặc bản gần đúng. Mức độ khớp với Photoshop chưa được kiểm chứng, nên hãy so sánh kết quả.

Trong terminal, bạn có thể xem thông tin tệp, giữ một bản sao nguyên vẹn hoặc tạo tài liệu Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Lệnh cuối ghi mỗi lớp ảnh thành một PNG trong `media`, để `lolly package design.json --asset-dir=media` tạo được tệp `.lolly`. [Lolly Darkroom](/info/darkroom.html) cũng mở các lớp Photoshop và GIMP để chỉnh màu.
:::

::: details Tệp Affinity
Tệp từ Affinity 1, 2 và 3 mở ngay trên thiết bị, không cần Affinity.

- **Giữ lại:** bảng vẽ (hoặc trang), nhóm và tên nhóm, độ mờ, các chế độ hòa trộn phổ biến, hình chữ nhật, đường cong có điểm chỉnh sửa được, màu tô phẳng và gradient, nét, bóng đổ, kiểu chữ, bảng và ảnh.
- **Loại ra hoặc gần đúng:** vát cạnh, làm nhòe, phát sáng và các hiệu ứng khác, lớp điều chỉnh, bộ lọc trực tiếp, mặt nạ, trang chủ đạo, nét bên trong hoặc bên ngoài đường cong và hồ sơ màu của ảnh CMYK. Báo cáo nhập liệt kê từng loại kèm số lượng.
- **Văn bản** được dàn lại, nên chỗ xuống dòng có thể thay đổi. Phông chữ thiếu được đổi sang phông gần nhất.

Affinity không công bố định dạng tệp. Trình đọc được viết với sự trợ giúp của AI từ một mô tả công khai và chưa được kiểm tra trong Affinity. Nếu không đọc được các lớp, tệp mở ra thành một ảnh kèm ghi chú. Khi kết quả quan trọng, hãy xuất SVG hoặc PDF từ Affinity.

Tệp có thể nặng tới 96 MB, với 32 triệu pixel sau khi giải mã. Thư viện tài sản, cọ vẽ và kiểu không mở được. Trong terminal, `lolly affinity file.afdesign` in ra thông tin chi tiết, `--preview=preview.png` ghi bản xem trước và `--output=design.json` ghi các lớp. [Nguồn và xuất xứ](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Bản vẽ DXF và mặt bằng
Tệp ASCII và nhị phân do AutoCAD R12 đến 2018 lưu đều mở được. Mỗi lớp DXF trở thành một nhóm, mỗi đoạn chữ trở thành một hộp văn bản. Bản vẽ được đưa về khoảng 2.400 pixel ở cạnh dài. Báo cáo nhập cho biết tỷ lệ thật dưới dạng “một pixel là N mm”. Tệp không ghi đơn vị được đọc theo milimét.

- **Đã loại ra và được đếm trong báo cáo:** tham chiếu ngoài (XREF), bố cục paper space, khung nhìn, lớp đang tắt hoặc đóng băng, mẫu gạch, hình đặc, đường dẫn chú thích và ảnh. Hãy mở tham chiếu ngoài như một tệp riêng.
- **Phông chữ:** Lolly không vẽ được phông SHX, nên phần chữ đó dùng phông mặc định.
- **Giới hạn:** 32 MB, 2 triệu mã nhóm, 250.000 thực thể, 10.000 khối và 2.000 lớp Lolly Design. Khối được mở tới tám cấp.

Trong terminal, `lolly dxf plan.dxf` in báo cáo. `--output=plan.svg` ghi bản xem trước, `--output=plan.json` ghi các hộp và `--layers=WALLS,DOORS` chỉ giữ những lớp đó.
:::

::: details Mẫu Bannerbear
Tải JSON của mẫu V5, hoặc để [`lw render-api inventory`](/info/work-move-from-render-api.html) giữ một bản sao của từng mẫu. Mở tệp ở đây, hoặc chạy `lolly import template.json`.

- **Giữ lại:** văn bản, hình chữ nhật, hình tròn và khung ảnh, cùng vị trí, kích thước, góc xoay và độ mờ. Tên lớp trở thành id, nên các yêu cầu cũ vẫn dùng được cùng tên.
- **Gần đúng:** hình SVG trở thành một hộp trơn, sẵn chỗ cho hình vẽ.
- **Liệt kê và loại ra:** ảnh và phông chữ được liệt kê chứ không tải xuống. Mã QR, mã vạch, thang đánh giá, Lottie, sóng âm, nền động, nhóm, lớp ẩn và lớp không có hộp cố định bị loại ra.

Phần nhập này được viết theo tài liệu công khai của Bannerbear và chưa chạy với tài khoản thật. Hãy so sánh kết quả với bản xem trước của mẫu. Bannerbear V2 và Placid chỉ cho tên trường và bản xem trước, nên hãy dựng lại các mẫu đó bằng mắt.
:::

<!--i:eti-film-->
## Biến thành video

Chọn **Dưới dạng cảnh theo thời lượng**, hoặc thả tệp vào thư viện công cụ và chọn **Tạo video từ các khung hình của nó**. Mỗi khung, bảng vẽ hoặc trang trở thành một clip theo thứ tự. Cắt ngắn các clip, thêm nhạc hoặc lời thuyết minh, rồi xuất MP4, WebM, GIF hoặc APNG. [Trình biên tập chuỗi cảnh](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Làm tiếp

- [Chia sẻ thiết kế kèm quy tắc](/info/create-a-tool.html): để người khác thay chữ và ảnh.
- [Dàn chuyển động](/info/animating.html#choreograph-one-click-a-whole-motion-arc): tạo chuyển động cho các lớp của trang đã nhập.
- [Tạo nhiều phiên bản](/info/batch.html#make-many-versions-of-one-design): một tệp hoàn chỉnh cho mỗi hàng của bảng tính.
- [Xuất tệp](/info/exporting.html#word-opendocument-and-indesign): in, web và InDesign IDML.
- [Token thiết kế](/info/design-tokens.html): đưa màu của bạn vào từ Penpot hoặc Tokens Studio.

<!--i:eti-shield-check-->
## Giới hạn và an toàn

- Tệp tối đa 100 MB, tài liệu Lolly Design tối đa 20.000 lớp và 256 trang.
- Hình SVG dừng ở 2.000 phần tử. Lolly hiện cảnh báo và bỏ phần còn lại.
- Lolly xóa script, trình xử lý sự kiện và đối tượng ngoài khỏi mọi SVG, nên không mã nào trong tệp được chạy.
