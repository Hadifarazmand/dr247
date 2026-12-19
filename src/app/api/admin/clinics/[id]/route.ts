import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

/** Update a clinic. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();
    const data: Record<string, string | null> = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 3) return NextResponse.json({ error: "نام نامعتبر است" }, { status: 400 });
      data.name = name;
    }
    if (body.kind !== undefined) data.kind = body.kind === "hospital" ? "hospital" : "clinic";
    if (body.address !== undefined) data.address = String(body.address).trim() || null;
    if (body.phone !== undefined) data.phone = String(body.phone).trim() || null;

    const clinic = await db.clinic.update({ where: { id }, data });
    return NextResponse.json({ clinic });
  } catch (error) {
    console.error("PATCH /api/admin/clinics/[id] error:", error);
    return NextResponse.json({ error: "خطا در ویرایش درمانگاه" }, { status: 500 });
  }
}

/** Delete a clinic (only when it has no doctors/shifts). */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const [doctorCount, shiftCount] = await Promise.all([
      db.doctor.count({ where: { clinicId: id } }),
      db.shift.count({ where: { clinicId: id } }),
    ]);
    if (doctorCount > 0 || shiftCount > 0) {
      return NextResponse.json(
        { error: "ابتدا پزشکان و شیفت‌های این درمانگاه را حذف یا منتقل کنید" },
        { status: 400 }
      );
    }
    await db.clinic.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/clinics/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف درمانگاه" }, { status: 500 });
  }
}
