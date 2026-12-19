import { NextResponse } from "next/server";
import { clearPatientSessionCookie } from "@/lib/auth";

export async function POST() {
  await clearPatientSessionCookie();
  return NextResponse.json({ ok: true });
}
