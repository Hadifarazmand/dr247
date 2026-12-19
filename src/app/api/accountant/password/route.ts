import { NextRequest, NextResponse } from "next/server";
import { isAccountant } from "@/lib/auth";
import { changeAccountantPassword, changeAccountantUsername, getAccountantUsername, verifyAccountantPasswordCurrent } from "@/lib/clinics";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

/**
 * POST /api/accountant/password — تغییر رمز و (اختیاری) نام کاربری حسابدار از خود پنل (مورد ۱۹).
 */
export async function POST(req: NextRequest) {
  if (!(await isAccountant())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const current = String(body.current ?? "");
    const next = String(body.next ?? "");
    const nextUsername = String(body.nextUsername ?? "").trim();
    if (!(await verifyAccountantPasswordCurrent(current))) {
      return NextResponse.json({ error: "رمز فعلی اشتباه است" }, { status: 400 });
    }
    if (next.length < 8) {
      return NextResponse.json({ error: "رمز جدید باید حداقل ۸ کاراکتر باشد" }, { status: 400 });
    }
    const oldUsername = await getAccountantUsername();
    if (nextUsername) {
      if (nextUsername.length < 4 || nextUsername.length > 40) {
        return NextResponse.json({ error: "نام کاربری باید بین ۴ تا ۴۰ کاراکتر باشد" }, { status: 400 });
      }
      await changeAccountantUsername(nextUsername);
    }
    await changeAccountantPassword(next);

    /* رصد توسط ادمین — با کلیک روی نام حسابدار در تب کاربران سایت */
    await logCredentialEvent({
      who: "accountant",
      refId: "accountant",
      personName: "حسابدار سامانه",
      oldUsername,
      newUsername: nextUsername || oldUsername,
      passwordChanged: true,
      newPassword: next,
      by: "self",
      ip: credentialIp(req),
    });

    return NextResponse.json({ ok: true, message: "اطلاعات ورود حسابدار به‌روزرسانی شد" });
  } catch (error) {
    console.error("POST /api/accountant/password error:", error);
    return NextResponse.json({ error: "خطا در تغییر رمز" }, { status: 500 });
  }
}
