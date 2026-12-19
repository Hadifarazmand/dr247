import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/* ============================================================
   مستندات سایت — پنل مدیریت
   ادمین هر سند را با «عنوان + فایل» (تصویر/PDF) بارگذاری می‌کند؛
   نمایش عمومی در صفحه «مستندات دکتر۲۴۷» (لینک فوتر).
   GET    → فهرست اسناد (بدون بایت فایل)
   POST   → آپلود multipart (title + file) — حداکثر 8MB
   DELETE → حذف ({ id })
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_SIZE = 8 * 1024 * 1024;
const ALLOWED_MIME = [
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "application/pdf",
];

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const docs = await db.siteDocument.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true, title: true, fileName: true, mimeType: true, size: true, order: true, createdAt: true },
    });
    return NextResponse.json(
      { documents: docs },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/documents error:", error);
    return NextResponse.json({ error: "خطا در دریافت مستندات" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const form = await req.formData();
    const title = String(form.get("title") ?? "").trim();
    const file = form.get("file");

    if (title.length < 2) {
      return NextResponse.json({ error: "عنوان مستند را وارد کنید" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "فایل مستند را انتخاب کنید" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "حجم فایل حداکثر ۸ مگابایت است" }, { status: 400 });
    }
    const mime = file.type || "application/octet-stream";
    if (!ALLOWED_MIME.includes(mime)) {
      return NextResponse.json({ error: "فقط تصویر (JPG/PNG/WebP/GIF) یا PDF مجاز است" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const maxOrder = await db.siteDocument.aggregate({ _max: { order: true } });
    const doc = await db.siteDocument.create({
      data: {
        title: title.slice(0, 120),
        fileName: file.name.slice(0, 160) || "document",
        mimeType: mime,
        size: buffer.length,
        data: buffer,
        order: (maxOrder._max.order ?? 0) + 1,
      },
      select: { id: true, title: true, fileName: true, mimeType: true, size: true, order: true, createdAt: true },
    });

    return NextResponse.json({ ok: true, document: doc }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/documents error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری مستند" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { id?: string; title?: string; order?: number };
    const id = String(body.id ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "شناسه الزامی است" }, { status: 400 });
    }
    await db.siteDocument.update({
      where: { id },
      data: {
        ...(body.title ? { title: String(body.title).slice(0, 120) } : {}),
        ...(Number.isFinite(body.order) ? { order: Number(body.order) } : {}),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/documents error:", error);
    return NextResponse.json({ error: "خطا در ویرایش مستند" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "شناسه الزامی است" }, { status: 400 });
    }
    await db.siteDocument.delete({ where: { id } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/documents error:", error);
    return NextResponse.json({ error: "خطا در حذف مستند" }, { status: 500 });
  }
}
