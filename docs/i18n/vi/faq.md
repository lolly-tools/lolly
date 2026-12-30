# Hỏi & đáp

Các câu hỏi thường gặp, được kết xuất thành các mục đóng mở trên `/info/start/faq.html`.

**Cách bảo trì:** mỗi đề mục `##` bên dưới là một câu hỏi. Mọi thứ dưới đề mục,
cho đến `##` tiếp theo, là câu trả lời. Câu trả lời dùng Markdown gọn nhẹ của trang web:
ngăn cách các đoạn bằng một dòng trống. Thêm, xóa hoặc đổi thứ tự câu hỏi ở đây rồi
chạy lại `pnpm run build:info` (hoặc `pnpm run dev:web`).
Quá trình dựng bỏ qua mọi thứ phía trên `##` đầu tiên (tiêu đề này và các ghi chú này).

Thứ tự dành cho người mới: điều kiện ngầm trước, rồi đến các tệp của bạn, rồi cách tải
và chạy Lolly, rồi các tổ chức, rồi cách nó được tạo ra. Điểm neo của mỗi câu hỏi
được tạo từ câu hỏi tiếng Anh ở cùng vị trí, nên bản dịch giữ nguyên
thứ tự tiếng Anh.

## Vì sao miễn phí? Có điều kiện ngầm gì không?

**Chúng tôi xây dựng Lolly cho chính mình.** SUSE cần hàng nghìn tệp đúng thương hiệu, được tạo mà không giao bất cứ thứ gì cho dịch vụ bên ngoài. Vì vậy chúng tôi xây dựng công cụ làm tất cả trên thiết bị và phát hành dưới dạng mã nguồn mở, như mọi thứ khác chúng tôi tạo ra. Chúng tôi tiếp tục bảo trì vì dùng nó mỗi ngày. **Không có ràng buộc:** mọi thứ ở đây đều hoạt động dù có chúng tôi hay không.

Mọi phiên bản đã phát hành đều giữ giấy phép nguồn mở, nên không ai có thể lấy lại bản bạn đang dùng.

## SUSE đang giữ kín bao nhiêu? (hay khi nào sẽ trở mặt)

Engine, các ứng dụng, lược đồ và công cụ phổ thông đều là nguồn mở. SUSE giữ riêng nhãn hiệu, các công cụ mang thương hiệu của mình và phần kết nối Lolly với hệ thống CNTT nội bộ của SUSE.

Năm 2023, khi một công ty khác đóng mã nguồn bản Linux doanh nghiệp của họ, SUSE đã đồng sáng lập [OpenELA](https://openela.org) để giữ cho mã đó tiếp tục mở.

## Vì sao đặt tên "Lolly Tools"?

Ở Úc, New Zealand và Anh, “lolly” nghĩa là kẹo. Công cụ chờ đến khi bạn cầm lên, và Lolly không chạy hay theo dõi bạn khi bạn không dùng.

## Vì sao mọi thứ đều màu xanh lá?

lolly.tools mở ra với [Lolly Demo](/info/lolly-demo.html), một hệ thống thiết kế mẫu lấy xanh lá làm màu chủ đạo. Hãy chọn [bảng phối màu](/info/colourways.html) khác, hoặc chuyển sang hệ thống thiết kế của bạn trong [Cài đặt → Hệ thống thiết kế](/#/settings?focus=design-systems-section).

## Tôi có thể dùng thương hiệu riêng không?

Có. **Lolly Design System Setup** (`#/start`) dựng hệ thống thiết kế từ một màu, một tệp token thiết kế hoặc một thiết kế hoàn chỉnh. Từ đó mọi công cụ dùng hệ thống này. [Đưa thương hiệu của bạn vào](/info/quickstart.html#put-your-brand-in) có các bước.

Hệ thống thiết kế do tổ chức của bạn cung cấp có biểu tượng khóa và chỉ đọc. Hãy tạo bản sao chỉnh sửa được để thay đổi.

## Thứ tôi làm hôm qua ở đâu?

- **Bạn đã nhấn Lưu hoặc Lưu thành:** mở **Dự án** trên màn hình chính, trong cùng trình duyệt hoặc ứng dụng.
- **Bạn chỉ nhấn Tải xuống:** tìm trong thư mục tải xuống, rồi trong **Tài sản**.

[Tìm và khôi phục công việc của bạn](/info/find-your-work.html) trình bày mọi trường hợp.

## Tôi đã đóng thẻ. Công việc có mất không?

Công việc đã lưu nằm trong **Dự án**. Một số công cụ [lưu khi bạn làm việc](/info/find-your-work.html#which-tools-save-as-you-work), và công việc chưa lưu của các công cụ đó cũng nằm trong **Dự án**. Ở các công cụ khác, công việc chưa lưu sẽ mất khi bạn đóng thẻ, vì vậy hãy nhấn **Lưu thành** trước.

## Tôi đổi ngôn ngữ thế nào?

Mở menu ở góc trên của màn hình chính và chọn **Ngôn ngữ**. Lolly có 27 ngôn ngữ. Các hướng dẫn này có nút ngôn ngữ riêng bên cạnh ô tìm kiếm.

## Tôi xóa nền của ảnh thế nào?

Thêm ảnh vào **Tài sản**, mở ảnh và chọn **Xóa nền…**. Lolly lưu một bản sao đã tách nền, còn ảnh ở lại trên thiết bị. Với nền trơn, chọn **Khóa màu**. Cách này không cần tải gì.

## Tôi có thể chia sẻ công việc dưới dạng tệp thay vì liên kết không?

Có. Chọn tệp **.lolly** trong hộp thoại Chia sẻ khi thiết kế có ảnh của bạn hoặc nhiều chữ. Một tệp chứa thiết kế, các ảnh và cả công cụ nếu bạn chọn.

Tên của bạn chỉ được đưa vào nếu hồ sơ cho phép. Tác phẩm có giấy phép riêng không đi kèm, trừ khi bạn tự đưa vào. [Chia sẻ công việc của bạn](/info/using.html#sharing-your-work) giải thích từng lựa chọn.

## Thông tin hồ sơ của tôi dùng để làm gì?

Thông tin đó điền vào các công cụ cần dùng đến, như tên trên thẻ tên. Thông tin ở lại trên thiết bị và không có trong tệp của bạn trừ khi bạn bật tùy chọn đó. [Quyền riêng tư](/info/privacy.html) liệt kê những gì Sync và Lolly Work gửi đi.

## Làm sao để có ứng dụng cho điện thoại hoặc máy tính?

[Lolly trên thiết bị của bạn](/info/install.html) có hướng dẫn và bản tải cho từng điện thoại, máy tính bảng và máy tính.

Tổ chức của bạn cũng có thể tự dựng bản ứng dụng riêng: xem [Hướng dẫn build](/info/build-guide.html).

## Lolly báo cần WebGPU. Tôi có thể làm gì?

Lolly vẽ bằng WebGPU, một tính năng đồ họa của các trình duyệt hiện nay. Hãy thử lần lượt:

1. Cập nhật trình duyệt.
2. Bật tăng tốc đồ họa hoặc phần cứng trong cài đặt trình duyệt, rồi khởi động lại trình duyệt.
3. Dùng [trình duyệt đã được thử](/info/supported-environments.html).
4. Trên Mac, iPhone hoặc iPad, hãy [cài ứng dụng](/info/install.html).

## Lolly có thể chỉnh sửa và kết xuất tệp Figma, Penpot, Illustrator hoặc InDesign của tôi không?

Có. Trong **Lolly Design**, chọn **Nhập thiết kế** rồi chọn tệp: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** hoặc **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, tài liệu Affinity hoặc **bất kỳ SVG nào**. Bạn không cần tài khoản, plugin hay giấy phép của ứng dụng thiết kế.

Văn bản vẫn chỉnh sửa được và hình ảnh được thêm vào thư viện của bạn. [Nhập một thiết kế](/info/design-import.html) liệt kê những gì được chuyển vào từ từng ứng dụng.

## Hai người có thể cùng làm một thiết kế mà không có internet không?

Có, khi ở cùng mạng, kể cả điểm phát sóng của điện thoại. Một người chia sẻ lời mời bằng liên kết, mã QR hoặc mã ngắn, và người kia chấp nhận. Nếu mọi người ở các mạng khác nhau, hãy dùng Lolly Work. Xem [Làm việc cùng nhau](/info/collaborate.html).

## Làm sao để bật hoặc tắt một tính năng?

Mở [Cài đặt → Tùy chọn bổ sung](/#/settings?focus=feature-flags-section) và dùng các công tắc. Tổ chức của bạn có thể đặt sẵn một số tính năng, và những tính năng đó có nhãn.

## Tiện ích khác công cụ ở điểm nào?

Công cụ tạo ra thứ mới. Tiện ích làm một việc trên tệp bạn đã có, như nén PDF, chuyển đổi ảnh hoặc xóa dữ liệu ẩn. Tệp ở lại trên thiết bị của bạn, nên hợp đồng hay ảnh gia đình không bị gửi tới một trang web xa lạ. [Xem các tiện ích](/info/utilities.html).

![Thẻ Tiện ích, với các ô công cụ Lolly Compare, Lolly Convert, Chuẩn bị để chia sẻ và Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Tổ chức của chúng tôi có thể dùng SSO, dự án chung và phê duyệt không?

Có, với **Lolly Work**, máy chủ nguồn mở do tổ chức của bạn vận hành. Máy chủ này thêm đăng nhập một lần, dự án và tài nguyên dùng chung, phê duyệt và nhật ký kiểm toán.

Nếu tổ chức của bạn đã có Lolly Work, hãy đọc [Dùng Lolly tại tổ chức của bạn](/info/organisation.html). Để thiết lập máy chủ, hãy bắt đầu với [Triển khai Lolly Work](/info/work-deployment.html).

## Tôi có thể gặp những trở ngại gì khi áp dụng Lolly?

Thay đổi cách một nhóm làm việc mất nhiều thời gian hơn việc cài đặt. Cần có người thiết lập hệ thống thiết kế và những mẫu đầu tiên. Hãy bắt đầu với một thiết kế nhóm bạn hay làm, rồi so sánh bản cũ với bản mới.

[Áp dụng và quản trị](/info/adoption-governance.html) trình bày về vai trò, giai đoạn thử nghiệm và những gì cần đo.

## Lolly có được "lập trình theo cảm hứng" không?

Con người và mô hình AI đã cùng xây dựng Lolly. Một người đã thiết kế kiến trúc, duyệt mã và chỉ đạo phần mỹ thuật. Nhiều mô hình từ các công ty khác nhau đã hỗ trợ viết mã, nghiên cứu và, ở nhiều chỗ, cả nội dung.

Một cảnh báo bảo mật mức cao hoặc nghiêm trọng trong các thành phần phụ thuộc của Lolly sẽ chặn bản phát hành. Mỗi ngoại lệ cần được phê duyệt và có lý do bằng văn bản. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) liệt kê các ngoại lệ hiện tại và giải thích cách báo cáo lỗ hổng.

Bản dựng cũng từ chối những câu chữ nghe như máy viết trong chú thích mã, trong ứng dụng và trong tài liệu này, để văn bản luôn đơn giản. Một tác dụng phụ là công cụ phát hiện có thể khó nhận ra hơn phần nào do mô hình viết. Đó không phải là chủ ý của chúng tôi.

**Công bố về AI tạo sinh:**

- **Mã do LLM viết:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (danh sách này có thể mở rộng)
- **Tìm hiểu bằng LLM:** Gemini 3.1, Fable, Codex Astra
- **Tài liệu:** Sonnet 5
- **Thư viện mã nguồn mở:** Các tác giả tương ứng, được ghi trong SBOM, chú thích và phần đầu tệp

Danh sách này không bao gồm các mô hình được đóng gói sẵn trong Lolly.

**Đóng góp của con người:**
- **Lên ý tưởng, đánh giá và phản hồi:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Cộng đồng Penpot, Tim Hildred (danh sách chưa đầy đủ)
- **Kiến trúc, chỉ đạo nghệ thuật & dọn nội dung rác:** Andy Fitzsimon

## Các công cụ mang thương hiệu SUSE đi đâu rồi?

Các công cụ đó nằm trong một kho riêng tư vì chứa nhãn hiệu của SUSE. Bản Lolly công khai có các công cụ phổ thông và một hệ thống thiết kế trống để bạn tự điền.

## Logo Lolly đó có vị gì?

Vị chanh xanh, bạc hà hoặc táo, tùy bạn hỏi ai.

## Lolly hiểu chủ quyền nội dung là gì?

Bạn kiểm soát cách nội dung của mình được tạo, lưu trữ và di chuyển, cũng như những hệ thống mà nội dung đi qua. [Chủ quyền nội dung](/info/content-sovereignty.html) giải thích từng quyền kiểm soát và giới hạn.

## Chúng tôi có thể giữ DAM hiện có không?

Có. Một DAM được hỗ trợ có thể tiếp tục là nguồn dữ liệu chính thức trong khi Lolly Work kết nối các tài nguyên đã chọn với công cụ Lolly. Quyền truy cập nguồn, các chỉnh sửa được phép, quyền sử dụng và việc phê duyệt đầu ra hoàn chỉnh là những quyết định riêng biệt. [Dùng Lolly với DAM hiện có](/info/use-with-dam.html) giải thích cách bố trí này và [Trải nghiệm Brandfolder của SUSE](/info/suse-brandfolder.html) ghi lại việc sử dụng thành công trong quá trình triển khai.
