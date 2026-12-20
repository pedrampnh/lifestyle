/* منطق گاراژ: سازنده‌ها و رنگ‌ها، نرمال‌سازی فارسی‌به‌انگلیسی، ساخت عکس AI و جستجوی عکس واقعی */
import type { Vehicle } from "./store";

export const OTHER = "__other";

/* نام فارسی برای نمایش، نام انگلیسی برای ساخت عکس */
export const BRANDS: { fa: string; en: string }[] = [
  { fa: "پژو", en: "Peugeot" },
  { fa: "سمند", en: "Iran Khodro Samand" },
  { fa: "پراید", en: "Saipa Pride" },
  { fa: "تیبا", en: "Saipa Tiba" },
  { fa: "رانا", en: "Iran Khodro Runa" },
  { fa: "سایپا", en: "Saipa" },
  { fa: "ایران خودرو", en: "Iran Khodro" },
  { fa: "ام‌وی‌ام", en: "MVM" },
  { fa: "تویوتا", en: "Toyota" },
  { fa: "هیوندای", en: "Hyundai" },
  { fa: "کیا", en: "Kia" },
  { fa: "نیسان", en: "Nissan" },
  { fa: "هوندا", en: "Honda" },
  { fa: "مزدا", en: "Mazda" },
  { fa: "رنو", en: "Renault" },
  { fa: "فولکس‌واگن", en: "Volkswagen" },
  { fa: "بی‌ام‌و", en: "BMW" },
  { fa: "مرسدس بنز", en: "Mercedes-Benz" },
  { fa: "فورد", en: "Ford" },
  { fa: "شورلت", en: "Chevrolet" },
  { fa: "لکسوس", en: "Lexus" },
  { fa: "ولوو", en: "Volvo" },
  { fa: "چری", en: "Chery" },
  { fa: "جک", en: "JAC" },
  { fa: "لیفان", en: "Lifan" },
  { fa: "هایما", en: "Haima" },
  { fa: "چانگان", en: "Changan" },
  { fa: "فونیکس", en: "Fownix" },
  { fa: "فردا", en: "Farda" },
  { fa: "میتسوبیشی", en: "Mitsubishi" },
  { fa: "سوزوکی", en: "Suzuki" },
  { fa: "اشکودا", en: "Skoda" },
  { fa: "پورشه", en: "Porsche" },
  { fa: "ام‌جی", en: "MG" },
];

/* پیشنهاد مدل برای هر سازنده (فارسی، مثل چیزی که کاربر می‌نویسد) */
const BASE_MODEL_SUGGESTIONS: Record<string, string[]> = {
  پژو: ["206", "207", "405", "پارس", "2008", "301"],
  سمند: ["LX", "SE", "سورن", "سورن پلاس"],
  پراید: ["111", "131", "132", "151"],
  تیبا: ["تیبا", "تیبا 2", "ساینا", "ساینا S"],
  رانا: ["رانا", "رانا پلاس"],
  سایپا: ["پراید 131", "تیبا", "ساینا", "کوییک", "شاهین", "اطلس", "آریا", "سهند"],
  "ایران خودرو": ["سمند LX", "سورن پلاس", "دنا", "دنا پلاس", "تارا", "ریرا", "هایما S5", "هایما S7"],
  "ام‌وی‌ام": ["110", "315", "X22", "X33", "X55"],
  تویوتا: ["کرولا", "کمری", "C-HR", "RAV4", "لندکروزر", "هایلوکس"],
  هیوندای: ["اکسنت", "النترا", "توسان", "سانتافه", "سوناتا"],
  کیا: ["ریو", "سراتو", "اپتیما", "اسپورتیج"],
  نیسان: ["سنی", "تییدا", "قشقایی", "ایکس‌تریل", "جوک"],
  هوندا: ["سیویک", "آکورد", "CR-V"],
  مزدا: ["3", "6", "CX-5"],
  رنو: ["تندر 90", "ساندرو", "ساندرو استپ‌وی", "داستر", "کپچر", "مگانه", "کولیوس"],
  "فولکس‌واگن": ["پولو", "گلف", "پاسات", "تیگوان"],
  "بی‌ام‌و": ["320i", "530i", "X1", "X3"],
  "مرسدس بنز": ["C200", "E200", "GLC"],
  فورد: ["فوکوس", "موستانگ", "اکسپلورر"],
  شورلت: ["آویو", "کروز", "ترایل‌بلیزر"],
  لکسوس: ["ES", "RX", "NX"],
  ولوو: ["S60", "S90", "XC60", "XC90"],
  چری: ["آریزو 5", "آریزو 6", "تیگو 5", "تیگو 7"],
  جک: ["J5", "S3", "S5"],
  لیفان: ["520", "620", "X50", "X60"],
  هایما: ["S5", "S7", "7X"],
  چانگان: ["CS35", "CS55", "CS75"],
  فونیکس: ["Tiggo 7 Pro", "Tiggo 8 Pro", "FX"],
  فردا: ["SX5", "T5"],
  میتسوبیشی: ["لنسر", "ASX", "اوتلندر", "پاجرو"],
  سوزوکی: ["سوئیفت", "ویتارا", "جیمنی"],
  اشکودا: ["فابیا", "اکتاویا", "کودیاک"],
  پورشه: ["911", "Cayenne", "Macan", "Panamera"],
  "ام‌جی": ["3", "6", "ZS", "HS"],
};

/* مدل‌های بیشتر برای هر سازنده؛ کلیدها با نرمال‌سازی (حذف نیم‌فاصله و فاصله) به سازندهٔ پایه وصل می‌شوند */
const EXTRA_MODEL_SUGGESTIONS: Record<string, string[]> = {
  پژو: ["206 تیپ ۲", "206 تیپ ۵", "207i", "207 اتوماتیک", "405 GLX", "پارس ELX", "پارس XU7", "پارس سال", "پژو 2008", "پژو 3008", "پژو 5008", "پژو 301", "پژو 307", "پژو 308", "پژو RD", "پژو 405 SLX"],
  سمند: ["EF7", "SE EF7", "سورن ELX", "سورن پرمیوم", "سمند X7", "سمند ملی", "LX EF7 دوگانه‌سوز"],
  پراید: ["111 SE", "131 SE", "132 SE", "151 SE", "پراید صبا", "پراید وانت", "پراید GT"],
  تیبا: ["تیبا 1", "تیبا هاچ‌بک", "تیبا صندوق‌دار", "تیبا ریسترو", "ساینا EX", "ساینا ELX"],
  رانا: ["رانا LX", "رانا دوگانه‌سوز", "رانا اتوماتیک", "رانا پلاس دنده‌ای"],
  سایپا: ["کوییک R", "کوییک S", "شاهین S", "شاهین J", "اطلس S", "ساینا S", "ساینا EX", "سهند 2", "پراید 111", "پراید 132", "تیبا 2 هاچ‌بک"],
  "ایران خودرو": ["دنا توربو", "دنا پلاس توربو", "دنا پلاس اتوماتیک", "سورن پلاس توربو", "تارا پلاس", "ریرا پلاس", "سمند ملی"],
  "ام‌وی‌ام": ["110 پلاس", "315 پلاس", "530", "550", "X22 پلاس", "X33 پلاس", "X33 کراس", "X44", "X55 پلاس", "MVM 360"],
  تویوتا: ["یاریس", "کرولا کراس", "کرولا هیبرید", "کمری هیبرید", "آوانزا", "پریوس", "فورتونر", "پرادو", "هایلندر", "سیینا", "GR86", "ورزو", "اینوا"],
  هیوندای: ["i10", "i20", "i30", "ولستر", "کرتا", "گرند i10", "ساتا", "آیونیک 5", "کونا", "پالیساد", "گرند ایلنترا", "ایلنترا"],
  کیا: ["پیکانتو", "سورنتو", "سول", "کارنیوال", "نیرو", "K3", "K5", "استینگر", "سلتوس", "EV6", "سراتو هیبرید"],
  نیسان: ["تیانا", "ماکسیما", "التیما", "پاترول", "ناوارا", "مارچ", "کیکس", "سنترا", "نوت"],
  هوندا: ["جاز", "HR-V", "فیت", "پایلوت", "اودیسی", "سیویک هیبرید", "CR-V هیبرید", "اکورد هیبرید"],
  مزدا: ["2", "3 هاچ‌بک", "3 سدان", "6 سدان", "CX-3", "CX-30", "CX-9", "CX-50", "MX-5"],
  رنو: ["تندر 90 اتومات", "تلیسمان", "کلیو", "ساندرو R", "لاگونا", "سیمبل", "کوئید", "کپچر هیبرید", "داستر پلاس", "آرکانا", "زوئه", "تراکر"],
  "فولکس‌واگن": ["جتا", "تیگوان X", "آرتئون", "تورن", "امیو", "T-Roc", "ID.3", "ID.4", "گلف GTI", "پاسات CC", "کراس پولو"],
  "بی‌ام‌و": ["316i", "318i", "520i", "523i", "730i", "X2", "X4", "X5", "X6", "M3", "M5", "iX3", "Z4"],
  "مرسدس بنز": ["A200", "C180", "C300", "E260", "E300", "S500", "GLA 200", "GLB", "GLE 450", "CLA 200", "G63 AMG", "EQE"],
  فورد: ["فیوژن", "فیستا", "اکو اسپرت", "رنجر", "F-150", "کوگا", "ایج", "تورنیو کانکت"],
  شورلت: ["اپیکا", "کاپیتیوا", "ولت", "کامارو", "اسپارک", "امپالا", "ترکس", "اکوئینوکس", "بولت"],
  لکسوس: ["IS", "LS", "LX", "GX", "UX", "RX 350", "ES 250", "LC", "RZ"],
  ولوو: ["V40", "V60", "V90", "XC40", "XC90 T8", "C40 Recharge", "S60 T5", "S90 Recharge"],
  چری: ["آریزو 8", "تیگو 4", "تیگو 7 Pro", "تیگو 8", "تیگو 9", "QQ", "E5", "Omoda 5"],
  جک: ["J4", "J7", "S2", "S4", "S7", "T6", "T8"],
  لیفان: ["X70", "X50 پلاس", "520 پلاس", "630", "Myway"],
  هایما: ["8S", "S3", "T5", "T7", "7 Plus"],
  چانگان: ["CS35 Plus", "CS75 Plus", "UNI-T", "UNI-K", "Alsvin", "Eado", "Hunter"],
  فونیکس: ["Tiggo 4 Pro", "Tiggo 7", "Tiggo 8", "Tiggo 9"],
  فردا: ["SX5 پلاس", "T5 پلاس"],
  میتسوبیشی: ["Pajero Sport", "Outlander Sport", "Xpander", "Mirage", "L200", "Eclipse Cross"],
  سوزوکی: ["Alto", "Baleno", "S-Cross", "Ertiga", "Jimny Sierra", "Celerio", "Dzire"],
  اشکودا: ["Scala", "Kamiq", "Superb", "Karoq", "Enyaq", "Fabia RS", "Octavia RS"],
  پورشه: ["718 Cayman", "718 Boxster", "Taycan", "Cayenne Coupe", "Macan Electric", "Panamera 4S", "911 Turbo S", "GT3"],
  "ام‌جی": ["MG4", "MG5", "MG7", "ZS EV", "HS PHEV", "RX5", "RX8"],
};

const normBrandKey = (s: string) => s.replace(/[\u200c\s]/g, "");

export const MODEL_SUGGESTIONS: Record<string, string[]> = (() => {
  const out: Record<string, string[]> = {};
  for (const [brand, list] of Object.entries(BASE_MODEL_SUGGESTIONS)) out[brand] = [...list];
  for (const [brand, list] of Object.entries(EXTRA_MODEL_SUGGESTIONS)) {
    const target = Object.keys(out).find((b) => normBrandKey(b) === normBrandKey(brand)) ?? brand;
    out[target] = Array.from(new Set([...(out[target] ?? []), ...list]));
  }
  return out;
})();

export const COLORS: { fa: string; en: string; hex: string }[] = [
  { fa: "سفید", en: "white", hex: "#f4f4f6" },
  { fa: "مشکی", en: "black", hex: "#1b1c22" },
  { fa: "نقره‌ای", en: "silver", hex: "#c3c7cf" },
  { fa: "خاکستری", en: "gray", hex: "#7b808c" },
  { fa: "قرمز", en: "red", hex: "#d62839" },
  { fa: "آبی", en: "blue", hex: "#2563eb" },
  { fa: "سبز", en: "green", hex: "#15803d" },
  { fa: "زرد", en: "yellow", hex: "#facc15" },
  { fa: "نارنجی", en: "orange", hex: "#f97316" },
  { fa: "قهوه‌ای", en: "brown", hex: "#7c4a2d" },
  { fa: "طلایی", en: "gold", hex: "#d4a017" },
  { fa: "بنفش", en: "purple", hex: "#7e22ce" },
];

export const FUELS = ["بنزین", "گازوئیل", "دوگانه‌سوز", "هیبرید", "برقی"];

export const toLatinDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const normalizeFa = (s: string) =>
  toLatinDigits(s).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‌/g, " ").replace(/\s+/g, " ").trim();

export function colorOf(label?: string) {
  return COLORS.find((c) => c.fa === label);
}
export function colorHex(label?: string) {
  return colorOf(label)?.hex ?? "#8a8cff";
}

export function vehicleTitle(v: Pick<Vehicle, "name" | "brand" | "model">) {
  return v.name || [v.brand, v.model].filter(Boolean).join(" ") || "خودروی من";
}

/* ---------- فارسی‌به‌انگلیسی ---------- */

const FA_BRAND_EN: Record<string, string> = {
  پژو: "Peugeot",
  "ایران خودرو": "Iran Khodro",
  ایرانخودرو: "Iran Khodro",
  سایپا: "Saipa",
  سمند: "Iran Khodro Samand",
  پراید: "Saipa Pride",
  تیبا: "Saipa Tiba",
  رانا: "Iran Khodro Runa",
  "ام وی ام": "MVM",
  چری: "Chery",
  جک: "JAC",
  لیفان: "Lifan",
  هایما: "Haima",
  چانگان: "Changan",
  فونیکس: "Fownix",
  فردا: "Farda",
  تویوتا: "Toyota",
  هیوندای: "Hyundai",
  کیا: "Kia",
  نیسان: "Nissan",
  هوندا: "Honda",
  مزدا: "Mazda",
  رنو: "Renault",
  "فولکس واگن": "Volkswagen",
  فولکس: "Volkswagen",
  "بی ام و": "BMW",
  مرسدس: "Mercedes-Benz",
  بنز: "Mercedes-Benz",
  فورد: "Ford",
  شورلت: "Chevrolet",
  لکسوس: "Lexus",
  ولوو: "Volvo",
  میتسوبیشی: "Mitsubishi",
  سوزوکی: "Suzuki",
  اشکودا: "Skoda",
  اسکودا: "Skoda",
  پورشه: "Porsche",
  فراری: "Ferrari",
  لامبورگینی: "Lamborghini",
  مازراتی: "Maserati",
  "ام جی": "MG",
  هاوال: "Haval",
  "گریت وال": "Great Wall",
  بستیون: "Bestune",
  دیگنیتی: "Dignity",
  فیدلیتی: "Fidelity",
  لاماری: "Lamari",
  دایون: "Dayun",
  زوتی: "Zotye",
  بایک: "BAIC",
  دانگفنگ: "Dongfeng",
  فاو: "FAW",
};

/** سازنده را به انگلیسی تمیز برمی‌گرداند؛ اگر نشناخت رشتهٔ خالی (نه فارسی). */
export function brandToEnglish(brandFa?: string, brandEn?: string): string {
  const rawEn = (brandEn ?? "").trim();
  if (rawEn && !/[\u0600-\u06FF]/.test(rawEn)) return rawEn.replace(/\s+/g, " ");
  const key = normalizeFa(brandFa ?? "").toLowerCase();
  if (!key) return "";
  const hit = BRANDS.find((b) => normalizeFa(b.fa).toLowerCase() === key);
  if (hit) return hit.en;
  if (FA_BRAND_EN[key]) return FA_BRAND_EN[key];
  const rawKey = normalizeFa(rawEn).toLowerCase();
  if (FA_BRAND_EN[rawKey]) return FA_BRAND_EN[rawKey];
  return "";
}

/* جایگزینی عبارت‌های چندکلمه‌ای قبل از توکن‌بندی (متن با نیم‌فاصله‌به‌فاصله نرمال شده) */
const MODEL_PHRASES: [RegExp, string][] = [
  [/لند\s*کروز(?:ر)?/g, "Land Cruiser"],
  [/ترایل\s*بلیزر/g, "Trailblazer"],
  [/ایکس\s*تریل/g, "X-Trail"],
  [/سی\s*اچ\s*آر/g, "C-HR"],
  [/جی\s*تی\s*آی/g, "GTi"],
  [/جی\s*تی/g, "GT"],
  [/بی\s*ام\s*و/g, "BMW"],
  [/ساندرو\s*استپ\s*وی/g, "Sandero Stepway"],
  [/تندر\s*90/g, "Tondar 90"],
  [/ال\s*90/g, "Tondar 90"],
  [/\bL\s*[-]?90\b/gi, "Tondar 90"],
  [/ایکس\s*(\d+)/gi, "X$1"],
  [/سری\s*(\d+)/g, "$1"],
  [/اس\s*(\d+)/g, "S$1"],
  [/تیپ\s*\d*/g, ""],
  [/تایپ\s*\d*/g, ""],
  [/type\s*\d*/gi, ""],
  [/tip\s*\d*/gi, ""],
  [/صندوق\s*دار/g, ""],
  [/هاچ\s*بک/g, ""],
  [/شاسی\s*بلند/g, ""],
  [/کراس\s*اور/g, ""],
  [/دو\s*گانه(?:\s*سوز)?/g, ""],
  [/فیس\s*لیفت/g, "facelift"],
  [/فول(?:\s*آپشن)?/g, ""],
  [/نیمه\s*فول/g, ""],
  [/آپشن/g, ""],
  [/دنده(?:\s*دستی)?/g, ""],
  [/اتومات(یک)?/g, ""],
  [/گیربکس/g, ""],
  [/بنزینی/g, ""],
  [/دیزلی|گازوئیلی/g, ""],
  [/برقی/g, ""],
  [/هیبریدی|هیبرید/g, ""],
  [/اسپرت/g, ""],
  [/اسپورت/g, ""],
  [/لوکس|لاکچری/g, ""],
  [/جدید|قدیمی|قدیم|کارکرده|تمیز|سالم/g, ""],
  [/ساده|معمولی/g, ""],
  [/مدل/g, ""],
  [/نوع|نسخه|کلاس|نسل/g, ""],
  [/خودرو|ماشین/g, ""],
];

/* توکن تکی فارسی‌به‌انگلیسی؛ مقدار "" یعنی کلمهٔ زائد و حذف شود */
const TOKEN_MAP: Record<string, string> = {
  دنا: "Dena",
  سورن: "Soren",
  سمند: "Samand",
  رانا: "Runna",
  تارا: "Tara",
  ریرا: "Rira",
  هایما: "Haima",
  پراید: "Pride",
  تیبا: "Tiba",
  ساینا: "Saina",
  کوییک: "Quick",
  کوئیک: "Quick",
  کویک: "Quick",
  شاهین: "Shahin",
  آریا: "Aria",
  اطلس: "Atlas",
  سهند: "Sahand",
  چانگان: "Changan",
  جک: "JAC",
  لیفان: "Lifan",
  چری: "Chery",
  فونیکس: "Fownix",
  دیگنیتی: "Dignity",
  فیدلیتی: "Fidelity",
  لاماری: "Lamari",
  تیگو: "Tiggo",
  آریزو: "Arrizo",
  پارس: "Pars",
  پیکان: "Paykan",
  آردی: "RD",
  اردی: "RD",
  روا: "Roa",
  روآ: "Roa",
  وانت: "Pickup",
  تندر: "Tondar",
  ساندرو: "Sandero",
  استپوی: "Stepway",
  مگانه: "Megane",
  کپچر: "Captur",
  داستر: "Duster",
  کولیوس: "Koleos",
  کرولا: "Corolla",
  کمری: "Camry",
  هایلوکس: "Hilux",
  النترا: "Elantra",
  اکسنت: "Accent",
  توسان: "Tucson",
  سانتافه: "Santa Fe",
  سوناتا: "Sonata",
  اپتیما: "Optima",
  اسپورتیج: "Sportage",
  سراتو: "Cerato",
  ریو: "Rio",
  سیویک: "Civic",
  آکورد: "Accord",
  پاسات: "Passat",
  گلف: "Golf",
  پولو: "Polo",
  تیگوان: "Tiguan",
  اکتاویا: "Octavia",
  فابیا: "Fabia",
  کودیاک: "Kodiaq",
  لنسر: "Lancer",
  اوتلندر: "Outlander",
  پاجرو: "Pajero",
  ویتارا: "Vitara",
  سوئیفت: "Swift",
  جیمنی: "Jimny",
  فوکوس: "Focus",
  موستانگ: "Mustang",
  اکسپلورر: "Explorer",
  آویو: "Aveo",
  کروز: "Cruze",
  مزدا: "Mazda",
  هوندا: "Honda",
  تویوتا: "Toyota",
  هیوندای: "Hyundai",
  کیا: "Kia",
  نیسان: "Nissan",
  رنو: "Renault",
  پژو: "Peugeot",
  میتسوبیشی: "Mitsubishi",
  سوزوکی: "Suzuki",
  اشکودا: "Skoda",
  پورشه: "Porsche",
  فراری: "Ferrari",
  لامبورگینی: "Lamborghini",
  مازراتی: "Maserati",
  بنز: "Mercedes-Benz",
  مرسدس: "Mercedes-Benz",
  فورد: "Ford",
  شورلت: "Chevrolet",
  لکسوس: "Lexus",
  ولوو: "Volvo",
  سنی: "Sunny",
  تییدا: "Tiida",
  قشقایی: "Qashqai",
  جوک: "Juke",
  فردا: "Farda",
  اس: "S",
  ایکس: "X",
  پلاس: "Plus",
  پرو: "Pro",
  مکس: "Max",
  توربو: "Turbo",
  کراس: "Cross",
  فیسلیفت: "facelift",
};

const normLatinTok = (t: string) => {
  if (/[A-Z]/.test(t.slice(1))) return t; // از قبل درست نوشته شده (GTi، C-HR، X-Trail)
  if (/^\d+$/.test(t)) return t;
  if (/^[a-z]{1,3}\d+$/i.test(t) || /^[a-z]{1,3}$/i.test(t)) return t.toUpperCase(); // X22، S5، LX، GT
  if (/\d/.test(t)) return t.toUpperCase();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
};

/** مدل فارسی/ترکیبی را به انگلیسی تمیز تبدیل می‌کند؛ کلمات ناشناختهٔ فارسی حذف می‌شوند. */
export function modelToEnglish(modelFa?: string): string {
  if (!modelFa) return "";
  let s = toLatinDigits(modelFa).replace(/‌/g, " ");
  s = s.replace(/[_\-–—/\\|.,;:()«»"'!.?]/g, " ");
  for (const [re, en] of MODEL_PHRASES) s = s.replace(re, ` ${en} `);
  const tokens = s.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const raw of tokens) {
    if (/^[A-Za-z0-9][A-Za-z0-9.+]*$/.test(raw)) {
      if (/^(type|tip|trim|model|edition|new|old)$/i.test(raw)) continue;
      out.push(normLatinTok(raw));
      continue;
    }
    const key = normalizeFa(raw).replace(/\s/g, "");
    if (!key) continue;
    const mapped = TOKEN_MAP[key];
    if (mapped === undefined) continue; // کلمهٔ فارسی ناشناخته به AI فرستاده نمی‌شود
    if (mapped === "") continue;
    for (const w of mapped.split(" ")) out.push(w);
  }
  // ترکیب "X 22" به "X22" و "S 5" به "S5"
  const combined: string[] = [];
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    const nxt = out[i + 1];
    if (/^[XS]$/i.test(cur) && nxt && /^\d+[A-Za-z]*$/.test(nxt)) {
      combined.push((cur + nxt).toUpperCase());
      i++;
      continue;
    }
    combined.push(cur);
  }
  // حذف رقم تریم بعد از مدل سه‌رقمی ("206 5" همان 206 است؛ ولی "Tiba 2" می‌ماند)
  const filtered = combined.filter((t, i) => {
    if (!/^[1-8]$/.test(t) || i === 0) return true;
    return !/^\d{3}$/.test(combined[i - 1]);
  });
  return filtered.join(" ").replace(/\s+/g, " ").trim().slice(0, 60);
}

const CUSTOM_COLOR_HINTS: [RegExp, string][] = [
  [/زیتونی/, "olive green"],
  [/سرمه/, "dark navy blue"],
  [/نوک\s*مدادی|مدادی/, "dark gray"],
  [/دلفینی/, "dolphin gray"],
  [/طوسی/, "gray"],
  [/فیروزه/, "turquoise"],
  [/زرشکی|آلبالویی|گیلاسی/, "dark red"],
  [/بادمجانی/, "dark purple"],
  [/شامپاینی|کرم|بژ/, "champagne beige"],
  [/موکا|نسکافه/, "mocha brown"],
  [/سفید/, "white"],
  [/مشکی|سیاه/, "black"],
  [/نقره/, "silver"],
  [/خاکستری/, "gray"],
  [/قرمز/, "red"],
  [/آبی/, "blue"],
  [/سبز/, "green"],
  [/زرد/, "yellow"],
  [/نارنجی/, "orange"],
  [/قهوه/, "brown"],
  [/طلایی/, "gold"],
  [/بنفش/, "purple"],
  [/white|black|silver|gray|grey|red|blue|green|yellow|orange|brown|gold|beige|purple/i, ""],
];

export function colorToEnglish(colorFa?: string): string {
  if (!colorFa) return "silver";
  const known = colorOf(colorFa)?.en;
  if (known) return known;
  const s = normalizeFa(colorFa);
  for (const [re, en] of CUSTOM_COLOR_HINTS) {
    if (re.test(s)) return en || s;
  }
  // اگر لاتین است همان را بفرست، وگرنه نقره‌ای (رایج‌ترین رنگ ایران)
  return /[\u0600-\u06FF]/.test(colorFa) ? "silver" : colorFa.trim().slice(0, 24) || "silver";
}

/** سال شمسی/میلادی را به سال میلادی چهاررقمی تبدیل می‌کند؛ اگر نامعتبر بود خالی. */
export function yearToGregorian(yearFa?: string): string {
  const digits = toLatinDigits(yearFa ?? "").replace(/[^\d]/g, "");
  if (/^\d{4}$/.test(digits)) {
    const y = Number(digits);
    if (y >= 1300 && y <= 1500) return String(y + 621); // شمسی به میلادی
    if (y >= 1970 && y <= 2035) return digits;
    return "";
  }
  if (/^\d{2}$/.test(digits)) {
    const n = Number(digits);
    const jalali = n < 40 ? 1400 + n : 1300 + n;
    return String(jalali + 621);
  }
  return "";
}

/* ---------- شناخت مدل‌های ایرانی ---------- */

type CarProfile = { id: string; keys: string[]; brands?: string[]; body: string; similar?: string; cues?: string; fa: string };

const PROFILES: CarProfile[] = [
  { id: "paykan", keys: ["paykan", "peykan"], body: "1960s British Hillman Hunter–based four-door sedan with a very boxy body, round headlights, chrome bumpers and tall thin window pillars", similar: "same unmistakable shape as an IKCO Paykan / Hillman Hunter", fa: "سدان قدیمی جعبه‌ای" },
  { id: "rd-roa", keys: ["rd", "roa", "rua"], brands: ["paykan", "peykan", "iran khodro", "ikco"], body: "Paykan-based sedan with the same boxy 1960s Paykan body and a slightly updated front", fa: "سدان قدیمی جعبه‌ای" },
  { id: "pride-151", keys: ["151"], brands: ["pride", "saipa"], body: "tiny single-cab pickup truck based on the Pride, with a small open load bed", fa: "وانت کوچک" },
  { id: "pride-111", keys: ["111"], brands: ["pride", "saipa"], body: "tiny five-door hatchback with a very short rear, tall narrow 1980s economy proportions", fa: "هاچ‌بک خیلی کوچک" },
  { id: "pride-131", keys: ["131"], brands: ["pride", "saipa"], body: "tiny four-door notchback sedan with a very short trunk, tall narrow 1980s economy proportions", fa: "سدان خیلی کوچک" },
  { id: "pride-132", keys: ["132"], brands: ["pride", "saipa"], body: "tiny five-door liftback with a sloped rear hatch, tall narrow 1980s economy proportions", fa: "لیفت‌بک خیلی کوچک" },
  { id: "pride", keys: ["pride"], body: "tiny late-1980s subcompact car with a narrow tall body and very small 13-inch wheels, basic honest economy design", similar: "same class and shape as a Kia Pride / Ford Festiva / Mazda 121", fa: "خودروی خیلی کوچک اقتصادی" },
  { id: "tiba-2", keys: ["tiba 2"], body: "small Iranian five-door hatchback, tall narrow budget body with a short rear", fa: "هاچ‌بک کوچک" },
  { id: "tiba", keys: ["tiba"], body: "small Iranian four-door budget sedan with a tall narrow body, high roofline and simple rounded headlights", fa: "سدان کوچک" },
  { id: "saina", keys: ["saina"], body: "small Iranian budget sedan, a facelifted Tiba with a redesigned grille and headlights", fa: "سدان کوچک" },
  { id: "quick", keys: ["quick", "quik"], body: "small raised Iranian budget hatchback with black plastic wheel-arch cladding and roof rails, a crossover-look city car", fa: "هاچ‌بک کراس کوچک" },
  { id: "shahin", keys: ["shahin", "shaheen"], body: "modern Iranian compact sedan with a large grille and sharp swept headlights", fa: "سدان جمع‌وجور" },
  { id: "atlas", keys: ["atlas"], brands: ["saipa"], body: "modern Iranian subcompact crossover SUV with black cladding and roof rails", fa: "کراس‌اور کوچک" },
  { id: "aria", keys: ["aria"], brands: ["saipa"], body: "modern Iranian compact crossover SUV with a bold grille", fa: "کراس‌اور" },
  { id: "sahand", keys: ["sahand"], body: "modern Iranian compact sedan on the Shahin platform with a large grille", fa: "سدان جمع‌وجور" },
  { id: "soren", keys: ["soren", "souren"], body: "Iran Khodro Samand Soren facelift sedan, a four-door notchback with redesigned headlights and grille", fa: "سدان" },
  { id: "samand", keys: ["samand"], body: "four-door compact notchback sedan with an upright three-box shape, tall cabin and short trunk deck, simple early-2000s economy proportions", similar: "similar in size and shape to a Peugeot 405 sedan", fa: "سدان" },
  { id: "dena", keys: ["dena"], body: "modern Iranian four-door notchback sedan with a sculpted hood, projector-style headlights and a chrome grille strip", fa: "سدان" },
  { id: "runna", keys: ["runna", "runa"], body: "small Iranian four-door sedan with a short trunk derived from the Peugeot 206, compact rounded B-segment proportions", fa: "سدان کوچک" },
  { id: "tara", keys: ["tara"], body: "modern Iranian compact sedan with sharp LED-style headlights and sculpted bumpers", fa: "سدان جمع‌وجور" },
  { id: "rira", keys: ["rira"], body: "modern Iranian compact crossover SUV with a large grille and black cladding", fa: "کراس‌اور" },
  { id: "pars", keys: ["pars"], body: "Peugeot Pars (Persia) four-door sedan: a Peugeot 405 body with a redesigned front grille, headlights and rear lights", similar: "same side profile as a Peugeot 405", fa: "سدان" },
  { id: "405", keys: ["405"], body: "late-1980s Pininfarina-designed family sedan with a wedge profile and rectangular headlights", fa: "سدان" },
  { id: "206", keys: ["206"], body: "small French B-segment hatchback with a rounded friendly 1998 design, big teardrop headlights and short overhangs", fa: "هاچ‌بک کوچک" },
  { id: "207", keys: ["207"], body: "Peugeot 207i / 206+ facelift hatchback with a bigger front bumper and larger headlights than the 206", fa: "هاچ‌بک کوچک" },
  { id: "2008", keys: ["2008"], body: "small French crossover SUV with black cladding and roof rails", fa: "کراس‌اور کوچک" },
  { id: "301", keys: ["301"], body: "compact French budget sedan with a tall narrow body", fa: "سدان جمع‌وجور" },
  { id: "tondar-90", keys: ["tondar 90", "l90", "logan 90"], brands: ["renault", "dacia", "saipa"], body: "first-generation 2007-2018 Iranian-market Renault Pars Tondar 90 / L90, based on the Dacia Logan I; distinctive tall squared compact sedan, simple upright rear, short hood, high roofline, narrow grille and large clear headlamps; specifically the original Iranian Tondar 90, NOT the newer 2020s Renault Logan", similar: "Saipa-Renault Pars Tondar 90 sold in Iran", fa: "سدان تندر ۹۰ نسل اول" },
  { id: "logan", keys: ["logan"], body: "Dacia Logan budget sedan with a tall narrow body, flat simple panels and high ground clearance", fa: "سدان اقتصادی" },

  { id: "stepway", keys: ["stepway"], body: "raised Sandero Stepway hatchback with black cladding and roof rails", fa: "هاچ‌بک کراس" },
  { id: "sandero", keys: ["sandero"], body: "Dacia Sandero budget five-door hatchback with a tall narrow body", fa: "هاچ‌بک اقتصادی" },
  { id: "duster", keys: ["duster"], body: "rugged compact SUV with a boxy shape and black cladding", fa: "شاسی‌بلند جمع‌وجور" },
  { id: "captur", keys: ["captur", "kaptur"], body: "small French crossover SUV with a rounded body", fa: "کراس‌اور کوچک" },
  { id: "megane", keys: ["megane"], body: "French compact hatchback with sculpted sides", fa: "هاچ‌بک" },
  { id: "koleos", keys: ["koleos"], body: "midsize French crossover SUV", fa: "شاسی‌بلند" },
  { id: "jac-suv", keys: ["s3", "s5"], brands: ["jac"], body: "Chinese compact crossover SUV with black cladding", fa: "کراس‌اور" },
  { id: "jac-j5", keys: ["j5"], brands: ["jac"], body: "Chinese compact budget sedan", fa: "سدان جمع‌وجور" },
  { id: "jac", keys: ["jac"], body: "modern Chinese budget car with a simple design", fa: "خودروی اقتصادی" },
  { id: "haima", keys: ["haima"], body: "modern Chinese compact crossover SUV with a large grille", fa: "کراس‌اور" },
  { id: "lifan", keys: ["lifan"], body: "Chinese budget sedan/hatchback with a simple rounded design", fa: "خودروی اقتصادی" },
  { id: "tiggo", keys: ["tiggo"], body: "Chery Tiggo compact crossover SUV with black cladding", fa: "کراس‌اور" },
  { id: "arrizo", keys: ["arrizo"], body: "Chery Arrizo compact budget sedan", fa: "سدان جمع‌وجور" },
  { id: "chery", keys: ["chery"], body: "modern Chinese budget car with a simple design", fa: "خودروی اقتصادی" },
  { id: "fownix", keys: ["fownix"], body: "modern Chinese coupe-style crossover SUV", fa: "کراس‌اور کوپه" },
  { id: "dignity", keys: ["dignity"], body: "large Chinese midsize crossover SUV", fa: "شاسی‌بلند" },
  { id: "fidelity", keys: ["fidelity"], body: "Chinese midsize crossover SUV with a bold grille", fa: "شاسی‌بلند" },
  { id: "lamari", keys: ["lamari"], body: "modern Chinese coupe-style crossover SUV", fa: "کراس‌اور کوپه" },
  { id: "kmc-pickup", keys: ["t8", "t9"], brands: ["kmc"], body: "Chinese midsize double-cab pickup truck", fa: "وانت دوکابین" },
  { id: "kmc-j7", keys: ["j7"], brands: ["kmc"], body: "modern Chinese compact liftback sedan", fa: "سدان جمع‌وجور" },
  { id: "kmc-k7", keys: ["k7"], brands: ["kmc"], body: "modern Chinese midsize crossover SUV", fa: "شاسی‌بلند" },
  { id: "kmc", keys: ["kmc"], body: "modern Chinese crossover SUV", fa: "کراس‌اور" },
  { id: "changan", keys: ["changan", "cs35", "cs55", "cs75"], body: "modern Chinese compact crossover SUV", fa: "کراس‌اور" },
  { id: "farda-suv", keys: ["sx5", "t5"], brands: ["farda"], body: "Chinese compact crossover SUV", fa: "کراس‌اور" },
  { id: "farda-511", keys: ["511"], brands: ["farda"], body: "Chinese compact budget sedan", fa: "سدان جمع‌وجور" },
  { id: "farda", keys: ["farda"], body: "modern Chinese budget car", fa: "خودروی اقتصادی" },
  { id: "mvm-110", keys: ["110"], brands: ["mvm", "chery", "qq"], body: "tiny Chinese city hatchback with a very small tall rounded shape", similar: "same class as a Daewoo Matiz / Chevrolet Spark", fa: "هاچ‌بک خیلی کوچک" },
  { id: "mvm-315", keys: ["315", "fulwin 2", "a13"], brands: ["mvm", "modiran", "chery"], body: "the first-generation 2010s Chery Fulwin 2 / Chery A13 compact five-door hatchback, sold in Iran by Modiran Vehicle as the MVM 315; short rounded hatchback rear, swept headlamps, small compact body and original factory proportions", similar: "the Iranian-market MVM 315 hatchback, never a muscle car", fa: "هاچ‌بک جمع‌وجور MVM 315 / Chery Fulwin 2" },
  { id: "mvm-530", keys: ["530", "550"], brands: ["mvm"], body: "Chinese compact budget sedan", fa: "سدان جمع‌وجور" },
  { id: "mvm-x", keys: ["x22", "x33", "x55"], body: "Chery Tiggo small/compact crossover SUV with black cladding", fa: "کراس‌اور" },
];

const wordsOf = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

function findProfile(brandEn: string, modelEn: string): CarProfile | undefined {
  const hay = `${brandEn} ${modelEn}`.toLowerCase();
  const tokens = new Set(wordsOf(hay));
  for (const p of PROFILES) {
    if (p.brands && !p.brands.some((b) => hay.includes(b))) continue;
    const hit = p.keys.some((key) => key.split(" ").every((w) => tokens.has(w)));
    if (hit) return p;
  }
  return undefined;
}

const SUPERSPORT_BRANDS = ["ferrari", "lamborghini", "porsche", "mclaren", "bentley", "rolls-royce", "rolls royce", "maserati", "aston martin", "bugatti", "lotus", "alpine", "caterham"];
const SPORT_MODEL_RE = /\b(gt-r|gtr|supra|mustang|corvette|camaro|challenger|viper|nsx|rx-7|rx7|silvia|gt86|gr86|brz|miata|mx-5|mx5|z4|cayman|boxster|taycan|panamera|tt rs|tts|rs3|rs4|rs5|rs6|rs7|amg|type r|gti|r32|r36|sti|evo|a45|cla45|veloster n|i30 n|yaris gr|golf r|leon cupra|megane rs|clio rs|focus rs|fiesta st|focus st|abarth|cooper s|cooper jcw|giulia quadrifoglio|4c)\b/i;
const ECONOMY_BRAND_RE = /toyota|honda|hyundai|kia|nissan|mazda|mitsubishi|suzuki|skoda|dacia|renault|peugeot|citroen|fiat|opel|ford|chevrolet|daewoo|chery|geely|byd|haval|mg\b|great wall|jac|lifan|changan|wuling|dongfeng|faw|baic|saipa|iran khodro|mvm|modiran|kerman|farda|bahman/i;

function isSupersport(brandEn: string, modelEn: string) {
  const hay = `${brandEn} ${modelEn}`.toLowerCase();
  return SUPERSPORT_BRANDS.some((b) => hay.includes(b)) || SPORT_MODEL_RE.test(hay);
}

/* سازندهٔ پیش‌فرض بازار ایران وقتی فقط نام مدل وارد شده باشد */
const DEFAULT_BRAND_FOR_MODEL: Record<string, string> = {
  samand: "Iran Khodro",
  soren: "Iran Khodro",
  dena: "Iran Khodro",
  runna: "Iran Khodro",
  runa: "Iran Khodro",
  tara: "Iran Khodro",
  rira: "Iran Khodro",
  paykan: "Iran Khodro",
  pride: "Saipa",
  tiba: "Saipa",
  saina: "Saipa",
  quick: "Saipa",
  quik: "Saipa",
  shahin: "Saipa",
  atlas: "Saipa",
  aria: "Saipa",
  sahand: "Saipa",
  "206": "Peugeot",
  "207": "Peugeot",
  "405": "Peugeot",
  pars: "Peugeot",
  "2008": "Peugeot",
  "301": "Peugeot",
  logan: "Renault",
  "logan 90": "Renault",
  "tondar 90": "Renault",
  l90: "Renault",
  tondar: "Renault",
  sandero: "Renault",
  stepway: "Renault",
  duster: "Renault",
  captur: "Renault",
  megane: "Renault",
};

export type PhotoTier = "sport" | "iranian" | "economy" | "standard";
export type VehiclePhotoIdentity = {
  brandEn: string;
  modelEn: string;
  paintEn: string;
  yearGregorian: string;
  subjectEn: string;
  tier: PhotoTier;
  tierFa: string;
  recognized: boolean;
  modelUnrecognized: boolean;
  bodyFa: string;
  bodyEn: string;
};

export function describeVehicleEn(v: Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">): VehiclePhotoIdentity {
  let brandEn = brandToEnglish(v.brand, v.brandEn);
  let modelEn = modelToEnglish(v.model);
  // مدل‌های عددی تنها (مثل 111) متعلق به خانوادهٔ پرایدند
  if (/^(111|131|132|151)$/.test(modelEn.trim())) modelEn = `Pride ${modelEn.trim()}`;
  // سازندهٔ پیش‌فرض برای مدل‌های شناخته‌شدهٔ بازار ایران
  if (!brandEn && modelEn) {
    const first = modelEn.toLowerCase().split(" ")[0];
    if (DEFAULT_BRAND_FOR_MODEL[first]) brandEn = DEFAULT_BRAND_FOR_MODEL[first];
  }
  // حذف تکرار سازنده در ابتدای مدل ("Saipa Pride" + "Pride 131" نشود "Saipa Pride Pride 131")
  if (brandEn && modelEn) {
    const brandToks = brandEn.toLowerCase().split(" ");
    const modelToks = modelEn.split(" ");
    while (modelToks.length > 1 && brandToks.includes(modelToks[0].toLowerCase())) modelToks.shift();
    modelEn = modelToks.join(" ");
  }
  // کرمان‌موتور مونتاژکار است؛ مدل‌های JAC با نام اصلی بهتر شناخته می‌شوند
  if (/kerman/i.test(brandEn) && /^(s3|s5|j5|t8)$/i.test(modelEn.trim())) brandEn = "JAC";
  const paintEn = colorToEnglish(v.color);
  const yearGregorian = yearToGregorian(v.year);
  const subjectEn = [yearGregorian, brandEn, modelEn].filter(Boolean).join(" ") || "passenger car";
  const profile = findProfile(brandEn, modelEn);
  const sport = isSupersport(brandEn, modelEn);
  const tier: PhotoTier = sport ? "sport" : profile ? "iranian" : ECONOMY_BRAND_RE.test(brandEn) ? "economy" : "standard";
  const tierFa = tier === "sport" ? "اسپرت" : tier === "iranian" ? `شناخته‌شده • ${profile?.fa ?? ""}`.trim() : tier === "economy" ? "اقتصادی/خانوادگی" : "استاندارد";
  return {
    brandEn,
    modelEn,
    paintEn,
    yearGregorian,
    subjectEn,
    tier,
    tierFa,
    recognized: !!(brandEn || modelEn),
    modelUnrecognized: !!(v.model?.trim()) && !modelEn,
    bodyFa: profile?.fa ?? "",
    bodyEn: profile ? [profile.body, profile.similar, profile.cues].filter(Boolean).join(", ") : "",
  };
}

/** اثر انگشت مشخصات ظاهری؛ برای اینکه فقط با تغییر واقعی عکس دوباره ساخته شود */
export function vehiclePhotoFingerprint(v: Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">): string {
  const d = describeVehicleEn(v);
  return `${d.brandEn}|${d.modelEn}|${d.paintEn}|${d.yearGregorian}`.toLowerCase();
}

export function stableSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** پرامپت انگلیسی ساخت عکس؛ خروجی را می‌توان در تست‌ها بررسی کرد */
export function buildAiPrompt(v: Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">): string {
  const d = describeVehicleEn(v);
  if (d.tier === "sport") {
    return [
      `Photorealistic premium automotive hero photograph of a real ${d.paintEn} ${d.subjectEn} sports car`,
      "accurate factory body style and proportions of this exact production model",
      "front-left three-quarter view, entire car visible, parked in a refined dark automotive photo studio",
      "cinematic softbox lighting, tasteful reflections, realistic tires and glass, no people",
      "horizontal 3:2 composition, car centered and occupying most of the frame",
      "all doors, hood and trunk closed; no text, no watermark, no other vehicles",
    ].join(", ");
  }
  const profile = findProfile(d.brandEn, d.modelEn);
  const bodyLine = profile
    ? `${profile.body}${profile.similar ? `, ${profile.similar}` : ""}${profile.cues ? `, ${profile.cues}` : ""}`
    : "accurate factory body style and proportions of this exact production model, ordinary stock family car";
  const place = d.tier === "iranian" ? "parked on a quiet Tehran residential street" : "parked in a clean modern outdoor parking area";
  const kind = d.tier === "iranian" ? "modest everyday Iranian family car" : "modest everyday family car";
  return [
    `Photorealistic automotive photograph of a real ${d.paintEn} ${d.subjectEn} passenger car, ${bodyLine}`,
    `stock unmodified factory car with ${d.paintEn} paint, realistic panel gaps and ordinary stock wheels`,
    `${place} in soft natural daylight, front-left three-quarter view with the front grille and headlights clearly visible, entire car fully in frame, horizontal 3:2 photograph, sharp realistic photo`,
    "all doors, hood and trunk fully closed",
    "no people, no text, no readable license plates, no watermark, no other vehicles, no racing, no modifications",
    `definitely a ${kind}, NOT a coupe, NOT a sports car, NOT a supercar, NOT a concept car`,
  ].join(", ");
}

/* عبارت‌های جستجوی عکس واقعی از دقیق به کلی */
export function photoQueries(v: Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">) {
  const brand = brandToEnglish(v.brand, v.brandEn);
  const model = modelToEnglish(v.model);
  const yr = yearToGregorian(v.year);
  const modelToken = extractModelToken(model);
  const out: string[] = [];
  const brandForms = brandVariants(brand);
  const modelForms = modelToken ? Array.from(new Set([model, modelToken].filter(Boolean))) : [];
  for (const b of brandForms) {
    for (const m of modelForms) {
      if (yr) out.push(`${yr} ${b} ${m}`);
      out.push(`${b} ${m}`);
    }
  }
  if (!modelForms.length) {
    for (const b of brandForms) {
      if (yr) out.push(`${yr} ${b}`);
      out.push(`${b} car`);
    }
  }
  if (!brandForms.length && modelToken) {
    if (yr) out.push(`${yr} ${modelToken}`);
    out.push(`${modelToken} car`);
  }
  return Array.from(new Set(out)).slice(0, 5);
}

export type CarPhoto = { url: string; source: string; query: string; provider: "commons" };
export type GeneratedCarPhoto = { url: string; source: string; query: string; provider: "ai" };

export const BAD_COMMONS_TITLE =
  /logo|map|engine|interior|badge|emblem|icon|diagram|drawing|wheel|steering|dashboard|odometer|speedometer|rim|seat|sketch|poster|toy|scale model|model kit|lego|scrap|crash|accident|wreck|burn|fire|protest|police|taxi|ambulance|bus|truck|lorry|transporter|camper|caravan|cartoon|lowpoly|3d|wrc|rally|race|racing|motorsport|circuit|drift|nascar|btcc|tc2000|track|gearbox|parts|headlight|taillight/i;

const BRAND_ALIASES: Record<string, string[]> = {
  "iran khodro": ["IKCO", "Iran Khodro", "Samand", "Peugeot"],
  "iran khodro samand": ["IKCO Samand", "Samand", "Iran Khodro Samand"],
  "iran khodro runna": ["IKCO Runna", "Iran Khodro Runna", "Runna"],
  "iran khodro runa": ["IKCO Runna", "Iran Khodro Runna", "Runna"],
  saipa: ["Saipa", "Pars Khodro", "Kia"],
  "saipa pride": ["Saipa Pride", "Saipa 131", "Saipa 111", "Kia Pride"],
  "saipa tiba": ["Saipa Tiba", "Tiba"],
  "saipa quick": ["Saipa Quik", "Saipa Quick", "Quik"],
  "saipa saina": ["Saipa Saina", "Saina"],
  mvm: ["MVM", "Chery"],
  fownix: ["Chery", "Fownix", "Omoda"],
  jac: ["JAC", "Refine", "Sehol"],
  farda: ["Dongfeng", "Forthing", "Fengxing", "Changan"],
  renault: ["Renault", "Dacia"],
  volkswagen: ["Volkswagen", "VW"],
  "mercedes-benz": ["Mercedes-Benz", "Mercedes", "Benz"],
  dignity: ["Dongfeng", "Fengon", "DFSK"],
  fidelity: ["Jetour", "Chery"],
  lamari: ["Forthing", "Dongfeng"],
};

function brandVariants(brand: string) {
  if (!brand) return [];
  return Array.from(new Set([brand, ...(BRAND_ALIASES[brand.toLowerCase()] ?? [])]));
}

function extractModelToken(model: string) {
  const tokens: string[] = model.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  if (tokens.includes("315") && (tokens.includes("mvm") || tokens.includes("chery") || tokens.includes("a13"))) return "fulwin";
  if (tokens.includes("90") && (tokens.includes("tondar") || tokens.includes("logan") || tokens.includes("l90"))) return "tondar";
  return tokens.find((t) => /\d/.test(t) && t.length > 1) ?? tokens.find((t) => t.length >= 2) ?? tokens[0] ?? "";
}

function titleTokens(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter(Boolean);
}

export function scorePhotoYear(title: string, targetYear?: number): number {
  if (!targetYear) return 0;
  const years = [...title.matchAll(/\b(19[6-9]\d|20[0-3]\d)\b/g)].map((m) => Number(m[1]));
  if (!years.length) return 0;
  const fileYear = years[0];
  const diff = Math.abs(fileYear - targetYear);
  if (diff <= 2) return 50;
  if (diff <= 4) return 22;
  if (fileYear - targetYear >= 5) return -95;
  if (targetYear - fileYear >= 8) return -55;
  return -15;
}

export async function commonsSearch(
  q: string,
  opts?: { brandWords?: string[]; modelToken?: string; targetYear?: number; excludeRe?: RegExp },
): Promise<{ url: string; source: string } | null> {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: `filetype:bitmap ${q}`,
    gsrnamespace: "6",
    gsrlimit: "18",
    prop: "imageinfo",
    iiprop: "url|mime|size",
    iiurlwidth: "960",
    format: "json",
    origin: "*",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, { cache: "force-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title: string;
          index: number;
          imageinfo?: { thumburl?: string; mime?: string; width?: number; height?: number; thumbwidth?: number; descriptionurl?: string }[];
        }
      >;
    };
  };
  const pages = Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  const brandWords = opts?.brandWords ?? [];
  const modelToken = opts?.modelToken;
  const matches: { score: number; url: string; source: string }[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii?.thumburl || !/image\/(jpeg|png|webp)/.test(ii.mime ?? "")) continue;
    if (ii.thumbwidth && ii.thumbwidth < 500) continue;
    if (ii.width && ii.height && ii.width < ii.height * 1.05) continue;
    const t = p.title.toLowerCase();
    if (BAD_COMMONS_TITLE.test(t)) continue;
    if (opts?.excludeRe && opts.excludeRe.test(t)) continue;
    const tokens = titleTokens(t);
    if (brandWords.length && !brandWords.some((w) => tokens.includes(w))) continue;
    if (modelToken && !tokens.includes(modelToken)) continue;
    const score =
      (modelToken ? 55 : 0) +
      (brandWords.some((w) => tokens.includes(w)) ? 25 : 0) +
      (/(front|3[ _-]?4|quarter|sedan|hatchback|saloon|suv)/i.test(t) ? 14 : 0) -
      (/\brear\b/i.test(t) ? 8 : 0) +
      scorePhotoYear(t, opts?.targetYear) -
      p.index * 1.5;
    if (score < -20) continue;
    matches.push({ score, url: ii.thumburl.split("?")[0], source: ii.descriptionurl ?? "https://commons.wikimedia.org" });
  }
  matches.sort((a, b) => b.score - a.score);
  const best = matches[0];
  return best ? { url: best.url, source: best.source } : null;
}

/** عکس واقعی خودرو از ویکی‌مدیا کامنز؛ با رعایت سال ساخت و نام‌های معادل برندها. */
export async function findCarPhoto(v: Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">): Promise<CarPhoto | null> {
  const brand = brandToEnglish(v.brand, v.brandEn);
  const model = modelToEnglish(v.model);
  const modelToken = extractModelToken(model);
  const yrStr = yearToGregorian(v.year);
  const targetYear = yrStr ? Number(yrStr) : undefined;
  const brandWords = Array.from(new Set(brandVariants(brand).flatMap((b) => titleTokens(b)))).filter(
    (w) => w.length >= 3 || w === "mg" || w === "vw",
  );
  let lastError: unknown = null;
  let networkOk = false;
  for (const q of photoQueries(v)) {
    try {
      const r = await commonsSearch(q, {
        brandWords,
        modelToken: modelToken && q.toLowerCase().includes(modelToken) ? modelToken : undefined,
        targetYear,
      });
      networkOk = true;
      if (r) return { ...r, query: q, provider: "commons" };
    } catch (e) {
      lastError = e;
    }
  }
  if (!networkOk && lastError) throw lastError;
  return null;
}

/** فایل انتخابی کاربر را کوچک می‌کند تا در حافظهٔ مرورگر جا شود. */
export async function fileToResizedDataUrl(file: File, max = 1000): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("فایل تصویر خوانده نشد"));
      i.src = objectUrl;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("مرورگر از پردازش تصویر پشتیبانی نمی‌کند");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
