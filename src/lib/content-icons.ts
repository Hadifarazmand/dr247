/* ============================================================
   رجیستری آیکون‌های قابل انتخاب برای منوها (مورد ۱۱ کاربر)
   ----------------------------------------------------------------
   ادمین در پنل «مدیریت محتوای سایت» برای هر آیتم منو/زیرمنو می‌تواند
   آیکون را از این فهرست انتخاب کند. هر کلید آیکون یک نام سادهٔ انگلیسی
   است که در جدول SiteContent ذخیره می‌شود؛ رندر با CONTENT_ICONS انجام
   می‌شود و اگر نام ذخیره‌شده نامعتبر باشد، آیکون پیش‌فرض همان آیتم
   استفاده می‌شود (fail-safe).
   ============================================================ */
import {
  BookOpen,
  Brain,
  Calculator,
  ClipboardList,
  FlaskConical,
  Heart,
  HeartPulse,
  House,
  LayoutGrid,
  MessageSquareHeart,
  MonitorPlay,
  Pill,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Star,
  Users,
  Video,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** کلید آیکون → کامپوننت آیکون */
export const CONTENT_ICONS: Record<string, LucideIcon> = {
  video: Video,
  stethoscope: Stethoscope,
  flask: FlaskConical,
  pill: Pill,
  brain: Brain,
  calculator: Calculator,
  wind: Wind,
  book: BookOpen,
  heart: Heart,
  heartpulse: HeartPulse,
  house: House,
  message: MessageSquareHeart,
  monitor: MonitorPlay,
  search: SearchCheck,
  sparkles: Sparkles,
  clipboard: ClipboardList,
  zap: Zap,
  star: Star,
  shield: ShieldCheck,
  users: Users,
  grid: LayoutGrid,
};

/** گزینه‌های انتخابگر آیکون در پنل ادمین — برچسب فارسی برای هر کلید */
export const CONTENT_ICON_OPTIONS: { key: string; label: string }[] = [
  { key: "video", label: "ویدیو / ویزیت تصویری" },
  { key: "stethoscope", label: "دکتر / پزشک" },
  { key: "flask", label: "آزمایش" },
  { key: "pill", label: "دارو" },
  { key: "brain", label: "ذهن / روانشناسی" },
  { key: "calculator", label: "ماشین‌حساب" },
  { key: "wind", label: "تنفس / آرامش" },
  { key: "book", label: "مقاله / کتاب" },
  { key: "heart", label: "قلب / علاقه" },
  { key: "heartpulse", label: "سلامت / تپش" },
  { key: "house", label: "خانه / در منزل" },
  { key: "message", label: "پیام / مشاوره" },
  { key: "monitor", label: "مانیتور / آموزش" },
  { key: "search", label: "جستجو / بررسی" },
  { key: "sparkles", label: "برق / ویژه" },
  { key: "clipboard", label: "چک‌لیست / پذیرش" },
  { key: "zap", label: "سرعت / برق" },
  { key: "star", label: "ستاره / محبوب" },
  { key: "shield", label: "امنیت / اعتماد" },
  { key: "users", label: "کاربران / جامعه" },
  { key: "grid", label: "شبکه / خدمات" },
];

/** آیکون ذخیره‌شدهٔ یک کلید محتوا — نامعتبر بودن، undefined برمی‌گرداند تا
    کامپوننت آیکون پیش‌فرض خودش را بگذارد */
export function contentIcon(key: string | undefined | null): LucideIcon | undefined {
  if (!key) return undefined;
  return CONTENT_ICONS[key.trim().toLowerCase()];
}
