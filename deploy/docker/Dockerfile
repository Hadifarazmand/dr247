# ============================================================
#  دکتر ۲۴۷ — ایمیج production (Next.js standalone + WeasyPrint)
#  استفاده: docker compose -f deploy/docker/docker-compose.yml up -d --build
# ============================================================

# ---------- مرحله بیلد ----------
FROM node:20-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# package-lock برای کش بهتر لایه‌ها
COPY package.json package-lock.json ./
COPY prisma ./prisma
# postinstall خودش prisma generate را اجرا می‌کند
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- مرحله اجرا ----------
FROM node:20-bookworm-slim AS runner
ENV NODE_ENV=production \
    TZ=Asia/Tehran \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    WEASYPRINT_BIN=/usr/bin/weasyprint

# WeasyPrint = موتور PDF فارسی (معرفی‌نامه/فاکتور) + curl برای healthcheck
RUN apt-get update \
 && apt-get install -y --no-install-recommends weasyprint curl ca-certificates openssl \
 && rm -rf /var/lib/apt/lists/* \
 && useradd -r -u 1000 -d /app dr247

WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/assets ./assets
COPY --from=builder /app/prisma ./prisma

RUN mkdir -p /app/db && chown -R dr247:dr247 /app
USER dr247
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=8s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api || exit 1

CMD ["node", "server.js"]
