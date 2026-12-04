#!/bin/bash
# Claude Code PostToolUse 훅: 앱 소스(src/, index.html, style.css)가 바뀌면 Vite 빌드로 문법 오류를 검사합니다.
# 결과물은 임시 폴더에 만들어 dist/는 건드리지 않습니다. 실패하면 exit 2로 오류를 Claude에게 돌려줍니다.
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
FILE="$(jq -r '.tool_input.file_path // .tool_response.filePath // empty')"

case "$FILE" in
  "$PROJECT_DIR"/src/*|"$PROJECT_DIR"/index.html|"$PROJECT_DIR"/style.css) ;;
  *) exit 0 ;;
esac

OUT_DIR="${TMPDIR:-/tmp}/our-vault-build-check"
cd "$PROJECT_DIR" || exit 0
if ! LOG="$(npx --no-install vite build --logLevel error --outDir "$OUT_DIR" --emptyOutDir 2>&1)"; then
  echo "빌드 검사 실패 (${FILE#$PROJECT_DIR/} 수정 후):" >&2
  echo "$LOG" | tail -n 30 >&2
  exit 2
fi
exit 0
