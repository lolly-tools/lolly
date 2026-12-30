# Lolly Batch và Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** tạo nhiều phiên bản của một thiết kế, như mỗi thành phố một poster. **Lolly Multi-edit** thực hiện một thay đổi, như một ngày mới, trên nhiều thiết kế đã lưu.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Tạo nhiều phiên bản của một thiết kế

::: steps
- <!--i:eti-image--> **Chọn một thiết kế.** Trong bảng xuất của công cụ, nhấn **Make many versions**, hoặc mở [Lolly Batch](/#/batch) và chọn một mẫu.
- <!--i:eti-table--> **Điền các hàng.** Gõ, dán ô từ bảng tính hoặc nhấn **Nhập CSV**.
- <!--i:eti-eye--> **Xem thử một hàng.** Nhấn biểu tượng con mắt bên cạnh mẫu của hàng.
- <!--i:eti-download--> **Nhấn Kết xuất.** Mọi hàng được tải xuống trong một tệp `.zip`.
:::

![Bảng Batch với bốn chứng nhận, mỗi hàng một tên](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Với một chiến dịch trải trên nhiều kênh, kích thước và ngôn ngữ, hãy dùng [Content Matrix và Campaign Factory](/info/content-factory.html).

::: details Điền hàng từ Excel, Google Sheets hoặc Airtable
- **Dán** một khối ô, hoặc nhập tệp `.csv` hay `.xlsx`. Việc nhập sẽ thêm hàng hoặc thay cả loạt.
- **Kết nối một bảng** bằng **Thêm thao tác**, rồi **Connect sheet**, cho Google Sheets, Airtable hoặc một sổ tính.
- **Cột**, bên dưới lưới, hiện thêm đầu vào. Nút **Tô màu** của một cột điền giá trị cho cả cột, còn **Design token** ở đó liên kết một màu hoặc kích thước với token ([Liên kết nhiều tài liệu cùng lúc](/info/token-workflows.html#link-many-documents-at-once)).
- Nếu bạn dán vào ô có cài đặt xuất, Lolly hỏi mỗi cột điền vào đầu vào nào.
:::

::: details Đặt tên tệp, định dạng và kích thước
**Cài đặt xuất**, bên cạnh **Kết xuất**, có tên tệp ZIP, định dạng mặc định, đơn vị và DPI. Tại đó bạn cũng có thể xuất các hàng thành CSV, hoặc gửi chúng tới một tờ in.

Mở **Cột** để đặt chiều rộng, chiều cao, đơn vị và DPI riêng cho từng hàng. Hàng có định dạng, kích thước hoặc tên tệp riêng sẽ không dùng giá trị mặc định.
:::

::: details Chọn hàng và ô
- **Hàng.** Đánh dấu một hàng, hoặc giữ Shift rồi nhấp ô đánh dấu thứ hai để chọn một dải. Ô đánh dấu trên cùng chọn cả trang, còn **Chọn cả N dòng** thêm các trang khác. Sau đó dùng **Apply to selected**, **Sửa đầu vào…**, **trùng lặp**, **Xóa**, **Xuất CSV đã chọn** hoặc **In các dòng đã chọn**. **Hoàn tác xóa** đưa các hàng vừa xóa trở lại.
- **Ô.** Kéo, giữ Shift rồi nhấp hoặc dùng Shift+phím mũi tên. **Sao chép ô** (Ctrl+C hoặc Command+C) sao chép chúng để dán vào bảng tính. Một giá trị được dán vào sẽ điền cho mọi ô đã chọn.
- **Phím.** Enter chỉnh sửa một ô. Shift+phím cách chọn hàng chứa ô đó. Ctrl+A hoặc Command+A chọn mọi ô trên mọi trang, hoặc mọi hàng nếu đang ở ô đánh dấu. Escape bỏ chọn.
:::

::: details Lưu cả loạt, hoặc mở thư mục thành các hàng
**Phiên** lưu mọi hàng của lưới thành một loạt trong Dự án. **Folders…**, trong cùng menu, mở một thư mục Dự án với mỗi thiết kế đã lưu là một hàng.
:::

::: details Dùng lại các cài đặt cũ
Sau khi tải xuống, **Make another** trong bảng xuất có hai lựa chọn. **Same settings with a different file** giữ nguyên cài đặt đầu ra. **A different use for this piece** mở thiết kế trong Batch để đổi kích thước hoặc định dạng.

Để lưu một bộ cài đặt trong Batch, chọn các hàng và mở **Thêm thao tác → Saved setups**, hoặc nhấn **Alt+Shift+R**. Bộ cài đặt có phiên bản mẫu, định dạng, kích thước, đơn vị, DPI và những cài đặt bạn đánh dấu, không kèm nội dung. **Pin** giữ tối đa mười bộ bên cạnh mười bộ gần nhất.

**Apply to selected** cho xem tên tệp, kích thước và bản mẫu trước khi bạn kết xuất. Nếu một hàng lỗi, **Thử lại** kết xuất lại bản ban đầu. Để dùng bản đã sửa, hãy sửa hàng rồi chọn **Review corrected row**.
:::

::: details Batch hay Kết xuất thư mục
Để kết xuất lại các thiết kế đã lưu mà không cần lưới, chọn chúng trong Dự án rồi chọn **Xuất bản phần đã chọn**, hoặc chọn **Kết xuất thư mục** ([Tìm thứ bạn đã lưu](/info/find-your-work.html#find-something-you-saved)).
:::

### Bắt đầu từ một bản ghi

Biến một bài nói hoặc cuộc phỏng vấn thành thẻ trích dẫn và audiogram.

1. Chọn **Thêm thao tác**, rồi **Start from a recording**, và chọn tệp âm thanh hoặc video.
2. **Phát** từng đoạn và đánh dấu những đoạn muốn giữ.
3. Chọn **Quotes**, **Audiograms** hoặc cả hai, rồi **Thêm**. Mỗi đoạn trở thành một hàng.

Hãy kiểm tra tên và con số vì nhận dạng giọng nói có thể nghe nhầm.

::: details Kích thước tệp, mô hình giọng nói và Content Credentials
Lolly tìm các đoạn ngay trên thiết bị. Lần chạy đầu tiên tải mô hình giọng nói xuống. Tệp tối đa 250 MB dùng được. Các mũi tên trên một đoạn dời điểm đầu và điểm cuối từng từ một.

Hàng Trích dẫn để trống tên người nói cho bạn điền. Hàng Audiogram có phụ đề và được kết xuất thành MP4, còn đoạn âm thanh được lưu vào tài sản của bạn.

Khi **Content Credentials** được đánh dấu, mỗi đoạn và audiogram [ghi lại bản ghi mà nó được lấy ra](/info/exporting.html#content-credentials-c2pa). Trong terminal, dùng [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourway và chủ đề cho từng hàng

Đặt bảng phối màu, hoặc chế độ sáng và tối, cho từng hàng trong cột `_themes` của CSV. Ví dụ: `{"":"dark","colourway":"beach"}`. Lưới chưa có điều khiển cho việc này. Hàng lấy từ một thiết kế đã lưu giữ các lựa chọn đã lưu cùng thiết kế đó.

::: details Ô trống, lỗi và terminal
Ô trống hoặc `{}` dùng giá trị mặc định của hệ thống thiết kế. Ô mà Lolly không đọc được sẽ được liệt kê là có vấn đề và hàng đó dùng giá trị mặc định.

Trong terminal, `lolly batch rows.csv --document=card.json` đọc cùng cột đó.

- Cột `theme` nhận một tên, như `beach` hoặc `dark`. Tên không có trong hệ thống thiết kế sẽ dừng cả loạt trước khi ghi bất kỳ tệp nào.
- `--theme=<name>` hoặc `--_themes=<json>` áp dụng cho mọi hàng. Ô riêng của hàng được dùng trước.
- `--export=<format>` hoặc `--format=<format>` đặt định dạng cho mọi hàng. Ô `format` riêng của hàng được dùng trước.
- `--themes` không dùng được với xử lý hàng loạt vì tùy chọn này ghi một tệp cho mỗi chủ đề.
:::

### Một ngôn ngữ cho mỗi hàng

Công cụ có lời văn riêng, như Chứng chỉ, có thể có cột `language` với mã như `de`, `ja` hoặc `ar`. Khi đó lời văn và ngày tháng dùng ngôn ngữ ấy. Tiếng Ả Rập và tiếng Urdu đọc từ phải sang trái. Ô trống dùng ngôn ngữ của ứng dụng, còn ngôn ngữ chưa có bản dịch sẽ in bằng tiếng Anh.

### Dịch các hàng

1. Đánh dấu các hàng và nhấn **Translate**.
2. Chọn ngôn ngữ. Mỗi hàng có một bản sao cho từng ngôn ngữ.
3. Mở **Exceptions**. Sửa bản nháp trong bảng, hoặc nhấn **Accept**.

Chrome và Edge trên máy tính viết bản nháp ngay trên thiết bị và văn bản của bạn không được gửi đi đâu. Trong các trình duyệt khác, bản sao giữ nguyên văn bản gốc để người dịch làm tiếp.

::: details Phần nào được dịch và làm việc với người dịch
Lần đầu dùng một ngôn ngữ, trình duyệt tải ngôn ngữ đó xuống.

Liên kết, `{{placeholders}}`, tên trong các trường tên của hàng và các tên trong phòng **Writing** của hệ thống thiết kế được giữ nguyên. Bảng nằm trong một hàng, cùng các lớp Thiết kế không có trường được đặt tên, giữ văn bản gốc.

**Exceptions** liệt kê bản nháp chưa ai chấp nhận, con số bị thay đổi, chữ bị cắt hoặc quá nhỏ. Danh sách này không phát hiện chữ che lên thứ khác, nên hãy xem cả bản xem trước.

Để giao cho người dịch, nhấn **Translate** lần nữa và chọn **Xuất**. Họ điền vào cột bản dịch của CSV, rồi **Nhập** đưa văn bản vào đúng các hàng.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Cùng chỉnh sửa nhiều thiết kế đã lưu

1. Trong **Dự án**, chọn từ hai đến tám thiết kế đã lưu rồi chọn **Chỉnh sửa cùng nhau**. Trong Batch, chọn các hàng rồi chọn **Edit side by side**.
2. Thay đổi một đầu vào trong **Dùng chung**. Mọi thiết kế có đầu vào đó đều thay đổi.
3. Nhấp vào một thẻ để chỉ sửa thiết kế đó.
4. Nhấn **Lưu tất cả**, hoặc **Tải xuống tất cả** để nhận một tệp `.zip`.

Mỗi thẻ giữ bảng phối màu và chế độ sáng hoặc tối của riêng mình.

::: details Đầu vào dùng chung, từng thiết kế và thao tác bàn phím
- **Dùng chung** có những đầu vào xuất hiện ở hai thiết kế trở lên. Hai thiết kế từ cùng một công cụ dùng chung mọi đầu vào.
- Mỗi thiết kế có một thẻ gập riêng với các đầu vào còn lại, định dạng, kích thước và **Tải xuống**.
- Nhấp vào chữ, giá hoặc logo trên một thiết kế để đến đầu vào tương ứng. **Alt+Click** đến cùng đầu vào đó trong **Dùng chung**.
- **Alt+ArrowUp** và **Alt+ArrowDown** chuyển đến cùng trường trên thiết kế trước hoặc sau.
- **Lọc mục nhập…** thu gọn mọi thẻ cùng lúc. **Hành động đầu vào**, trong **Dùng chung**, liên kết một token thiết kế trong mọi thiết kế.
- **Trang** lần lượt qua các trang của thiết kế nhiều trang. **Play / Pause** và dòng thời gian chạy mọi video cùng lúc.
:::

::: details Giới hạn
- Lolly Multi-edit mở tối đa tám thiết kế. Nếu có nhiều hơn, chọn **Chỉnh sửa dưới dạng bảng tính** trong Dự án để mở chúng thành các hàng trong Batch.
- Liên kết `#/multi` chỉ dùng được trên thiết bị của bạn. Bạn không thể chia sẻ liên kết này.
- Thư mục không mở trong Multi-edit. Thanh tìm kiếm không bao gồm Multi-edit.
:::

<!--i:eti-map-pin-->
## Tiếp theo nên xem gì

- [Xuất tệp](/info/exporting.html)
- [Mẫu](/info/templates.html)
- [Tìm và khôi phục công việc của bạn](/info/find-your-work.html)
