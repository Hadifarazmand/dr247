import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

/**
 * DELETE /api/admin/invoices/[id] — حذف فاکتور دستی (فقط ادمین)
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر" }, { status: 400 });
    }
    await db.clinicInvoice.delete({ where: { id: numeric } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/invoices/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف فاکتور" }, { status: 500 });
  }
}
