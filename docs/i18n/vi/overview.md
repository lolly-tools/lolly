# Kiến trúc Lolly

![Biểu tượng Lolly - chiếc kẹo mút lớn màu xanh lá và trắng](/info/icon.svg)

Lolly có một engine, nhiều shell và các gói công cụ. Engine vẽ mọi tệp, shell chạy engine trên một nền tảng, còn công cụ là một thư mục dữ liệu mà mọi shell đều tải được. Để biết Lolly làm gì và ai dùng Lolly, hãy đọc [Lolly hoạt động thế nào](/info/how-lolly-works.html) trước.

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) mô tả engine theo từng mô-đun và được tạo từ mã. [Mô hình mối đe dọa và ranh giới tin cậy](/info/threat-model.html) mô tả cùng kiến trúc đó dưới dạng các ranh giới tin cậy và liệt kê những gì engine coi là không đáng tin.

<!--i:eti-layers-->
## Bức tranh tổng thể

Công cụ là dữ liệu ở trên cùng. Engine ở giữa không phụ thuộc vào nền tảng nào. Các shell ở dưới cùng thực hiện một hợp đồng chung, còn các danh mục cung cấp nội dung.

![Công cụ cung cấp manifest, mẫu và hook cho bộ máy dùng chung. Các lớp vỏ Web, Tauri và terminal triển khai cầu nối năng lực HostV1 và đọc công cụ cùng tài nguyên từ danh mục.](/info/diagrams/concepts/platform-layers.svg)

Bất cứ thứ gì mô tả được bằng dữ liệu thuần và Handlebars đều thuộc về **engine**. Bất cứ thứ gì chạm tới DOM, hệ thống tệp, mạng hoặc API của trình duyệt hay hệ điều hành đều thuộc về **host**, phía shell của cầu nối. Engine là nguồn mở. Không thứ gì dành riêng cho một thương hiệu được đưa vào engine.

<!--i:eti-folder-shared-->
## Bố cục kho mã

Lolly là một kho mã duy nhất. Mỗi thư mục bên dưới đều là thư mục thông thường, trừ `brands/suse`: một git submodule **riêng tư** chứa gói công cụ và danh mục SUSE mà bản sao công khai không tải về. Một hồ sơ nội dung (`profiles.json`) quy định bản dựng đọc những gói nào. Mỗi tiến trình tự xác định hồ sơ của mình và không có công tắc toàn cục. [Hướng dẫn dựng](/info/build-guide.html) có lệnh sao chép kho mã và cách commit một thay đổi trong gói riêng tư.

| Thư mục | Nội dung |
|---|---|
| `engine/` | Phần lõi độc lập với nền tảng: bộ nạp, runtime, đầu vào, mẫu, chế độ URL, đơn vị và các mô-đun định dạng |
| `shells/` | Ứng dụng web, ứng dụng máy tính và di động Tauri, CLI, TUI và tiện ích trình duyệt |
| `packages/` | SDK cho người viết công cụ (`@lolly-tools/core`), các phần dùng chung của shell Node, trình kết xuất tài liệu và một số gói khác |
| `community/` | Các công cụ không gắn với thương hiệu nào, cùng các gói emoji dùng chung |
| `brands/` | Các gói thương hiệu: `lolly-demo` (Lolly Demo, hệ thống thiết kế mà lolly.tools dùng), `lolly-start` (bộ khởi đầu trống) và `suse` riêng tư |
| `services/` | Các dịch vụ MCP, chứng chỉ và Penpot tùy chọn, cùng mã máy chủ dùng chung |
| `schemas/` | JSON Schema cho manifest của công cụ, mục tài nguyên và tham chiếu tài nguyên |
| `scripts/`, `tests/`, `docs/`, `api/` | Script dựng và tạo danh mục, bộ kiểm thử engine, tài liệu này và các gói serverless được tạo tự động |

::: details Các tệp của bộ máy và lớp vỏ bạn gặp đầu tiên
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note Không có thư mục `tools/` hay `catalog/` ở gốc kho mã
`packages/node-shell/src/content-roots.ts` dùng `profiles.json` để tìm từng công cụ và danh mục. Cặp `tools/` và `catalog/` thật chỉ được ghi vào đầu ra của bản dựng, như `dist/`, nội dung gói RPM hoặc image container, vì trình duyệt tải hai đường dẫn đó qua HTTP.
:::

<!--i:eti-monitor-->
## Lolly chạy ở đâu

Mọi ứng dụng đều dùng cùng một engine và cùng các tệp công cụ.

- **Ứng dụng web.** Một ứng dụng web lũy tiến (PWA). Ứng dụng chạy ngoại tuyến sau khi service worker đã lưu đệm công cụ và tài nguyên. Không cần tài khoản, trạng thái được lưu trong IndexedDB trên từng thiết bị. Một bố cục thích ứng dùng cho cả máy tính và điện thoại. Trên điện thoại, các điều khiển trở thành một tấm trượt và phần xuất mở ra từ một nút nổi.
- **Ứng dụng máy tính và di động.** Các gói Tauri của cùng ứng dụng web, với hộp thoại tệp gốc của hệ điều hành, trạng thái trên hệ thống tệp và dùng ngoại tuyến hoàn toàn.
- **CLI.** `lolly <tool-id> --input=value --output=file.png` nạp cùng engine trong một DOM không giao diện và ghi tệp. Đây là chế độ URL qua một đường truyền khác. Xem [CLI](/info/cli.html).
- **TUI.** Ứng dụng terminal toàn màn hình, ưu tiên bàn phím. Ứng dụng dùng lại cầu nối của CLI và giữ phiên đã lưu trên đĩa: trong thư mục của ứng dụng máy tính nếu đã cài, nếu không thì trong `~/.lolly`. Trình duyệt không giao diện với phạm vi hạn chế chỉ khởi động khi một định dạng cần đến. Xem [TUI](/info/tui.html).

![Chế độ xem chia đôi trên máy tính: các điều khiển được tạo từ manifest bên trái, canvas trực tiếp bên phải](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Ở chiều rộng màn hình điện thoại, bảng điều khiển nằm phía trên và bản xem trước lấp đầy màn hình.

![Một audiogram trên màn hình rộng 430px: bảng điều khiển phía trên, tác phẩm vuông hoàn chỉnh phía dưới và viên thuốc xuất nổi](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Ứng dụng web còn có **Batch** (`#/batch`, `shells/web/src/pro/`), một lưới kiểu bảng tính kết xuất nhiều hàng cùng lúc trên một hoặc nhiều công cụ. Xem [Batch và Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Cài đặt → Khả năng** liệt kê mọi việc Lolly làm được.

![Lưới Batch với bốn biển tên phòng, mỗi hàng một biển](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Các cam kết về kiến trúc

Những quyết định này đã được chốt. Mọi quyết định khác trong cơ sở mã đều phụ thuộc vào chúng, nên thay đổi một quyết định là việc lớn.

### 1. Công cụ khai báo, với lối mở cho mã mệnh lệnh

Một công cụ gồm manifest (`tool.json`), mẫu (`template.html`) và `hooks.js` tùy chọn. **Manifest khai báo các đầu vào**. Đầu vào không bao giờ được suy ra từ các token Handlebars của mẫu. Hầu hết công cụ chỉ gồm manifest và mẫu, nên người không phải lập trình viên cũng có thể tạo chúng.

![Thanh bên của Street Map: phần Place mở ở ô thành phố và chế độ xem đã lưu, bên dưới là năm phần khác đang thu gọn, tất cả đều được vẽ từ manifest](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Công cụ cần tính giá trị, như mã hóa QR hoặc dựng dữ liệu biểu đồ, sẽ thêm hook: các hàm vòng đời có tên mà runtime gọi, với cầu nối khả năng được truyền vào. Hook là hợp đồng về tính khả chuyển, không phải sandbox bảo mật. Chúng chạy trong một hạn mức thời gian. Công cụ có hook được chứng minh là không dùng biến toàn cục của trang sẽ đặt `isolate: true` và chạy trong Worker. [Hook của công cụ](/info/tool-hooks.html) nêu vòng đời và hạn mức. [Mô hình mối đe dọa](/info/threat-model.html) giải thích trình thực thi trong trang ngăn được gì và không ngăn được gì.

### 2. Công cụ và tài nguyên là dữ liệu, không phải mã đóng gói

Ứng dụng web và Tauri tải danh mục công cụ và tài nguyên lúc khởi động, lưu vào bộ nhớ đệm và làm việc với những gì đã lưu. Một công cụ hay tài nguyên mới không cần phát hành ứng dụng. Các byte tài nguyên được kiểm tra bằng tổng kiểm SHA-256. `id` và `version` của tài nguyên quyết định việc vô hiệu hóa bộ nhớ đệm.

### 3. Cầu nối năng lực là API duy nhất công cụ thấy

Công cụ không bao giờ chạm đến DOM bên ngoài mẫu của mình, không bao giờ gọi trực tiếp `fetch` và không bao giờ đọc hệ thống tệp. Chúng gọi các phương thức `host.*` có phiên bản. Hợp đồng được định nghĩa trong `packages/core/src/host-v1.ts`, thuộc SDK cho tác giả công cụ `@lolly-tools/core`. Bên thứ ba có thể xây dựng dựa trên SDK mà không phụ thuộc vào bộ máy. `engine/src/bridge/host-v1.ts` tái xuất các kiểu của nó.

| API bắt buộc | Chức năng |
|---|---|
| `host.profile` | Thông tin người dùng; điền sẵn đầu vào qua `bindToProfile` |
| `host.assets` | Truy vấn danh mục, phân giải tài nguyên và bộ chọn của host |
| `host.state` | Lưu và nạp các ô đầu vào: IndexedDB trên web, hệ thống tệp trong Tauri, bộ nhớ trong CLI |
| `host.clipboard` | Ghi văn bản hoặc ảnh vào clipboard, với phương án dự phòng theo nền tảng |
| `host.export` | Điểm ảnh hóa hoặc tuần tự hóa đối tượng kết xuất và đường biến đổi tệp trên thiết bị |
| `host.log` | Ghi nhật ký theo cấp độ vào host |

Mọi API khác đều là tùy chọn và chỉ được bổ sung thêm: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` và nhiều API nữa. `requires` của manifest liệt kê các API tùy chọn mà hook gọi mà không kiểm tra trước. Host thiếu một API trong số đó sẽ không gắn công cụ. Với các API còn lại, hook tự dò xem có hay không. Một vài API, như `recorder`, còn cần một khả năng của thiết bị do công cụ khai báo. `packages/core/src/host-v1/apis.ts` liệt kê tất cả và [Host API](/info/host-api.html) mô tả từng API. Thêm một phương thức là phiên bản phụ. Xóa hoặc thay đổi một phương thức là phiên bản chính và v1 vẫn chạy khi v2 ra mắt.

### 4. Id tài nguyên là vĩnh viễn

`lolly/logo/primary` là một hợp đồng. Khi đã công bố, id không bao giờ thay đổi và không bao giờ được dùng lại. Thay đổi byte sẽ tăng `version` trong mục tài nguyên. Tài nguyên bị thay thế được đặt `deprecated: true` và có thể thêm `replacedBy`. Các tham chiếu hiện có luôn phân giải được, nên các phiên đã lưu và liên kết đã chia sẻ tiếp tục hoạt động trong nhiều năm.

### 5. Chế độ URL được hỗ trợ đầy đủ

Mọi đầu vào đều biểu diễn được bằng tham số URL, nên một liên kết là một tệp hoàn chỉnh:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Thẻ trích dẫn chữ lớn: Sáu giọng hát, một căn phòng, không loa khuếch đại, ghi công cho Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Đổi một tham số và bạn có một tệp khác. Bảng màu này gồm một màu gốc, một cách phối màu và một số bước:

![Chín bậc trên bốn sắc màu, tất cả tạo từ một màu gốc](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI dựng cùng trạng thái URL từ các đối số của mình và chạy cùng quy trình, nên CLI không thể lệch khỏi ứng dụng. `engine/src/url-mode.ts` phân tích và tuần tự hóa trạng thái URL. Các tên dành riêng (`format`, `width`, `dpi`, `c2pa`, `z` và các tên khác) không bao giờ được truyền cho công cụ. [Tham số URL dành riêng](/info/url-parameters.html) liệt kê tất cả. Đầu vào là tài nguyên được truyền bằng `id` và được tìm qua `host.assets.get()` trước khi mẫu được điền.

### 6. Lưu trữ đi qua cầu nối

Ứng dụng web dùng IndexedDB, Tauri dùng hệ thống tệp và CLI dùng bộ nhớ. Công cụ chỉ thấy `host.state.save(slot, data)` và `host.state.load(slot)`, không bao giờ thấy `localStorage`. Người dùng có thể giữ nhiều phiên có tên cho mỗi công cụ mà không cần tài khoản. Vì mọi việc lưu trữ đều đi qua cầu nối, trạng thái đó cũng mang đi được. `shells/web/src/data-transfer.ts` xuất trạng thái thành một tệp `lolly-backup` để nhập vào bất kỳ bản cài đặt nào khác ([Truyền dữ liệu](/info/data-transfer.html)). [Sync](/info/sync.html) gửi cùng gói đó tới nơi lưu trữ mà người dùng chọn.

### 7. Nhãn mức độ hoàn thiện cho biết công cụ thuộc loại nào

Mỗi manifest đặt `status: official | community | experimental`. Thư viện công cụ sắp xếp theo trạng thái này. Công cụ thử nghiệm mặc định thêm hình mờ vào bản xuất: runtime bật hình mờ trừ khi bên gọi truyền `watermark: false`. Công cụ chạy trên thiết bị được miễn. Quy trình danh mục riêng của một nhóm được đặt lên trên các nhãn này.

### 8. Đầu vào được định kiểu trong manifest

Mỗi đầu vào có một `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` hoặc `file`. Host vẽ điều khiển cho từng loại, nên công cụ không cần viết mã điều khiển. Đầu vào nào cũng có thể có `bindToProfile`. Ba loại quan trọng nhất:

- **`asset`**, với `filter` và `allowUpload`, là cầu nối tới hệ thống tài nguyên. `allowUpload: false` giới hạn ô đó ở các tài nguyên trong thư viện. Tệp người dùng tải lên dùng cùng kiểu `AssetRef` với thư viện.
- **`blocks`** là một nhóm trường lặp lại, chỉnh sửa trong bảng bên, được Chương trình, Biển chỉ dẫn, Sơ đồ và các công cụ khác dùng. Nhấp vào một khối đã vẽ sẽ đưa đến hàng của khối đó.
- **`file`** giữ tệp của người dùng trong bộ nhớ cho các tiện ích chạy trên thiết bị như Lolly Clean và Lolly Pages, còn **`vector`** gom một bộ số cố định thành một điều khiển.

### 9. Mẫu không chứa logic

Mẫu dùng Handlebars, nên người không phải lập trình viên cũng viết được. `{{x}}` thoát ký tự, còn `{{{x}}}` là lựa chọn phải ghi rõ. Logic nằm trong `hooks.js`, nơi có thể xem xét được. Nhiều mẫu dùng `{{{` cho mã đánh dấu do hook tính ra, nên mỗi hook phải thoát ký tự trong những gì mình chuyển sang. Các hàm trợ giúp là `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` và `media`, cùng `icsStamp`, `rfcText`, `csvCell` và `arrow` cho các mẫu `.ics`, `.vcf` và `.csv` đi kèm. [Mẫu và kết xuất](/info/tool-rendering.html) trình bày về chúng.

### 10. Công cụ kết hợp các công cụ

Một công cụ có thể nhúng bản kết xuất của công cụ khác mà không cần nhập mã giữa các công cụ. Bộ máy phân giải việc kết hợp. Manifest có thể khai báo `composes: [{ id, tool, inputs }]` và đặt phần con bằng `{{asset <id>}}`. URL nhúng có thể chuyển đi (`https://lolly.tools/tool/<id>.svg?…`) kết xuất phần con cục bộ; Lolly Design đặt mã QR hoặc biểu đồ trực tiếp theo cách này. Phần con SVG vẫn là vector trong phần cha SVG hoặc PDF. Các phần con là kết quả trung gian và không bao giờ có hình mờ hay dấu đóng. Lớp vỏ không kết xuất được phần con sẽ để trống ô đó và phần cha vẫn kết xuất. [Kết hợp và lớp phủ thương hiệu](/info/tool-composition.html) có chi tiết.

<!--i:eti-scissors-->
## Những gì chúng tôi chọn không làm

- **Không có JavaScript tùy ý trong mẫu.** Logic nằm trong `hooks.js`.
- **Không bắt buộc có máy chủ tài nguyên.** Người dùng thêm tệp của mình vào Tài sản trong ứng dụng và bàn giao công việc dưới dạng phiên: liên kết chia sẻ cho đầu vào và cài đặt, tệp `.lolly` khi có kèm tệp tải lên. Phiên được chia sẻ có thể trở thành mẫu trong bộ chọn của công cụ. Tổ chức muốn có danh mục được quản trị có thể dùng danh mục, phê duyệt và chính sách của Lolly Work, hoặc quản lý gói thương hiệu trong git và duyệt thay đổi ở đó.
- **Không bắt buộc kiểm soát truy cập.** Ứng dụng mở mặc định là công khai. Nhãn mức độ hoàn thiện và hình mờ lo phần rủi ro thương hiệu. Đăng nhập theo tổ chức, vai trò và chính sách đến từ Lolly Work khi nhóm cần.
- **Không có cơ sở dữ liệu trung tâm.** Trạng thái của người dùng ở lại trên từng thiết bị. Sync tùy chọn sao chép trạng thái tới nơi lưu trữ người dùng chọn, không bao giờ tới cơ sở dữ liệu của Lolly.
- **Không có đường mã dùng chung giữa công cụ và engine.** Engine và các công cụ cộng đồng là nguồn mở. Gói thương hiệu như `brands/suse/` riêng tư có công cụ và danh mục riêng theo điều khoản riêng. Không công cụ nào nhập mã từ `engine/`.

<!--i:eti-refresh-->
## Vòng đời của một lần kết xuất

Một người mở `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Khởi động.** Ứng dụng web mở IndexedDB, dựng cầu nối khả năng và đồng bộ danh mục công cụ, tài nguyên, hoặc nạp chúng từ bộ nhớ đệm khi ngoại tuyến.
2. **Định tuyến.** Đường dẫn chọn màn hình công cụ cho `qr-code`, với phần truy vấn làm giá trị ban đầu.
3. **Nạp.** `loadTool` tải `tool.json`, kiểm tra theo lược đồ rồi tải mẫu, kiểu và hook.
4. **Phân tích liên kết.** `parseUrlState` biến các tham số thành giá trị đầu vào. Tham chiếu tài nguyên như `?logo=lolly/logo/primary` trở thành `{ id }` chưa được phân giải.
5. **Khởi động runtime.** `createRuntime(tool, host, initialValues)` dựng mô hình đầu vào từ dữ liệu hồ sơ, giá trị mặc định và liên kết, phân giải các tham chiếu tài nguyên, nạp hook và gọi `onInit`.
6. **Kết xuất.** Shell đăng ký theo dõi runtime, vẽ các điều khiển từ mô hình và ghi mẫu đã điền vào `#tool-canvas`.
7. **Tương tác.** Khi người dùng gõ, `runtime.setInput` được gọi, áp dụng các ràng buộc, gọi `onInput`, điền lại mẫu và vẽ lại.
8. **Xuất.** **Tải xuống** gọi `runtime.export(node, format)`, rồi `host.export` của shell tạo tệp: ảnh raster, vector từ trình duyệt cây DOM, PDF, tài liệu hoặc một trong các định dạng khác trong `schemas/tool.schema.json`. Đơn vị đo thật được chuyển đổi theo từng định dạng. Siêu dữ liệu và Content Credentials được nhúng khi định dạng hỗ trợ. Công cụ thử nghiệm nhận hình mờ từ host, không phải từ công cụ. [Mẫu và kết xuất](/info/tool-rendering.html) và [Xuất tệp](/info/exporting.html) trình bày bước xuất.

![Bảng xuất mà ?options mở ra: tên tệp và định dạng, kích thước và các nút ghi tệp](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Cùng vòng đời đó chạy trong Tauri và trong CLI với DOM không giao diện, nơi đầu ra được ghi vào tệp hoặc stdout.

<!--i:eti-stamp-->
## Giấy phép

Mã nguồn, gồm `engine/`, `shells/`, `services/`, `schemas/` và trình tạo tài liệu, dùng giấy phép MPL-2.0, trong một kho mã công khai duy nhất, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). Phần chữ của tài liệu dùng CC BY-SA 4.0. Mỗi gói thương hiệu có điều khoản riêng trong `NOTICE.md` của gói: các công cụ cộng đồng dùng MPL-2.0, còn gói SUSE riêng tư thuộc sở hữu của SUSE. [Giới thiệu](/info/about.html) có ghi chú đầy đủ về giấy phép.
