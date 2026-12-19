/**
 * set-panel-credentials.mjs — مقداردهی/تغییر اعتبارنامه ادمین و حسابدار
 *
 * امنیت: یوزرنیم و رمز به‌صورت HASH (scrypt) در دیتابیس ثبت می‌شود؛
 * هیچ رمز متنی در کد یا UI وجود ندارد. این اسکریپت تنها راه مقداردهی اولیه است.
 *
 * Usage:
 *   node scripts/set-panel-credentials.mjs \
 *     --admin-user "USER" --admin-pass "PASS" \
 *     --acc-user "USER"   --acc-pass "PASS"
 *   (هر بخش اختیاری است — فقط همان بخش مقداردهی می‌شود)
 */
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

function parseArgs() {
  const out = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[i + 1];
  }
  return out;
}

/* همان الگوریتم auth.ts — salt:hash با scrypt و ۶۴ بایت */
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function resolveDatabaseUrl() {
  const fromEnv = process.env.DATABASE_URL?.trim();
  if (fromEnv && !fromEnv.startsWith("file:")) return fromEnv;
  const rel = fromEnv && fromEnv.length > 5 ? fromEnv.slice(5).replace(/^"|"$/g, "") : path.join("db", "custom.db");
  if (path.isAbsolute(rel)) return `file:${rel}`;
  let dir = process.cwd();
  for (let level = 0; level < 4; level++) {
    const candidate = path.join(dir, rel);
    try {
      if (fs.existsSync(candidate)) return `file:${candidate}`;
    } catch {}
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return `file:${path.resolve(process.cwd(), rel)}`;
}

function validateUsername(u) {
  if (!u || u.length < 4 || u.length > 40) throw new Error("نام کاربری باید بین ۴ تا ۴۰ کاراکتر باشد");
}
function validatePassword(p) {
  if (!p || p.length < 8) throw new Error("رمز عبور باید حداقل ۸ کاراکتر باشد");
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) throw new Error("رمز باید شامل حرف و عدد باشد");
}

const args = parseArgs();
const db = new PrismaClient({ datasourceUrl: resolveDatabaseUrl() });

async function main() {
  const touched = [];
  if (args["admin-user"] || args["admin-pass"]) {
    if (args["admin-user"]) {
      validateUsername(args["admin-user"]);
      await db.setting.upsert({
        where: { key: "adminUsername" },
        update: { value: args["admin-user"].trim() },
        create: { key: "adminUsername", value: args["admin-user"].trim() },
      });
      touched.push("adminUsername");
    }
    if (args["admin-pass"]) {
      validatePassword(args["admin-pass"]);
      await db.setting.upsert({
        where: { key: "adminPasswordHash" },
        update: { value: hashPassword(args["admin-pass"]) },
        create: { key: "adminPasswordHash", value: hashPassword(args["admin-pass"]) },
      });
      touched.push("adminPasswordHash");
    }
  }
  if (args["acc-user"] || args["acc-pass"]) {
    if (args["acc-user"]) {
      validateUsername(args["acc-user"]);
      await db.setting.upsert({
        where: { key: "accountantUsername" },
        update: { value: args["acc-user"].trim() },
        create: { key: "accountantUsername", value: args["acc-user"].trim() },
      });
      touched.push("accountantUsername");
    }
    if (args["acc-pass"]) {
      validatePassword(args["acc-pass"]);
      await db.setting.upsert({
        where: { key: "accountantPasswordHash" },
        update: { value: hashPassword(args["acc-pass"]) },
        create: { key: "accountantPasswordHash", value: hashPassword(args["acc-pass"]) },
      });
      touched.push("accountantPasswordHash");
    }
  }
  if (touched.length === 0) {
    console.log("هیچ تغییری اعمال نشد. نمونه:\n  node scripts/set-panel-credentials.mjs --admin-user \"USER\" --admin-pass \"PASS\" --acc-user \"USER\" --acc-pass \"PASS\"");
    return;
  }
  console.log(`به‌روزرسانی شد: ${touched.join(", ")}`);
  console.log("یوزر/رمز به‌صورت امن (hash) در دیتابیس ثبت شد. متن رمز را فقط در فایل خصوصی خودتان نگه دارید.");
}

main()
  .catch((e) => {
    console.error("خطا:", e?.message ?? e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
