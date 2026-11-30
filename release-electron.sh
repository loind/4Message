#!/usr/bin/env bash
# Build rồi đẩy bản Electron lên GitHub Release.
#
#   ./release-electron.sh
#
# KHÔNG commit DMG vào repo: nó 112 MB mà GitHub chặn cứng push file > 100 MB, và mỗi bản
# build sẽ nằm vĩnh viễn trong git history. Release asset không vào history, giới hạn 2 GB.
set -euo pipefail
cd "$(dirname "$0")"

APP_NAME=4Message
REPO=loind/4Message

command -v gh >/dev/null || { echo "cần gh CLI: brew install gh"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "gh chưa login: gh auth login"; exit 1; }

# Release phải tra được về đúng một commit. Cây còn thay đổi thì bundle mang cờ DIRTY và
# không ai biết nó là code nào.
[ -z "$(git status --porcelain)" ] || { echo "cây làm việc còn thay đổi chưa commit"; exit 1; }

# Gate PII: đây là điểm nội dung thành CÔNG KHAI. Hook pre-commit không theo clone nên
# không tin được là nó đã chạy; chỗ này thì luôn chạy.
./tools/pii-guard.sh --tree || { echo "release bị chặn vì pii-guard"; exit 1; }

BUILD=$(git rev-list --count HEAD)
COMMIT=$(git rev-parse --short HEAD)
TAG="electron-b$BUILD"

# Tag phải trỏ đúng commit đã build. Thiếu --target thì gh gắn tag mới vào đầu nhánh mặc định
# (main), nên release từ nhánh khác sẽ mang DMG của code này nhưng tag của code khác.
# --target chỉ nhận commit đã có trên remote.
[ -n "$(git branch -r --contains HEAD)" ] || { echo "commit $COMMIT chưa push — git push trước"; exit 1; }

# Nhánh khác main = bản beta: đánh dấu prerelease để install-electron.sh (lấy release
# "latest", vốn bỏ qua prerelease) không tự cài nó cho máy dùng.
BRANCH=$(git branch --show-current)
PRERELEASE=""
TITLE="Electron build $BUILD"
if [ "$BRANCH" != main ]; then
  PRERELEASE="--prerelease"
  TITLE="$TITLE (beta, $BRANCH)"
fi

if gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  echo "release $TAG đã có. Commit thêm rồi release lại — số build đi theo số commit."
  exit 1
fi

# Mỗi bản phát hành phải có changelog. Gate ở đây chứ không nhắc suông: mục changelog viết
# sau khi release xong thì không bao giờ được viết.
head -n 20 CHANGELOG.md | grep -q "^## b$BUILD\b" || {
  echo "CHANGELOG.md thiếu mục '## b$BUILD' ở đầu file — viết changelog rồi release lại"
  exit 1
}
# Mục trên cùng (từ '## ' đầu tiên đến trước '## ' kế tiếp) thành release notes.
CHANGES=$(awk '/^## /{n++} n==1' CHANGELOG.md)

./build-electron.sh
./build-dmg.sh --keep

ELECTRON_VER=$(node -p "require('./electron/package.json').devDependencies.electron")
gh release create "$TAG" "$APP_NAME-arm64.dmg" --repo "$REPO" \
  --target "$(git rev-parse HEAD)" $PRERELEASE \
  --title "$TITLE" \
  --notes "commit \`$COMMIT\` · electron $ELECTRON_VER · arm64

$CHANGES

## Cài

\`\`\`bash
./install-electron.sh
\`\`\`

Tải bằng \`gh\` nên không bị Gatekeeper chặn.

## Nếu tải DMG bằng browser

macOS sẽ báo *\"Apple could not verify ... is free of malware\"* và **không** có nút Open
Anyway. App ký ad-hoc, chưa notarize — cần Apple Developer Program (\$99/năm) mới hết hẳn.

Bỏ cờ quarantine là mở được, một lệnh, và app kéo ra khỏi DMG cũng sạch luôn:

\`\`\`bash
xattr -dr com.apple.quarantine ~/Downloads/$APP_NAME-arm64.dmg
\`\`\`"

echo "→ $(gh release view "$TAG" --repo "$REPO" --json url -q .url)"
