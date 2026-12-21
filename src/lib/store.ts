// فروشگاه داده‌ی آفلاین: همه‌چیز در حافظه + ذخیره در IndexedDB
import { useSyncExternalStore } from "react";
import { addDays, addJalaliMonths, jalaliMonthLength, jalaliToISO, todayISO } from "./jalali";
import { DEFAULT_AREA_ORDER, DEFAULT_BOTTOM_NAV, DEFAULT_HOME_SHORTCUTS, sanitizeAreaOrder, sanitizeBottomNav, sanitizeHomeCards, sanitizeHomeShortcuts, type HomeCardId } from "./config";
import { isLicenseTitle, LEGACY_LICENSE_VALIDITY_YEARS } from "./date-rules";
import { getPersonalDocumentType, type PersonalDocument, type PersonalDocumentKind } from "./personal-documents";
import type { ItemDetails } from "./item-fields";
export type { HomeCardId } from "./config";

export type Priority = 1 | 2 | 3;
export type Repeat = "none" | "daily" | "weekly" | "monthly" | "yearly";

export type Task = {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  time?: string;
  priority: Priority;
  category: string;
  done: boolean;
  doneAt?: string;
  status?: "todo" | "doing";
  repeat: Repeat;
  subtasks: { id: string; t: string; done: boolean }[];
  /** شناسهٔ کارت بانکی مرتبط (برای کار خودکار درخواست صدور کارت جدید) */
  cardId?: string | null;
  /** تب/الگوی مرتبط در صفحهٔ بخش زندگی (برای دسته‌بندی یکپارچه) */
  areaTab?: string;
  /** عنوان الگوی اصلی برای حفظ فیلدهای اختصاصی حتی پس از تغییر عنوان */
  templateTitle?: string;
  /** مقادیر فیلدهای اختصاصی همان الگو (همه به‌صورت رشته؛ سازگار با نسخه‌های قبلی) */
  details?: ItemDetails;
  createdAt: string;
};
export type Vehicle = {
  id: string;
  /** نام دلخواه؛ اگر خالی باشد از سازنده و مدل ساخته می‌شود */
  name: string;
  /** سازنده به فارسی (برای نمایش) */
  brand?: string;
  /** سازنده به انگلیسی (برای جستجوی عکس) */
  brandEn?: string;
  /** مدل، مثلاً ۲۰۶ تیپ ۵ */
  model?: string;
  plate?: string;
  /** شماره شاسی / VIN هفده‌کاراکتری */
  vin?: string;
  year?: string;
  /** رنگ به فارسی؛ اگر رنگ فهرست نباشد همان متن ذخیره می‌شود */
  color?: string;
  fuel?: string;
  odometer: number;
  notes?: string;
  /** عکس خودرو: آدرس تصویر یا داده‌ی فشرده‌ی آپلودی */
  photoUrl?: string;
  /** صفحهٔ منبع عکس (برای اعتباردهی) */
  photoSource?: string;
  /** روش ساخت عکس گاراژ */
  photoProvider?: "ai" | "template" | "commons" | "manual";
  /** عبارتی که عکس را با آن پیدا کردیم */
  photoQuery?: string;
  createdAt: string;
};
export type Periodic = {
  id: string;
  vehicleId?: string | null;
  title: string;
  emoji?: string;
  intervalKm?: number;
  intervalDays?: number;
  lastDate?: string;
  lastKm?: number;
  notes?: string;
  areaTab?: string;
  templateTitle?: string;
  /** مشخصات اختصاصی سرویس/مورد دوره‌ای */
  details?: ItemDetails;
  createdAt: string;
};
export type LogEntry = {
  id: string;
  /** خالی بودن یعنی مورد هنوز به خودروی خاصی متصل نشده است. */
  vehicleId?: string | null;
  kind: "service" | "repair" | "other";
  title: string;
  /** نماد اختصاصی مورد؛ مثل سرویس‌های دوره‌ای */
  emoji?: string;
  /** عنوان اصلی الگو؛ برای تشخیص و گروه‌بندی حتی بعد از ویرایش عنوان */
  templateTitle?: string;
  date: string;
  km?: number;
  cost?: number;
  place?: string;
  notes?: string;
  /** شناسهٔ تراکنش مالی مرتبط (اگر هزینه در بخش مالی هم ثبت شده باشد) */
  txnId?: string;
  /** مشخصات اختصاصی تعمیر/سرویس/مورد */
  details?: ItemDetails;
  createdAt: string;
};
export type DateCategory = "insurance" | "inspection" | "bill" | "birthday" | "document" | "installment" | "other";
export type ImportantDate = {
  id: string;
  title: string;
  date: string;
  category: DateCategory;
  vehicleId?: string | null;
  /** شناسهٔ کارت بانکی مرتبط (برای یادآوری خودکار تاریخ انقضا) */
  cardId?: string | null;
  /** شناسهٔ سند شخصی مرتبط؛ این تاریخ فقط یادآور انقضای همان سند است */
  documentId?: string;
  repeatYearly: boolean;
  amount?: number;
  notes?: string;
  /** عکس سند (JPEG فشرده به صورت data URL) */
  photo?: string;
  /** اعتبار گواهینامه؛ موارد جدید ۵ و موارد قدیمی ۱۰ سال */
  validityYears?: number;
  areaTab?: string;
  templateTitle?: string;
  /** مشخصات اختصاصی الگو (شماره بیمه‌نامه، کد ملی، شناسه قبض و…) */
  details?: ItemDetails;
  createdAt: string;
};
export type ShopItem = {
  id: string;
  title: string;
  price?: number;
  qty: number;
  priority: Priority;
  store?: string;
  link?: string;
  notes?: string;
  kind: "need" | "wish";
  bought: boolean;
  boughtAt?: string;
  /** شناسهٔ تراکنش مالی مرتبط با خرید */
  txnId?: string;
  areaTab?: string;
  templateTitle?: string;
  /** مشخصات اختصاصی الگوی خرید */
  details?: ItemDetails;
  createdAt: string;
};
export type Habit = { id: string; title: string; emoji: string; days: string[]; areaTab?: string; templateTitle?: string; details?: ItemDetails; createdAt: string };
export type Txn = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  date: string;
  note?: string;
  createdAt: string;
};
export type Debt = {
  id: string;
  person: string;
  amount: number;
  direction: "owe" | "owed";
  due?: string;
  note?: string;
  settled: boolean;
  createdAt: string;
};
export type Note = { id: string; title: string; body: string; color: string; pinned: boolean; areaTab?: string; templateTitle?: string; details?: ItemDetails; createdAt: string; updatedAt: string };
export type BankCard = {
  id: string;
  /** نام بانک (مثلاً ملت، ملی ایران، سامان…) */
  bank: string;
  /** عنوان دلخواه روی کارت (مثلاً کارت حقوق، پس‌انداز) */
  label?: string;
  /** نام صاحب کارت */
  holder?: string;
  /** شماره کارت ۱۶ رقمی (فقط رقم انگلیسی) */
  cardNumber: string;
  /** شماره حساب (اختیاری) */
  accountNumber?: string;
  /** شمارهٔ شبا به‌صورت IR + ۲۴ رقم (اختیاری) */
  sheba?: string;
  /** کد CVV2 (اختیاری، صرفاً روی همین دستگاه ذخیره می‌شود) */
  cvv?: string;
  /** سال انقضای شمسی (مثلاً 1407) */
  expYear: number;
  /** ماه انقضای شمسی (۱ تا ۱۲) */
  expMonth: number;
  /** کلید رنگ پایهٔ کارت (برای طرح ساده و راهنمای رنگ هوش مصنوعی) */
  theme?: string;
  /** حالت طرح: «ai» = پس‌زمینهٔ ساخته‌شده با هوش مصنوعی شبیه کارت واقعی بانک، «color» = رنگ ساده */
  designMode?: "ai" | "color";
  /** تصویر پس‌زمینهٔ کارت (فقط هنر انتزاعی بدون هیچ متن یا عدد؛ شماره و نام روی آن توسط خود برنامه چاپ می‌شود) */
  designUrl?: string;
  /** کلید بانک + رنگ + سبک؛ برای استفادهٔ دوباره از طرح و جلوگیری از مصرف سهمیه */
  designKey?: string;
  notes?: string;
  createdAt: string;
};
export type HomeShortcutSetting = { path: string; emoji: string; label: string };

/** وسایل و بخش‌های خانه (مثل یخچال، بویلر، کولر) که مثل خودروهای گاراژ سرویس و گارانتی دارند */
export type HomeItem = {
  id: string;
  name: string;
  /** نوع وسیله، مثلاً یخچال یا بویلر */
  kind: string;
  brand?: string;
  model?: string;
  /** اتاق یا محل نصب، مثلاً آشپزخانه */
  location?: string;
  purchaseDate?: string;
  warrantyUntil?: string;
  /** فاصلهٔ سرویس بر حسب روز؛ خالی یعنی سرویس دوره‌ای ندارد */
  serviceEveryDays?: number;
  lastServiceDate?: string;
  cost?: number;
  notes?: string;
  createdAt: string;
};

export type Settings = {
  theme: "system" | "light" | "dark";
  notify: boolean;
  lastBackup: string;
  budget: number;
  bottomNav: string[];
  homeShortcuts: HomeShortcutSetting[];
  homeCards: HomeCardId[];
  taskCategories: string[];
  expenseCategories: string[];
  incomeCategories: string[];
  /** انتقال دستی هر مورد به یک بخش: شناسهٔ مورد → شناسهٔ بخش */
  areaOverrides: Record<string, string>;
  /** ترتیب ۸ بخش در خانه و منوی کشویی */
  areaOrder: string[];
  /** پیش‌فرض باز بودن الگوها؛ به‌صورت پیش‌فرض بسته است */
  templatesOpenByDefault: boolean;
};

export type Data = {
  tasks: Task[];
  vehicles: Vehicle[];
  periodic: Periodic[];
  logs: LogEntry[];
  dates: ImportantDate[];
  shop: ShopItem[];
  habits: Habit[];
  txns: Txn[];
  debts: Debt[];
  notes: Note[];
  homeItems: HomeItem[];
  bankCards: BankCard[];
  personalDocuments: PersonalDocument[];
  settings: Settings;
};
export type CollKey = Exclude<keyof Data, "settings">;
type Item<K extends CollKey> = Data[K][number];
export type NewItem<K extends CollKey> = Omit<Item<K>, "id" | "createdAt">;

export const DEFAULT_TASK_CATEGORIES = ["شخصی", "کار", "خانه", "خرید", "سلامت", "مالی", "خودرو", "خانواده", "یادگیری", "سایر"];
export const DEFAULT_EXPENSE_CATEGORIES = ["خوراک", "حمل‌ونقل", "خودرو", "خانه و اجاره", "قبوض", "خرید", "سلامت و خانه", "تفریح", "آموزش", "اقساط", "هدیه و خیریه", "سایر"];
export const DEFAULT_INCOME_CATEGORIES = ["حقوق", "کار آزاد", "هدیه", "سرمایه‌گذاری", "سایر"];

export const defaultSettings: Settings = {
  theme: "system",
  notify: false,
  lastBackup: "",
  budget: 0,
  bottomNav: [...DEFAULT_BOTTOM_NAV],
  homeShortcuts: [...DEFAULT_HOME_SHORTCUTS],
  homeCards: ["tasks", "money", "shop", "dates"],
  taskCategories: DEFAULT_TASK_CATEGORIES,
  expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
  incomeCategories: DEFAULT_INCOME_CATEGORIES,
  areaOverrides: {},
  areaOrder: [...DEFAULT_AREA_ORDER],
  templatesOpenByDefault: false,
};
const emptyData = (): Data => ({
  tasks: [],
  vehicles: [],
  periodic: [],
  logs: [],
  dates: [],
  shop: [],
  habits: [],
  txns: [],
  debts: [],
  notes: [],
  homeItems: [],
  bankCards: [],
  personalDocuments: [],
  settings: { ...defaultSettings },
});
export const DATA_KEYS = Object.keys(emptyData()) as (keyof Data)[];

type State = Data & { ready: boolean };
const serverState: State = { ...emptyData(), ready: false };
let state: State = serverState;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => sel(state),
    () => sel(serverState),
  );
}
export const useData = <K extends keyof Data>(k: K): Data[K] => useStore((s) => s[k]);
export const useReady = () => useStore((s) => s.ready);

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/* ---------- IndexedDB ---------- */
const DB_NAME = "zendegi-yar";
const STORE = "kv";
function openDB(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGetAll(): Promise<Record<string, unknown>> {
  const db = await openDB();
  return new Promise((res, rej) => {
    const out: Record<string, unknown> = {};
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (c) {
        out[String(c.key)] = c.value;
        c.continue();
      } else res(out);
    };
    req.onerror = () => rej(req.error);
  });
}
async function idbPutMany(entries: [string, unknown][]) {
  const db = await openDB();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, "readwrite");
    const st = tx.objectStore(STORE);
    entries.forEach(([k, v]) => st.put(v, k));
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

const dirty = new Set<keyof Data>();
let timer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist(keys: (keyof Data)[]) {
  keys.forEach((k) => dirty.add(k));
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 120);
}
async function flush() {
  const keys = [...dirty];
  dirty.clear();
  const entries = keys.map((k) => [k, state[k]] as [string, unknown]);
  try {
    await idbPutMany(entries);
  } catch {
    try {
      entries.forEach(([k, v]) => localStorage.setItem("zy:" + k, JSON.stringify(v)));
    } catch {}
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (dirty.size) void flush();
  });
}

let initPromise: Promise<void> | null = null;
export function initStore() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    let stored: Record<string, unknown> = {};
    try {
      stored = await idbGetAll();
    } catch {
      DATA_KEYS.forEach((k) => {
        try {
          const v = localStorage.getItem("zy:" + k);
          if (v) stored[k] = JSON.parse(v);
        } catch {}
      });
    }
    // داده‌های ذخیره‌شده را نرمال می‌کنیم تا یک رکورد خراب کل برنامه را از کار نیندازد
    state = { ...normalizeData(stored), ready: true };
    if (removedLegacyPhotos) schedulePersist(["vehicles"]);
    if (migratedLegacyDocuments) schedulePersist(["personalDocuments", "dates"]);
    emit();
    try {
      await navigator.storage?.persist?.();
    } catch {}
  })();
  return initPromise;
}

function setState(patch: Partial<Data>) {
  state = { ...state, ...patch };
  schedulePersist(Object.keys(patch) as (keyof Data)[]);
  emit();
}

/* ---------- عملیات عمومی ---------- */
export function addItem<K extends CollKey>(k: K, item: NewItem<K>): string {
  const id = uid();
  const full = { ...item, id, createdAt: new Date().toISOString() } as unknown as Item<K>;
  setState({ [k]: [full, ...(state[k] as Item<K>[])] } as Partial<Data>);
  return id;
}
export function updateItem<K extends CollKey>(k: K, id: string, patch: Partial<Item<K>>) {
  setState({
    [k]: (state[k] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...patch } : x)),
  } as Partial<Data>);
}
export function removeItem(k: CollKey, id: string) {
  const patch: Partial<Data> = { [k]: (state[k] as { id: string }[]).filter((x) => x.id !== id) } as Partial<Data>;
  if (k === "vehicles") {
    patch.periodic = state.periodic.filter((x) => x.vehicleId !== id);
    patch.logs = state.logs.filter((x) => x.vehicleId !== id);
    patch.dates = state.dates.filter((x) => x.vehicleId !== id);
  }
  if (k === "bankCards") {
    patch.dates = state.dates.filter((x) => x.cardId !== id);
    patch.tasks = state.tasks.filter((x) => x.cardId !== id);
  }
  if (k === "personalDocuments") {
    // یادآور انقضای سند هم با خود سند حذف می‌شود.
    patch.dates = state.dates.filter((x) => x.documentId !== id);
  }
  setState(patch);
}

/* ---------- همگام‌سازی خودکار یادآوری انقضای کارت بانکی ---------- */
export function bankCardExpiryISO(card: Pick<BankCard, "expYear" | "expMonth">): string {
  const y = Math.max(1390, Math.min(1430, Math.round(card.expYear)));
  const m = Math.max(1, Math.min(12, Math.round(card.expMonth)));
  return jalaliToISO(y, m, jalaliMonthLength(y, m));
}

function syncBankCardLinks(card: BankCard) {
  const expiryISO = bankCardExpiryISO(card);
  const titleName = `${card.bank}${card.label ? ` (${card.label})` : ""}`;
  const last4 = card.cardNumber.slice(-4);
  const dateTitle = `انقضای کارت ${titleName}${last4 ? ` · ${last4}` : ""}`;
  const taskTitle = `درخواست صدور مجدد کارت ${titleName}`;
  const renewDue = addDays(expiryISO, -30);

  const existingDate = state.dates.find((d) => d.cardId === card.id);
  const dateNotes = last4 ? `چهار رقم آخر: ${last4}` : undefined;
  let linkedDateId = existingDate?.id;
  if (existingDate) {
    updateItem("dates", existingDate.id, { title: dateTitle, date: expiryISO, category: "document", repeatYearly: false, notes: dateNotes, areaTab: "finance-cards" });
  } else {
    linkedDateId = addItem("dates", { title: dateTitle, date: expiryISO, category: "document", repeatYearly: false, notes: dateNotes, cardId: card.id, areaTab: "finance-cards" });
  }

  const existingTask = state.tasks.find((t) => t.cardId === card.id && !t.done);
  let linkedTaskId = existingTask?.id;
  if (existingTask) {
    updateItem("tasks", existingTask.id, { title: taskTitle, due: renewDue, priority: 2, category: "مالی", areaTab: "finance-cards" });
  } else if (!state.tasks.some((t) => t.cardId === card.id && t.done && t.due && t.due >= renewDue)) {
    linkedTaskId = addItem("tasks", { title: taskTitle, due: renewDue, priority: 2, category: "مالی", done: false, repeat: "none", subtasks: [], cardId: card.id, areaTab: "finance-cards" });
  }

  const ovPatch: Record<string, string> = {};
  if (linkedDateId) ovPatch[linkedDateId] = "finance";
  if (linkedTaskId) ovPatch[linkedTaskId] = "finance";
  if (Object.keys(ovPatch).length) {
    setSettings({ areaOverrides: { ...state.settings.areaOverrides, ...ovPatch } });
  }
}

export function saveBankCard(input: NewItem<"bankCards">, existingId?: string): string {
  if (existingId) {
    updateItem("bankCards", existingId, input);
    const updated = state.bankCards.find((c) => c.id === existingId);
    if (updated) syncBankCardLinks(updated);
    return existingId;
  }
  const id = addItem("bankCards", input);
  const created = state.bankCards.find((c) => c.id === id);
  if (created) syncBankCardLinks(created);
  return id;
}
export function setSettings(p: Partial<Settings>) {
  setState({ settings: { ...state.settings, ...p } });
}
export function getState() {
  return state;
}

/* ---------- عملیات ویژه ---------- */
export function nextRepeat(due: string, r: Repeat) {
  if (r === "daily") return addDays(due, 1);
  if (r === "weekly") return addDays(due, 7);
  if (r === "monthly") return addJalaliMonths(due, 1);
  if (r === "yearly") return addJalaliMonths(due, 12);
  return due;
}
export function toggleTask(id: string) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  if (!t.done && t.repeat !== "none") {
    const base = t.due && t.due > todayISO() ? t.due : t.due ?? todayISO();
    let nd = nextRepeat(base, t.repeat);
    while (nd < todayISO()) nd = nextRepeat(nd, t.repeat);
    addItem("tasks", { ...t, repeat: "none", done: true, doneAt: todayISO() } as NewItem<"tasks">);
    updateItem("tasks", id, { due: nd, subtasks: t.subtasks.map((s) => ({ ...s, done: false })) });
    return;
  }
  updateItem("tasks", id, { done: !t.done, doneAt: !t.done ? todayISO() : undefined });
}
export function toggleHabitDay(id: string, day: string) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const days = h.days.includes(day) ? h.days.filter((d) => d !== day) : [...h.days, day];
  updateItem("habits", id, { days });
}
export function buyItem(id: string, bought: boolean, price?: number) {
  updateItem("shop", id, {
    bought,
    boughtAt: bought ? todayISO() : undefined,
    ...(bought ? {} : { txnId: undefined }),
    ...(price !== undefined ? { price } : {}),
  });
}

export function exportData(opts?: { includeCvv?: boolean }): string {
  const out: Record<string, unknown> = { app: "zendegi-yar", version: 1, exportedAt: new Date().toISOString() };
  DATA_KEYS.forEach((k) => {
    if (k === "bankCards" && !opts?.includeCvv) {
      out[k] = state.bankCards.map((c) => {
        if (!c.cvv) return c;
        const { cvv: _omit, ...rest } = c;
        return rest;
      });
    } else {
      out[k] = state[k];
    }
  });
  return JSON.stringify(out);
}
/* ---------- بازیابی با اعتبارسنجی ---------- */
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const COLLECTIONS = DATA_KEYS.filter((k) => k !== "settings") as Exclude<keyof Data, "settings">[];

function sanitizeStringList(v: unknown, fallback: string[]) {
  const arr = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 40)) : [];
  const uniq = Array.from(new Set(arr));
  return uniq.length ? uniq : fallback;
}

/** داده‌های خوانده‌شده از IndexedDB/localStorage را به شکل امن نرمال می‌کند. */
/** کارت‌های کارتونیِ قدیمی عکس واقعی نیستند؛ موقع بارگذاری برداشته می‌شوند تا عکس واقعی جایگزین شود. */
let removedLegacyPhotos = false;
let migratedLegacyDocuments = false;

/** رکوردهای تب اسناد در نسخهٔ قدیمی را به مدل اختصاصی سند تبدیل می‌کند. */
function migrateLegacyPersonalDocuments(out: Record<string, unknown>) {
  const dates = out.dates as ImportantDate[];
  const legacy = dates.filter((date) => date.areaTab === "personal-documents" && !date.documentId);
  if (!legacy.length) return;
  const documents = out.personalDocuments as PersonalDocument[];
  const ids = new Set(documents.map((document) => document.id));
  const additions: PersonalDocument[] = [];
  const links = new Map<string, { documentId: string; title: string }>();

  for (const date of legacy) {
    const cleaned = (date.title ?? "").replace(/^تمدید\s+/, "").trim();
    const kind: PersonalDocumentKind = cleaned.includes("گذرنامه")
      ? "passport"
      : cleaned.includes("کارت ملی")
        ? "national-card"
        : cleaned.includes("شناسنامه")
          ? "birth-certificate"
          : cleaned.includes("سند ازدواج")
            ? "marriage-certificate"
            : "other";
    const type = getPersonalDocumentType(kind);
    const title = kind === "other" ? cleaned || "سند شخصی" : type.label;
    const documentId = `document-${date.id}`;
    if (ids.has(documentId)) continue;
    ids.add(documentId);
    const preservedFields: Record<string, string> = {};
    if (date.details) {
      for (const [dk, dv] of Object.entries(date.details)) {
        const clean = String(dv ?? "").trim();
        if (clean) preservedFields[dk] = clean;
      }
    }
    if (date.amount && !preservedFields.amount) preservedFields.amount = String(date.amount);
    additions.push({
      id: documentId,
      kind,
      title,
      fields: preservedFields,
      photo: date.photo,
      notes: date.notes,
      expiryDate: date.date,
      areaTab: "personal-documents",
      createdAt: date.createdAt,
    });
    links.set(date.id, { documentId, title });
  }
  if (!additions.length) return;
  out.personalDocuments = [...documents, ...additions];
  out.dates = dates.map((date) => {
    const link = links.get(date.id);
    return link ? { ...date, documentId: link.documentId, title: `${link.title} · انقضا`, repeatYearly: false } : date;
  });
  migratedLegacyDocuments = true;
}

function stripLegacyPhotos(list: unknown[]): unknown[] {
  return list.map((x) => {
    if (!isObj(x) || x.photoProvider !== "template") return x;
    removedLegacyPhotos = true;
    return { ...x, photoUrl: undefined, photoSource: undefined, photoQuery: undefined, photoProvider: undefined };
  });
}

function normalizeData(raw: Record<string, unknown>): Data {
  const out = emptyData() as unknown as Record<string, unknown>;
  for (const k of DATA_KEYS) {
    if (k === "settings") continue;
    const v = raw[k];
    out[k] = Array.isArray(v) ? v.filter((x) => isObj(x) && typeof x.id === "string" && x.id !== "") : [];
  }
  out.vehicles = stripLegacyPhotos(out.vehicles as unknown[]);
  // گواهینامه هرگز سالانه تکرار نمی‌شود؛ رکوردهای قدیمی بدون فیلد اعتبار، ۱۰ ساله در نظر گرفته می‌شوند.
  out.dates = (out.dates as ImportantDate[]).map((d) =>
    isLicenseTitle(d.title)
      ? { ...d, repeatYearly: false, validityYears: d.validityYears ?? LEGACY_LICENSE_VALIDITY_YEARS }
      : d,
  );
  migrateLegacyPersonalDocuments(out);
  const s = raw.settings;
  const merged = { ...defaultSettings, ...(isObj(s) ? s : {}) } as Settings;
  merged.bottomNav = sanitizeBottomNav(merged.bottomNav);
  merged.homeShortcuts = sanitizeHomeShortcuts(merged.homeShortcuts);
  merged.homeCards = sanitizeHomeCards(merged.homeCards);
  merged.taskCategories = sanitizeStringList(merged.taskCategories, DEFAULT_TASK_CATEGORIES);
  merged.expenseCategories = sanitizeStringList(merged.expenseCategories, DEFAULT_EXPENSE_CATEGORIES);
  merged.incomeCategories = sanitizeStringList(merged.incomeCategories, DEFAULT_INCOME_CATEGORIES);
  if (!isObj(merged.areaOverrides)) merged.areaOverrides = {};
  merged.areaOrder = sanitizeAreaOrder(merged.areaOrder);
  merged.templatesOpenByDefault = merged.templatesOpenByDefault === true;
  out.settings = merged;
  return out as unknown as Data;
}

function checkCollection(k: string, v: unknown): Record<string, unknown>[] {
  if (!Array.isArray(v)) throw new Error(`بخش «${k}» در فایل معتبر نیست`);
  v.forEach((item, i) => {
    if (!isObj(item) || typeof item.id !== "string" || item.id === "") {
      throw new Error(`آیتم ${i + 1} در بخش «${k}» شناسه ندارد`);
    }
  });
  return v as Record<string, unknown>[];
}

export function importData(raw: string | Record<string, unknown>) {
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      throw new Error("فایل JSON معتبر نیست");
    }
  }
  if (!isObj(obj) || (obj.app !== undefined && obj.app !== "zendegi-yar")) {
    throw new Error("این فایل پشتیبان زندگی‌یار نیست");
  }
  const patch: Record<string, unknown> = {};
  for (const k of COLLECTIONS) {
    if (obj[k] !== undefined) patch[k] = checkCollection(k, obj[k]);
  }
  if (Array.isArray(patch.vehicles)) patch.vehicles = stripLegacyPhotos(patch.vehicles);
  if (obj.settings !== undefined) {
    if (!isObj(obj.settings)) throw new Error("بخش «settings» در فایل معتبر نیست");
    patch.settings = { ...defaultSettings, ...obj.settings };
  }
  if (!Object.keys(patch).length) throw new Error("هیچ داده‌ی معتبری در فایل پیدا نشد");
  const normalized = normalizeData({ ...state, ...patch } as Record<string, unknown>);
  const normalizedPatch: Partial<Data> = {};
  for (const k of Object.keys(patch) as (keyof Data)[]) {
    (normalizedPatch as Record<string, unknown>)[k] = normalized[k];
  }
  if (normalized.personalDocuments.length > (Array.isArray(patch.personalDocuments) ? patch.personalDocuments.length : state.personalDocuments.length)) {
    normalizedPatch.personalDocuments = normalized.personalDocuments;
    normalizedPatch.dates = normalized.dates;
  }
  setState(normalizedPatch);
}

export function wipeAll() {
  setState(emptyData());
}

/* ---------- محاسبات سرویس دوره‌ای ---------- */
export type DueStatus = "overdue" | "soon" | "ok" | "unknown";
export type DueInfo = {
  status: DueStatus;
  daysLeft?: number;
  kmLeft?: number;
  dueDate?: string;
  dueKm?: number;
  pct: number;
};
export function periodicInfo(p: Periodic, vehicle?: Vehicle | null, today = todayISO()): DueInfo {
  let daysLeft: number | undefined;
  let kmLeft: number | undefined;
  let dueDate: string | undefined;
  let dueKm: number | undefined;
  let pct = 0;
  let hasAny = false;
  let soon = false;
  let over = false;
  if (p.intervalDays && p.intervalDays > 0 && p.lastDate) {
    hasAny = true;
    dueDate = addDays(p.lastDate, p.intervalDays);
    const start = p.lastDate;
    const diff = Math.round((Date.parse(dueDate) - Date.parse(today)) / 86400000);
    daysLeft = diff;
    const used = Math.round((Date.parse(today) - Date.parse(start)) / 86400000);
    pct = Math.max(pct, (used / p.intervalDays) * 100);
    if (diff < 0) over = true;
    else if (diff <= Math.max(7, Math.round(p.intervalDays * 0.1))) soon = true;
  }
  if (p.intervalKm && p.intervalKm > 0 && p.lastKm !== undefined && vehicle) {
    hasAny = true;
    dueKm = p.lastKm + p.intervalKm;
    kmLeft = dueKm - vehicle.odometer;
    pct = Math.max(pct, ((vehicle.odometer - p.lastKm) / p.intervalKm) * 100);
    if (kmLeft < 0) over = true;
    else if (kmLeft <= Math.max(300, p.intervalKm * 0.1)) soon = true;
  }
  return {
    status: !hasAny ? "unknown" : over ? "overdue" : soon ? "soon" : "ok",
    daysLeft,
    kmLeft,
    dueDate,
    dueKm,
    pct: Math.max(0, Math.min(100, pct)),
  };
}

export function dateDaysLeft(d: ImportantDate, today = todayISO()) {
  let date = d.date;
  if (d.repeatYearly && !isLicenseTitle(d.title)) {
    // سقف تکرار تا از حلقهٔ بی‌پایان روی تاریخ نامعتبر جلوگیری شود
    let guard = 0;
    while (date < today && guard++ < 200) date = addJalaliMonths(date, 12);
  }
  return { date, days: Math.round((Date.parse(date) - Date.parse(today)) / 86400000) };
}
