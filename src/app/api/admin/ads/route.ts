import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   تبلیغات سایت — پنل مدیریت (مورد ۲ کاربر)
   ادمین پوستر تبلیغ را با «عنوان + متن + فایل + سقف نمایش» بارگذاری می‌کند؛
   در صفحهٔ سایت یک کادر زیبا با دکمهٔ ضربدر نمایش داده می‌شود و بعد از
   رسیدن به سقفِ «چند بار نمایش برای هر کاربر» دیگر نشان داده نمی‌شود.
   GET    → فهرست تبلیغ‌ها (بدون بایت فایل)
   POST   → آپلود multipart (title + text + maxImpressions + file) — حداکثر 6MB
   PATCH  → ویرایش ({ id, title?, text?, maxImpressions?, active? })
   DELETE → حذف ({ id })
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_SIZE = 6 * 1024 * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const SELECT = {
  id: true,
  title: true,
  text: true,
  fileName: true,
  mimeType: true,
  size: true,
  maxImpressions: true,
  active: true,
  createdAt: true,
};

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const ads = await db.advertisement.findMany({
      orderBy: { createdAt: "desc" },
      select: SELECT,
    });
    return NextResponse.json({ ads }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("GET /api/admin/ads error:", error);
    return NextResponse.json({ error: "خطا در دریافت تبلیغ‌ها" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const form = await req.formData();
    const title = String(form.get("title") ?? "").trim();
    const text = String(form.get("text") ?? "").trim();
    const maxRaw = String(form.get("maxImpressions") ?? "3").trim();
    const file = form.get("file");

    if (title.length < 2) {
      return NextResponse.json({ error: "عنوان تبلیغ را وارد کنید" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "پوستر تبلیغ را انتخاب کنید" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "حجم پوستر حداکثر ۶ مگابایت است" }, { status: 400 });
    }
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED_MIME.includes(mime)) {
      return NextResponse.json({ error: "فقط تصویر (JPG/PNG/WebP/GIF) مجاز است" }, { status: 400 });
    }
    /* سقف نمایش: ۰ تا ۹۹ — صفر یعنی همیشه نمایش داده شود */
    let maxImpressions = Number.parseInt(maxRaw, 10);
    if (!Number.isFinite(maxImpressions) || maxImpressions < 0) maxImpressions = 0;
    if (maxImpressions > 99) maxImpressions = 99;

    const buffer = Buffer.from(await file.arrayBuffer());
    const ad = await db.advertisement.create({
      data: {
        title: title.slice(0, 120),
        text: text.slice(0, 500),
        fileName: file.name.slice(0, 160) || "poster",
        mimeType: mime,
        size: buffer.length,
        data: buffer,
        maxImpressions,
        active: true,
      },
      select: SELECT,
    });

    return NextResponse.json({ ok: true, ad }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/ads error:", error);
    return NextResponse.json({ error: "خطا در ثبت تبلیغ" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json()) as {
      id?: string;
      title?: string;
      text?: string;
      maxImpressions?: number;
      active?: boolean;
    };
    if (!body.id) return NextResponse.json({ error: "شناسه تبلیغ لازم است" }, { status: 400 });

    const patch: {
      title?: string;
      text?: string;
      maxImpressions?: number;
      active?: boolean;
    } = {};
    if (typeof body.title === "string" && body.title.trim().length >= 2) {
      patch.title = body.title.trim().slice(0, 120);
    }
    if (typeof body.text === "string") patch.text = body.text.trim().slice(0, 500);
    if (typeof body.maxImpressions === "number" && Number.isFinite(body.maxImpressions)) {
      patch.maxImpressions = Math.min(99, Math.max(0, Math.round(body.maxImpressions)));
    }
    if (typeof body.active === "boolean") patch.active = body.active;

    const ad = await db.advertisement.update({
      where: { id: body.id },
      data: patch,
      select: SELECT,
    });
    return NextResponse.json({ ok: true, ad });
  } catch (error) {
    console.error("PATCH /api/admin/ads error:", error);
    return NextResponse.json({ error: "خطا در ویرایش تبلیغ" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json()) as { id?: string };
    if (!body.id) return NextResponse.json({ error: "شناسه تبلیغ لازم است" }, { status: 400 });
    await db.advertisement.delete({ where: { id: body.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/ads error:", error);
    return NextResponse.json({ error: "خطا در حذف تبلیغ" }, { status: 500 });
  }
}
