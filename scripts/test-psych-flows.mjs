/* ============================================================
   تست قابلیت‌های جدید — پنل روانشناس، ارسال برای مشاور،
   تماس صوتی، پیگیری PSY، سیگنالینگ psychologist
   اجرا: node scripts/test-psych-flows.mjs (سرور باید روشن باشد)
   ============================================================ */

const BASE = process.env.BASE_URL || "http://localhost:3000";

let pass = 0;
let fail = 0;
const failed = [];

function check(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log(`  ✅ ${name}`);
  } else {
    fail++;
    failed.push(name);
    console.log(`  ❌ ${name} ${extra}`);
  }
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* not json */
  }
  return { status: res.status, data, headers: res.headers };
}

/* ---------- شروع ---------- */
console.log("— تست ۱: تعریف روانشناس بدون احراز ادمین باید رد شود —");
{
  const r = await req("/api/admin/psychologists", { method: "POST", body: JSON.stringify({ name: "هکر", username: "hacker", password: "123456" }) });
  check("POST بدون ادمین → 401", r.status === 401, `got ${r.status}`);
}

console.log("— تست ۲: لاگین ادمین —");
let adminCookie = "";
{
  const r = await req("/api/admin/login", { method: "POST", body: JSON.stringify({ username: "admindr247", password: "admin123456789" }) });
  check("لاگین ادمین موفق", r.status === 200 && r.data.ok, `got ${r.status}`);
  const setCookie = r.headers.get("set-cookie") ?? "";
  adminCookie = setCookie.split(";")[0] ?? "";
  check("کوکی ادمین صادر شد", adminCookie.length > 10);
}

/* توکن ادمین از بدنه پاسخ (کانال دوم نشست) */
console.log("— تست ۳: لاگین ادمین توکن برگرداند —");
let adminToken = "";
{
  const r = await req("/api/admin/login", { method: "POST", body: JSON.stringify({ username: "admindr247", password: "admin123456789" }) });
  adminToken = typeof r.data.token === "string" ? r.data.token : "";
  check("توکن ادمین موجود است", adminToken.length > 10);
}

console.log("— تست ۴: CRUD روانشناس —");
let psyId = "";
{
  const r = await req("/api/admin/psychologists", {
    method: "POST",
    headers: { Cookie: adminCookie, "X-Session-Token": adminToken },
    body: JSON.stringify({
      name: "سارا احمدی تست",
      title: "روانشناس",
      username: "sara.psy.test",
      password: "sara123456",
      notifyEnabled: false,
    }),
  });
  check("تعریف روانشناس", r.status === 201 && r.data.ok, JSON.stringify(r.data));
  psyId = r.data.id ?? "";

  const list = await req("/api/admin/psychologists", { headers: { Cookie: adminCookie, "X-Session-Token": adminToken } });
  check("فهرست روانشناسان", list.status === 200 && Array.isArray(list.data.psychologists) && list.data.psychologists.length >= 1);
  const found = (list.data.psychologists ?? []).find((p) => p.id === psyId);
  check("روانشناس ساخته‌شده در لیست است", Boolean(found));
  check("clientsCount صفر است", found?.clientsCount === 0);

  /* یوزرنیم تکراری باید رد شود */
  const dup = await req("/api/admin/psychologists", {
    method: "POST",
    headers: { Cookie: adminCookie, "X-Session-Token": adminToken },
    body: JSON.stringify({ name: "دوم", username: "sara.psy.test", password: "sara123456" }),
  });
  check("یوزرنیم تکراری → 409", dup.status === 409, `got ${dup.status}`);

  /* ویرایش */
  const patch = await req("/api/admin/psychologists", {
    method: "PATCH",
    headers: { Cookie: adminCookie, "X-Session-Token": adminToken },
    body: JSON.stringify({ id: psyId, bio: "مشاوره فردی و زناشویی" }),
  });
  check("ویرایش روانشناس", patch.status === 200 && patch.data.ok);
}

console.log("— تست ۵: لاگین پنل روانشناس —");
let psyCookie = "";
let psyToken = "";
{
  /* رمز اشتباه */
  const bad = await req("/api/psych/login", { method: "POST", body: JSON.stringify({ username: "sara.psy.test", password: "wrong" }) });
  check("رمز اشتباه → 401", bad.status === 401, `got ${bad.status}`);

  const ok = await req("/api/psych/login", { method: "POST", body: JSON.stringify({ username: "sara.psy.test", password: "sara123456" }) });
  check("لاگین روانشناس موفق", ok.status === 200 && ok.data.ok, `got ${ok.status}`);
  const setCookie = ok.headers.get("set-cookie") ?? "";
  psyCookie = setCookie.split(";")[0] ?? "";
  psyToken = typeof ok.data.token === "string" ? ok.data.token : "";

  const me = await req("/api/psych/me", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  check("پروفایل روانشناس (me)", me.status === 200 && me.data.psychologist?.name === "سارا احمدی تست");
  check("عنوان درست است", me.data.psychologist?.title === "روانشناس");
}

console.log("— تست ۶: فرم مشاوره + کد پیگیری PSY —");
let trackCode = "";
let counselingId = "";
{
  const r = await req("/api/counseling", {
    method: "POST",
    body: JSON.stringify({
      name: "مریم رضایی تست",
      phone: "09120000000",
      age: 28,
      topic: "اضطراب و استرس",
      preferredTime: "صبح (۹ تا ۱۲)",
      description: "از دو ماه پیش دچار استرس کاری شده‌ام و شب‌ها خوابم نمی‌برد.",
    }),
  });
  check("ثبت فرم مشاوره", r.status === 201 && r.data.ok, JSON.stringify(r.data));
  trackCode = r.data.trackCode ?? "";
  counselingId = r.data.id ?? "";
  check("کد پیگیری PSY تولید شد", /^PSY-[A-Z0-9]{6}$/.test(trackCode), trackCode);
}

console.log("— تست ۷: پیگیری عمومی PSY (قبل از ارسال) —");
{
  const r = await req(`/api/counseling-track?code=${trackCode}`);
  check("پیگیری PSX موفق", r.status === 200 && r.data.request?.trackCode === trackCode);
  check("مشاور هنوز تعیین نشده", r.data.request?.psychologist === null);
  const bad = await req("/api/counseling-track?code=PSY-WRONG1");
  check("کد ناموجود → 404", bad.status === 404, `got ${bad.status}`);
}

console.log("— تست ۸: فهرست مراجع روانشناس (باید خالی باشد چون هنوز ارسال نشده) —");
{
  const r = await req("/api/psych/clients", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  check("مراجعین خالی قبل از ارسال", r.status === 200 && r.data.requests?.length === 0, JSON.stringify(r.data.requests?.length));
}

console.log("— تست ۹: ارسال برای مشاور توسط ادمین —");
{
  const r = await req("/api/admin/counseling", {
    method: "PATCH",
    headers: { Cookie: adminCookie, "X-Session-Token": adminToken },
    body: JSON.stringify({ id: counselingId, action: "send", psychologistId: psyId }),
  });
  check("ارسال برای مشاور", r.status === 200 && r.data.status === "sent", JSON.stringify(r.data));

  /* مراجع حالا در پنل روانشناس دیده می‌شود */
  const clients = await req("/api/psych/clients", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  check("مراجع در پنل روانشناس ظاهر شد", clients.status === 200 && clients.data.requests?.length === 1);
  check("جزئیات مراجع کامل است", clients.data.requests?.[0]?.name === "مریم رضایی تست" && clients.data.requests?.[0]?.trackCode === trackCode);

  /* امنیت: روانشناس دیگر نباید این مراجع را ببیند */
  const other = await req("/api/psych/clients", { headers: { Cookie: adminCookie } });
  check("درخواست بدون نشست روانشناس → 401", other.status === 401, `got ${other.status}`);
}

console.log("— تست ۱۰: اقدامات روانشناس روی مراجع —");
{
  const clients = await req("/api/psych/clients", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  const cid = clients.data.requests?.[0]?.id;

  /* ذخیره لینک گوگل‌میت */
  const meet = await req("/api/psych/clients", {
    method: "PATCH",
    headers: { Cookie: psyCookie, "X-Session-Token": psyToken },
    body: JSON.stringify({ id: cid, action: "meet", meetLink: "https://meet.google.com/abc-defg-hij" }),
  });
  check("ذخیره لینک گوگل‌میت", meet.status === 200 && meet.data.ok);

  /* شروع مشاوره */
  const start = await req("/api/psych/clients", {
    method: "PATCH",
    headers: { Cookie: psyCookie, "X-Session-Token": psyToken },
    body: JSON.stringify({ id: cid, action: "start" }),
  });
  check("شروع مشاوره → in_progress", start.status === 200 && start.data.status === "in_progress");
}

console.log("— تست ۱۱: پیگیری PSY بعد از ارسال + مشاور —");
{
  const r = await req(`/api/counseling-track?code=${trackCode}`);
  check("مشاور نمایش داده شد", r.data.request?.psychologist?.name === "سارا احمدی تست");
  check("لینک گوگل‌میت در پیگیری هست", r.data.request?.meetLink === "https://meet.google.com/abc-defg-hij");
}

console.log("— تست ۱۲: اتاق تماس صوتی (ساخت + وضعیت روم) —");
{
  const clients = await req("/api/psych/clients", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  const cid = clients.data.requests?.[0]?.id;
  const create = await req("/api/psych/call", {
    method: "POST",
    headers: { Cookie: psyCookie, "X-Session-Token": psyToken },
    body: JSON.stringify({ id: cid, action: "create" }),
  });
  check("ساخت اتاق تماس", create.status === 200 && /^CR-[A-Z0-9]{6}$/.test(create.data.roomCode ?? ""), JSON.stringify(create.data));
  const roomCode = create.data.roomCode ?? "";

  /* وضعیت روم از کانال عمومی */
  const room = await req(`/api/counseling-track?room=${roomCode}`);
  check("وضعیت روم عمومی", room.status === 200 && room.data.room?.callStatus === "open" && room.data.room?.clientName === "مریم رضایی تست");
  check("نام مشاور در روم", room.data.room?.psychologistName === "سارا احمدی تست");

  /* پیگیری PSY هم وضعیت open را نشان دهد */
  const track = await req(`/api/counseling-track?code=${trackCode}`);
  check("پیگیری: روم باز است", track.data.request?.callStatus === "open" && track.data.request?.callRoomCode === roomCode);

  /* بستن اتاق */
  const end = await req("/api/psych/call", {
    method: "POST",
    headers: { Cookie: psyCookie, "X-Session-Token": psyToken },
    body: JSON.stringify({ id: cid, action: "end" }),
  });
  check("بستن اتاق تماس", end.status === 200 && end.data.callStatus === "ended");
  const track2 = await req(`/api/counseling-track?code=${trackCode}`);
  check("پیگیری: روم بسته شد", track2.data.request?.callStatus === "ended");
}

console.log("— تست ۱۳: سیگنالینگ psychologist (join/relay/end) —");
{
  const join = await req("/api/visit-signal", {
    method: "POST",
    body: JSON.stringify({ action: "join", code: "CR-TEST01", clientId: "psy-1", role: "psychologist", name: "مشاور" }),
  });
  check("join psychologist", join.status === 200 && join.data.ok && join.data.peerOnline === false);

  const join2 = await req("/api/visit-signal", {
    method: "POST",
    body: JSON.stringify({ action: "join", code: "CR-TEST01", clientId: "pat-1", role: "patient", name: "مراجع" }),
  });
  check("join patient + دیدن روانشناس", join2.status === 200 && join2.data.peerOnline === true);
  check("حاضران درست‌اند", (join2.data.participants ?? []).some((p) => p.role === "psychologist"));

  /* relay */
  const sig = await req("/api/visit-signal", {
    method: "POST",
    body: JSON.stringify({ action: "signal", code: "CR-TEST01", clientId: "psy-1", data: { hello: 1 } }),
  });
  check("relay signal", sig.status === 200);
  const poll = await req("/api/visit-signal?code=CR-TEST01&clientId=pat-1&wait=2000");
  const events = (poll.data.messages ?? []).map((m) => m.event);
  check("مراجع سیگنال را گرفت", events.includes("signal"), JSON.stringify(events));

  /* state */
  const st = await req("/api/visit-signal", {
    method: "POST",
    body: JSON.stringify({ action: "state", code: "CR-TEST01", clientId: "psy-1" }),
  });
  check("room-state شامل psychologistOnline", st.data.psychologistOnline === true && st.data.patientOnline === true);

  /* end */
  const end = await req("/api/visit-signal", {
    method: "POST",
    body: JSON.stringify({ action: "end", code: "CR-TEST01", clientId: "pat-1" }),
  });
  check("end روم", end.status === 200);
  const poll2 = await req("/api/visit-signal?code=CR-TEST01&clientId=psy-1&wait=2000");
  const events2 = (poll2.data.messages ?? []).map((m) => m.event);
  check("call-ended به طرف دیگر رسید", events2.includes("call-ended"), JSON.stringify(events2));
}

console.log("— تست ۱۴: انجام شد / لغو —");
{
  const clients = await req("/api/psych/clients", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  const cid = clients.data.requests?.[0]?.id;
  const done = await req("/api/psych/clients", {
    method: "PATCH",
    headers: { Cookie: psyCookie, "X-Session-Token": psyToken },
    body: JSON.stringify({ id: cid, action: "done" }),
  });
  check("مشاوره انجام شد", done.status === 200 && done.data.status === "done");

  /* پیگیری نهایی */
  const track = await req(`/api/counseling-track?code=${trackCode}`);
  check("پیگیری: وضعیت done", track.data.request?.status === "done");
}

console.log("— تست ۱۵: خروج روانشناس و باطل‌شدن نشست —");
{
  const logout = await req("/api/psych/logout", { method: "DELETE", headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  check("خروج", logout.status === 200);
  const me = await req("/api/psych/me", { headers: { Cookie: psyCookie, "X-Session-Token": psyToken } });
  check("نشست بعد از خروج باطل است", me.status === 401, `got ${me.status}`);
}

console.log("— تست ۱۶: حذف روانشناس و داده تست —");
{
  const del = await req(`/api/admin/psychologists?id=${psyId}`, { method: "DELETE", headers: { Cookie: adminCookie, "X-Session-Token": adminToken } });
  check("حذف روانشناس", del.status === 200 && del.data.ok);
  const list = await req("/api/admin/psychologists", { headers: { Cookie: adminCookie, "X-Session-Token": adminToken } });
  check("لیست خالی شد", (list.data.psychologists ?? []).every((p) => p.id !== psyId));
}

/* خروج ادمین */
await req("/api/admin/login", { method: "DELETE", headers: { Cookie: adminCookie } });

console.log("\n================ نتیجه ================");
console.log(`✅ موفق: ${pass}  |  ❌ ناموفق: ${fail}`);
if (fail > 0) {
  console.log("بخش‌های ناموفق:");
  for (const f of failed) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("همهٔ تست‌های پنل روانشناس و سیگنالینگ سبز است ✅");
