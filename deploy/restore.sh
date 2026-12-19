#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — بازگردانی دیتابیس از فایل بکاپ
# ------------------------------------------------------------
#  اجرا:  sudo bash restore.sh /opt/dr247/backups/dr247-backup-XXXX.tar.gz
#
#  ⚠ هشدار: دیتابیس فعلی با محتوای بکاپ جایگزین می‌شود!
#  (قبل از بازگردانی، script خودش یک بکاپ اضطراری از وضعیت فعلی می‌گیرد)
# ------------------------------------------------------------
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_USER="dr247"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_err="\033[1;31m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "با sudo اجرا کن"
ARC="${1:-}"
[ -n "$ARC" ] && [ -f "$ARC" ] || fail "مسیر فایل بکاپ را بده:  sudo bash restore.sh مسیر-فایل"

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
tar xzf "$ARC" -C "$STAGE"
[ -f "$STAGE/custom.db" ] || fail "ساختار بکاپ نامعتبر است (custom.db داخل فایل نبود)"

log "بکاپ اضطراری از وضعیت فعلی…"
bash "$BASE_DIR/deploy/backup.sh"

log "توقف موقت سرویس…"
systemctl stop dr247

install -o "$APP_USER" -g "$APP_USER" -m 600 "$STAGE/custom.db" "$BASE_DIR/db/custom.db"
if [ -f "$STAGE/.keys.json" ]; then
  install -o "$APP_USER" -g "$APP_USER" -m 600 "$STAGE/.keys.json" "$BASE_DIR/db/.keys.json"
fi
rm -f "$BASE_DIR/db/custom.db-wal" "$BASE_DIR/db/custom.db-shm" "$BASE_DIR/db/custom.db-journal"

log "راه‌اندازی مجدد…"
systemctl start dr247
sleep 4
if curl -fsS --max-time 10 "http://127.0.0.1:3000/api" > /dev/null 2>&1; then
  ok "بازگردانی موفق — سایت سالم بالا آمد ✔"
else
  fail "سرویس بالا نیامد — لاگ:  journalctl -u dr247 -n 50"
fi
