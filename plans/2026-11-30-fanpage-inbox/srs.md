# Kênh Fanpage (Meta Business Suite Inbox) - SRS

## System context (C4 L1)

```mermaid
C4Context
  Person(owner, "Chủ fanpage", "Trả lời khách trên fanpage, dùng 4Message hằng ngày")
  Person_Ext(customer, "Khách hàng", "Nhắn tin hoặc bình luận vào fanpage")
  System(app, "4Message", "Electron app trên macOS, mỗi kênh một WebContentsView")
  System_Ext(mbs, "Meta Business Suite", "business.facebook.com/latest/inbox")
  System_Ext(fb, "facebook.com", "Đăng nhập dùng chung, profile của khách")
  System_Ext(browser, "Trình duyệt mặc định", "Mở link ngoài surface")
  Rel(customer, mbs, "Nhắn tin, bình luận")
  Rel(owner, app, "Đọc, trả lời; nhìn số trên Dock")
  Rel(app, mbs, "Tải web app chính thức", "HTTPS")
  Rel(app, fb, "Cookie đăng nhập trong partition persist:fbmess", "HTTPS")
  Rel(app, browser, "shell.openExternal cho link ngoài surface")
```

Bên trong ranh giới: `electron/services.js` (định nghĩa kênh, luật link, các hàm đếm thuần), `electron/main.js` (view, badge, menu) và `electron/service-preload.js` (chặn link khi click). Bên ngoài: web app Business Suite và facebook.com do Meta kiểm soát. Thứ đi qua ranh giới: cookie đăng nhập trong partition `persist:fbmess`, và DOM của trang hộp thư. App chỉ **đọc** DOM, không gửi gì thay người dùng.

Số liệu đo ngày 2026-11-30, bằng script tạm chạy trên bản sao cookie thật. Script không nằm trong repo.
- `document.title` luôn là `Meta Business Suite`. Favicon luôn là `mbs_favicon.png`. Cả hai không mang số chưa đọc.
- Trang tự chuyển sang `/latest/inbox/all/?asset_id=…`, chọn đúng page mà không cần cấu hình gì.
- Mỗi tab kênh là `a[href^="/latest/inbox/<kênh>"]` (`messenger`, `facebook`, `instagram_direct`, `wec`, `instagram`, `all`). Bên trong có `div[role="status"][aria-live="polite"]` với nội dung kiểu `"1 new "`. Lúc đo, tab `facebook` đang có `1 new`.
- Khi trang tải, Business Suite tự mở cuộc hội thoại trên cùng. Đã quan sát: tin "ơi" lúc 12:52 bị mở ngay khi tải trang.

## Requirements

| Id | Type | Pri | Requirement | Rationale | Verify |
|---|---|---|---|---|---|
| REQ-001 | FR | must | `SERVICES` trong `electron/services.js` có kênh `id: 'fanpage'`, `title: 'Fanpage'`, `url: 'https://business.facebook.com/latest/inbox/all/'`, `hideRules: []`, xếp sau `zalo`. | Kênh thứ 5. Thứ tự giữ `⌘1`–`⌘4` của bốn kênh cũ không đổi | Test |
| REQ-002 | FR | must | `isSurface` trả `true` cho mọi URL trên host `business.facebook.com` có path bằng `/latest` hoặc bắt đầu bằng `/latest/`, với kênh `fanpage`. | Chuyển giữa các tab hộp thư và các mục Business Suite phải ở lại trong app | Test |
| REQ-003 | FR | must | `isSurface` trả `false` với kênh `fanpage` cho `www.facebook.com/<profile>`, `business.facebook.com/latestfake` và một host giả dạng `business.facebook.com.evil.com`. | Link "View profile" của khách mở bằng trình duyệt. Prefix phải khớp trọn segment | Test |
| REQ-004 | FR | must | `isSurface` của kênh `messenger` vẫn trả `false` cho `https://business.facebook.com/latest/inbox/all/`. | Luật link của kênh cũ không đổi | Test |
| REQ-005 | FR | must | `bizInboxUnread(snapshot, prev)` trả tổng con số đứng đầu text `[role="status"]` của hai tab `messenger` và `facebook` dưới dạng chuỗi (ví dụ `"3"`), hoặc `null` khi tổng bằng 0. | Người dùng chọn đếm tin nhắn Messenger và bình luận Facebook | Test |
| REQ-006 | FR | must | `bizInboxUnread` bỏ qua status của các tab khác (`instagram_direct`, `instagram`, `wec`, `all`). | Instagram và WhatsApp nằm ngoài phạm vi đếm | Test |
| REQ-007 | FR | must | `bizInboxUnread` trả `prev` khi snapshot không có tab `messenger` lẫn tab `facebook`, tức là trang đang ở mục khác hộp thư hoặc chưa render xong. | Không có tab nghĩa là "chưa biết", không phải "đã đọc hết". Cùng luật với `messengerUnread` | Test |
| REQ-008 | FR | must | `bizInboxUnread` coi status rỗng hoặc không bắt đầu bằng chữ số là 0, không ném lỗi. | Tab không có tin mới thì status rỗng | Test |
| REQ-009 | FR | must | Với kênh có `unreadRule: 'bizInbox'`, `main.js` đọc snapshot tab bằng `executeJavaScript` theo chu kỳ 5 giây, gọi `bizInboxUnread`, rồi cập nhật `rt.unread`, rail, Dock và menu bar giống luồng `page-title-updated`. Số phải cập nhật cả khi đang xem kênh khác hoặc cửa sổ đang ẩn. | Title không mang số nên phải đọc DOM | Demonstration |
| REQ-010 | NFR | must | Đoạn JS đọc snapshot chỉ trả `pathname` của tab và text của `[role="status"]`, không đọc nội dung tin, tên khách hay `asset_id`, và không ghi log. | Chặn PII, đúng lịch sử của repo | Inspection |
| REQ-011 | FR | must | Kênh `fanpage` dùng partition `persist:fbmess`. Khi Messenger đã đăng nhập, mở kênh `fanpage` vào thẳng hộp thư mà không qua màn đăng nhập. | Cùng một tài khoản, người dùng đã xác nhận | Demonstration |
| REQ-012 | FR | should | Menu app có mục "Fanpage" với phím tắt theo vị trí trong các kênh đang bật (`⌘5` khi bật đủ 5 kênh), menu **Kênh** có checkbox "Fanpage" bật/tắt được. | Thao tác giống bốn kênh cũ. `buildMenu()` gán phím theo thứ tự kênh đang bật, không theo slot cố định | Demonstration |
| REQ-013 | FR | must | README có kênh Fanpage ở câu mô tả, ví dụ `FBMESS_SERVICES`, bảng phím tắt ghi `⌘1`–`⌘5` theo thứ tự kênh đang bật. Mục "Hạn chế đã biết" có hai dòng: số chưa đọc của Fanpage đọc từ DOM nên có thể hỏng khi Meta đổi giao diện; Business Suite tự mở cuộc hội thoại trên cùng khi trang tải. | README là thứ người dùng đọc. Hạn chế đã được chấp nhận phải được ghi lại | Inspection |
| REQ-014 | NFR | must | `node electron/selftest.js` và `./docs-check.sh` vẫn xanh sau mọi phase. | Bốn kênh cũ không được đổi hành vi | Test |
| REQ-015 | FR | should | `README.md` mục "Bật/tắt kênh" nói rõ: máy đã có `prefs.json` thì kênh mới (Fanpage) không tự bật, phải tick một lần trong menu **Kênh**. | Phát hiện #3 của audit r1: người dùng bản cũ không thấy tile Fanpage mà README không giải thích | Inspection |
| REQ-016 | FR | could | `electron/preview-rail.js` vẽ được trạng thái đủ 5 kênh (gồm glyph Fanpage), và mô tả công cụ này trong `electron/README.md` khớp số trạng thái nó vẽ. | Phát hiện #2 của audit r1: công cụ soi rail không phủ trạng thái mặc định mới | Inspection |
| REQ-017 | FR | could | `electron/README.md` không còn nhắc `Services.swift` như bản đang giữ đồng bộ, và câu "Ra hai thứ" khớp đúng danh sách đi sau nó. | Phát hiện #4 của audit r1: hai chỗ lệch có từ trước gói Fanpage | Inspection |

## Constraints & assumptions
- Chỉ dùng web app chính thức, không dùng Graph API. Đây là nguyên tắc ghi ở README.
- Tài khoản quản trị fanpage chính là tài khoản Messenger trong app. Người xác nhận: người dùng, ngày 2026-11-30.
- Chỉ có 1 fanpage. Người xác nhận: người dùng.
- `business.facebook.com` đã nằm trong `INTERNAL_HOSTS` qua `facebook.com`, nên được tải trong app và được cấp quyền `notifications`/`media`. Đã kiểm bằng cách đọc `isInternal` và handler quyền trong `main.js`.
- **Giả định chưa có người xác nhận (rủi ro):** tab `messenger` hiện `N new` trong `[role="status"]` khi có tin nhắn chưa đọc, giống tab `facebook`. Phase 3 kiểm bằng Demonstration.
  - **Đã trả lời 2026-11-30:** đạt. Người dùng làm Demonstration Phase 3 trên build thật và xác nhận tab Messenger hiện `N new` khi có tin chưa đọc. Người xác nhận: người dùng. Giả định giữ nguyên làm lịch sử; badge đếm cả tin nhắn Messenger lẫn bình luận Facebook như REQ-005.
- **Giả định chưa có người xác nhận (rủi ro):** `N new` đếm số mục chưa xem trong tab, không đếm số tin. Nếu sai, số trên Dock vẫn khác 0 khi có tin, nên vẫn đạt mục tiêu "biết có khách đang chờ".
