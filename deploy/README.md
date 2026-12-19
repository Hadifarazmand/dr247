# دکتر ۲۴۷ — راهنمای سریع سرور (VPS)

همه‌چیز خودکار است؛ فقط این ترتیب را رعایت کن:

## کدام نصب‌کننده؟

| وضعیت سرور | نصب‌کننده |
|---|---|
| پنل VPS پشتهٔ **LAMP** نصب کرده (آپاچی + MySQL + PHP) | `deploy/apache-lamp.sh` ← مسیر پیشنهادی |
| سرور خالی اوبونتو (بدون وب‌سرور آماده) | `deploy/deploy.sh` (با Caddy) |

> هر دو روش وب‌سرور + HTTPS خودکار را می‌سازند؛ فقط یکی را اجرا کن.
> روی سرور LAMP، اگر Caddy نصب و فعال باشد `apache-lamp.sh` خودش خاموشش می‌کند تا تداخل پیش نیاید.
> MySQL و PHP که پنل نصب کرده بلااستفاده می‌مانند و مشکلی ایجاد نمی‌کنند (دیتابیس سایت SQLite است).

## نصب اولیه (فقط یک بار)
```bash
# ۱) پروژه را در /opt/dr247 باز کن (راهنمای کامل: فایل PDF راهنمای نصب)
# ۲) دامنه را در فایل پیکربندی بگذار:
cp /opt/dr247/deploy/.env.example /opt/dr247/deploy/.env
nano /opt/dr247/deploy/.env          # خط DOMAIN=دامنه‌ات.ir
# ۳) نصب خودکار (سرور LAMP):
sudo bash /opt/dr247/deploy/apache-lamp.sh
#    (سرور خالی: sudo bash /opt/dr247/deploy/deploy.sh)
# ۴) اگر DNS هنوز آماده نبود و SSL صادر نشد، بعد از تنظیم DNS یک بار دوباره همان دستور را اجرا کن
```

## دستورهای روزمره (سرور LAMP/آپاچی)

| کار | دستور |
|---|---|
| وضعیت سایت | `systemctl status dr247` |
| لاگ زنده سایت | `journalctl -u dr247 -n 50 -f` |
| لاگ وب‌سرور آپاچی | `tail -n 50 /var/log/apache2/dr247-error.log` |
| ری‌استارت سایت | `sudo systemctl restart dr247` |
| ری‌استارت وب‌سرور | `sudo systemctl restart apache2` |
| وضعیت گواهی SSL و تمدید | `certbot certificates` |
| بکاپ دستی همین حالا | `sudo bash /opt/dr247/deploy/backup.sh` |
| بازگردانی بکاپ | `sudo bash /opt/dr247/deploy/restore.sh مسیر-فایل-بکاپ` |
| آپدیت از zip جدید | `sudo bash /opt/dr247/deploy/update.sh /root/Final-DR247.zip` |

> سرور Caddy: لاگ وب‌سرور `journalctl -u caddy -n 50` و ری‌استارت `systemctl restart caddy`

## آدرس‌ها (بعد از نصب)
- سایت: `https://دامنه‌ات.ir`
- پنل مدیریت: `https://دامنه‌ات.ir/?view=hq7mk`
- پنل پزشک: `https://دامنه‌ات.ir/?view=rxk42`
- پنل حسابداری: `https://دامنه‌ات.ir/?view=zb3dw`

## چیزهایی که هرگز پاک نکن
- `/opt/dr247/db/` ← دیتابیس + کلید رمزنگاری (`.keys.json`)
- `/opt/dr247/backups/` ← بکاپ‌ها (هر روز ساعت ۳:۳۰ خودکار، نگهداری ۱۴ نسخه)
- `/opt/dr247/deploy/.env` ← پیکربندی دامنه و کلیدها

## معماری (سرور LAMP)
```
اینترنت → آپاچی (پورت 80/443، HTTPS خودکار با Let's Encrypt)
        → پراکسی معکوس → اپ Dr247 (پورت 3000 داخلی، سرویس systemd)
سرویس systemd با ری‌استارت خودکار بعد از خطا یا ری‌بوت سرور
تمدید گواهی SSL خودکار است (certbot timer + قلاب reload آپاچی)
```
