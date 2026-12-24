import type { CollKey } from "./store";
import { fa, isISODate } from "./jalali";
import { normalizedTime, parseWholeNumber } from "./validators";

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const numeric = new Set(["priority", "amount", "odometer", "intervalKm", "intervalDays", "lastKm", "km", "cost", "price", "qty", "expMonth", "expYear", "serviceEveryDays", "validityYears", "repeatDay"]);
const dates = new Set(["date", "due", "lastDate", "purchaseDate", "warrantyUntil", "lastServiceDate", "issueDate", "expiryDate"]);
const flags = new Set(["done", "settled", "bought", "pinned", "repeatYearly"]);
const text = new Set([
  "title", "notes", "time", "category", "doneAt", "status", "repeat", "cardId", "areaTab", "templateTitle", "createdAt", "updatedAt",
  "name", "brand", "brandEn", "model", "plate", "vin", "year", "color", "fuel", "photoUrl", "photoOriginal", "photoSource", "photoProvider", "photoQuery",
  "vehicleId", "emoji", "kind", "place", "txnId", "documentId", "photo", "store", "link", "boughtAt", "type", "note", "person", "direction", "body",
  "bank", "label", "holder", "cardNumber", "accountNumber", "sheba", "cvv", "theme", "designMode", "designUrl", "designKey", "location",
]);
const titles = new Set<CollKey>(["tasks", "periodic", "dates", "logs", "shop", "habits", "personalDocuments"]);
const defaults: Partial<Record<CollKey, Record<string, unknown>>> = {
  tasks: { category: "شخصی", done: false, priority: 1, repeat: "none", subtasks: [] },
  notes: { title: "", body: "", color: "default", pinned: false },
  vehicles: { odometer: 0, name: "" },
  dates: { category: "other", repeatYearly: false },
  habits: { days: [], emoji: "" },
  shop: { qty: 1, priority: 1, kind: "need", bought: false },
  personalDocuments: { fields: {}, areaTab: "personal-documents", kind: "other" },
  logs: { kind: "other" },
  debts: { settled: false },
};

function detailsMap(source: unknown) {
  if (!isObj(source)) return;
  const entries = Object.entries(source);
  if (entries.some(([, v]) => v !== null && typeof v === "object")) return;
  return Object.fromEntries(entries.map(([k, v]) => [k, String(v ?? "")]));
}

// Validate an entire collection before any store mutation. Missing fields from
// older versions have defaults; unknown template fields survive round trips.
export function readCollection(key: CollKey, input: unknown) {
  if (!Array.isArray(input)) throw new Error(`ساختار بخش «${key}» معتبر نیست.`);
  const ids = new Set<string>();
  return input.map((record, i) => {
    const invalid = (field: string): never => {
      throw new Error(`مورد ${fa(i + 1)} در «${key}» معتبر نیست (${field}).`);
    };
    if (!isObj(record) || typeof record.id !== "string" || !record.id.trim() || ids.has(record.id)) return invalid("شناسه");
    ids.add(record.id);
    const item: Record<string, unknown> = { ...defaults[key], ...record };
    for (const [field, value] of Object.entries(item)) {
      if (value == null) {
        if (defaults[key]?.[field] !== undefined) item[field] = defaults[key]?.[field];
        continue;
      }
      if (field === "details" || field === "fields") {
        item[field] = detailsMap(value) ?? invalid(field);
      } else if (field === "subtasks") {
        if (!Array.isArray(value) || value.some(s => !isObj(s) || typeof s.id !== "string" || typeof s.t !== "string" || typeof s.done !== "boolean")) invalid(field);
      } else if (field === "days") {
        if (!Array.isArray(value) || !value.every(isISODate)) return invalid(field);
        item.days = [...new Set(value)];
      } else if (numeric.has(field)) {
        const n = typeof value === "string" ? parseWholeNumber(value) : value;
        if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0) invalid(field);
        item[field] = n;
      } else if (dates.has(field)) {
        if (value !== "" && !isISODate(value)) invalid(field);
      } else if (flags.has(field)) {
        if (typeof value !== "boolean") invalid(field);
      } else if (text.has(field) && typeof value !== "string") {
        if (typeof value === "number" && Number.isFinite(value)) item[field] = String(value);
        else invalid(field);
      }
    }
    const present = (field: string) => typeof item[field] === "string" && !!item[field].trim();
    if (titles.has(key) && !present("title")) invalid("عنوان");
    if (["logs", "dates", "txns"].includes(key) && !isISODate(item.date)) invalid("تاریخ");
    if (["debts", "txns"].includes(key) && !(Number(item.amount) > 0)) invalid("مبلغ");
    if (["shop", "tasks"].includes(key) && ![1, 2, 3].includes(Number(item.priority))) invalid("اولویت");
    if (key === "tasks" && !["none", "daily", "weekly", "monthly", "yearly"].includes(String(item.repeat))) invalid("تکرار");
    if (key === "tasks" && typeof item.time === "string") item.time = normalizedTime(item.time) ?? item.time;
    if (key === "tasks" && item.repeatDay != null && (!item.repeatDay || Number(item.repeatDay) > 31)) invalid("روز تکرار");
    if (key === "shop" && (!item.qty || !["need", "wish"].includes(String(item.kind)) || !Number.isSafeInteger(Number(item.price ?? 0) * Number(item.qty)))) invalid("تعداد یا قیمت");
    if (key === "txns" && (!present("category") || !["income", "expense"].includes(String(item.type)))) invalid("نوع تراکنش");
    if (key === "debts" && (!present("person") || !["owe", "owed"].includes(String(item.direction)))) invalid("طرف حساب");
    if (key === "homeItems" && !present("name")) invalid("نام وسیله");
    if (key === "bankCards" && (!present("bank") || !present("cardNumber") || !(Number(item.expYear) >= 1000 && Number(item.expYear) <= 3177 && Number(item.expMonth) >= 1 && Number(item.expMonth) <= 12))) invalid("مشخصات کارت");
    item.createdAt ??= "";
    if (key === "notes" || key === "personalDocuments") item.updatedAt ??= item.createdAt;
    return item;
  });
}
