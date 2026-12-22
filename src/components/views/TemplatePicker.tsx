"use client";
import { useMemo, useState } from "react";
import { addItem, getState, setSettings, updateItem, useStore, type Priority, type Repeat } from "@/lib/store";
import { GARAGE_REPAIR_GROUPS, GARAGE_SERVICE_GROUPS, matchesTemplateSearch, matchesTemplateTitle, type Area, type AreaTemplate, type AreaTemplateItem } from "@/lib/areas";
import { isLicenseTitle, NEW_LICENSE_VALIDITY_YEARS } from "@/lib/date-rules";
import { fa, formatJalali, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { searchKey } from "@/lib/validators";
import { Badge, Btn, DateInput, Field, Icon, NumInput, PhotoField, Segmented, inputCls, money, toast } from "../ui";
import { BankCardForm } from "./BankCards";
import { UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
import {
  G_DATES,
  G_EXTRA,
  G_MAIN,
  G_MONEY,
  cleanDetails,
  getTemplateMeta,
  isRepeatableTemplateTitle,
  validateTemplateDetails,
  type ItemDetails,
} from "@/lib/item-fields";



/* پنجرهٔ واحد افزودن مورد
 * - همهٔ الگوهای یک بخش از همین‌جا در دسترس‌اند (چیپ‌های بالای پنجره)
 * - هر مورد به‌صورت تکی انتخاب می‌شود و پیش از افزودن، جزئیاتش (تاریخ مناسبت، آخرین سرویس،
 *   مهلت کار، تعداد و قیمت خرید…) همین‌جا قابل تنظیم است؛ یعنی میانبری به ثبت/ویرایش همان مورد.
 */

const TYPE_LABEL: Record<AreaTemplateItem["type"], string> = {
  task: "کار",
  date: "یادآور تاریخ",
  periodic: "سرویس دوره‌ای",
  habit: "عادت",
  shop: "خرید",
  note: "یادداشت",
  repair: "تعمیر",
};

const REPEATS: { v: Repeat; label: string }[] = [
  { v: "none", label: "یک‌بار" },
  { v: "daily", label: "روزانه" },
  { v: "weekly", label: "هفتگی" },
  { v: "monthly", label: "ماهانه" },
  { v: "yearly", label: "سالانه" },
];
const REPEAT_LABEL = Object.fromEntries(REPEATS.map((r) => [r.v, r.label])) as Record<Repeat, string>;
const PRIORITY_OPTS: { v: Priority; label: string }[] = [
  { v: 3, label: "فوری" },
  { v: 2, label: "مهم" },
  { v: 1, label: "عادی" },
];

type Override = {
  title?: string;
  emoji?: string;
  /* یادآور تاریخ */
  date?: string;
  repeatYearly?: boolean;
  amount?: number;
  photo?: string;
  validityYears?: number;
  /* سرویس دوره‌ای */
  lastDate?: string;
  lastKm?: number;
  intervalDays?: number;
  intervalKm?: number;
  /* کار */
  due?: string;
  time?: string;
  priority?: Priority;
  repeat?: Repeat;
  /* خرید */
  qty?: number;
  price?: number;
  store?: string;
  need?: boolean;
  /* یادداشت */
  body?: string;
  /* تعمیر */
  km?: number;
  cost?: number;
  place?: string;
  /* فیلدهای اختصاصی همان الگو (در details موجودیت ذخیره می‌شود) */
  details?: ItemDetails;
};

const itemKey = (tabId: string, it: AreaTemplateItem) => `${tabId}|${it.type}:${it.title}`;
type Entry = { tab: AreaTemplate; it: AreaTemplateItem };

export default function TemplatePicker({
  area,
  initialTemplateId,
  preferredVehicleId,
  onClose,
  onManual,
  onAdded,
}: {
  area: Area;
  initialTemplateId?: string;
  preferredVehicleId?: string;
  onClose: () => void;
  onManual?: (templateId: string, vehicleId?: string) => void;
  onAdded?: (templateId: string) => void;
}) {
  const [templateId, setTemplateId] = useState(initialTemplateId ?? area.templates[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const template = area.templates.find((t) => t.id === templateId) ?? area.templates[0];
  if (!template) return null;
  const q = query.trim();
  return (
    <div className="space-y-3">
      {/* جستجو در همهٔ موارد این بخش — عمداً فوکوس خودکار ندارد تا کیبورد موبایل فقط با لمس کاربر باز شود */}
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو در همهٔ موارد این بخش…"
          aria-label="جستجوی مورد"
          autoComplete="off"
          enterKeyHint="search"
          className={`${inputCls} !min-h-12 !rounded-2xl !bg-surface2/70 !pr-10`}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="پاک کردن جستجو"
            className="absolute left-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </div>
      {area.templates.length > 1 && (
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1" role="group" aria-label="موارد این بخش">
          {area.templates.map((t) => {
            const on = t.id === template.id && !q;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setTemplateId(t.id);
                  setQuery("");
                }}
                className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition active:scale-95 ${on ? "border-brand bg-brand text-brand-ink shadow-sm shadow-brand/25" : "border-line bg-surface text-muted hover:border-brand/50 hover:text-ink"}`}
              >
                <span aria-hidden>{t.emoji}</span>
                <span>{t.shortLabel ?? t.title}</span>
              </button>
            );
          })}
        </div>
      )}
      <TemplateItemsEditor area={area} template={template} query={q} preferredVehicleId={preferredVehicleId} onClose={onClose}
        onAdded={onAdded} onManual={onManual && template.id !== "finance-cards" ? id => onManual(template.id, id) : undefined} />
    </div>
  );
}

function TemplateItemsEditor({ area, template, query, preferredVehicleId, onClose, onManual, onAdded }: { area: Area; template: AreaTemplate; query: string; preferredVehicleId?: string; onClose: () => void; onManual?: (vehicleId?: string) => void; onAdded?: (templateId: string) => void }) {
  const data = useStore((s) => s);
  const today = todayISO();
  const isGarage = area.id === "garage";

  const allowUnassigned = template.id === "garage-repair" || template.id === "garage-other";
  const defaultVehicleId = (preferred?: string) => {
    if (preferred && data.vehicles.some((v) => v.id === preferred)) return preferred;
    // تعمیرات و سایر مثل سرویس‌های عمومی می‌توانند فعلاً بدون خودرو ثبت شوند.
    if (allowUnassigned) return "";
    return data.vehicles[data.vehicles.length - 1]?.id ?? "";
  };
  const [vehicleId, setVehicleId] = useState(() => (isGarage ? defaultVehicleId(preferredVehicleId) : ""));
  const vehicle = isGarage ? data.vehicles.find((v) => v.id === vehicleId) : undefined;

  /* تعداد موارد ثبت‌شده با این الگو؛ الگوهای چندتایی (چک، وام، تولد، سیم‌کارت، تعمیر) قفل نمی‌شوند */
  const existingCountOf = (it: AreaTemplateItem, vehId: string): number => {
    const ov = data.settings.areaOverrides;
    const inArea = (id: string, fallback: boolean) => (ov[id] ? ov[id] === area.id : fallback);
    const matchTitle = (x: { title: string; templateTitle?: string }) => matchesTemplateTitle(it, x.templateTitle ?? x.title);
    if (isGarage && it.type === "repair") {
      return data.logs.filter(
        (l) =>
          (vehId ? l.vehicleId === vehId || !l.vehicleId : !l.vehicleId) &&
          matchTitle(l) &&
          (it.kind === "other" ? l.kind === "other" : l.kind !== "other"),
      ).length;
    }
    if (isGarage && vehId) {
      if (it.type === "periodic") return data.periodic.filter((p) => p.vehicleId === vehId && matchTitle(p)).length;
      if (it.type === "date") return data.dates.filter((d) => d.vehicleId === vehId && matchTitle(d)).length;
    }
    switch (it.type) {
      case "periodic":
        return data.periodic.filter((p) => !p.vehicleId && matchTitle(p) && inArea(p.id, true)).length;
      case "date":
        return data.dates.filter((d) => !d.vehicleId && matchTitle(d) && inArea(d.id, true)).length;
      case "task":
        return data.tasks.filter((t) => !t.done && matchTitle(t) && inArea(t.id, t.category === area.taskCategory)).length;
      case "habit":
        return data.habits.filter((h) => matchTitle(h)).length;
      case "shop":
        return data.shop.filter((s) => !s.bought && matchTitle(s)).length;
      case "note":
        return data.notes.filter((n) => matchTitle(n) && inArea(n.id, true)).length;
      case "repair":
        return 0;
    }
  };
  const isAlreadyAdded = (it: AreaTemplateItem, vehId: string) => {
    if (it.type === "repair" || isRepeatableTemplateTitle(it.title)) return false;
    return existingCountOf(it, vehId) > 0;
  };

  // هیچ موردی به‌صورت پیش‌فرض انتخاب نمی‌شود؛ کاربر خودش انتخاب می‌کند.
  const [selected, setSelected] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [newCardMode, setNewCardMode] = useState(false);

  const ovOf = (key: string): Override => overrides[key] ?? {};
  const patch = (key: string, p: Override) => setOverrides((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), ...p } }));

  /* با خالی بودن جستجو فقط موارد تب فعلی، وگرنه همهٔ موارد این بخش نمایش داده می‌شوند */
  const all = useMemo<Entry[]>(() => area.templates.flatMap(tab => tab.items.map(it => ({ tab, it }))), [area]);
  const needle = searchKey(query);
  const entries = all.filter(({ tab, it }) => needle ? matchesTemplateSearch(it, needle) : tab === template);

  /* مواردی که قبلاً ثبت شده‌اند در فهرست انتخاب‌شده نمایش داده می‌شوند و دوباره افزوده نمی‌شوند.
   * تکرار تعمیرات از روی آیکون همان ردیف در فهرست تعمیرات انجام می‌شود. */
  const isLocked = (it: AreaTemplateItem) => isAlreadyAdded(it, vehicleId);
  const selectableKeys = entries.filter(e => !isLocked(e.it)).map(e => itemKey(e.tab.id, e.it));
  const chosen = all.filter(e => selected.includes(itemKey(e.tab.id, e.it)) && !isLocked(e.it));
  const selectedCount = chosen.length;
  const visibleCount = selectableKeys.filter(key => selected.includes(key)).length;
  const allSelected = selectableKeys.length > 0 && visibleCount === selectableKeys.length;
  const hasVehicleBound = isGarage && [...entries, ...chosen].some(({ it }) => ["periodic", "date", "repair"].includes(it.type));

  /* پرتکرارها: بیشترین موارد استفاده‌شدهٔ قبلی کاربر در این بخش (موارد قفل‌شده کنار گذاشته می‌شوند) */
  const frequent = useMemo(() => {
    if (needle) return [];
    return all
      .map((e) => ({ ...e, count: existingCountOf(e.it, vehicleId) }))
      .filter((e) => e.count > 0 && !isLocked(e.it))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, needle, vehicleId, data]);

  const toggle = (key: string) => {
    const selecting = !selected.includes(key);
    setSelected((prev) => selecting ? [...prev, key] : prev.filter((x) => x !== key));
    // انتخاب هر مورد، فرم جزئیات همان مورد را زیرش باز می‌کند (گام‌به‌گام و خلوت)
    setEditing((cur) => (selecting ? key : cur === key ? null : cur));
  };
  const openEditor = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setEditing((cur) => (cur === key ? null : key));
  };

  const apply = () => {
    if (!chosen.length) return toast("موردی برای افزودن انتخاب نشده است");
    if (isGarage && !vehicle && chosen.some(e => e.it.type === "periodic")) return toast("ابتدا خودرو را برای سرویس انتخاب کن.");
    const now = new Date().toISOString();
    const map: Record<string, string> = {};
    for (const { it, tab } of chosen) {
      const o = ovOf(itemKey(tab.id, it));
      const pickedTitle = (o.title ?? it.title).trim() || it.title;
      if (it.type === "shop" && (o.qty === 0 || !Number.isSafeInteger((o.qty ?? 1) * (o.price ?? 0)))) return toast(`تعداد یا مبلغ «${pickedTitle}» معتبر نیست.`);
      if (it.type === "periodic" && !(o.intervalDays ?? it.intervalDays) && !(o.intervalKm ?? it.intervalKm)) return toast(`دورهٔ «${pickedTitle}» را مشخص کن.`);
      if (it.type === "periodic" && o.lastDate && o.lastDate > today) return toast(`آخرین سرویس «${pickedTitle}» نمی‌تواند در آینده باشد.`);
      if (vehicle && o.lastKm !== undefined && o.lastKm > vehicle.odometer) return toast(`کارکرد «${pickedTitle}» از کارکرد خودرو بیشتر است.`);
      const detailsError = validateTemplateDetails(it.title, o.details, { amount: o.amount ?? (it.type === "date" ? it.amount : undefined), date: o.date ?? today, due: o.due, cost: o.cost, price: o.price, place: o.place }, { skipUnedited: true });
      if (detailsError) return toast(`«${pickedTitle}»: ${detailsError}`);
    }
    for (const { it, tab } of chosen) {
      const o = ovOf(itemKey(tab.id, it));
      const title = (o.title ?? it.title).trim() || it.title;
      let id = "";
      switch (it.type) {
        case "task":
          id = addItem("tasks", {
            title,
            priority: o.priority ?? it.priority ?? 2,
            category: area.taskCategory,
            done: false,
            repeat: o.repeat ?? it.repeat ?? "none",
            due: o.due ?? (o.time || (o.repeat ?? it.repeat ?? "none") !== "none" ? today : undefined),
            time: o.time || undefined,
            subtasks: [],
            areaTab: tab.id,
            templateTitle: it.title,
            details: cleanDetails(o.details),
          });
          break;
        case "date":
          id = addItem("dates", {
            title,
            date: o.date ?? today,
            category: it.category,
            photo: o.photo,
            repeatYearly: isLicenseTitle(it.title) ? false : o.repeatYearly ?? !!it.repeatYearly,
            validityYears: isLicenseTitle(it.title) ? o.validityYears ?? it.validityYears ?? NEW_LICENSE_VALIDITY_YEARS : undefined,
            amount: getTemplateMeta(it.title, it.category).showAmount ? o.amount ?? it.amount : undefined,
            vehicleId: vehicle ? vehicle.id : undefined,
            areaTab: tab.id,
            templateTitle: it.title,
            details: cleanDetails(o.details),
          });
          break;
        case "periodic":
          if (isGarage) {
            if (!vehicle) break;
            id = addItem("periodic", {
              vehicleId: vehicle.id,
              title,
              emoji: o.emoji ?? it.emoji,
              intervalKm: (o.intervalKm ?? it.intervalKm) || undefined,
              intervalDays: (o.intervalDays ?? it.intervalDays) || undefined,
              lastDate: o.lastDate ?? today,
              lastKm: o.lastKm ?? vehicle.odometer,
              areaTab: tab.id,
              templateTitle: it.title,
              details: cleanDetails(o.details),
            });
          } else {
            id = addItem("periodic", {
              title,
              emoji: o.emoji ?? it.emoji,
              intervalDays: (o.intervalDays ?? it.intervalDays) || undefined,
              lastDate: o.lastDate ?? today,
              areaTab: tab.id,
              templateTitle: it.title,
              details: cleanDetails(o.details),
            });
          }
          break;
        case "habit":
          id = addItem("habits", { title, emoji: o.emoji ?? it.emoji, days: [], areaTab: tab.id, templateTitle: it.title, details: cleanDetails(o.details) });
          break;
        case "shop":
          id = addItem("shop", {
            title,
            qty: o.qty ?? 1,
            price: o.price,
            store: o.store?.trim() || undefined,
            priority: o.priority ?? it.priority ?? 2,
            kind: (o.need ?? !!it.need) ? "need" : "wish",
            bought: false,
            areaTab: tab.id,
            templateTitle: it.title,
            details: cleanDetails(o.details),
          });
          break;
        case "note":
          id = addItem("notes", { title, body: o.body ?? it.body, color: "default", pinned: false, updatedAt: now, areaTab: tab.id, templateTitle: it.title, details: cleanDetails(o.details) });
          break;
        case "repair": {
          const date = o.date ?? today;
          const km = o.km ?? vehicle?.odometer;
          id = addItem("logs", {
            vehicleId: vehicle?.id ?? null,
            kind: it.kind ?? "repair",
            title,
            emoji: o.emoji ?? it.emoji,
            templateTitle: it.title,
            date,
            km: vehicle ? km : undefined,
            cost: o.cost,
            place: o.place?.trim() || undefined,
            details: cleanDetails(o.details),
          });
          if (o.cost) {
            const txnId = addItem("txns", {
              type: "expense",
              amount: o.cost,
              category: "خودرو",
              date,
              note: vehicle ? `${vehicleTitle(vehicle)}: ${title}` : title,
            });
            updateItem("logs", id, { txnId });
          }
          if (vehicle && km && km > vehicle.odometer) updateItem("vehicles", vehicle.id, { odometer: km });
          break;
        }
      }
      if (id) map[id] = area.id;
    }
    const added = Object.keys(map).length;
    if (added) setSettings({ areaOverrides: { ...getState().settings.areaOverrides, ...map } });
    onAdded?.(chosen.every(e => e.tab.id === chosen[0].tab.id) ? chosen[0].tab.id : "all");
    onClose();
    if (vehicle && chosen.some((e) => e.it.type === "periodic" || e.it.type === "date" || e.it.type === "repair")) toast(`${fa(added)} مورد برای «${vehicleTitle(vehicle)}» اضافه شد.`);
    else toast(`${fa(added)} مورد به «${area.label}» اضافه شد.`);
  };

  /* خلاصهٔ یک‌خطی زیر هر مورد، با توجه به تنظیمات کاربر */
  const summaryOf = (it: AreaTemplateItem, o: Override) => {
    switch (it.type) {
      case "date": {
        const d = o.date ?? today;
        const license = isLicenseTitle(it.title);
        const yearly = license ? false : o.repeatYearly ?? !!it.repeatYearly;
        const validity = o.validityYears ?? it.validityYears ?? NEW_LICENSE_VALIDITY_YEARS;
        return `📅 ${formatJalali(d, { short: true })}${d === today ? " (امروز)" : ""}${yearly ? " · هر سال" : ""}${license ? ` · اعتبار ${fa(validity)} ساله` : ""}${o.amount ? ` · ${money(o.amount)} تومان` : ""}`;
      }
      case "periodic": {
        const km = o.intervalKm ?? it.intervalKm;
        const days = o.intervalDays ?? it.intervalDays;
        const parts = [km ? `هر ${money(km)} km` : "", days ? `هر ${fa(days)} روز` : ""].filter(Boolean).join(" یا ");
        const last = o.lastDate ?? today;
        return `${parts || "سرویس دوره‌ای"} · آخرین بار: ${last === today ? "امروز" : formatJalali(last, { short: true })}`;
      }
      case "task": {
        const rep = o.repeat ?? it.repeat ?? "none";
        const due = o.due || (o.time || rep !== "none" ? today : undefined);
        return ["کار", rep !== "none" && REPEAT_LABEL[rep], due && (due === today ? "امروز" : formatJalali(due, { short: true })), o.time && fa(o.time)].filter(Boolean).join(" · ");
      }
      case "shop":
        return `خرید · ${(o.need ?? !!it.need) ? "ضروری" : "آرزو"}${o.qty && o.qty > 1 ? ` · ${fa(o.qty)} عدد` : ""}${o.price ? ` · ${money(o.price)} تومان` : ""}`;
      case "repair": {
        const d = o.date ?? today;
        const km = o.km ?? vehicle?.odometer;
        return `${o.emoji ?? it.emoji ?? (it.kind === "other" ? "📝" : "🔩")} ${d === today ? "امروز" : formatJalali(d, { short: true })}${km ? ` · ${money(km)} km` : ""}${o.cost ? ` · ${money(o.cost)} تومان` : ""}`;
      }
      default:
        return TYPE_LABEL[it.type];
    }
  };

  if (newCardMode && template.id === "finance-cards" && !query) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setNewCardMode(false)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-surface2 px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
        >
          <Icon name="back" className="h-4 w-4" /> بازگشت
        </button>
        <BankCardForm onClose={onClose} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {query ? (
        <p className="text-xs text-muted">{entries.length ? `${fa(entries.length)} مورد برای «${query}» پیدا شد` : `موردی برای «${query}» پیدا نشد`}</p>
      ) : (
      <>
      <div className="flex items-center gap-2.5 rounded-2xl bg-surface2/70 px-3 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface text-lg shadow-sm">{template.emoji}</span>
        <div className="min-w-0">
          <div className="text-[13px] font-extrabold leading-5">{template.title}</div>
          <p className="truncate text-[11px] leading-5 text-muted" title={template.hint}>{template.hint}</p>
        </div>
      </div>

      {template.id === "finance-cards" && (
        <button
          type="button"
          onClick={() => setNewCardMode(true)}
          className="flex w-full items-center gap-3 rounded-2xl border border-brand/40 bg-gradient-to-l from-brand to-indigo-700 p-3.5 text-right text-white shadow-md shadow-brand/20 transition hover:brightness-105 active:scale-[0.99]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20 text-2xl">💳</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold">ثبت کارت بانکی جدید</span>
            <span className="block text-[11px] opacity-90">نام بانک، شماره کارت، CVV2 و تاریخ انقضا ← ساخت عکس کارت و یادآور خودکار</span>
          </span>
          <Icon name="plus" className="h-5 w-5 shrink-0" />
        </button>
      )}
      </>
      )}

      {hasVehicleBound && data.vehicles.length > 0 && (
        <Field label="خودرو" hint={allowUnassigned ? "برای ثبت بدون اتصال به خودرو، گزینهٔ بدون خودرو را انتخاب کن." : undefined}>
          <select
            className={inputCls}
            value={vehicleId}
            onChange={(e) => {
              const next = e.target.value;
              if (selectedCount && !window.confirm("با تغییر خودرو انتخاب‌ها و مقادیر این فرم پاک می‌شوند. ادامه می‌دهی؟")) return;
              setVehicleId(next);
              setSelected([]);
              setOverrides({});
              setEditing(null);
            }}
          >
            {allowUnassigned && <option value="">بدون خودرو</option>}
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {vehicleTitle(v)}
              </option>
            ))}
          </select>
        </Field>
      )}
      {isGarage && data.vehicles.length === 0 && template.items.some((x) => x.type === "periodic") && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-300">
          برای افزودن سرویس‌های دوره‌ای به خودرو، ابتدا یک خودرو در گاراژ ثبت کن. تعمیرات و سایر موارد را می‌توانی بدون خودرو هم ثبت کنی.
        </div>
      )}

      {frequent.length > 0 && (
        <section aria-label="پرتکرارها">
          <div className="mb-1 flex items-center gap-1.5 px-0.5 text-[11px] font-bold text-muted">
            <Icon name="flame" className="h-3.5 w-3.5" aria-hidden /> پرتکرارها
          </div>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {frequent.map(({ tab, it, count }) => {
              const key = itemKey(tab.id, it);
              const on = selected.includes(key);
              return (
                <button
                  key={`fq-${key}`}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(key)}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink hover:border-brand/60"}`}
                >
                  <span aria-hidden>{("emoji" in it && it.emoji) || "📌"}</span>
                  <span className="max-w-36 truncate">{it.title}</span>
                  <span className="num rounded-full bg-surface2 px-1.5 py-0.5 text-[10px] text-muted">{fa(count)}×</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {selectableKeys.length > 0 ? (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted">
            {fa(visibleCount)} از {fa(selectableKeys.length)} مورد این فهرست
          </span>
          <button type="button" onClick={() => setSelected(allSelected ? selected.filter(k => !selectableKeys.includes(k)) : [...new Set([...selected, ...selectableKeys])])} className="min-h-9 font-semibold text-brand hover:underline">
            {allSelected ? "لغو همه" : "انتخاب همه"}
          </button>
        </div>
      ) : (
        entries.length > 0 && <p className="text-xs text-muted">همهٔ موارد قبلاً اضافه شده‌اند.</p>
      )}

      <div className="max-h-[52vh] space-y-1.5 overflow-y-auto overscroll-contain pl-0.5">
        {entries.map(({ tab, it }, idx) => {
          const key = itemKey(tab.id, it);
          const prev = entries[idx - 1];
          const grp = "group" in it ? it.group : undefined;
          const prevGrp = prev && "group" in prev.it ? prev.it.group : undefined;
          const groupList = it.type === "periodic" ? GARAGE_SERVICE_GROUPS : GARAGE_REPAIR_GROUPS;
          const grpMeta = grp ? groupList.find((g) => g.id === grp) : undefined;
          const groupHeader = grp && grpMeta && (!prev || prev.tab.id !== tab.id || prev.it.type !== it.type || prevGrp !== grp) ? grpMeta : undefined;
          const has = isAlreadyAdded(it, vehicleId);
          const locked = has;
          const on = !locked && selected.includes(key);
          const marked = on || has;
          const o = ovOf(key);
          const isOpen = editing === key && on;
          const emoji = o.emoji ?? ("emoji" in it ? it.emoji : undefined);
          const tuned = Object.keys(o).length > 0;
          return (
            <div key={key}>
              {groupHeader && (
                <div className="mb-1.5 mt-3 flex items-center gap-1.5 px-1 text-xs font-extrabold text-muted first:mt-0">
                  <span aria-hidden>{groupHeader.emoji}</span> {groupHeader.label}
                  <span className="h-px flex-1 bg-line/80" aria-hidden />
                </div>
              )}
            <div className={`rounded-2xl border transition ${on ? "border-brand bg-brand-soft/60 shadow-sm" : "border-line bg-surface2/40"} ${locked ? "opacity-70" : ""}`}>
              <div className="flex items-center gap-2 px-2.5 py-2">
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={marked}
                  onClick={() => toggle(key)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-right"
                >
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition ${marked ? "border-brand bg-brand text-brand-ink" : "border-line text-transparent"}`} aria-hidden>
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                  {emoji ? <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line/60 bg-surface text-lg shadow-sm">{emoji}</span> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{o.title?.trim() || it.title}</span>
                    <span className="block truncate text-[10.5px] text-muted">
                      {query ? `${tab.emoji} ${tab.shortLabel ?? tab.title} · ` : ""}
                      {summaryOf(it, o)}
                    </span>
                  </span>
                </button>
                {has ? <Badge tone="green">افزوده‌شده</Badge> : existingCountOf(it, vehicleId) > 0 && <Badge tone="brand">{fa(existingCountOf(it, vehicleId))} ثبت‌شده</Badge>}
                {!locked && (
                  <button
                    type="button"
                    onClick={() => openEditor(key)}
                    aria-label={`تنظیم ${it.title}`}
                    aria-expanded={isOpen}
                    title={it.type === "date" ? getTemplateMeta(it.title, it.category).coreDateLabel : "تنظیم جزئیات"}
                    className={`flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${isOpen || tuned ? "border-brand bg-surface text-brand" : "border-line bg-surface text-muted hover:text-brand"}`}
                  >
                    <Icon name={it.type === "date" ? "calendar" : "sliders"} className="h-3.5 w-3.5" />
                    {it.type === "date" ? "تاریخ" : "تنظیم"}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="space-y-3 border-t border-line/70 px-3 py-3 anim-fade">
                  <ItemEditor it={it} o={o} onPatch={(p) => patch(key, p)} isGarage={isGarage} vehicleOdometer={vehicle?.odometer} />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {tuned ? (
                      <button type="button" onClick={() => setOverrides((prev) => { const n = { ...prev }; delete n[key]; return n; })} className="text-[11px] text-muted hover:text-red-500">
                        بازگشت به پیش‌فرض
                      </button>
                    ) : (
                      <span />
                    )}
                    <Btn s="sm" v="soft" onClick={() => setEditing(null)}>
                      <Icon name="check" className="h-4 w-4" /> تأیید
                    </Btn>
                  </div>
                </div>
              )}
            </div>
            </div>
          );
        })}
      </div>

      <div className="form-actions space-y-2">
      {selectedCount > visibleCount && <p className="text-xs text-muted">{fa(selectedCount - visibleCount)} مورد هم بیرون از این فهرست انتخاب شده است. <button className="text-brand underline" type="button" onClick={() => setSelected([])}>لغو همه</button></p>}
      <Btn className="!min-h-12 w-full !rounded-2xl text-[15px] shadow-md shadow-brand/20" disabled={selectedCount === 0} onClick={e => {
        const invalid = e.currentTarget.closest('[role="dialog"]')?.querySelector<HTMLInputElement>('input:invalid');
        if (invalid) return invalid.reportValidity();
        apply();
      }}>
        {selectedCount > 0 ? (
          <>
            <Icon name="check" className="h-5 w-5" />
            {`افزودن ${fa(selectedCount)} مورد به «${area.label}»`}
          </>
        ) : (
          "برای افزودن، یک مورد را انتخاب کن"
        )}
      </Btn>
      {onManual && (
        <button
          type="button"
          onClick={() => {
            if (!selectedCount || window.confirm("به ثبت دستی بروی؟ انتخاب‌های ذخیره‌نشده کنار گذاشته می‌شوند.")) onManual(vehicleId);
          }}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs font-semibold text-brand transition hover:border-brand"
        >
          <Icon name="plus" className="h-4 w-4" /> ثبت دستی مورد
        </button>
      )}
      </div>
    </div>
  );
}

/* ویرایشگر یکپارچهٔ هر الگو پیش از افزودن: تمام فیلدها مستقیماً زیر ۴ گروه منطقی بدون باکس یا عنوان اضافه */
function ItemEditor({ it, o, onPatch, isGarage, vehicleOdometer }: { it: AreaTemplateItem; o: Override; onPatch: (p: Override) => void; isGarage: boolean; vehicleOdometer?: number }) {
  const today = todayISO();
  const meta = getTemplateMeta(it.title, it.type === "date" ? it.category : undefined);
  const setDetail = (dk: string, dv: string) => onPatch({ details: { ...(o.details ?? {}), [dk]: dv } });
  const titleField = (
    <Field label="عنوان">
      <input className={inputCls} value={o.title ?? it.title} onChange={(e) => onPatch({ title: e.target.value })} />
    </Field>
  );

  const renderUnified = (
    header: React.ReactNode,
    coreSlots: Partial<Record<import("@/lib/item-fields").CoreBind, React.ReactNode>>,
    extras: GroupExtra[],
  ) => (
    <div className="space-y-3">
      {header}
      <UnifiedTemplateFields
        fields={meta.fields}
        values={o.details}
        onChange={setDetail}
        coreSlots={coreSlots}
        extras={extras}
      />
    </div>
  );

  switch (it.type) {
    case "date": {
      const license = isLicenseTitle(it.title);
      const validity = o.validityYears ?? it.validityYears ?? NEW_LICENSE_VALIDITY_YEARS;
      const coreDateNode = (
        <Field label={meta.coreDateLabel} hint={meta.coreDateHint}>
          <DateInput yearRange={it.category === "birthday" ? "birth" : "default"} value={o.date ?? today} onChange={(d) => onPatch({ date: d ?? today })} />
        </Field>
      );
      const coreAmountNode = meta.showAmount ? (
        <Field label={meta.coreAmountLabel}>
          <NumInput value={o.amount ?? it.amount} onChange={(n) => onPatch({ amount: n })} suffix="تومان" />
        </Field>
      ) : undefined;
      const extras: GroupExtra[] = [];
      if (!meta.fields.some((f) => f.bind === "coreDate")) {
        extras.push({ key: "core:coreDate", group: G_DATES, full: true, node: coreDateNode });
      }
      if (license) {
        extras.push({
          key: "core:validity",
          group: G_DATES,
          node: (
            <Field label="اعتبار گواهینامه" hint="جدید: ۵ سال · قدیمی: ۱۰ سال">
              <select className={inputCls} value={validity} onChange={(e) => onPatch({ validityYears: Number(e.target.value) })}>
                <option value={5}>۵ ساله (جدید)</option>
                <option value={10}>۱۰ ساله (قدیمی)</option>
              </select>
            </Field>
          ),
        });
      } else if (meta.showRepeatYearly) {
        extras.push({
          key: "core:repeatYearly",
          group: G_DATES,
          full: true,
          node: (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={o.repeatYearly ?? !!it.repeatYearly} onChange={(e) => onPatch({ repeatYearly: e.target.checked })} />
              هر سال تکرار شود
            </label>
          ),
        });
      }
      if (meta.showAmount && coreAmountNode && !meta.fields.some((f) => f.bind === "coreAmount")) {
        extras.push({ key: "core:coreAmount", group: G_MONEY, node: coreAmountNode });
      }
      if (meta.showPhoto) {
        extras.push({
          key: "core:photo",
          group: G_EXTRA,
          full: true,
          node: <PhotoField value={o.photo} onChange={(photo) => onPatch({ photo })} />,
        });
      }
      return renderUnified(titleField, { coreDate: coreDateNode, coreAmount: coreAmountNode }, extras);
    }
    case "periodic": {
      const showKm = isGarage || it.intervalKm !== undefined;
      const header = (
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={o.emoji ?? it.emoji} maxLength={4} onChange={(e) => onPatch({ emoji: e.target.value })} />
          </Field>
          {titleField}
        </div>
      );
      const extras: GroupExtra[] = [
        {
          key: "core:intervalDays",
          group: G_DATES,
          node: (
            <Field label={meta.coreIntervalDaysLabel}>
              <NumInput value={(o.intervalDays ?? it.intervalDays) || undefined} onChange={(n) => onPatch({ intervalDays: n ?? 0 })} suffix="روز" money={false} />
            </Field>
          ),
        },
        ...(showKm
          ? [
              {
                key: "core:intervalKm",
                group: G_DATES,
                node: (
                  <Field label="هر چند کیلومتر؟">
                    <NumInput value={(o.intervalKm ?? it.intervalKm) || undefined} onChange={(n) => onPatch({ intervalKm: n ?? 0 })} suffix="کیلومتر" />
                  </Field>
                ),
              },
            ]
          : []),
        {
          key: "core:lastDate",
          group: G_DATES,
          full: !isGarage,
          node: (
            <Field label={meta.coreLastDateLabel}>
              <DateInput value={o.lastDate ?? today} onChange={(d) => onPatch({ lastDate: d ?? today })} />
            </Field>
          ),
        },
        ...(isGarage
          ? [
              {
                key: "core:lastKm",
                group: G_DATES,
                node: (
                  <Field label="کارکرد در آخرین سرویس" hint={vehicleOdometer !== undefined ? `کارکرد فعلی خودرو: ${money(vehicleOdometer)} km` : undefined}>
                    <NumInput value={o.lastKm ?? vehicleOdometer} onChange={(n) => onPatch({ lastKm: n })} suffix="km" />
                  </Field>
                ),
              },
            ]
          : []),
      ];
      return renderUnified(header, {}, extras);
    }
    case "task": {
      const recurring = (o.repeat ?? it.repeat ?? "none") !== "none";
      const coreDueNode = (
        <Field label={meta.coreDueLabel} hint={recurring && !o.due ? "تکرار از امروز شروع می‌شود." : undefined}>
          <DateInput value={o.due ?? (recurring || o.time ? today : undefined)} onChange={(d) => onPatch({ due: d })} clearable={!!o.due} />
        </Field>
      );
      const timeField = meta.fields.find(f => f.bind === "coreTime");
      const time = <Field label={timeField?.label ?? "ساعت (اختیاری)"}>
        <input type="time" dir="ltr" className={inputCls} value={o.time ?? ""} onChange={e => onPatch({ time: e.target.value })} />
      </Field>;
      const extras: GroupExtra[] = [
        ...(!meta.fields.some((f) => f.bind === "coreDue") ? [{ key: "core:coreDue", group: G_DATES, full: true, node: coreDueNode }] : []),
        ...(meta.showTime && !timeField ? [{ key: "core:coreTime", group: G_DATES, node: time }] : []),
        {
          key: "core:priority",
          group: G_DATES,
          full: true,
          node: (
            <Field label="اولویت">
              <Segmented value={o.priority ?? it.priority ?? 2} onChange={(v) => onPatch({ priority: v })} options={PRIORITY_OPTS} />
            </Field>
          ),
        },
        {
          key: "core:repeat",
          group: G_DATES,
          full: true,
          node: (
            <Field label="تکرار">
              <Segmented value={o.repeat ?? it.repeat ?? "none"} onChange={repeat => onPatch({ repeat })} options={REPEATS} />
            </Field>
          ),
        },
      ];
      return renderUnified(titleField, { coreDue: coreDueNode, coreTime: time }, extras);
    }
    case "habit": {
      const header = (
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={o.emoji ?? it.emoji} maxLength={4} onChange={(e) => onPatch({ emoji: e.target.value })} />
          </Field>
          {titleField}
        </div>
      );
      return renderUnified(header, {}, []);
    }
    case "shop": {
      const priceField = meta.fields.find((f) => f.bind === "corePrice");
      const corePriceNode = (
        <Field label={priceField?.label ?? "قیمت تقریبی (اختیاری)"}>
          <NumInput value={o.price} onChange={(n) => onPatch({ price: n })} suffix="تومان" />
        </Field>
      );
      const extras: GroupExtra[] = [
        {
          key: "core:need",
          group: G_MAIN,
          full: true,
          node: (
            <Field label="نوع">
              <Segmented value={(o.need ?? !!it.need) ? "need" : "wish"} onChange={(v) => onPatch({ need: v === "need" })} options={[{ v: "need", label: "ضروری" }, { v: "wish", label: "آرزو" }]} />
            </Field>
          ),
        },
        ...(!priceField ? [{ key: "core:corePrice", group: G_MONEY, node: corePriceNode }] : []),
        {
          key: "core:qty",
          group: G_MONEY,
          node: (
            <Field label="تعداد">
              <NumInput value={o.qty ?? 1} onChange={(n) => onPatch({ qty: n })} money={false} />
            </Field>
          ),
        },
      ];
      const coreStore = <Field label="محل خرید"><input className={inputCls} value={o.store ?? ""} onChange={e => onPatch({ store: e.target.value })} /></Field>;
      return renderUnified(titleField, { corePrice: corePriceNode, coreStore }, extras);
    }
    case "note": {
      const extras: GroupExtra[] = [
        {
          key: "core:body",
          group: G_EXTRA,
          full: true,
          node: (
            <Field label="متن یادداشت">
              <textarea className={`${inputCls} min-h-24 resize-y`} value={o.body ?? it.body} onChange={(e) => onPatch({ body: e.target.value })} />
            </Field>
          ),
        },
      ];
      return renderUnified(titleField, {}, extras);
    }
    case "repair": {
      const header = (
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={o.emoji ?? it.emoji} maxLength={4} onChange={(e) => onPatch({ emoji: e.target.value })} />
          </Field>
          {titleField}
        </div>
      );
      const corePlaceNode = meta.showPlace ? (
        <Field label={meta.corePlaceLabel}>
          <input className={inputCls} value={o.place ?? ""} onChange={(e) => onPatch({ place: e.target.value })} />
        </Field>
      ) : undefined;
      const coreCostNode = (
        <Field label={meta.coreCostLabel}>
          <NumInput value={o.cost} onChange={(n) => onPatch({ cost: n })} suffix="تومان" />
        </Field>
      );
      const extras: GroupExtra[] = [
        ...(vehicleOdometer !== undefined
          ? [
              {
                key: "core:km",
                group: G_MAIN,
                node: (
                  <Field label="کارکرد" hint={`کارکرد فعلی: ${money(vehicleOdometer)} km`}>
                    <NumInput value={o.km ?? vehicleOdometer} onChange={(n) => onPatch({ km: n })} suffix="km" />
                  </Field>
                ),
              },
            ]
          : []),
        {
          key: "core:date",
          group: G_DATES,
          full: true,
          node: (
            <Field label="تاریخ انجام">
              <DateInput value={o.date ?? today} onChange={(d) => onPatch({ date: d ?? today })} />
            </Field>
          ),
        },
        ...(!meta.fields.some((f) => f.bind === "coreCost") ? [{ key: "core:coreCost", group: G_MONEY, node: coreCostNode }] : []),
        ...(meta.showPlace && corePlaceNode && !meta.fields.some((f) => f.bind === "corePlace")
          ? [{ key: "core:corePlace", group: G_EXTRA, node: corePlaceNode }]
          : []),
      ];
      return renderUnified(header, { corePlace: corePlaceNode, coreCost: coreCostNode }, extras);
    }
  }
}
