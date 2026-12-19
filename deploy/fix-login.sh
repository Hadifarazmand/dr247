#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — ترمیم اضطراری ورود پنل‌های مدیریت (ادمین/حسابدار)
# ------------------------------------------------------------
#  کاربرد: وقتی وارد پنل ادمین نمی‌شوی (خطای «اعتبارنامه مقداردهی
#  نشده» یا «نام کاربری یا رمز اشتباه است» بعد از جابه‌جایی دیتابیس).
#
#  این اسکریپت:
#    ۱) چهار خط PANEL_* را (اگر نیستند) به deploy/.env اضافه می‌کند
#       (پیکربندی پایدار — هر آپدیت آینده هم از آن می‌خواند)
#    ۲) همان خط‌ها را به فایل محیطی سرویس /etc/dr247.env اضافه می‌کند
#    ۳) سرویس را ری‌استارت می‌کند — بعد از آن با اولین تلاش ورود،
#       خودِ سایت اعتبارنامه را به‌صورت hash امن در دیتابیس ثبت می‌کند
#    ۴) برای اطمینان، اعتبارنامه‌ها را مستقیم هم در دیتابیس ثبت می‌کند
#
#  نحوه اجرا:   bash /opt/dr247/deploy/fix-login.sh
#  (هیچ داده‌ای پاک نمی‌شود؛ فقط پیکربندی تکمیل، دسترسی‌ها درست و
#   سرویس ری‌استارت می‌شود)
# ============================================================
set -u

BASE="/opt/dr247"
ENV_DEPLOY="$BASE/deploy/.env"
ENV_SVC="/etc/dr247.env"

A_USER="admindr247"
A_PASS="admin123456789"
C_USER="hesabdardr247"
C_PASS="hesabdar123456"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_warn="\033[1;33m"; c_err="\033[1;31m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
warn() { echo -e "${c_warn}⚠ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; exit 1; }

echo ""
echo "=================================================="
echo "   دکتر ۲۴۷ — ترمیم ورود پنل‌های مدیریت"
echo "=================================================="
echo ""

[ "$(id -u)" -eq 0 ] || fail "با ریشه اجرا کن:  su -  و بعد  bash $BASE/deploy/fix-login.sh"
[ -d "$BASE" ] || fail "پوشهٔ پروژه در $BASE پیدا نشد."

PANEL_LINES="PANEL_ADMIN_USER=$A_USER
PANEL_ADMIN_PASS=$A_PASS
PANEL_ACC_USER=$C_USER
PANEL_ACC_PASS=$C_PASS"

# ---------- ۱) پیکربندی پایدار deploy/.env ----------
log "مرحلهٔ ۱ از ۴ — تکمیل پیکربندی deploy/.env…"

# --- ترمیم خودکار خط‌های CRLF (اگر فایل‌ها از ویندوز/WinSCP خراب شده باشند) ---
CR_FIXED=0
while IFS= read -r -d '' f; do
  if grep -q $'\r' "$f" 2>/dev/null; then
    sed -i 's/\r$//' "$f"
    CR_FIXED=$((CR_FIXED+1))
  fi
done < <(find "$BASE/deploy" "$BASE/scripts" -maxdepth 1 -name "*.sh" -print0 2>/dev/null)
[ "$CR_FIXED" -gt 0 ] && ok "$CR_FIXED اسکریپت با خط‌های خراب CRLF خودکار ترمیم شد"

mkdir -p "$BASE/deploy"
touch "$ENV_DEPLOY" 2>/dev/null || fail "نوشتن در $ENV_DEPLOY ممکن نشد"
grep -q '^DOMAIN=' "$ENV_DEPLOY" 2>/dev/null || { echo 'DOMAIN=dr247.ir' >> "$ENV_DEPLOY"; ok "DOMAIN اضافه شد"; }
ADDED=0
while IFS= read -r LINE; do
  K="${LINE%%=*}"
  if grep -qE "^${K}=" "$ENV_DEPLOY" 2>/dev/null; then
    sed -i "s|^${K}=.*|${LINE}|" "$ENV_DEPLOY"
  else
    printf '%s\n' "$LINE" >> "$ENV_DEPLOY"
    ADDED=$((ADDED+1))
  fi
done <<EOF
$PANEL_LINES
EOF
ok "پیکربندی پایدار آماده است ($ADDED خط اضافه شد)"

# ---------- ۲) فایل محیطی سرویس ----------
log "مرحلهٔ ۲ از ۴ — تکمیل /etc/dr247.env…"
if [ ! -f "$ENV_SVC" ]; then
  warn "$ENV_SVC پیدا نشد — از نو ساخته می‌شود."
  {
    echo "# ترمیم‌شده توسط fix-login.sh — از deploy/.env"
    grep -vE '^\s*#' "$ENV_DEPLOY" 2>/dev/null | grep -E '=' || true
    echo "NODE_ENV=production"
    echo "PORT=3000"
    echo "HOSTNAME=127.0.0.1"
    echo "TZ=Asia/Tehran"
    echo "NEXT_TELEMETRY_DISABLED=1"
    echo "DATABASE_URL=file:$BASE/db/custom.db"
  } > "$ENV_SVC"
  chmod 640 "$ENV_SVC" 2>/dev/null || true
  chown root:dr247 "$ENV_SVC" 2>/dev/null || true
fi
while IFS= read -r LINE; do
  K="${LINE%%=*}"
  if grep -qE "^${K}=" "$ENV_SVC" 2>/dev/null; then
    sed -i "s|^${K}=.*|${LINE}|" "$ENV_SVC"
  else
    printf '%s\n' "$LINE" >> "$ENV_SVC"
  fi
done <<EOF
$PANEL_LINES
EOF
ok "فایل محیطی سرویس تکمیل شد"

# ---------- ۳) دسترسی نوشتن دیتابیس (دلیل کلاسیک خطای فرم‌ها) ----------
log "مرحلهٔ ۲٫۵ — اصلاح دسترسی نوشتن دیتابیس…"
if [ -d "$BASE/db" ]; then
  chown -R dr247:dr247 "$BASE/db" 2>/dev/null || true
  if su -s /bin/sh dr247 -c "touch $BASE/db/.rw-check" 2>/dev/null; then
    rm -f "$BASE/db/.rw-check"
    ok "سرویس می‌تواند در دیتابیس بنویسد (دسترسی تأیید شد)"
  else
    warn "نوشتن در db/ هنوز ممکن نشد — دستی بزن:  chown -R dr247:dr247 $BASE/db"
  fi
fi

# ---------- ۴) ثبت مستقیم اعتبارنامه در دیتابیس ----------
log "مرحلهٔ ۳ از ۴ — ثبت اعتبارنامه‌ها در دیتابیس…"
if command -v node >/dev/null 2>&1 && [ -f "$BASE/scripts/set-panel-credentials.mjs" ]; then
  if DATABASE_URL="file:$BASE/db/custom.db" node "$BASE/scripts/set-panel-credentials.mjs" \
      --admin-user "$A_USER" --admin-pass "$A_PASS" \
      --acc-user "$C_USER" --acc-pass "$C_PASS" 2>&1 | tail -1; then
    ok "اعتبارنامهٔ ادمین/حسابدار در دیتابیس ثبت شد"
  else
    warn "ثبت مستقیم ناموفق بود — نگران نباش؛ با اولین تلاش ورود، خودِ سایت ثبت می‌کند."
  fi
else
  warn "node یا اسکریپت ثبت پیدا نشد — با اولین تلاش ورود، خودِ سایت اعتبارنامه را ثبت می‌کند."
fi

# ---------- ۵) ری‌استارت و تست ----------
log "مرحلهٔ ۴ از ۴ — ری‌استارت سرویس…"
systemctl restart dr247 2>/dev/null || warn "ری‌استارت dr247 انجام نشد — سرویس را دستی ری‌استارت کن."
sleep 4
if curl -fsS --max-time 10 "http://127.0.0.1:3000/api" > /dev/null 2>&1; then
  ok "سایت روی پورت 3000 سالم بالا آمد"
else
  warn "سرویس هنوز بالا نیامده — لاگ:  journalctl -u dr247 -n 30"
fi

echo ""
echo "=================================================="
echo -e "${c_ok}✔ ترمیم کامل شد${c_end}"
echo "  حالا وارد شو:"
echo "    پنل مدیریت:   ?view=hq7mk   یوزر/رمز:  $A_USER / $A_PASS"
echo "    پنل حسابداری: ?view=zb3dw   یوزر/رمز:  $C_USER / $C_PASS"
echo "  اگر باز هم نشد، خروجی همین اسکریپت را کپی و بفرست."
echo "=================================================="
echo ""
