# Lolly và các cổng thương hiệu

Bạn có thể dùng Lolly cùng cổng thương hiệu mà tổ chức đã có, như Bynder, Frontify, Marq hoặc Brandfolder. Cổng giữ các tài nguyên đã duyệt, còn mọi người tạo tệp mới trong Lolly. Lolly Work bổ sung đăng nhập, duyệt và quy tắc trên máy chủ của riêng bạn.

_Định vị cập nhật: 31 tháng 10 năm 2026. Ví dụ về khả năng của nhà cung cấp được kiểm tra: 28 tháng 9 năm 2026._

<!--i:eti-folder-shared-->
## Giữ cổng hiện có của bạn

DAM hiện có có thể tiếp tục là nguồn dữ liệu chính thức. Các trình kết nối danh mục của Lolly Work đưa một phần được chọn trong thư viện của nó vào Lolly, nơi mọi người tạo tệp mới theo quy tắc của tổ chức. Các ràng buộc nguồn mà DAM hỗ trợ và quy tắc cung cấp quyền truy cập của Lolly Work chi phối việc truy cập. Xét duyệt đầu ra cuối cùng là một quyết định riêng.

[Dùng Lolly với DAM hiện có của bạn](/info/use-with-dam.html) giải thích trách nhiệm và giới hạn. [Trải nghiệm Brandfolder của SUSE](/info/suse-brandfolder.html) ghi lại việc tích hợp thành công đã hỗ trợ quản trị viên quản lý thay đổi trước một lần di chuyển theo kế hoạch.

Mục đích của Lolly là [chủ quyền nội dung](/info/content-sovereignty.html), bao gồm quyền kiểm soát sản xuất và tự do chọn hệ thống. Thư viện và chức năng phê duyệt riêng của nó phục vụ các tổ chức chọn tự vận hành những khả năng đó. [Lolly dành cho nhà cung cấp DAM và đối tác triển khai](/info/dam-partners.html) mô tả cách quy trình được kết nối có thể tăng giá trị cho hệ thống dữ liệu chính thức hiện có.

<!--i:eti-award-->
## Cổng đã hoạt động lâu năm làm tốt hơn ở điểm nào

Các cổng đã hoạt động lâu năm cung cấp dịch vụ lưu trữ được quản lý, hỗ trợ và quy trình quản lý tài nguyên phong phú. [DAM doanh nghiệp của Frontify](https://www.frontify.com/en/solution/enterprise-digital-asset-management) kết hợp tìm kiếm tài nguyên, kiểm soát truy cập, quy trình phê duyệt và phân phối. Bộ phần mềm Lolly mới hơn. Các chuỗi phê duyệt của nó tuần tự và không thể phân nhánh tùy ý. [Trạng thái và lộ trình Lolly Work](/info/work-status.html) ghi lại các giới hạn triển khai của nó.

<!--i:eti-blend-->
## Những điểm trùng nhau

Cả hai đều bao quát tài nguyên đã phê duyệt, mẫu bị khóa, kiểm soát truy cập, xét duyệt và phân phối. Lolly tạo các tệp. Mẫu, token thiết kế và đầu vào được phép xác định những gì một người có thể thay đổi, và việc kết xuất có thể ở lại trên thiết bị của họ. Lolly Work thêm danh tính, lưu trữ dùng chung, chính sách, phê duyệt và báo cáo trên hạ tầng do tổ chức kiểm soát.

![Hệ thống thiết kế đang hoạt động trong Settings, hiển thị dưới dạng bìa và các trang: màu sắc, kiểu chữ và logo mà mọi công cụ dùng để vẽ](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## Lolly và Lolly Work cung cấp những gì

| Nhu cầu | Lolly + Lolly Work |
|---|---|
| Đăng nhập và cấp phát | Đăng nhập một lần qua OIDC, nhiều nhà cung cấp danh tính, cấp phát người dùng và tư cách thành viên nhóm qua SCIM 2.0, cùng việc vô hiệu hóa tài khoản để thu hồi các phiên hiện có. Nhà cung cấp danh tính chỉ hỗ trợ SAML có thể kết nối qua cầu nối OIDC như Keycloak. |
| Mẫu đã phê duyệt | Lolly xác định đầu vào có thể chỉnh sửa của mẫu; Lolly Work áp dụng quyền hiển thị theo nhóm và chính sách đầu vào để khóa giá trị, giới hạn lựa chọn hoặc ẩn điều khiển. |
| Thư viện tài nguyên dùng chung | Tệp tải lên thuộc phiên bản triển khai, bộ sưu tập, siêu dữ liệu tùy chỉnh và danh mục có kiểm soát truy cập, cùng các trình kết nối đọc thư viện DAM và lưu trữ hiện có. |
| Xét duyệt | Các bước phê duyệt theo thứ tự, nhóm người phê duyệt đủ điều kiện, quy tắc về số người tối thiểu và phân tách nhiệm vụ; xét duyệt có thể chi phối việc gửi vào danh mục và bàn giao tới đích của tổ chức. |
| Lịch sử và khả năng truy cập tài nguyên | Phiên bản và khôi phục cho tài nguyên thuộc phiên bản triển khai, lưu giữ và lệnh giữ lại, khả năng truy cập theo lịch, hết hạn và thu hồi. Các nhà cung cấp đã kết nối giữ lịch sử nguồn riêng. |
| Giấy phép và ghi công | Lolly ghi lại giấy phép của mỗi nguồn mà tệp sử dụng và chuẩn bị các ghi công bắt buộc; [Quyền sáng tạo và ghi công](/info/creative-rights.html) giải thích những gì nó ghi lại và nơi ghi công được ghi vào. Nó không làm thủ tục xin quyền sử dụng. |
| Báo cáo | Số lần sử dụng và tải tài nguyên, hoạt động công cụ và xuất, bảng điều khiển và lịch sử kiểm toán. Việc quy hoạt động sử dụng về người dùng tuân theo chính sách đo từ xa của phiên bản triển khai; cài đặt quy thuộc mặc định yêu cầu sự đồng ý. |
| Phân phối | Liên kết hết hạn và có thể thu hồi, bộ sưu tập dùng chung, quyền truy cập của khách và bàn giao tới đích đã cấu hình của tổ chức. |
| Trang thương hiệu công khai | Lolly tạo một [trang thương hiệu](/info/brand-page.html) tĩnh từ Lolly Design System Setup hoặc dòng lệnh: logo, màu sắc, kiểu chữ, quy tắc và ví dụ cho mọi người, cùng token, `DESIGN.md` và kỹ năng cho tác tử. Bạn lưu trữ thư mục, hoặc quản trị viên bật [lưu trữ trang thương hiệu](/info/work-design-system-administration.html#host-a-brand-page) trong Lolly Work, vốn tắt mặc định. |

[Danh mục và nội dung](/info/work-catalog.html), [Phê duyệt](/info/work-approvals.html) và [Chính sách và quản trị](/info/work-governance.html) mô tả các tính năng này cùng cách cấu hình.

<!--i:eti-checklist-->
## Đánh giá quy trình kết hợp

Dùng [trình tự tạo thẻ sự kiện](/info/dam-production.html) để kiểm tra quyền truy cập nguồn, chỉnh sửa được phép, xét duyệt đầu ra và bàn giao với thư viện của bạn. [Phần nào chạy ở đâu](/info/compare.html#what-runs-where) liệt kê các giới hạn chung của mọi bản so sánh. Chỉ kết nối nguồn không thiết lập quan hệ đối tác với nhà cung cấp hay xác nhận đủ điều kiện cho mọi đơn vị thuê.

[Lolly so sánh như thế nào](/info/positioning.html) có bản so sánh khả năng. Tên nhà cung cấp xác định các sản phẩm được so sánh. Lolly không liên kết với họ.
