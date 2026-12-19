import { NextResponse } from "next/server";
import { getSessionPatient } from "@/lib/auth";

export async function GET() {
  try {
    const patient = await getSessionPatient();
    if (!patient) {
      return NextResponse.json({ error: "وارد نشده‌اید" }, { status: 401 });
    }
    return NextResponse.json({
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        phone: patient.phone,
        createdAt: patient.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("GET /api/patient/me error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات حساب" }, { status: 500 });
  }
}
