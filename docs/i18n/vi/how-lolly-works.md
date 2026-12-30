# Cách Lolly hoạt động

Một công cụ Lolly chứa các quy tắc cho một loại tệp: bố cục, kiểu chữ, màu sắc và những phần người khác được phép thay đổi. Bạn, đồng nghiệp, script hoặc agent AI điền các trường và mọi tệp đều theo những quy tắc đó.

<!--i:eti-repeat-->
## Một công cụ, quy tắc của bạn, nhiều tệp

Thiết lập công cụ một lần. Từ đó mọi tệp có cùng kiểu chữ, màu sắc và khoảng cách, từ một tấm thẻ đến cả bảng tính nhiều hàng bằng hơn chục ngôn ngữ.

![Công cụ Wordmark với chữ Form trong ô văn bản và logo chữ màu hồng đã hoàn chỉnh bên cạnh các điều khiển](/info/shots/aud-rules-in-the-tool.svg)

Người làm tệp thứ một trăm chỉ cần gõ chữ, nên có ít thứ phải kiểm tra hơn.

<!--i:eti-users-->
## Ai sử dụng công cụ

Ba vai trò trong một tổ chức cùng làm việc trên một thẻ chiến dịch.

![Nhà thiết kế đặt quy tắc một lần trong công cụ; nhà phát triển chạy công cụ từ tập lệnh và bất kỳ ai cũng có thể điền các trường; cả hai cách đều tạo ra tệp hoàn chỉnh](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Nhà thiết kế đặt quy tắc.** Họ dàn tấm thẻ trong Lolly Design với kiểu chữ và màu của thương hiệu, rồi chọn những ô để mở. Họ chỉ làm việc này một lần.
- <!--i:code--> **Nhà phát triển nhân rộng công cụ.** Cũng công cụ đó chạy trong script hằng đêm qua dòng lệnh. Mỗi sáng đã có sẵn biểu đồ mới hoặc phiên bản ngôn ngữ mới.
- <!--i:people--> **Ai cũng điền được.** Một nhân viên kinh doanh trên máy bay, không có mạng và chưa học thiết kế, mở công cụ và làm tấm thẻ cho cuộc họp ngày mai.
:::

Biểu đồ mới của nhà phát triển là một bản kết xuất như hình này, được tạo từ chuỗi dữ liệu và một vài cài đặt:

![Biểu đồ vùng xếp chồng có tiêu đề, ba chuỗi dữ liệu theo tông màu lạnh, có trục và chú giải](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Bốn cách tạo một tệp

Mọi cách đều chạy cùng một bộ máy trên cùng một công cụ, nên tệp do tập lệnh tạo khớp với bản bạn xem trước trong ứng dụng.

Mọi điều khiển bên dưới đều được sinh ra từ một input đã khai báo trong `tool.json`. Bạn viết dòng manifest, host vẽ ra widget, và cùng một model đó điều khiển cả CLI lẫn URL.

- <!--i:people--> **Trong ứng dụng, từng tệp một.** Mở một công cụ, điền các trường và nhấn **Xuất**. [Tạo tệp đầu tiên của bạn](/info/make-something.html) dẫn bạn qua từng bước.
- <!--i:layers--> **Trong ứng dụng, nhiều tệp cùng lúc.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) nhận một bảng được dán hoặc nhập vào và kết xuất một tệp hoàn chỉnh cho mỗi hàng.
- <!--i:cpu--> **Từ script hoặc agent AI.** [CLI](/info/cli.html) chạy công cụ không cần giao diện, còn [máy chủ MCP](/info/mcp.html) cho phép agent tìm và chạy công cụ. Liên kết tới công cụ chứa sẵn các đầu vào.
- <!--i:server--> **Qua máy chủ của tổ chức.** [Lolly Work](/info/organisation.html) kết xuất trên máy chủ theo cách đăng nhập và chính sách công cụ của tổ chức, giữ các tác vụ có thể chạy tiếp và lưu đầu ra để tải xuống hoặc phân phối sau khi duyệt.

Cách mà một tác vụ có thể dùng phụ thuộc vào các định dạng của công cụ và khả năng của môi trường chạy. Một số định dạng cần trình duyệt, nên dòng lệnh chuyển chúng sang tầng trình duyệt. [Kết xuất bằng CLI](/info/cli-rendering.html) liệt kê nơi kết xuất từng định dạng.

<!--i:eti-monitor-->
## Chức năng nào chạy ở đâu

Việc tạo, chỉnh sửa và xuất chạy trên thiết bị của bạn, không cần tài khoản. Tính năng cần máy chủ, như Sync hoặc gửi tệp tới dịch vụ đã kết nối, chỉ kết nối khi bạn dùng tính năng đó. Với Lolly Work, các dự án dùng chung, chỉnh sửa trực tiếp theo nhóm, phê duyệt và tác vụ máy chủ sử dụng máy chủ của tổ chức. [Chức năng nào chạy ở đâu](/info/compare.html#what-runs-where) đặt hai phần cạnh nhau để đối chiếu.

<!--i:eti-graduation-cap-->
## Đọc tiếp

- [Tạo tệp đầu tiên](/info/make-something.html), để thử ngay.
- [Bắt đầu](/info/quickstart.html), để đưa hệ thống thiết kế của bạn vào.
- [Tự động hóa](/info/builders.html), về dòng lệnh, liên kết và tác nhân.
- [Kiến trúc Lolly](/info/overview.html), dành cho người đóng góp: bộ máy, các lớp vỏ ứng dụng và quy tắc gắn kết chúng.
