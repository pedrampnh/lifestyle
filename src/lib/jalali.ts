// تبدیل تاریخ میلادی ⇄ شمسی و ابزارهای تاریخ (بدون وابستگی خارجی)
const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;

const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy: number, withoutLeap?: boolean) {
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (withoutLeap) return { gy, march, leap: 0 };
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy, true);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const WEEKDAYS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
export const WEEKDAYS_SHORT = ["ی", "د", "س", "چ", "پ", "ج", "ش"];

export function isJalaliLeap(jy: number) {
  return jalCal(jy).leap === 0;
}
export function jalaliMonthLength(jy: number, jm: number) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`;
}
export function parseISO(iso: string) {
  // ورودی می‌تواند ISO کامل باشد (مثل زمان آخرین ویرایش)؛ فقط بخش تاریخ را می‌گیریم
  const [datePart] = iso.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  return { y, m, d };
}
export function todayISO(n = new Date()) {
  return toISO(n.getFullYear(), n.getMonth() + 1, n.getDate());
}
export function localDateOf(timestamp: string) {
  if (!timestamp.includes("T")) return timestamp;
  const d = new Date(timestamp);
  return Number.isFinite(d.getTime()) ? todayISO(d) : "";
}
export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { y, m, d } = parseISO(value);
  return y >= 1000 && y < 3800 && new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value;
}
export function isoToJalali(iso: string) {
  const { y, m, d } = parseISO(iso);
  return d2j(g2d(y, m, d));
}
export function jalaliToISO(jy: number, jm: number, jd: number) {
  const g = d2g(j2d(jy, jm, jd));
  return toISO(g.gy, g.gm, g.gd);
}
function utc(iso: string) {
  const { y, m, d } = parseISO(iso);
  return Date.UTC(y, m - 1, d);
}
export function addDays(iso: string, n: number) {
  const dt = new Date(utc(iso) + n * 86400000);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
export function diffDays(a: string, b: string) {
  // a - b به روز
  return Math.round((utc(a) - utc(b)) / 86400000);
}
export function weekdayIndex(iso: string) {
  return new Date(utc(iso)).getUTCDay();
}
export function addJalaliMonths(iso: string, n: number, anchorDay?: number) {
  const j = isoToJalali(iso);
  const total = Math.max(0, j.jy * 12 + (j.jm - 1) + n);
  const jy = Math.floor(total / 12);
  const jm = (total % 12) + 1;
  const jd = Math.min(anchorDay ?? j.jd, jalaliMonthLength(jy, jm));
  return jalaliToISO(jy, jm, jd);
}

/** Always project from the original day so 30 Esfand returns in a leap year. */
export function anniversary(iso: string, year: number) {
  const { jy, jm, jd } = isoToJalali(iso);
  if (year < jy) return undefined;
  return jalaliToISO(year, jm, Math.min(jd, jalaliMonthLength(year, jm)));
}

export function nextAnniversary(iso: string, today: string) {
  if (iso >= today) return iso;
  const { jy } = isoToJalali(today);
  const date = anniversary(iso, jy);
  return date && date >= today ? date : anniversary(iso, jy + 1) ?? iso;
}

const faDigits = "۰۱۲۳۴۵۶۷۸۹";
export function fa(v: string | number) {
  return String(v).replace(/\d/g, (d) => faDigits[Number(d)]);
}
export function formatJalali(iso?: string | null, opts?: { weekday?: boolean; short?: boolean }) {
  if (!iso) return "—";
  const parsed = parseISO(iso);
  if (!parsed.y || !parsed.m || !parsed.d || Number.isNaN(parsed.y) || Number.isNaN(parsed.m) || Number.isNaN(parsed.d)) return "—";
  const j = isoToJalali(iso);
  if (opts?.short) return fa(`${j.jy}/${pad(j.jm)}/${pad(j.jd)}`);
  const base = `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`;
  return fa(opts?.weekday ? `${WEEKDAYS[weekdayIndex(iso)]} ${base}` : base);
}
export function monthKey(iso: string) {
  const j = isoToJalali(iso);
  return `${j.jy}-${pad(j.jm)}`;
}
export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return fa(`${JALALI_MONTHS[m - 1]} ${y}`);
}
export function relativeDays(iso: string, today = todayISO()) {
  const d = diffDays(iso, today);
  if (d === 0) return "امروز";
  if (d === 1) return "فردا";
  if (d === -1) return "دیروز";
  if (d > 0) return `${fa(d)} روز دیگر`;
  return `${fa(-d)} روز پیش`;
}
