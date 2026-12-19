/* ============================================================
   مورد ۶ — کدهای تخفیف خدمات سایت
   (client-safe؛ منطق اعمال سمت سرور در invoice-server و روت API انجام می‌شود)
   - فقط خدمات ویزیت مشمول تخفیف می‌شوند (سرویس دارو بدون تخفیف — مورد ۴)
   ============================================================ */

export interface DiscountCodeDTO {
  id: string;
  code: string;
  serviceKey: string;
  percent: number;
  startsAt: string;
  endsAt: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

/** آیا این خدمت اصلاً مشمول تخفیف است؟ */
export function isDiscountableService(kind: string): boolean {
  return kind === "visit_online" || kind === "visit_clinic";
}

/** آیا کد تخفیف در این لحظه برای این خدمت قابل استفاده است؟ */
export function discountMatches(
  dc: { serviceKey: string; startsAt: string | Date; endsAt: string | Date; active: boolean; maxUses: number; usedCount: number },
  serviceKey: string,
  now: Date = new Date()
): { ok: boolean; reason?: string } {
  if (!dc.active) return { ok: false, reason: "غیرفعال" };
  const start = new Date(dc.startsAt);
  const end = new Date(dc.endsAt);
  if (now < start) return { ok: false, reason: "هنوز شروع نشده" };
  if (now > end) return { ok: false, reason: "منقضی شده" };
  if (dc.maxUses > 0 && dc.usedCount >= dc.maxUses)
    return { ok: false, reason: "تعداد مجاز استفاده از این کد تخفیف به پایان رسیده" };
  if (dc.serviceKey !== "all" && dc.serviceKey !== serviceKey) return { ok: false, reason: "مربوط به خدمت دیگری است" };
  return { ok: true };
}

export function serializeDiscount(r: {
  id: string;
  code: string;
  serviceKey: string;
  percent: number;
  startsAt: Date;
  endsAt: Date;
  maxUses: number;
  usedCount: number;
  active: boolean;
}): DiscountCodeDTO {
  return {
    id: r.id,
    code: r.code,
    serviceKey: r.serviceKey,
    percent: r.percent,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    maxUses: r.maxUses,
    usedCount: r.usedCount,
    active: r.active,
  };
}

/** برچسب فارسی خدمت */
export function discountServiceLabel(key: string): string {
  if (key === "all") return "همه خدمات ویزیت";
  if (key === "visit_online") return "ویزیت آنلاین";
  if (key === "visit_clinic") return "ویزیت حضوری";
  return key;
}
