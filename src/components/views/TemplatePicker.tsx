"use client";
import { useMemo, useState } from "react";
import { addItem, getState, setSettings, updateItem, useStore, type Priority, type Repeat } from "@/lib/store";
import { GARAGE_REPAIR_GROUPS, type Area, type AreaTemplate, type AreaTemplateItem } from "@/lib/areas";
import { fa, formatJalali, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { Badge, Btn, DateInput, Field, Icon, NumInput, Segmented, inputCls, money, toast } from "../ui";
import { BankCardForm } from "./BankCards";

/* پنجرهٔ واحد «الگوهای آماده»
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
  /* سرویس دوره‌ای */
  lastDate?: string;
  lastKm?: number;
  intervalDays?: number;
  intervalKm?: number;
  /* کار */
  due?: string;
  priority?: Priority;
  repeat?: Repeat;
  /* خرید */
  qty?: number;
  price?: number;
  need?: boolean;
  /* یادداشت */
  body?: string;
  /* تعمیر */
  km?: number;
  cost?: number;
  place?: string;
};

const itemKey = (it: AreaTemplateItem) => `${it.type}:${it.title}`;

export default function TemplatePicker({
  area,
  initialTemplateId,
  preferredVehicleId,
  onClose,
}: {
  area: Area;
  initialTemplateId?: string;
  preferredVehicleId?: string;
  onClose: () => void;
}) {
  const [templateId, setTemplateId] = useState(initialTemplateId ?? area.templates[0]?.id ?? "");
  const template = area.templates.find((t) => t.id === templateId) ?? area.templates[0];
  if (!template) return null;
  return (
    <div className="space-y-3">
      {area.templates.length > 1 && (
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="الگوهای این بخش">
          {area.templates.map((t) => {
            const on = t.id === template.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTemplateId(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:border-brand/50"}`}
              >
                <span>{t.emoji}</span>
                <span>{t.title}</span>
              </button>
            );
          })}
        </div>
      )}
      <TemplateItemsEditor key={template.id} area={area} template={template} preferredVehicleId={preferredVehicleId} onClose={onClose} />
    </div>
  );
}

function TemplateItemsEditor({ area, template, preferredVehicleId, onClose }: { area: Area; template: AreaTemplate; preferredVehicleId?: string; onClose: () => void }) {
  const data = useStore((s) => s);
  const today = todayISO();
  const isGarage = area.id === "garage";

  const defaultVehicleId = (preferred?: string) => {
    if (preferred && data.vehicles.some((v) => v.id === preferred)) return preferred;
    return data.vehicles[data.vehicles.length - 1]?.id ?? "";
  };
  const [vehicleId, setVehicleId] = useState(() => (isGarage ? defaultVehicleId(preferredVehicleId) : ""));
  const vehicle = isGarage ? data.vehicles.find((v) => v.id === vehicleId) : undefined;

  /* آیا این مورد قبلاً (با همین عنوان) در این بخش/خودرو ثبت شده است؟ */
  const isAlreadyAdded = (it: AreaTemplateItem, vehId: string) => {
    const ov = data.settings.areaOverrides;
    const inArea = (id: string, fallback: boolean) => (ov[id] ? ov[id] === area.id : fallback);
    if (isGarage && vehId) {
      if (it.type === "periodic") return data.periodic.some((p) => p.vehicleId === vehId && p.title === it.title);
      if (it.type === "date") return data.dates.some((d) => d.vehicleId === vehId && d.title === it.title);
    }
    switch (it.type) {
      case "periodic":
        return data.periodic.some((p) => !p.vehicleId && p.title === it.title && inArea(p.id, true));
      case "date":
        return data.dates.some((d) => !d.vehicleId && d.title === it.title && inArea(d.id, true));
      case "task":
        return data.tasks.some((t) => !t.done && t.title === it.title && inArea(t.id, t.category === area.taskCategory));
      case "habit":
        return data.habits.some((h) => h.title === it.title);
      case "shop":
        return data.shop.some((s) => !s.bought && s.title === it.title);
      case "note":
        return data.notes.some((n) => n.title === it.title && inArea(n.id, true));
      case "repair":
        return false; // یک تعمیر می‌تواند چند بار تکرار شود
    }
  };

  /* تعمیرات به‌صورت پیش‌فرض انتخاب نمی‌شوند (فهرست بلند است و هر کاربر فقط چند مورد را ثبت می‌کند) */
  const defaultSelected = (vehId: string) => template.items.filter((it) => it.type !== "repair" && !isAlreadyAdded(it, vehId)).map(itemKey);

  const [selected, setSelected] = useState<string[]>(() => defaultSelected(vehicleId));
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [newCardMode, setNewCardMode] = useState(false);

  const ovOf = (key: string): Override => overrides[key] ?? {};
  const patch = (key: string, p: Override) => setOverrides((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), ...p } }));

  const selectableKeys = useMemo(() => template.items.filter((it) => !isAlreadyAdded(it, vehicleId)).map(itemKey), [template, vehicleId, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedCount = selected.filter((k) => selectableKeys.includes(k)).length;
  const allSelected = selectableKeys.length > 0 && selectedCount === selectableKeys.length;
  const hasVehicleBound = isGarage && template.items.some((x) => x.type === "periodic" || x.type === "date" || x.type === "repair");

  const toggle = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
    if (editing === key) setEditing(null);
  };
  const openEditor = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setEditing((cur) => (cur === key ? null : key));
  };

  const apply = () => {
    const chosen = template.items.filter((it) => selected.includes(itemKey(it)) && !isAlreadyAdded(it, vehicleId));
    if (!chosen.length) return toast("مورد جدیدی انتخاب نشده است");
    const now = new Date().toISOString();
    const map: Record<string, string> = {};
    let skippedForVehicle = 0;
    for (const it of chosen) {
      const o = ovOf(itemKey(it));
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
            due: o.due,
            subtasks: [],
            areaTab: template.id,
          });
          break;
        case "date":
          id = addItem("dates", {
            title,
            date: o.date ?? today,
            category: it.category,
            repeatYearly: o.repeatYearly ?? !!it.repeatYearly,
            amount: o.amount ?? it.amount,
            vehicleId: vehicle ? vehicle.id : undefined,
            areaTab: template.id,
          });
          break;
        case "periodic":
          if (isGarage) {
            if (!vehicle) {
              skippedForVehicle++;
              break;
            }
            id = addItem("periodic", {
              vehicleId: vehicle.id,
              title,
              emoji: o.emoji ?? it.emoji,
              intervalKm: o.intervalKm ?? it.intervalKm,
              intervalDays: o.intervalDays ?? it.intervalDays,
              lastDate: o.lastDate ?? today,
              lastKm: o.lastKm ?? vehicle.odometer,
              areaTab: template.id,
            });
          } else {
            id = addItem("periodic", {
              title,
              emoji: o.emoji ?? it.emoji,
              intervalDays: o.intervalDays ?? it.intervalDays,
              lastDate: o.lastDate ?? today,
              areaTab: template.id,
            });
          }
          break;
        case "habit":
          id = addItem("habits", { title, emoji: o.emoji ?? it.emoji, days: [], areaTab: template.id });
          break;
        case "shop":
          id = addItem("shop", {
            title,
            qty: o.qty ?? 1,
            price: o.price,
            priority: o.priority ?? it.priority ?? 2,
            kind: (o.need ?? !!it.need) ? "need" : "wish",
            bought: false,
            areaTab: template.id,
          });
          break;
        case "note":
          id = addItem("notes", { title, body: o.body ?? it.body, color: "default", pinned: false, updatedAt: now, areaTab: template.id });
          break;
        case "repair": {
          if (!vehicle) {
            skippedForVehicle++;
            break;
          }
          const date = o.date ?? today;
          const km = o.km ?? vehicle.odometer;
          id = addItem("logs", { vehicleId: vehicle.id, kind: it.kind ?? "repair", title, date, km, cost: o.cost, place: o.place?.trim() || undefined });
          if (o.cost) {
            const txnId = addItem("txns", { type: "expense", amount: o.cost, category: "خودرو", date, note: `${vehicleTitle(vehicle)}: ${title}` });
            updateItem("logs", id, { txnId });
          }
          if (km && km > vehicle.odometer) updateItem("vehicles", vehicle.id, { odometer: km });
          break;
        }
      }
      if (id) map[id] = area.id;
    }
    const added = Object.keys(map).length;
    if (added) setSettings({ areaOverrides: { ...getState().settings.areaOverrides, ...map } });
    onClose();
    if (skippedForVehicle && !added) toast("سرویس‌ها و تعمیرات خودرو فقط بعد از ثبت خودرو در گاراژ ساخته می‌شوند");
    else if (skippedForVehicle) toast(`${fa(added)} مورد اضافه شد؛ سرویس‌ها و تعمیرات پس از ثبت خودرو قابل افزودن‌اند`);
    else if (vehicle && chosen.some((x) => x.type === "periodic" || x.type === "date" || x.type === "repair")) toast(`${fa(added)} مورد برای «${vehicleTitle(vehicle)}» اضافه شد ✅`);
    else toast(`${fa(added)} مورد به «${area.label}» اضافه شد ✅`);
  };

  /* خلاصهٔ یک‌خطی زیر هر مورد، با توجه به تنظیمات کاربر */
  const summaryOf = (it: AreaTemplateItem, o: Override) => {
    switch (it.type) {
      case "date": {
        const d = o.date ?? today;
        const yearly = o.repeatYearly ?? !!it.repeatYearly;
        return `📅 ${formatJalali(d, { short: true })}${d === today ? " (امروز)" : ""}${yearly ? " · هر سال" : ""}${o.amount ? ` · ${money(o.amount)} تومان` : ""}`;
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
        return `کار${rep !== "none" ? ` · ${REPEAT_LABEL[rep]}` : ""}${o.due ? ` · مهلت: ${formatJalali(o.due, { short: true })}` : ""}`;
      }
      case "shop":
        return `خرید · ${(o.need ?? !!it.need) ? "ضروری" : "آرزو"}${o.qty && o.qty > 1 ? ` · ${fa(o.qty)} عدد` : ""}${o.price ? ` · ${money(o.price)} تومان` : ""}`;
      case "repair": {
        const d = o.date ?? today;
        const km = o.km ?? vehicle?.odometer;
        return `${it.kind === "other" ? "📝" : "🔩"} ${d === today ? "امروز" : formatJalali(d, { short: true })}${km ? ` · ${money(km)} km` : ""}${o.cost ? ` · ${money(o.cost)} تومان` : ""}`;
      }
      default:
        return TYPE_LABEL[it.type];
    }
  };

  if (newCardMode) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setNewCardMode(false)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-surface2 px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
        >
          <Icon name="back" className="h-4 w-4" /> بازگشت به فهرست الگو
        </button>
        <BankCardForm onClose={onClose} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-2xl bg-surface2/70 p-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-xl shadow-sm">{template.emoji}</span>
        <div className="min-w-0">
          <div className="text-sm font-extrabold">{template.title}</div>
          <p className="text-[11.5px] leading-5 text-muted">{template.hint}</p>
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
            <span className="block text-sm font-extrabold">ثبت کارت بانکی جدید (قالب آماده)</span>
            <span className="block text-[11px] opacity-90">نام بانک، شماره کارت، CVV2 و تاریخ انقضا ← ساخت عکس کارت و یادآور خودکار</span>
          </span>
          <Icon name="plus" className="h-5 w-5 shrink-0" />
        </button>
      )}

      {hasVehicleBound && data.vehicles.length > 1 && (
        <Field label="خودرو">
          <select
            className={inputCls}
            value={vehicleId}
            onChange={(e) => {
              const next = e.target.value;
              setVehicleId(next);
              setSelected(defaultSelected(next));
              setEditing(null);
            }}
          >
            {data.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {vehicleTitle(v)}
              </option>
            ))}
          </select>
        </Field>
      )}
      {isGarage && data.vehicles.length === 0 && template.items.some((x) => x.type === "periodic" || x.type === "repair") && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-300">
          برای افزودن سرویس‌ها و تعمیرات خودرو، ابتدا یک خودرو در گاراژ ثبت کن.
        </div>
      )}

      {selectableKeys.length > 0 ? (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted">
            {fa(selectedCount)} از {fa(selectableKeys.length)} مورد انتخاب شده
          </span>
          <button type="button" onClick={() => setSelected(allSelected ? [] : selectableKeys)} className="font-semibold text-brand hover:underline">
            {allSelected ? "لغو همه" : "انتخاب همه"}
          </button>
        </div>
      ) : (
        <p className="text-xs text-muted">همهٔ موارد این الگو قبلاً اضافه شده‌اند.</p>
      )}

      <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pl-0.5">
        {template.items.map((it, idx) => {
          const key = itemKey(it);
          const prev = template.items[idx - 1];
          const groupHeader =
            it.type === "repair" && (!prev || prev.type !== "repair" || prev.group !== it.group)
              ? GARAGE_REPAIR_GROUPS.find((g) => g.id === it.group)
              : undefined;
          const has = isAlreadyAdded(it, vehicleId);
          const on = !has && selected.includes(key);
          const o = ovOf(key);
          const isOpen = editing === key && on;
          const emoji = o.emoji ?? ("emoji" in it ? it.emoji : undefined);
          const tuned = Object.keys(o).length > 0;
          return (
            <div key={key}>
              {groupHeader && (
                <div className="mb-1 mt-2 px-1 text-xs font-bold text-muted first:mt-0">
                  {groupHeader.emoji} {groupHeader.label}
                </div>
              )}
            <div className={`rounded-xl border transition ${on ? "border-brand bg-brand-soft/60" : "border-line bg-surface2/40"} ${has ? "opacity-50" : ""}`}>
              <div className="flex items-center gap-1.5 px-2 py-1.5">
                <button
                  type="button"
                  disabled={has}
                  aria-pressed={on}
                  onClick={() => toggle(key)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-right text-sm"
                >
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 text-[11px] ${on ? "border-brand bg-brand text-brand-ink" : "border-line"}`}>{on ? "✓" : ""}</span>
                  {emoji ? <span className="shrink-0 text-lg">{emoji}</span> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.title?.trim() || it.title}</span>
                    <span className="block truncate text-[10.5px] text-muted">{summaryOf(it, o)}</span>
                  </span>
                </button>
                {has ? (
                  <Badge tone="green">افزوده‌شده</Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => openEditor(key)}
                    aria-expanded={isOpen}
                    title={it.type === "date" ? "تنظیم تاریخ مناسبت" : "تنظیم جزئیات"}
                    className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${isOpen || tuned ? "border-brand bg-surface text-brand" : "border-line bg-surface text-muted hover:text-brand"}`}
                  >
                    <Icon name={it.type === "date" ? "calendar" : "edit"} className="h-3.5 w-3.5" />
                    {it.type === "date" ? "تاریخ" : "تنظیم"}
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="space-y-3 border-t border-line/70 px-3 py-3 anim-fade">
                  <ItemEditor it={it} o={o} onPatch={(p) => patch(key, p)} isGarage={isGarage} vehicleOdometer={vehicle?.odometer} />
                  <div className="flex items-center justify-between gap-2">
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

      <Btn className="w-full" disabled={selectedCount === 0} onClick={apply}>
        {selectedCount > 0 ? `افزودن ${fa(selectedCount)} مورد به «${area.label}»` : "مورد جدیدی انتخاب نشده"}
      </Btn>
    </div>
  );
}

/* ویرایشگر جزئیات هر مورد پیش از افزودن؛ همان فیلدهای فرم اصلی هر بخش، به‌صورت خلاصه */
function ItemEditor({ it, o, onPatch, isGarage, vehicleOdometer }: { it: AreaTemplateItem; o: Override; onPatch: (p: Override) => void; isGarage: boolean; vehicleOdometer?: number }) {
  const today = todayISO();
  const titleField = (
    <Field label="عنوان">
      <input className={inputCls} value={o.title ?? it.title} onChange={(e) => onPatch({ title: e.target.value })} />
    </Field>
  );
  switch (it.type) {
    case "date":
      return (
        <>
          {titleField}
          <Field label="تاریخ مناسبت / سررسید">
            <DateInput value={o.date ?? today} onChange={(d) => onPatch({ date: d ?? today })} />
          </Field>
          <div className="grid grid-cols-2 items-end gap-3">
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={o.repeatYearly ?? !!it.repeatYearly} onChange={(e) => onPatch({ repeatYearly: e.target.checked })} />
              هر سال تکرار شود
            </label>
            <Field label="مبلغ (اختیاری)">
              <NumInput value={o.amount ?? it.amount} onChange={(n) => onPatch({ amount: n })} suffix="تومان" />
            </Field>
          </div>
        </>
      );
    case "periodic": {
      const showKm = isGarage || it.intervalKm !== undefined;
      return (
        <>
          <div className="grid grid-cols-[64px_1fr] gap-3">
            <Field label="نماد">
              <input className={`${inputCls} text-center text-lg`} value={o.emoji ?? it.emoji} maxLength={4} onChange={(e) => onPatch({ emoji: e.target.value })} />
            </Field>
            {titleField}
          </div>
          <div className={`grid gap-3 ${showKm ? "grid-cols-2" : ""}`}>
            <Field label="هر چند روز؟">
              <NumInput value={o.intervalDays ?? it.intervalDays} onChange={(n) => onPatch({ intervalDays: n })} suffix="روز" money={false} />
            </Field>
            {showKm && (
              <Field label="هر چند کیلومتر؟">
                <NumInput value={o.intervalKm ?? it.intervalKm} onChange={(n) => onPatch({ intervalKm: n })} suffix="km" />
              </Field>
            )}
          </div>
          <Field label="آخرین بار انجام شده">
            <DateInput value={o.lastDate ?? today} onChange={(d) => onPatch({ lastDate: d ?? today })} />
          </Field>
          {isGarage && (
            <Field label="کارکرد در آخرین سرویس" hint={vehicleOdometer !== undefined ? `کارکرد فعلی خودرو: ${money(vehicleOdometer)} km` : undefined}>
              <NumInput value={o.lastKm ?? vehicleOdometer} onChange={(n) => onPatch({ lastKm: n })} suffix="km" />
            </Field>
          )}
        </>
      );
    }
    case "task":
      return (
        <>
          {titleField}
          <Field label="مهلت انجام (اختیاری)">
            <DateInput value={o.due} onChange={(d) => onPatch({ due: d })} clearable />
          </Field>
          <Field label="اولویت">
            <Segmented value={o.priority ?? it.priority ?? 2} onChange={(v) => onPatch({ priority: v })} options={PRIORITY_OPTS} />
          </Field>
          <Field label="تکرار">
            <div className="flex flex-wrap gap-1.5">
              {REPEATS.map((r) => {
                const cur = o.repeat ?? it.repeat ?? "none";
                return (
                  <button key={r.v} type="button" onClick={() => onPatch({ repeat: r.v })} className={`rounded-full border px-3 py-1 text-xs ${cur === r.v ? "border-brand bg-brand-soft text-brand" : "border-line"}`}>
                    {r.label}
                  </button>
                );
              })}
            </div>
          </Field>
        </>
      );
    case "habit":
      return (
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={o.emoji ?? it.emoji} maxLength={4} onChange={(e) => onPatch({ emoji: e.target.value })} />
          </Field>
          {titleField}
        </div>
      );
    case "shop":
      return (
        <>
          {titleField}
          <div className="grid grid-cols-2 gap-3">
            <Field label="تعداد">
              <NumInput value={o.qty ?? 1} onChange={(n) => onPatch({ qty: n })} money={false} />
            </Field>
            <Field label="قیمت تقریبی (اختیاری)">
              <NumInput value={o.price} onChange={(n) => onPatch({ price: n })} suffix="تومان" />
            </Field>
          </div>
          <Field label="نوع">
            <Segmented value={(o.need ?? !!it.need) ? "need" : "wish"} onChange={(v) => onPatch({ need: v === "need" })} options={[{ v: "need", label: "ضروری" }, { v: "wish", label: "آرزو" }]} />
          </Field>
        </>
      );
    case "note":
      return (
        <>
          {titleField}
          <Field label="متن یادداشت">
            <textarea className={`${inputCls} min-h-24 resize-y`} value={o.body ?? it.body} onChange={(e) => onPatch({ body: e.target.value })} />
          </Field>
        </>
      );
    case "repair":
      return (
        <>
          {titleField}
          <Field label="تاریخ">
            <DateInput value={o.date ?? today} onChange={(d) => onPatch({ date: d ?? today })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="کارکرد" hint={vehicleOdometer !== undefined ? `کارکرد فعلی: ${money(vehicleOdometer)} km` : undefined}>
              <NumInput value={o.km ?? vehicleOdometer} onChange={(n) => onPatch({ km: n })} suffix="km" />
            </Field>
            <Field label="هزینه (اختیاری)">
              <NumInput value={o.cost} onChange={(n) => onPatch({ cost: n })} suffix="تومان" />
            </Field>
          </div>
          <Field label="محل / تعمیرکار">
            <input className={inputCls} value={o.place ?? ""} onChange={(e) => onPatch({ place: e.target.value })} />
          </Field>
        </>
      );
  }
}
