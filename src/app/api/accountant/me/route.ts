import { NextResponse } from "next/server";
import { isAccountant } from "@/lib/auth";
import { hasAccountantCredentials } from "@/lib/clinics";

/**
 * GET /api/accountant/me — وضعیت نشست حسابدار + خلاصه آمار (مورد ۱۹).
 */
export async function GET() {
  try {
    if (!(await isAccountant())) {
      return NextResponse.json({ accountant: false }, { status: 401 });
    }
    return NextResponse.json({
      accountant: true,
      credentialsMissing: !(await hasAccountantCredentials()),
    });
  } catch (error) {
    console.error("GET /api/accountant/me error:", error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت حسابدار" }, { status: 500 });
  }
}
