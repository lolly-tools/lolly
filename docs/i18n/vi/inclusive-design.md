# Thiết kế hòa nhập

Bạn có thể giảm chuyển động, tăng độ tương phản, phóng to chữ, ẩn các bản xem trước nhiều màu và dùng Lolly bằng hơn 25 ngôn ngữ. Các cài đặt này thay đổi ứng dụng và để nguyên bản xuất của bạn.

*Cập nhật lần cuối: 30 tháng 12 năm 2026*

> **Tinh thần của chúng tôi.** Cộng đồng nguồn mở có tất cả chúng ta. Phần mềm
> mà ai cũng đọc, chạy và sửa được chỉ xứng với sự cởi mở đó khi ai cũng thật sự
> dùng được, dù họ thấy, nghe, tiếp nhận, nói hay tin điều gì. Vì vậy chúng tôi
> xem việc điều chỉnh cho phù hợp là một cách trân trọng, không bao giờ là sự
> thỏa hiệp: một tùy chọn khiến Lolly êm hơn, vang hơn, lớn hơn hay quen thuộc
> hơn với ai đó không phải là phiên bản kém đi của sản phẩm. Đó chính là sản
> phẩm, đến gặp thêm một người trong chúng ta ở đúng nơi họ đang đứng.

::: cards
- <!--i:eti-sliders--> **[Bốn công tắc, một thẻ](#accessibility-settings)** Reduce motion, High contrast, Large text và Hide colourful previews. Mỗi công tắc đều tắt cho đến khi bạn bật và không công tắc nào chạm tới canvas hay bản xuất.
- <!--i:eti-volume--> **[Êm hơn hoặc phong phú hơn](#turning-it-down-turning-it-up)** Giảm bớt giao diện, hoặc tăng âm thanh và nhạc. Mỗi lớp có công tắc riêng.
- <!--i:eti-globe--> **[Ngôn ngữ của bạn](#your-language)** Hơn 25 ngôn ngữ, bố cục từ phải sang trái và mọi ngôn ngữ đều được liệt kê bằng chữ viết của chính ngôn ngữ đó.
:::

<!--i:eti-pen-tool-->
## Thiết kế của bạn vẫn là của bạn

Lolly là công cụ sáng tạo: mọi người đến đây để làm ra những thứ đại diện cho mình. Từ đó có quy tắc cho mọi điều chỉnh bên dưới: **điều chỉnh ứng dụng không bao giờ điều chỉnh thiết kế của bạn**.

Các tùy chọn trợ năng đổi kiểu cho giao diện của chính Lolly: menu, thẻ, điều hướng và chữ. Chúng được xây dựng để không bao giờ chạm vào canvas của công cụ hay các bước xuất, còn kiểm thử tự động sẽ làm hỏng bản dựng nếu kiểu của một tùy chọn chạm tới một trong hai nơi đó.

<!--i:eti-sliders-->
## Cài đặt trợ năng

Lolly theo các tín hiệu của nền tảng, như chế độ tối của hệ thống và tùy chọn giảm chuyển động. Các trường nhập cũng theo chế độ tăng tương phản và chế độ màu bắt buộc của hệ thống, còn ứng dụng iPhone và iPad theo cỡ chữ của hệ thống. Ngoài ra, Lolly có bốn tùy chọn riêng, mặc định tắt, trên một thẻ đơn giản trong **Cài đặt**:

- <!--i:pause--> **Reduce motion** tắt các hiệu ứng chuyển, trượt và những chuyển động trang trí trong ứng dụng. Tùy chọn này không bao giờ ghi đè cài đặt giảm chuyển động của hệ điều hành: chỉ cần một trong hai là đủ để ứng dụng êm lại, còn khi tắt công tắc của Lolly thì cài đặt hệ thống quyết định. Khi bật, thao tác vuốt lúc trình chiếu vẫn đổi slide, chỉ là slide không trượt theo ngón tay. Bản xuất có chuyển động vẫn chuyển động đúng như thiết kế.
- <!--i:sunburst--> **High contrast** làm đậm đường viền, chữ và vòng tiêu điểm quanh thiết kế. Chữ vẽ bằng màu chính của hệ thống thiết kế đạt APCA Lc 75, còn vòng tiêu điểm bàn phím dày lên 3px với một dải màu trang ở mỗi bên. Màu thương hiệu và canvas giữ nguyên như bạn đã đặt.
- <!--i:font--> **Large text** phóng to chữ và biểu tượng của ứng dụng thêm một phần năm, hàng trên cùng và các điều khiển chuẩn cũng lớn theo để vừa. Tài liệu cũng theo tùy chọn này, trong ứng dụng và tại lolly.tools/info. Trên iPhone hoặc iPad có cỡ chữ hệ thống lớn hơn, cỡ lớn hơn trong hai cỡ được áp dụng.
- <!--i:eyeoff--> **Hide colourful previews** thay hình xem trước trong thư viện công cụ bằng các thẻ êm mắt chỉ có biểu tượng và chữ, đồng thời làm dịu ảnh thu nhỏ của dự án bằng cách giảm một nửa màu và độ tương phản, để vẫn nhận ra mà không bị rối màu. Màu đầy đủ trở lại ngay khi bạn vào một công cụ, nên hình ảnh kích thích mạnh chỉ xuất hiện ở nơi bạn chọn để làm việc.

![Thẻ Trợ năng trong Cài đặt: bốn công tắc đơn giản - Reduce motion, Hide colourful previews, High contrast và Large text - mỗi công tắc có một gợi ý, tiếp theo là lựa chọn Tay thuận Phải hoặc Trái và công tắc Âm thanh với thanh trượt Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Reduce motion giữ yên những gì
Khi giảm chuyển động, dù từ hệ thống hay từ công tắc của Lolly:

- lời chào lần đầu cho thấy cây kẹo mút đã vẽ xong, thay vì vẽ dần;
- biểu tượng Lolly đứng yên khi đọc tệp hoặc áp dụng diện mạo, các con vật vẽ nét trong những phòng trống cũng đứng yên;
- các bìa động trong thư viện công cụ giữ một hình tĩnh, còn trên điện thoại Cover Flow không phát tiếng tách khi bìa đi qua giữa;
- con số thu phóng của Lolly Design đổi ngay thay vì cuộn;
- hình trực quan của trình phát Neurospicy không khởi động và các thanh đo mức nằm phẳng;
- nút xáo trộn của trình tạo nhạc không quay nữa;
- Jelly effects và Wobbly windows, khi bạn bật, cũng theo cài đặt này;
- các trang tài liệu đọc cùng công tắc này.
:::

Cùng thẻ này có **Tay thuận**. Trên điện thoại gập, iPhone Duo hoặc màn hình cảm ứng gần vuông, nơi Lolly hiện công cụ thành hai ngăn, các điều khiển nằm ở phía ngược với tay bạn dùng để vẽ ([Điện thoại gập và iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Bạn có thể đặt ngay bây giờ: [mở cài đặt Trợ năng](/#/settings?focus=a11y-section). Trong Cài đặt, Trợ năng có mục riêng ở danh sách bên, còn chức năng tìm kiếm của ứng dụng tìm ra từng công tắc theo những từ mọi người hay dùng, như chuyển động, tương phản hay chữ to hơn, để người gần như không đọc được trang hiện tại vẫn tìm thấy các công tắc.

Ngoài các tùy chọn đó, ứng dụng được xây dựng để dùng được với bàn phím và trình đọc màn hình:

- **Tên và trạng thái.** Các điều khiển có tên trợ năng và trạng thái nhấn, các thay đổi được thông báo cho trình đọc màn hình.
- **Đường đi bằng bàn phím.** Liên kết **Skip to content** đưa tiêu điểm tới nội dung của trang. Các lớp phủ đóng bằng Escape, công cụ vẽ dùng phím đơn, các phím mũi tên nhích phần bạn đã chọn và tiêu điểm bàn phím luôn nhìn thấy, càng rõ hơn khi bật tương phản cao.
- **Cover Flow.** Khi bạn di chuyển Cover Flow trong thư viện công cụ, trình đọc màn hình đọc tên công cụ ở giữa và vị trí của nó, như “Biểu đồ, 2 trên 6”, khi các bìa đã dừng hẳn.
- **Lời chào lần đầu.** Đây là một thẻ nhỏ ở góc thư viện công cụ, không phải hộp thoại, nên không chiếm tiêu điểm: bàn phím đi tới nút của thẻ theo thứ tự đọc và Escape cất lời chào đi.
- **Mở tài liệu đã lưu.** Công cụ chỉ được đọc tên khi trình biên tập đã nhận thao tác, nên những gì bạn gõ ngay sau đó không bị mất. Thẻ đang mở đặt tiêu điểm vào tiêu đề, để phím cách hoặc Enter bấm nhầm không hủy việc mở.
- **Mặt số trên điện thoại.** Các thước xoay mà Lolly Darkroom hiện trên điện thoại là thanh trượt chuẩn với công nghệ hỗ trợ, dùng được các phím mũi tên, Page Up, Page Down, Home và End.
- **Màu nhấn dễ đọc.** Chữ và biểu tượng mà ứng dụng vẽ bằng màu chính của hệ thống thiết kế dùng sắc độ đạt tỷ lệ 4,5:1 trở lên trên các bề mặt của ứng dụng.

<!--i:eti-volume-->
## Giảm bớt, hoặc tăng thêm

Người đa dạng thần kinh không phải là một nhóm có cùng một nhu cầu. Cùng một bộ não thấy quá tải trước cả bức tường ảnh thu nhỏ sặc sỡ vào một ngày khó khăn lại có thể tìm kích thích mạnh vào ngày khác, nên Lolly hỗ trợ cả hai chiều và luôn để bạn tự bật:

- <!--i:moon--> **Giảm bớt.** Reduce motion và Hide colourful previews đưa giao diện về biểu tượng, chữ và một màu nhấn. Việc di chuyển trong ứng dụng trở nên êm hơn với người có ADHD, người tự kỷ và người mắc chứng khó đọc, những người thấy khó lướt qua hình ảnh dày đặc và đa dạng. Không thứ gì bạn cần (mục yêu thích, ghim, thao tác) bị lấy đi trong cách trình bày êm hơn này.
- <!--i:neurobeat--> **Tăng thêm.** Chế độ Neurospicy là một lớp cảm giác có chủ đích, gồm nhạc tập trung Lolly soạn ngay trong lúc phát, bộ trộn không khí với các lớp âm nền chỉnh mức riêng, hình trực quan và hiệu ứng âm thanh giao diện, dành cho người tập trung tốt nhất khi có nhiều kích thích. Chế độ này mặc định tắt và không bao giờ phát trước khi bạn yêu cầu.
- <!--i:sliders--> **Âm thanh có hình dạng.** Có người khó chịu với tiếng ướt, tiếng bong bóng, người khác lại khó chịu với tiếng tách và tiếng cào, nên một thanh trượt dưới công tắc Âm thanh đưa mọi âm thanh giao diện đi giữa hai đầu: tiếng giọt tròn và âm trầm ở đầu Bouba, tiếng tách khô và tiếng kim loại ở đầu Kiki, tiếng chuông ở giữa. Mỗi đầu bỏ hẳn chất liệu của đầu kia và không âm thanh giao diện nào dùng giọng người.
- <!--i:sliders--> **Âm thanh tách riêng được.** Mỗi lớp nghe được có công tắc riêng, nên “hình êm, tiếng phong phú” hay ngược lại đều được.

![Thẻ tiện ích trên màn hình rộng bằng điện thoại: ô êm mắt gồm biểu tượng và chữ, vẫn giữ các nút yêu thích, ghim và thông tin](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Trình phát Neurospicy gắn phía trên ứng dụng: tên bản nhạc và các nút phát kèm nút âm lượng, âm lượng Effects riêng và bộ trộn Atmosphere đang tăng Wind, Birdsong và Crickets](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Hình trực quan mở phía trên ứng dụng, vẽ nhạc thành một trường chuyển động, có nút phát và âm lượng riêng](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Ngôn ngữ của bạn

- <!--i:globe--> Giao diện và tài liệu của Lolly được dịch sang hơn 25 ngôn ngữ và chúng tôi **ưu tiên ngôn ngữ theo số người nói**, không theo doanh thu thị trường: tiếng Hindi, Bengal, Urdu và Indonesia đến cùng đợt với tiếng Pháp và tiếng Đức.
- <!--i:convert--> Chữ viết từ phải sang trái, như chữ Ả Rập, có bố cục từ phải sang trái đầy đủ.
- <!--i:layers--> Các ngôn ngữ là riêng biệt, không thay thế cho nhau. Tiếng Indonesia và tiếng Mã Lai có danh mục riêng, tiếng Trung phồn thể và giản thể có danh mục riêng. Thuộc tính ngôn ngữ được đặt trước lần vẽ đầu tiên, nên chữ Hán và phông dự phòng của từng hệ chữ hiện đúng theo ngôn ngữ của bạn, không phải theo một ngôn ngữ trông giống.
- <!--i:checklist--> Menu ngôn ngữ liệt kê mỗi ngôn ngữ bằng tên và chữ viết của chính ngôn ngữ đó, có thể sắp xếp theo số người nói, nên bạn không cần biết tên tiếng Anh để tìm ra ngôn ngữ của mình. Khi ngôn ngữ trình duyệt khác với Lolly, lời chào lần đầu cũng đưa ra lựa chọn ngôn ngữ.

Phần chữ mới đến với các ngôn ngữ khác trong đợt dịch tiếp theo. Phần chữ thêm sau đợt gần nhất vẫn là tiếng Anh cho đến lúc đó.

![Cài đặt giao diện bằng tiếng Ả Rập trên màn hình rộng bằng điện thoại: bố cục từ phải sang trái đầy đủ, không phải bản lật gương làm cho có](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Hòa nhập văn hóa

- <!--i:palette--> lolly.tools mở ra với [Lolly Demo](/info/lolly-demo.html), hệ thống thiết kế mẫu của chính Lolly, còn Lolly Starter trung tính chỉ cách một lần chuyển. Lolly tồn tại để bản sắc, bảng màu và kiểu chữ của bạn thay cho của chúng tôi chỉ trong vài phút.
- <!--i:pentool--> Phông chữ tải lên và phông Google được tạo hình đúng cho từng hệ chữ, nên tên riêng, dấu phụ và văn bản không phải Latin được xuất thành đường nét vẽ đúng, thay vì ô trống thiếu chữ hay chữ thay thế. Những hệ chữ Lolly chưa có phông, như Tamil, Ethiopia hay Syriac, được đưa vào PDF, EPS hoặc WMF thành hình ảnh của chữ; [ghi chú phát hành 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) liệt kê các trường hợp.
- <!--i:sparkle--> Emoji trong văn bản được vẽ từ bộ bạn chọn, không phải từ bộ nào máy tình cờ có, và mỗi bộ có ghi công riêng. Khi thương hiệu tô lại màu cho emoji, tông da, cờ và ký hiệu tùy chỉnh mặc định giữ màu riêng.
- <!--i:people--> Phần chữ tránh thành ngữ và những cách nói gắn với một nền văn hóa vì khó dịch, còn người dịch nhận các chuỗi không lẫn mã đánh dấu.

<!--i:eti-monitor-->
## Lolly cần gì để chạy

Ứng dụng web cần WebGPU để khởi động: một trình duyệt tạo được adapter và thiết bị WebGPU, qua HTTPS. Một số thiết bị và trình duyệt cũ vì thế không dùng được và Lolly giải thích yêu cầu này trước khi mở công cụ. Thông báo liệt kê những trình duyệt dùng được, còn [Môi trường được hỗ trợ](/info/supported-environments.html) liệt kê những gì đã kiểm tra.

<!--i:eti-shield-check-->
## Cam kết đạo đức

- <!--i:lock--> **Riêng tư từ kiến trúc.** Công việc của bạn ở lại trên thiết bị, trong mã nguồn không có trình theo dõi hay phân tích, còn vài điểm chạm mạng được liệt kê trong [Chính sách quyền riêng tư](/info/privacy.html). Tùy chọn trợ năng và ngôn ngữ được lưu trên thiết bị của bạn, chỉ được sao chép vào bản sao lưu hoặc bản sao Sync do chính bạn tạo: khuyết tật hay ngôn ngữ của một người không bao giờ là dữ liệu đo từ xa. Ứng dụng có tải bản dịch cho ngôn ngữ của bạn từ địa chỉ của mình, như mọi phần khác của ứng dụng.
- <!--i:server--> **Máy chủ của tổ chức là chuyện riêng.** Máy chủ Lolly Work, do một tổ chức vận hành cho thành viên, có thể lưu các sự kiện sử dụng gồm những nhãn như id công cụ, ở mức tổ chức đặt, từ ứng dụng khách mà tổ chức kết nối. Hiện nay các ứng dụng của Lolly không gửi sự kiện nào tới đó và những sự kiện ấy không bao giờ có cài đặt trợ năng hay ngôn ngữ; xem [Đo từ xa và bảng điều khiển](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Xuất xứ.** Bản xuất có thể có Content Credentials và nội dung do AI tạo được dán nhãn đúng như vậy. Người xem đáng được biết phương tiện được làm ra thế nào, còn người sáng tạo đáng có công cụ chứng minh thiết kế là của mình. Xem [Quan điểm AI của chúng tôi](/info/ai-stance.html).
- <!--i:check--> **Không dùng chiêu trò giao diện.** Tùy chọn là những công tắc đơn giản, tắt cho đến khi bạn chọn, và các quy ước của nền tảng (cuộn gốc, phím tắt trình duyệt, hộp thoại chuẩn) được tôn trọng.
- <!--i:convert--> **Tốt cho công việc của mọi người.** Chính những đặc điểm khiến công cụ dùng được vào một ngày khó khăn cũng khiến công cụ nhanh hơn vào mọi ngày khác. Công cụ đặt ràng buộc trước gần như không tốn sự chú ý của bạn cho những lựa chọn mà mẫu đáng ra đã quyết định, còn kết xuất trên thiết bị giúp bạn làm việc được khi mạng kém hoặc máy bị khóa chặt. [So sánh Lolly](/info/positioning.html) trình bày kỹ hơn.

<!--i:eti-flask-->
## Kiểm thử buộc chúng tôi giữ lời

Thiết kế hòa nhập ở đây là một chính sách có kiểm thử. Engine, các shell và công cụ cộng đồng đều công khai, nên mọi tuyên bố trên trang này đều kiểm tra được trong mã nguồn, còn kiểm thử làm hỏng bản dựng khi một tuyên bố bị vi phạm:

- mỗi thuộc tính trợ năng chỉ thêm vào, nên khi không bật gì thì trải nghiệm thông thường không đổi;
- không kiểu của tùy chọn nào chạm tới canvas của công cụ hay các bước xuất;
- hai bản sao mà ứng dụng giữ cho mỗi tùy chọn luôn khớp nhau.

Khi việc hỗ trợ và một tính năng xung đột, chúng tôi thiết kế lại tính năng. Khi cài đặt “ẩn bản xem trước” cũng làm ẩn các thao tác trên thẻ tiện ích, cách sửa là giữ lại các thao tác.

Nếu có gì trong Lolly khiến bạn bị loại ra, dù là thiếu một ngôn ngữ, một lúc quá tải hay một giả định chúng tôi vô tình đưa vào, thì đó là lỗi. Hãy cho chúng tôi biết: [fitzy@suse.com](mailto:fitzy@suse.com).
