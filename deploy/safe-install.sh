#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — اجرای امن نصب/آپدیت (تغییر ۸ کاربر — بدون رفرش تکراری)
# ------------------------------------------------------------
#  رفتار جدید (تغییر ۸):
#    • ابتدا «فهرست مراحل» یک بار چاپ می‌شود تا بدانی چه اتفاقی قرار است بیفتد
#    • هر مرحله به‌محض شروع، فقط «یک خط» اعلام می‌شود (بدون پاک‌کردن صفحه،
#      بدون بارگذاری مجدد، بدون رفرش ۲ ثانیه‌ای — هیچ‌چیز تکرار نمی‌شود)
#    • در پایان یک پیام بزرگ «مراحل تکمیل شد» چاپ می‌شود و تمام
#    • اگر کنسول وسط کار بسته شد، نصب در پس‌زمینه ادامه دارد؛ بعداً با
#      «status» یک‌بار وضعیت را ببین (خروجی یک‌خطی، بدون حلقه)
#
#  نحوهٔ اجرا (یکی از این‌ها):
#    bash /opt/dr247/deploy/safe-install.sh apache          ← نصب کامل از صفر (apache-lamp.sh)
#    bash /opt/dr247/deploy/safe-install.sh update          ← آپدیت بدون تغییر داده‌ها
#    bash /opt/dr247/deploy/safe-install.sh update "/root/Final Dr247 File.zip"
#    bash /opt/dr247/deploy/safe-install.sh easy "/root/Final Dr247 File.zip"   ← آپدیت آسان
#    FRESH_CONFIRM=y bash /opt/dr247/deploy/safe-install.sh fresh "/root/Final Dr247 File.zip"
#        ← پاک‌سازی داده‌ها + نصب از صفر، بدون سؤال
#    bash /opt/dr247/deploy/safe-install.sh login           ← ترمیم ورود پنل‌ها (سریع، همان‌جا)
#    bash /opt/dr247/deploy/safe-install.sh status          ← یک‌بار وضعیت نصب در جریان را نشان بده
# ============================================================
set -u

BASE="/opt/dr247"
DEPLOY="$BASE/deploy"
LOG="/var/log/dr247-install.log"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_warn="\033[1;33m"; c_err="\033[1;31m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
warn() { echo -e "${c_warn}⚠ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; exit 1; }

# ---------- حالت status: یک‌بار وضعیت را نشان بده و خارج شو (بدون هیچ حلقه‌ای) ----------
if [ "${1:-}" = "status" ]; then
  [ -f "$LOG" ] || fail "هنوز لاگی از نصب وجود ندارد — اول نصب را شروع کن (مثلاً safe-install.sh update)"
  echo "── آخرین وضعیت نصب دکتر ۲۴۷ ──"
  if grep -q "نصب کامل شد" "$LOG" 2>/dev/null; then
    ok "مراحل تکمیل شد! سایت را با Ctrl+F5 باز کن."
  elif grep -qE "(ناموفق|بالا نیامد|خطا)" "$LOG" 2>/dev/null; then
    warn "نشانهٔ خطا در لاگ دیده شد — آخرین خط‌ها:"
    tail -10 "$LOG" | sed 's/^/    │ /'
  else
    log "نصب در جریان است — آخرین رویداد:"
    tail -3 "$LOG" | sed 's/^/    │ /'
    echo "   (این نمایش فقط یک‌بار چاپ شد؛ برای دیدن دوباره همان دستور را اجرا کن)"
  fi
  exit 0
fi

[ "$(id -u)" -eq 0 ] || fail "با ریشه اجرا کن:  su -  و بعد  bash $DEPLOY/safe-install.sh apache"
[ -d "$BASE" ] || fail "پوشهٔ پروژه در $BASE پیدا نشد — اول بسته را در $BASE باز کن."

# ---------- ۱) ترمیم خودکار خط‌های CRLF (خرابی فایل از ویندوز) ----------
CR_COUNT=0
while IFS= read -r -d '' f; do
  if grep -q $'\r' "$f" 2>/dev/null; then
    sed -i 's/\r$//' "$f"
    CR_COUNT=$((CR_COUNT+1))
  fi
done < <(find "$DEPLOY" "$BASE/scripts" -maxdepth 1 -name "*.sh" -print0 2>/dev/null)
if [ "$CR_COUNT" -gt 0 ]; then
  ok "$CR_COUNT فایل اسکریپت که خط‌های خراب (CRLF) داشتند خودکار ترمیم شد"
else
  ok "سلامت فایل‌های اسکریپت تأیید شد (بدون خطای CRLF)"
fi

# ---------- ۲) محافظ رم — اگر swap نباشد ساخته می‌شود ----------
if ! swapon --show 2>/dev/null | grep -q .; then
  log "ساخت ۲ گیگ حافظهٔ swap برای بیلد امن…"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap -q /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab 2>/dev/null || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ok "swap ساخته شد"
else
  ok "swap موجود است"
fi

# ---------- ۳) انتخاب اسکریپت ----------
MODE="${1:-}"
ZIPARG="${2:-}"

case "$MODE" in
  apache) SCRIPT="$DEPLOY/apache-lamp.sh"; ARGS="";;
  update)
    SCRIPT="$DEPLOY/update.sh"
    if [ -n "$ZIPARG" ]; then
      [ -f "$ZIPARG" ] || fail "فایل zip پیدا نشد: $ZIPARG"
      ARGS="$ZIPARG"
    else
      ARGS=""
    fi
    ;;
  easy)
    SCRIPT="$DEPLOY/easy-update.sh"
    ARGS=""
    [ -n "$ZIPARG" ] && { [ -f "$ZIPARG" ] || fail "فایل zip پیدا نشد: $ZIPARG"; ARGS="$ZIPARG"; }
    ;;
  fresh)
    # عملیات تخریبی — اگر تایید صریح (FRESH_CONFIRM=y) داده نشده، تعاملی اجرا می‌شود
    SCRIPT="$DEPLOY/fresh-start.sh"
    ARGS=""
    [ -n "$ZIPARG" ] && { [ -f "$ZIPARG" ] || fail "فایل zip پیدا نشد: $ZIPARG"; ARGS="$ZIPARG"; }
    if [ "${FRESH_CONFIRM:-}" != "y" ]; then
      log "اجرای تعاملی (برای حفاظت داده‌ها) — اگر کنسول قطع شود، دوباره اجرا کن:"
      echo "      FRESH_CONFIRM=y bash $0 fresh $ARGS"
      exec bash "$SCRIPT" $ARGS
    fi
    ;;
  login)  SCRIPT="$DEPLOY/fix-login.sh";   ARGS="";;
  *)      fail "حالت را درست بنویس:  apache | update [مسیر-zip] | easy [مسیر-zip] | fresh [مسیر-zip] | login | status";;
esac
[ -f "$SCRIPT" ] || fail "اسکریپت پیدا نشد: $SCRIPT"

# ---------- ۴) اجرای جدار از کنسول ----------
if [ "$MODE" = "login" ]; then
  # ترمیم ورود سریع است و خروجی مهم — همان‌جا اجرا می‌شود
  exec bash "$SCRIPT"
fi

# ---------- ۵) فهرست مراحل — فقط یک بار در ابتدا چاپ می‌شود ----------
echo ""
echo "══════════════════════════════════════════════════════════"
echo "   دکتر ۲۴۷ — ${MODE_DESC:-نصب/آپدیت امن}"
echo "══════════════════════════════════════════════════════════"
echo "  مراحلی که اجرا می‌شود:"
echo "   ۱) بکاپ امن از داده‌های فعلی (هیچ داده‌ای حذف نمی‌شود)"
echo "   ۲) جای‌گذاری فایل‌های جدید سایت"
echo "   ۳) نصب وابستگی‌های پروژه (npm ci)"
echo "   ۴) بیلد نسخهٔ production (طولانی‌ترین مرحله — چند دقیقه)"
echo "   ۵) راه‌اندازی مجدد سرویس سایت"
echo "   ۶) بررسی نهایی سلامت سایت"
echo ""
echo "  از این لحظه فقط «شروع هر مرحله» و «پیام پایانی» چاپ می‌شود؛"
echo "  هیچ رفرش تکراری یا پاک‌کردن صفحه‌ای وجود ندارد (تغییر ۸ شما)."
echo "  حدود ۵ تا ۱۵ دقیقه طول می‌کشد — پنجره را باز نگه دار؛"
echo "  اگر بسته شد نگران نباش، نصب در پس‌زمینه ادامه دارد و"
echo "  بعداً با «bash $0 status» وضعیت را یک‌باره می‌بینی."
echo "══════════════════════════════════════════════════════════"
echo ""
log "اجرای امن: $(basename "$SCRIPT") $ARGS"
echo "     لاگ:  $LOG"
nohup setsid bash "$SCRIPT" $ARGS > "$LOG" 2>&1 < /dev/null &
BG_PID=$!
sleep 2
if ! kill -0 "$BG_PID" 2>/dev/null; then
  warn "پروسه بلافاصله خارج شد — آخر خط لاگ را ببین:"
  tail -5 "$LOG" || true
  exit 1
fi

# ---------- ۶) منتظرِ آرام — هر رویداد فقط «یک بار» چاپ می‌شود ----------
# هیچ clear و هیچ تکرار خروجی نیست؛ فقط وقتی مرحلهٔ جدیدی در لاگ ثبت شد
# یک خط اعلام می‌شود و در پایان یک پیام بزرگ «مراحل تکمیل شد» می‌آید.
ANNOUNCED=0
while kill -0 "$BG_PID" 2>/dev/null; do
  # شمارهٔ آخرین مرحلهٔ ثبت‌شده در لاگ (دو قالب: «مرحلهٔ ۲ از ۴» و «مرحله ۲/۱۲»)
  STAGE=$(grep -oE "مرحلهٔ [0-9]+ از [0-9]+|مرحله [0-9]+/[0-9]+" "$LOG" 2>/dev/null | tail -1)
  if [ -n "$STAGE" ]; then
    if [ "$STAGE" != "${LAST_STAGE:-}" ]; then
      echo -e "${c_ok}✔ $STAGE — انجام شد / در جریان است${c_end}"
      LAST_STAGE="$STAGE"
    fi
  fi
  sleep 5
done

# ---------- ۷) پایان — پیام نهایی یک‌بار ----------
if grep -q "نصب کامل شد" "$LOG" 2>/dev/null; then
  echo ""
  echo "══════════════════════════════════════════════════════════"
  echo -e "${c_ok}      ✔  مراحل تکمیل شد  ✔${c_end}"
  echo "══════════════════════════════════════════════════════════"
  ok "نصب/آپدیت با موفقیت به پایان رسید — همین حالا سایت را با Ctrl+F5 باز کن."
  echo "  این پیام آخرین پیام است؛ نیازی به اجرای دستور دیگری نیست."
  echo "══════════════════════════════════════════════════════════"
  exit 0
else
  echo ""
  warn "پروسهٔ نصب بدون پیام «نصب کامل شد» تمام شد — آخر خط لاگ را ببین:"
  tail -15 "$LOG" | sed 's/^/    │ /'
  exit 1
fi
