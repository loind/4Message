# Kênh Fanpage (Meta Business Suite Inbox) - Phases

**Goal:** Thêm kênh thứ 5 "Fanpage" mở hộp thư Meta Business Suite của fanpage, dùng chung đăng nhập Messenger, và cộng tin nhắn Messenger + bình luận Facebook chưa đọc vào số trên Dock.

**Gate (every phase):**
```
node electron/selftest.js
./docs-check.sh
```

## Phase 1 - Kênh Fanpage và luật link
- **Requirements:** REQ-001, REQ-002, REQ-003, REQ-004
- **Acceptance:**
  - REQ-001: `selftest.js` có assert entry `fanpage` đúng `id`, `title`, `url`, `hideRules.length === 0`, và là phần tử cuối sau `zalo`. Lệnh `node electron/selftest.js` (Test) xanh và in `5 services`.
  - REQ-002: `selftest.js` (Test) assert `isSurface` đúng cho `https://business.facebook.com/latest/inbox/all/?asset_id=1`, `https://business.facebook.com/latest/posts` và `https://business.facebook.com/latest`.
  - REQ-003: `selftest.js` (Test) assert `isSurface` sai cho `https://www.facebook.com/some.page`, `https://business.facebook.com/latestfake` và `https://business.facebook.com.evil.com/latest/`, với kênh `fanpage`.
  - REQ-004: `selftest.js` (Test) assert `!isSurface('https://business.facebook.com/latest/inbox/all/', messenger)`.
- **Gate:** `node -e "process.exit(require('./electron/services').SERVICES.some(s => s.id === 'fanpage') ? 0 : 1)"`
- **Depends on:** none
- **Notes:** gate red now: EXIT=1 (chưa có `fanpage`). Chỉ sửa `electron/services.js`, `electron/selftest.js` và `electron/rail.html`. `selftest.js` đã có cổng bắt mỗi service phải có glyph trong `GLYPHS` của `rail.html`, nên thêm glyph `fanpage:` (hình cửa hàng, một màu, tô đặc, không stroke, giống 4 glyph hiện có) là bắt buộc. Chưa thêm `unreadRule` ở phase này.

## Phase 2 - Hàm đếm số chưa đọc `bizInboxUnread`
- **Requirements:** REQ-005, REQ-006, REQ-007, REQ-008
- **Acceptance:**
  - REQ-005: `selftest.js` (Test) assert snapshot `[{path:'/latest/inbox/messenger',status:'2 new '},{path:'/latest/inbox/facebook',status:'1 new '}]` → `'3'`, và khi cả hai status rỗng → `null`. Entry `fanpage` có `unreadRule: 'bizInbox'` và `bizInboxUnread` được export từ `services.js`.
  - REQ-006: `selftest.js` (Test) assert status `'5 new'` ở các path `/latest/inbox/instagram_direct`, `/latest/inbox/instagram`, `/latest/inbox/wec` và `/latest/inbox/all` không được cộng vào tổng.
  - REQ-007: `selftest.js` (Test) assert snapshot `[]` với `prev = '4'` → `'4'`, và snapshot chỉ có tab `instagram_direct` với `prev = '4'` → `'4'`.
  - REQ-008: `selftest.js` (Test) assert status `''`, `'new'` và `'abc'` được tính là 0, không ném lỗi.
- **Gate:** `node -e "process.exit(typeof require('./electron/services').bizInboxUnread === 'function' ? 0 : 1)"`
- **Depends on:** Phase 1
- **Notes:** gate red now: EXIT=1 (chưa có export). Hàm thuần, không đụng `main.js`. Status mẫu trong test giữ đúng định dạng đã đo (`"1 new "` có dấu cách cuối), không có PII.

## Phase 3 - Nối badge Fanpage vào Dock
- **Requirements:** REQ-009, REQ-010, REQ-011
- **Acceptance:**
  - REQ-009: Demonstration trên app vừa build (`./build-electron.sh --run`): bật Fanpage trong menu **Kênh** và để kênh tải xong. Mở một hội thoại khác, nhờ người nhắn 1 tin vào fanpage và không bấm vào. Trong 10 giây, số trên Dock và số trên tile Fanpage tăng thêm 1. Sau khi mở tin đó, số giảm về như cũ. Làm lại với 1 bình luận mới trên bài của page. Mở mục "Content" (`/latest/posts`) thì số không về 0. Lặp lại bước gửi tin khi đang xem kênh Messenger, và một lần khi cửa sổ đang ẩn (`⌘W`): số trên Dock vẫn tăng trong 30 giây. Nếu không tăng thì đặt `backgroundThrottling: false` cho riêng view Fanpage, chạy `./measure.sh` trước và sau, đưa hai số CPU cho người dùng xem rồi mới đóng phase.
  - REQ-010: Inspection `main.js`: đoạn JS chỉ trả `pathname` và text `[role="status"]`, không có `console.log` nội dung snapshot. `setInterval` được `clearInterval` khi view bị đóng.
  - REQ-011: Demonstration: Messenger đã đăng nhập, bấm tile Fanpage → vào thẳng `business.facebook.com/latest/inbox/…`, không có màn đăng nhập.
- **Gate:** `grep -q "bizInboxUnread" electron/main.js`
- **Depends on:** Phase 2
- **Notes:** gate red now: EXIT=1. **Người dùng làm Demonstration**, không phải agent. Agent build (`./build-electron.sh`) và chạy mọi kiểm tra tự động, rồi dừng và nhắn người dùng kèm các bước cần làm. Phase chỉ đóng khi người dùng báo đạt. Agent không tự thoát 4Message đang chạy. Demonstration cần máy thật đã đăng nhập, phải thoát bản 4Message đang chạy (khoá profile), và cần một người thứ hai gửi tin. Không chạy song song với Phase 4, vì Phase 4 cũng dùng app build trên profile thật. Điều kiện dừng và báo lại, không tự đổi cách đếm: (1) tab `messenger` không hiện `N new` khi có tin chưa đọc; (2) số không giảm sau khi mở tin; (3) số cập nhật chậm hơn 30 giây. Hai kết quả sau thì vẫn pass, chỉ ghi vào "Hạn chế đã biết": `N new` tự hết khi chỉ chuyển sang tab đó mà chưa mở tin; cập nhật chậm hơn 10 giây nhưng không quá 30 giây.

## Phase 4 - Phím tắt, menu Kênh và README
- **Requirements:** REQ-012, REQ-013, REQ-014
- **Acceptance:**
  - REQ-012: Demonstration: bật đủ 5 kênh, menu app có "Fanpage" với `⌘5`; chỉ bật Messenger + Fanpage thì Fanpage là `⌘2`. Bỏ tick "Fanpage" trong menu **Kênh** thì tile biến mất, tick lại thì tile hiện lại.
  - REQ-013: Inspection `README.md`: có Fanpage trong câu mô tả, trong ví dụ `FBMESS_SERVICES`, trong bảng phím tắt (`⌘1`–`⌘5`, theo thứ tự kênh đang bật), và hai dòng mới trong "Hạn chế đã biết" như REQ-013 mô tả.
  - REQ-014: Test: shared gate xanh (`node electron/selftest.js`, `./docs-check.sh`) trên trạng thái cuối của nhánh.
- **Gate:** `grep -q "business.facebook.com" README.md`
- **Depends on:** Phase 3
- **Notes:** gate red now: EXIT=1. Phải chạy sau Phase 3 để README mô tả đúng cách badge đã làm. Demonstration REQ-012 do người dùng làm, cùng cách với Phase 3, và dùng chung app build và profile thật với Phase 3, nên không chạy song song với Phase 3.

## Phase 6 - Dọn tài liệu và công cụ preview rail (audit r1)
- **Requirements:** REQ-015, REQ-016, REQ-017
- **Acceptance:**
  - REQ-015: Inspection `README.md` mục "Bật/tắt kênh": có câu nói máy đã có `prefs.json` không tự bật kênh mới, cách bật là tick trong menu **Kênh**.
  - REQ-016: Inspection `electron/preview-rail.js` có vẽ trạng thái 5 kênh; `electron/README.md` mô tả đúng số file/trạng thái công cụ sinh ra.
  - REQ-017: Inspection `electron/README.md`: không còn câu "giữ giống `Services.swift`"; câu "Ra hai thứ" (hoặc câu thay thế) khớp danh sách đi sau.
- **Gate:**
  - `grep -q "không tự bật" README.md`
  - `! grep -q "Services.swift" electron/README.md`
- **Depends on:** Phase 5
- **Notes:** thêm sau audit r1 theo quyết định người dùng ngày 2026-11-30 ("làm luôn"). gate red now: cả hai lệnh EXIT=1. Phase 5 (fix REQ-010) do orchestrator thêm từ phát hiện #1, không ghi ở đây vì REQ-010 đã thuộc Phase 3.

## Kết quả build

Ghi ngày 2026-11-30. Cả bốn phase đã đóng trên bảng `.prime/orchestrator/board.json`; build 80, commit `1147630`, nhánh `feat/fanpage-inbox`. Phase 3 đóng ở vòng 2 sau Demonstration của người dùng. Các điểm bản build lệch thiết kế (hàm `titleUnread`, D6 không kích hoạt…) ghi ở mục **Thay đổi khi build** của `design.md`. Gate của gói (`node electron/selftest.js`, `./docs-check.sh`) xanh ở trạng thái cuối.

Cập nhật sau audit r1, build 84 (commit `1887fed`): audit r1 đọc build 80 và báo 4 điểm (1 bug REQ-010, 1 việc dở, 2 lệch tài liệu), không vi phạm anti-goal nào. Người dùng quyết định sửa hết, nên thêm Phase 5 (lọc snapshot trong trang, `bizTabSnapshot`) và Phase 6 (REQ-015, 016, 017: README về `prefs.json`, `preview-rail.js` vẽ 5 kênh, hai chỗ lệch của `electron/README.md`). Cả hai phase đóng ở vòng 1 (qc PASS, code-reviewer APPROVE); 6 phase đã đóng trên bảng `board.json`. Devops build 84, verifier vòng 2 PASS. Phase 5 có 5 điểm nhỏ không chặn chưa sửa (cổng serialize trùng, JSDoc dài). Gate của gói xanh ở trạng thái cuối. Ghi chú phase "Phase 5 do orchestrator thêm" nằm ở phần Notes của Phase 6, không có mục Phase 5 riêng ở trên vì REQ-010 vốn thuộc Phase 3.

Cập nhật sau audit r2, build 87 (commit `4782d75`): audit r2 PASS trên build 84, không còn phát hiện nào. Sau đó gói được phát hành **beta** cho máy dùng: GitHub Release `electron-b87`, đánh dấu prerelease, tag trỏ đúng commit `4782d75`, asset duy nhất `4Message-arm64.dmg`. Mã app (`electron/*.js`, `*.html`) giống hệt build 84 đã verify và audit; giữa hai bản chỉ đổi tài liệu và hai script phát hành. Để làm được việc này, `release-electron.sh` gắn tag bằng `--target` vào đúng commit đã build, dừng nếu commit chưa push, và tự đánh dấu prerelease khi không ở `main`; `install-electron.sh` nhận tên tag (`./install-electron.sh electron-b87`). Phần này nằm ngoài REQ của gói, chi tiết ở `design.md` mục **Phát hành beta sau audit r2**. Bản chính thức (`Latest`) vẫn là `electron-b75`, nên máy dùng chạy `./install-electron.sh` không tham số sẽ không nhận Fanpage cho tới khi nhánh được merge vào `main` và release lại.
