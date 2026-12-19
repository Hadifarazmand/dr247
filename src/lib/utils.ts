import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/* ============================================================
   کپی امن به کلیپ‌بورد — ضدخطای موبایل/HTTP
   navigator.clipboard فقط در «متن امن» (HTTPS یا localhost) وجود دارد؛
   روی HTTP یا WebViewهای قدیمی undefined است و کدِ مستقیم می‌شکند.
   این helper اول API استاندارد را امتحان می‌کند، بعد روش جایگزین
   (textarea + execCommand) را؛ در همهٔ مرورگرها کار می‌کند.
   ============================================================ */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through به روش جایگزین */
  }
  try {
    if (typeof document === "undefined") return false;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
