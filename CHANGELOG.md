# Changelog

Mỗi bản phát hành là một GitHub Release `electron-b<số build>`, số build = số commit
(`git rev-list --count HEAD`). `release-electron.sh` lấy mục trên cùng của file này làm
release notes, nên **viết mục mới trước khi release**.

## b89 — 2026-12-29

### Sửa

- **Badge Messenger không còn đếm thông báo ở quả chuông.** Title `facebook.com/messages`
  giờ cộng cả số thông báo Facebook: đo 2026-12-29, title `(2)` khi chuông có 2 và không có
  chat nào chưa đọc, mở chuông thì số mất; có tin mới thì title tăng 1, chuông giữ nguyên.
  Lần đo 2026-08-08 title chỉ đếm tin nhắn — Facebook đã đổi. App thôi đọc title cho
  Messenger và đếm dòng chat chưa đọc trong thread list (div ẩn `Unread message:` mà
  Facebook đặt cho screen reader), poll 5 giây và đọc ngay khi title đổi, cùng cơ chế với
  badge Fanpage. Không trừ số chuông khỏi title: b73 đã làm thế và badge ra âm khi title đổi
  nghĩa. Chỉ con số rời trang, không đọc tên hay nội dung tin.

  Badge Messenger giờ là số **hội thoại** chưa đọc. Facebook để giao diện tiếng Việt thì chữ
  ẩn khác và badge đứng ở 0 — xem Hạn chế đã biết trong README.

## b87 — 2026-11-30 (beta, nhánh `feat/fanpage-inbox`)

### Thêm

- **Phát hành beta từ nhánh khác `main`.** `release-electron.sh` gắn tag vào đúng commit đã
  build (`--target`) và đánh dấu prerelease khi không ở `main`. `install-electron.sh` nhận tên
  tag để cài một bản cụ thể: `./install-electron.sh electron-b87`.

- **Kênh thứ 5: Fanpage.** Mở hộp thư Meta Business Suite (`business.facebook.com/latest/inbox/all/`)
  của fanpage trong cùng cửa sổ, dùng chung đăng nhập Messenger (partition `persist:fbmess`) nên
  không phải đăng nhập lần hai. Phím tắt theo thứ tự kênh đang bật, nên `⌘1`–`⌘4` của bốn kênh
  cũ giữ nguyên khi bật đủ 5 kênh. Mục Fanpage xếp cuối, sau Zalo.

  Link trong `/latest` (Bài viết, Planner…) ở lại trong app. Link ra ngoài, như "View profile"
  của khách trên `www.facebook.com`, mở bằng trình duyệt. Host khớp chính xác
  `business.facebook.com`, nên `business.facebook.com.evil.com` và `/latestfake` không lọt.

- **Số chưa đọc của Fanpage lên Dock và menu bar.** Title của Business Suite luôn là
  `Meta Business Suite`, không mang số (đo 2026-11-30), nên app đọc DOM: mỗi 5 giây `main.js`
  lấy text `[role="status"]` của tab Messenger và tab Facebook comments trong hộp thư rồi cộng
  lại (hàm thuần `bizInboxUnread`). Instagram và WhatsApp không được đếm. Rời khỏi hộp thư sang
  Bài viết hay Quảng cáo thì tab biến mất và badge giữ số cũ, không về 0.

  Dữ liệu hội thoại không rời renderer: hàm `bizTabSnapshot` lọc hai tab ngay trong trang,
  nên pathname của link từng hội thoại (chứa mã hội thoại của khách) không bao giờ được trả
  về main process. Đoạn JS chỉ trả `pathname` của hai tab và text status, không đọc nội dung
  tin và không ghi log. Trước đó `main.js` nhận cả link hội thoại rồi mới lọc; audit r1 bắt
  được chỗ này và `selftest.js` giờ có cổng bảo đảm hàm tự chứa (serialize sang trang được).

  Người dùng đã kiểm trên máy thật: tab Messenger hiện `N new` khi có tin chưa đọc, và badge
  cập nhật cả khi đang xem kênh khác hoặc cửa sổ ẩn, nên không cần `backgroundThrottling: false`.

### Ghi chú

- **Máy đã có `prefs.json` phải bật Fanpage một lần** trong menu **Kênh**: kênh mới không tự bật.
  README mục **Bật/tắt kênh** nay ghi rõ điều này.
- `electron/preview-rail.js` vẽ thêm rail 5 kênh (`/tmp/rail-{light,dark}-{1,2,4,5}.png`), nên
  glyph Fanpage soi được bằng công cụ của repo. `electron/README.md` bỏ hai chỗ lệch có từ
  trước (`Services.swift`, câu "Ra hai thứ").
- Hạn chế mới (README, mục **Hạn chế đã biết**, số 8 và 9): số của Fanpage đọc từ DOM nên có thể
  sai hoặc đứng im khi Meta đổi giao diện; Business Suite tự mở cuộc hội thoại trên cùng khi
  trang tải, tin đó coi như đã đọc và không vào badge.
- Icon chưa vẽ lại: bốn chấm 2×2 vẫn là thiết kế gốc lúc 4 kênh.
- Gói thiết kế và các chỗ build lệch thiết kế: `plans/2026-11-30-fanpage-inbox/`.

## b75 — 2026-10-10

### Thêm

- **Chuột phải vào ảnh → Copy ảnh / Lưu ảnh…** Hoạt động ở cả bốn kênh. Copy đưa bitmap vào
  clipboard, ⌘V dán được sang Notes/Preview/Slack; Lưu mở Save panel, mặc định `~/Downloads`
  với tên file đã chuẩn hoá theo mime. Chuột phải chỗ không phải ảnh thì app không chen vào,
  trang tự xử như cũ.

  Electron **không** tự dựng context menu như Chrome — nó chỉ phát event rồi để app quyết,
  nên trước đây chuột phải vào ảnh trong chat không ra gì.

  Ảnh trong Messenger/Instagram/Threads thường bị element khác phủ lên, làm Chromium trả
  `hasImageContents = false`. App dò `elementsFromPoint` tìm `<img>`, và lúc copy thì tạm
  tắt `pointer-events` của lớp phủ để hit-test của `copyImageAt` chạm được tới ảnh. Hai
  đường khác đều đã đo và đều chết: `nativeImage` không decode webp/gif (Meta serve webp là
  chính), còn vẽ ra canvas thì `toDataURL` ném `SecurityError` vì ảnh CDN không có CORS.
  Số đo đầy đủ: `plans/2026-08-24-copy-image/design.md`.

- **Probe mới `--probe-image`** — 15 assert cho cơ chế menu ảnh, gồm cả ca ảnh bị lớp phủ
  che: copy phải ra bitmap đúng kích thước trong clipboard, và `pointer-events` phải được
  trả lại. Nằm ngoài ràng buộc thứ tự của ba probe kia vì không đụng `prefs.json`.

### Sửa

- **`--probe-image` không còn FAIL oan trên máy chưa đăng nhập.** Khối assert chạy trên
  view riêng ghim vào trang tĩnh thay vì mượn view của kênh. Máy chưa login thì Messenger
  nhảy redirect liên tục (`login.php` → `index.php` → …); mỗi lần điều hướng là một renderer
  mới, nên `<img>` vừa chèn biến mất và `sendInputEvent` bắn vào widget đã chết — không
  event `context-menu` nào tới nơi và **11 assert FAIL cùng lúc**, đọc y hệt một lỗi tính
  năng thật.

  Đo 2026-10-10 trên máy chưa đăng nhập: trước 11 FAIL, sau 15/15 PASS, không đổi một dòng
  code tính năng nào. Positive control đã chạy — phá `SAVABLE_PROTOCOLS` và phá luật
  `minSide` thì `selftest.js` fail đúng chỗ, nên bộ kiểm không phải loại "báo sạch vì không
  kiểm gì".

  View probe dựng qua `makeServiceView` chứ không `new WebContentsView` tay: handler
  `wc.on('context-menu')` — thứ đang được kiểm — nằm trong đó.

### Ghi chú

- `--probe-image` chạy trên `userData` **thật** (cần session đăng nhập mới đo được ảnh chat
  thật), nên **thoát app trước khi chạy**. Nó cướp focus và **ghi đè clipboard**.

## b74 — 2026-08-08

### Sửa

- **Badge không còn biến mất khi đang có tin chưa đọc.** b73 trừ số thông báo Facebook khỏi
  số trong title, nhưng title **chỉ đếm tin nhắn** — phép trừ đó cho kết quả âm và xoá sạch
  badge. Ai có nhiều thông báo chưa xem thì gần như không bao giờ thấy badge tin nhắn nữa.

  Đo 2026-08-08: title `"(1) Messenger | Facebook"` trong khi chuông mang **6** thông báo và
  thread list có đúng **1** dòng `"Unread message"`. Nếu title gộp thông báo thì nó đã phải
  là `(7)`. Kết luận của b73 dựa trên ba mẫu đo, trong đó lần title `(1)` tình cờ trùng lúc
  chuông có số — trùng hợp bị đọc thành nhân quả.

  Nay bỏ hẳn phép trừ, không còn đọc DOM nút chuông nữa.

### Giữ nguyên từ b73

- Badge vẫn không chớp tắt: title flash `"Ai đó messaged you"` vẫn được hiểu là "chưa biết"
  thay vì "đã đọc hết". Phần này đo bằng log title thật và vẫn đúng.

## b73 — 2026-08-08

### Sửa

- **Badge không còn đếm thông báo Facebook.** Số trên icon Dock và menu bar chỉ tính tin
  nhắn Messenger. Trước đây một thông báo fanpage (like, comment, bài mới) cũng đẩy badge
  lên như thể có tin nhắn mới.

  Nguyên nhân: app đọc số chưa đọc từ `document.title`, mà `(N)` trong title của
  `facebook.com` là **tổng badge toàn site** — tin nhắn cộng thông báo. Chỗ đọc badge được
  viết cho title của `messenger.com` (`"(3) Chats · Messenger"`) và không được soát lại khi
  surface đổi sang `facebook.com/messages` hồi 2026-07-28. Nay trừ đi số trên chuông thông
  báo, đọc từ `[aria-label="Notifications"]`.

- **Badge không còn chớp tắt.** Facebook nhấp nháy title mỗi 2 giây sang dạng
  `"Ai đó messaged you"`, không mang số — app đọc thành 0 rồi xoá badge, 2 giây sau lại
  hiện. Nay dạng title đó được hiểu là "chưa biết" và giữ nguyên badge; chỉ title nghỉ
  (`"Messenger | Facebook"`) mới xoá.

### Ghi chú

- Không đọc được nút chuông thì **không trừ** — thà badge cao hơn thực còn hơn nuốt mất tin
  nhắn.
- Cả hai luật đo trên tài khoản thật ngày 2026-08-07; `electron/selftest.js` kiểm bằng
  chính các chuỗi title lấy từ log đo, không phải chuỗi bịa cho khớp hàm.
- Luật gắn với **surface** `facebook.com`, đánh dấu bằng `unreadRule: 'facebook'` trong
  `electron/services.js`. Đổi kênh Messenger về `messenger.com` thì bỏ cờ đó đi.
