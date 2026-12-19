#!/usr/bin/env bash
# ============================================================
#  دکتر ۲۴۷ — نصب خودکار روی سرور اوبونتو ۲۴.۰۴ (یک بار اجرا)
# ------------------------------------------------------------
#  نحوه اجرا:   sudo bash deploy.sh
#
#  این اسکریپت همه چیز را خودکار انجام می‌دهد:
#   ۱) پکیج‌های لازم از مخازن اوبونتو (بدون مشکل تحریم داکر)
#   ۲) Node.js 20 LTS از nodejs.org
#   ۳) Caddy با HTTPS خودکار (Let's Encrypt)
#   ۴) سرویس systemd با ری‌استارت خودکار بعد از ری‌بوت سرور
#   ۵) فایروال ufw (فقط 22/80/443 باز)
#   ۶) بکاپ روزانه خودکار دیتابیس + کلید رمزنگاری
# ------------------------------------------------------------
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

[ "$(id -u)" -eq 0 ] || fail "این اسکریپت باید با sudo اجرا شود:  sudo bash deploy.sh"

echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║      دکتر ۲۴۷ — نصب روی سرور اوبونتو ۲۴.۰۴     ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""

# ============================================================
# ۱) فایل پیکربندی deploy/.env
# ============================================================
log "مرحله ۱/۱۲ — بررسی پیکربندی"
if [ ! -f "$DEPLOY_DIR/.env" ]; then
  cp "$DEPLOY_DIR/.env.example" "$DEPLOY_DIR/.env"
  fail "فایل پیکربندی ساخته شد. آن را ویرایش کن و دامنه را بگذار، بعد دوباره اجرا کن:
      nano $DEPLOY_DIR/.env        ← مقدار DOMAIN را بگذار
      sudo bash deploy.sh          ← دوباره اجرا"
fi
DOMAIN="$(grep -E '^ *DOMAIN=' "$DEPLOY_DIR/.env" | head -1 | cut -d= -f2- | tr -d "\"'" | tr -d ' ' || true)"
[ -n "${DOMAIN:-}" ] || fail "مقدار DOMAIN در deploy/.env خالی است"
[ "$DOMAIN" = "example.ir" ] && fail "مقدار DOMAIN هنوز نمونه است — دامنه واقعی خود را در deploy/.env بگذار:
      nano $DEPLOY_DIR/.env"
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
  warn "رکورد A را در پنل دامنه بساز (راهنمای قدم ۱). اگر تازه ساختی، تا چند ساعت صبر لازم است."
  warn "الان ادامه می‌دهیم؛ بعد از درست‌شدن DNS فقط یک بار بزن:  sudo systemctl restart caddy"
elif [ "$IP4_DNS" != "$IP4_SRV" ] && [ -n "$IP4_SRV" ]; then
  warn "DNS دامنه ($IP4_DNS) با IP این سرور ($IP4_SRV) یکی نیست — رکورد A را در پنل دامنه اصلاح کن."
else
  ok "DNS درست است:  $DOMAIN → $IP4_SRV"
fi

# ============================================================
# ۳) پکیج‌های سیستمی (از مخازن اوبونتو — بدون تحریم)
# ============================================================
log "مرحله ۳/۱۲ — نصب پکیج‌های سیستمی (چند دقیقه طول می‌کشد)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y -qq
apt-get install -y -qq curl ca-certificates xz-utils sqlite3 ufw rsync unzip caddy > /dev/null
ok "پکیج‌های پایه نصب شد"

# --- WeasyPrint (موتور PDF معرفی‌نامه و فاکتور) با مسیر جایگزین ---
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
    || fail "دانلود Node ناموفق بود — اتصال اینترنت سرور را چک کن و دوباره deploy.sh را اجرا کن"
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

# ============================================================
# ۹) فایل محیطی سرویس (/etc/dr247.env)
# ============================================================
log "مرحله ۹/۱۲ — سرویس systemd"
ENV_OUT="/etc/${SERVICE_NAME}.env"
{
  echo "# تولید خودکار توسط deploy.sh — از deploy/.env (بدون کامنت و نقل‌قول)"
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
# ۱۱) Caddy — HTTPS خودکار
# ============================================================
log "مرحله ۱۰/۱۲ — Caddy و HTTPS"
WWW_BLOCK=""
if getent ahostsv4 "www.$DOMAIN" >/dev/null 2>&1; then
  WWW_BLOCK=$'\n\nwww.'"$DOMAIN"' {\n\tredir https://'"$DOMAIN"'{uri} permanent\n}'
  ok "رکورد www پیدا شد — ریدایرکت www → دامنه اصلی فعال می‌شود"
fi
# تولید /etc/caddy/Caddyfile از روی قالب + بلوک اختیاری www
sed "s/__DOMAIN__/$DOMAIN/g" "$DEPLOY_DIR/Caddyfile.template" > /etc/caddy/Caddyfile
[ -n "$WWW_BLOCK" ] && printf '%b' "$WWW_BLOCK" >> /etc/caddy/Caddyfile
if caddy validate --config /etc/caddy/Caddyfile > /dev/null 2>&1; then
  systemctl enable caddy > /dev/null 2>&1
  systemctl restart caddy
  ok "Caddy فعال شد — گواهی HTTPS تا حداکثر چند دقیقه خودکار صادر می‌شود"
else
  warn "پیکربندی Caddy نامعتبر بود — /etc/caddy/Caddyfile را بررسی کن"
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
echo "  آدرس سایت:          https://$DOMAIN"
echo "  پنل مدیریت:         https://$DOMAIN/?view=hq7mk"
echo "  پنل پزشک:           https://$DOMAIN/?view=rxk42"
echo "  پنل حسابداری:       https://$DOMAIN/?view=zb3dw"
echo ""
echo "  دستورهای پرکاربرد:"
echo "    وضعیت سرویس:      systemctl status dr247"
echo "    لاگ سایت:         journalctl -u dr247 -n 50 -f"
echo "    لاگ HTTPS:        journalctl -u caddy -n 50"
echo "    آپدیت آینده:      sudo bash $DEPLOY_DIR/update.sh [مسیر-zip-جدید]"
echo "    بکاپ دستی:        sudo bash $DEPLOY_DIR/backup.sh"
echo "    بازگردانی بکاپ:   sudo bash $DEPLOY_DIR/restore.sh مسیر-فایل-بکاپ"
echo ""
