import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { generateClinicCode } from "@/lib/clinics";

/** List all doctors (admin view — includes username & clinic). */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  const doctors = await db.doctor.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      clinic: { select: { id: true, name: true, kind: true } },
      _count: { select: { shifts: true } },
    },
  });
  return NextResponse.json({
    doctors: doctors.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      specialty: d.specialty,
      bio: d.bio,
      username: d.username,
      experienceYears: d.experienceYears,
      rating: d.rating,
      visitRate: d.visitRate,
      isOnShift: d.isOnShift,
      isOnline: d.isOnline,
      isInPerson: d.isInPerson,
      clinicId: d.clinicId,
      clinicName: d.clinic?.name ?? d.clinicName,
      clinicCode: d.clinicCode,
      /* مورد ۴: فلگ وجود عکس پروفایل */
      hasPhoto: Boolean(d.photo),
      /* اعلان شخصی بله/تلگرام پزشک — مورد ۱ کاربر (ادمین می‌تواند برای هر پزشک تنظیم/فعال کند) */
      notifyBotsEnabled: d.notifyBotsEnabled,
      notifyBaleToken: d.notifyBaleToken,
      notifyBaleChat: d.notifyBaleChat,
      notifyTelegramToken: d.notifyTelegramToken,
      notifyTelegramChat: d.notifyTelegramChat,
      notifyEmail: d.notifyEmail,
      shiftCount: d._count.shifts,
    })),
  });
}

/** مورد ۴ — اعتبارسنجی data URL عکس: فقط jpeg/png/webp، حداکثر ۶۰۰KB */
export function sanitizePhotoDataUrl(input: unknown): string | null {
  const raw = typeof input === "string" ? input.trim() : "";
  if (!raw) return null;
  const m = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  if (raw.length > 600_000) return null;
  return raw;
}

/** Create a doctor (pre-registration by the system admin — no self-signup). */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
    }
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const specialty = String(body.specialty ?? "").trim();
    const bio = String(body.bio ?? "").trim() || null;
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const clinicId = String(body.clinicId ?? "").trim() || null;
    const experienceYears = Math.max(0, Math.min(60, Number(body.experienceYears) || 5));
    /* مورد ۳: نرخ ویزیت پزشک (تومان) — ادمین تعیین می‌کند */
    const visitRate = Math.max(0, Math.round(Number(body.visitRate) || 0));
    /* مورد ۲: یک پزشک می‌تواند هم‌زمان حضوری و آنلاین باشد؛
       پیش‌فرض: پزشک آنلاینِ تازه → فقط آنلاین، بقیه → حضوری */
    const isOnline = Boolean(body.isOnline);
    const isInPerson = body.isInPerson !== undefined ? Boolean(body.isInPerson) : !isOnline;
    /* مورد ۴: عکس پروفایل پزشک — data URL تصویر کوچک‌شده سمت مرورگر */
    const photo = sanitizePhotoDataUrl(body.photo);

    if (name.length < 3) {
      return NextResponse.json({ error: "نام کامل پزشک را وارد کنید" }, { status: 400 });
    }
    if (!specialty) {
      return NextResponse.json({ error: "تخصص را وارد کنید" }, { status: 400 });
    }
    if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
      return NextResponse.json(
        { error: "نام کاربری باید ۳ تا ۲۴ حرف انگلیسی کوچک/عدد باشد" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "رمز عبور باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
    }

    const exists = await db.doctor.findUnique({ where: { username } });
    if (exists) {
      return NextResponse.json({ error: "این نام کاربری قبلاً ثبت شده است" }, { status: 409 });
    }

    const slug = `dr-${username}`;
    const slugExists = await db.doctor.findUnique({ where: { slug } });
    if (slugExists) {
      return NextResponse.json({ error: "شناسه یکتا برای این نام کاربری موجود است" }, { status: 409 });
    }

    let clinicName = isInPerson ? "درمانگاه نوین سلامت" : "ویزیت آنلاین";
    let clinicCode = isInPerson ? generateClinicCode() : "ONLINE";
    if (clinicId && isInPerson) {
      const clinic = await db.clinic.findUnique({ where: { id: clinicId } });
      if (!clinic) {
        return NextResponse.json({ error: "درمانگاه انتخابی یافت نشد" }, { status: 404 });
      }
      clinicName = clinic.name;
      clinicCode = clinic.code;
    }

    const doctor = await db.doctor.create({
      data: {
        slug,
        name,
        specialty,
        bio,
        username,
        passwordHash: hashPassword(password),
        clinicId: isInPerson ? clinicId : null,
        clinicName,
        clinicCode,
        experienceYears,
        visitRate,
        isOnline,
        isInPerson,
        photo,
      },
    });

    return NextResponse.json({
      doctor: { id: doctor.id, name: doctor.name, username: doctor.username },
    });
  } catch (error) {
    console.error("POST /api/admin/doctors error:", error);
    return NextResponse.json({ error: "خطا در ثبت پزشک" }, { status: 500 });
  }
}
