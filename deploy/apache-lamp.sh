#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — نصب روی سرور با پشتهٔ LAMP (آپاچی)
# ------------------------------------------------------------
#  مخصوص سروری که پنل VPS آن را با پشتهٔ LAMP ساخته:
#    آپاچی  ← وب‌سرور + HTTPS (بجای Caddy تا تداخل پیش نیاید)
#    MySQL و PHP ← بلااستفاده می‌مانند و هیچ مشکلی هم ایجاد نمی‌کنند
#    اپ Dr247 ← Node.js روی پورت ۳۰۰۰ داخلی، آپاچی جلوی آن پراکسی می‌شود
#
#  نحوه اجرا:   sudo bash deploy/apache-lamp.sh
#  پیش‌نیاز:    مقدار DOMAIN در deploy/.env تنظیم شده باشد
#               (اگر نیست، اول:  cp deploy/.env.example deploy/.env  و nano آن)
#
#  این اسکریپت خودکار انجام می‌دهد:
#   ۱) Node.js 20 LTS از nodejs.org
#   ۲) نصب وابستگی‌ها + بیلد production + همگام‌سازی امن دیتابیس
#   ۳) سرویس systemd با ری‌استارت خودکار بعد از خطا یا ری‌بوت
#   ۴) آپاچی: پراکسی معکوس + گواهی SSL خودکار Let's Encrypt
#   ۵) فایروال ufw (فقط 22/80/443)
#   ۶) بکاپ روزانه خودکار دیتابیس + کلید رمزنگاری
#
#  نکته: اگر DNS دامنه هنوز آماده نباشد، سایت روی http بالا می‌آید؛
#  بعد از آماده‌شدن DNS همین اسکریپت را یک بار دیگر اجرا کن تا
#  گواهی SSL صادر و HTTPS فعال شود (چیزی خراب نمی‌شود).
# ============================================================
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_DIR="$BASE_DIR/deploy"
NODE_VER="v20.20.2"          # آخرین LTS خط ۲۰ (Iron)
APP_USER="dr247"
SERVICE_NAME="dr247"

c_ok="\033[1;32m"; c_info="\033[1;36m"; c_warn="\033[1;33m"; c_err="\033[1;31m"; c_end="\033[0m"
log()  { echo -e "${c_info}▶ $*${c_end}"; }
ok()   { echo -e "${c_ok}✔ $*${c_end}"; }
warn() { echo -e "${c_warn}⚠ $*${c_end}"; }
fail() { echo -e "${c_err}✖ $*${c_end}"; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "این اسکریپت باید با sudo اجرا شود:  sudo bash deploy/apache-lamp.sh"

echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║   دکتر ۲۴۷ — نصب روی سرور (پشتهٔ LAMP/آپاچی)   ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""

# ============================================================
# ۱) فایل پیکربندی deploy/.env
# ============================================================
log "مرحله ۱/۱۲ — بررسی پیکربندی"
if [ ! -f "$DEPLOY_DIR/.env" ]; then
  if [ -f "$DEPLOY_DIR/.env.example" ]; then
    cp "$DEPLOY_DIR/.env.example" "$DEPLOY_DIR/.env"
    ok "فایل پیکربندی deploy/.env از نمونهٔ همراه بسته ساخته شد"
  else
    fail "فایل پیکربندی deploy/.env پیدا نشد. با این دو خط بساز و دوباره اجرا:
      mkdir -p $DEPLOY_DIR
      printf 'DOMAIN=dr247.ir\n' > $DEPLOY_DIR/.env
      bash $0"
  fi
fi
DOMAIN="$(grep -E '^ *DOMAIN=' "$DEPLOY_DIR/.env" | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
[ -n "${DOMAIN:-}" ] || fail "مقدار DOMAIN در deploy/.env خالی است"
[ "$DOMAIN" = "example.ir" ] && fail "مقدار DOMAIN هنوز نمونه است — با همین یک خط درستش کن و دوباره اجرا:
      sed -i 's/^ *DOMAIN=.*/DOMAIN=dr247.ir/' $DEPLOY_DIR/.env
      bash $0"
ok "دامنه: $DOMAIN"

# --- کلید امنیتی AUTH_SECRET: اگر خالی باشد یک کلید قوی تصادفی ساخته می‌شود ---
AUTH_SECRET_CUR="$(grep -E '^AUTH_SECRET=' "$DEPLOY_DIR/.env" | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
if [ -z "${AUTH_SECRET_CUR}" ]; then
  if command -v openssl >/dev/null 2>&1; then
    GEN_SECRET="$(openssl rand -hex 32)"
  else
    GEN_SECRET="$(head -c 64 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  fi
  sed -i '/^AUTH_SECRET=/d' "$DEPLOY_DIR/.env"
  echo "AUTH_SECRET=$GEN_SECRET" >> "$DEPLOY_DIR/.env"
  ok "کلید امنیتی AUTH_SECRET به‌صورت خودکار ساخته شد"
fi

# ============================================================
# ۲) بررسی DNS دامنه
# ============================================================
log "مرحله ۲/۱۲ — بررسی DNS"
IP4_SRV="$(curl -fsS4 --max-time 10 https://api.ipify.org 2>/dev/null || echo '')"
IP4_DNS="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1; exit}' || true)"
if [ -z "$IP4_DNS" ]; then
  warn "دامنه $DOMAIN هنوز در DNS به این سرور اشاره نمی‌کند."
  warn "رکورد A را در پنل دامنه بساز (قدم ۱ راهنمای نصب). اگر تازه ساختی، تا چند ساعت صبر لازم است."
  warn "الان ادامه می‌دهیم؛ بعد از درست‌شدن DNS فقط یک بار دوباره اجرا کن:  bash $DEPLOY_DIR/apache-lamp.sh"
elif [ "$IP4_DNS" != "$IP4_SRV" ] && [ -n "$IP4_SRV" ]; then
  warn "DNS دامنه ($IP4_DNS) با IP این سرور ($IP4_SRV) یکی نیست — رکورد A را در پنل دامنه اصلاح کن."
else
  ok "DNS درست است:  $DOMAIN → $IP4_SRV"
fi

# ============================================================
# ۳) پکیج‌های سیستمی — آپاچی و certbot (بدون Caddy تا تداخل نشود)
# ============================================================
log "مرحله ۳/۱۲ — نصب پکیج‌های سیستمی (چند دقیقه طول می‌کشد)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y -qq
apt-get install -y -qq curl ca-certificates xz-utils sqlite3 ufw rsync unzip apache2 certbot python3-certbot-apache > /dev/null
ok "پکیج‌های پایه + آپاچی + certbot نصب شد"

# --- اگر Caddy از قبل فعال باشد (نصب قبلی) خاموش می‌شود تا پورت‌ها آزاد بمانند ---
if systemctl is-active --quiet caddy 2>/dev/null; then
  systemctl stop caddy 2>/dev/null || true
  systemctl disable caddy 2>/dev/null || true
  warn "سرویس Caddy قبلاً نصب بود و خاموش شد — از این به بعد آپاچی وب‌سرور اصلی است."
fi

# --- موتور PDF (WeasyPrint) با مسیر جایگزین ---
if command -v weasyprint >/dev/null 2>&1; then
  WP_BIN="$(command -v weasyprint)"
elif apt-get install -y -qq weasyprint > /dev/null 2>&1 && command -v weasyprint >/dev/null 2>&1; then
  WP_BIN="$(command -v weasyprint)"
elif apt-get install -y -qq python3-weasyprint > /dev/null 2>&1; then
  WP_BIN="$(command -v weasyprint || true)"
  [ -n "$WP_BIN" ] || WP_BIN="python3 -m weasyprint"
else
  apt-get install -y -qq python3-pip libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz0b libffi-dev > /dev/null 2>&1 || true
  pip3 install --quiet weasyprint --break-system-packages 2>/dev/null || pip3 install --quiet weasyprint 2>/dev/null || true
  WP_BIN="$(command -v weasyprint || true)"
  [ -n "$WP_BIN" ] || WP_BIN="python3 -m weasyprint"
fi
if "$WP_BIN" --version >/dev/null 2>&1 || python3 -m weasyprint --version >/dev/null 2>&1; then
  ok "موتور PDF (WeasyPrint) آماده است"
else
  warn "WeasyPrint نصب نشد — صدور PDF معرفی‌نامه/فاکتور خطا می‌دهد؛ بقیه سایت سالم است."
  WP_BIN="python3 -m weasyprint"
fi

# ============================================================
# ۴) منطقه زمانی تهران
# ============================================================
timedatectl set-timezone Asia/Tehran 2>/dev/null || true
ok "منطقه زمانی سرور: تهران"

# ============================================================
# ۵) Node.js 20 LTS
# ============================================================
log "مرحله ۴/۱۲ — بررسی Node.js"
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  CUR_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [ "${CUR_MAJOR:-0}" -ge 20 ] 2>/dev/null; then
    NEED_NODE=0
    ok "Node.js موجود است: $(node -v)"
  fi
fi
if [ "$NEED_NODE" -eq 1 ]; then
  log "دانلود و نصب Node.js $NODE_VER از nodejs.org…"
  curl -fsSL "https://nodejs.org/dist/${NODE_VER}/node-${NODE_VER}-linux-x64.tar.xz" -o /tmp/node20.tar.xz \
    || fail "دانلود Node ناموفق بود — اتصال اینترنت سرور را چک کن و دوباره اجرا کن"
  mkdir -p /opt/node20
  tar -xJf /tmp/node20.tar.xz -C /opt/node20 --strip-components=1
  ln -sf /opt/node20/bin/node /usr/local/bin/node
  ln -sf /opt/node20/bin/npm  /usr/local/bin/npm
  ln -sf /opt/node20/bin/npx  /usr/local/bin/npx
  rm -f /tmp/node20.tar.xz
  ok "Node.js نصب شد: $(node -v)"
fi

# ============================================================
# ۶) کاربر سرویس + swap برای بیلد
# ============================================================
log "مرحله ۵/۱۲ — کاربر سرویس و حافظه swap"
id -u "$APP_USER" >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin -d "$BASE_DIR" "$APP_USER"
if ! swapon --show 2>/dev/null | grep -q .; then
  log "ساخت ۲ گیگ swap برای بیلد امن…"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap -q /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab 2>/dev/null || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ok "swap ساخته شد"
else
  ok "swap از قبل موجود است"
fi

# ============================================================
# ۷) فایروال (فقط 22/80/443)
# ============================================================
log "مرحله ۶/۱۲ — فایروال"
ufw allow 22/tcp  > /dev/null
ufw allow 80/tcp  > /dev/null
ufw allow 443/tcp > /dev/null
ufw --force enable > /dev/null
ok "فایروال فعال شد — فقط پورت‌های 22 (SSH)، 80 و 443 (سایت) باز است"

# ============================================================
# ۸) نصب وابستگی‌ها و بیلد پروژه
# ============================================================
log "مرحله ۷/۱۲ — نصب وابستگی‌های پروژه (npm ci — چند دقیقه)…"
cd "$BASE_DIR"
npm ci --no-audit --no-fund 2>&1 | tail -2 || fail "npm ci ناموفق بود — اینترنت سرور را چک کن"
log "مرحله ۸/۱۲ — بیلد نسخه production (چند دقیقه)…"
npm run build 2>&1 | tail -3 || fail "بیلد ناموفق بود — رم سرور کم است؟ swap در قدم ۵ ساخته می‌شود؛ دوباره اجرا کن"
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
ok "بیلد کامل شد"

# --- همگام‌سازی امن اسکیمای دیتابیس (بدون از بین بردن داده) ---
log "همگام‌سازی اسکیمای دیتابیس…"
DATABASE_URL="file:$BASE_DIR/db/custom.db" npx prisma db push --skip-generate 2>&1 | tail -2 || \
  warn "prisma db push هشدار داد — اگر دیتابیس قبلاً درست بوده، مشکلی نیست"

# --- مالکیت و دسترسی دیتابیس — قبل از راه‌اندازی سرویس (مهم!).
#     اگر فایل‌های db/ متعلق به ریشه بمانند، سرویس (کاربر dr247) هیچ
#     نوشتنی را انجام نمی‌دهد: ورود پنل‌ها و همهٔ فرم‌ها خطا می‌دهند.
chown -R "$APP_USER":"$APP_USER" "$BASE_DIR/db" 2>/dev/null || true
if su -s /bin/sh "$APP_USER" -c "touch $BASE_DIR/db/.rw-check" 2>/dev/null; then
  rm -f "$BASE_DIR/db/.rw-check"
  ok "دسترسی نوشتن دیتابیس برای سرویس تأیید شد"
else
  warn "هشدار: سرویس نمی‌تواند در db/ بنویسد — دستور زیر را دستی اجرا کن:
      chown -R $APP_USER:$APP_USER $BASE_DIR/db"
fi

# --- اعتبارنامه پنل‌های مدیریت — اگر در deploy/.env مقدار PANEL_* ست شده باشد
#     به‌صورت hash امن داخل دیتابیس ثبت می‌شود (بدون نیاز به دستور دستی)
read_env_var() { grep -E "^$1=" "$DEPLOY_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true; }
P_ADMIN_USER="$(read_env_var PANEL_ADMIN_USER)"
P_ADMIN_PASS="$(read_env_var PANEL_ADMIN_PASS)"
P_ACC_USER="$(read_env_var PANEL_ACC_USER)"
P_ACC_PASS="$(read_env_var PANEL_ACC_PASS)"
if [ -n "$P_ADMIN_USER" ] && [ -n "$P_ADMIN_PASS" ]; then
  log "ثبت اعتبارنامهٔ ادمین/حسابدار از deploy/.env…"
  if DATABASE_URL="file:$BASE_DIR/db/custom.db" node "$BASE_DIR/scripts/set-panel-credentials.mjs" \
      --admin-user "$P_ADMIN_USER" --admin-pass "$P_ADMIN_PASS" \
      --acc-user "$P_ACC_USER" --acc-pass "$P_ACC_PASS" 2>&1 | tail -1; then
    ok "اعتبارنامهٔ پنل‌های مدیریت ثبت شد"
  else
    warn "ثبت اعتبارنامه ناموفق بود — بعداً دستی اجرا کن:
        cd $BASE_DIR && node scripts/set-panel-credentials.mjs --admin-user \"...\" --admin-pass \"...\" --acc-user \"...\" --acc-pass \"...\""
  fi
fi

# ============================================================
# ۹) فایل محیطی سرویس (/etc/dr247.env)
# ============================================================
log "مرحله ۹/۱۲ — سرویس systemd"
ENV_OUT="/etc/${SERVICE_NAME}.env"
{
  echo "# تولید خودکار توسط apache-lamp.sh — از deploy/.env (بدون کامنت و نقل‌قول)"
  grep -vE '^\s*#' "$DEPLOY_DIR/.env" | grep -E '=' | \
    sed -E 's/^([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*"([^"]*)"[[:space:]]*$/\1=\2/; s/^([A-Za-z_][A-Za-z0-9_]*)=[[:space:]]*'"'"'([^'"'"']*)'"'"'[[:space:]]*$/\1=\2/'
  echo "NODE_ENV=production"
  echo "PORT=3000"
  echo "HOSTNAME=127.0.0.1"
  echo "TZ=Asia/Tehran"
  echo "NEXT_TELEMETRY_DISABLED=1"
  echo "DATABASE_URL=file:$BASE_DIR/db/custom.db"
  echo "WEASYPRINT_BIN=${WP_BIN}"
} > "$ENV_OUT"
chmod 640 "$ENV_OUT"
chown root:"$APP_USER" "$ENV_OUT"
ok "فایل محیطی: $ENV_OUT"

# ============================================================
# ۱۰) سرویس dr247
# ============================================================
cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=Dr247 Medical Platform (Next.js)
After=network.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${BASE_DIR}
ExecStart=/usr/local/bin/node ${BASE_DIR}/.next/standalone/server.js
EnvironmentFile=/etc/${SERVICE_NAME}.env
Restart=always
RestartSec=5
MemoryMax=1536M

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable "$SERVICE_NAME" > /dev/null 2>&1
systemctl restart "$SERVICE_NAME"
ok "سرویس dr247 فعال شد (ری‌استارت خودکار بعد از ری‌بوت سرور)"

# ============================================================
# ۱۱) آپاچی — پراکسی معکوس + HTTPS خودکار
# ============================================================
log "مرحله ۱۰/۱۲ — آپاچی و HTTPS"
a2enmod proxy proxy_http proxy_wstunnel headers rewrite ssl deflate > /dev/null 2>&1 || true

CERT_FILE="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"
if [ ! -f "$CERT_FILE" ]; then
  log "درخواست گواهی SSL رایگان (Let's Encrypt)…"
  CERT_ARGS=(-d "$DOMAIN")
  if getent ahostsv4 "www.$DOMAIN" >/dev/null 2>&1; then
    CERT_ARGS+=(-d "www.$DOMAIN")
  fi
  if certbot certonly --apache -n --agree-tos --register-unsafely-without-email "${CERT_ARGS[@]}"; then
    ok "گواهی SSL صادر شد"
  else
    warn "گواهی صادر نشد — رایج‌ترین دلیل: DNS دامنه هنوز به این سرور اشاره نمی‌کند."
    warn "سایت فعلاً روی http کار می‌کند؛ بعد از تنظیم DNS یک بار دوباره اجرا کن:
        bash $DEPLOY_DIR/apache-lamp.sh"
  fi
else
  ok "گواهی SSL از قبل موجود است"
fi

if [ -f "$CERT_FILE" ]; then
  # نسخه کامل: پورت ۸۰ فقط ریدایرکت می‌کند، پورت ۴۴۳ پراکسی امن
  sed "s/__DOMAIN__/$DOMAIN/g" "$DEPLOY_DIR/apache-dr247-redirect.conf.template" > /etc/apache2/sites-available/dr247.conf
  sed "s/__DOMAIN__/$DOMAIN/g" "$DEPLOY_DIR/apache-dr247-ssl.conf.template"     > /etc/apache2/sites-available/dr247-ssl.conf
  a2ensite dr247-ssl > /dev/null 2>&1 || true
  ok "پیکربندی HTTPS آپاچی فعال شد"
else
  # هنوز گواهی نیست: سایت روی http بالا می‌آید تا DNS آماده شود
  sed "s/__DOMAIN__/$DOMAIN/g" "$DEPLOY_DIR/apache-dr247-http.conf.template" > /etc/apache2/sites-available/dr247.conf
  a2dissite dr247-ssl > /dev/null 2>&1 || true
  warn "فعلاً نسخهٔ HTTP فعال شد (بدون SSL)"
fi
a2ensite dr247 > /dev/null 2>&1
a2dissite 000-default > /dev/null 2>&1 || true
a2dissite default-ssl > /dev/null 2>&1 || true

# --- قلاب تمدید خودکار گواهی: بعد از هر تمدید، آپاچی رفرش شود ---
HOOK_DIR="/etc/letsencrypt/renewal-hooks/deploy"
mkdir -p "$HOOK_DIR"
printf '#!/bin/bash\nsystemctl reload apache2\n' > "$HOOK_DIR/reload-apache.sh"
chmod +x "$HOOK_DIR/reload-apache.sh"

if apache2ctl configtest > /dev/null 2>&1; then
  systemctl enable apache2 > /dev/null 2>&1 || true
  systemctl restart apache2
  ok "آپاچی فعال شد — تمدید خودکار گواهی هم تنظیم است (systemd timer certbot)"
else
  warn "پیکربندی آپاچی نامعتبر بود — با دستور  apache2ctl configtest  خطا را ببین"
fi

# ============================================================
# ۱۲) بکاپ روزانه خودکار
# ============================================================
log "مرحله ۱۱/۱۲ — بکاپ روزانه خودکار"
chmod +x "$DEPLOY_DIR/backup.sh" "$DEPLOY_DIR/restore.sh" "$DEPLOY_DIR/update.sh"
CRON_LINE="30 3 * * * $DEPLOY_DIR/backup.sh >> /var/log/dr247-backup.log 2>&1"
( crontab -l 2>/dev/null | grep -vF "$DEPLOY_DIR/backup.sh" ; echo "$CRON_LINE" ) | crontab -
ok "بکاپ خودکار هر روز ساعت ۳:۳۰ صبح (نگهداری ۱۴ نسخه آخر) → $BASE_DIR/backups"

# ============================================================
# نتیجه نهایی
# ============================================================
log "مرحله ۱۲/۱۲ — بررسی نهایی"
sleep 4
if curl -fsS --max-time 10 "http://127.0.0.1:3000/api" > /dev/null 2>&1; then
  ok "اپلیکیشن روی پورت 3000 سالم است"
else
  warn "اپلیکیشن هنوز بالا نیامده — لاگ را ببین:  journalctl -u dr247 -n 30"
fi
chown -R "$APP_USER":"$APP_USER" "$BASE_DIR/db" 2>/dev/null || true

echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║              ✔ نصب کامل شد!                    ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""
echo "  آدرس سایت:          http://$DOMAIN   (بعد از فعال‌شدن SSL: https://)"
echo "  پنل مدیریت:         $DOMAIN/?view=hq7mk"
echo "  پنل پزشک:           $DOMAIN/?view=rxk42"
echo "  پنل حسابداری:       $DOMAIN/?view=zb3dw"
echo ""
echo "  دستورهای پرکاربرد:"
echo "    وضعیت سرویس:      systemctl status dr247"
echo "    لاگ سایت:         journalctl -u dr247 -n 50 -f"
echo "    لاگ آپاچی:        journalctl -u apache2 -n 50"
echo "    فعال‌سازی SSL بعد از تنظیم DNS:  bash $DEPLOY_DIR/apache-lamp.sh"
echo "    آپدیت آینده:      bash $DEPLOY_DIR/update.sh [مسیر-zip-جدید]"
echo "    بکاپ دستی:        bash $DEPLOY_DIR/backup.sh"
echo "    بازگردانی بکاپ:   bash $DEPLOY_DIR/restore.sh مسیر-فایل-بکاپ"
echo ""
