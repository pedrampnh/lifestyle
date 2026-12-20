export type PersonalDocumentKind = "birth-certificate" | "national-card" | "passport" | "marriage-certificate" | "other";

export type PersonalDocumentField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "date";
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

export const PERSONAL_DOCUMENT_TYPES: PersonalDocumentType[] = [
  {
    id: "birth-certificate",
    label: "شناسنامه",
    emoji: "📖",
    fields: [
      { key: "number", label: "شماره شناسنامه", placeholder: "شماره شناسنامه" },
      { key: "nationalCode", label: "کد ملی", placeholder: "کد ملی ده‌رقمی" },
      { key: "birthDate", label: "تاریخ تولد", type: "date" },
      { key: "issuePlace", label: "محل صدور", placeholder: "شهر یا محل صدور" },
    ],
  },
  {
    id: "national-card",
    label: "کارت ملی",
    emoji: "🪪",
    fields: [
      { key: "nationalCode", label: "کد ملی", placeholder: "کد ملی ده‌رقمی" },
      { key: "serial", label: "شماره سریال کارت", placeholder: "سریال پشت کارت" },
      { key: "issuePlace", label: "محل صدور", placeholder: "محل صدور کارت" },
    ],
  },
  {
    id: "passport",
    label: "گذرنامه",
    emoji: "🛂",
    fields: [
      { key: "number", label: "شماره گذرنامه", placeholder: "شماره گذرنامه" },
      { key: "nationalCode", label: "کد ملی", placeholder: "کد ملی ده‌رقمی" },
      { key: "issuePlace", label: "محل صدور", placeholder: "محل صدور گذرنامه" },
    ],
  },
  {
    id: "marriage-certificate",
    label: "سند ازدواج",
    emoji: "💍",
    fields: [
      { key: "number", label: "شماره سند ازدواج", placeholder: "شماره سند" },
      { key: "spouseName", label: "نام همسر", placeholder: "نام و نام خانوادگی" },
      { key: "issuePlace", label: "محل ثبت", placeholder: "دفترخانه یا شهر" },
    ],
  },
  {
    id: "other",
    label: "سایر اسناد",
    emoji: "🗂️",
    fields: [
      { key: "number", label: "شماره یا کد سند", placeholder: "شماره، کد یا مرجع سند" },
      { key: "issuePlace", label: "محل صدور", placeholder: "مرجع یا محل صدور" },
    ],
  },
];

export const getPersonalDocumentType = (kind: PersonalDocumentKind): PersonalDocumentType =>
  PERSONAL_DOCUMENT_TYPES.find((type) => type.id === kind) ?? PERSONAL_DOCUMENT_TYPES[PERSONAL_DOCUMENT_TYPES.length - 1];

export const personalDocumentReminderTitle = (title: string) => `${title} · انقضا`;
