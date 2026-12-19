/* تست مورد ۲: تفکیک کامل پزشکان ویزیت آنلاین از شیفت حضوری */
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
const BASE = "http://localhost:3000";

async function api(path) {
  const r = await fetch(BASE + path);
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

async function main() {
  let pass = 0, fail = 0;
  const ok = (n, c, x = "") => { if (c) { pass++; console.log("  PASS", n, x); } else { fail++; console.log("  FAIL", n, x); } };

  // cleanup possible leftovers
  await p.doctor.deleteMany({ where: { slug: { startsWith: "test-eng-" } } });

  // seed: 2 in-person + 2 online
  await p.doctor.create({ data: { slug: "test-eng-inperson1", name: "دکتر حضوری یک", specialty: "عمومی", username: "testengip1", passwordHash: "x".repeat(20), isInPerson: true, isOnline: true, visitRate: 90000 } });
  await p.doctor.create({ data: { slug: "test-eng-inperson2", name: "دکتر حضوری دو", specialty: "داخلی", username: "testengip2", passwordHash: "x".repeat(20), isInPerson: true, isOnline: false, visitRate: 120000 } });
  await p.doctor.create({ data: { slug: "test-eng-online1", name: "دکتر آنلاین یک", specialty: "عمومی", username: "testengon1", passwordHash: "x".repeat(20), isInPerson: false, isOnline: true, visitRate: 150000 } });
  await p.doctor.create({ data: { slug: "test-eng-online2", name: "دکتر آنلاین دو", specialty: "عفونی", username: "testengon2", passwordHash: "x".repeat(20), isInPerson: false, isOnline: true, visitRate: 180000 } });

  // 1) /api/doctors/online → only the 2 online doctors
  const { json: on } = await api("/api/doctors/online");
  const slugs = (on.doctors ?? []).map((d) => d.slug);
  ok("فهرست آنلاین شامل پزشکان آنلاین است", slugs.includes("test-eng-online1") && slugs.includes("test-eng-online2"), slugs.join(","));
  ok("فهرست آنلاین هیچ پزشک حضوری ندارد", !slugs.includes("test-eng-inperson1") && !slugs.includes("test-eng-inperson2"));

  // 2) /api/doctors (public) — includes in-person with shifts; online-only excluded from in-person list
  const { json: all } = await api("/api/doctors");
  const allSlugs = (all.doctors ?? []).map((d) => d.slug);
  ok("API عمومی پزشکان در دسترس است", Array.isArray(all.doctors), `${allSlugs.length} پزشک`);

  // 3) visit-amount per doctor
  const { json: amt1 } = await api("/api/visit-amount?doctor=test-eng-online1");
  ok("نرخ اختصاصی پزشک آنلاین برگردانده می‌شود", amt1.amount === 150000, `amount=${amt1.amount}`);
  const { json: amt2 } = await api("/api/visit-amount?doctor=test-eng-online2");
  ok("نرخ پزشک دوم", amt2.amount === 180000, `amount=${amt2.amount}`);

  // cleanup
  await p.doctor.deleteMany({ where: { slug: { startsWith: "test-eng-" } } });
  console.log(`\n  نتیجه: ${pass} PASS / ${fail} FAIL`);
  if (fail) process.exit(1);
}
main().catch((e) => { console.error("ERR:", e.message); process.exit(1); }).finally(() => p.$disconnect());
