#!/usr/bin/env bash
# ============================================================
#  Dr247 — نصب سرور TURN داخلی (coturn) روی همان VPS
#  هدف: وصل‌شدن مطمئن تماس صوتی/تصویری داخل شبکه‌های ایران
#  ------------------------------------------------------------
#  این اسکریپت «اختیاری» است و هیچ اسکریپت دیگری را تغییر نمی‌دهد.
#  وقتی تماس با TURN عمومی وصل می‌شود نیازی به اجرای آن نیست؛
#  اگر تماس در برخی شبکه‌ها وصل نمی‌شود این را یک‌بار اجرا کنید.
#  بعد از اجرا، /opt/dr247/deploy/.env را با سه خط زیر کامل کنید
#  و bash /opt/dr247/deploy/update.sh را اجرا کنید:
#     TURN_URLS=turn:dr247.ir:3478?transport=udp,turn:dr247.ir:3478?transport=tcp
#     TURN_USERNAME=dr247turn
#     TURN_CREDENTIAL=<همان رمزی که موقع نصب ست کردید>
#  ============================================================
set -u

DOMAIN="dr247.ir"
TURN_USER="dr247turn"

if [ "$(id -u)" -ne 0 ]; then
  echo "✖ این اسکریپت باید با کاربر root اجرا شود (در WinSCP با کاربر root وارد شوید)"
  exit 1
fi

echo "▶ ۱/۵ نصب coturn…"
apt-get update -qq || true
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq coturn

echo "▶ ۲/۵ ساخت رمز اختصاصی…"
TURN_PASS="$(head -c 18 /dev/urandom | base64 | tr -d '/+=' )"

echo "▶ ۳/۵ نوشتن پیکربندی /etc/turnserver.conf…"
cat > /etc/turnserver.conf <<CONF
listening-port=3478
tls-listening-port=5349
listening-ip=0.0.0.0
external-ip=$(curl -s https://ifconfig.me || echo "")
realm=${DOMAIN}
server-name=${DOMAIN}
fingerprint
lt-cred-mech
user=${TURN_USER}:${TURN_PASS}
min-port=49152
max-port=65535
no-cli
no-tlsv1
no-tlsv1_1
log-file=/var/log/turnserver.log
simple-log
CONF

echo "▶ ۴/۵ فعال‌سازی سرویس…"
sed -i 's/^TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true
systemctl enable --now coturn || service coturn start

if command -v ufw >/dev/null 2>&1; then
  echo "▶ بازکردن پورت‌های لازم در فایروال (اگر ufw فعال باشد)…"
  ufw allow 3478/tcp >/dev/null 2>&1 || true
  ufw allow 3478/udp >/dev/null 2>&1 || true
  ufw allow 49152:65535/udp >/dev/null 2>&1 || true
fi

echo ""
echo "✅ coturn نصب و فعال شد."
echo "═══════════════════════════════════════════════════════════"
echo "  این سه مقدار را یادداشت کنید و در /opt/dr247/deploy/.env بگذارید:"
echo ""
echo "    TURN_URLS=turn:${DOMAIN}:3478?transport=udp,turn:${DOMAIN}:3478?transport=tcp"
echo "    TURN_USERNAME=${TURN_USER}"
echo "    TURN_CREDENTIAL=${TURN_PASS}"
echo ""
echo "  سپس:  bash /opt/dr247/deploy/update.sh"
echo "  تست سلامت:  systemctl status coturn"
echo "═══════════════════════════════════════════════════════════"
