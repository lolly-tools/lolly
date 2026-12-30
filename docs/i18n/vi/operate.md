# Triển khai

Chạy Lolly trên Kubernetes, trên một máy chủ, tài khoản đám mây, YunoHost hoặc máy chủ tệp tĩnh. Ứng dụng tại [lolly.tools](https://lolly.tools/) không cần thiết lập, vì vậy hãy triển khai khi bạn muốn có địa chỉ, hệ thống thiết kế hoặc không gian làm việc chung của riêng mình.

## Hai thứ bạn có thể chạy

- ![Công cụ Thiết kế trong thư viện công cụ của Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Ứng dụng web Lolly](/info/deployment.html)** Các tệp tĩnh trên bất kỳ máy chủ web nào. Công việc ở lại trong trình duyệt của từng người.
- ![Trang Tổng quan trong bảng điều khiển Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Vẫn ứng dụng đó, thêm một máy chủ: đăng nhập, dự án dùng chung, thư viện thương hiệu, phê duyệt và xuất từ máy chủ.

## Chọn theo thứ bạn đang có

::: cards
- <!--i:eti-hexagon--> **[Kubernetes và Rancher](/info/work-platform-deployment.html)** Bạn cần một cụm, PostgreSQL và nhà cung cấp danh tính. Bạn có Lolly Work từ Helm chart đã ký.
- <!--i:eti-monitor--> **[Một máy chủ](/info/work-ready-made-package.html)** Bạn cần máy Linux có Docker và một tên miền. Bạn có Lolly Work với HTTPS và đăng nhập bằng mật khẩu.
- <!--i:eti-layers--> **[AWS hoặc MulgaDC Spinifex](/info/work-aws-compatible.html)** Bạn cần tài khoản tạo được máy chủ. Bạn có Lolly Work trên một cụm hoặc trên một máy ảo.
- <!--i:eti-globe--> **[UpCloud hoặc Evroc](/info/work-cloud-deployment.html)** Bạn cần tài khoản cùng OpenTofu hoặc Terraform. Bạn có máy chủ và tường lửa mới, sẵn sàng cho Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Bạn cần một máy chủ YunoHost và trọn một tên miền. Bạn có Lolly Work với đăng nhập từ các tài khoản YunoHost.
- <!--i:eti-file--> **[Máy chủ tệp tĩnh](/info/deployment.html#build-the-files)** Bạn cần bất kỳ máy chủ web hoặc CDN nào. Bạn có riêng ứng dụng web, trực tuyến hoặc sau tường lửa.
:::

Nếu chỉ cần ứng dụng web trên một cụm, hãy dùng [chart riêng của ứng dụng web](/info/build-kubernetes.html). Để phát ứng dụng máy tính và di động cho mọi người, hãy bắt đầu với [Lolly trên thiết bị của bạn](/info/install.html).

## Dùng thử Lolly Work trước

::: cards
- <!--i:eti-eye--> **[Bản demo công khai](/info/start/what-lolly-work-does-today.html#try-the-demo)** Đăng nhập trong trình duyệt với vai nhân viên marketing hoặc quản trị viên mẫu.
- <!--i:eti-hexagon--> **[Một lệnh Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Bảng điều khiển quản trị trên cụm của bạn, có người dùng mẫu và không cần cơ sở dữ liệu.
- <!--i:eti-cpu--> **[Máy tính của bạn](/info/work-install.html#1-try-it-on-your-computer)** Một bản chạy tại chỗ từ mã nguồn, dùng Node.
:::

## Sau khi cài đặt

::: cols
## Cấu hình bản triển khai

- [Các cài đặt đầu tiên](/info/work-customer-setup.html)
- [Mọi cài đặt](/info/work-configuration.html)
- [Đăng nhập một lần và SCIM](/info/work-enterprise-identity.html)
- [Bản xuất có chữ ký](/info/work-c2pa.html)
- [Dịch vụ bên ngoài mà ứng dụng được liên hệ](/info/connector-origins.html)

## Duy trì hoạt động

- [Nâng cấp, sao lưu và khôi phục](/info/work-operations.html)
- [Số liệu và cảnh báo](/info/work-metrics.html)
- [Bảng số liệu sử dụng](/info/work-telemetry.html)
- [Đặt CDN phía trước](/info/work-edge-cdn.html)
- [Nhật ký kiểm toán](/info/work-audit.html)

## Kiểm tra và dựng

- [Mỗi gói đã qua những kiểm tra nào](/info/work-official-installations.html)
- [Các phần khớp với nhau thế nào](/info/work-deployment.html)
- [Kiểm tra trước khi chạy thật](/info/work-production-readiness.html)
- [Tự dựng các ứng dụng](/info/build-guide.html)
:::
