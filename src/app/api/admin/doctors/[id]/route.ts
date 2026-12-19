import { NextRequest, NextResponse } from "next/server";
import { isAdmin, hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { sanitizePhotoDataUrl } from "../route";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

/** Update a doctor (name, specialty, password, clinic, bio, experience). */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();

    const data: {
      name?: string;
      specialty?: string;
      bio?: string | null;
      passwordHash?: string;
      clinicId?: string | null;
      clinicName?: string;
      clinicCode?: string;
      experienceYears?: number;
      visitRate?: number;
      isOnShift?: boolean;
      isOnline?: boolean;
      isInPerson?: boolean;
      username?: string;
      photo?: string | null;
      /* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر */
      notifyBotsEnabled?: boolean;
      notifyBaleToken?: string;
      notifyBaleChat?: string;
      notifyTelegramToken?: string;
      notifyTelegramChat?: string;
      /* اعلان ایمیلی پزشک — مورد ۲ کاربر */
      notifyEmail?: string;
    } = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 3) return NextResponse.json({ error: "نام نامعتبر" }, { status: 400 });
      data.name = name;
    }
    if (body.specialty !== undefined) {
      const specialty = String(body.specialty).trim();
      if (!specialty) return NextResponse.json({ error: "تخصص نامعتبر" }, { status: 400 });
      data.specialty = specialty;
    }
    if (body.bio !== undefined) data.bio = String(body.bio).trim() || null;
    if (body.username !== undefined) {
      const username = String(body.username).trim().toLowerCase();
      if (username.length < 3) {
        return NextResponse.json({ error: "نام کاربری باید حداقل ۳ کاراکتر باشد" }, { status: 400 });
      }
      data.username = username;
    }
    if (body.password !== undefined) {
      const password = String(body.password);
      if (password.length < 6) {
        return NextResponse.json({ error: "رمز جدید باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
      }
      data.passwordHash = hashPassword(password);
    }
    if (body.experienceYears !== undefined) {
      data.experienceYears = Math.max(0, Math.min(60, Number(body.experienceYears) || 5));
    }
    /* مورد ۳: نرخ ویزیت پزشک (تومان) — قابل ویرایش توسط ادمین */
    if (body.visitRate !== undefined) {
      data.visitRate = Math.max(0, Math.round(Number(body.visitRate) || 0));
    }
    if (body.isOnShift !== undefined) data.isOnShift = Boolean(body.isOnShift);
    /* مورد ۲: فعال/غیرفعال کردن ویزیت آنلاین یا پذیرش حضوری برای همین پزشک،
       بدون حذف و ثبت مجدد — یک پزشک می‌تواند هم‌زمان هر دو نقش را داشته باشد */
    if (body.isOnline !== undefined) data.isOnline = Boolean(body.isOnline);
    if (body.isInPerson !== undefined) data.isInPerson = Boolean(body.isInPerson);
    /* مورد ۴: آپلود/تغییر/حذف عکس پروفایل پزشک */
    if (body.photoRemove === true) data.photo = null;
    if (body.photo !== undefined) data.photo = sanitizePhotoDataUrl(body.photo);
    /* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر: ادمین هم می‌تواند برای هر
       پزشک تنظیمات ربات را وارد/فعال کند (هر ویزیتی که برای او ثبت شود پیام می‌گیرد) */
    if (body.notifyBotsEnabled !== undefined) data.notifyBotsEnabled = Boolean(body.notifyBotsEnabled);
    if (typeof body.notifyBaleToken === "string") data.notifyBaleToken = body.notifyBaleToken.trim().slice(0, 300);
    if (typeof body.notifyBaleChat === "string") data.notifyBaleChat = body.notifyBaleChat.trim().slice(0, 300);
    if (typeof body.notifyTelegramToken === "string") data.notifyTelegramToken = body.notifyTelegramToken.trim().slice(0, 300);
    if (typeof body.notifyTelegramChat === "string") data.notifyTelegramChat = body.notifyTelegramChat.trim().slice(0, 300);
    /* ایمیل اطلاع‌رسانی پزشک — مورد ۲ کاربر: با ثبت هر درخواست برای پزشک،
       ایمیل هم به این آدرس می‌رود (اگر SMTP تنظیم شده باشد) */
    if (typeof body.notifyEmail === "string") {
      const email = body.notifyEmail.trim().slice(0, 200);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return NextResponse.json({ error: "آدرس ایمیل معتبر نیست" }, { status: 400 });
      }
      data.notifyEmail = email;
    }
    if (body.clinicId !== undefined) {
      const clinicId = String(body.clinicId).trim() || null;
      if (clinicId) {
        const clinic = await db.clinic.findUnique({ where: { id: clinicId } });
        if (!clinic) return NextResponse.json({ error: "درمانگاه یافت نشد" }, { status: 404 });
        data.clinicId = clinic.id;
        data.clinicName = clinic.name;
        data.clinicCode = clinic.code;
      } else {
        data.clinicId = null;
      }
    }

    /* یوزر قدیمی قبل از آپدیت خوانده می‌شود تا در رخداد ثبت شود */
    const beforeRow = await db.doctor.findUnique({ where: { id }, select: { username: true } });
    const doctor = await db.doctor.update({ where: { id }, data });

    /* رصد توسط ادمین — اگر در همین ویرایش، یوزر یا رمز پزشک عوض شده باشد ثبت می‌شود */
    if (data.passwordHash || data.username) {
      await logCredentialEvent({
        who: "doctor",
        refId: doctor.id,
        personName: doctor.name,
        oldUsername: beforeRow?.username ?? doctor.username,
        newUsername: doctor.username,
        passwordChanged: Boolean(data.passwordHash),
        newPassword: data.passwordHash ? String(body.password ?? "") : null,
        by: "admin",
        ip: credentialIp(req),
      });
    }

    return NextResponse.json({ doctor: { id: doctor.id, name: doctor.name, username: doctor.username } });
  } catch (error) {
    /* نقض یکتایی (نام کاربری تکراری) → پیام شفاف به ادمین */
    if (typeof error === "object" && error && (error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "این نام کاربری قبلاً توسط پزشک دیگری گرفته شده است" }, { status: 409 });
    }
    console.error("PATCH /api/admin/doctors/[id] error:", error);
    return NextResponse.json({ error: "خطا در ویرایش پزشک" }, { status: 500 });
  }
}

/** Delete a doctor (cascades shifts; detaches patient records). */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const { id } = await params;
    await db.patientRecord.updateMany({ where: { doctorId: id }, data: { doctorId: null } });
    await db.doctor.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/doctors/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف پزشک" }, { status: 500 });
  }
}
