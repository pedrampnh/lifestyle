/* اعتبارسنجی‌های داده‌های ایرانی — خالص و بدون وابستگی به UI.
 * همهٔ توابع ورودی با ارقام فارسی/عربی را هم می‌پذیرند و قبل از بررسی نرمال می‌کنند. */

export type ValidationKind =
  | "nationalCode"
  | "sheba"
  | "cardNo"
  | "mobile"
  | "postalCode"
  | "sayad"
  | "vin"
  | "plate"
  | "email"
  | "latin";

/** تبدیل ارقام فارسی و عربی به انگلیسی */
export const toLatinDigits = (s: string | number | null | undefined): string =>
  String(s ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const digitsOnly = (s: string): string => toLatinDigits(s).replace(/\D/g, "");

export function searchKey(input: string) {
  return toLatinDigits(input).trim().toLowerCase()
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u064b-\u065f\u0640\u200e\u200f]/g, "")
    .replace(/[\s\u200c]+/g, "");
}

// Do not silently turn a negative or fractional amount into a different price.
export function parseWholeNumber(input: string): number | undefined | null {
  const raw = toLatinDigits(input).trim().replace(/[,٬\s]/g, "");
  if (!raw) return undefined;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) return null;
  return Number(raw);
}

export function normalizedTime(raw: string) {
  const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(toLatinDigits(raw).trim());
  if (match && Number(match[1]) < 24) return `${match[1].padStart(2, "0")}:${match[2]}`;
}

/* ---------- کد ملی (۱۰ رقمی با رقم کنترل) ---------- */
export function isValidNationalCode(input: string): boolean {
  const code = digitsOnly(input);
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  const check = Number(code[9]);
  const sum = code
    .slice(0, 9)
    .split("")
    .reduce((acc, c, i) => acc + Number(c) * (10 - i), 0);
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

/* ---------- موبایل ایران: 09xxxxxxxxx ---------- */
export function isValidMobile(input: string): boolean {
  const m = digitsOnly(input);
  return /^09\d{9}$/.test(m) || /^989\d{9}$/.test(m);
}

/* ---------- کد پستی: ۱۰ رقم ---------- */
export function isValidPostalCode(input: string): boolean {
  const code = digitsOnly(input);
  if (!/^\d{10}$/.test(code)) return false;
  return !/^(\d)\1{9}$/.test(code);
}

/* ---------- شماره کارت بانکی: ۱۶ رقم + Luhn ---------- */
export function luhnValid(code: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = code.length - 1; i >= 0; i--) {
    let n = Number(code[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
export function isValidCardNumber(input: string): boolean {
  const code = digitsOnly(input);
  return /^\d{16}$/.test(code) && !/^(\d)\1+$/.test(code) && luhnValid(code);
}

/* ---------- شبا: IR + ۲۴ رقم با mod-97 ---------- */
export function isValidSheba(input: string): boolean {
  const d = digitsOnly(input);
  if (d.length !== 24 || !/^\d{24}$/.test(d)) return false;
  // IR → 18 27 ؛ چهار نویسهٔ اول به انتهای رشته منتقل می‌شود
  const rearranged = d.slice(2) + "1827" + d.slice(0, 2);
  let rem = 0;
  for (const ch of rearranged) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

/* ---------- شناسهٔ صیادی چک: ۱۶ رقم ---------- */
export function isValidSayad(input: string): boolean {
  return /^\d{16}$/.test(digitsOnly(input));
}

/* ---------- VIN / شماره شاسی: ۱۷ کاراکتر بدون I,O,Q ---------- */
export function isValidVin(input: string): boolean {
  const v = String(input ?? "").trim().toUpperCase();
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
}

/* ---------- پلاک خودروی ایران ---------- */
export function normalizePlate(input: string): string {
  return toLatinDigits(input)
    .toUpperCase()
    .replace(/[^\u0600-\u06FFA-Z0-9\s]/g, "")
    .replace(/ایران|ايران/g, "")
    .replace(/\s+/g, "");
}
export function isValidPlate(input: string): boolean {
  const s = normalizePlate(input);
  if (!s) return false;
  const d = s.replace(/\D/g, "");
  const letters = s.replace(/[0-9]/g, "");
  // قالب رایج: ۱۲ ب ۳۴۵ - ایران ۶۷ (حرف ۳نویسه‌ای «الف» هم مجاز است) یا پلاک ۸ رقمی موتور
  if (d.length === 8 && letters.length === 0) return true;
  return d.length >= 7 && d.length <= 8 && letters.length >= 1 && letters.length <= 3;
}

/** اعتبارسنجی آدرس وب؛ فقط پروتکل http/https مجاز است تا از تزریق javascript: جلوگیری شود. */
export function safeHttpUrl(raw?: string | null): string | undefined {
  const s = String(raw ?? "").trim();
  if (!s) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/* ---------- ایمیل و نام لاتین ---------- */
export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(input ?? "").trim());
}
export function isLatinName(input: string): boolean {
  const v = String(input ?? "").trim();
  return v.length >= 2 && /^[A-Za-z][A-Za-z\s.'-]*$/.test(v);
}

/** پیام خطای فارسی برای مقدار یک نوع فیلد؛ خالی بودن را برنمی‌گرداند (required جدا بررسی می‌شود). */
export function validationError(kind: ValidationKind, raw: string): string | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  switch (kind) {
    case "nationalCode":
      return isValidNationalCode(value) ? null : "کد ملی باید ۱۰ رقم باشد و رقم کنترل آن صحیح نیست؛ مثال: ۰۰۱۲۳۴۵۶۷۸.";
    case "mobile":
      return isValidMobile(value) ? null : "شمارهٔ موبایل باید ۱۱ رقم و با 09 شروع شود؛ مثال: 09123456789.";
    case "postalCode":
      return isValidPostalCode(value) ? null : "کد پستی باید ۱۰ رقم باشد.";
    case "cardNo":
      return isValidCardNumber(value) ? null : "شماره کارت باید ۱۶ رقم باشد و رقم کنترل (Luhn) آن صحیح نیست.";
    case "sheba":
      return isValidSheba(value) ? null : "شمارهٔ شبا باید IR + ۲۴ رقم باشد و بررسی mod-97 آن را تأیید نمی‌کند.";
    case "sayad":
      return isValidSayad(value) ? null : "شناسهٔ صیادی باید ۱۶ رقم باشد (روی دسته‌چک یا سامانهٔ صیاد).";
    case "vin":
      return isValidVin(value) ? null : "شماره شاسی / VIN باید ۱۷ کاراکتر باشد و حرف I، O یا Q نداشته باشد.";
    case "plate":
      return isValidPlate(value) ? null : "قالب پلاک صحیح نیست؛ نمونه: «۱۲ ب ۳۴۵ - ایران ۶۷».";
    case "email":
      return isValidEmail(value) ? null : "قالب ایمیل صحیح نیست؛ نمونه: name@example.com.";
    case "latin":
      return isLatinName(value) ? null : "فقط حروف انگلیسی، فاصله و نقطه/خط تیره مجاز است.";
    default:
      return null;
  }
}
