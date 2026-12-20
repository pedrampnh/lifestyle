import { diffDays, fa, todayISO } from "./jalali";
import { bankCardExpiryISO, type BankCard } from "./store";

export type BankThemeId = "crimson" | "emerald" | "indigo" | "blue" | "gold" | "teal" | "midnight" | "purple" | "orange";

export type BankMeta = {
  name: string;
  /** نام لاتین بانک؛ برای ساخت طرح کارت شبیه نسخهٔ واقعی به سرویس هوش مصنوعی داده می‌شود */
  en?: string;
  short: string;
  bins: string[];
  /** کد سه‌رقمی بانک در شمارهٔ شبا (رقم‌های پنجم تا هفتم) */
  shebaCode?: string;
  theme: BankThemeId;
};

export const BANK_THEMES: Record<BankThemeId, { label: string; bg: string; accent: string; swatch: string; prompt: string }> = {
  midnight: {
    label: "سرمه‌ای شب",
    bg: "linear-gradient(135deg, #1b2240 0%, #10142a 55%, #0b0e1f 100%)",
    accent: "rgba(138, 140, 255, 0.35)",
    swatch: "#1b2240",
    prompt: "deep midnight navy and charcoal with a soft violet glow",
  },
  indigo: {
    label: "نیلی مدرن",
    bg: "linear-gradient(135deg, #5457e0 0%, #3f43b8 55%, #272977 100%)",
    accent: "rgba(196, 198, 255, 0.35)",
    swatch: "#4a4dd0",
    prompt: "rich indigo violet and electric blue",
  },
  blue: {
    label: "آبی اقیانوسی",
    bg: "linear-gradient(135deg, #0ea5e9 0%, #0369a1 58%, #0c4a6e 100%)",
    accent: "rgba(186, 230, 253, 0.35)",
    swatch: "#0284c7",
    prompt: "vivid ocean blue and sky cyan",
  },
  emerald: {
    label: "سبز زمردی",
    bg: "linear-gradient(135deg, #059669 0%, #047857 55%, #064e3b 100%)",
    accent: "rgba(167, 243, 208, 0.3)",
    swatch: "#059669",
    prompt: "deep emerald green and fresh mint",
  },
  teal: {
    label: "فیروزه‌ای",
    bg: "linear-gradient(135deg, #0d9488 0%, #0f766e 55%, #134e4a 100%)",
    accent: "rgba(153, 246, 228, 0.3)",
    swatch: "#0d9488",
    prompt: "teal turquoise and deep sea green",
  },
  crimson: {
    label: "زرشکی",
    bg: "linear-gradient(135deg, #e11d48 0%, #be123c 55%, #7f1d1d 100%)",
    accent: "rgba(254, 205, 211, 0.32)",
    swatch: "#be123c",
    prompt: "deep crimson red and dark maroon with warm highlights",
  },
  gold: {
    label: "طلایی لوکس",
    bg: "linear-gradient(135deg, #b45309 0%, #78350f 55%, #292524 100%)",
    accent: "rgba(253, 230, 138, 0.35)",
    swatch: "#b45309",
    prompt: "dark bronze, amber gold and black",
  },
  orange: {
    label: "کهربایی",
    bg: "linear-gradient(135deg, #ea580c 0%, #c2410c 55%, #7c2d12 100%)",
    accent: "rgba(254, 215, 170, 0.32)",
    swatch: "#ea580c",
    prompt: "burnt orange and warm amber",
  },
  purple: {
    label: "بنفش سلطنتی",
    bg: "linear-gradient(135deg, #7c3aed 0%, #5b21b6 55%, #2e1065 100%)",
    accent: "rgba(221, 214, 254, 0.32)",
    swatch: "#7c3aed",
    prompt: "royal purple and magenta",
  },
};

export const IRANIAN_BANKS: BankMeta[] = [
  { name: "ملت", en: "Bank Mellat", short: "BM", bins: ["610433", "991975"], shebaCode: "012", theme: "crimson" },
  { name: "ملی ایران", en: "Bank Melli Iran", short: "BMI", bins: ["603799", "170019"], shebaCode: "017", theme: "gold" },
  { name: "صادرات", en: "Bank Saderat Iran", short: "BSI", bins: ["603769"], shebaCode: "019", theme: "blue" },
  { name: "تجارت", en: "Tejarat Bank", short: "TB", bins: ["585983", "627353"], shebaCode: "018", theme: "indigo" },
  { name: "سپه", en: "Bank Sepah", short: "BS", bins: ["589210"], shebaCode: "015", theme: "orange" },
  { name: "سامان", en: "Saman Bank", short: "SB", bins: ["621986"], shebaCode: "056", theme: "blue" },
  { name: "بلو بانک", en: "Blu Bank", short: "BLU", bins: ["62198619"], theme: "indigo" },
  { name: "پاسارگاد", en: "Pasargad Bank", short: "BPI", bins: ["502229", "639347"], shebaCode: "057", theme: "gold" },
  { name: "پارسیان", en: "Parsian Bank", short: "PAR", bins: ["622106", "639194", "627884"], shebaCode: "054", theme: "crimson" },
  { name: "مسکن", en: "Bank Maskan", short: "BMK", bins: ["628023"], shebaCode: "014", theme: "orange" },
  { name: "کشاورزی", en: "Keshavarzi Bank (Agricultural Bank of Iran)", short: "BKI", bins: ["603770", "639217"], shebaCode: "016", theme: "emerald" },
  { name: "رفاه کارگران", en: "Refah Kargaran Bank", short: "RB", bins: ["589463"], shebaCode: "013", theme: "teal" },
  { name: "اقتصاد نوین", en: "EN Bank (Eghtesad Novin)", short: "EN", bins: ["627412"], shebaCode: "055", theme: "purple" },
  { name: "کارآفرین", en: "Karafarin Bank", short: "KB", bins: ["627488", "502910"], shebaCode: "053", theme: "emerald" },
  { name: "آینده", en: "Ayandeh Bank", short: "BA", bins: ["636214"], shebaCode: "062", theme: "gold" },
  { name: "شهر", en: "Shahr Bank", short: "CB", bins: ["502806", "504706"], shebaCode: "061", theme: "crimson" },
  { name: "سینا", en: "Sina Bank", short: "SIN", bins: ["639346"], shebaCode: "059", theme: "blue" },
  { name: "دی", en: "Day Bank", short: "DAY", bins: ["502938"], shebaCode: "066", theme: "teal" },
  { name: "سرمایه", en: "Sarmayeh Bank", short: "SR", bins: ["639607"], shebaCode: "058", theme: "indigo" },
  { name: "گردشگری", en: "Tourism Bank (Gardeshgari)", short: "TBK", bins: ["505416"], shebaCode: "064", theme: "crimson" },
  { name: "ایران زمین", en: "Iran Zamin Bank", short: "IZ", bins: ["505785"], shebaCode: "069", theme: "purple" },
  { name: "خاورمیانه", en: "Middle East Bank", short: "ME", bins: ["585947"], theme: "midnight" },
  { name: "رسالت", en: "Resalat Qarz al-Hasan Bank", short: "RES", bins: ["504172"], shebaCode: "070", theme: "teal" },
  { name: "مهر ایران", en: "Mehr Iran Bank", short: "QMB", bins: ["606373"], shebaCode: "060", theme: "emerald" },
  { name: "پست بانک", en: "Post Bank of Iran", short: "PB", bins: ["627760"], shebaCode: "021", theme: "emerald" },
  { name: "سایر", short: "💳", bins: [], theme: "midnight" },
];

export const toLatinDigits = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

export function cleanCardDigits(value: string): string {
  return toLatinDigits(value).replace(/\D/g, "").slice(0, 16);
}

export function detectBankByNumber(cardNumber: string): BankMeta | undefined {
  const digits = cleanCardDigits(cardNumber);
  if (digits.length < 6) return undefined;
  // ابتدا پیش‌شماره‌های دقیق‌تر (۸ رقمی مثل بلو بانک) بررسی شوند
  const sorted = [...IRANIAN_BANKS].flatMap((b) => b.bins.map((bin) => ({ b, bin }))).sort((a, b) => b.bin.length - a.bin.length);
  return sorted.find(({ bin }) => digits.startsWith(bin))?.b;
}

export function bankMetaOf(name: string): BankMeta {
  return IRANIAN_BANKS.find((b) => b.name === name) ?? { name, short: name.slice(0, 2) || "BK", bins: [], theme: "midnight" };
}

export function themeOfCard(card: Pick<BankCard, "bank" | "theme">) {
  const id = (card.theme && card.theme in BANK_THEMES ? card.theme : bankMetaOf(card.bank).theme) as BankThemeId;
  return { id, ...BANK_THEMES[id] };
}

export function formatCardNumber(cardNumber: string, masked = false): string {
  const digits = cleanCardDigits(cardNumber);
  if (!digits) return masked ? "••••  ••••  ••••  ••••" : "0000  0000  0000  0000";
  const padded = digits.padEnd(16, "•");
  const groups = [padded.slice(0, 4), padded.slice(4, 8), padded.slice(8, 12), padded.slice(12, 16)];
  if (masked) {
    return `${groups[0]}  ••••  ••••  ${groups[3]}`;
  }
  return groups.join("  ");
}

export function formatCardInput(value: string): string {
  const digits = cleanCardDigits(value);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function formatExpiry(expYear: number, expMonth: number): string {
  const m = String(Math.max(1, Math.min(12, expMonth))).padStart(2, "0");
  const y = String(expYear);
  return `${fa(y)}/${fa(m)}`;
}

export function bankExpiryStatus(card: Pick<BankCard, "expYear" | "expMonth">, today = todayISO()) {
  const iso = bankCardExpiryISO(card);
  const days = diffDays(iso, today);
  if (days < 0) return { iso, days, status: "expired" as const, label: `منقضی شده (${fa(-days)} روز پیش)` };
  if (days <= 60) return { iso, days, status: "soon" as const, label: days === 0 ? "امروز منقضی می‌شود" : `${fa(days)} روز تا انقضا` };
  return { iso, days, status: "ok" as const, label: `${fa(days)} روز اعتبار باقی‌مانده` };
}

/* ---------- شمارهٔ شبا (IR + ۲۴ رقم) ---------- */

/** فقط ۲۴ رقم بعد از IR؛ ورودی می‌تواند با IR، فاصله یا ارقام فارسی باشد */
export function shebaDigits(value: string): string {
  return toLatinDigits(value).replace(/\D/g, "").slice(0, 24);
}

/** نمایش استاندارد: IR12 3456 7890 1234 5678 9012 34 */
export function formatShebaDigits(digits: string): string {
  const d = shebaDigits(digits);
  if (!d) return "";
  const parts = [d.slice(0, 2), d.slice(2, 6), d.slice(6, 10), d.slice(10, 14), d.slice(14, 18), d.slice(18, 22), d.slice(22, 24)].filter(Boolean);
  return parts.join(" ");
}

/** مقدار ذخیره‌شده، مثلاً IR062960000000100324200001 */
export const shebaStored = (digits: string) => (shebaDigits(digits) ? `IR${shebaDigits(digits)}` : undefined);

/** اعتبارسنجی با الگوریتم mod-97 (استاندارد IBAN) */
export function isValidSheba(value: string): boolean {
  const d = shebaDigits(value);
  if (d.length !== 24) return false;
  // IR → 18 27 ؛ چهار نویسهٔ اول به انتهای رشته منتقل می‌شود
  const rearranged = d.slice(2) + "1827" + d.slice(0, 2);
  let rem = 0;
  for (const ch of rearranged) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

export function detectBankBySheba(value: string): BankMeta | undefined {
  const d = shebaDigits(value);
  if (d.length < 7) return undefined;
  const code = d.slice(4, 7);
  return IRANIAN_BANKS.find((b) => b.shebaCode === code);
}
