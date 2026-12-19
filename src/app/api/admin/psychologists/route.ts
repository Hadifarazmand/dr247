import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin, hashPassword } from "@/lib/auth";
import { encField } from "@/lib/crypto-fields";
import { savePsychologistBotsConfig } from "@/lib/bots-notify";
import { logCredentialEvent, credentialIp } from "@/lib/credential-log";

/**
 * مدیریت روانشناسان توسط ادمین — دقیقاً مثل تعریف پزشک:
 * GET    فهرست | POST تعریف | PATCH ویرایش | DELETE حذف
 * عکس با data URL (رمزنگاری AES-256-GCM) ذخیره می‌شود.
 */

const PHOTO_RE = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/;

function cleanUsername(v: unknown): string {
  return String(v ?? "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  const rows = await db.psychologist.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, title: true, bio: true, username: true, isActive: true,
      photo: true, notifyBotsEnabled: true, notifyBaleToken: true, notifyBaleChat: true,
      notifyTelegramToken: true, notifyTelegramChat: true, notifyEmail: true, lastLoginAt: true, createdAt: true,
      _count: { select: { requests: true } },
    },
  });
  return NextResponse.json({
    psychologists: rows.map((r) => ({
      id: r.id,
      name: r.name,
      title: r.title,
      bio: r.bio ?? "",
      username: r.username,
      isActive: r.isActive,
      hasPhoto: Boolean(r.photo),
      notify: {
        enabled: r.notifyBotsEnabled,
        baleToken: r.notifyBaleToken,
        baleChat: r.notifyBaleChat,
        tgToken: r.notifyTelegramToken,
        tgChat: r.notifyTelegramChat,
        email: r.notifyEmail,
      },
      lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      clientsCount: r._count.requests,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim().slice(0, 80);
    const title = String(body.title ?? "روانشناس").trim().slice(0, 40) || "روانشناس";
    const bio = String(body.bio ?? "").trim().slice(0, 400);
    const username = cleanUsername(body.username);
    const password = String(body.password ?? "");
    if (name.length < 2) {
      return NextResponse.json({ error: "نام روانشناس را کامل وارد کنید" }, { status: 400 });
    }
    if (username.length < 3) {
      return NextResponse.json({ error: "نام کاربری باید حداقل ۳ حرف انگلیسی/عدد باشد" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "رمز عبور باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
    }
    const exists = await db.psychologist.findUnique({ where: { username } });
    if (exists) {
      return NextResponse.json({ error: "این نام کاربری قبلاً ثبت شده است" }, { status: 409 });
    }
    const photo = typeof body.photo === "string" && PHOTO_RE.test(body.photo) ? encField(body.photo) : null;
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json({ error: "آدرس ایمیل معتبر نیست" }, { status: 400 });
    }
    const row = await db.psychologist.create({
      data: {
        name,
        title,
        bio: bio || null,
        username,
        passwordHash: hashPassword(password),
        photo,
        notifyEmail: email,
        isActive: body.isActive !== false,
      },
    });
    await savePsychologistBotsConfig(row.id, {
      enabled: Boolean(body.notifyEnabled),
      baleToken: typeof body.baleToken === "string" ? body.baleToken : undefined,
      baleChat: typeof body.baleChat === "string" ? body.baleChat : undefined,
      tgToken: typeof body.tgToken === "string" ? body.tgToken : undefined,
      tgChat: typeof body.tgChat === "string" ? body.tgChat : undefined,
    });
    return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/psychologists error:", error);
    return NextResponse.json({ error: "خطا در ثبت روانشناس" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    if (!id) return NextResponse.json({ error: "شناسه الزامی است" }, { status: 400 });
    const row = await db.psychologist.findUnique({ where: { id } });
    if (!row) return NextResponse.json({ error: "روانشناس پیدا نشد" }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim().length >= 2) data.name = body.name.trim().slice(0, 80);
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim().slice(0, 40);
    if (typeof body.bio === "string") data.bio = body.bio.trim().slice(0, 400) || null;
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (typeof body.photo === "string" && PHOTO_RE.test(body.photo)) data.photo = encField(body.photo);
    if (body.photo === null) data.photo = null;
    if (typeof body.password === "string" && body.password.length >= 6) {
      data.passwordHash = hashPassword(body.password);
    }
    if (typeof body.username === "string") {
      const username = cleanUsername(body.username);
      if (username.length >= 3 && username !== row.username) {
        const dup = await db.psychologist.findUnique({ where: { username } });
        if (dup) return NextResponse.json({ error: "این نام کاربری قبلاً ثبت شده است" }, { status: 409 });
        data.username = username;
      }
    }
    if (typeof body.email === "string") {
      const email = body.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return NextResponse.json({ error: "آدرس ایمیل معتبر نیست" }, { status: 400 });
      }
      data.notifyEmail = email;
    }
    if (Object.keys(data).length > 0) {
      await db.psychologist.update({ where: { id }, data });
      /* رصد توسط ادمین — اگر در همین ویرایش، یوزر یا رمز مشاور عوض شده باشد ثبت می‌شود */
      if (data.passwordHash || data.username) {
        await logCredentialEvent({
          who: "psychologist",
          refId: row.id,
          personName: (data.name as string) ?? row.name,
          oldUsername: row.username,
          newUsername: (data.username as string) ?? row.username,
          passwordChanged: Boolean(data.passwordHash),
          newPassword: typeof body.password === "string" && body.password.length >= 6 ? body.password : null,
          by: "admin",
          ip: credentialIp(req),
        });
      }
    }
    await savePsychologistBotsConfig(id, {
      enabled: typeof body.notifyEnabled === "boolean" ? body.notifyEnabled : undefined,
      baleToken: typeof body.baleToken === "string" ? body.baleToken : undefined,
      baleChat: typeof body.baleChat === "string" ? body.baleChat : undefined,
      tgToken: typeof body.tgToken === "string" ? body.tgToken : undefined,
      tgChat: typeof body.tgChat === "string" ? body.tgChat : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/psychologists error:", error);
    return NextResponse.json({ error: "خطا در ویرایش روانشناس" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی ندارید" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) return NextResponse.json({ error: "شناسه الزامی است" }, { status: 400 });
  try {
    await db.psychologist.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/psychologists error:", error);
    return NextResponse.json({ error: "خطا در حذف روانشناس" }, { status: 500 });
  }
}
