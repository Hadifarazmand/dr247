import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { changeAdminPassword, changeAdminUsername, getAdminUsername, verifyAdminPasswordCurrent } from "@/lib/clinics";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

/** Change the admin password (and optionally the username) — requires current password.
 *  امنیت: هیچ مقدار پیش‌فرضی در کد نیست؛ مقادیر جدید فقط همین‌جا ست می‌شوند. */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const current = String(body.current ?? "");
    const next = String(body.next ?? "");
    const nextUsername = String(body.nextUsername ?? "").trim();

    if (!(await verifyAdminPasswordCurrent(current))) {
      return NextResponse.json({ error: "رمز فعلی اشتباه است" }, { status: 400 });
    }
    if (next.length < 8) {
      return NextResponse.json({ error: "رمز جدید باید حداقل ۸ کاراکتر باشد" }, { status: 400 });
    }
    const oldUsername = await getAdminUsername();
    if (nextUsername) {
      if (nextUsername.length < 4 || nextUsername.length > 40) {
        return NextResponse.json({ error: "نام کاربری باید بین ۴ تا ۴۰ کاراکتر باشد" }, { status: 400 });
      }
      await changeAdminUsername(nextUsername);
    }
    await changeAdminPassword(next);

    /* رصد تغییر اطلاعات ورود — در تب کاربران سایت برای خود ادمین هم ثبت می‌شود */
    await logCredentialEvent({
      who: "admin",
      refId: "admin",
      personName: "مدیر سامانه",
      oldUsername,
      newUsername: nextUsername || oldUsername,
      passwordChanged: true,
      newPassword: next,
      by: "self",
      ip: credentialIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/admin/password error:", error);
    return NextResponse.json({ error: "خطا در تغییر رمز" }, { status: 500 });
  }
}
