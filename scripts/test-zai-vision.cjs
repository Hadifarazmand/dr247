/* تست مستقیم مدل بینایی z.ai — شبیه‌سازی همان کدی که در /api/lab/analyze اجرا می‌شود */
const fs = require("fs");
const path = "/tmp/lab-test.png";
if (!fs.existsSync(path)) {
  console.error("NO_IMAGE");
  process.exit(1);
}
const b64 = fs.readFileSync(path).toString("base64");
const url = `data:image/png;base64,${b64}`;

async function main() {
  const ZAI = (await import("/home/z/my-project/node_modules/z-ai-web-dev-sdk/dist/index.js")).default ?? null;
  if (!ZAI) throw new Error("SDK import failed");
  const zai = await ZAI.create();
  const messages = [
    {
      role: "user",
      content: [
        { type: "text", text: "این تصویر یک برگه آزمایش خون است. فقط JSON بده: {\"documentType\":\"...\",\"readable\":true/false,\"overall\":\"...\"}" },
        { type: "image_url", image_url: { url } },
      ],
    },
  ];
  for (const model of ["glm-4.6v", "glm-4.5v"]) {
    try {
      const t0 = Date.now();
      const completion = await zai.chat.completions.createVision({ model, messages, thinking: { type: "disabled" } });
      const txt = completion?.choices?.[0]?.message?.content ?? JSON.stringify(completion).slice(0, 300);
      console.log(`MODEL ${model} OK (${Date.now() - t0}ms):`, String(txt).slice(0, 220));
    } catch (e) {
      console.log(`MODEL ${model} FAIL:`, e?.message?.slice(0, 200) ?? e);
    }
  }
}
main().catch((e) => console.error("FATAL:", e.message));
