# Kênh Fanpage (Meta Business Suite Inbox) - Design

## Containers (C4 L2)

```mermaid
C4Container
  Person(owner, "Chủ fanpage")
  Container(main, "main.js", "Electron main process", "Tạo view mỗi kênh, menu, rail, badge Dock/menu bar, polling badge Fanpage")
  Container(services, "services.js", "CommonJS, logic thuần", "SERVICES, isSurface, isInternal, unreadFromTitle, messengerUnread, bizInboxUnread")
  Container(preload, "service-preload.js", "Preload của mỗi view", "Chặn click link ngoài surface")
  Container(view, "WebContentsView fanpage", "Blink, partition persist:fbmess", "Chạy web app Business Suite")
  Container(selftest, "selftest.js", "Node assert", "Cổng build cho logic thuần")
  System_Ext(mbs, "business.facebook.com")
  Rel(owner, main, "⌘5, rail, menu Kênh")
  Rel(main, services, "require")
  Rel(preload, services, "require isSurface")
  Rel(main, view, "executeJavaScript mỗi 5 giây: đọc snapshot tab")
  Rel(view, mbs, "HTTPS")
  Rel(selftest, services, "assert")
```

- `services.js`: thêm entry `fanpage` (REQ-001), surface `{ host: 'business.facebook.com', pathPrefix: '/latest' }` (REQ-002–004), thêm `unreadRule: 'bizInbox'`, và hàm thuần `bizInboxUnread` (REQ-005–008), export hàm này.
- `main.js`: trong `makeServiceView`, nếu `service.unreadRule === 'bizInbox'` thì đặt `setInterval` 5 giây. Mỗi lần chạy: lấy snapshot qua `executeJavaScript`, gọi `bizInboxUnread`, và nếu giá trị đổi thì gọi `pushRailState()` + `updateBadge()` (REQ-009, REQ-010). Interval phải bị huỷ khi view bị đóng (tắt kênh), nếu không nó sẽ gọi vào một `webContents` đã chết.
- `service-preload.js`: không sửa. Nó đã nhận `surface` qua `--fbmess-service`.
- `selftest.js`: thêm case cho REQ-001–008.
- README: REQ-013.

Hình dạng snapshot (đây là hợp đồng giữa `main.js` và `bizInboxUnread`):

```js
// Mảng, mỗi phần tử là một tab kênh trong hộp thư.
[{ path: '/latest/inbox/facebook', status: '1 new ' }, { path: '/latest/inbox/messenger', status: '' }]
```

Đoạn JS đọc snapshot: lặp `document.querySelectorAll('a[href^="/latest/inbox/"]')` (khớp đúng thuộc tính `href` tương đối đã đo), lấy `new URL(a.href).pathname` và `(a.querySelector('[role="status"]')?.textContent) || ''`. Không lấy gì khác.

Luật của `bizInboxUnread` trên snapshot:
- Khớp tab bằng **so sánh chính xác** `pathname` sau khi bỏ `/` cuối: `/latest/inbox/messenger` và `/latest/inbox/facebook`. Không khớp theo prefix, để link hội thoại không bị đếm.
- Cùng một path xuất hiện nhiều lần (ví dụ thanh tab bị render hai bản) thì lấy **max**, không cộng.
- Lấy con số đứng đầu status: `"9+ new"` → 9.
- `main.js`: `executeJavaScript` ném lỗi thì giữ `prev`.
- Kênh có `unreadRule: 'bizInbox'` **bỏ qua** nhánh `page-title-updated`. Nếu không, `unreadFromTitle('Meta Business Suite')` sẽ reset badge về `null` mỗi khi title đổi.

## Decisions

### D1 - Đếm số chưa đọc từ `[role="status"]` của tab, tìm tab theo `href`
**Chosen:** đọc text `[role="status"]` bên trong `a[href*="/latest/inbox/<kênh>"]` rồi lấy con số đứng đầu. **Because:** `document.title` và favicon không mang số (đã đo 3 phút, 2 lần). Phần tử status là vùng `aria-live` mà chính trang dùng để báo số mới cho trình đọc màn hình. `href` không phụ thuộc ngôn ngữ hay tài khoản, đúng như `docs/ui-discipline.md` khuyên.
**Rejected:** `document.title`: không bao giờ có số. Text hiển thị của chấm đỏ (`<div>1</div>`): không có thuộc tính nào để bám vào ngoài class bị làm rối. Đếm các dòng in đậm trong danh sách hội thoại: phụ thuộc class/style, và chỉ đếm được tab đang xem. Đếm web Notification: số bị lệch khi app khởi động lại, và không biết khi nào khách đã được trả lời. Graph API: trái nguyên tắc "chỉ dùng web app" và cần app review của Meta.
**Trade-off:** Meta đổi DOM hộp thư thì badge im lặng về `null`. Vì vậy ghi vào "Hạn chế đã biết" (REQ-013).

### D2 - Polling 5 giây từ `main.js`, không dùng MutationObserver trong preload
**Chosen:** `setInterval` + `executeJavaScript` trong `main.js`. **Because:** cùng cơ chế với `checkChrome` đang có. Logic quyết định nằm trong một hàm thuần test được bằng `selftest.js`. Không thêm kênh IPC mới. Trễ tối đa 5 giây là chấp nhận được khi so với nhu cầu "thấy số trên Dock".
**Rejected:** MutationObserver trong `service-preload.js` + `ipcRenderer.send`: phản hồi tức thì nhưng thêm một đường IPC, observer phải gắn lại mỗi khi React thay cây DOM, và preload đang dùng chung cho cả 5 kênh.
**Trade-off:** tốn một lần `executeJavaScript` mỗi 5 giây khi kênh bật. Chi phí nhỏ, nhưng vẫn chạy kể cả khi cửa sổ ẩn. Phải vậy thì Dock mới báo được tin.

### D3 - Thiếu tab thì giữ số cũ
**Chosen:** snapshot không có tab `messenger` lẫn `facebook` → trả `prev`. **Because:** người dùng sang Bài viết/Quảng cáo trong cùng kênh thì tab hộp thư biến mất. Đặt về `null` ở trường hợp đó là badge nhấp nháy về 0 trong khi tin vẫn còn (anti-goal trong PRD). Đây là cùng luật mà `messengerUnread` áp cho title nhấp nháy.
**Rejected:** trả `null`: vi phạm anti-goal. Tự đưa view về hộp thư: giật trang khỏi chỗ người dùng đang làm.
**Trade-off:** nếu người dùng trả lời hết tin từ thiết bị khác trong lúc kênh này đang ở trang Quảng cáo, badge giữ số cũ cho tới khi quay lại hộp thư.

### D4 - Dùng chung partition `persist:fbmess`
**Chosen:** không đổi `makeServiceView`, kênh mới dùng partition chung. **Because:** người dùng xác nhận tài khoản quản trị fanpage chính là tài khoản Messenger. Đã đo: bản sao cookie của partition này mở thẳng hộp thư.
**Rejected:** partition riêng cho fanpage: phải đăng nhập lần hai, và phải sửa handler quyền vốn đang gắn với `persist:fbmess`.
**Trade-off:** muốn quản trị fanpage bằng một tài khoản khác thì sau này phải làm partition riêng cho từng kênh.

### D5 - Chấp nhận việc Business Suite tự mở cuộc hội thoại trên cùng
**Chosen:** không chống, ghi vào "Hạn chế đã biết". **Because:** người dùng chọn như vậy. Đây là hành vi của chính web app, và trình duyệt cũng gặp đúng chuyện này.
**Rejected:** một phase tìm URL hoặc bộ lọc không tự chọn hội thoại: chưa chắc có cách, và phase đó có thể không cho kết quả gì.
**Trade-off:** tin trên cùng lúc trang tải (mở app, `⌘R`, `⌘⇧H`) không được tính vào badge.

### D6 - Badge phải cập nhật khi view bị ẩn, được phép tắt throttling cho riêng Fanpage
**Chosen:** yêu cầu badge tăng cả khi đang xem kênh khác hoặc cửa sổ ẩn. Nếu Demonstration cho thấy trang ngừng cập nhật `[role="status"]` khi ẩn, đặt `backgroundThrottling: false` **chỉ cho view Fanpage**, đo CPU bằng `./measure.sh` trước và sau, và người dùng xem số đo trước khi đóng phase. **Because:** người dùng xác nhận ngày 2026-11-30. Badge chỉ cập nhật khi đang nhìn thì không giải quyết được vấn đề trong PRD.
**Rejected:** tắt throttling cho mọi kênh: bốn kênh cũ đang báo tin tốt qua title, tốn CPU vô ích. Chấp nhận badge chỉ cập nhật khi đang xem: trái mục tiêu của PRD.
**Trade-off:** CPU nền tăng khi kênh Fanpage bật. App tồn tại vì nhẹ CPU (README), nên con số đo phải được người dùng duyệt.

### D7 - Người dùng làm các bước Demonstration
**Chosen:** agent build và chạy kiểm tra tự động, rồi dừng và nhắn người dùng. Người dùng làm Demonstration và báo đạt thì phase mới đóng. **Because:** người dùng xác nhận. Demonstration cần hồ sơ đăng nhập thật, phải thoát app đang chạy, và cần một người thứ hai nhắn tin.
**Trade-off:** Phase 3 và 4 phải chờ người dùng.

## Agent's calls
- Surface là `business.facebook.com` + `pathPrefix: '/latest'`, không phải chỉ `/latest/inbox`. Lý do: các nút trong Business Suite (Bài viết, Planner) phải ở lại trong app. Ra ngoài `/latest` thì mở bằng trình duyệt.
- `hideRules: []` cho Fanpage. Lý do: chưa có số đo selector nào, và ẩn sai còn tệ hơn không ẩn (`docs/ui-discipline.md`).
- `id: 'fanpage'`, `title: 'Fanpage'`, tint `#31a24c` (xanh lá). Lý do: màu xanh dương của Meta gần như trùng `#0068ff` của Zalo, rail cần một màu tách hẳn bốn kênh hiện có.
- Glyph rail của Fanpage là hình cửa hàng, một màu, tô đặc. Lý do: `selftest.js` bắt buộc mỗi service có glyph. Không dùng logo Meta vì trademark, cùng lý do với app icon trong README.
- Phím tắt giữ theo vị trí trong các kênh đang bật như code hiện có. Lý do: gán slot cố định sẽ đổi phím tắt của bốn kênh cũ, trái với anti-goal.
- Ngưỡng dừng của Demonstration ở Phase 3 ghi trong `phases.md` (Notes của Phase 3).
- Chu kỳ polling 5 giây. Lý do: đủ nhanh so với nhu cầu, và cùng cỡ với nhịp `rebuild` 5 giây của tray.
- `bizInboxUnread` trả chuỗi hoặc `null`, giống `unreadFromTitle`. Lý do: `rt.unread` và `updateBadge` đã dùng kiểu này.
- Không migrate `prefs.json`. Trên máy hiện tại `enabled` chỉ có `messenger`, nên sau khi cập nhật người dùng phải bật Fanpage một lần trong menu **Kênh**.
- Không vẽ lại icon 4 chấm.
- Bộ thiết kế nằm ở `plans/2026-11-30-fanpage-inbox/` thay vì `docs/design/`. Lý do: README ghi `plans/` là nơi để thiết kế từng tính năng.
- Gate phase 1 và 2 là lệnh `node -e` một dòng kiểm export của `services.js`. Lý do: repo chỉ có một file test (`selftest.js`) và file này đang xanh, nên cần một lệnh đỏ riêng cho từng phase. Hành vi thật được kiểm bằng `selftest.js` trong shared gate.

## Design problems
- **Giả định chưa ai kiểm chứng:** tab `messenger` có hiện `N new` trong `[role="status"]` hay không. Chỉ mới thấy trên tab `facebook`. Nếu không có, badge sẽ chỉ đếm bình luận. Phase 3 bắt buộc Demonstration với một tin nhắn thật **chưa đọc** và không nằm trên cùng lúc trang tải. Nếu fail, quay lại thiết kế, không tự vá trong phase.
- **Tự mở hội thoại trên cùng** làm Demonstration dễ cho kết quả sai: tin thử gửi trước khi mở kênh sẽ bị đọc ngay. Tin thử phải gửi **sau** khi kênh đã tải xong, và trong lúc đó đang mở một hội thoại khác.
- **Interval sống lâu hơn view:** tắt kênh gọi `webContents.close()`. Interval không huỷ thì gọi `executeJavaScript` trên view đã đóng. `--probe-toggle` đang FAIL sẵn vì Zalo (README, hạn chế số 4), nên không dựa vào probe đó để bắt lỗi này. Phải đọc code (Inspection) trong Phase 3.
- **`prefs.json` hiện có tắt sẵn kênh mới** (`resolveEnabled` chỉ bật id có trong danh sách). Đã quyết không migrate (Agent's calls). Nếu quên điều này, Demonstration ở Phase 3 sẽ tưởng là kênh không xuất hiện.
- **Probe dùng `userData` thật** (`--probe-image`) khoá profile nếu app đang chạy. Demonstration cần thoát bản đang chạy trước.
- Mỗi test hiện có map vào requirement: các case `selftest.js` của bốn kênh cũ ↔ REQ-014. Các mode `--probe*` trong `main.js` không phải gate của gói này, vì chúng cần GUI session và `--probe-toggle` đã đỏ sẵn.

## Thay đổi khi build

Ghi ngày 2026-11-30, sau khi build 80 (commit `1147630`) đã deploy và verify. Các phần trên giữ nguyên như lúc thiết kế; mục này ghi chỗ bản build khác gói và lý do.

- **Thêm hàm thuần `titleUnread(service, title, prev)` trong `services.js`** (không có trong thiết kế, và `services.js` ở sơ đồ container chỉ liệt kê `bizInboxUnread`). Thiết kế chỉ nói "kênh `bizInbox` bỏ qua nhánh `page-title-updated`". Bản build tách quyết định đó ra khỏi `main.js`: `page-title-updated` luôn gọi `titleUnread`, và với `unreadRule: 'bizInbox'` hàm này trả `prev`. Lý do: bẫy "title tĩnh `Meta Business Suite` đi qua `unreadFromTitle` thành `null`, badge về 0 mỗi lần title đổi" chỉ nằm trong `main.js` thì `selftest.js` không kiểm được. Giờ `selftest.js` có assert cho `fanpage` (giữ `prev`) và cho các kênh cũ (luật title không đổi, REQ-014). Hệ quả: `main.js` không còn rẽ nhánh `unreadRule === 'facebook'`; `titleUnread` là nơi duy nhất.
- **D6 không kích hoạt.** Demonstration của người dùng cho thấy badge vẫn cập nhật khi đang xem kênh khác và khi cửa sổ ẩn. Không đặt `backgroundThrottling: false`, không chạy `./measure.sh` cho Fanpage, CPU nền không đổi.
- **Interval huỷ ở `wc.on('destroyed')`.** Thiết kế chỉ ghi "huỷ khi view bị đóng". Bản build gắn `clearInterval` vào sự kiện `destroyed` của `webContents`, nơi tắt kênh (`webContents.close()`) đi qua.
- **Lỗi `executeJavaScript` giữ `prev` bằng `try/catch` ở nơi gọi** (khi trang đang điều hướng hoặc view vừa đóng). Không truyền `null` vào `bizInboxUnread`, vì `null` ở đó nghĩa là "đã đọc hết" chứ không phải "chưa biết".
- **Selector snapshot là `a[href^="/latest/inbox/"]`**, khớp phần Containers của thiết kế. Câu D1 ghi `a[href*="/latest/inbox/<kênh>"]` chỉ là mô tả cách bám theo `href`. Từ audit r1 (phát hiện #1), việc lọc đúng hai tab chạy **ngay trong trang** bằng hàm thuần `bizTabSnapshot` (`services.js`, serialize như `liftCoversAt`): pathname của link hội thoại chứa mã hội thoại của khách nên không được rời renderer; `bizInboxUnread` vẫn so khớp chính xác `pathname` làm lớp thứ hai, hợp đồng không đổi.
- **Glyph Fanpage:** hình cửa hàng (mái hiên + ô cửa sổ và cửa ra vào khoét bằng `evenodd`), tô đặc một màu. Ghi chú bàn giao Phase 1: glyph chưa được xem bằng mắt ở nhiều cỡ; nó nằm trong `rail.html`.
- **Ngoài thiết kế, đã làm:** README có thêm đoạn chạy thử khi repo nằm trên ổ disk image có cờ `quarantine` (Gatekeeper chặn `4Message.app` chạy thẳng từ repo; phải `ditto` sang ổ thường rồi gỡ `xattr`). Phát hiện khi build, không thuộc yêu cầu nào của gói.
- **Chưa làm, đúng như Out of scope:** icon chưa vẽ lại (bốn chấm 2×2); `prefs.json` có sẵn không tự bật Fanpage.
- **`--probe-toggle`:** hai lần chạy của verifier trên build 80 không thấy lỗi Zalo mà "Design problems" nhắc là đang FAIL sẵn. README vẫn giữ hạn chế số 4, chỉ thêm một câu quan sát có ngày. Interval huỷ đúng vẫn được kiểm bằng đọc code (Inspection REQ-010), không dựa vào probe.

### Bổ sung sau audit r1 (build 84, commit `1887fed`)

Ghi ngày 2026-11-30. Audit r1 đọc bản build 80 và tìm ra 4 điểm; người dùng quyết định sửa hết. Thêm REQ-015 đến REQ-017 vào `srs.md`, Phase 5 và Phase 6 (xem `phases.md`), báo cáo ở `audit/audit-r1.md`.

- **Phase 5 (REQ-010): đã nêu ở bullet "Selector snapshot" ở trên.** Khớp code: `bizTabSnapshot(doc, tabs)` trong `services.js` bỏ link không phải tab bằng `continue` trước khi đọc `[role="status"]`, và bỏ `/` cuối; `main.js` gọi `(${bizTabSnapshot})(document, ${JSON.stringify(BIZ_TABS)})`; `BIZ_TABS` truyền vào để luật tab vẫn một nguồn. Thiết kế gốc để `main.js` trả mọi link `/latest/inbox/` rồi `bizInboxUnread` lọc ở main; build 80 chạy đúng như vậy nên pathname hội thoại đã đi qua ranh giới renderer, dù không có log. Đây là chỗ bản build đầu lệch REQ-010.
- **Cổng trong `selftest.js`:** hàm chạy ở hai nơi (selftest gọi trực tiếp, `main.js` serialize sang renderer), nên một tham chiếu module scope sẽ là `undefined` trong trang, snapshot rỗng và badge kẹt `prev` vĩnh viễn mà không có lỗi nào. `selftest.js` assert `bizTabSnapshot.toString()` không chứa `BIZ_TABS`, `statusCount`, `bizInboxUnread`, `SERVICES`.
- **Phase 6 (REQ-015, 016, 017), chỉ tài liệu và công cụ:** `README.md` ghi `prefs.json` cũ không tự bật Fanpage (đúng quyết định "không migrate" ở Agent's calls); `electron/preview-rail.js` vẽ thêm trạng thái 5 kênh, nên glyph Fanpage soi được bằng công cụ của repo (ghi chú bàn giao Phase 1 về glyph được đóng ở đây; audit r1 tự vẽ rail 5 kênh ở cả hai theme và thấy glyph đọc được, màu `#31a24c` tách khỏi bốn kênh); `electron/README.md` bỏ câu "giữ giống `Services.swift`" (bản Swift đã xoá, còn ở tag `swift-final`) và sửa "Ra hai thứ" thành "Ra một thứ".

### Phát hành beta sau audit r2 (build 87, commit `4782d75`)

Ghi ngày 2026-12-01. Không thuộc REQ nào của gói; ghi lại vì nó đổi cách gói đến tay máy dùng.

- **Release `electron-b87` là prerelease**, tiêu đề `Electron build 87 (beta, feat/fanpage-inbox)`, tag trỏ `4782d75`. Mã app giống hệt build 84 (`git diff 1887fed 4782d75 -- electron/` chỉ có `electron/README.md`), nên kết quả verify và audit r2 vẫn áp dụng cho bản này.
- **Lỗi đã tránh:** trước đây `gh release create` không có `--target`, nên chạy từ nhánh khác `main` thì tag mới gắn vào đầu `main`: DMG là code của nhánh, tag là code khác. Giờ `release-electron.sh` truyền `--target "$(git rev-parse HEAD)"` và dừng nếu commit chưa có trên remote (`--target` chỉ nhận commit đã push).
- **Beta không tự đến máy dùng:** nhánh khác `main` thì thêm `--prerelease`. `install-electron.sh` không tham số tải release `Latest`, mà `Latest` bỏ qua prerelease, nên vẫn cài `electron-b75`. Muốn thử beta thì chỉ tên tag: `./install-electron.sh electron-b87`.
- **Việc còn lại để Fanpage thành bản chính thức:** merge `feat/fanpage-inbox` vào `main`, viết mục `CHANGELOG.md` mới, chạy `release-electron.sh` từ `main`.
