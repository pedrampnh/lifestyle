import { IRAN_INSURERS } from "./item-fields";

export type PersonalDocumentKind =
  | "birth-certificate"
  | "national-card"
  | "passport"
  | "marriage-certificate"
  | "visa"
  | "medical-record"
  | "health-insurance"
  | "other";

export type DocFieldType =
  | "text"
  | "date"
  | "textarea"
  | "select"
  | "chips"
  | "nationalCode"
  | "mobile"
  | "postalCode"
  | "sheba"
  | "cardNo"
  | "latin";

export type PersonalDocumentField = {
  key: string;
  label: string;
  placeholder?: string;
  /** نوع ورودی؛ پیش‌فرض text (سازگار با تعریف‌های قدیمی که فقط type:"date" داشتند) */
  type?: DocFieldType;
  options?: string[];
  required?: boolean;
  hint?: string;
  dir?: "ltr" | "rtl";
  /** با انتخاب «سایر» در یک select، فیلد متنی کنار آن نمایش داده شود */
  other?: boolean;
  /** گروه منطقی: اطلاعات اصلی / تاریخ‌ها و یادآوری / جزئیات تکمیلی */
  group?: "اطلاعات اصلی" | "تاریخ‌ها و یادآوری" | "جزئیات تکمیلی";
};

export type PersonalDocumentType = {
  id: PersonalDocumentKind;
  label: string;
  emoji: string;
  fields: PersonalDocumentField[];
};

/** سندهای شخصی مستقل از تاریخ‌های عمومی هستند؛ انقضا فقط در صورت ورود، یادآور می‌سازد. */
export type PersonalDocument = {
  id: string;
  kind: PersonalDocumentKind;
  title: string;
  fields: Record<string, string>;
  photo?: string;
  notes?: string;
  issueDate?: string;
  expiryDate?: string;
  areaTab: "personal-documents";
  createdAt: string;
  updatedAt?: string;
};

const COUNTRIES = [
  "ایران",
  "امارات متحده عربی",
  "ترکیه",
  "عراق",
  "عربستان سعودی",
  "آلمان",
  "فرانسه",
  "انگلستان",
  "ایتالیا",
  "اسپانیا",
  "اتریش",
  "کانادا",
  "آمریکا",
  "استرالیا",
  "گرجستان",
  "ارمنستان",
  "آذربایجان",
  "قطر",
  "کویت",
  "عمان",
  "مالزی",
  "تایلند",
  "سایر",
];

export const PERSONAL_DOCUMENT_TYPES: PersonalDocumentType[] = [
  {
    id: "national-card",
    label: "کارت ملی",
    emoji: "🪪",
    fields: [
      { key: "fullName", label: "نام و نام خانوادگی", placeholder: "مثلاً: مریم حسینی", required: true, group: "اطلاعات اصلی" },
      { key: "nationalCode", label: "کد ملی", placeholder: "کد ملی ۱۰ رقمی", type: "nationalCode", required: true, hint: "رقم کنترل کد ملی بررسی می‌شود.", group: "اطلاعات اصلی" },
      { key: "serial", label: "سریال کارت", placeholder: "سریال پشت/روی کارت ملی", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "issuePlace", label: "محل صدور", placeholder: "ادارهٔ ثبت احوال / شهر صدور", group: "اطلاعات اصلی" },
      { key: "birthDate", label: "تاریخ تولد", type: "date", group: "تاریخ‌ها و یادآوری" },
    ],
  },
  {
    id: "birth-certificate",
    label: "شناسنامه",
    emoji: "📖",
    fields: [
      { key: "number", label: "شماره شناسنامه", placeholder: "شمارهٔ شناسنامه", type: "text", required: true, dir: "ltr", group: "اطلاعات اصلی" },
      { key: "series", label: "سری", placeholder: "مثلاً: الف / ۱۲", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "serial", label: "سریال", placeholder: "شماره سریال شناسنامه", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "nationalCode", label: "کد ملی", placeholder: "کد ملی ده‌رقمی", type: "nationalCode", group: "اطلاعات اصلی" },
      { key: "issuePlace", label: "محل صدور", placeholder: "شهر / ادارهٔ ثبت احوال", group: "اطلاعات اصلی" },
      { key: "birthDate", label: "تاریخ تولد", type: "date", group: "تاریخ‌ها و یادآوری" },
    ],
  },
  {
    id: "passport",
    label: "گذرنامه",
    emoji: "🛂",
    fields: [
      { key: "number", label: "شماره گذرنامه", placeholder: "شمارهٔ گذرنامه (مثلاً X12345678)", type: "latin", required: true, group: "اطلاعات اصلی" },
      { key: "latinName", label: "نام و نام خانوادگی لاتین", placeholder: "MARYAM HOSSEINI", type: "latin", required: true, group: "اطلاعات اصلی" },
      { key: "country", label: "کشور صادرکننده", type: "select", options: COUNTRIES, other: true, group: "اطلاعات اصلی" },
      { key: "nationalCode", label: "کد ملی (در صورت نیاز)", placeholder: "کد ملی ده‌رقمی", type: "nationalCode", group: "اطلاعات اصلی" },
      { key: "issuePlace", label: "محل صدور", placeholder: "مثلاً: تهران - پلیس مهاجرت و گذرنامه", group: "اطلاعات اصلی" },
    ],
  },
  {
    id: "visa",
    label: "ویزا / اقامت",
    emoji: "🛃",
    fields: [
      { key: "country", label: "کشور مقصد", type: "select", options: COUNTRIES, required: true, other: true, group: "اطلاعات اصلی" },
      { key: "visaType", label: "نوع ویزا", type: "select", options: ["توریستی", "زیارتی", "تحصیلی / دانشجویی", "کاری / تجاری", "درمانی", "ترانزیت", "اقامت / مجوز"], other: true, group: "اطلاعات اصلی" },
      { key: "visaNo", label: "شماره / کد ویزا", placeholder: "شمارهٔ روی برچسب ویزا", type: "latin", group: "اطلاعات اصلی" },
      { key: "entries", label: "تعداد ورود", type: "select", options: ["یک‌بار ورود (Single)", "دو بار ورود (Double)", "چند بار ورود (Multiple)"], group: "اطلاعات اصلی" },
    ],
  },
  {
    id: "marriage-certificate",
    label: "سند ازدواج",
    emoji: "💍",
    fields: [
      { key: "number", label: "شماره سند ازدواج", placeholder: "شمارهٔ سند / دفتر", required: true, dir: "ltr", group: "اطلاعات اصلی" },
      { key: "spouseName", label: "نام و نام خانوادگی همسر", placeholder: "نام همسر", required: true, group: "اطلاعات اصلی" },
      { key: "spouseNationalCode", label: "کد ملی همسر", placeholder: "۱۰ رقم", type: "nationalCode", group: "اطلاعات اصلی" },
      { key: "issuePlace", label: "دفترخانه / محل ثبت", placeholder: "شماره دفترخانه و شهر", group: "اطلاعات اصلی" },
    ],
  },
  {
    id: "health-insurance",
    label: "بیمه درمانی / تکمیلی",
    emoji: "🏥",
    fields: [
      { key: "insurer", label: "شرکت بیمه / سازمان بیمه‌گر", type: "select", options: IRAN_INSURERS, required: true, other: true, group: "اطلاعات اصلی" },
      { key: "policyNo", label: "شماره بیمه‌نامه / دفترچه", placeholder: "شمارهٔ بیمه‌نامه یا کد بیمه‌شده", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "insuredPerson", label: "بیمه‌شدهٔ اصلی", placeholder: "نام و نام خانوادگی", group: "اطلاعات اصلی" },
      { key: "plan", label: "طرح / سطح پوشش", type: "select", options: ["بیمه پایه (تأمین اجتماعی / خدمات درمانی / سلامت)", "تکمیلی - طرح برنزی", "تکمیلی - طرح نقره‌ای", "تکمیلی - طرح طلایی", "سایر"], other: true, group: "اطلاعات اصلی" },
      { key: "coverage", label: "پوشش‌های اصلی", type: "chips", options: ["بستری و جراحی", "ویزیت و دارو", "دندان‌پزشکی", "آزمایش و تصویربرداری", "زایمان", "عینک", "آمبولانس"], group: "جزئیات تکمیلی" },
    ],
  },
  {
    id: "medical-record",
    label: "مدرک پزشکی",
    emoji: "🩺",
    fields: [
      { key: "patientName", label: "نام بیمار / مراجعه‌کننده", placeholder: "نام و نام خانوادگی", group: "اطلاعات اصلی" },
      { key: "doctor", label: "پزشک معالج / مرکز درمانی", placeholder: "نام پزشک، بیمارستان یا کلینیک", group: "اطلاعات اصلی" },
      { key: "recordNo", label: "شماره پرونده / پذیرش", placeholder: "شمارهٔ پروندهٔ پزشکی", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "diagnosis", label: "تشخیص / عنوان مدرک", type: "textarea", placeholder: "خلاصهٔ تشخیص، نسخه یا نتیجهٔ آزمایش…", group: "جزئیات تکمیلی" },
    ],
  },
  {
    id: "other",
    label: "سایر اسناد",
    emoji: "🗂️",
    fields: [
      { key: "number", label: "شماره یا کد سند", placeholder: "شماره، کد یا مرجع سند", dir: "ltr", group: "اطلاعات اصلی" },
      { key: "issuePlace", label: "مرجع / محل صدور", placeholder: "سازمان یا محل صدور", group: "اطلاعات اصلی" },
    ],
  },
];

export const getPersonalDocumentType = (kind: PersonalDocumentKind): PersonalDocumentType =>
  PERSONAL_DOCUMENT_TYPES.find((type) => type.id === kind) ?? PERSONAL_DOCUMENT_TYPES[PERSONAL_DOCUMENT_TYPES.length - 1];

export const personalDocumentReminderTitle = (title: string) => `${title} · انقضا`;

/** برچسب تاریخ صدور متناسب با نوع سند (مثلاً برای مدرک پزشکی: تاریخ ویزیت / صدور) */
export const docIssueDateLabel = (kind: PersonalDocumentKind) =>
  kind === "medical-record" ? "تاریخ ویزیت / صدور مدرک (اختیاری)" : kind === "marriage-certificate" ? "تاریخ عقد / ثبت (اختیاری)" : "تاریخ صدور (اختیاری)";

/** برچسب تاریخ انقضای متناسب با نوع سند */
export const docExpiryDateLabel = (kind: PersonalDocumentKind) =>
  kind === "national-card"
    ? "تاریخ انقضای کارت ملی (اختیاری)"
    : kind === "passport"
      ? "تاریخ انقضای گذرنامه (اختیاری)"
      : kind === "visa"
        ? "تاریخ انقضای ویزا / اقامت (اختیاری)"
        : kind === "health-insurance"
          ? "تاریخ پایان اعتبار بیمه (اختیاری)"
          : "تاریخ انقضا (اختیاری)";

/** نگاشت کلیدهای قدیمی اسناد و حفظ کلیدهای ناشناختهٔ دارای مقدار */
export function hydratePersonalDocument(doc?: PersonalDocument | null): {
  fields: Record<string, string>;
  issueDate?: string;
  extraLegacy: { key: string; label: string; value: string }[];
} {
  if (!doc) return { fields: {}, extraLegacy: [] };
  const type = getPersonalDocumentType(doc.kind);
  const known = new Set<string>();
  for (const f of type.fields) {
    known.add(f.key);
    if (f.other) known.add(`${f.key}Other`);
  }
  const fields: Record<string, string> = {};
  const consumed = new Set<string>();
  let issueDate = doc.issueDate;

  for (const [k, raw] of Object.entries(doc.fields ?? {})) {
    const val = (raw ?? "").toString().trim();
    if (!val) continue;
    // نگاشت تاریخ ویزیت قبلی مدرک پزشکی به فیلد اصلی issueDate
    if (doc.kind === "medical-record" && k === "visitDate" && !issueDate) {
      issueDate = val;
      consumed.add(k);
      continue;
    }
    const field = type.fields.find((f) => f.key === k);
    if (field && field.type === "select" && field.other && field.options && !field.options.includes(val)) {
      fields[k] = "سایر";
      if (!doc.fields[`${k}Other`]) fields[`${k}Other`] = val;
      consumed.add(k);
      continue;
    }
    if (known.has(k)) {
      fields[k] = val;
      consumed.add(k);
    }
  }
  const extraLegacy: { key: string; label: string; value: string }[] = [];
  for (const [k, raw] of Object.entries(doc.fields ?? {})) {
    if (consumed.has(k)) continue;
    const val = (raw ?? "").toString().trim();
    if (!val) continue;
    extraLegacy.push({ key: k, label: k === "visitDate" ? "تاریخ ویزیت (ثبت قبلی)" : k, value: val });
  }
  return { fields, issueDate, extraLegacy };
}
