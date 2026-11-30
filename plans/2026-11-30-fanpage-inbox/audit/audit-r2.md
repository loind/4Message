# Audit vòng 2 - Kênh Fanpage (Meta Business Suite Inbox)

- Người audit: auditor-r2, chỉ đọc, không sửa code hay docs khác. Không mở app trên profile thật, không chạy `--probe-image`.
- Đối tượng: `/tmp/4message-final/4Message.app` build 84, commit `1887fed`, `app.asar` sha256 `f159dbaf…c539f` (khớp `board.json` và `Contents/Resources/app.asar`); docs commit `d607d54` ở trên (HEAD, `git rev-list --count HEAD` = 85, cây làm việc sạch).
- Đối chiếu với: `prd.md`, `srs.md` (REQ-001 đến REQ-017), `phases.md`, `design.md`, `README.md`, `electron/README.md`, `CHANGELOG.md`, `docs/decisions/`, `docs/ui-discipline.md`, và `audit/audit-r1.md`.
- Lệnh đã chạy:
  - `node electron/selftest.js` → `selftest OK (5 services)`, EXIT=0.
  - `./docs-check.sh` → `✓ docs khớp code`, EXIT=0.
  - `4Message --probe` (userData tạm do chế độ probe tự đặt, bọc `perl alarm 300`) → `PASS rail tiles: 5`, `PASS activeId`, hai case link policy đúng (link ngoài → openExternal, link surface → không), `tất cả assert PASS`, EXIT=0. Kênh `fanpage` tải `business.facebook.com/business/loginpage/…` vì profile tạm chưa đăng nhập, đúng kỳ vọng.
  - So từng file `.js` / `.html` trong `app.asar` với `electron/` ở HEAD (đọc bằng `ELECTRON_RUN_AS_NODE`): 10 file giống hệt byte, gồm `main.js`, `services.js`, `rail.html`, `selftest.js`, `service-preload.js`, `preview-rail.js`.
- Kết luận: không còn phát hiện nào. Bốn phát hiện của vòng 1 đã hết. REQ-015, 016, 017 đạt. Không có anti-goal nào bị phạm.

## Phát hiện

| # | mức | tính năng | nguồn | bằng chứng | REQ |
|---|---|---|---|---|---|

Không có phát hiện (0 missing, 0 API without UI, 0 half-done, 0 bug, 0 docs mismatch).

## Vòng 1: bốn phát hiện đã hết chưa

| Phát hiện r1 | Trạng thái | Bằng chứng |
|---|---|---|
| #1 bug, REQ-010: snapshot trả cả link hội thoại | Hết | `services.js` có `bizTabSnapshot(doc, tabs)`: `continue` đứng TRƯỚC khi đọc `[role="status"]`, chỉ pathname nằm trong `tabs` (`BIZ_TABS`) mới được `out.push`. `main.js` dòng 332 chạy `(${bizTabSnapshot})(document, ${JSON.stringify(BIZ_TABS)})` trong trang, nên pathname hội thoại không rời renderer. `selftest.js` dòng 130-183: stub DOM mà `linkOnly` ném lỗi nếu bị đọc status; assert chỉ hai tab ra khỏi trang; cổng chặn `bizTabSnapshot.toString()` không chứa `BIZ_TABS`, `statusCount`, `bizInboxUnread`, `SERVICES` (hàm tự chứa, serialize được). Không có `console.*` trong khối poll. |
| #2 half-done: `preview-rail.js` thiếu rail 5 kênh | Hết | `preview-rail.js` lặp `[1, 2, 4, 5]`, chiều cao cửa sổ tính theo `SERVICES.length`; `electron/README.md` mục Kiểm tra và mục File ghi "8 file `/tmp/rail-{light,dark}-{1,2,4,5}.png`", khớp 2 theme × 4 số tile. (Không chạy công cụ vì cần GUI; r1 đã tự vẽ rail 5 kênh và thấy glyph đọc được.) |
| #3 docs mismatch: README thiếu câu về `prefs.json` | Hết | `README.md` mục "Bật/tắt kênh": "Máy đã có `prefs.json` từ bản cũ thì kênh mới **không tự bật** … tick một lần trong menu **Kênh**". Gate Phase 6 `grep -q "không tự bật" README.md` đạt. |
| #4 docs mismatch: `Services.swift`, "Ra hai thứ" | Hết | `grep "Services.swift" electron/README.md` không ra gì; mục File nói bản Swift đã xoá, còn ở tag `swift-final`; mục Build ghi "Ra một thứ ở gốc repo" và liệt kê đúng một mục (`4Message.app`). |

## Ghi chú rủi ro còn lại (không phải phát hiện)

- Demonstration REQ-009/011/012 của người dùng chạy trên build 78; từ đó đoạn JS poll đổi ở Phase 5 (lọc tab trong trang bằng `bizTabSnapshot`). Hợp đồng không đổi: pathname và status của hai tab, so khớp chính xác sau khi bỏ `/` cuối, giống cách `bizInboxUnread` từng làm ở main. Selector `a[href^="/latest/inbox/"]` và `[role="status"]` giữ nguyên như đã đo. Bản build 84 chưa được người dùng chạy lại trên DOM thật, nhưng không có chỗ nào cho thấy sai; theo chỉ dẫn của parent, coi Demonstration là bằng chứng.
- Khi phiên đăng nhập hết hạn, kênh Fanpage rơi vào `business.facebook.com/business/loginpage/` (đã thấy trong `--probe`), nằm ngoài `/latest` nên click link trên trang đó mở bằng trình duyệt; đăng nhập qua kênh Messenger (cùng partition) rồi tải lại Fanpage. PRD đã loại "vùng đăng nhập riêng" khỏi phạm vi, nên không tính là lỗi. Badge giữ số cũ trong lúc đó theo D3.

## Đã kiểm và thấy đầy đủ

Theo REQ (phương pháp kiểm trong ngoặc):

- REQ-001 (Test): `SERVICES` có `fanpage` đúng `id`, `title`, `url`, `hideRules: []`, đứng sau `zalo`; thứ tự `⌘1`–`⌘4` của bốn kênh cũ không đổi; `selftest` in `5 services`.
- REQ-002, REQ-003, REQ-004 (Test): `isSurface` khớp host + prefix trọn segment; `selftest.js` có `/latest/inbox/all/?asset_id=1`, `/latest/posts`, `/latest`, và các ca sai `www.facebook.com/some.page`, `/latestfake`, `business.facebook.com.evil.com`; Messenger vẫn `false` với hộp thư Business Suite.
- REQ-005 đến REQ-008 (Test): `bizInboxUnread` cộng đúng hai path `messenger` + `facebook`, bỏ `instagram_direct`/`instagram`/`wec`/`all`, thiếu cả hai tab trả `prev`, status `''`/`new`/`abc` là 0, tổng 0 trả `null`; có thêm max theo path và `9+` → 9, đều có assert và không mâu thuẫn SRS.
- REQ-009 (Demonstration, người dùng đã đạt, lấy làm bằng chứng): code khớp mô tả: `setInterval` 5000 ms trong `makeServiceView`, cập nhật `rt.unread`, `pushRailState()`, `updateBadge()` (Dock + `tray.setTitle`), không phụ thuộc view đang hiện; lỗi `executeJavaScript` giữ `prev`.
- REQ-010 (Inspection): chỉ `pathname` của hai tab và text `[role="status"]` rời trang; không `console.*` trong khối poll; `clearInterval` ở `wc.on('destroyed')`; callback tự thoát khi `runtimes` không còn view.
- REQ-011 (Demonstration, người dùng đã đạt): mọi kênh dùng `partition: 'persist:fbmess'`, kể cả Fanpage; `isInternal('business.facebook.com')` đúng nhờ `facebook.com`.
- REQ-012 (Demonstration, người dùng đã đạt): `buildMenu()` gán `Cmd+${i + 1}` theo thứ tự `runtimes`; `serviceToggleItems()` dùng chung cho menu **Kênh** và tray, đọc trạng thái sống lúc click; `canonicalSlot()` đặt Fanpage đúng chỗ khi bật lại; không cho tắt kênh cuối; `--probe` PASS 5 tile.
- REQ-013 (Inspection): `README.md` có Fanpage trong câu mô tả, ví dụ `FBMESS_SERVICES=messenger,fanpage`, bảng phím tắt `⌘1`–`⌘5` "số theo thứ tự kênh đang bật", và hai hạn chế số 8 (đọc DOM) và 9 (tự mở hội thoại trên cùng).
- REQ-014 (Test): `selftest.js` và `docs-check.sh` xanh ở trạng thái cuối; `--probe` PASS.
- REQ-015 (Inspection): `README.md` mục "Bật/tắt kênh" có câu `prefs.json` cũ không tự bật Fanpage và cách bật (menu **Kênh**). `electron/README.md` mục Badge Fanpage nhắc lại, `resolveEnabled` đúng như mô tả.
- REQ-016 (Inspection): `preview-rail.js` vẽ 1/2/4/5 tile, glyph Fanpage (`rail.html`, tô đặc, không stroke, có trong cổng glyph của `selftest.js`) soi được; `electron/README.md` mô tả đúng 8 file.
- REQ-017 (Inspection): `electron/README.md` không còn `Services.swift`; "Ra một thứ" khớp danh sách đi sau.
- PRD, mục tiêu thành công: kênh thứ 5 "Fanpage"; badge Dock và menu bar cộng tin nhắn Messenger + bình luận Facebook; bốn kênh cũ vẫn xanh `selftest.js`.
- PRD, Anti-goals: (1) bốn kênh cũ không đổi: `git diff fb56b2d HEAD -- electron/main.js` cho thấy nhánh `page-title-updated` chỉ chuyển sang `titleUnread`, tương đương luật cũ (`facebook` → `messengerUnread`, còn lại `unreadFromTitle`, có assert), `service-preload.js` và `prefs.js` không đổi, `isSurface` của kênh cũ không đổi; (2) "View profile" ra browser: surface chỉ `business.facebook.com` + `/latest`, preload chặn click ngoài surface; (3) badge không chớp về 0: `titleUnread` giữ `prev` cho `bizInbox`, thiếu tab trả `prev`, lỗi script giữ `prev`; (4) không PII trong log: không có log snapshot, dữ liệu hội thoại không rời renderer.
- PRD, Out of scope: không tự bật Fanpage trên `prefs.json` cũ (đã nêu trong README), không vẽ lại icon (README mục Icon nói rõ), `hideRules: []`, không Graph API.
- Docs: `CHANGELOG.md` mục `b85` khớp `git rev-list --count HEAD` = 85 và mô tả đúng code (`bizTabSnapshot`, cổng tự chứa, `titleUnread`, hạn chế 8 và 9); `design.md` mục "Thay đổi khi build" và "Bổ sung sau audit r1" khớp code; `phases.md` mục "Kết quả build" giải thích vì sao Phase 5 không có mục riêng (REQ-010 vốn thuộc Phase 3); `electron/README.md` mục Badge Fanpage, File, Dùng, Kiểm tra khớp `main.js`/`services.js`/`preview-rail.js`.
- `docs/decisions/` và `docs/ui-discipline.md`: không mâu thuẫn với Fanpage (`hideRules: []` đúng kỷ luật "ẩn sai tệ hơn không ẩn"; luật link gắn với host đúng ADR multi-service; công cụ kiểm chạy đúng hàm sẽ ship).
- Bản deploy khớp mã nguồn: `app.asar` sha256 khớp `board.json`; 10 file `.js`/`.html` trong asar giống hệt `electron/` ở HEAD.

## Việc tôi đã tạo và đã dọn

Chỉ trong `/tmp`: `/tmp/audit-r2-probe.log`, `/tmp/audit-r2-cmp.js`, `/tmp/audit-r2-ud` (thư mục userData tạm cho probe), `/tmp/audit-r2-asar` (không tạo được nội dung). Đã xoá hết. Trong repo chỉ có file báo cáo này. Không xoá cache build của dự án.
