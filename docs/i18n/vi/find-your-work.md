# Tìm và khôi phục công việc của bạn

Lolly giữ công việc trong trình duyệt hoặc ứng dụng bạn đã dùng. Tìm trường hợp của bạn trong bảng:

| Bạn đã làm gì | Tìm ở đâu |
|---|---|
| Nhấn **Lưu thành** hoặc **Lưu** | [**Dự án**](#find-something-you-saved) |
| Nhấn **Tải xuống** | [Thư mục tải xuống](#find-a-file-you-downloaded) của bạn và **Tài sản** |
| Chưa lưu, trong [công cụ lưu khi bạn làm việc](#which-tools-save-as-you-work) | **Dự án** và [**Lịch sử**](#go-back-to-an-earlier-version) |
| Chưa lưu, trong công cụ khác | Thẻ trình duyệt bạn đang làm, cho đến khi bạn đóng thẻ |
| Đã xóa trong ứng dụng | [**Thùng rác**](#get-back-something-you-deleted), trong 30 ngày |

::: figure find-your-work-places
Lolly giữ công việc của bạn ở đâu
:::

Khi bật [Sync](/info/sync.html), các thiết bị khác của bạn cũng có công việc đó.

::: details Tìm công việc dùng chung trong Lolly Work (tùy chọn)
Đăng nhập vào Lolly của tổ chức và xem trong **Dự án → Dự án nhóm**. Bạn thấy các phiên mình được truy cập, trên mọi thiết bị. Đăng nhập không đưa công việc cá nhân của bạn trở lại.

Trong [cộng tác công việc](/info/collaborate.html#collabs-through-lolly-work-optional), hãy chờ **Saved to work** trước khi rời đi. Nếu thiếu một dự án dùng chung, kiểm tra xem bạn có đang ở đúng không gian làm việc không, rồi hỏi đơn vị vận hành về quyền truy cập. Xóa dữ liệu trình duyệt không xóa bản sao trên máy chủ của tổ chức.
:::

<!--i:eti-search-->
## Tìm thứ bạn đã lưu

1. Nhấn **Trang chủ** ở góc trên bên trái của công cụ.
2. Mở thẻ **Dự án**, biểu tượng thư mục trên điện thoại.
3. Mở thư mục của dự án, hoặc gõ vào thanh tìm kiếm ở chân màn hình.

Mỗi mục mang tên tệp bạn đã gõ, hoặc tên công cụ nếu bạn không gõ tên. Mở một mục sẽ đưa mọi cài đặt trở lại.

Nếu bạn không tìm thấy một mục:

- Xem trong [Thùng rác](#get-back-something-you-deleted).
- Tìm kiếm trong một thư mục chỉ gồm thư mục đó và các thư mục con. Chọn **Tìm trong mọi dự án…** để tìm ở những nơi còn lại.
- Trình duyệt khác, cửa sổ riêng tư hoặc thiết bị khác bắt đầu trống. Dùng [Sync](/info/sync.html) hoặc [chuyển công việc của bạn](#move-your-work-to-another-device).
- Kiểm tra tài khoản và không gian làm việc bạn đang mở.

::: details Làm việc với Dự án

- **Thư mục.** Đặt phiên vào thư mục, rồi đặt thư mục vào thư mục. Kéo một ô vào thư mục hoặc chọn **Di chuyển đến…**. Sau đó một thông báo đưa ra **Hoàn tác**.
- **Tùy chọn xem**, nút có hình thanh trượt ở góc trên bên phải, có **Lưới**, **Thẻ** và **Danh sách**. Sắp xếp theo tên, ngày thêm, lần sửa cuối, kích thước hoặc theo công cụ khi ở trong thư mục.
- **Tài sản mới** mở bộ chọn. Chọn **Mẫu** để bắt đầu từ một mẫu đã lưu.
- **Chọn nhiều…** trên máy tính: đánh dấu các ô, kéo một khung quanh chúng hoặc giữ Shift rồi nhấp. Sau đó chọn **Xuất bản phần đã chọn**, **Di chuyển đến…**, **Thư mục mới** hoặc **Xóa**.
- **Chỉnh sửa cùng nhau** mở từ hai đến tám phiên cạnh nhau. **Chỉnh sửa dưới dạng bảng tính** mở phần đã chọn thành các hàng trong lưới hàng loạt.
- **Kết xuất thư mục** xuất mọi phiên trong thư mục và các thư mục con thành một tệp `.zip`.
- **Menu của một ô** có **Chia sẻ liên kết**, **Đổi tên**, **trùng lặp** và **Di chuyển đến…**. Nhấp chuột phải vào ô, hoặc nhấn **•••** trên điện thoại. Liên kết không kèm ảnh từ thiết bị của bạn. Xem [Chia sẻ công việc của bạn](/info/using.html#sharing-your-work).
- **Xem các phiên** chỉ hiện công việc làm bằng một số công cụ. Trước đó, hãy đánh dấu các công cụ trong thư viện công cụ.

![Tùy chọn xem trong Dự án](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Nếu bạn đã đóng thẻ hoặc rời công cụ

- **Bạn đã đóng thẻ trình duyệt.** Công việc chưa lưu đã mất, trừ trong [công cụ lưu khi bạn làm việc](#which-tools-save-as-you-work). Hãy mở công việc đó từ **Dự án**.
- **Bạn đã tải lại trang.** Các cài đặt sẽ trở lại. Trong công cụ không lưu khi bạn làm việc, ảnh và tệp từ thiết bị bị mất, cả văn bản một dòng dài hơn 150 ký tự cũng vậy.
- **Bạn đã nhấn Trang chủ hoặc nút quay lại trong ứng dụng.** Lolly hỏi về những chỉnh sửa chưa lưu. **Save & leave** lưu lại, còn **Vẫn rời đi** bỏ chúng.

::: warning Đóng thẻ trình duyệt thì không được hỏi trước
Đóng thẻ, tải lại trang và nút Back của trình duyệt không bao giờ hỏi. Hãy nhấn **Lưu thành**, hoặc **Lưu** trong bảng xuất, trước khi bạn rời một công cụ.
:::

**Nếu bạn chọn nhầm Vẫn rời đi**, mở trang **Lịch sử**, tìm các chỉnh sửa trong **Thay đổi** và nhấn **Mở dưới dạng bản sao**. Lịch sử giữ các chỉnh sửa đã bỏ trong 30 ngày, chỉ với công cụ lưu khi bạn làm việc.

::: details Công cụ nào lưu khi bạn làm việc
Trong ứng dụng web, mọi công cụ tạo tài liệu đều lưu khi bạn làm việc, như Lolly Design, Lolly Chart, Văn bản và Mã QR. Thay đổi đầu tiên đưa công việc vào **Dự án**.

Những công cụ sau không lưu khi bạn làm việc:

- công cụ làm việc trên tệp bạn đưa vào, như Che thông tin hoặc Ký. Lolly không bao giờ giữ bản sao của tệp đó.
- công cụ ghi, như Ghi hình và Lolly Screen Capture
- công cụ không có gì để thay đổi, như Đếm ngược
- ứng dụng máy tính và di động
- mọi công cụ khi bạn làm việc trực tiếp cùng người khác

Mở lại công cụ từ màn hình chính là bắt đầu một thiết kế mới. Hãy mở thiết kế trước đó từ **Dự án**.

**3D và Lolly Darkroom** không giữ tệp bạn nạp vào, như mô hình 3D hoặc LUT. Hãy giữ tệp gốc vì công cụ sẽ hỏi lại tệp đó.

**Khi bật Sync**, công việc đến các thiết bị khác của bạn. Các phiên bản trước ở lại trên thiết bị đã tạo ra chúng.

**Trong hai thẻ trình duyệt**, bản lưu sau cùng được giữ. Công việc kia nằm trong **Bản nháp được bảo vệ** ở Lịch sử, với **Mở bản nháp dưới dạng bản sao**.
:::

::: details Khi nào bạn cần tự lưu
Một ghi chú bên cạnh các điều khiển chỉnh sửa cho biết cần giữ gì.

- **Công cụ làm việc trên tệp của bạn:** lưu các cài đặt và giữ tệp gốc.
- **Công cụ ghi, hoặc tiện ích không có nút Lưu:** lưu hoặc tải kết quả xuống trước khi rời đi.
- **Phiên cộng tác riêng mà bạn đã tham gia:** bạn có một bản sao tạm thời. Hãy lưu bản của mình trước khi phiên kết thúc. Người mời bạn giữ tài liệu và lịch sử của tài liệu.
:::

<!--i:eti-download-->
## Tìm tệp bạn đã tải xuống

Xem trong danh sách tải xuống của trình duyệt. Lolly không được cho biết trình duyệt đã đặt tệp ở đâu.

Nếu không thấy tệp nào, nhấn **Thử tải xuống lại**, bên dưới **Tải xuống**, trước khi bạn rời công cụ. Trong Chrome, Edge và các trình duyệt Chromium khác, **Lưu tệp…** cho bạn chọn thư mục.

Lolly còn giữ:

- **Một bản sao của tệp**, trong **Tài sản**, mục **Các tệp bạn tải lên**. Với video hoặc tệp trên 50 MB, Lolly hỏi trước, còn tệp zip không được sao chép. Để ngừng sao chép, tắt **Lưu bản dựng của tôi vào thư viện của tôi** trong **Cài đặt → Tùy chọn → Bản dựng của bạn**.
- **Cài đặt của 24 lần tải xuống gần nhất**, trong **Bản xuất gần đây** ở **Dự án**. Ảnh và tệp từ thiết bị của bạn không được kèm theo.

::: details Trong ứng dụng máy tính và di động

- **Máy tính để bàn:** tệp được đưa vào thư mục **Lolly** trong thư mục **Downloads**. Nhấn **Hiện trong thư mục** bên dưới **Tải xuống**, hoặc chọn **Open Exports Folder** trong menu **Window** hoặc **Bản xuất**. Tệp thứ hai trùng tên được lưu thành “name (1)”.
- **iPhone và iPad:** ảnh và video được đưa vào **Ảnh**. Mọi tệp cũng nằm trong ứng dụng **Tệp**, dưới **Lolly**. Lolly thêm được vào Ảnh nhưng không đọc được thư viện của bạn. Với các tệp khác, hoặc khi chưa có quyền, bảng chia sẻ sẽ mở. Để đổi quyền, mở **Cài đặt → Apps → Lolly → Ảnh** trên thiết bị.
- **Android:** menu chia sẻ mở ra. Hãy chọn nơi nhận tệp.

Trên iPhone, iPad và Android, tệp mới thay thế tệp cũ có cùng tên.
:::

<!--i:eti-history-->
## Quay lại phiên bản trước

Trong [công cụ lưu khi bạn làm việc](#which-tools-save-as-you-work):

1. Nhấn **Lịch sử**, nút hình đồng hồ bên cạnh **Hoàn tác** và **Làm lại**. Trên điện thoại, nhấn **•••** trước.
2. Tìm phiên bản theo ngày và giờ.
3. Nhấn **Mở dưới dạng bản sao**. Bản sao nằm trong **Dự án**, còn công việc bạn đang mở vẫn giữ nguyên.

Để giữ một phiên bản, nhấn **Name version**, gõ tên và nhấn **Keep milestone**.

Trong mọi công cụ, **Hoàn tác** lùi lại qua 100 thay đổi gần nhất cho đến khi bạn rời công cụ hoặc tải lại trang. Khi bật Sync, [**Khôi phục một bản sao trước đó**](/info/sync.html#how-sync-keeps-your-work-safe) đưa mọi thứ trên thiết bị về một ngày trước đó.

::: details Bảng Lịch sử và trang Lịch sử
**Bảng.** Trong Lolly Design, **Lịch sử** nằm ở thanh trên cùng. Trong các công cụ không có **Hoàn tác**, nút này nằm bên cạnh **Trang chủ**.

- Các hàng **Điểm kiểm tra tự động** được ghi trong lúc bạn làm việc. Các hàng **Phiên bản đã lưu** là những lần bạn lưu.
- **Bản nháp được bảo vệ** có những chỉnh sửa mới nhất của bạn giữa các điểm kiểm tra.
- **Lolly Compare** và **Kiểm tra tài sản** giúp bạn chọn một phiên bản.
- **Toàn bộ lịch sử trên thiết bị này** cho thấy mọi thiết kế.

**Trang.** Trong ứng dụng web, nhấn nút hình đồng hồ ở góc trên bên phải của màn hình chính, hoặc mở `#/history`.

- **Gần đây** có các thiết kế của bạn, kèm **Tiếp tục**.
- **Thay đổi** có các điểm kiểm tra, lần tải xuống và kết quả của Convert. Mỗi lần tải xuống có **Reopen settings**.
- **Milestones** có các phiên bản được đặt tên.

Trong ứng dụng máy tính và di động, nút hình đồng hồ mở **Tác phẩm gần đây của bạn**, với các phiên đã lưu và bản xuất mới nhất.

**Phiên bản được giữ bao lâu.** Lolly giữ mỗi phút một điểm kiểm tra tự động cho giờ gần nhất, mỗi giờ một điểm cho ngày gần nhất, mỗi ngày một điểm trong 30 ngày, sau đó mỗi tuần một điểm. Mọi phiên bản đã lưu và đã đặt tên đều được giữ. Xóa một thiết kế sẽ chuyển các phiên bản của nó vào **Thùng rác**.

Khi Lịch sử đầy, Lolly xóa trước các điểm kiểm tra tự động cũ nhất của những thiết kế bạn không mở trong 30 ngày. Bản lưu vẫn được giữ làm công việc hiện tại và Lịch sử hiện ghi chú nếu không giữ được bản lưu đó thành một phiên bản.
:::

<!--i:eti-folder-move-->
## Chuyển công việc sang thiết bị khác

| Để | Dùng |
|---|---|
| Giữ các thiết bị giống nhau | [Sync](/info/sync.html) |
| Chuyển mọi thứ một lần | **Xuất dữ liệu của tôi**, bên dưới |
| Gửi một thiết kế hoặc dự án | [Tệp .lolly](/info/using.html#the-lolly-file) |

1. Trên thiết bị cũ, mở **Cài đặt → Tùy chọn → Bộ nhớ** và nhấn **Xuất dữ liệu của tôi** trong **Di chuyển sang thiết bị khác**. Bạn nhận một tệp `.zip`.
2. Chép tệp sang thiết bị mới.
3. Trên thiết bị mới, nhấn **Nhập dữ liệu…** ở cùng chỗ đó, chọn tệp và nhấn **Nhập**.

Việc nhập không xóa gì. Khi cả hai thiết bị có cùng một mục, bản lưu sau được giữ. Thông tin của bạn trên thiết bị mới vẫn còn, những trường trống được điền thêm.

::: details Trong tệp sao lưu có gì

- **Có trong tệp:** hồ sơ, thư mục, Thùng rác, mẫu và mục yêu thích; phiên đã lưu; ảnh, phông chữ và logo đã tải lên; bản sao các lần tải xuống; hệ thống thiết kế; tùy chọn; kết quả của Convert; và lịch sử phiên bản từ ứng dụng web.
- **Không có trong tệp:** thông tin đăng nhập, khóa, cụm mật khẩu của Sync, danh sách tải xuống gần đây, bản tải ngoại tuyến và mô hình AI.
- **Lịch sử phiên bản** chỉ có trong tệp này, không có trong Sync hay tệp `.lolly`. Nếu lịch sử quá lớn, các điểm kiểm tra tự động cũ nhất bị bỏ lại và bản xuất cho biết bao nhiêu điểm.
- **Bản sao Sync** cũng mở được bằng **Nhập dữ liệu…**. Bản sao đã mã hóa cần cụm mật khẩu của bạn.
- **Export my data & render everything** thêm một tệp zip thứ hai, trong đó mỗi phiên đã lưu là một tệp hoàn chỉnh.
- **Ứng dụng terminal** có định dạng sao lưu riêng mà các ứng dụng khác không đọc được.

[Truyền dữ liệu](/info/data-transfer.html) có định dạng đầy đủ.
:::

<!--i:eti-globe-->
## Nếu bạn xóa dữ liệu trình duyệt

::: warning Xóa dữ liệu của trang này sẽ xóa công việc của bạn
Lolly không thể khôi phục công việc của bạn. Trước tiên hãy nhấn **Xuất dữ liệu của tôi** trong **Cài đặt → Tùy chọn → Bộ nhớ** và giữ tệp ở một nơi khác.
:::

Bạn sẽ mất công việc đã lưu, ảnh, phông chữ, hệ thống thiết kế, lịch sử phiên bản và bản tải ngoại tuyến. Bạn vẫn còn các tệp đã tải xuống, tệp từ **Xuất dữ liệu của tôi**, bản sao [Sync](/info/sync.html) và các liên kết đã chia sẻ.

![Bộ nhớ trong Cài đặt, trên điện thoại](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Xóa toàn bộ dữ liệu của tôi**, ở cuối mục Bộ nhớ, yêu cầu bạn gõ một từ và tắt Sync. Sau đó, những thứ kể trên bị xóa khỏi trình duyệt, cùng hồ sơ, cài đặt, Thùng rác, kết quả của Convert và mô hình AI.

**Khi gần hết chỗ**, trình duyệt có thể tự xóa bộ nhớ của Lolly. Để yêu cầu trình duyệt giữ công việc của bạn, mở **Cài đặt → Tùy chọn → Khả dụng ngoại tuyến** và nhấn **Bảo vệ các bản tải xuống**. Nếu bạn thấy **Protected** ở đó, trình duyệt đã đồng ý. Nếu không, hãy giữ một bản xuất gần đây.

Xóa dữ liệu của trình duyệt web không ảnh hưởng đến ứng dụng máy tính và di động. [Cài đặt](/info/dashboard.html#storage) có các nút giải phóng chỗ.

::: details Ứng dụng máy tính và di động giữ phiên đã lưu ở đâu
Mỗi phiên đã lưu là một tệp, trong thư mục `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, hoặc cùng đường dẫn đó dưới `$XDG_DATA_HOME`
- iPhone, iPad và Android: bộ nhớ riêng của ứng dụng, không hiện trong ứng dụng Tệp

Ảnh của các phiên nằm trong `saved-state/previews/`. Ảnh đã tải lên và hệ thống thiết kế nằm trong bộ nhớ nội bộ của ứng dụng. Ứng dụng terminal và dòng lệnh [đọc cùng thư mục này](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Lấy lại thứ bạn đã xóa

Nhấn **Hoàn tác** trong thông báo hiện ra sau khi xóa. Muộn hơn, trong vòng 30 ngày:

1. Mở **Thùng rác** trong **Dự án**, trong **Tài sản → Các tệp bạn tải lên** hoặc trong **Cài đặt → Tùy chọn → Bộ nhớ**.
2. Nhấn **Khôi phục** bên cạnh mục đó. Mục trở về thư mục cũ.

Phiên đã lưu, thư mục, tệp tải lên và phông chữ được chuyển vào Thùng rác. Ở đó, phiên vẫn giữ lịch sử phiên bản. **Xóa vĩnh viễn** và **Dọn sạch Thùng rác** xóa hẳn các mục.

::: warning Một số thao tác xóa có hiệu lực ngay
Hệ thống thiết kế, logo hoặc ảnh hồ sơ không được chuyển vào Thùng rác. Dòng lệnh và ứng dụng terminal cũng xóa ngay.
:::

Tệp từ **Xuất dữ liệu của tôi**, hoặc **Khôi phục một bản sao trước đó** trong Sync, có thể đưa trở lại những gì Thùng rác không có.
