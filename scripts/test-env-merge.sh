#!/usr/bin/env bash
# test-env-merge.sh — تست منطق ادغام کلیدهای ZAI_*/LLM_*/SMTP_* در update.sh (شبیه‌سازی ایزوله)
set -u
T=/tmp/env-merge-test; rm -rf "$T"; mkdir -p "$T/bundle/deploy" "$T/server/deploy"

# بستهٔ جدید: کلید z.ai + SMTP + یک کلید تکراری که سرور دارد
cat > "$T/bundle/deploy/.env" <<'EOF'
DOMAIN=dr247.ir
ZAI_API_KEY=sk-test-1234567890abcdef
ZAI_VISION_MODEL=glm-4.6v
SMTP_HOST=smtp.example.com
PANEL_ADMIN_PASS=should-not-come
EOF

# سرور: env موجود بدون کلید z.ai ولی با SMTP و AUTH_SECRET فعلی
cat > "$T/server/deploy/.env" <<'EOF'
DOMAIN=dr247.ir
AUTH_SECRET=old-server-secret-keep
SMTP_HOST=smtp.old-server.com
EOF

DEPLOY_DIR="$T/server/deploy"
SRC="$T/bundle"
ok(){ echo "PASS: $1"; }
no(){ echo "FAIL: $1"; exit 1; }

if [ ! -f "$SRC/deploy/.env" ]; then
  :
else
  if [ ! -f "$DEPLOY_DIR/.env" ]; then
    cp "$SRC/deploy/.env" "$DEPLOY_DIR/.env"
    chmod 600 "$DEPLOY_DIR/.env" 2>/dev/null || true
  else
    ADDED_KEYS=0
    while IFS= read -r envline; do
      envkey="${envline%%=*}"
      if ! grep -qE "^${envkey}=" "$DEPLOY_DIR/.env" 2>/dev/null; then
        printf '%s\n' "$envline" >> "$DEPLOY_DIR/.env"
        ADDED_KEYS=$((ADDED_KEYS+1))
      fi
    done < <(grep -E '^(ZAI_|LLM_|SMTP_)' "$SRC/deploy/.env" 2>/dev/null || true)
    [ "$ADDED_KEYS" -gt 0 ] && echo "INFO: $ADDED_KEYS کلید اضافه شد"
  fi
fi

# ادعاها
grep -q "^ZAI_API_KEY=sk-test-1234567890abcdef$" "$T/server/deploy/.env" && ok "ZAI_API_KEY اضافه شد" || no "ZAI_API_KEY اضافه نشد"
grep -q "^ZAI_VISION_MODEL=glm-4.6v$" "$T/server/deploy/.env" && ok "ZAI_VISION_MODEL اضافه شد" || no "ZAI_VISION_MODEL اضافه نشد"
grep -q "^SMTP_HOST=smtp.old-server.com$" "$T/server/deploy/.env" && ok "SMTP موجود سرور دست نخورد" || no "SMTP سرور بازنویسی شد!"
grep -q "^AUTH_SECRET=old-server-secret-keep$" "$T/server/deploy/.env" && ok "AUTH_SECRET سرور حفظ شد" || no "AUTH_SECRET خراب شد!"
grep -q "should-not-come" "$T/server/deploy/.env" && no "PANEL_* نباید منتقل می‌شد!" || ok "PANEL_* منتقل نشد (درست)"
grep -q "^DOMAIN=dr247.ir$" "$T/server/deploy/.env" && ok "DOMAIN سرور سالم" || no "DOMAIN خراب شد"
# خط دوم ZAI_API_KEY تکراری نباشد
[ "$(grep -c '^ZAI_API_KEY=' "$T/server/deploy/.env")" -eq 1 ] && ok "بدون خط تکراری" || no "خط تکراری!"

echo "=== محتوای نهایی deploy/.env سرور ==="; cat "$T/server/deploy/.env"
echo "ALL MERGE TESTS PASSED"
