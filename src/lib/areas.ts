/* بخش‌های زندگی: کل برنامه در این دسته‌ها تقسیم شده و هر دسته پیش‌فرض‌های خودش را دارد.
 * این فایل تنها منبع حقیقت برای همهٔ پیش‌فرض‌ها، پیشنهادهای عادت، مدارک خودرو و مناسبت‌ها است
 * تا هیچ لیست تکراری یا ناهماهنگی در برنامه وجود نداشته باشد.
 */
import type { DateCategory, Priority, Repeat } from "./store";
import { searchKey } from "./validators";

export type AreaId = "garage" | "home" | "work" | "personal" | "family" | "health" | "learning" | "finance";
export type AreaPath = `/area/${AreaId}`;

// Aliases match search and older records without creating more catalog entries.
type TemplateNames = { title: string; aliases?: readonly string[] };
export type AreaTemplateItem = TemplateNames & (
  | { type: "task"; priority?: Priority; repeat?: Repeat }
  | { type: "date"; category: DateCategory; repeatYearly?: boolean; amount?: number; validityYears?: number }
  | { type: "periodic"; emoji: string; intervalDays?: number; intervalKm?: number; group?: string }
  | { type: "habit"; emoji: string }
  | { type: "shop"; need?: boolean; priority?: Priority }
  | { type: "note"; body: string }
  | { type: "repair"; emoji: string; group: string; kind?: "repair" | "other" }
);

export function matchesTemplateTitle(template: TemplateNames, title: string) {
  const key = searchKey(title);
  return searchKey(template.title) === key || (template.aliases?.some((alias) => searchKey(alias) === key) ?? false);
}

export function matchesTemplateSearch(template: TemplateNames, needle: string) {
  return searchKey(template.title).includes(needle) || (template.aliases?.some((alias) => searchKey(alias).includes(needle)) ?? false);
}

export type AreaTemplate = {
  id: string;
  title: string;
  /** برچسب کوتاه برای نوار تب‌ها؛ در صورت خالی بودن از title استفاده می‌شود */
  shortLabel?: string;
  emoji: string;
  hint: string;
  items: AreaTemplateItem[];
};

export type Area = {
  id: AreaId;
  path: AreaPath;
  label: string;
  emoji: string;
  icon: string;
  tagline: string;
  /** کلاس‌های گرادیان کارت بخش */
  gradient: string;
  /** دستهٔ پیش‌فرض کارهای جدید این بخش */
  taskCategory: string;
  templates: AreaTemplate[];
};

/* تعمیرات موردی بدون یادآور دوره‌ای ثبت می‌شوند. */
export type RepairTemplate = TemplateNames & { id: string; emoji: string; group: string; kind: "repair" | "other" };

export const GARAGE_REPAIR_GROUPS: { id: string; label: string; emoji: string }[] = [
  { id: "engine", label: "موتور و جرقه‌زنی", emoji: "⚙️" },
  { id: "transmission", label: "گیربکس و انتقال قدرت", emoji: "⚙️" },
  { id: "chassis", label: "ترمز، فرمان و چرخ‌ها", emoji: "🛞" },
  { id: "cooling", label: "خنک‌کاری و کولر", emoji: "❄️" },
  { id: "electric", label: "برق و الکترونیک", emoji: "🔌" },
  { id: "body", label: "بدنه و شیشه", emoji: "🚘" },
  { id: "cabin", label: "کابین و تهویه", emoji: "❄️" },
  { id: "care", label: "نگهداری و ظاهر خودرو", emoji: "🫧" },
  { id: "gear", label: "لوازم جانبی و تجهیزات", emoji: "🔌" },
  { id: "legal", label: "خسارت، اسناد و هزینه‌های متفرقه", emoji: "🗂️" },
];

/* دسته‌بندی‌های تب «سرویس‌های دوره‌ای» گاراژ؛ ترتیب همین آرایه ترتیب نمایش است */
export const GARAGE_SERVICE_GROUPS: { id: string; label: string; emoji: string }[] = [
  { id: "engine", label: "موتور", emoji: "🛢️" },
  { id: "brakes", label: "ترمز", emoji: "🛑" },
  { id: "transmission", label: "گیربکس و انتقال قدرت", emoji: "⚙️" },
  { id: "cooling", label: "خنک‌کاری و کولر", emoji: "❄️" },
  { id: "electric", label: "برق و لاستیک", emoji: "🔋" },
  { id: "body", label: "بدنه و دید راننده", emoji: "🌧️" },
];

const LEGACY_WINTER_BATTERY = "تست باتری و برق خودرو";
const LEGACY_WINTER_WIPERS = "تعویض برف‌پاک‌کن";

export const GARAGE_REPAIR_TEMPLATES: RepairTemplate[] = [
  { id: "r-engine", emoji: "🔩", title: "تعمیر موتور (اورهال)", group: "engine", kind: "repair" },
  { id: "r-head-gasket", emoji: "🧱", title: "تعویض واشر سرسیلندر", group: "engine", kind: "repair" },
  { id: "r-fuel-pump", emoji: "⛽", title: "تعمیر یا تعویض پمپ بنزین", group: "engine", kind: "repair" },
  { id: "r-coil", emoji: "⚡", title: "تعویض کوئل", aliases: ["تعویض کویل"], group: "engine", kind: "repair" },
  { id: "r-injector", emoji: "🧼", title: "شست‌وشوی انژکتور و دریچه گاز", aliases: ["سرویس انژکتور و دریچه گاز"], group: "engine", kind: "repair" },
  { id: "r-water-pump", emoji: "💧", title: "تعویض واتر پمپ", aliases: ["تعویض پمپ آب"], group: "engine", kind: "repair" },
  { id: "r-gearbox", emoji: "⚙️", title: "تعمیر یا تعویض گیربکس", group: "transmission", kind: "repair" },
  { id: "r-clutch", emoji: "🦶", title: "تعویض دیسک و صفحه کلاچ", group: "transmission", kind: "repair" },
  { id: "r-cv-axle", emoji: "🦴", title: "تعویض پلوس یا گاردان", group: "transmission", kind: "repair" },
  { id: "r-cv-boot", emoji: "🛡️", title: "تعویض گردگیر پلوس", group: "transmission", kind: "repair" },
  { id: "r-shock", emoji: "🧲", title: "تعویض کمک‌فنر", group: "chassis", kind: "repair" },
  { id: "r-suspension", emoji: "🔧", title: "تعمیر جلوبندی و سیبک", aliases: ["سرویس جلوبندی و سیبک", "تعمیر جلوبندی و بوش طبق", "تعویض سیبک و میل‌موج‌گیر"], group: "chassis", kind: "repair" },
  { id: "r-steering", emoji: "🎡", title: "تعمیر سیستم فرمان", group: "chassis", kind: "repair" },
  { id: "r-brake-disc", emoji: "🛑", title: "تعویض دیسک یا کاسهٔ ترمز", aliases: ["تعویض دیسک ترمز"], group: "chassis", kind: "repair" },
  { id: "r-wheel-bearing", emoji: "🛞", title: "تعویض بلبرینگ چرخ", group: "chassis", kind: "repair" },
  { id: "r-tires", emoji: "🛞", title: "تعویض لاستیک‌ها", group: "chassis", kind: "repair" },
  { id: "r-radiator", emoji: "🌡️", title: "تعمیر یا تعویض رادیاتور", group: "cooling", kind: "repair" },
  { id: "r-thermostat", emoji: "🌡️", title: "تعویض ترموستات", group: "cooling", kind: "repair" },
  { id: "r-ac", emoji: "❄️", title: "تعمیر کولر (کمپرسور)", group: "cooling", kind: "repair" },
  { id: "r-ac-recharge", emoji: "❄️", title: "نشتی‌یابی و شارژ گاز کولر", aliases: ["شارژ گاز کولر"], group: "cooling", kind: "repair" },
  { id: "r-electric", emoji: "⚡", title: "تعمیر سیستم برق", group: "electric", kind: "repair" },
  { id: "r-diag", emoji: "🖥️", title: "دیاگ و عیب‌یابی", group: "electric", kind: "repair" },
  { id: "r-battery", emoji: "🔋", title: "تعویض باتری", group: "electric", kind: "repair" },
  { id: "r-alternator", emoji: "🔋", title: "تعویض دینام یا استارت", group: "electric", kind: "repair" },
  { id: "r-sensor", emoji: "📡", title: "تعویض سنسور (اکسیژن، دور موتور و…)", group: "electric", kind: "repair" },
  { id: "r-airbag", emoji: "🎈", title: "تعمیر ایربگ و سیستم ایمنی", group: "electric", kind: "repair" },
  { id: "r-paint", emoji: "🎨", title: "صافکاری و نقاشی", group: "body", kind: "repair" },
  { id: "r-polish", emoji: "✨", title: "رفع خش و پولیش", group: "body", kind: "repair" },
  { id: "r-windshield", emoji: "🪟", title: "تعویض شیشهٔ جلو", group: "body", kind: "repair" },
  { id: "r-window", emoji: "🔼", title: "تعمیر شیشه‌بالابر و قفل درب", group: "body", kind: "repair" },
  { id: "r-mirror", emoji: "🪞", title: "تعویض آینهٔ بغل یا سپر", group: "body", kind: "repair" },
  { id: "r-heater", emoji: "🔥", title: "تعمیر بخاری و فن", group: "cabin", kind: "repair" },
];

/* پیش‌فرض‌های هزینه‌ها و کارهای غیرتعمیری گاراژ؛ در پایین این فایل به تب‌های مشخص‌تر تقسیم می‌شوند */
export const GARAGE_OTHER_TEMPLATES: RepairTemplate[] = [
  { id: "o-wash", emoji: "🫧", title: "کارواش و دیتیلینگ", group: "care", kind: "other" },
  { id: "o-ceramic", emoji: "🛡️", title: "سرامیک یا PPF بدنه", group: "care", kind: "other" },
  { id: "o-engine-wash", emoji: "🚿", title: "شست‌وشوی موتور و زیر شاسی", group: "care", kind: "other" },
  { id: "o-interior", emoji: "🧼", title: "نظافت و ضدعفونی داخل کابین", group: "care", kind: "other" },
  { id: "o-rustproof", emoji: "🧪", title: "ضدزنگ و ضدسنگ کف", group: "care", kind: "other" },
  { id: "o-gps", emoji: "📍", title: "نصب ردیاب یا دوربین", group: "gear", kind: "other" },
  { id: "o-audio", emoji: "🔊", title: "نصب سیستم صوتی و مالتی‌مدیا", group: "gear", kind: "other" },
  { id: "o-alarm", emoji: "🔐", title: "نصب دزدگیر یا قفل فرمان", group: "gear", kind: "other" },
  { id: "o-film", emoji: "🕶️", title: "نصب فیلم ضدآفتاب شیشه", group: "gear", kind: "other" },
  { id: "o-cover", emoji: "🪑", title: "روکش صندلی و کفپوش", group: "gear", kind: "other" },
  { id: "o-gas", emoji: "⛽", title: "نصب یا تست مخزن گازسوز (CNG/LPG)", group: "gear", kind: "other" },
  { id: "o-accident", emoji: "💥", title: "خسارت و تصادف", group: "legal", kind: "other" },
  { id: "o-plate", emoji: "🪪", title: "تعویض پلاک / اسناد", group: "legal", kind: "other" },
  { id: "o-parking", emoji: "🅿️", title: "اجارهٔ پارکینگ", group: "legal", kind: "other" },
  { id: "o-fine", emoji: "🧾", title: "پرداخت جریمه و خلافی", group: "legal", kind: "other" },
];

/* تب‌های «سایر» گاراژ، بر اساس همین گروه‌ها به سه تب مشخص‌تر تقسیم می‌شوند */
const garageOtherItems = (group: string) =>
  GARAGE_OTHER_TEMPLATES.filter((t) => t.group === group).map(({ title, emoji, group: itemGroup }) => ({
    type: "repair" as const,
    title,
    emoji,
    group: itemGroup,
    kind: "other" as const,
  }));

export const AREAS: Area[] = [
  {
    id: "garage",
    path: "/area/garage",
    label: "گاراژ",
    emoji: "🚗",
    icon: "car",
    tagline: "خودروها، سرویس‌ها، بیمه و معاینه‌ی فنی",
    gradient: "from-sky-500 to-indigo-600",
    taskCategory: "خودرو",
    templates: [
      {
        id: "garage-service",
        title: "سرویس دوره‌ای خودرو",
        shortLabel: "سرویس‌های دوره‌ای",
        emoji: "🔁",
        hint: "نگهداری برنامه‌دار؛ بازه‌ها را با دفترچهٔ خودرو تطبیق بده.",
        items: [
          /* موتور */
          { type: "periodic", title: "تعویض روغن موتور و فیلتر روغن", aliases: ["تعویض روغن موتور", "تعویض فیلتر روغن"], emoji: "🛢️", intervalKm: 5000, intervalDays: 180, group: "engine" },
          { type: "periodic", title: "تعویض فیلتر هوا", emoji: "🌬️", intervalKm: 15000, intervalDays: 365, group: "engine" },
          { type: "periodic", title: "تعویض فیلتر بنزین", emoji: "⛽", intervalKm: 20000, intervalDays: 730, group: "engine" },
          { type: "periodic", title: "تعویض شمع و وایر", aliases: ["تعویض شمع", "تعویض وایر شمع"], emoji: "⚡", intervalKm: 30000, intervalDays: 730, group: "engine" },
          { type: "periodic", title: "تعویض تسمه تایمینگ", emoji: "⛓️", intervalKm: 90000, intervalDays: 1825, group: "engine" },
          { type: "periodic", title: "تعویض تسمه دینام و هرزگرد", aliases: ["تعویض تسمه دینام"], emoji: "🎗️", intervalKm: 60000, intervalDays: 1460, group: "engine" },
          /* ترمز */
          { type: "periodic", title: "بازدید لنت ترمز", aliases: ["بازدید و تعویض لنت ترمز", "تعویض لنت ترمز جلو", "تعویض لنت ترمز عقب"], emoji: "🛑", intervalKm: 10000, intervalDays: 365, group: "brakes" },
          { type: "periodic", title: "تعویض روغن ترمز", emoji: "💧", intervalDays: 730, group: "brakes" },
          /* گیربکس و انتقال قدرت */
          { type: "periodic", title: "سرویس گیربکس (روغن و فیلتر)", aliases: ["تعویض روغن گیربکس", "سرویس گیربکس اتوماتیک (روغن و فیلتر)"], emoji: "⚙️", intervalKm: 40000, intervalDays: 1095, group: "transmission" },
          /* خنک‌کاری و کولر */
          { type: "periodic", title: "تعویض ضدیخ / آب رادیاتور", emoji: "🧊", intervalKm: 60000, intervalDays: 730, group: "cooling" },
          { type: "periodic", title: "بازدید رادیاتور و فن خنک‌کننده", emoji: "🌊", intervalDays: 365, group: "cooling" },
          { type: "periodic", title: "تعویض فیلتر کابین", emoji: "🌀", intervalKm: 15000, intervalDays: 365, group: "cooling" },
          /* برق و لاستیک */
          { type: "periodic", title: "تست باتری و دینام", aliases: [LEGACY_WINTER_BATTERY], emoji: "🔋", intervalDays: 180, group: "electric" },
          { type: "periodic", title: "جابه‌جایی لاستیک‌ها", emoji: "🔄", intervalKm: 10000, intervalDays: 365, group: "electric" },
          { type: "periodic", title: "بالانس و تنظیم زوایای چرخ", emoji: "🎯", intervalKm: 10000, intervalDays: 365, group: "electric" },
          /* بدنه و دید راننده */
          { type: "periodic", title: "تعویض تیغه برف‌پاک‌کن", aliases: [LEGACY_WINTER_WIPERS], emoji: "🌧️", intervalDays: 365, group: "body" },
        ],
      },
      {
        id: "garage-papers",
        title: "اسناد و مدارک",
        shortLabel: "اسناد و مدارک",
        emoji: "📄",
        hint: "بیمه، معاینهٔ فنی، عوارض، گواهینامه و سایر اسناد خودرو؛ برای هر سند می‌توان عکس آپلود کرد",
        items: [
          { type: "date", title: "بیمه شخص ثالث", category: "insurance", repeatYearly: true },
          { type: "date", title: "بیمه بدنه", category: "insurance", repeatYearly: true },
          { type: "date", title: "معاینه فنی", category: "inspection", repeatYearly: true },
          { type: "date", title: "عوارض سالانه", category: "bill", repeatYearly: true },
          { type: "date", title: "گواهینامه رانندگی", category: "document", repeatYearly: false, validityYears: 5 },
          { type: "date", title: "کارت سوخت / ثبت‌نام سهمیه", category: "document", repeatYearly: false },
          { type: "date", title: "تمدید کارت هوشمند / سند", category: "document", repeatYearly: true },
          { type: "task", title: "پرداخت خلافی خودرو", priority: 2 },
          { type: "task", title: "به‌روزرسانی کارت خودرو در اپلیکیشن راهور", priority: 3 },
        ],
      },
      {
        id: "garage-repair",
        title: "تعمیرات خودرو",
        shortLabel: "تعمیرات",
        emoji: "🧰",
        hint: "تعمیر و تعویض در صورت نیاز؛ ثبت تاریخ، کارکرد و هزینه بدون یادآور دوره‌ای.",
        items: GARAGE_REPAIR_TEMPLATES.map(({ title, aliases, emoji, group, kind }) => ({ type: "repair", title, aliases, emoji, group, kind })),
      },
      {
        id: "garage-care",
        title: "نگهداری و ظاهر خودرو",
        shortLabel: "نگهداری و ظاهر",
        emoji: "🫧",
        hint: "کارواش، سرامیک یا PPF، شست‌وشوی موتور، کابین و ضدزنگ؛ هر مورد با تاریخ، کارکرد و هزینه ثبت می‌شود",
        items: garageOtherItems("care"),
      },
      {
        id: "garage-gear",
        title: "لوازم جانبی و تجهیزات",
        shortLabel: "لوازم جانبی",
        emoji: "🔧",
        hint: "نصب ردیاب، صوتی، دزدگیر، فیلم، روکش و CNG؛ هر مورد با تاریخ، کارکرد و هزینه ثبت می‌شود",
        items: garageOtherItems("gear"),
      },
      {
        id: "garage-legal",
        title: "خسارت و اسناد و هزینه‌ها",
        shortLabel: "خسارت و اسناد",
        emoji: "🗂️",
        hint: "خسارت، جریمه، پارکینگ و تعویض پلاک/اسناد؛ هر مورد با تاریخ، کارکرد و هزینه ثبت می‌شود",
        items: garageOtherItems("legal"),
      },
      {
        id: "garage-winter",
        title: "آمادگی زمستان",
        emoji: "❄️",
        hint: "آماده‌سازی لاستیک زمستانی، ضدیخ و تجهیزات فصل سرد",
        items: [
          { type: "task", title: "تعویض لاستیک زمستانی", priority: 2 },
          { type: "task", title: "چک ضدیخ و مایع خنک‌کننده", priority: 2 },
          { type: "task", title: "بررسی زنجیر چرخ و بکسل", priority: 2 },
          { type: "shop", title: "اسپری ضدبخار شیشه", need: true, priority: 2 },
        ],
      },
      {
        id: "garage-trip",
        title: "چک‌لیست قبل از سفر",
        shortLabel: "قبل از سفر",
        emoji: "🧳",
        hint: "سرویس قبل از سفر، باد لاستیک، آب شیشه‌شوی، چراغ‌ها و وسایل ایمنی",
        items: [
          { type: "task", title: "سرویس کامل قبل از سفر (روغن، لاستیک، ترمز)", priority: 1 },
          { type: "task", title: "چک فشار باد لاستیک‌ها (با لاستیک زاپاس)", priority: 1 },
          { type: "task", title: "پر کردن آب شیشه‌شوی", priority: 2 },
          { type: "task", title: "بررسی چراغ‌ها و برف‌پاک‌کن", priority: 2 },
          { type: "task", title: "گرفتن جک، آچار و مثلث", priority: 3 },
          { type: "shop", title: "جعبه کمک‌های اولیه", need: true, priority: 1 },
          { type: "shop", title: "آب و خوراکی اضطراری", need: true, priority: 2 },
        ],
      },
    ],
  },
  {
    id: "home",
    path: "/area/home",
    label: "امور منزل",
    emoji: "🏠",
    icon: "home",
    tagline: "قبوض، نظافت، سرویس وسایل و خرید خانه",
    gradient: "from-emerald-500 to-teal-600",
    taskCategory: "خانه",
    templates: [
      {
        id: "home-bills",
        title: "اجاره و قبوض ماهانه",
        shortLabel: "اجاره و قبوض",
        emoji: "🧾",
        hint: "یادآور پرداخت اجاره، برق، گاز، آب، اینترنت و شارژ",
        items: [
          { type: "periodic", title: "پرداخت اجارهٔ خانه", emoji: "🔑", intervalDays: 30 },
          { type: "periodic", title: "پرداخت قبض برق", emoji: "⚡", intervalDays: 30 },
          { type: "periodic", title: "پرداخت قبض گاز", emoji: "🔥", intervalDays: 30 },
          { type: "periodic", title: "پرداخت قبض آب", emoji: "💧", intervalDays: 30 },
          { type: "periodic", title: "پرداخت قبض اینترنت و تلفن", emoji: "🌐", intervalDays: 30 },
          { type: "periodic", title: "پرداخت شارژ ساختمان", emoji: "🏢", intervalDays: 30 },
        ],
      },
      {
        id: "home-clean",
        title: "نظافت و نگهداری",
        shortLabel: "نظافت",
        emoji: "🧹",
        hint: "نظافت عمیق، نظافت کلی منزل، فیلتر کولر و پرده‌ها",
        items: [
          { type: "task", title: "نظافت عمیق خانه", priority: 2, repeat: "weekly" },
          { type: "task", title: "شستن پرده و روتختی", priority: 3, repeat: "monthly" },
          { type: "periodic", title: "نظافت کلی منزل", emoji: "🧹", intervalDays: 90 },
          { type: "periodic", title: "تمیز کردن فیلتر کولر", emoji: "🌀", intervalDays: 90 },
        ],
      },
      {
        id: "home-maintenance",
        title: "سرویس وسایل خانه",
        shortLabel: "وسایل خانه",
        emoji: "🔧",
        hint: "کولر، پکیج، تصفیه آب، آبگرمکن، کپسول آتش‌نشانی و باتری ریموت",
        items: [
          { type: "periodic", title: "سرویس کولر گازی / آبی", emoji: "❄️", intervalDays: 365 },
          { type: "periodic", title: "سرویس پکیج و شوفاژ", emoji: "🔥", intervalDays: 365 },
          { type: "periodic", title: "تعویض فیلتر تصفیه آب", emoji: "💧", intervalDays: 180 },
          { type: "periodic", title: "بازدید آبگرمکن", emoji: "🚿", intervalDays: 365 },
          { type: "periodic", title: "بررسی کپسول آتش‌نشانی", emoji: "🧯", intervalDays: 365 },
          { type: "periodic", title: "تعویض باتری ریموت / دتکتور", emoji: "🔋", intervalDays: 365 },
        ],
      },
      {
        id: "home-shopping",
        title: "خرید ماهانه خانه",
        shortLabel: "خرید خانه",
        emoji: "🛒",
        hint: "مواد غذایی، شوینده و کاغذی",
        items: [
          { type: "shop", title: "مواد غذایی ماه", need: true, priority: 1 },
          { type: "shop", title: "مواد شوینده", need: true, priority: 2 },
          { type: "shop", title: "دستمال کاغذی و بهداشتی", need: true, priority: 2 },
          { type: "shop", title: "میوه و سبزی تازه", need: true, priority: 1 },
        ],
      },
      {
        id: "home-docs",
        title: "اجاره‌نامه و سند خانه",
        shortLabel: "اجاره‌نامه و سند",
        emoji: "📑",
        hint: "سررسید اجاره، پایان قرارداد، تمدید اجاره‌نامه و یادآور مالک",
        items: [
          { type: "date", title: "سررسید پرداخت اجاره", category: "installment", repeatYearly: false },
          { type: "date", title: "پایان قرارداد اجاره", category: "document", repeatYearly: false },
          { type: "date", title: "تمدید اجاره‌نامه", category: "document", repeatYearly: true },
          { type: "task", title: "هماهنگی با مالک برای تمدید قرارداد", priority: 2 },
        ],
      },
    ],
  },
  {
    id: "work",
    path: "/area/work",
    label: "امور شغلی",
    emoji: "💼",
    icon: "work",
    tagline: "پروژه‌ها، جلسات، مهارت‌های حرفه‌ای و مدارک کاری",
    gradient: "from-slate-600 to-slate-900",
    taskCategory: "کار",
    templates: [
      {
        id: "work-daily",
        title: "روال روزانهٔ کاری",
        shortLabel: "روال روزانه",
        emoji: "📋",
        hint: "بررسی ایمیل، جلسهٔ روزانه و گزارش",
        items: [
          { type: "task", title: "بررسی ایمیل‌ها و پیام‌های کاری", priority: 2, repeat: "daily" },
          { type: "task", title: "جلسهٔ هماهنگی روزانه", priority: 1, repeat: "daily" },
          { type: "task", title: "ارسال گزارش هفتگی", priority: 1, repeat: "weekly" },
        ],
      },
      {
        id: "work-projects",
        title: "مدیریت پروژه",
        emoji: "🚀",
        hint: "اهداف، پیگیری و جمع‌بندی پروژه",
        items: [
          { type: "task", title: "تعریف اهداف این فصل", priority: 1 },
          { type: "task", title: "جمع‌بندی پیشرفت پروژه", priority: 2, repeat: "monthly" },
          { type: "task", title: "گرفتن بازخورد از مدیر", priority: 3 },
        ],
      },
      {
        id: "work-skills",
        title: "رشد حرفه‌ای",
        emoji: "📈",
        hint: "مطالعهٔ تخصصی و مرور یادداشت‌ها",
        items: [
          { type: "habit", title: "۳۰ دقیقه مطالعهٔ تخصصی", emoji: "📘" },
          { type: "habit", title: "مرور یادداشت‌های جلسه", emoji: "🗒️" },
        ],
      },
      {
        id: "work-docs",
        title: "مدارک و قرارداد کاری",
        shortLabel: "قرارداد و مدارک",
        emoji: "🗂️",
        hint: "پایان قرارداد و تمدید مجوزها",
        items: [
          { type: "date", title: "پایان قرارداد کاری", category: "document", repeatYearly: false },
          { type: "date", title: "تمدید مجوز یا کارت کاری", category: "document", repeatYearly: true },
        ],
      },
    ],
  },
  {
    id: "personal",
    path: "/area/personal",
    label: "امور شخصی",
    emoji: "🧍",
    icon: "user",
    tagline: "روتین روزانه، سازماندهی زندگی و اهداف فردی",
    gradient: "from-fuchsia-500 to-purple-600",
    taskCategory: "شخصی",
    templates: [
      {
        id: "personal-documents",
        title: "اسناد و مدارک",
        emoji: "🗂️",
        hint: "شناسنامه، کارت ملی، گذرنامه و سایر اسناد؛ هر سند فیلدهای مخصوص و یادآور انقضای اختیاری دارد",
        // این تب فرم اختصاصی PersonalDocumentsSection دارد، نه فرم عمومی تاریخ.
        items: [],
      },
      {
        id: "personal-morning",
        title: "روتین صبح",
        emoji: "🌅",
        hint: "آب، کشش، برنامهٔ امروز و کم‌کردن موبایل",
        items: [
          { type: "habit", title: "نوشیدن یک لیوان آب بعد از بیدار شدن", emoji: "💧" },
          { type: "habit", title: "مرور برنامهٔ امروز", emoji: "🗓️" },
          { type: "habit", title: "۵ دقیقه کشش", emoji: "🧘" },
          { type: "habit", title: "کم‌کردن موبایل", emoji: "📵" },
        ],
      },
      {
        id: "personal-organize",
        title: "مرتب‌سازی زندگی",
        emoji: "🧺",
        hint: "کشوها، وسایل اضافی، کارهای هفته و پشتیبان‌گیری از گوشی",
        items: [
          { type: "task", title: "مرتب کردن کشوها و کمدها", priority: 3 },
          { type: "task", title: "جدا کردن وسایل اضافی برای اهدا", priority: 3 },
          { type: "task", title: "نوشتن ۳ اولویت هفته", priority: 1, repeat: "weekly" },
          { type: "periodic", title: "پشتیبان‌گیری از گوشی و فایل‌ها", emoji: "💾", intervalDays: 30 },
        ],
      },
      {
        id: "personal-goals",
        title: "اهداف و رؤیاها",
        emoji: "🎯",
        hint: "یادداشت اهداف سال و ایده‌ها",
        items: [
          { type: "note", title: "اهداف سال", body: "اهداف این سال را اینجا بنویس؛ هر ماه بازبینی کن." },
          { type: "note", title: "ایده‌ها و رؤیاها", body: "هر ایدهٔ تازه یا رؤیایی که به سرت می‌زند را اینجا ثبت کن." },
        ],
      },
      {
        id: "personal-admin",
        title: "امور اداری و امنیت فردی",
        shortLabel: "اداری و امنیت",
        emoji: "🪪",
        hint: "کارت ملی، گذرنامه، مالیات و تغییر رمزهای مهم",
        items: [
          { type: "task", title: "بررسی و پرداخت مالیات شخصی", priority: 2 },
          { type: "periodic", title: "تغییر رمزهای مهم", emoji: "🔑", intervalDays: 180 },
          { type: "periodic", title: "تمدید شارژ و بستهٔ سیم‌کارت", emoji: "📱", intervalDays: 30 },
        ],
      },

    ],
  },
  {
    id: "family",
    path: "/area/family",
    label: "خانواده و دوستان",
    emoji: "👨‍👩‍👧",
    icon: "users",
    tagline: "مناسبت‌ها، دیدارها، دوستان، برنامهٔ فرزندان و حیوان خانگی",
    gradient: "from-rose-500 to-pink-600",
    taskCategory: "خانواده",
    templates: [
      {
        id: "family-events",
        title: "مناسبت‌های خانوادگی",
        shortLabel: "مناسبت‌ها",
        emoji: "🎉",
        hint: "تولد، سالگرد ازدواج، سالگرد آشنایی و یادآوری تماس",
        items: [
          { type: "date", title: "تولد", category: "birthday", repeatYearly: true },
          { type: "date", title: "تولد پدر", category: "birthday", repeatYearly: true },
          { type: "date", title: "تولد مادر", category: "birthday", repeatYearly: true },
          { type: "date", title: "سالگرد ازدواج", category: "birthday", repeatYearly: true },
          { type: "date", title: "سالگرد آشنایی", category: "birthday", repeatYearly: true },
          { type: "date", title: "یادآوری تماس با خانواده", category: "other", repeatYearly: true },
        ],
      },
      {
        id: "family-contact",
        title: "تماس و دیدار",
        emoji: "☎️",
        hint: "تماس هفتگی با والدین و دیدار آخر هفته",
        items: [
          { type: "task", title: "تماس با پدر و مادر", priority: 2, repeat: "weekly" },
          { type: "task", title: "دیدار خانوادگی آخر هفته", priority: 2, repeat: "weekly" },
        ],
      },
      {
        id: "family-friends",
        title: "دوستان",
        emoji: "🤝",
        hint: "تولد دوستان، دورهمی و در تماس ماندن؛ نام دوست را هنگام افزودن تنظیم کن",
        items: [
          { type: "date", title: "تولد دوست", category: "birthday", repeatYearly: true },
          { type: "task", title: "دورهمی با دوستان", priority: 3, repeat: "monthly" },
          { type: "task", title: "تماس با یک دوست قدیمی", priority: 3, repeat: "weekly" },
          { type: "habit", title: "پیام به یک دوست", emoji: "💬" },
          { type: "note", title: "ایده‌های دورهمی", body: "کافه‌ها، رستوران‌ها، فیلم‌ها و برنامه‌هایی که می‌خواهی با دوستانت انجام دهی را اینجا بنویس." },
        ],
      },
      {
        id: "family-kids",
        title: "برنامهٔ فرزندان",
        emoji: "🧒",
        hint: "دندانپزشک، واکسن و مدرسه",
        items: [
          { type: "periodic", title: "ویزیت دندانپزشک فرزندان", emoji: "🦷", intervalDays: 180 },
          { type: "periodic", title: "معاینهٔ عمومی فرزندان", emoji: "🩺", intervalDays: 365 },
          { type: "task", title: "پیگیری نمرات و کارنامه", priority: 2 },
        ],
      },
      {
        id: "family-pet",
        title: "مراقبت از حیوان خانگی",
        shortLabel: "حیوان خانگی",
        emoji: "🐾",
        hint: "واکسن، ضدکرم و چکاپ دوره‌ای",
        items: [
          { type: "periodic", title: "واکسن و ضدکرم حیوان خانگی", emoji: "🐾", intervalDays: 90 },
        ],
      },
      {
        id: "family-shopping",
        title: "خرید خانواده",
        emoji: "🛍️",
        hint: "لباس فصلی و لوازم مدرسه",
        items: [
          { type: "shop", title: "لباس فصلی خانواده", priority: 2 },
          { type: "shop", title: "کفش و لوازم مدرسه", need: true, priority: 1 },
        ],
      },
    ],
  },
  {
    id: "health",
    path: "/area/health",
    label: "سلامت و تندرستی",
    emoji: "💪",
    icon: "health",
    tagline: "ورزش، تغذیه، خواب و معاینات دوره‌ای",
    gradient: "from-lime-500 to-green-600",
    taskCategory: "سلامت",
    templates: [
      {
        id: "health-sport",
        title: "ورزش روزانه",
        emoji: "🏃",
        hint: "پیاده‌روی، تمرین قدرتی و کشش",
        items: [
          { type: "habit", title: "ورزش", emoji: "🏃" },
          { type: "habit", title: "پیاده‌روی ۳۰ دقیقه", emoji: "🚶" },
          { type: "habit", title: "تمرین قدرتی", emoji: "🏋️" },
          { type: "habit", title: "کشش عضلات", emoji: "🤸" },
        ],
      },
      {
        id: "health-food",
        title: "تغذیه سالم",
        emoji: "🥗",
        hint: "آب کافی، سبزیجات، میوه و ترک دخانیات",
        items: [
          { type: "habit", title: "نوشیدن ۸ لیوان آب", emoji: "💧" },
          { type: "habit", title: "غذای سالم", emoji: "🥗" },
          { type: "habit", title: "یک وعدهٔ سبزیجات", emoji: "🥦" },
          { type: "habit", title: "بدون سیگار", emoji: "🚭" },
          { type: "shop", title: "میوه و سبزی تازه", need: true, priority: 1 },
        ],
      },
      {
        id: "health-checkups",
        title: "معاینات دوره‌ای",
        emoji: "🩺",
        hint: "معاینهٔ عمومی، دندان، چشم، آزمایش خون و تعویض مسواک",
        items: [
          { type: "periodic", title: "معاینهٔ عمومی", emoji: "🩺", intervalDays: 365 },
          { type: "periodic", title: "چکاپ دندان‌پزشکی", emoji: "🦷", intervalDays: 180 },
          { type: "periodic", title: "معاینه چشم", emoji: "👓", intervalDays: 365 },
          { type: "periodic", title: "آزمایش خون و چکاپ سالانه", emoji: "🩸", intervalDays: 365 },
          { type: "periodic", title: "تعویض مسواک", emoji: "🪥", intervalDays: 90 },
          { type: "date", title: "آزمایش خون سالانه", category: "other", repeatYearly: true },
        ],
      },
      {
        id: "health-gym",
        title: "برنامهٔ باشگاه",
        emoji: "🏋️",
        hint: "روزهای تمرین، برنامهٔ تمرینی، اشتراک ماهانه و وسایل باشگاه",
        items: [
          { type: "habit", title: "رفتن به باشگاه", emoji: "🏋️" },
          { type: "task", title: "تمرین بالاتنه (سینه، شانه، پشت‌بازو)", priority: 2, repeat: "weekly" },
          { type: "task", title: "تمرین پایین‌تنه (پا و باسن)", priority: 2, repeat: "weekly" },
          { type: "task", title: "تمرین پشت و جلوبازو", priority: 2, repeat: "weekly" },
          { type: "task", title: "تمرین هوازی و کاردیو", priority: 1, repeat: "weekly" },
          { type: "periodic", title: "تمدید اشتراک باشگاه", emoji: "🎟️", intervalDays: 30 },
          { type: "periodic", title: "گرفتن برنامهٔ جدید از مربی", emoji: "📋", intervalDays: 90 },
          { type: "periodic", title: "اندازه‌گیری وزن و دور بدن", emoji: "📏", intervalDays: 30 },
          { type: "note", title: "برنامهٔ تمرینی باشگاه", body: "روزهای تمرین، حرکات هر جلسه، تعداد ست و تکرار و وزنه‌ها را اینجا بنویس و هر ماه به‌روز کن." },
          { type: "shop", title: "لباس و کفش ورزشی", need: true, priority: 2 },
          { type: "shop", title: "شیکر، بطری آب و حولهٔ ورزشی", need: true, priority: 3 },
        ],
      },
      {
        id: "health-sleep",
        title: "خواب و آرامش",
        emoji: "😴",
        hint: "خواب منظم و مدیتیشن کوتاه",
        items: [
          { type: "habit", title: "خواب قبل از ۱۱ شب", emoji: "😴" },
          { type: "habit", title: "مدیتیشن ۱۰ دقیقه", emoji: "🧘" },
        ],
      },
    ],
  },
  {
    id: "learning",
    path: "/area/learning",
    label: "یادگیری و رشد",
    emoji: "📚",
    icon: "book",
    tagline: "مهارت‌های تازه، کتاب‌خوانی و دوره‌ها",
    gradient: "from-amber-500 to-orange-600",
    taskCategory: "یادگیری",
    templates: [
      {
        id: "learning-skill",
        title: "یادگیری مهارت جدید",
        shortLabel: "مهارت جدید",
        emoji: "🧠",
        hint: "مطالعهٔ روزانه و تمرین زبان",
        items: [
          { type: "habit", title: "مطالعه ۲۰ دقیقه", emoji: "📖" },
          { type: "habit", title: "۲۰ دقیقه مطالعهٔ مهارت", emoji: "🧠" },
          { type: "habit", title: "۱۰ دقیقه تمرین زبان", emoji: "🗣️" },
        ],
      },
      {
        id: "learning-books",
        title: "کتاب‌خوانی",
        emoji: "📖",
        hint: "کتاب ماه و خلاصه‌نویسی",
        items: [
          { type: "task", title: "انتخاب کتاب ماه", priority: 2 },
          { type: "task", title: "خلاصه‌نویسی فصل اول کتاب", priority: 3 },
          { type: "note", title: "یادداشت‌های کتاب", body: "نکته‌های کلیدی هر کتاب را اینجا بنویس." },
        ],
      },
      {
        id: "learning-courses",
        title: "دوره‌ها و آزمون",
        emoji: "🎓",
        hint: "ثبت‌نام دوره و مرور هفتگی",
        items: [
          { type: "task", title: "ثبت‌نام در دوره آنلاین", priority: 1 },
          { type: "task", title: "مرور هفتگی یادداشت‌ها", priority: 2, repeat: "weekly" },
          { type: "date", title: "زمان آزمون / امتحان", category: "other", repeatYearly: false },
        ],
      },
      {
        id: "learning-growth",
        title: "رشد فردی",
        emoji: "🌱",
        hint: "بازبینی ماهانه اهداف و یادگیری‌ها",
        items: [
          { type: "task", title: "بازبینی ماهانهٔ اهداف رشد", priority: 2, repeat: "monthly" },
          { type: "habit", title: "نوشتن ۳ نکتهٔ یادگرفته‌شده", emoji: "✍️" },
        ],
      },
    ],
  },
  {
    id: "finance",
    path: "/area/finance",
    label: "مالی و سرمایه‌گذاری",
    emoji: "💰",
    icon: "wallet",
    tagline: "بودجه، پس‌انداز، اقساط و سبد سرمایه‌گذاری",
    gradient: "from-yellow-500 to-amber-600",
    taskCategory: "مالی",
    templates: [
      {
        id: "finance-budget",
        title: "بودجه‌بندی ماهانه",
        shortLabel: "بودجه‌بندی",
        emoji: "📊",
        hint: "ثبت هزینه‌ها و بازبینی بودجه",
        items: [
          { type: "task", title: "ثبت همهٔ هزینه‌های هفته", priority: 2, repeat: "weekly" },
          { type: "task", title: "بررسی بودجهٔ ماه", priority: 1, repeat: "monthly" },
          { type: "periodic", title: "تمدید اشتراک سرویس‌های دیجیتال", emoji: "🔁", intervalDays: 30 },
        ],
      },
      {
        id: "finance-saving",
        title: "پس‌انداز و سرمایه‌گذاری",
        shortLabel: "پس‌انداز",
        emoji: "📈",
        hint: "پس‌انداز ماهانه و بررسی سبد",
        items: [
          { type: "habit", title: "پس‌انداز ماهانه", emoji: "🏦" },
          { type: "task", title: "بررسی سبد سرمایه‌گذاری", priority: 2, repeat: "monthly" },
          { type: "note", title: "استراتژی سرمایه‌گذاری", body: "هدف، افق زمانی و میزان ریسک خودت را اینجا بنویس." },
        ],
      },
      {
        id: "finance-debt",
        title: "بدهی و اقساط",
        emoji: "🏦",
        hint: "یادآور قسط وام و پرداخت بدهی",
        items: [
          { type: "periodic", title: "پرداخت قسط وام", emoji: "🏦", intervalDays: 30 },
          { type: "date", title: "موعد پرداخت بدهی", category: "installment", repeatYearly: false },
          { type: "date", title: "سررسید چک پرداختی", category: "installment", repeatYearly: false },
          { type: "date", title: "سررسید چک دریافتی", category: "installment", repeatYearly: false },
        ],
      },
      {
        id: "finance-cards",
        title: "کارت‌های بانکی",
        shortLabel: "کارت‌های بانکی",
        emoji: "💳",
        hint: "اطلاعات کارت بانکی، تصویر آن و یادآور انقضا و تمدید خودکار",
        items: [
          { type: "date", title: "انقضای کارت بانکی اصلی", category: "document", repeatYearly: false },
          { type: "date", title: "انقضای کارت بانکی دوم", category: "document", repeatYearly: false },
          { type: "date", title: "انقضای کارت بانکی سوم", category: "document", repeatYearly: false },
          { type: "date", title: "انقضای کارت اعتباری / هدیه", category: "document", repeatYearly: false },
          { type: "task", title: "درخواست صدور کارت جدید پیش از انقضا", priority: 2 },
          { type: "note", title: "فهرست کارت‌های بانکی", body: "نام بانک، چهار رقم آخر کارت، شمارهٔ حساب و تاریخ انقضا را اینجا بنویس (رمزها را هرگز ننویس)." },
        ],
      },
      {
        id: "finance-insurance",
        title: "بیمه و مالیات",
        emoji: "🧾",
        hint: "بیمهٔ عمر، درمان و مالیات",
        items: [
          { type: "date", title: "تمدید بیمهٔ عمر", category: "insurance", repeatYearly: true },
          { type: "date", title: "تمدید بیمهٔ درمان", category: "insurance", repeatYearly: true },
          { type: "date", title: "پرداخت مالیات", category: "other", repeatYearly: true },
        ],
      },
    ],
  },
];

/* ---------- خروجی‌های یکپارچه برای جلوگیری از لیست‌های تکراری ---------- */

export type PeriodicTemplateEntry = TemplateNames & { emoji: string; km?: number; days?: number };
export type DateTemplateEntry = { title: string; category: DateCategory; yearly?: boolean; validityYears?: number };

/** همهٔ سرویس‌های دوره‌ای خودرو از همان الگوی واحد گاراژ */
export function getVehiclePeriodicTemplates(): PeriodicTemplateEntry[] {
  const tpl = AREAS.find((a) => a.id === "garage")?.templates.find((t) => t.id === "garage-service");
  if (!tpl) return [];
  return tpl.items
    .filter((it): it is Extract<AreaTemplateItem, { type: "periodic" }> => it.type === "periodic")
    .map((it) => ({ emoji: it.emoji, title: it.title, aliases: it.aliases, km: it.intervalKm, days: it.intervalDays }));
}

/** همهٔ سرویس‌های دوره‌ای عمومی از بخش‌های دیگر (منزل، سلامت، شخصی، خانواده، مالی) */
export function getGeneralPeriodicTemplates(): PeriodicTemplateEntry[] {
  const seen = new Set<string>();
  const out: PeriodicTemplateEntry[] = [];
  for (const area of AREAS) {
    if (area.id === "garage") continue;
    for (const t of area.templates) {
      for (const it of t.items) {
        if (it.type !== "periodic" || seen.has(it.title)) continue;
        seen.add(it.title);
        out.push({ emoji: it.emoji, title: it.title, km: it.intervalKm, days: it.intervalDays });
      }
    }
  }
  return out;
}

/** مدارک و بیمه‌های خودرو از الگوی واحد گاراژ */
export function getGarageDateTemplates(): DateTemplateEntry[] {
  const tpl = AREAS.find((a) => a.id === "garage")?.templates.find((t) => t.id === "garage-papers");
  if (!tpl) return [];
  return tpl.items
    .filter((it): it is Extract<AreaTemplateItem, { type: "date" }> => it.type === "date")
    .map((it) => ({ title: it.title, category: it.category, yearly: it.repeatYearly, validityYears: it.validityYears }));
}

/** مناسبت‌های شخصی/خانوادگی برای صفحهٔ مناسبت‌ها (از همان منبع واحد بخش‌ها) */
export function getOccasionTemplates(): DateTemplateEntry[] {
  const seen = new Set<string>();
  const out: DateTemplateEntry[] = [];
  for (const areaId of ["family", "personal"] as AreaId[]) {
    const area = AREAS.find((a) => a.id === areaId);
    if (!area) continue;
    for (const t of area.templates) {
      for (const it of t.items) {
        if (it.type !== "date") continue;
        if (!["birthday", "document", "other"].includes(it.category)) continue;
        if (seen.has(it.title)) continue;
        seen.add(it.title);
        out.push({ title: it.title, category: it.category, yearly: it.repeatYearly, validityYears: it.validityYears });
      }
    }
  }
  return out;
}

/** پیشنهادهای عادت در صفحهٔ عادت‌ها (از همان منبع واحد بخش‌ها) */
export function getHabitSuggestions(): [string, string][] {
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const area of AREAS) {
    for (const t of area.templates) {
      for (const it of t.items) {
        if (it.type !== "habit" || seen.has(it.title)) continue;
        seen.add(it.title);
        out.push([it.emoji, it.title]);
      }
    }
  }
  return out;
}

export const AREA_IDS = AREAS.map((a) => a.id);

export function isAreaId(v: unknown): v is AreaId {
  return typeof v === "string" && (AREA_IDS as string[]).includes(v);
}

export function findArea(id: string): Area | undefined {
  return AREAS.find((a) => a.id === id);
}

/** دسته‌بندی‌های کارها، هزینه‌ها و درآمدها به بخش‌ها */
const CATEGORY_AREA: Record<string, AreaId> = {
  شخصی: "personal",
  کار: "work",
  خانه: "home",
  خرید: "home",
  سلامت: "health",
  مالی: "finance",
  خودرو: "garage",
  خانواده: "family",
  یادگیری: "learning",
  سایر: "personal",
  خوراک: "home",
  حمل‌ونقل: "garage",
  "خانه و اجاره": "home",
  قبوض: "home",
  "سلامت و خانه": "health",
  تفریح: "personal",
  آموزش: "learning",
  اقساط: "finance",
  "هدیه و خیریه": "family",
  حقوق: "work",
  "کار آزاد": "work",
  هدیه: "family",
  سرمایه‌گذاری: "finance",
};

const DATE_AREA: Record<DateCategory, AreaId> = {
  insurance: "finance",
  inspection: "garage",
  bill: "home",
  birthday: "family",
  document: "personal",
  installment: "finance",
  other: "personal",
};

export type AreaCollection = "tasks" | "txns" | "dates" | "periodic" | "vehicles" | "logs" | "homeItems" | "bankCards" | "personalDocuments" | "habits" | "shop" | "notes";

type AreaItemLike = { id: string; category?: string; vehicleId?: string | null; cardId?: string | null; areaTab?: string; title?: string; templateTitle?: string };

/** بخش هر مورد: اول انتقال صریح کاربر، بعد قاعدهٔ پیش‌فرض همان نوع داده */
export function areaOfItem(collection: AreaCollection, item: AreaItemLike, overrides: Record<string, string> = {}): AreaId {
  const forced = overrides[item.id];
  if (isAreaId(forced)) return forced;
  const tab = item.areaTab && AREAS.find(a => a.templates.some(t => t.id === item.areaTab))?.id;
  if (tab && !item.vehicleId && !item.cardId) return tab;
  switch (collection) {
    case "vehicles":
    case "logs":
      return "garage";
    case "homeItems":
      return "home";
    case "bankCards":
      return "finance";
    case "personalDocuments":
      return "personal";
    case "dates": {
      if (item.vehicleId) return "garage";
      if (item.cardId) return "finance";
      const area = DATE_AREA[item.category as DateCategory];
      return isAreaId(area) ? area : "personal";
    }
    case "periodic": {
      if (item.vehicleId) return "garage";
      const needle = (item.templateTitle ?? item.title ?? "").trim();
      if (needle) {
        const fromTpl = AREAS.find((a) => a.id !== "garage" && a.templates.some((t) => t.items.some((ti) => ti.type === "periodic" && ti.title === needle)))?.id;
        if (fromTpl) return fromTpl;
      }
      return "personal";
    }
    case "tasks":
      if (item.cardId) return "finance";
      return isAreaId(CATEGORY_AREA[item.category ?? ""]) ? CATEGORY_AREA[item.category ?? ""] : "personal";
    case "txns": {
      const area = CATEGORY_AREA[item.category ?? ""];
      return isAreaId(area) ? area : "personal";
    }
    default:
      return "personal";
  }
}

/** تعیین اینکه یک مورد متعلق به کدام تب از بخش زندگی است */
export function resolveItemAreaTab(
  area: Area,
  kind: AreaTemplateItem["type"],
  item: { title?: string; templateTitle?: string; areaTab?: string; cardId?: string | null; category?: string },
): string | undefined {
  if (item.areaTab && area.templates.some((t) => t.id === item.areaTab)) return item.areaTab;
  if (item.cardId && area.id === "finance") return "finance-cards";
  const identity = item.templateTitle?.trim() || item.title?.trim();
  if (area.id === "garage") {
    if (kind === "periodic") return "garage-service";
    if (kind === "task" && (identity === LEGACY_WINTER_BATTERY || identity === LEGACY_WINTER_WIPERS)) return "garage-winter";
  }
  if (identity) {
    const exact = area.templates.find((t) => t.items.some((it) => it.type === kind && matchesTemplateTitle(it, identity)));
    if (exact) return exact.id;
  }
  const title = (item.title ?? "").trim();
  if (title) {
    for (const t of area.templates) {
      if (t.items.some((ti) => ti.type === kind && (title.includes(ti.title) || (ti.title.includes(title) && title.length >= 6)))) {
        return t.id;
      }
    }
    // تطبیق کلیدواژه‌ای ساده برای موارد قدیمی‌تر که عنوان دلخواه دارند
    const rules: [string, RegExp][] = [
      ["personal-documents", /شناسنامه|کارت ملی|گذرنامه|سند ازدواج/],
      ["garage-winter", /زمستان|ضدیخ|زنجیر|بخار|برف/],
      ["garage-trip", /سفر|زاپاس|مثلث|کمک‌های اولیه|بکسل|جک/],
      ["garage-papers", /بیمه|معاینه|خلافی|گواهینامه|سند|راهور|کارت سوخت|عوارض/],
      ["garage-service", /روغن|فیلتر|لنت|لاستیک|تسمه|شمع|وایر|کوئل|کویل|انژکتور|باتری|دینام|کولر|بالانس|گیربکس|کلاچ|پلوس|گاردان|دیسک ترمز|کمک‌فنر|جلوبندی|سیبک|بلبرینگ|ترموستات|رادیاتور|ضدیخ|برف‌پاک‌کن|دریچه گاز/],
      ["home-bills", /قبض|برق|گاز|آب|شارژ ساختمان|اینترنت|تلفن/],
      ["home-docs", /اجاره‌نامه|قرارداد|مالک|سند خانه/],
      ["home-clean", /نظافت|پرده|روتختی|تمیز/],
      ["home-maintenance", /کولر|پکیج|بویلر|تصفیه|آبگرمکن|آتش‌نشانی|ریموت|یخچال|لباسشویی|ظرفشویی/],
      ["home-shopping", /خرید|غذایی|شوینده|میوه|سبزی|دستمال/],
      ["finance-cards", /کارت\s*(بانک|اعتباری|هدیه|حقوق)?|انقضای کارت|صدور مجدد/],
      ["finance-debt", /قسط|وام|بدهی|طلب/],
      ["finance-insurance", /بیمه|مالیات/],
      ["finance-saving", /پس‌انداز|سرمایه‌گذاری|سبد|سهام|طلا/],
      ["finance-budget", /بودجه|هزینه|درآمد/],
      ["health-gym", /باشگاه|بدنسازی|تمرین|وزن|کاردیو|مربی|هالتر|دمبل/],
      ["health-sleep", /خواب|مدیتیشن|آرامش/],
      ["health-food", /تغذیه|آب|سبزی|میوه|غذای سالم|سیگار/],
      ["health-checkups", /معاینه|چکاپ|آزمایش|دندان|چشم|مسواک/],
      ["health-sport", /پیاده‌روی|ورزش|دویدن|کشش/],
      ["family-friends", /دوست|دورهمی|کافه/],
      ["family-pet", /حیوان|سگ|گربه|واکسن|دامپزشک/],
      ["family-kids", /فرزند|بچه|مدرسه|کارنامه/],
      ["family-events", /تولد|سالگرد|عید|مناسبت/],
    ];
    for (const [tabId, re] of rules) {
      if (area.templates.some((t) => t.id === tabId) && re.test(title)) return tabId;
    }
  }
  return undefined;
}

/** برچسب کوتاه یک الگو برای نمایش در نوار تب‌های افقی */
export const templateTabLabel = (t: AreaTemplate) => `${t.emoji} ${t.shortLabel ?? t.title}`;
