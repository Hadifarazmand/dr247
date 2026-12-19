#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — معاینهٔ کامل سلامت سایت در یک دستور
# ------------------------------------------------------------
#  کاربرد: هر وقت سایت بالا نمی‌آید یا وارد پنل نمی‌شوی، این را
#  اجرا کن و «کل خروجی را کپی و در چت بفرست» تا ریشهٔ مشکل در چند
#  ثانیه معلوم شود — بدون حدس زدن.
#
#  نحوه اجرا:   bash /opt/dr247/deploy/status.sh
# ============================================================
set -u

BASE="/opt/dr247"
c_ok="\033[1;32m"; c_info="\033[1;36m"; c_warn="\033[1;33m"; c_err="\033[1;31m"; c_end="\033[0m"
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
bad()  { echo -e "${c_err}✖ $*${c_end}"; }
info() { echo -e "${c_info}• $*${c_end}"; }
warn() { echo -e "${c_warn}⚠ $*${c_end}"; }

echo ""
echo "=================================================="
echo "   دکتر ۲۴۷ — گزارش سلامت سایت (نسخهٔ خام برای پشتیبانی)"
echo "=================================================="
echo ""
echo "── سرویس برنامه ──"
if systemctl is-active --quiet dr247 2>/dev/null; then
  SINCE="$(systemctl show dr247 -p ActiveEnterTimestamp --value 2>/dev/null)"
  ok "سرویس dr247 فعال است (از: $SINCE)"
else
  bad "سرویس dr247 خاموش/خراب است"
  echo "  دلیل آخرین خرابی (۳ خط آخر):"
  journalctl -u dr247 -n 3 --no-pager 2>/dev/null | sed 's/^/    /'
fi

echo ""
echo "── پاسخ‌گویی سایت (داخل سرور) ──"
CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 http://127.0.0.1:3000/api 2>/dev/null || echo '000')"
if [ "$CODE" = "200" ] || [ "$CODE" = "401" ]; then
  ok "اپ روی پورت 3000 پاسخ می‌دهد (کد $CODE)"
else
  bad "اپ روی پورت 3000 پاسخ نمی‌دهد (کد $CODE)"
fi

echo ""
echo "── آپاچی و HTTPS ──"
if systemctl is-active --quiet apache2 2>/dev/null; then
  ok "آپاچی فعال است"
else
  bad "آپاچی غیرفعال است —  systemctl restart apache2"
fi
DOMAIN="$(grep -E '^ *DOMAIN=' "$BASE/deploy/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d ' ' || true)"
if [ -n "$DOMAIN" ]; then
  CERT="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"
  if [ -f "$CERT" ]; then
    EXP="$(openssl x509 -enddate -noout -in "$CERT" 2>/dev/null | cut -d= -f2)"
    ok "گواهی SSL موجود — انقضا: $EXP"
  else
    warn "گواهی SSL هنوز صادر نشده (سایت روی http کار می‌کند)"
  fi
  IP_SRV="$(curl -fsS4 --max-time 8 https://api.ipify.org 2>/dev/null || echo '?')"
  IP_DNS="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1; exit}' || echo '?')"
  if [ "$IP_DNS" = "$IP_SRV" ]; then
    ok "DNS درست است: $DOMAIN → $IP_SRV"
  else
    warn "DNS ناهماهنگ: دامنه → $IP_DNS  ولی سرور → $IP_SRV"
  fi
else
  warn "DOMAIN در deploy/.env خالی است"
fi

echo ""
echo "── پیکربندی پنل‌ها (بدون نمایش رمز) ──"
if [ -f /etc/dr247.env ]; then
  for K in PANEL_ADMIN_USER PANEL_ADMIN_PASS PANEL_ACC_USER PANEL_ACC_PASS AUTH_SECRET; do
    if grep -qE "^${K}=." /etc/dr247.env 2>/dev/null; then
      ok "$K تنظیم شده"
    else
      bad "$K در /etc/dr247.env نیست ← ورود پنل خراب می‌شود؛ اجرا کن:  bash $BASE/deploy/fix-login.sh"
    fi
  done
else
  bad "فایل /etc/dr247.env وجود ندارد — با apache-lamp.sh یا fix-login.sh ساخته می‌شود"
fi

echo ""
echo "── دیتابیس و دسترسی نوشتن ──"
DB="$BASE/db/custom.db"
if [ -f "$DB" ]; then
  ok "دیتابیس موجود است ($(du -h "$DB" | cut -f1))"
  OWNER="$(stat -c '%U:%G' "$DB" 2>/dev/null)"
  if [ "$OWNER" = "dr247:dr247" ]; then
    ok "مالکیت دیتابیس درست است ($OWNER)"
  else
    bad "مالکیت دیتابیس $OWNER است — باید dr247:dr247 باشد ← فرم‌ها خطا می‌دهند؛ اجرا کن:  chown -R dr247:dr247 $BASE/db"
  fi
else
  bad "دیتابیس پیدا نشد: $DB"
fi

echo ""
echo "── منابع سرور ──"
info "رم: $(free -h | awk '/^Mem:/{print "استفاده "$3" از "$2}')"
info "swap: $(free -h | awk '/^Swap:/{print $2}') — اگر «0B» است و بیلد می‌کنی، اول safe-install.sh را اجرا کن"
DISK="$(df -h / | awk 'NR==2{print $5}')"
info "دیسک ریشه: $DISK پر شده"
if [ "${DISK%\%}" -ge 90 ] 2>/dev/null; then
  bad "دیسک بالای ۹۰٪ پر است — فایل‌های اضافه را پاک کن"
fi

echo ""
echo "── ۱۰ خط آخر لاگ برنامه ──"
journalctl -u dr247 -n 10 --no-pager 2>/dev/null | sed 's/^/    /' || true

echo ""
echo "=================================================="
echo "این خروجی را کامل کپی کن و در چت بفرست — با همین،"
echo "ریشهٔ مشکل دقیقاً معلوم می‌شود."
echo "=================================================="
echo ""
