# Xuất một tệp

Nhấn **Xuất**, chọn định dạng và nhấn **Tải xuống**. Lolly tạo tệp ngay trên thiết bị của bạn.

![Poster bản đồ đường phố Brisbane trong bảng phối màu Beach, bên cạnh là bảng xuất đang mở: tên tệp, định dạng, kích thước và bản ghi bảng phối màu](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Xuất trong bốn bước

::: steps
- <!--i:eti-upload--> **Nhấn Xuất** Đây là nửa bên trái của nút đôi **Xuất | Lưu**. Trên điện thoại, đây là nút **Xuất**.
- <!--i:eti-file--> **[Chọn định dạng](#pick-a-format)** Menu nằm cạnh tên tệp.
- <!--i:eti-crop--> **[Đặt kích thước](#size-and-print-units)** Dùng pixel cho màn hình và milimét cho bản in.
- <!--i:eti-download--> **Nhấn Tải xuống** Sau đó [tìm tệp](/info/find-your-work.html#find-a-file-you-downloaded) trong mục tải xuống.
:::

Mở một trong các thiết kế này và xuất một bản.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Chọn định dạng

| Để dùng cho | Chọn |
|---|---|
| Màn hình, tin nhắn hoặc slide | **PNG** |
| Một trang, hoặc bất cứ thứ gì bạn in | **PDF** |
| Logo phải sắc nét ở mọi kích thước | **SVG** |

::: figure exporting-format-chooser
Định dạng cho từng mục đích sử dụng.
:::

::: details Mọi định dạng và công dụng
- **PNG**, **JPG**: ảnh cho mọi ứng dụng. Tệp JPG nhỏ hơn, còn PNG không giảm chất lượng
- **WebP**, **AVIF**: ảnh nhỏ hơn cho trang web
- **SVG**: logo hoặc hình vẽ ở mọi kích thước. Hiệu ứng mà SVG không vẽ được sẽ vào tệp dưới dạng ảnh
- **EMF**: hình vẽ cho PowerPoint, Word hoặc Google Drawings, với văn bản sửa được
- **EPS**, **EPS (CMYK)**: hình vẽ cho Illustrator hoặc nhà in
- **DXF**: đường cắt cho máy cắt laser, máy cắt decal hoặc máy CNC
- **PDF**: trang in ra đúng kích thước thật
- **Print PDF**, **Print TIFF**: tệp CMYK cho máy in công nghiệp
- **PowerPoint**, **Word**, **OpenDocument**: slide và tài liệu mà người khác sửa được
- **Penpot**, **InDesign IDML (static subset)**: bố cục để mở trong Penpot hoặc InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **WebP động**: ảnh động không có tiếng
- **Animated SVG**: hình vẽ động lặp lại ở mọi kích thước (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: dòng thời gian của Lolly Design cho các công cụ Lottie hoặc Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: âm thanh không có hình
- **SRT**, **VTT**: phụ đề cho trình phát video
- **TTML**, **SCC**: [phụ đề cho truyền hình](#broadcast-captions)
- **HTML**: email, chữ ký email, trang web hoặc hoạt ảnh phát trong trình duyệt
- **MD**, **TXT**: văn bản thuần
- **ICS**, **VCF**: sự kiện lịch hoặc thẻ liên hệ
- **CSV**, **JSON**: dữ liệu để dùng lại
- **SCORM (LMS)**: [khóa học đào tạo](#scorm-course-packages)
- **ICO**: favicon hoặc biểu tượng ứng dụng ở nhiều kích thước
- **ZIP**: nhiều tệp trong một, như [email kèm các ảnh](/info/create/email.html)

[Mọi định dạng Lolly mở và tạo được](/info/formats.html) có một thẻ cho từng định dạng.
:::

::: details Văn bản bằng ngôn ngữ khác
Khi một phông trong hệ thống thiết kế có các chữ cần dùng, SVG và PDF vẽ chúng dưới dạng đường viền. Khi không phông nào có, Lolly dùng một [phông dự phòng](/info/fallback-fonts.html) và bảng xuất cho biết là phông nào.

Văn bản không phông nào hỗ trợ sẽ thành ảnh trong PDF, EPS hoặc WMF, và người đọc không chọn hay tìm được những từ đó. Trong SVG, các từ vẫn là văn bản. Bảng xuất liệt kê các hệ chữ. Hãy thêm phông có những chữ đó để giữ văn bản ở dạng vector.
:::

::: details Công cụ bên trong một thiết kế
Hộp ảnh trong Lolly Design có thể hiện một công cụ khác, như một biểu đồ. Biểu đồ vẫn là vector trong SVG và PDF, và thành pixel trong PNG, JPG và WebP. Tệp HTML, Markdown và TXT không có công cụ được nhúng.
:::

### Độ trong suốt

Đánh dấu **Nền trong suốt** trong bảng xuất. PNG, WebP, AVIF, SVG, APNG và WebP động giữ được độ trong suốt, còn GIF chỉ giữ cạnh cứng. JPG và PDF luôn có nền.

<!--i:eti-crop-->
## Kích thước và đơn vị in

Đặt chiều rộng, chiều cao và đơn vị. Với `mm`, `cm`, `in`, `pt` hoặc `pc`, bạn đặt thêm **DPI**, mặc định là 300. Đây là một trang A4:

![Hàng kích thước đặt thành 210 x 297 mm, với trường DPI hiện ra vì đơn vị là vật lý](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Để ảnh có nhiều chi tiết hơn, dùng chiều rộng và chiều cao lớn hơn hoặc DPI cao hơn.

::: details Mỗi định dạng xử lý kích thước in thế nào
- **PDF:** trang có đúng kích thước đó.
- **PNG, JPG, WebP và TIFF:** số pixel cho kích thước đó ở mức DPI bạn đặt, độ phân giải được ghi trong tệp.
- **SVG:** đơn vị in, kèm viewBox tính theo pixel.

Công cụ không có ô kích thước sẽ xuất theo kích thước pixel riêng.
:::

<!--i:eti-stamp-->
## In

Máy in văn phòng cần **PDF**. Nhà in cần **Print PDF**, tức là CMYK. Đánh dấu **Marks & bleed** để thêm lề xén, dấu cắt và thanh màu, rồi đặt lề xén theo milimét.

::: details Hồ sơ in, mực đen và dấu in
**Hồ sơ** đặt tiêu chuẩn in. Mặc định là **Coated FOGRA39**, còn FOGRA51, SWOP và GRACoL nằm trong cùng menu. Màu của hệ thống thiết kế có giá trị mực riêng thì giữ các giá trị đó. Các màu khác được chuyển đổi qua hồ sơ FOGRA39 của Lolly, hoặc qua hồ sơ của bạn khi bạn chọn hàng **Embed** của hồ sơ đó. FOGRA51, SWOP và GRACoL dùng phép chuyển đổi tiêu chuẩn.

Màu xám và màu đen chỉ in trên bản kẽm đen, nên chữ nhỏ in sắc nét. Chữ đen in chồng lên màu bên dưới, nên khi máy in lệch nhẹ cũng không lộ viền trắng.

**Print TIFF** là pixel CMYK cho nhà in yêu cầu tệp TIFF. Print TIFF và **EPS (CMYK)** dùng cùng hồ sơ in.

**Chi tiết con dấu** in ngày, công cụ và tên của bạn vào lề. Tên có những chữ mà phông ở lề không có, như chữ Ả Rập hoặc chữ Hán, được vẽ thành ảnh.
:::

::: details PDF nhiều trang và tài liệu phát kèm ghi chú
Booklet và các công cụ tương tự tạo PDF có bìa trước, đủ số trang cho nội dung và bìa sau, ở khổ A4, US Letter hoặc A5. Các tệp này là RGB, không có dấu cắt và lề xén. Trong Lolly Design, đánh dấu **Tài liệu phát kèm ghi chú** để có một trang dọc cho mỗi slide kèm ghi chú của người nói.
:::

::: details In mực pha bằng mực CMYK
Hệ thống thiết kế có thể gán cho một màu một mực pha, như màu Pantone hoặc HLC. **Print PDF** in màu đó trên một bản kẽm riêng. Trong Lolly Demo, mọi màu đều có mực pha trừ Sugar, Daylight và Void.

Để có tệp bốn màu, đánh dấu **In mực spot thành process** trong thẻ **Hồ sơ**. Khi đó mỗi mực pha được in bằng cyan, magenta, yellow và black, theo giá trị CMYK trong hệ thống thiết kế. Màu không có giá trị CMYK được chuyển đổi qua hồ sơ in. Ô này mặc định tắt. Ô chỉ hiện cho **Print PDF** và chỉ khi hệ thống thiết kế có mực pha.

Kiểu hoàn thiện như ép nhũ, dập nổi, phủ bóng từng phần hoặc bế vẫn có bản kẽm riêng khi ô được đánh dấu.

**Print TIFF** và **EPS (CMYK)** không có bản kẽm mực pha, nên mọi mực đều in bằng CMYK. Trong các tệp đó, kiểu hoàn thiện in ra thành hình màu đen và thẻ **Trước khi xuất** báo lỗi.

Trong liên kết, dùng `_spots=process`. Trên dòng lệnh, dùng `--spots=process`. [Thêm về _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Kiểu hoàn thiện từ hình vẽ
Thẻ **Finish** thêm vào **Print PDF** một bản kẽm cho ép nhũ, phủ UV định hình, dập nổi, dập chìm hoặc cán mềm. Chọn kiểu hoàn thiện, rồi chọn cả hình, vùng sáng, vùng tối hoặc một màu. **Ngưỡng** đặt độ sáng mà bản kẽm bắt đầu, từ 0 (đen) đến 100 (trắng). Với một màu, ngưỡng cao hơn lấy thêm nhiều màu gần giống.

Hình vẽ được in như cũ và bản kẽm in chồng lên trên. Nhà in không dùng được bản kẽm sẽ thấy một mảng đen ở chỗ đó. Bản kẽm kéo dài ra lề xén và bỏ qua phần trong suốt của hình. Khi không phần nào của hình khớp, tệp không có bản kẽm hoàn thiện.

Thẻ này bắt đầu ở **Không có**. Hệ thống thiết kế cũng có thể đánh dấu một màu là kiểu hoàn thiện, và một tệp có thể có cả hai. Công cụ Finish Preview cho thấy kiểu hoàn thiện trên một bức ảnh trước khi bạn đặt in.

Trong liên kết, dùng `_finish=foil:dark:50`. [Bản xuất sẵn sàng để in](/info/url-export.html#print-ready-output) có mọi tùy chọn.
:::

::: details Kiểm tra trước và sau khi xuất
**Trước khi xuất** là một thẻ ở cuối bảng xuất. Thẻ cho biết kích thước và lề xén, độ phủ mực, số bản kẽm và số trang. Thẻ này không bao giờ chặn việc xuất. Lolly Design luôn hiện thẻ, với [các mục kiểm tra riêng](/info/design.html#before-you-export). Để có các mục kiểm tra in, bật **Kiểm tra trước in** trong **Cài đặt → Tùy chọn bổ sung**. Tùy chọn này mặc định tắt và một bản triển khai Lolly Work có thể bật cho các thành viên.

**Sau khi xuất**, Lolly đọc tệp hoàn chỉnh và so sánh với các lựa chọn của bạn: định dạng, kích thước, thời lượng, độ trong suốt, CMYK, HDR, Content Credentials và mật khẩu. Bảng xuất liệt kê từng điểm khác biệt. Dòng lệnh ghi danh sách đầy đủ bằng [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [đếm số bản kẽm và kiểm tra lệnh in](/info/cli-automation.html#preflight-an-export-lolly-preflight) trong terminal.
:::

::: details Kiểm tra khả năng tiếp cận của PDF từ dòng lệnh
Với PDF, `--export-report` còn liệt kê 32 mục kiểm tra khả năng tiếp cận. Kết quả là đạt, không đạt, không áp dụng hoặc cần người xem. Sáu mục luôn cần người xem: thứ tự đọc, độ tương phản màu, nhấp nháy, script, giới hạn thời gian và liên kết lặp lại.

Danh sách này không chứng tỏ rằng PDF đạt PDF/UA hay người dùng công nghệ hỗ trợ đọc được tệp. Hãy thử tệp bằng trình đọc màn hình. Tệp cần mật khẩu được ghi là chưa kiểm tra. Để kiểm tra một PDF bạn nhận được, thả tệp vào [Lolly Verify](/#/verify).
:::

::: details Chi phí từ bảng giá
Thẻ chi phí có thể tính giá một lệnh in từ **bảng giá**, tức danh sách giá JSON của nhà in. Ứng dụng không có nút để nạp bảng giá. Bảng giá đến từ danh mục của bản triển khai, hoặc từ một phần mở rộng tùy chọn mà người tự lưu trữ bật lên. Không có bảng giá thì không hiện giá. Trên dòng lệnh, dùng `--rate-card=<file.json>`.

Mỗi dòng là đơn giá của nhà in nhân với một số lượng từ Lolly, như `4 plate × €35.00`. Phần tổng cho biết ai đưa ra đơn giá và ngày của bảng giá.

- Khi một dòng không có giá, thẻ **không hiện tổng**.
- Khi một số lượng là mức tối đa, tạm tính ghi **tối đa**.
- Khi bảng giá hết hạn, bạn chỉ thấy số lượng cho đến khi nhấn **Vẫn dùng các mức giá này**.
- Khi bạn mở một **liên kết**, giá vẫn ẩn cho đến khi bạn yêu cầu trên thiết bị đó.

Thẻ này không nằm trong tệp và chỉ nhà in mới báo giá được.
:::

<!--i:eti-pen-->
## Tệp vẫn chỉnh sửa được ở nơi khác

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda và các công cụ khác xuất được PowerPoint, mỗi trang một slide. Đồng nghiệp có thể sửa văn bản, hình khối và lấy các ảnh ra.

![Bảng xuất với PowerPoint được chọn: một trang chiếu cho mỗi trang, văn bản và hình khối vẫn chỉnh sửa được](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Những gì vẫn sửa được trong PowerPoint
- **Văn bản** thành hộp văn bản có cùng phông, cỡ, màu, độ đậm và căn lề.
- **Logo và biểu tượng** là ảnh SVG. Trong PowerPoint, chọn **Convert to Shape** để sửa.
- **Hình ảnh** vẫn tách riêng ở độ phân giải đầy đủ. Ảnh đã cắt vẫn giữ phần bị ẩn. Bộ lọc hoặc kiểu hòa trộn trở thành một phần của ảnh.
- **Nền, đường viền và đường kẻ** thành hình khối. Hình tròn, hình elip và hình viên thuốc từ Lolly Design vẫn là hình khối.

Bố cục chỉ gần đúng. Bộ lọc hoặc mặt nạ phức tạp thành ảnh. Mọi slide lấy kích thước của trang đầu tiên.

Để đưa một bản trình chiếu vào Lolly, xem [Đổi thương hiệu cho bản trình chiếu](/info/rebrand.html) hoặc [Nhập một thiết kế](/info/design-import.html).
:::

::: details Penpot
Hầu hết công cụ xuất được SVG cũng xuất được tệp **Penpot** (`.penpot`). Trong Penpot, chọn một dự án và **Import**. Nếu bạn kết nối Penpot với Lolly, **Gửi tới Penpot** nhập tệp giúp bạn.

- Văn bản, hình khối, đường nét, gradient và ảnh vẫn sửa được.
- Màu hoặc phông từ hệ thống thiết kế là token được liên kết. Đổi token thì mọi hình dùng token đó cũng đổi.
- Cả thiết kế là một component trong bảng Assets.
- Hình minh họa phức tạp hoặc canvas động thành ảnh.

Mỗi khung từ Lolly Design thành một board. Màu, kiểu chữ và token của hệ thống thiết kế cũng được đưa vào. Để đưa một token đã đổi trở lại, nhập tệp trong [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument và InDesign
**Lolly Doc Studio** xuất **Word** (DOCX) và **OpenDocument** (ODT) với đoạn văn và tiêu đề sửa được. Tệp Word dùng phông chữ và màu chữ của hệ thống thiết kế, cùng khổ trang bạn chọn.

**Lolly Design** xuất **InDesign IDML (static subset)**: văn bản, hình chữ nhật, hình bầu dục và ảnh PNG hoặc JPEG, mỗi bảng vẽ là một spread. Trong InDesign, kiểm tra các liên kết ảnh, phông chữ và cách ngắt dòng. Hiệu ứng, hoạt ảnh, dòng văn bản ghép và hình không được hỗ trợ làm dừng việc xuất, và báo cáo liệt kê chúng. Với thiết kế đã hoàn thiện, hãy gửi PDF.
:::

::: details Dòng thời gian: dotLottie và Premiere
Từ dòng thời gian của Lolly Design, **dotLottie** tạo hoạt ảnh bạn sửa được trong các công cụ Lottie. [Hoạt ảnh Lottie](/info/sequence-editor.html#lottie-animations) liệt kê những gì tệp giữ lại. **Premiere XML + media** đóng gói các clip cùng tệp gốc cho Premiere. Xem [Trao đổi XML với Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (gói khóa học)
Bật **Đào tạo và khóa học** trong **Cài đặt → Tùy chọn bổ sung**. Sau đó chọn **Xuất khóa học** trong một công cụ, hoặc cho một thư mục hay phần đã chọn trong Dự án. Trong Lolly Design, chọn **SCORM (LMS)** và nhấn **Tải xuống**.

1. Kiểm tra nội dung và thứ tự.
2. Chọn trang tĩnh, video, âm thanh hoặc tệp tải xuống cho từng nguồn, rồi thêm nội dung bài học và mô tả.
3. Xem trước khóa học.
4. Chọn Website, SCORM 1.2, SCORM 2004 4th Edition hoặc đích xAPI thử nghiệm, rồi tải tệp ZIP xuống.

Người học phải xác nhận từng bài bắt buộc và chọn Finish. Gói không cần tài khoản Lolly. Đưa ZIP kiểu Website lên một máy chủ web, hoặc nhập nguyên ZIP dành cho LMS, rồi thử ở đó trước khi chia sẻ khóa học. [Xây dựng khóa học](/info/training-creators.html) có hướng dẫn đầy đủ.
:::

### DXF (tệp cắt)

Máy cắt laser, máy cắt decal và máy CNC đọc được DXF. Thiết kế Bản Đồ Đường Phố chỉ gồm các nét, nên mỗi con đường thành một đường cắt.

::: showcase
![Bản kết xuất Paris bằng Street Map với nét mực trên nền kem - hình nét thuần túy, nên mọi nét đều được giữ khi chuyển tới máy cắt](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris thành bảy đường cắt.
:::

::: details Tệp DXF không có những gì
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map và Wordmark xuất DXF theo định dạng AutoCAD R12, với đường viền tính bằng milimét. Văn bản thành đường viền. Mỗi màu thành màu gần nhất trong AutoCAD Color Index, thường quyết định thao tác của máy cắt.

Ảnh chụp hoặc vùng có bộ lọc không có đường cắt, nên bản xuất bỏ vùng đó và cảnh báo bạn. Hãy dùng SVG hoặc PDF để giữ ảnh. Văn bản không phông nào hỗ trợ, kể cả [phông dự phòng](/info/fallback-fonts.html), làm dừng việc xuất với thông báo trích đoạn văn bản đó.
:::

<!--i:eti-film-->
## Chuyển động và âm thanh

### Video

Chọn **MP4** hoặc **WebM**, rồi đặt **Thời lượng**. **Bắt đầu sau** chờ một lúc trước khi ghi, để phông chữ và hoạt ảnh ổn định.

![Các cài đặt thời gian cho bản xuất hoạt ảnh: Start after, Duration, Motion blur với Shutter angle và Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Với bản trình chiếu, mở menu Trình chiếu trong Lolly Design và chọn **Xuất trang chiếu thành video**.

::: details Chất lượng, codec, phụ đề và nhạc
- **Chất lượng** có Tệp nhỏ hơn, Cân bằng và Chất lượng tốt nhất. **Nâng cao** có **Codec**, **Tốc độ khung hình**, **Chế độ tốc độ** và **Bộ mã hóa**.
- **Nhòe chuyển động** (Tắt, Draft quality, Tiêu chuẩn hoặc Cao) làm nhòe chuyển động nhanh và khiến việc xuất chậm hơn. **Góc cửa trập** đặt mức độ.
- **Ghi trực tiếp** ghi bản xem trước trên màn hình theo thời gian thực, ở trình duyệt có hỗ trợ.
- **Phụ đề** thêm **Track nhúng**, hoặc **Tệp đi kèm .vtt + .srt** bên cạnh video.
- **Track âm thanh** thêm nhạc lặp lại hoặc dừng cùng clip, có mờ dần và mức âm lượng. **Duck to** giảm nhạc khi clip có tiếng.
- **Trang chiếu** phát theo thời gian riêng của từng trang, hoặc theo **Thời lượng** khi trang không có. Hiệu ứng chuyển trang được phát dưới dạng hòa tan.

Khi trình duyệt không tạo được MP4 hoặc WebM, liên kết yêu cầu một loại sẽ cho bạn loại kia. Khi một bản ghi dài bị mất khung hình hoặc thời lượng, bảng xuất cho biết thay đổi. Trong liên kết, dùng `vq`, `codec`, `fps`, `seconds` và `wait` ([Tham số URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Hoạt ảnh phát trong trình duyệt
**HTML** từ một tài liệu Lolly Design có thời gian, hoặc từ Snippet, là một tệp có nút phát, tua và âm thanh. Phông chữ, ảnh và âm thanh nằm bên trong, nên tệp phát được khi ngoại tuyến. Phim có nhiều cảnh còn có menu. Chuỗi cảnh có clip video, Lottie hoặc 3D chưa xuất được thành HTML, nên hãy xuất video.
:::

::: details Ảnh tĩnh từ một bố cục có thời gian
Ảnh tĩnh từ dòng thời gian [Chuỗi cảnh](/info/sequence-editor.html) là khung hình tại đầu phát. Di chuyển đầu phát đến thời điểm bạn muốn, rồi xuất.

Để lấy nhiều ảnh tĩnh, đặt **Khung hình** bên cạnh kích thước, tối đa 64. Lolly chia chuỗi cảnh thành các phần bằng nhau và lấy khung ở giữa mỗi phần.

::: figure exporting-contact-sheet
Bốn khung hình từ một chuỗi cảnh.
:::

PNG, JPG, WebP và SVG nằm trong một tệp ZIP: `<name>-01.png`, `-02.png` và tiếp tục như vậy. PDF có một trang cho mỗi ảnh tĩnh. Trong liên kết, dùng [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Phụ đề cho truyền hình
Phụ đề cũng xuất được **TTML** và **SCC**, với cùng câu chữ và thời gian như tệp SRT và VTT.

- **TTML** là IMSC1.1 Text Profile với một vùng ở giữa phía dưới. Từng phụ đề không có màu, phông chữ hay vị trí riêng.
- **SCC** có phụ đề CEA-608 kiểu pop-on trên kênh 1, ở 29,97 khung hình mỗi giây với mã thời gian drop-frame. Mỗi phụ đề ngắt dòng ở 32 cột và có tối đa 15 hàng. Ký tự nằm ngoài các bộ CEA-608 làm dừng việc xuất và thông báo cho biết ký tự đó. Phụ đề không nạp kịp sẽ bắt đầu muộn vài khung hình.

Lolly không ghi phụ đề kiểu roll-up hoặc paint-on. SCC chưa được kiểm tra trong công cụ phát sóng hay trên bộ giải mã phần cứng, nên hãy thử một tệp trong hệ thống của bạn trước.
:::

### Ảnh động

Chọn **GIF** cho trò chuyện và email. Định dạng này phát được ở mọi nơi, nhưng ít màu. **APNG** và **WebP động** có đủ màu và độ trong suốt. Không loại nào có âm thanh.

### Âm thanh

Lolly Audiogram ghi giọng của bạn, hoặc nhận một clip bạn thêm vào, rồi lưu thành **MP3**, **WAV**, **M4A** hoặc **Opus**. Cắt một tệp WAV không nén mà không đổi âm lượng và không làm mờ dần thì các mẫu âm gốc được giữ nguyên.

<!--i:eti-copy-->
## Nhiều tệp cùng lúc

| Bạn có | Dùng |
|---|---|
| Một bảng, mỗi hàng là một tệp | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) tạo một ZIP gồm các tệp hoàn chỉnh |
| Công việc đã lưu trong Dự án | **Xuất bản phần đã chọn** hoặc **Kết xuất thư mục** |
| Một thay đổi cho nhiều thiết kế | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) mở chúng cạnh nhau |

::: details Công cụ có nhiều trang
Booklet, Print Sheet, Lolly Doc Studio và Lolly Markdown Slides xuất PNG, JPG, WebP và SVG thành mỗi trang một tệp, trong một ZIP. Print Sheet giữ cả tờ in cùng các dấu cắt ở mức DPI bạn đặt. Battlecards, trong thư mục nguồn mở `community`, biến mỗi hàng của bảng thành một trang trong cùng một PDF.
:::

<!--i:eti-palette-->
## Màu sắc và HDR

Tệp cho màn hình dùng sRGB, tệp in dùng CMYK. Thẻ **HDR** làm màu thương hiệu và chữ trắng sáng hơn trên màn hình HDR, còn vùng tối vẫn tối. Thẻ này mặc định tắt.

::: details HDR (màu sáng rực)
Thẻ này hiện cho PNG, JPG, AVIF, TIFF, MP4 và WebM. Thẻ có bốn thanh trượt: **White** (điểm sáng nhất, 400 đến 2000 nit), **Reach** (độ sáng lan vào các tông màu đến đâu), **Dark lift** (`0` giữ vùng tối vẫn tối) và **Focus** (độ đậm của màu).

Bạn thấy độ sáng này trong Preview, Quick Look và Safari trên thiết bị Apple, hoặc trong Chrome trên màn hình HDR. Trên màn hình SDR, tệp trông bình thường.

::: warning Nhiều nền tảng bỏ HDR
Nền tảng lưu lại một bản mới của tệp bạn tải lên có thể làm ảnh bị tối hoặc bạc màu. Hãy dùng HDR ở nơi bạn kiểm soát được màn hình hoặc trang web.
:::

Trong liên kết, dùng `hdr=1`, hoặc `hdr=1600-60-0-50` cho White, Reach, Dark lift và Focus. Trên [dòng lệnh](/info/cli.html), `--hdr=1` dùng được cho PNG và JPG. Để giữ bản gốc HDR trong khi chỉnh sửa, xem [Màu gam rộng và chỉnh sửa HDR](/info/hdr-editing.html). [Thêm về hdr](/info/url-parameters.html#more-on-hdr) liệt kê nội dung của từng tệp.
:::

::: details Hồ sơ màu
- **PNG và JPG:** sRGB, có hồ sơ được nhúng.
- **TIFF:** sRGB không nén.
- **Print PDF:** CMYK, tiêu chuẩn in nằm trong output intent.
- **Print TIFF:** pixel CMYK, tiêu chuẩn in nằm trong siêu dữ liệu và không có hồ sơ được nhúng.
- **SVG:** sRGB.
- **EMF và EPS:** RGB theo thiết bị. **EPS (CMYK)** là CMYK theo thiết bị.
- **DXF:** AutoCAD Color Index.

Cả hai định dạng TIFF đều cần máy tính vì trình duyệt trên điện thoại không hiển thị được TIFF.

SVG, EPS và DXF chuyển văn bản thành đường viền. EMF giữ văn bản sửa được trong Office và Google Slides, trừ khi bạn đánh dấu **Font đường viền**. Trong PDF vector, văn bản đã thành đường viền vẫn tìm và sao chép được. Trong liên kết, dùng [`_text`](/info/url-parameters.html#the-file) để chọn. [Màu trong engine](/info/colour-engine.html) giải thích cách Lolly xử lý màu.
:::

::: details PDF/X-4 và hồ sơ in của riêng bạn
Để có Print PDF tuân theo PDF/X-4, nạp một hồ sơ CMYK của bạn và chọn hàng **Embed** của hồ sơ đó trong thẻ **Hồ sơ**. Hồ sơ FOGRA39 có sẵn dùng để chuyển đổi màu nhưng không được nhúng, vì phiên bản của hồ sơ mới hơn mức PDF/X-4 chấp nhận. Hình RGB không chuyển đổi được, **Chi tiết con dấu** hoặc mật khẩu **Mạnh** cũng khiến tệp không thể khai báo PDF/X-4. [Khi nào Print PDF khai báo PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) có chi tiết.
:::

<!--i:eti-badge-check-->
## Những gì được ghi trong tệp

Lolly thêm các bản ghi về cách tệp được tạo ra. Mở **Tuyên bố nội dung** trong bảng xuất để xem và bỏ đánh dấu những mục bạn không muốn.

::: figure exporting-what-travels
Từng bản ghi, giá trị mặc định và tham số liên kết.
:::

::: details Chọn giấy phép cho thiết kế của bạn
**Giấy phép** bắt đầu ở *Không (giữ mọi quyền)*. Bạn có thể chọn CC0 1.0, Public Domain Mark 1.0 hoặc một giấy phép Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND hoặc BY-NC-ND). Tên và liên kết tới giấy phép được ghi vào siêu dữ liệu của tệp và Content Credential. Lolly không kiểm tra hay thực thi các điều khoản. Lựa chọn được lưu cùng tài liệu. Trong liên kết, dùng `licence=`. Công cụ Claim có ô giấy phép riêng.
:::

::: details Nguồn gốc và hình mờ
**Siêu dữ liệu.** Ở định dạng có các trường này, tệp ghi phần mềm, nguồn, tên công cụ và dòng ghi công của bạn. Không có gì được tải lên.

**Dấu DRAFT.** Công cụ thử nghiệm in một con dấu nhìn thấy được. Bỏ đánh dấu **Include DRAFT stamp** để không có con dấu.

**Lolly Imprint.** Hình mờ vô hình này mặc định bật trong PNG, JPG, JPEG XL, WebP, AVIF, TIFF và BMP, cùng các ảnh Lolly vẽ vào tệp PDF hoặc PowerPoint. Hình mờ không bao giờ được thêm vào ảnh của bạn. Hình mờ vẫn còn sau khi nén lại, nên [Lolly Verify](/#/verify) vẫn nhận ra bản sao. Đây chỉ là dấu hiệu, không chứng minh ảnh đến từ đâu, và không có dữ liệu cá nhân. Bỏ đánh dấu **Lolly Imprint**, hoặc dùng `imprint=0`. Chưa có phép đo về việc hình mờ còn lại trong AVIF được mã hóa lại hay không. [Imprint hoạt động thế nào](/info/what-verify-checks.html#the-lolly-imprint)

**Thông tin xác thực bền vững.** Hình mờ thứ hai này dùng định dạng TrustMark mà các công cụ khác đọc được. Mục này mặc định tắt vì phải tải một mô hình về một lần và làm mỗi lần xuất chậm hơn. Dùng được cho PNG, JPG, WebP, AVIF và TIFF trong ứng dụng web. Dùng `durable=1` trong liên kết.
:::

::: details Bản ghi hệ thống thiết kế
Tệp ghi lại hệ thống thiết kế, phiên bản đã xuất bản và [bảng phối màu](/info/colourways.html), như *Records: Acme · Colourway: Beach*. Thẻ **Hệ thống thiết kế** trong **Tuyên bố nội dung** cho thấy đúng câu chữ trước khi bạn xuất, còn Lolly Design liệt kê chúng dưới *Được nhúng vào bản xuất*. Bỏ đánh dấu thẻ để không ghi. Tên của hệ thống thiết kế có thể là tên khách hàng, nên hãy đọc câu chữ trước.

Phần mô tả cũng có bảng phối màu: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Lựa chọn sáng hay tối không được ghi lại.

[Lolly Verify](/#/verify) hiện bản ghi này là **Hệ thống thiết kế**. *Recreate with these settings* mở lại công cụ với cùng phiên bản và bảng phối màu. Nếu thiết bị này không có hệ thống thiết kế đó, công cụ mở với hệ thống bạn đang dùng.

Những lần chạy sau không có bản ghi: Lolly Batch, thư mục xuất từ Dự án và bộ sưu tập 3D, còn trong ứng dụng terminal là lô CSV, bản xuất từ Dự án và chế độ kết xuất mọi thứ. Hãy xuất từng tệp từ công cụ để ghi lại hệ thống thiết kế.

Trong liên kết, dùng `_madewith=0` để không ghi. Trên dòng lệnh, dùng `--no-madewith`. Với máy chủ MCP, dùng `madeWith: false`.
:::

::: details Kỹ năng thương hiệu, trang thương hiệu và công ty đối tác trong bản ghi
**Skill thương hiệu.** Khi agent liệt kê các [kỹ năng thương hiệu](/info/brand-skills.html) đã làm theo, bản ghi có từng kỹ năng kèm bản sửa đổi, như *Guided by: acme-brand 1.0*. Lolly không kiểm tra thiết kế theo kỹ năng. Danh sách chỉ đến từ tham số `brandSkills` của [máy chủ MCP](/info/mcp.html), nên thiết kế làm trong ứng dụng không có danh sách này. Nội dung của kỹ năng nội bộ không bao giờ được ghi lại. PDF hoặc JPEG từ máy chủ MCP chỉ giữ danh sách trong Content Credential, nên hãy truyền `c2pa` cho các tệp đó.

**Trang thương hiệu.** Bên xuất bản hệ thống thiết kế có thể thêm địa chỉ [trang thương hiệu](/info/brand-page.html#lead-back-from-your-files) vào bản ghi. Cài đặt này mặc định tắt, và hệ thống thiết kế được sao chép hoặc nhập vào cũng đến với cài đặt đã tắt. Hệ thống thiết kế được quản lý giữ địa chỉ mà người quản lý đã đặt.

**Công ty đối tác.** Thiết kế từ chương trình đối tác của Lolly Work ghi lại công ty, chương trình và bản sửa đổi thông tin công ty, như *Partner: Northwind IT (Resellers, EMEA)*, cùng bản sửa đổi của bộ kit đối tác. Bản ghi không có người, thông tin liên hệ, địa chỉ hay đơn vị tiền tệ. Xem [Bản ghi đối tác trong tệp](/info/manage/partner-programmes.html#the-partner-record-in-files).

Bỏ đánh dấu thẻ **Hệ thống thiết kế** để không ghi tất cả những mục này.
:::

::: details Mỗi định dạng giữ bản ghi hệ thống thiết kế ở đâu
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` và `brandPage` trong khẳng định `tools.lolly.export`.
- **PNG, JPEG, WebP và JXL:** cùng các giá trị đó dưới dạng thuộc tính `lolly:` trong gói XMP, thuộc không gian tên `https://lolly.tools/ns/export/1.0/`.
- **SVG:** cùng các thuộc tính `lolly:` trong khối `<metadata>`.
- **PDF:** từ khóa, như *Design system: Acme* và *Colourway: Beach*.

HTML, Markdown và CSS chỉ giữ bản ghi trong Content Credential. CSV, JSON, tệp lịch, EPS, EMF, DXF và BMP không giữ được bản ghi, nên thẻ này không hiện. PNG mà dòng lệnh vẽ không qua trình duyệt chỉ giữ bản ghi trong thông tin xác thực.
:::

::: details Content Credentials (C2PA)
Content Credential là bản ghi [C2PA](https://c2pa.org) có chữ ký về thứ đã tạo ra tệp và thời điểm tạo. Nếu tệp bị thay đổi sau đó, bản ghi hiện là đã hỏng. Thẻ **C2PA** được đánh dấu sẵn ở gần như mọi công cụ. Bỏ đánh dấu thẻ, hoặc dùng `c2pa=off` trong liên kết, để không có thông tin xác thực. Khi đó SVG cũng mất thông tin xác thực của mọi hình bên trong. Lolly ký ngay trên thiết bị của bạn và khóa không bao giờ rời thiết bị.

**Định dạng.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus và FLAC, cùng mỗi loại này khi nằm trong ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, các định dạng Office và những định dạng văn bản, dữ liệu khác không chứa được. Chỉ Lolly Verify đọc được thông tin xác thực trong tệp WebM, OGG và Opus. Các trình đọc khác cần giải nén SVGZ trước.

**Thông tin xác thực ghi lại những gì**

- Công cụ, ứng dụng, thời điểm và trình kết xuất nào đã vẽ trang Lolly Design.
- [Hệ thống thiết kế và bảng phối màu](#the-design-system-record).
- Các cài đặt của bạn. Lựa chọn trong menu, con số, công tắc và màu được ghi nguyên. Tiêu đề, tên, ghi chú, liên kết và ngày bạn gõ chỉ được ghi dưới dạng mã băm, nên không ai đọc được câu chữ trong tệp.
- Tên và email của bạn với tư cách tác giả, chỉ khi **Dùng thông tin của tôi để tạo** đang bật trong **Cài đặt → Tùy chọn → Thông tin của bạn**.
- Các ảnh trên trang có thông tin xác thực riêng, cùng mọi nguồn AI ghi trong đó. Với Darkroom, Filter và Lolly Asset Export, ảnh được ghi là bản gốc.
- [Các tác phẩm được ghi công](#source-credits), như emoji, và [các bản nhạc đã lưu](/info/generated-music.html#what-a-track-records) trong bản xuất video hoặc âm thanh. Người tạo bản nhạc chỉ được ghi khi **Dùng thông tin của tôi để tạo** đang bật.
- Với clip cắt từ [một bản ghi](/info/batch.html#start-from-a-recording): tên tệp và mã băm của bản ghi, điểm đầu và điểm cuối của đoạn cắt. Lời nói, người nói và thư mục không được ghi.
- [Phê duyệt](/info/work-approvals.html#review-an-exported-file) từ Lolly Work, khi có ghi nhận: id, ngày và mã băm của tệp đã duyệt. Không có tên, email hay nhận xét.
- Với tệp tạo từ một [mục đích](/info/visual-intent.html#what-goes-in-the-file): mục đích, công cụ và ngôn ngữ. Câu lệnh được ghi dưới dạng mã băm, trừ khi người hoặc agent chạy kết xuất yêu cầu ghi lại câu chữ.

**Người khác thấy gì.** Ứng dụng Adobe, `c2patool` và contentcredentials.org/verify đọc được thông tin xác thực. Chúng hiện người ký là *unverified* (chưa xác minh) vì khóa được tạo trên thiết bị của bạn. Để ký bằng [danh tính đã xác minh](/info/content-credentials-identity.html), hãy đăng ký trong **Cài đặt → Tùy chọn → Content Credentials**.

Để kiểm tra một tệp, thả tệp vào [Lolly Verify](/#/verify) hoặc chạy `lolly validate <file>`. PDF có mật khẩu không thể có thông tin xác thực. Các tiện ích thay đổi tệp của chính bạn không thêm thông tin xác thực.
:::

::: details Ghi công nguồn
Khi thiết kế dùng tác phẩm của người khác, như một bộ emoji, thông tin xác thực ghi lại tác phẩm, người tạo, giấy phép và những gì đã thay đổi. Hàng **Ghi công nguồn** trong **Tuyên bố nội dung** cho biết từng nguồn yêu cầu gì trước khi bạn tải xuống. Sau khi tải xuống, Lolly đọc lại tệp để xác nhận các ghi công. Khi giấy phép cho bạn lựa chọn, một thẻ hiện các phương án. Lolly không bao giờ chặn việc tải xuống. Trong công cụ vẽ thành một SVG duy nhất, emoji lấy từ thiết bị của bạn và không có ghi công. [Quyền sáng tạo và ghi công](/info/creative-rights.html) liệt kê các giấy phép.
:::

<!--i:eti-lock-->
## Bảo vệ bằng mật khẩu

Với PDF hoặc ZIP, mở **Mật khẩu** trong **Tuyên bố nội dung** và gõ mật khẩu. Với tệp bảo mật, chọn **Strong: Encrypted AES-256**. **Weak: Simple Password** chỉ ngăn việc mở tệp tình cờ.

::: details Mỗi kiểu khóa bảo vệ những gì
- **PDF kiểu Weak:** RC4 40 bit, cho PDF RGB không có dấu in hay lề xén. Mật khẩu phải là ASCII thuần và chỉ 32 ký tự đầu có tác dụng.
- **PDF kiểu Strong:** AES-256 (PDF 2.0), cho mọi PDF, kể cả Print PDF và PDF trong ZIP của Batch. Print PDF giữ nguyên CMYK, dấu in và output intent, nhưng không thể khai báo PDF/X-4.
- **ZIP:** bản xuất ZIP, thư mục từ Dự án hoặc một lô. Mật khẩu khóa mọi tệp bên trong, bằng ZipCrypto (Weak) hoặc AES-256 (Strong). PDF bên trong cũng được khóa bằng AES-256.

Để trống mật khẩu nghĩa là không khóa. Lolly không bao giờ ghi mật khẩu đã gõ vào liên kết. Liên kết có `?password=` dùng được một lần, rồi Lolly xóa mật khẩu khỏi địa chỉ ([thêm về password](/info/url-parameters.html#more-on-password)).

Để đặt mật khẩu cho liên kết chia sẻ, xem [Chia sẻ một liên kết](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Sao chép, chia sẻ hoặc gửi

- <!--i:photos--> **Sao chép** đưa tệp vào bộ nhớ tạm. Khi trình duyệt không sao chép được ảnh, Lolly tải tệp xuống.
- <!--i:folder--> **Keep editable** lưu thiết kế vào Dự án để bạn sửa sau.
- <!--i:link--> **Chia sẻ** tạo [một liên kết hoặc tệp .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Gửi tới** đưa tệp vào một dịch vụ bạn đã kết nối, như Google Drive.
- <!--i:layers--> **More ways to save and reuse** có **Save to Projects folder…**, **Save output to Assets** và **Make many versions**.

::: details Liên kết chia sẻ từ Google Drive, Nextcloud, S3, Dropbox và OneDrive
Sau khi bạn gửi tệp, **Tạo liên kết chia sẻ** tạo một liên kết trong dịch vụ đó mà không tải lên lần nữa. **Chia sẻ qua đám mây của bạn**, trong hộp thoại Chia sẻ, gửi tệp `.lolly` và tạo liên kết cùng lúc. Bảng này cho biết ai mở được liên kết và khi nào liên kết hết hạn.

Để ngừng chia sẻ, mở **Liên kết bạn đã chia sẻ** trong hộp thoại Chia sẻ. Liên kết Nextcloud có thể có mật khẩu và ngày hết hạn. Liên kết S3 có hiệu lực từ 1 đến 7 ngày và bạn không dừng sớm được. Lolly không giữ bản sao của tệp hay thông tin đăng nhập của bạn trên máy chủ. [Quyền riêng tư](/info/privacy.html#every-network-request-the-app-can-make) liệt kê những gì từng dịch vụ nhận được.
:::

::: details Phê duyệt và phân phối với Lolly Work (tùy chọn)
[Tổ chức dùng Lolly Work](/info/organisation.html) có thể chọn định dạng và cài đặt mà thành viên thấy. Khi một tệp cần phê duyệt, **Yêu cầu phê duyệt** thay cho **Tải xuống**.

Lolly Work cũng có thể phân phối tệp tới S3, WebDAV và các đích HTTP, với các bước phê duyệt, biên nhận và bản ghi kiểm toán. Cách phân phối này gửi tệp tới dịch vụ của tổ chức. Tệp tải xuống thông thường ở lại trên thiết bị của bạn. Đơn vị vận hành có thể đọc [hướng dẫn phân phối](/info/work-delivery.html) và [Chạy hàng loạt và tự động hóa bằng CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Id định dạng cho liên kết và CLI
Trong liên kết, dùng `format=png`. Trên [dòng lệnh](/info/cli.html), dùng `--export=png`. [Liên kết làm việc khi mở](/info/url-export.html#every-format-value) liệt kê mọi giá trị. Dòng lệnh còn nhận `svgz`, `wmf`, `bmp`, `aac`, `ogg` và `flac`, còn các định dạng gói `rpm` và `tar.gz` đặt tệp vào một gói Linux.
:::
