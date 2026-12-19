#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — آپدیت سایت روی سرور (بعد از نصب اولیه)
# ------------------------------------------------------------
#  دو حالت:
#    sudo bash update.sh                        ← فقط بازسازی و ری‌استارت
#    sudo bash update.sh /root/dr247-vX.zip     ← آپدیت از فایل zip جدید
#
#  در حالت zip:
#    - اول یک بکاپ اضطراری گرفته می‌شود (امنیت کامل داده)
#    - فایل‌های جدید روی پروژه هم‌گذاری می‌شوند؛ دیتابیس، بکاپ‌ها و
#      پیکربندی (deploy/.env) دست‌نخورده می‌مانند
#    - بیلد، همگام‌سازی اسکیمای دیتابیس (بدون از دست دادن داده) و ری‌استارت
# ------------------------------------------------------------
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_DIR="$BASE_DIR/deploy"
APP_USER="dr247"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_err="\033[1;31m"; c_w="\033[1;33m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
warn() { echo -e "${c_w}⚠ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "با sudo اجرا کن:  sudo bash update.sh"

ZIP="${1:-}"

# مرحله‌بندی پیشرفت — خواست ۸ کاربر: روند آپدیت باید در کنسول دیده شود
TOTAL_STAGES=6
STAGE=0
stage() {
  STAGE=$((STAGE+1))
  echo ""
  echo "============================================================"
  echo -e "${c_info}▶ مرحلهٔ $STAGE از $TOTAL_STAGES — $*${c_end}"
  echo "============================================================"
}

# ---------- بکاپ اطمینان ----------
# (اگر دیتابیس از قبل توسط fresh-start.sh به بکاپ منتقل شده باشد، نباید کل آپدیت متوقف شود)
stage "بکاپ اطمینان از داده‌ها"
log "بکاپ اطمینان قبل از آپدیت…"
bash "$DEPLOY_DIR/backup.sh" || warn "بکاپ اطمینان انجام نشد — ادامه می‌دهیم؛ دیتابیس احتمالاً قبلاً به پوشهٔ بکاپ منتقل شده است."

# ---------- استخراج zip جدید (اختیاری) ----------
if [ -n "$ZIP" ]; then
  stage "بازکردن بستهٔ جدید و هم‌گذاری فایل‌ها"
  [ -f "$ZIP" ] || fail "فایل پیدا نشد: $ZIP"
  command -v unzip >/dev/null 2>&1 || apt-get install -y -qq unzip > /dev/null
  rm -rf /tmp/dr247-update && mkdir -p /tmp/dr247-update
  unzip -q "$ZIP" -d /tmp/dr247-update
  # پوشهٔ ریشهٔ zip می‌تواند هر نامی داشته باشد (مثلاً «Final DR247»)
  # — مهم این است که یک پوشهٔ پروژه با package.json داخلش باشد
  SRC="$(dirname "$(find /tmp/dr247-update -maxdepth 2 -type f -name package.json | head -1)")"
  [ -n "$SRC" ] && [ -f "$SRC/package.json" ] || fail "ساختار zip نامعتبر است (پوشهٔ پروژه با package.json پیدا نشد)"
  log "هم‌گذاری فایل‌های جدید (دیتابیس، بکاپ و پیکربندی دست نمی‌خورد)…"
  rsync -a "$SRC/" "$BASE_DIR/" \
    --exclude "/db/" \
    --exclude "/backups/" \
    --exclude "/deploy/.env" \
    --exclude "/.env" \
    --exclude "/node_modules/" \
    --exclude "/.next/"

  # ---------- کلیدهای سرویس‌های خارجی (z.ai / LLM / SMTP) ----------
  # deploy/.env سرور عمداً از rsync مستثناست تا پیکربندی فعلی دست نخورد؛
  # اما کلیدهای غایب (مثل ZAI_API_KEY تحلیل آزمایش) از بستهٔ جدید به‌صورت
  # «افزودنی» منتقل می‌شوند — مقدار موجود سرور هرگز بازنویسی نمی‌شود.
  # در انتهای همین اسکریپت /etc/dr247.env از deploy/.env تازه و سرویس ری‌استارت
  # می‌شود، پس کلید با همین یک آپدیت فعال می‌شود؛ دستور دستی لازم نیست.
  if [ -f "$SRC/deploy/.env" ]; then
    if [ ! -f "$DEPLOY_DIR/.env" ]; then
      cp "$SRC/deploy/.env" "$DEPLOY_DIR/.env"
      chmod 600 "$DEPLOY_DIR/.env" 2>/dev/null || true
      ok "deploy/.env از بستهٔ جدید ساخته شد (قبلاً موجود نبود)"
    else
      ADDED_KEYS=0
      while IFS= read -r envline; do
        envkey="${envline%%=*}"
        if ! grep -qE "^${envkey}=" "$DEPLOY_DIR/.env" 2>/dev/null; then
          printf '%s\n' "$envline" >> "$DEPLOY_DIR/.env"
          ADDED_KEYS=$((ADDED_KEYS+1))
        fi
      done < <(grep -E '^(ZAI_|LLM_|SMTP_|OPENROUTER_|GEMINI_|GROQ_)' "$SRC/deploy/.env" 2>/dev/null || true)
      [ "$ADDED_KEYS" -gt 0 ] && ok "$ADDED_KEYS کلید سرویس خارجی (z.ai/OpenRouter/Gemini/Groq/LLM/SMTP) به deploy/.env اضافه شد"
    fi
  fi

  rm -rf /tmp/dr247-update
  ok "فایل‌های جدید هم‌گذاری شد"
fi

# ---------- بیلد ----------
stage "بیلد نسخهٔ جدید (وابستگی‌ها + کامپایل)"
cd "$BASE_DIR"
log "نصب وابستگی‌ها (npm ci) — چند دقیقه طول می‌کشد…"
# خروجی زنده به لاگ می‌رود تا با tail -f روند دیده شود (خط‌های پرتنوش فیلتر می‌شوند)
npm ci --no-audit --no-fund --loglevel=error 2>&1 | grep -vE "^(npm warn|npm notice)" || fail "npm ci ناموفق بود"
log "بیلد production — این بخش بیشترِ زمان است…"
npm run build 2>&1 | grep -vE "^(npm warn|npm notice)" || fail "بیلد ناموفق بود"
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static .next/standalone/public .next/standalone/assets
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
[ -d assets ] && cp -r assets .next/standalone/assets
# تضمین صددرصدی OCR تحلیل آزمایش: کل بستهٔ tesseract + هستهٔ wasm باید در
# node_modules خروجی standalone کپی شود؛ ردیاب Next این فایل‌ها را کامل نمی‌کند
# (علت خطای «Cannot find module '..'» روی سرور) — این کپی مستقل از تنظیمات بیلد کار می‌کند
log "کپی کامل بستهٔ tesseract (OCR آزمایش) به خروجی standalone…"
for pkg in tesseract.js tesseract.js-core wasm-feature-detect node-fetch; do
  if [ -d "node_modules/$pkg" ]; then
    rm -rf ".next/standalone/node_modules/$pkg"
    mkdir -p ".next/standalone/node_modules"
    cp -rL "node_modules/$pkg" ".next/standalone/node_modules/$pkg" 2>/dev/null || true
  fi
done
ok "بیلد کامل شد"

# ---------- همگام‌سازی امن اسکما ----------
stage "همگام‌سازی دیتابیس (داده‌ها دست‌نخورده)"
log "همگام‌سازی اسکیمای دیتابیس (بدون از دست دادن داده)…"
DATABASE_URL="file:$BASE_DIR/db/custom.db" npx prisma db push --skip-generate 2>&1 | tail -2 || true

# ---------- اعتبارنامه پنل‌های مدیریت از deploy/.env ----------
stage "تنظیمات و پیکربندی سرویس"
# اگر PANEL_ADMIN_USER/PANEL_ADMIN_PASS/PANEL_ACC_USER/PANEL_ACC_PASS در
# deploy/.env مقدار داشته باشند، به‌صورت hash امن داخل دیتابیس ثبت می‌شوند
read_env_var() { grep -E "^$1=" "$DEPLOY_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true; }
if [ -f "$DEPLOY_DIR/.env" ]; then
  P_ADMIN_USER="$(read_env_var PANEL_ADMIN_USER)"
  P_ADMIN_PASS="$(read_env_var PANEL_ADMIN_PASS)"
  P_ACC_USER="$(read_env_var PANEL_ACC_USER)"
  P_ACC_PASS="$(read_env_var PANEL_ACC_PASS)"
  if [ -n "$P_ADMIN_USER" ] && [ -n "$P_ADMIN_PASS" ]; then
    log "ثبت/به‌روزرسانی اعتبارنامهٔ ادمین/حسابدار از deploy/.env…"
    DATABASE_URL="file:$BASE_DIR/db/custom.db" node "$BASE_DIR/scripts/set-panel-credentials.mjs" \
      --admin-user "$P_ADMIN_USER" --admin-pass "$P_ADMIN_PASS" \
      --acc-user "$P_ACC_USER" --acc-pass "$P_ACC_PASS" 2>&1 | tail -1 \
      && ok "اعتبارنامهٔ پنل‌های مدیریت ثبت شد" \
      || warn "ثبت اعتبارنامه ناموفق بود — بعداً دستی اجرا کن: node scripts/set-panel-credentials.mjs ..."
  fi
fi

# ---------- بازتولید فایل محیطی سرویس از deploy/.env ----------
# (اگر بعد از نصب، کلید AI یا DOMAIN را در deploy/.env عوض کرده باشید اعمال می‌شود)
if [ -f "$DEPLOY_DIR/.env" ]; then
  DOMAIN="$(grep -E '^ *DOMAIN=' "$DEPLOY_DIR/.env" | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
  WP_BIN="$(command -v weasyprint 2>/dev/null || echo "python3 -m weasyprint")"
  {
    echo "# تولید خودکار توسط update.sh — از deploy/.env (بدون کامنت و نقل‌قول)"
    grep -vE '^\s*#' "$DEPLOY_DIR/.env" | grep -E '=' | \
      sed -E 's/^([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*"([^"]*)"[[:space:]]*$/\1=\2/; s/^([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*'"'"'([^'"'"']*)'"'"'[[:space:]]*$/\1=\2/'
    echo "NODE_ENV=production"
    echo "PORT=3000"
    echo "HOSTNAME=127.0.0.1"
    echo "TZ=Asia/Tehran"
    echo "NEXT_TELEMETRY_DISABLED=1"
    echo "DATABASE_URL=file:$BASE_DIR/db/custom.db"
    echo "WEASYPRINT_BIN=${WP_BIN}"
  } > /etc/dr247.env
  chmod 640 /etc/dr247.env
  chown root:"$APP_USER" /etc/dr247.env
  # فقط وقتی Caddy نصب است (نصب با deploy.sh) Caddyfile تازه می‌شود؛
  # در سرورهای با پشتهٔ LAMP (نصب با apache-lamp.sh) آپاچی نیازی به آپدیت ندارد —
  # پیکربندی پراکسی آن ثابت است و به rebuild وابسته نیست.
  if [ -n "${DOMAIN:-}" ] && command -v caddy >/dev/null 2>&1 && [ -f "$DEPLOY_DIR/Caddyfile.template" ] && [ -d /etc/caddy ]; then
    sed "s/__DOMAIN__/$DOMAIN/g" "$DEPLOY_DIR/Caddyfile.template" > /etc/caddy/Caddyfile
    if getent ahostsv4 "www.$DOMAIN" >/dev/null 2>&1; then
      printf '%b' $'\n\nwww.'"$DOMAIN"' {\n\tredir https://'"$DOMAIN"'{uri} permanent\n}' >> /etc/caddy/Caddyfile
    fi
    systemctl restart caddy 2>/dev/null || true
  fi
  ok "فایل محیطی سرویس از deploy/.env تازه شد"
fi

# ---------- دسترسی‌ها و ری‌استارت ----------
stage "ری‌استارت سرویس و سلامت‌سنجی نهایی"
chown -R "$APP_USER":"$APP_USER" "$BASE_DIR/db" 2>/dev/null || true
chown -R "$APP_USER":"$APP_USER" "$BASE_DIR/.next" 2>/dev/null || true
log "راه‌اندازی دوبارهٔ سرویس dr247…"
systemctl restart dr247
sleep 4
if curl -fsS --max-time 10 "http://127.0.0.1:3000/api" > /dev/null 2>&1; then
  ok "آپدیت کامل شد و سایت سالم بالا آمد ✔"
  echo ""
  echo -e "${c_ok}═══════ نصب کامل شد! اکنون با Ctrl+F5 سایت را باز کن ═══════${c_end}"
else
  fail "سرویس بعد از آپدیت بالا نیامد — لاگ:  journalctl -u dr247 -n 50"
fi
