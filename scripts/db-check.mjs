import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
try {
  const tables = await db.$queryRawUnsafe(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
  );
  console.log("tables:", tables.map((t) => t.name).join(", "));
  console.log("users:", await db.$queryRawUnsafe("SELECT COUNT(*) c FROM User"));
  const settings = await db.$queryRawUnsafe("SELECT key, value FROM Setting LIMIT 40");
  console.log("settings:", settings.map((s) => `${s.key}=${(s.value ?? "").slice(0, 14)}`).join(" | ") || "(empty)");
} catch (e) {
  console.error("DB ERR:", e.message?.slice(0, 500));
} finally {
  await db.$disconnect();
}
