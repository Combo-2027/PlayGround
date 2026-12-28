#!/usr/bin/env bash
set -Eeuo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL}" 
: "${CAPTURE_DIR:?Set CAPTURE_DIR}"
mkdir -p "$CAPTURE_DIR"

cleanup() {
  if command -v playwright-cli >/dev/null 2>&1; then
    /usr/bin/time -p playwright-cli close >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT HUP INT TERM

RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"

timeout 60 bash -c 'until curl -fsS --max-time 5 "$1" >/dev/null 2>&1; do sleep 1; done' _ "$CAPTURE_URL" || {
  echo "Navigation failure: URL did not become reachable: $CAPTURE_URL" >&2
  exit 75
}

capture() {
  local viewport="$1"
  local output="$2"
  if [[ "$viewport" == "desktop" ]]; then
    /usr/bin/time -p playwright-cli open "$CAPTURE_URL" >/dev/null
  else
    /usr/bin/time -p playwright-cli open "$CAPTURE_URL" >/dev/null
  fi
  /usr/bin/time -p sleep 3
  if [[ "$viewport" == "mobile" ]]; then
    /usr/bin/time -p playwright-cli set viewport-size 390 844 >/dev/null 2>&1 || true
  else
    /usr/bin/time -p playwright-cli set viewport-size 1280 720 >/dev/null 2>&1 || true
  fi
  /usr/bin/time -p sleep 2
  /usr/bin/time -p playwright-cli screenshot --filename="$output" >/dev/null
}

capture desktop "$CAPTURE_DIR/final-desktop.png"
/usr/bin/time -p playwright-cli close >/dev/null 2>&1 || true
capture mobile "$CAPTURE_DIR/final-mobile.png"

[[ -s "$CAPTURE_DIR/final-desktop.png" ]] || { echo "Desktop rendering defect: screenshot missing" >&2; exit 1; }
[[ -s "$CAPTURE_DIR/final-mobile.png" ]] || { echo "Mobile rendering defect: screenshot missing" >&2; exit 1; }

cleanup
trap - EXIT HUP INT TERM
printf 'Captured desktop and mobile views in %s\n' "$CAPTURE_DIR"
