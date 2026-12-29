# Lolly dành cho Nhà phát triển

Tài liệu kỹ thuật - dành cho bất kỳ ai viết tool, tích hợp Lolly vào một pipeline, tự host nó, hoặc mở rộng nền tảng.

**Lợi ích dành cho bạn.** Xây dựng một tool một lần và yêu cầu đó sẽ không còn quay lại tìm bạn nữa. Câu nói lặp đi lặp lại "làm giúp mình cái này được không…" vốn ngốn hết cả buổi chiều của bạn giờ trở thành một template để người khác tự điền - đúng cách, mà không cần bạn can thiệp. Công việc của bạn chỉ là HTML/CSS/JS thuần: có kiểm soát phiên bản, có thể diff, có thể review, và chạy trên một engine mở, không vendor lock-in, nên nó vẫn thuộc về bạn. Tự động hóa quy trình sản xuất và thời gian của bạn sẽ dành cho vấn đề thú vị, chứ không phải lần export thứ mười nghìn.

Lolly là một **engine** không phụ thuộc nền tảng, chạy cùng một render path trên nhiều **shell** khác nhau (web PWA, Tauri desktop/mobile, CLI, TUI). Tool là **dữ liệu, không phải code đóng gói sẵn** - một manifest cộng với một template cộng với các hook tùy chọn - nên tool mới được phát hành mà không cần cập nhật ứng dụng. Bắt đầu với [Tổng quan](/info/overview.html) để hiểu kiến trúc, sau đó theo lộ trình phù hợp với thứ bạn đang xây dựng.

Mới làm quen với nền tảng? **[Quickstart](/info/quickstart.html)** sẽ giúp bạn thiết lập một brand và bản render đầu tiên trước khi đi sâu hơn.

## Tìm hiểu kiến trúc



- **[Tổng quan](/info/overview.html)** - vì sao Lolly tồn tại, sự tách biệt engine/shell/tools, capability bridge, và các cam kết kiến trúc đã chốt.
- **[Token Thiết kế](/info/design-tokens.html)** - mô hình token DTCG mà các brand được biểu diễn qua đó, và cách tool sử dụng chúng.

## Viết tool

Mọi điều khiển bên dưới đều được sinh ra từ một input đã khai báo trong `tool.json`. Bạn viết dòng manifest, host vẽ ra widget, và cùng một model đó điều khiển cả CLI lẫn URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Viết Tool](/info/authoring-tools.html)** - hướng dẫn đầy đủ: manifest, template, styles, hook, composition, và publishing.
- **[Viết Asset](/info/authoring-assets.html)** - asset trong catalog, tier, locale, palette, icon có thể theo theme (themable), và font.
- **[Host API](/info/host-api.html)** - capability bridge `HostV1` mà mọi tool được viết dựa trên (API duy nhất mà tool nhìn thấy).
- **[Chế độ URL](/info/url-mode.html)** - mọi input đều là một tham số URL; tham số dành riêng (reserved param), mã hóa gọn (compact encoding), liên kết đã đóng gói (packed link).

## Chạy & tích hợp

- **[CLI](/info/cli.html)** - render không giao diện (headless); cùng render path như GUI, được điều khiển bởi đối số dòng lệnh (argv) `--foo=bar`.
- **[TUI](/info/tui.html)** - shell terminal tương tác.
- **[MCP Server](/info/mcp.html)** - endpoint gốc (native) cho phép một AI agent khám phá và chạy tool.
- **[AI Agent](/info/ai-agents.html)** - điều khiển Lolly từ một model: một URL chính là API.
- **[Tiện ích mở rộng Chrome](/info/extension.html)** - chụp lại một URL trực tiếp (live) thành một asset có thể tái sử dụng.

## Triển khai & vận hành

- **[Hướng dẫn Build](/info/build-guide.html)** - build mọi target: CLI, TUI, desktop, mobile.
- **[Triển khai](/info/deployment.html)** - web app, các app, và các backend service; mỗi phần chạy ở đâu.
- **[Cấu hình](/info/configuration.html)** - profile, brand pack, capability gating, feature flag, và catalog validation.

## Tin cậy & dữ liệu

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Danh tính Content Credentials](/info/content-credentials-identity.html)** - chữ ký do CA cấp cho C2PA on-device; các hợp đồng (contract) của engine và runbook dành cho operator.
- **[Truyền dữ liệu](/info/data-transfer.html)** - bundle `lolly-backup`: envelope, tính toàn vẹn (integrity), và đảm bảo cross-shell.
- **[Giới thiệu](/info/about.html)** - dự án, ranh giới giấy phép (licence), và repository.
