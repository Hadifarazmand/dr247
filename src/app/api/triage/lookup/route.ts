import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeRecord } from "@/lib/patients";
import { serializeReferral } from "@/lib/referral";

export async function GET(req: NextRequest) {
  try {
    const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "کد ویزیت را وارد کنید" }, { status: 400 });
    }
    const record = await db.patientRecord.findUnique({
      where: { code },
      include: {
        doctor: true,
        /* مدارک پیوست پرونده — بیمار در «پیگیری پرونده» باید فایل‌های آپلودشدهٔ خودش
           (آزمایش، عکس، جواب…) را ببیند؛ بدون این include همیشه فهرست خالی بود */
        attachments: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            fileName: true,
            mimeType: true,
            size: true,
            kind: true,
            uploadedBy: true,
            createdAt: true,
          },
        },
      },
    });
    if (!record) {
      return NextResponse.json({ error: "پرونده‌ای با این کد پیدا نشد" }, { status: 404 });
    }

    /* معرفی‌نامه‌های صادرشدهٔ همین پرونده — «همان هنگام» در پیگیری پرونده دیده می‌شوند.
       فقط نسخه‌های نهایی (غیر پیش‌نویس، غیر لغوشدهٔ کامل)؛ برچسب‌های فارسی از serializeReferral. */
    const referrals = await db.referral.findMany({
      where: { recordId: record.id, status: { not: "draft" } },
      include: { record: { select: { code: true } } },
      orderBy: { id: "desc" },
      take: 10,
    });

    return NextResponse.json({
      record: serializeRecord(record),
      referrals: referrals.map(serializeReferral),
    });
  } catch (error) {
    console.error("GET /api/triage/lookup error:", error);
    return NextResponse.json({ error: "خطا در جستجوی پرونده" }, { status: 500 });
  }
}
