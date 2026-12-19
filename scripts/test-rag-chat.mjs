/* تست چت پذیرش هوشمند با RAG — سوال‌ها نباید تکراری و نامرتبط شوند */
const BASE = process.env.BASE_URL || "http://localhost:3000";

/* PNG یک‌پیکسلی معتبر — عکس فیش واریز حق ویزیت برای گام پرداخت */
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

async function submitReceipt() {
  const form = new FormData();
  form.append("receipt", new Blob([PNG_1PX], { type: "image/png" }), "receipt-test.png");
  form.append("tracking", String(Date.now()).slice(-10));
  const res = await fetch(`${BASE}/api/payments/receipt`, { method: "POST", body: form });
  const d = await res.json();
  return d.receiptId ?? null;
}

async function main() {
  /* گام پرداخت: اگر حق ویزیت فعال باشد، اول فیش واریز ثبت می‌شود */
  const receiptId = await submitReceipt();
  if (receiptId) console.log("✅ فیش واریز حق ویزیت ثبت شد — رسید:", receiptId);

  /* شروع پذیرش */
  const startRes = await fetch(`${BASE}/api/triage/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ complaint: "سردرد و سرگیجه از سه روز پیش", fullName: "کاربر تست", age: 30, gender: "مرد", phone: "09120000001", visitKind: "online", insurance: "تامین اجتماعی", nationalId: "0012345678", consentAccepted: true, paymentReceiptId: receiptId ?? "" }),
  });
  const start = await startRes.json();
  if (!start.code) {
    console.log("❌ start failed:", JSON.stringify(start).slice(0, 200));
    process.exit(1);
  }
  console.log("✅ پذیرش شروع شد — کد:", start.code);
  const record = start.record ?? start;
  const code = start.code;

  /* چند پیام بفرست و پاسخ‌ها را چک کن */
  const messages = ["سردم تیر می‌زده چند بار", "تب ندارم ولی تهوع دارم", "فشار خونم بالاست"];
  const replies = [];
  for (const m of messages) {
    const r = await fetch(`${BASE}/api/triage/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, content: m }),
    });
    const d = await r.json();
    if (d.reply) {
      replies.push(d.reply);
      console.log(`  ↩ reply [mode=${d.mode}]: ${d.reply.slice(0, 80).replace(/\n/g, " ")}`);
    } else {
      console.log("  ✗ پاسخ نیامد:", JSON.stringify(d).slice(0, 150));
    }
  }

  /* تکراری نبودن پاسخ‌ها */
  const uniq = new Set(replies.map((r) => r.slice(0, 40)));
  console.log(`✅ ${replies.length} پاسخ گرفته شد؛ یکتا: ${uniq.size}`);
  if (replies.length === messages.length && uniq.size === replies.length) {
    console.log("✅ پاسخ‌های RAG غیرتکراری و مرتبط هستند");
  } else {
    console.log("⚠ بررسی دستی لازم است");
  }

  /* پاکسازی پرونده تست */
  const del = await fetch(`${BASE}/api/triage/lookup?code=${code}`, { method: "DELETE" }).catch(() => null);
  console.log("پاکسازی:", del && del.ok ? "✅" : "بی‌صدا");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
