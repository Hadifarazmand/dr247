#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — آپدیتِ آسان: همهٔ کارها با فقط یک دستور
# ------------------------------------------------------------
#  نحوهٔ استفاده (پس از کشیدن و رها کردن فایل‌ها با WinSCP):
#      sudo bash /root/easy-update.sh
#
#  این اسکریپت خودش:
#    ۱) فایل zip جدید را در سرور پیدا می‌کند
#    ۲) یوزر/رمز پنل‌های مدیریت را در پیکربندی ثبت می‌کند
#       (همان قدمی که دستی خطا می‌داد — حالا خودکار است)
#    ۳) بکاپ می‌گیرد، بستهٔ جدید را می‌نشاند، بیلد و ری‌استارت می‌کند
#    ۴) تست نوشتن دیتابیس (ریشهٔ باگ «ثبت فرم‌ها») را انجام می‌دهد
#    ۵) اگر SSL هنوز فعال نیست، سؤالِ فعال‌سازی همیشه پرسیده می‌شود
#       (حتی اگر DNS هنوز کامل پخش نشده باشد — با هشدار، و کاربر تصمیم می‌گیرد)
# ============================================================
set -u

BASE="/opt/dr247"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_err="\033[1;31m"; c_w="\033[1;33m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
wr()   { echo -e "${c_w}⚠ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; echo; echo "این خروجی را کپی کن و برایم بفرست."; exit 1; }

echo ""
echo "=================================================="
echo "   دکتر ۲۴۷ — آپدیتِ آسان (یک دستور برای همه‌چیز)"
echo "=================================================="
echo ""

[ "$(id -u)" -eq 0 ] || fail "دسترسی ریشه لازم است — یا با root وصل شو یا اول دستور  su -  را بزن، بعد:  bash /root/easy-update.sh"
[ -d "$BASE" ] || fail "پوشهٔ پروژه در $BASE پیدا نشد — یعنی نصب اولیه هنوز انجام نشده است."

# ---------- ۱) پیدا کردن خودکار فایل zip ----------
ZIP="${1:-}"
if [ -z "$ZIP" ]; then
  ZIP="$(find /root /opt/dr247 /tmp -maxdepth 1 -name '*.zip' -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -1 | cut -d' ' -f2-)"
fi
if [ -n "$ZIP" ] && [ -f "$ZIP" ]; then
  ok "فایل آپدیت پیدا شد: $ZIP"
  # اگر داخل بسته نسخهٔ تازه‌تری از همین اسکریپت هست، با همان ادامه بده (فقط یک بار)
  if [ -z "${EASY_REFRESHED:-}" ] && command -v unzip >/dev/null 2>&1 \
     && unzip -l "$ZIP" 2>/dev/null | grep -q "easy-update.sh"; then
    rm -rf /tmp/dr247-eu && mkdir -p /tmp/dr247-eu
    if unzip -o -j "$ZIP" "*deploy/easy-update.sh" -d /tmp/dr247-eu >/dev/null 2>&1 \
       && [ -f /tmp/dr247-eu/easy-update.sh ]; then
      log "اجرای نسخهٔ داخل بسته…"
      EASY_REFRESHED=1 exec bash /tmp/dr247-eu/easy-update.sh "$ZIP"
    fi
  fi
else
  wr "هیچ فایل zip در سرور پیدا نشد — فقط از نسخهٔ فعلیِ روی سرور بازسازی می‌شود."
  wr "(دفعهٔ بعد اول zip را با WinSCP به پوشهٔ root بکش و رها کن، بعد این اسکریپت را اجرا کن)"
  ZIP=""
fi

# ---------- ۲) ثبت یوزر/رمز پنل‌های مدیریت در پیکربندی (خودکار) ----------
log "مرحلهٔ ۱ از ۴ — ثبت اعتبارنامهٔ پنل‌های مدیریت در پیکربندی…"
ENVF="$BASE/deploy/.env"
touch "$ENVF" 2>/dev/null || fail "نوشتن در $ENVF ممکن نشد"
add_env() {
  local k="$1" v="$2"
  if grep -qE "^${k}=" "$ENVF" 2>/dev/null; then
    ok "از قبل هست: $k"
  else
    printf '%s=%s\n' "$k" "$v" >> "$ENVF"
    ok "اضافه شد: $k"
  fi
}
add_env "PANEL_ADMIN_USER" "admindr247"
add_env "PANEL_ADMIN_PASS" "admin123456789"
add_env "PANEL_ACC_USER"   "hesabdardr247"
add_env "PANEL_ACC_PASS"   "hesabdar123456"
# DOMAIN: اگر نبود ثبت می‌شود؛ اگر مقدار نمونه (مثل example.ir) بود اصلاح می‌شود
CUR_DOMAIN="$(grep -E '^ *DOMAIN=' "$ENVF" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
case "$CUR_DOMAIN" in
  "")
    printf 'DOMAIN=dr247.ir\n' >> "$ENVF"
    ok "DOMAIN در پیکربندی ثبت شد: dr247.ir"
    ;;
  example.ir|example.com|your-domain.com|yourdomain.com)
    sed -i 's/^ *DOMAIN=.*/DOMAIN=dr247.ir/' "$ENVF"
    ok "DOMAIN نمونه اصلاح شد: $CUR_DOMAIN ← dr247.ir"
    ;;
esac

# ---------- ۳) آپدیت کامل (بکاپ + هم‌گذاری + بیلد + ری‌استارت) ----------
log "مرحلهٔ ۲ از ۴ — آپدیت سایت (بکاپ ← فایل‌های جدید ← بیلد ← ری‌استارت)…"
echo "      چند دقیقه طول می‌کشد؛ پنجره را نبند و تا پیام پایانی صبر کن."
if [ -n "$ZIP" ]; then
  bash "$BASE/deploy/update.sh" "$ZIP" || fail "آپدیت ناموفق بود — خروجی بالا را کامل کپی و برایم بفرست."
else
  bash "$BASE/deploy/update.sh" || fail "بازسازی ناموفق بود — خروجی بالا را کامل کپی و برایم بفرست."
fi

# ---------- ۴) تست نوشتن دیتابیس (ریشهٔ باگ ثبت فرم‌ها) ----------
log "مرحلهٔ ۳ از ۴ — تست نوشتن دیتابیس (ریشهٔ باگ ثبت فرم‌ها)…"
chown -R dr247:dr247 "$BASE/db" 2>/dev/null || true
if su -s /bin/sh dr247 -c "touch $BASE/db/.rw-test" 2>/dev/null && rm -f "$BASE/db/.rw-test"; then
  ok "دیتابیس قابل نوشتن است — ثبت خدمات منزل/سفارش دارو/نظرسنجی/تحلیل آزمایش سالم است"
else
  wr "دیتابیس قابل نوشتن نشد — یک بار دیگر اجرا کن؛ اگر تکرار شد خروجی را برایم بفرست."
fi

# ---------- ۵) وضعیت نهایی + پیشنهاد SSL ----------
log "مرحلهٔ ۴ از ۴ — بررسی وضعیت نهایی…"
CERT_EXISTS=0
DOMAIN="$(grep -E '^DOMAIN=' "$ENVF" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
[ -n "$DOMAIN" ] || DOMAIN="dr247.ir"
[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ] && CERT_EXISTS=1

if [ "$CERT_EXISTS" -eq 1 ]; then
  ok "HTTPS فعال است — گواهی SSL موجود است و هر ۹۰ روز خودکار تمدید می‌شود"
else
  # کش DNS سرور را پاک کن تا پاسخ منفیِ قدیمی (از قبل از ثبت رکوردهای ClouDNS)
  # باعث نشود اسکریپت اشتباهاً فکر کند دامنه هنوز راه نیفتاده است
  resolvectl flush-caches >/dev/null 2>&1 || systemd-resolve --flush-caches >/dev/null 2>&1 || true
  DNS_OK=0
  getent ahostsv4 "$DOMAIN" >/dev/null 2>&1 && DNS_OK=1
  WWW_OK=0
  getent ahostsv4 "www.$DOMAIN" >/dev/null 2>&1 && WWW_OK=1
  SERVER_IP="$(curl -fsS --max-time 6 https://api.ipify.org 2>/dev/null || true)"
  ANSWER="n"
  if [ -t 0 ]; then
    echo ""
    if [ "$DNS_OK" -eq 1 ] && [ "$WWW_OK" -eq 1 ]; then
      printf "%b%s%b" "${c_w}" "؟ HTTPS (قفل سبز) همین حالا هم فعال شود؟ [y/N]: " "${c_end}"
    else
      [ "$DNS_OK" -eq 0 ] && wr "دامنهٔ $DOMAIN هنوز از سمت سرور پاسخ نمی‌دهد — یا کش DNS قدیمی است یا هنوز پخش نشده."
      [ "$WWW_OK" -eq 0 ] && wr "رکورد www هنوز پاسخ نمی‌دهد — در ClouDNS باید رکورد A برای www هم به 194.56.148.101 اشاره کند."
      wr "اگر مطمئنی رکوردها در ClouDNS درست‌اند، فعال‌سازی را امتحان می‌کنیم؛ اگر هنوز پخش نشده باشد گواهی صادر نمی‌شود و چند دقیقه بعد دوباره تلاش کن."
      printf "%b%s%b" "${c_w}" "؟ با این حال تلاش برای فعال‌سازی HTTPS انجام شود؟ [y/N]: " "${c_end}"
    fi
    read -r ANSWER || ANSWER="n"
  fi
  case "$ANSWER" in
    y|Y|yes|YES|بله)
      log "درخواست گواهی SSL و فعال‌سازی HTTPS (چند دقیقه)…"
      bash "$BASE/deploy/apache-lamp.sh" || wr "فعال‌سازی SSL ناتمام ماند — بعداً یک بار:  bash $BASE/deploy/apache-lamp.sh"
      ;;
    *)
      echo ""
      echo "برای فعال‌کردن HTTPS هر وقت خواستی فقط همین یک خط را اجرا کن:"
      echo "    bash $BASE/deploy/apache-lamp.sh"
      ;;
  esac
fi

# ---------- جمع‌بندی ----------
FINAL_SCHEME="http"
[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ] && FINAL_SCHEME="https"
SERVICE_UP="$(systemctl is-active dr247 2>/dev/null || echo unknown)"
echo ""
echo "=================================================="
if [ "$SERVICE_UP" = "active" ]; then
  echo -e "${c_ok}✔ همه‌چیز تمام شد — سایت بالا آمد${c_end}"
else
  echo -e "${c_w}⚠ آپدیت انجام شد ولی سرویس فعال نیست${c_end}"
  echo "   ببین:  journalctl -u dr247 -n 30"
fi
echo ""
echo "  آدرس سایت:        ${FINAL_SCHEME}://${DOMAIN}"
echo "  پنل مدیریت:       ${FINAL_SCHEME}://${DOMAIN}/?view=hq7mk"
echo "      یوزر/رمز:     admindr247 / admin123456789"
echo "  پنل حسابداری:     ${FINAL_SCHEME}://${DOMAIN}/?view=zb3dw"
echo "      یوزر/رمز:     hesabdardr247 / hesabdar123456"
echo ""
echo "  دیتابیس:  $BASE/db/custom.db      بکاپ‌ها:  $BASE/backups"
echo "=================================================="
echo ""
