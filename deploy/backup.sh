#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — بکاپ دیتابیس (+ کلید رمزنگاری)
# ------------------------------------------------------------
#  اجرا:  sudo bash backup.sh        (به‌صورت دستی)
#  روزانه ساعت ۳:۳۰ خودکار با cron اجرا می‌شود (deploy.sh تنظیم می‌کند)
#
#  نکته مهم: اسنپ‌شات دیتابیس با sqlite3 .backup گرفته می‌شود —
#  یعنی حتی وقتی سایت در حال کار است، بکاپ کاملاً سالم و سازگار است.
#  هر بکاپ شامل: custom.db + .keys.json (کلید رمزنگاری — حیاتی!)
#  نگهداری: ۱۴ نسخه آخر؛ بقیه خودکار حذف می‌شوند.
# ------------------------------------------------------------
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB="$BASE_DIR/db/custom.db"
KEYS="$BASE_DIR/db/.keys.json"
DEST="$BASE_DIR/backups"

[ -f "$DB" ] || { echo "[$(date '+%F %T')] دیتابیس پیدا نشد: $DB"; exit 1; }
command -v sqlite3 >/dev/null 2>&1 || apt-get install -y -qq sqlite3 > /dev/null

mkdir -p "$DEST"
TS="$(date +%Y%m%d-%H%M%S)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

# اسنپ‌شات سازگار حتی حین کار سایت
sqlite3 "$DB" ".backup '$STAGE/custom.db'"

if [ -f "$KEYS" ]; then
  cp "$KEYS" "$STAGE/.keys.json"
fi

OUT="$DEST/dr247-backup-$TS.tar.gz"
tar czf "$OUT" -C "$STAGE" custom.db $( [ -f "$STAGE/.keys.json" ] && echo .keys.json ) 2>/dev/null \
  || tar czf "$OUT" -C "$STAGE" custom.db

# نگهداری ۱۴ نسخه آخر
ls -1t "$DEST"/dr247-backup-*.tar.gz 2>/dev/null | tail -n +15 | xargs -r rm -f --

echo "[$(date '+%F %T')] ✔ بکاپ: $OUT ($(du -h "$OUT" | cut -f1))"
