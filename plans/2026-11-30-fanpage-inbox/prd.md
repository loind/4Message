# Kênh Fanpage (Meta Business Suite Inbox) - PRD

## Problem
Fanpage vừa bắt đầu dùng để chăm sóc khách hàng. Hiện tại tin nhắn và bình luận của khách chỉ trả lời được trên trình duyệt, ở `https://business.facebook.com/latest/inbox/all/`, tách khỏi 4Message. Bốn kênh có sẵn (Messenger, Instagram, Threads, Zalo) đều hiện số chưa đọc trên Dock. Fanpage thì không có số nào, nên tin của khách dễ bị bỏ sót, nhất là khi không mở tab trình duyệt đó.

## Users & stakeholders
- Người dùng: chủ app, đồng thời là quản trị viên fanpage. Tài khoản quản trị fanpage chính là tài khoản Facebook đang đăng nhập kênh Messenger trong 4Message (đã xác nhận).
- Người bị ảnh hưởng gián tiếp: khách nhắn hoặc bình luận vào fanpage, vì tốc độ phản hồi phụ thuộc vào việc người dùng có biết có tin mới hay không.
- Bốn kênh hiện có không được thay đổi hành vi.

## Success criteria
- Cột kênh có kênh thứ 5 là "Fanpage". Bấm vào là thấy ngay hộp thư Business Suite của fanpage, không phải đăng nhập lại.
- Khi có tin nhắn Messenger chưa đọc hoặc bình luận Facebook mới gửi tới fanpage, số trên Dock và số cạnh icon menu bar tăng lên, giống các app chat khác.
- Bốn kênh cũ vẫn chạy như trước: `node electron/selftest.js` xanh.

## Out of scope
- Nhiều fanpage, mỗi page một kênh. Trước mắt chỉ có 1 fanpage. Nếu sau này có thêm page thì đổi bằng menu chọn page có sẵn của Business Suite.
- Vùng đăng nhập riêng cho fanpage, hoặc đăng nhập bằng tài khoản Facebook khác.
- Đếm tin Instagram Direct, bình luận Instagram và WhatsApp vào số trên Dock.
- Ẩn thanh menu Business Suite (Bài viết, Quảng cáo, Planner…).
- Vẽ lại app icon. Icon hiện có 4 chấm tượng trưng cho 4 kênh.
- Ngăn Business Suite tự mở cuộc hội thoại trên cùng khi trang tải.
- Tự bật kênh Fanpage trên máy đã có `prefs.json`.
- Dùng Graph API / Pages API. App vẫn giữ nguyên tắc chỉ dùng web app chính thức.

## Anti-goals
- Một trong bốn kênh cũ đổi hành vi: badge, luật link, đăng nhập.
- Link "View profile" của khách hay link facebook.com khác làm kênh Fanpage rời khỏi hộp thư mà không có đường về. Đây là lỗi kênh Messenger đã từng mắc.
- Badge của kênh Fanpage nhấp nháy về 0 khi người dùng đang ở trang Business Suite khác (Bài viết, Quảng cáo) trong khi vẫn còn tin chưa đọc.
- Mã đọc trang ghi nội dung tin nhắn hoặc tên khách vào log. Repo từng phải xoá và tạo lại vì lộ PII.

## Open questions
- Tab Messenger trong hộp thư có hiện `N new` khi có tin nhắn chưa đọc hay không: mới quan sát được trên tab "Facebook comments". Người trả lời: người dùng, bằng bước Demonstration ở Phase 3 với một tin chưa đọc thật.
  - **Đã trả lời 2026-11-30:** có, tab Messenger hiện `N new` khi có tin chưa đọc. Người xác nhận: người dùng, qua Demonstration Phase 3. Badge đếm cả tin nhắn Messenger và bình luận Facebook.
