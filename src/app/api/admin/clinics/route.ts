import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateClinicCode } from "@/lib/clinics";

/** List all clinics with doctor/shift counts. */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  const clinics = await db.clinic.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { doctors: true, shifts: true } } },
  });
  return NextResponse.json({ clinics });
}

/** Create a clinic/hospital. */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const kind = body.kind === "hospital" ? "hospital" : "clinic";
    const address = String(body.address ?? "").trim() || null;
    const phone = String(body.phone ?? "").trim() || null;

    if (name.length < 3) {
      return NextResponse.json({ error: "نام درمانگاه/بیمارستان را کامل وارد کنید" }, { status: 400 });
    }

    const clinic = await db.clinic.create({
      data: { name, kind, address, phone, code: generateClinicCode() },
    });
    return NextResponse.json({ clinic });
  } catch (error) {
    console.error("POST /api/admin/clinics error:", error);
    return NextResponse.json({ error: "خطا در ثبت درمانگاه" }, { status: 500 });
  }
}
