// Check logic thuần, không cần GUI/mạng/login — build-electron.sh gọi làm cổng build.
// Chỉ giữ những case đã từng sai thật, không test getter.
const assert = require('assert')
const { isInternal, isSurface, resolveServices, unreadFromTitle, chatListUnread, messengerUnread, bizInboxUnread, bizTabSnapshot, BIZ_TABS, DOM_UNREAD, titleUnread, SERVICES } = require('./services')

const messenger = SERVICES.find(s => s.id === 'messenger')
const instagram = SERVICES.find(s => s.id === 'instagram')
const threads = SERVICES.find(s => s.id === 'threads')
const zalo = SERVICES.find(s => s.id === 'zalo')
const fanpage = SERVICES.find(s => s.id === 'fanpage')

// pathPrefix gắn với host: facebook.com chỉ /messages là chat, messenger.com cả domain.
assert.ok(isSurface('https://www.facebook.com/messages/t/123', messenger))
assert.ok(isSurface('https://www.messenger.com/t/123', messenger))
assert.ok(!isSurface('https://www.facebook.com/marketplace/', messenger))
// Lỗi từng mắc: link facebook.com trong tin nhắn chiếm cửa sổ, không có đường về.
assert.ok(!isSurface('https://www.facebook.com/some.page', messenger))
// Prefix phải khớp trọn segment, không thì /messagesfake lọt.
assert.ok(!isSurface('https://www.facebook.com/messagesfake', messenger))
// Threads = feed + DM: cả domain ở lại trong app, DM ở /messages/ (không phải /direct/).
assert.strictEqual(new URL(threads.url).pathname, '/')
assert.ok(isSurface('https://www.threads.com/messages/', threads))
assert.ok(isSurface('https://www.threads.com/', threads))
// Từng bị đẩy ra browser vì pathPrefix /messages — xem feed thì phải ở lại trong app.
assert.ok(isSurface('https://www.threads.com/@x/post/1', threads))
assert.ok(isSurface('https://www.threads.com/search', threads))
assert.ok(!isSurface('https://evil-threads.com/', threads))
assert.strictEqual(threads.hideRules.length, 0)

// Zalo: service đầu tiên ngoài Meta. Login chuyển sang id.zalo.me nên host đó là surface;
// zalo.me (profile, bài viết công khai) thì KHÔNG — giữ trong app là lặp bug facebook.com.
assert.ok(isSurface('https://chat.zalo.me/', zalo))
assert.ok(isSurface('https://id.zalo.me/account?continue=x', zalo))
assert.ok(!isSurface('https://zalo.me/abc', zalo))
assert.ok(!isSurface('https://chat.zalo.me.evil.com/', zalo))
assert.ok(!isSurface('https://chat.zalo.me/', messenger))
assert.strictEqual(zalo.hideRules.length, 0)

// Fanpage = hộp thư Meta Business Suite của fanpage. Đứng cuối để Cmd+1..4 của bốn kênh
// cũ không đổi khi Fanpage tắt.
assert.ok(fanpage, 'thiếu kênh fanpage')
assert.strictEqual(fanpage.id, 'fanpage')
assert.strictEqual(fanpage.title, 'Fanpage')
assert.strictEqual(fanpage.url, 'https://business.facebook.com/latest/inbox/all/')
assert.strictEqual(fanpage.hideRules.length, 0)
assert.deepStrictEqual(SERVICES.slice(-2).map(s => s.id), ['zalo', 'fanpage'])
// Prefix là /latest chứ không chỉ /latest/inbox: Bài viết, Planner là mục trong app, đẩy
// ra browser là mất đường về.
assert.ok(isSurface('https://business.facebook.com/latest/inbox/all/?asset_id=1', fanpage))
assert.ok(isSurface('https://business.facebook.com/latest/posts', fanpage))
assert.ok(isSurface('https://business.facebook.com/latest', fanpage))
// Prefix phải khớp trọn segment, không thì /latestfake lọt.
assert.ok(!isSurface('https://business.facebook.com/latestfake', fanpage))
// Host giả dạng: `includes()` sẽ lọt, `endsWith('.' + domain)` thì không.
assert.ok(!isSurface('https://business.facebook.com.evil.com/latest/', fanpage))
// Link "View profile" của khách là www.facebook.com — phải mở bằng browser, không giữ
// trong app (đúng lỗi kênh Messenger từng mắc).
assert.ok(!isSurface('https://www.facebook.com/some.page', fanpage))
// Luật link của Messenger không được nới: hộp thư Business Suite không phải surface của nó.
assert.ok(!isSurface('https://business.facebook.com/latest/inbox/all/', messenger))

// isInternal rộng hơn isSurface — luồng login redirect qua nhiều domain của Meta.
assert.ok(isInternal('https://static.xx.fbcdn.net/x.js'))
assert.ok(!isInternal('https://example.com/'))
// Tránh bẫy endsWith: notfacebook.com KHÔNG phải facebook.com.
assert.ok(!isInternal('https://notfacebook.com/'))
// CDN của Zalo: thiếu là captcha và avatar không load (đo bằng probe).
assert.ok(isInternal('https://stc-chat.zdn.vn/x.js'))
assert.ok(isInternal('https://s120-ava-talk.zadn.vn/a.jpg'))
assert.ok(isInternal('https://id.zalo.me/account'))
assert.ok(!isInternal('https://notzalo.me/'))

assert.strictEqual(unreadFromTitle('(3) Chats · Messenger'), '3')
assert.strictEqual(unreadFromTitle('(9+) Instagram'), '9+')
assert.strictEqual(unreadFromTitle('Messenger'), null)
assert.strictEqual(unreadFromTitle('(hi) x'), null)

// --- Badge Messenger trên facebook.com: đếm dòng chưa đọc trong thread list, KHÔNG đọc
// title. Title đã đổi nghĩa: 2026-08-08 chỉ đếm tin nhắn, 2026-12-29 là chuông + chat — đọc
// nó là thông báo chuông lên Dock. b73 trừ số chuông khỏi title thì badge ra âm.
// Stub DOM giữ đúng thứ đã đo: grid `Chats`, mỗi dòng chưa đọc có div lá text đúng
// "Unread message:". Tên người trong stub là tên giả.
const div = (text, kids = []) => ({ textContent: text + kids.map(k => k.textContent).join(''), childElementCount: kids.length })
const chatRow = (name, unread) => {
  const divs = [div(name), div('', [div(name)])]
  if (unread) divs.push(div('Unread message:'))
  return { querySelectorAll: sel => { assert.strictEqual(sel, 'div'); return divs } }
}
const chatsDoc = rows => ({
  querySelector: sel => {
    assert.strictEqual(sel, '[role="grid"][aria-label="Chats"]')
    return rows && { querySelectorAll: s => { assert.strictEqual(s, '[role="row"]'); return rows } }
  },
})
assert.strictEqual(chatListUnread(chatsDoc([chatRow('Minh', true), chatRow('Lan', false), chatRow('Nhóm', true)])), 2)
assert.strictEqual(chatListUnread(chatsDoc([chatRow('Minh', false)])), 0)
// Div cha chứa marker không phải lá: đếm theo textContent của cha là đếm sai.
assert.strictEqual(chatListUnread(chatsDoc([{ querySelectorAll: () => [div('', [div('Unread message:')])] }])), 0)
// Không có thread list (đang tải, chưa đăng nhập) là "chưa biết", không phải 0.
assert.strictEqual(chatListUnread(chatsDoc(null)), null)
assert.strictEqual(messengerUnread(2, null), '2')
// 0 phải tắt badge, không vẽ "0" lên Dock.
assert.strictEqual(messengerUnread(0, '2'), null)
assert.strictEqual(messengerUnread(null, '2'), '2')
assert.strictEqual(messengerUnread(null, undefined), null)
assert.strictEqual(messenger.unreadRule, 'facebook')

// --- Hộp thư Business Suite (kênh Fanpage). Định dạng status giữ đúng như đã đo:
// `"1 new "` có dấu cách cuối, `"9+ new"` có dấu `+`. Không có PII, chỉ có số.
const tab = (path, status) => ({ path, status })
assert.strictEqual(typeof bizInboxUnread, 'function')
assert.strictEqual(fanpage.unreadRule, 'bizInbox')
// Chỉ đếm tin nhắn Messenger + bình luận Facebook. Instagram/WhatsApp ngoài phạm vi đếm —
// cộng nhầm là số trên Dock nói về kênh người dùng không mở.
assert.strictEqual(bizInboxUnread([
  tab('/latest/inbox/messenger', '2 new '),
  tab('/latest/inbox/facebook', '1 new '),
  tab('/latest/inbox/instagram_direct', '5 new'),
  tab('/latest/inbox/instagram', '5 new'),
  tab('/latest/inbox/wec', '5 new'),
  tab('/latest/inbox/all', '5 new'),
], null), '3')
// Cả hai tab không có tin mới thì badge phải tắt, không phải hiện 0.
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/messenger', ''), tab('/latest/inbox/facebook', '')], '3'), null)
// Không có tab hộp thư = "chưa biết", không phải "đã đọc hết" — người dùng sang mục Bài
// viết thì tab biến mất, đặt về null là badge nhấp nháy về 0 trong khi tin vẫn còn (D3).
assert.strictEqual(bizInboxUnread([], '4'), '4')
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/instagram_direct', '5 new')], '4'), '4')
// prev chưa có gì thì thiếu tab cũng không dựng badge từ hư không.
assert.strictEqual(bizInboxUnread([], undefined), null)
// Tab không có tin mới thì status rỗng; status lạ không được ném lỗi, tính là 0.
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/messenger', 'new'), tab('/latest/inbox/facebook', 'abc')], null), null)
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/messenger', '3 new'), tab('/latest/inbox/facebook', '')], null), '3')
// So khớp CHÍNH XÁC sau khi bỏ `/` cuối: `/messenger/123` là link hội thoại, không phải tab.
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/messenger/123', '7 new')], null), null)
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/facebook/', '2 new')], '4'), '2')
// Thanh tab có thể render hai bản: lấy max, cộng là nhân đôi số trên Dock.
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/messenger', '2 new '), tab('/latest/inbox/messenger', '1 new ')], null), '2')
// `9+` là trần hiển thị của trang, không phải chuỗi để Number() ra NaN.
assert.strictEqual(bizInboxUnread([tab('/latest/inbox/facebook', '9+ new')], null), '9')

// --- Snapshot lọc NGAY TRONG TRANG (REQ-010, audit r1 #1). Hàm tự chứa, main serialize
// sang renderer như liftCoversAt. Pathname của link hội thoại chứa mã hội thoại của khách,
// nên nó không được rời renderer dù main có bỏ đi sau đó.
// Stub DOM: selector phải đúng cái đã đo; chỉ tab mới được đọc [role="status"] — link khác
// mà bị đọc status thì ném, đúng thứ cần chặn.
const inboxDoc = (...links) => ({
  querySelectorAll: sel => {
    assert.strictEqual(sel, 'a[href^="/latest/inbox/"]')
    return links
  },
})
const tabLink = (path, status) => ({
  href: 'https://business.facebook.com' + path,
  querySelector: sel => {
    assert.strictEqual(sel, '[role="status"]')
    return status == null ? null : { textContent: status }
  },
})
const linkOnly = path => ({
  href: 'https://business.facebook.com' + path,
  querySelector: () => { throw new Error(`đọc status của ${path}: không phải tab`) },
})

// Trộn 2 tab + 3 tab khác + 1 link hội thoại: chỉ 2 tab rời renderer, đúng thứ tự tài liệu.
assert.deepStrictEqual(bizTabSnapshot(inboxDoc(
  tabLink('/latest/inbox/messenger', '2 new '),
  linkOnly('/latest/inbox/messenger/123'),
  tabLink('/latest/inbox/instagram_direct', '5 new'),
  tabLink('/latest/inbox/wec', '5 new'),
  tabLink('/latest/inbox/all', '5 new'),
  tabLink('/latest/inbox/facebook', '1 new '),
), BIZ_TABS), [
  { path: '/latest/inbox/messenger', status: '2 new ' },
  { path: '/latest/inbox/facebook', status: '1 new ' },
])
// `/` cuối bị bỏ như bizInboxUnread; tab không có [role="status"] thì status rỗng.
assert.deepStrictEqual(bizTabSnapshot(inboxDoc(
  tabLink('/latest/inbox/facebook/', null),
), BIZ_TABS), [{ path: '/latest/inbox/facebook', status: '' }])
// Không có tab nào (đang ở mục Bài viết) → mảng rỗng, để bizInboxUnread giữ prev.
assert.deepStrictEqual(bizTabSnapshot(inboxDoc(linkOnly('/latest/inbox/messenger/9')), BIZ_TABS), [])
// Ghép hai lớp: snapshot đã lọc đi qua bizInboxUnread vẫn ra tổng đúng.
assert.strictEqual(bizInboxUnread(bizTabSnapshot(inboxDoc(
  tabLink('/latest/inbox/messenger', '2 new '),
  tabLink('/latest/inbox/facebook', '1 new '),
  linkOnly('/latest/inbox/facebook/77'),
), BIZ_TABS), null), '3')
// CỔNG CHẶN: hàm chạy ở hai nơi — selftest gọi trực tiếp, main serialize bằng toString()
// để chạy trong trang. Tham chiếu module scope sẽ `undefined` ở nơi thứ hai, snapshot thành
// rỗng và badge kẹt prev vĩnh viễn mà không có lỗi nào in ra.
for (const name of ['BIZ_TABS', 'statusCount', 'bizInboxUnread', 'SERVICES']) {
  assert.ok(!new RegExp('\\b' + name + '\\b').test(bizTabSnapshot.toString()),
    `bizTabSnapshot phải tự chứa: đang tham chiếu ${name} ở module scope`)
}
for (const name of ['messengerUnread', 'DOM_UNREAD', 'SERVICES']) {
  assert.ok(!new RegExp('\\b' + name + '\\b').test(chatListUnread.toString()),
    `chatListUnread phải tự chứa: đang tham chiếu ${name} ở module scope`)
}
// Mọi unreadRule phải có cách đếm DOM — thiếu là kênh đó im lặng không bao giờ có badge.
for (const s of SERVICES.filter(s => s.unreadRule)) assert.ok(DOM_UNREAD[s.unreadRule], `${s.id}: unreadRule không có trong DOM_UNREAD`)

// --- Định tuyến badge từ page-title-updated. Kênh đếm bằng DOM phải giữ prev: title
// Business Suite là chuỗi tĩnh, title facebook.com cộng cả thông báo chuông. Luật của
// Instagram/Threads/Zalo không đổi (REQ-014).
assert.strictEqual(titleUnread(fanpage, 'Meta Business Suite', '2'), '2')
assert.strictEqual(titleUnread(fanpage, 'Meta Business Suite', null), null)
assert.strictEqual(titleUnread(messenger, '(3) Messenger | Facebook', null), null)
assert.strictEqual(titleUnread(messenger, 'Messenger | Facebook', '2'), '2')
assert.strictEqual(titleUnread(instagram, '(5) • Instagram', null), '5')
assert.strictEqual(titleUnread(threads, 'Threads', '3'), null)

assert.deepStrictEqual(resolveServices('threads,messenger').map(s => s.id), ['threads', 'messenger'])
assert.deepStrictEqual(resolveServices('nope').map(s => s.id), SERVICES.map(s => s.id))
assert.deepStrictEqual(resolveServices('threads,threads').map(s => s.id), ['threads'])

// Glyph rail nằm ở rail.html chứ không ở services.js, nên thêm service mà quên glyph là
// lỗi im lặng: tile hiện ra màu trơn không hình. Đây là cổng chặn.
const rail = require('fs').readFileSync(require('path').join(__dirname, 'rail.html'), 'utf8')
for (const s of SERVICES) {
  assert.ok(rail.includes(`${s.id}: '`), `thiếu glyph rail cho service: ${s.id}`)
}

const { resolveEnabled, railVisible } = require('./services')

const ALL = SERVICES
const ids = (list) => list.map(s => s.id)

// Thứ tự rail phải canonical, KHÔNG theo thứ tự người dùng bấm bật.
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: ['zalo', 'messenger'] })), ['messenger', 'zalo'])
// Không bao giờ 0 kênh — cửa sổ rỗng là trạng thái không có đường thoát bằng chuột.
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: [] })), ids(ALL))
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: ['nope'] })), ids(ALL))
assert.deepStrictEqual(ids(resolveEnabled(ALL, {})), ids(ALL))
// prefs.json là file người dùng sửa được bằng tay → kiểu sai phải không làm sập.
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: 'messenger' })), ids(ALL))
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: [null, 3] })), ids(ALL))
// Id ngoài vũ trụ FBMESS_SERVICES bị bỏ.
const TWO = resolveServices('messenger,instagram')
assert.deepStrictEqual(ids(resolveEnabled(TWO, { enabled: ['zalo'] })), ids(TWO))
assert.deepStrictEqual(ids(resolveEnabled(TWO, { enabled: ['instagram'] })), ['instagram'])
// Trùng lặp không sinh tile trùng.
assert.deepStrictEqual(ids(resolveEnabled(ALL, { enabled: ['zalo', 'zalo'] })), ['zalo'])

assert.strictEqual(railVisible(1, false), false)
assert.strictEqual(railVisible(2, false), true)
assert.strictEqual(railVisible(2, true), false)
assert.strictEqual(railVisible(1, true), false)

const {
  COPY_LABEL, SAVE_LABEL, MIN_IMAGE_SIDE, shouldShowImageMenu, canSaveImage, imageMenuTemplate,
  suggestedFilename, imageUnderPoint, liftCoversAt,
} = require('./image-menu')

// Menu chỉ dựng khi chính Chromium xác nhận chỗ bấm là ảnh CÓ nội dung — hit-test thật,
// không đoán từ DOM.
assert.ok(shouldShowImageMenu({ hasImageContents: true, srcURL: 'https://x/a.jpg' }))
assert.ok(!shouldShowImageMenu({ hasImageContents: false, srcURL: 'https://x/a.jpg' }))
// srcURL rỗng thì cả hai mục đều vô nghĩa.
assert.ok(!shouldShowImageMenu({ hasImageContents: true, srcURL: '' }))
assert.ok(!shouldShowImageMenu({}))
assert.ok(!shouldShowImageMenu(null))

// blob: chỉ có nghĩa trong renderer đã tạo nó — main gọi downloadURL sẽ im lặng không ra file.
assert.ok(!canSaveImage('blob:https://www.messenger.com/8f1e-0000'))
assert.ok(canSaveImage('https://scontent.xx.fbcdn.net/v/t1/1_2_3_n.jpg'))
assert.ok(canSaveImage('data:image/png;base64,iVBORw0KGgo='))
assert.ok(!canSaveImage('file:///etc/passwd'))
assert.ok(!canSaveImage(''))
assert.ok(!canSaveImage(undefined))

// Menu LUÔN 2 mục, kể cả blob: — mục save DISABLE chứ không biến mất. Mục bấm được rồi im
// lặng không có gì xảy ra mới là thứ không ai lần ra được nguyên nhân.
const blobMenu = imageMenuTemplate({ srcURL: 'blob:https://x/1' })
assert.deepStrictEqual(blobMenu.map(i => i.label), [COPY_LABEL, SAVE_LABEL])
assert.strictEqual(blobMenu[1].enabled, false)
assert.strictEqual(imageMenuTemplate({ srcURL: 'https://x/a.jpg' })[1].enabled, true)
// Handler nối đúng mục — đảo hai cái là bug im lặng, menu vẫn hiện đủ 2 dòng.
let copied = 0
let saved = 0
const wired = imageMenuTemplate({ srcURL: 'https://x/a.jpg' }, { onCopy: () => copied++, onSave: () => saved++ })
wired[0].click()
wired[1].click()
assert.deepStrictEqual([copied, saved], [1, 1])

// Query của fbcdn dài và chứa cả `/` — phải cắt query TRƯỚC khi tách segment, không thì tên
// file thành một mảnh query.
assert.strictEqual(suggestedFilename('123_456_n.jpg?stp=dst-jpg_p526x296/x&_nc_cat=1'), '123_456_n.jpg')
assert.strictEqual(suggestedFilename('https://scontent.xx.fbcdn.net/v/t1.15752-9/a.png'), 'a.png')
// Không đuôi → suy từ mime. Đoán .jpg cho ảnh PNG là bug không ai nghi tới cái tên file.
assert.strictEqual(suggestedFilename('abc123', 'image/png'), 'abc123.png')
assert.strictEqual(suggestedFilename('abc123', 'image/jpeg'), 'abc123.jpg')
assert.strictEqual(suggestedFilename('abc123', 'image/webp; charset=binary'), 'abc123.webp')
// Định dạng bảng chưa biết vẫn suy được từ subtype.
assert.strictEqual(suggestedFilename('abc123', 'image/jxl'), 'abc123.jxl')
// Không đuôi và không suy được mime thì GIỮ NGUYÊN, KHÔNG đoán.
assert.strictEqual(suggestedFilename('abc123'), 'abc123')
assert.strictEqual(suggestedFilename('abc123', 'application/octet-stream'), 'abc123')
// Có đuôi rồi thì mime không được đè lên.
assert.strictEqual(suggestedFilename('a.gif', 'image/png'), 'a.gif')
// data: URL không mang tên file, mà payload base64 đầy `/` nên tách segment ra rác base64.
assert.strictEqual(suggestedFilename('data:image/png;base64,iVBORw0KGgo/AAAA', 'image/png'), 'image.png')
assert.strictEqual(suggestedFilename('', 'image/webp'), 'image.webp')
assert.strictEqual(suggestedFilename(''), 'image')
assert.strictEqual(suggestedFilename(null), 'image')
// `/` là ký tự cấm; `%2F` decode xong lại thành nó, nên phải dọn SAU khi decode.
assert.strictEqual(suggestedFilename('a%2Fb.jpg'), 'a_b.jpg')
// `:` bị Finder hiển thị thành `/`.
assert.ok(!suggestedFilename('x%3Ay.jpg').includes(':'))
// Allowlist theo \p{L} chứ không phải \w — tên tiếng Việt phải còn nguyên cả dấu lẫn dấu cách.
assert.strictEqual(suggestedFilename('ảnh nhóm.jpg'), 'ảnh nhóm.jpg')
// `.hidden` là tên file ẩn, không phải đuôi file.
assert.strictEqual(suggestedFilename('.hidden', 'image/png'), '.hidden.png')

// --- Tìm ảnh dưới con trỏ, kể cả khi bị phủ ---

/** DOM giả đủ dùng cho imageUnderPoint/liftCoversAt — không cần Electron, không cần trang. */
// `style.pointerEvents` trả CHUỖI RỖNG khi element không có inline style — không phải
// undefined. Mô hình sai chỗ này thì test khôi phục sẽ pass với giá trị `undefined`, mà gán
// `undefined` vào style thật lại ra chuỗi "undefined" và khoá luôn pointer-events.
const el = (tagName, w, h, src) => ({
  tagName,
  currentSrc: src,
  style: { pointerEvents: '' },
  getBoundingClientRect: () => ({ width: w, height: h }),
})
const docOf = (...stack) => ({ elementsFromPoint: () => stack })

// Ca thường: ảnh ở trên cùng.
assert.strictEqual(imageUnderPoint(docOf(el('IMG', 74, 74, 'https://x/a.webp')), 1, 1, MIN_IMAGE_SIDE), 'https://x/a.webp')
// Ca THẬT của Meta: ảnh nằm tận đáy chồng element (đo 2026-08-25, Instagram: 5 DIV phủ lên).
assert.strictEqual(
  imageUnderPoint(docOf(el('DIV', 9, 9), el('DIV', 9, 9), el('DIV', 9, 9), el('IMG', 74, 74, 'https://x/b.webp')), 1, 1, MIN_IMAGE_SIDE),
  'https://x/b.webp')
// Không có ảnh nào → null, để menu không hiện và trang tự xử.
assert.strictEqual(imageUnderPoint(docOf(el('DIV', 50, 50), el('SPAN', 50, 50)), 1, 1, MIN_IMAGE_SIDE), null)
assert.strictEqual(imageUnderPoint(docOf(), 1, 1, MIN_IMAGE_SIDE), null)
// Pixel theo dõi 1×1 và spacer nhỏ không được tính là ảnh người dùng trỏ vào.
assert.strictEqual(imageUnderPoint(docOf(el('IMG', 1, 1, 'https://x/track.gif')), 1, 1, MIN_IMAGE_SIDE), null)
// Ảnh nhỏ đứng trước không được che mất ảnh thật đứng sau.
assert.strictEqual(
  imageUnderPoint(docOf(el('IMG', 1, 1, 'https://x/track.gif'), el('IMG', 200, 200, 'https://x/real.jpg')), 1, 1, MIN_IMAGE_SIDE),
  'https://x/real.jpg')
// <img> chưa có src (placeholder lazy-load) không được che mất ảnh thật nằm sâu hơn.
assert.strictEqual(
  imageUnderPoint(docOf(el('IMG', 200, 200, undefined), el('IMG', 200, 200, 'https://x/real.jpg')), 1, 1, MIN_IMAGE_SIDE),
  'https://x/real.jpg')

// Nhấc lớp phủ: chỉ đụng element NẰM TRÊN ảnh, và trả lại đúng giá trị cũ (kể cả giá trị
// trang tự đặt sẵn) — ghi đè vĩnh viễn pointer-events của trang là phá layout người khác.
const cover1 = el('DIV', 50, 50)
const cover2 = el('DIV', 50, 50)
cover2.style.pointerEvents = 'auto'
const pic = el('IMG', 200, 200, 'https://x/c.jpg')
const under = el('DIV', 50, 50)
const doc = docOf(cover1, cover2, pic, under)
assert.strictEqual(liftCoversAt(doc, 1, 1), true)
assert.strictEqual(cover1.style.pointerEvents, 'none')
assert.strictEqual(cover2.style.pointerEvents, 'none')
// Element DƯỚI ảnh không liên quan, không được đụng tới.
assert.strictEqual(under.style.pointerEvents, '')
doc.__fbmessRestoreCovers()
assert.strictEqual(cover1.style.pointerEvents, '')
assert.strictEqual(cover2.style.pointerEvents, 'auto')
// Ảnh đã ở trên cùng thì không có gì để nhấc — main dùng giá trị này để bỏ qua bước khôi phục.
assert.strictEqual(liftCoversAt(docOf(el('IMG', 200, 200, 'https://x/d.jpg')), 1, 1), false)
assert.strictEqual(liftCoversAt(docOf(el('DIV', 50, 50)), 1, 1), false)

// CỔNG CHẶN: hai hàm trên chạy ở HAI nơi — gọi trực tiếp trong preload, và serialize bằng
// toString() để chạy trong trang qua executeJavaScript. Tham chiếu ra module scope sẽ
// `undefined` ở nơi thứ hai và hỏng IM LẶNG (menu không bao giờ hiện trên ảnh bị phủ, không
// có lỗi nào in ra). Danh sách dưới đây là mọi tên ở module scope của image-menu.js.
for (const fn of [imageUnderPoint, liftCoversAt]) {
  const src = fn.toString()
  for (const name of ['MIN_IMAGE_SIDE', 'SAVABLE_PROTOCOLS', 'MIME_EXT', 'COPY_LABEL',
    'SAVE_LABEL', 'RESTORE_JS', 'baseName', 'extFromMime', 'hasExtension', 'canSaveImage']) {
    assert.ok(!new RegExp('\\b' + name + '\\b').test(src),
      `${fn.name} phải tự chứa: đang tham chiếu ${name} ở module scope, sẽ undefined khi chạy trong trang`)
  }
}

const os = require('os')
const fs = require('fs')
const path = require('path')
const { loadPrefs, savePrefs } = require('./prefs')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fbmess-prefs-'))

// Chưa có file → mặc định. enabled=null nghĩa "chưa chọn", khác [] nghĩa "chọn rỗng".
assert.deepStrictEqual(loadPrefs(dir), { enabled: null, railCollapsed: false })

// File rác không được làm sập app.
fs.writeFileSync(path.join(dir, 'prefs.json'), '{ this is not json')
assert.deepStrictEqual(loadPrefs(dir), { enabled: null, railCollapsed: false })

// Kiểu sai từng field cũng phải chịu được.
fs.writeFileSync(path.join(dir, 'prefs.json'), JSON.stringify({ enabled: 'messenger', railCollapsed: 'true' }))
assert.deepStrictEqual(loadPrefs(dir), { enabled: null, railCollapsed: false })
fs.writeFileSync(path.join(dir, 'prefs.json'), JSON.stringify({ enabled: ['messenger', 7, null] }))
assert.deepStrictEqual(loadPrefs(dir), { enabled: ['messenger'], railCollapsed: false })

// Round trip.
savePrefs(dir, { enabled: ['messenger', 'zalo'], railCollapsed: true })
assert.deepStrictEqual(loadPrefs(dir), { enabled: ['messenger', 'zalo'], railCollapsed: true })

// Ghi xong không được để lại file tạm.
assert.deepStrictEqual(fs.readdirSync(dir), ['prefs.json'])

fs.rmSync(dir, { recursive: true, force: true })

console.log(`selftest OK (${SERVICES.length} services)`)
