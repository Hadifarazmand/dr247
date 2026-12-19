import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { notifyPsychologistEvent } from "@/lib/notify-all";

/* ============================================================
   درخواست‌های روانکاوی و مشاوره — پنل مدیریت
   GET   → فهرست + شمارنده وضعیت‌ها
   PATCH → تغییر وضعیت ({ id, status, statusNote? })
           یا «ارسال برای مشاور» ({ id, action: "send", psychologistId })
     ← ادمین ابتدا درخواست را می‌بیند؛ در صورت صلاحدید فقط برای
       «یک» مشاورِ انتخابی از لیست ارسال می‌کند (نه همهٔ مشاورها)
   DELETE→ حذف ({ id })
   ============================================================ */
export const dynamic = "force-dynamic";
export const revalidate = 0;

const STATUS_KEYS = ["new", "sent", "in_progress", "done", "cancelled"];

export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const [requests, groups] = await Promise.all([
      db.counselingRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: 300,
        include: { psychologist: { select: { id: true, name: true, title: true } } },
      }),
      db.counselingRequest.groupBy({ by: ["status"], _count: true }),
    ]);
    const counts = { all: requests.length, new: 0, sent: 0, in_progress: 0, done: 0, cancelled: 0 };
    for (const g of groups) {
      if (g.status in counts) counts[g.status as keyof typeof counts] = g._count;
    }
    return NextResponse.json(
      {
        requests: requests.map((r) => ({
          id: r.id,
          trackCode: r.trackCode,
          name: r.name,
          phone: r.phone,
          age: r.age,
          topic: r.topic,
          preferredTime: r.preferredTime,
          description: r.description,
          status: r.status,
          statusNote: r.statusNote,
          callStatus: r.callStatus,
          meetLink: r.meetLink,
          psychologist: r.psychologist
            ? { id: r.psychologist.id, name: r.psychologist.name, title: r.psychologist.title }
            : null,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        })),
        counts,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/counseling error:", error);
    return NextResponse.json({ error: "خطا در دریافت درخواست‌های مشاوره" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      id?: string;
      status?: string;
      statusNote?: string;
      action?: string;
      psychologistId?: string;
    };
    const id = String(body.id ?? "").trim();

    /* ---------- ارسال برای مشاور ---------- */
    if (body.action === "send") {
      const psychologistId = String(body.psychologistId ?? "").trim();
      if (!id || !psychologistId) {
        return NextResponse.json({ error: "شناسه درخواست و مشاور الزامی است" }, { status: 400 });
      }
      const psy = await db.psychologist.findUnique({ where: { id: psychologistId } });
      if (!psy || !psy.isActive) {
        return NextResponse.json({ error: "مشاور انتخابی معتبر نیست" }, { status: 404 });
      }
      const row = await db.counselingRequest.update({
        where: { id },
        data: { status: "sent", psychologistId, sentAt: new Date() },
      });
      /* اعلان شخصی مشاور در بله/تلگرام + امنیت: هیچ‌وقت روند اصلی را نمی‌شکند */
      void notifyPsychologistEvent(psy.id, {
        title: "مراجع جدید برای مشاوره ارسال شد",
        lines: [`نام: ${row.name}`, `موضوع: ${row.topic}`, "برای دیدن جزئیات وارد پنل مشاور شوید"],
        psychologistName: psy.name,
      });
      return NextResponse.json({ ok: true, status: "sent", psychologist: { id: psy.id, name: psy.name } });
    }

    const status = String(body.status ?? "").trim();
    if (!id || !STATUS_KEYS.includes(status)) {
      return NextResponse.json({ error: "پارامتر نامعتبر" }, { status: 400 });
    }
    /* تغییر وضعیت دستی — وقتی از «sent» به عقب برمی‌گردیم، اتصال مشاور پاک می‌شود */
    const data: Record<string, unknown> = {
      status,
      ...(body.statusNote !== undefined ? { statusNote: String(body.statusNote).slice(0, 300) } : {}),
    };
    if (status === "new" || status === "cancelled") {
      data.psychologistId = null;
      data.sentAt = null;
    }
    const row = await db.counselingRequest.update({ where: { id }, data });
    return NextResponse.json({ ok: true, status: row.status });
  } catch (error) {
    console.error("PATCH /api/admin/counseling error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی درخواست" }, { status: 500 });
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
    await db.counselingRequest.delete({ where: { id } }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/counseling error:", error);
    return NextResponse.json({ error: "خطا در حذف درخواست" }, { status: 500 });
  }
}
