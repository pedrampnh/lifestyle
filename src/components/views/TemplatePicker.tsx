"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { addItem, getState, setSettings, updateItem, useStore, type Priority, type Repeat } from "@/lib/store";
import {
  GARAGE_REPAIR_GROUPS,
  GARAGE_SERVICE_GROUPS,
  matchesTemplateSearch,
  matchesTemplateTitle,
  type Area,
  type AreaTemplate,
  type AreaTemplateItem,
} from "@/lib/areas";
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
  type CoreBind,
  type ItemDetails,
} from "@/lib/item-fields";

/* استایل محلی برای سازگاری با Modal بدون نیاز به تغییر هیچ فایل دیگری در مخزن:
 * - در دسکتاپ فقط همین پنجره عریض‌تر می‌شود تا ستون دسته‌ها و فهرست کنار هم قرار بگیرند
 * - اسکرول بیرونی Modal حذف می‌شود تا فقط خود فهرست اسکرول تمیز و یکتا داشته باشد */
const TP_MODAL_CSS = `
.sheet-panel:has([data-tp-shell]) {
  height: min(43rem, 88dvh);
}
@media (min-width: 768px) {
  .sheet-panel:has([data-tp-shell]) {
    max-width: min(53rem, calc(100vw - 2rem));
    height: min(41rem, 86dvh);
  }
}
.sheet-panel > div:has(> [data-tp-shell]) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  padding: 0;
}
.sheet-panel:has([data-tp-shell]) [data-sheet-grip]:has(> h2) {
  gap: 0.25rem;
}
.sheet-panel:has([data-tp-shell]) [data-sheet-grip] > h2 {
  flex: 1 1 auto;
  min-width: 0;
  order: 1;
}
.sheet-panel:has([data-tp-shell]) [data-sheet-grip] > [data-tp-search-slot] {
  order: 2;
}
.sheet-panel:has([data-tp-shell]) [data-sheet-grip] > button[aria-label="بستن"] {
  order: 3;
}
.sheet-panel:has([data-tp-search-open="true"]) [data-sheet-grip] > h2 {
  display: none;
}
.sheet-panel:has([data-tp-search-open="true"]) [data-sheet-grip] > [data-tp-search-slot] {
  order: 1;
  flex: 1 1 auto;
  min-width: 0;
}
`;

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
  /* فیلدهای اختصاصی همان الگو */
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
  const data = useStore((s) => s);
  const today = todayISO();
  const isGarage = area.id === "garage";

  const firstWithItems = area.templates.find((t) => t.items.length > 0) ?? area.templates[0];
  const [templateId, setTemplateId] = useState(() => {
    if (initialTemplateId && area.templates.some((t) => t.id === initialTemplateId)) return initialTemplateId;
    return firstWithItems?.id ?? "";
  });
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [newCardMode, setNewCardMode] = useState(false);

  const template = area.templates.find((t) => t.id === templateId) ?? area.templates[0];
  const allowUnassigned = template?.id === "garage-repair" || template?.id === "garage-other";

  const [rawVehicleId, setRawVehicleId] = useState(() => {
    if (!isGarage) return "";
    if (preferredVehicleId && data.vehicles.some((v) => v.id === preferredVehicleId)) return preferredVehicleId;
    if (allowUnassigned) return "";
    return data.vehicles[data.vehicles.length - 1]?.id ?? "";
  });

  /* اگر کاربر از تب «تعمیرات» (بدون خودرو) به «سرویس‌های دوره‌ای» برود، خودروی معتبر جایگزین می‌شود */
  const fallbackVehicleId =
    (preferredVehicleId && data.vehicles.some((v) => v.id === preferredVehicleId) ? preferredVehicleId : undefined) ??
    data.vehicles[data.vehicles.length - 1]?.id ??
    "";
  const vehicleId = isGarage ? (rawVehicleId || (allowUnassigned ? "" : fallbackVehicleId)) : "";
  const vehicle = isGarage ? data.vehicles.find((v) => v.id === vehicleId) : undefined;

  const listRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  /* قرار دادن آیکون ذره‌بین کنار دکمهٔ بستن (×) در سربرگ Modal بدون تغییر ui.tsx */
  useLayoutEffect(() => {
    const header = shellRef.current?.closest('[role="dialog"]')?.querySelector("h2")?.parentElement ?? null;
    if (header) setHeaderEl(header);
  }, []);

  /* فوکوس خودکار فقط زمانی انجام می‌شود که خود کاربر روی آیکون ذره‌بین زده باشد */
  useEffect(() => {
    if (!searchOpen) return;
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [searchOpen]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [templateId, query]);

  const ovOf = (key: string): Override => overrides[key] ?? {};
  const patch = (key: string, p: Override) =>
    setOverrides((prev) => ({ ...prev, [key]: { ...(prev[key] ?? {}), ...p } }));

  const existingCountOf = (it: AreaTemplateItem, vehId: string): number => {
    const ov = data.settings.areaOverrides;
    const inArea = (id: string, fallback: boolean) => (ov[id] ? ov[id] === area.id : fallback);
    const matchTitle = (x: { title: string; templateTitle?: string }) =>
      matchesTemplateTitle(it, x.templateTitle ?? x.title);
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
  const isLocked = (it: AreaTemplateItem) => isAlreadyAdded(it, vehicleId);

  const all = useMemo<Entry[]>(
    () => area.templates.flatMap((tab) => tab.items.map((it) => ({ tab, it }))),
    [area],
  );
  const q = query.trim();
  const needle = searchKey(q);
  const entries = useMemo(
    () => (template ? all.filter(({ tab, it }) => (needle ? matchesTemplateSearch(it, needle) : tab.id === template.id)) : []),
    [all, needle, template],
  );

  const selectableKeys = useMemo(
    () => entries.filter((e) => !isLocked(e.it)).map((e) => itemKey(e.tab.id, e.it)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, vehicleId, data],
  );
  const chosen = useMemo(
    () => all.filter((e) => selected.includes(itemKey(e.tab.id, e.it)) && !isLocked(e.it)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, selected, vehicleId, data],
  );
  const selectedCount = chosen.length;
  const visibleSelectedCount = selectableKeys.filter((k) => selected.includes(k)).length;
  const allSelected = selectableKeys.length > 0 && visibleSelectedCount === selectableKeys.length;
  const hasVehicleBound =
    isGarage && [...entries, ...chosen].some(({ it }) => ["periodic", "date", "repair"].includes(it.type));

  const selectedByTab = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const { tab } of chosen) counts[tab.id] = (counts[tab.id] ?? 0) + 1;
    return counts;
  }, [chosen]);

  const groupedEntries = useMemo(() => {
    const groups: { id: string; label: string; emoji: string; items: Entry[] }[] = [];
    for (const entry of entries) {
      const { tab, it } = entry;
      const grp = "group" in it ? it.group : undefined;
      const groupList = it.type === "periodic" ? GARAGE_SERVICE_GROUPS : GARAGE_REPAIR_GROUPS;
      const meta = grp ? groupList.find((g) => g.id === grp) : undefined;
      const gKey = meta ? `${tab.id}:${it.type}:${meta.id}` : "";
      const last = groups[groups.length - 1];
      if (last && last.id === gKey) {
        last.items.push(entry);
      } else {
        groups.push({
          id: gKey,
          label: meta?.label ?? "",
          emoji: meta?.emoji ?? "",
          items: [entry],
        });
      }
    }
    return groups;
  }, [entries]);

  const toggle = (key: string) => {
    const selecting = !selected.includes(key);
    setSelected((prev) => (selecting ? [...prev, key] : prev.filter((x) => x !== key)));
    if (!selecting && editing === key) setEditing(null);
  };

  const openEditor = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setEditing((cur) => (cur === key ? null : key));
  };

  const handleVehicleChange = (next: string) => {
    if (selectedCount && !window.confirm("با تغییر خودرو انتخاب‌ها و مقادیر تنظیم‌شده پاک می‌شوند. ادامه می‌دهی؟")) return;
    setRawVehicleId(next);
    setSelected([]);
    setOverrides({});
    setEditing(null);
  };

  const apply = () => {
    if (!chosen.length) return toast("موردی برای افزودن انتخاب نشده است");
    if (isGarage && !vehicle && chosen.some((e) => e.it.type === "periodic")) {
      return toast("ابتدا خودرو را برای سرویس انتخاب کن.");
    }
    const now = new Date().toISOString();
    const map: Record<string, string> = {};
    for (const { it, tab } of chosen) {
      const o = ovOf(itemKey(tab.id, it));
      const pickedTitle = (o.title ?? it.title).trim() || it.title;
      if (it.type === "shop" && (o.qty === 0 || !Number.isSafeInteger((o.qty ?? 1) * (o.price ?? 0)))) {
        return toast(`تعداد یا مبلغ «${pickedTitle}» معتبر نیست.`);
      }
      if (it.type === "periodic" && !(o.intervalDays ?? it.intervalDays) && !(o.intervalKm ?? it.intervalKm)) {
        return toast(`دورهٔ «${pickedTitle}» را مشخص کن.`);
      }
      if (it.type === "periodic" && o.lastDate && o.lastDate > today) {
        return toast(`آخرین سرویس «${pickedTitle}» نمی‌تواند در آینده باشد.`);
      }
      if (vehicle && o.lastKm !== undefined && o.lastKm > vehicle.odometer) {
        return toast(`کارکرد «${pickedTitle}» از کارکرد خودرو بیشتر است.`);
      }
      const detailsError = validateTemplateDetails(
        it.title,
        o.details,
        {
          amount: o.amount ?? (it.type === "date" ? it.amount : undefined),
          date: o.date ?? today,
          due: o.due,
          cost: o.cost,
          price: o.price,
          place: o.place,
        },
        { skipUnedited: true },
      );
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
            validityYears: isLicenseTitle(it.title)
              ? o.validityYears ?? it.validityYears ?? NEW_LICENSE_VALIDITY_YEARS
              : undefined,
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
          id = addItem("habits", {
            title,
            emoji: o.emoji ?? it.emoji,
            days: [],
            areaTab: tab.id,
            templateTitle: it.title,
            details: cleanDetails(o.details),
          });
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
          id = addItem("notes", {
            title,
            body: o.body ?? it.body,
            color: "default",
            pinned: false,
            updatedAt: now,
            areaTab: tab.id,
            templateTitle: it.title,
            details: cleanDetails(o.details),
          });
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
    onAdded?.(chosen.every((e) => e.tab.id === chosen[0].tab.id) ? chosen[0].tab.id : "all");
    onClose();
    if (vehicle && chosen.some((e) => e.it.type === "periodic" || e.it.type === "date" || e.it.type === "repair")) {
      toast(`${fa(added)} مورد برای «${vehicleTitle(vehicle)}» اضافه شد.`);
    } else {
      toast(`${fa(added)} مورد به «${area.label}» اضافه شد.`);
    }
  };

  /* با باز بودن پنل جستجو، کلید Escape فقط جستجو را می‌بندد نه کل پنجره را */
  useEffect(() => {
    if (!searchOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setSearchOpen(false);
      setQuery("");
    };
    document.addEventListener("keydown", onEsc, true);
    return () => document.removeEventListener("keydown", onEsc, true);
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && selectedCount > 0 && !newCardMode) {
        e.preventDefault();
        const invalid = shellRef.current?.closest('[role="dialog"]')?.querySelector<HTMLInputElement>("input:invalid");
        if (invalid) return invalid.reportValidity();
        apply();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const summaryOf = (it: AreaTemplateItem, o: Override) => {
    switch (it.type) {
      case "date": {
        const d = o.date ?? today;
        const license = isLicenseTitle(it.title);
        const yearly = license ? false : o.repeatYearly ?? !!it.repeatYearly;
        const validity = o.validityYears ?? it.validityYears ?? NEW_LICENSE_VALIDITY_YEARS;
        return `${formatJalali(d, { short: true })}${d === today ? " (امروز)" : ""}${yearly ? " · سالانه" : ""}${license ? ` · اعتبار ${fa(validity)} ساله` : ""}${o.amount ? ` · ${money(o.amount)} تومان` : ""}`;
      }
      case "periodic": {
        const km = o.intervalKm ?? it.intervalKm;
        const days = o.intervalDays ?? it.intervalDays;
        const parts = [km ? `هر ${money(km)} km` : "", days ? `هر ${fa(days)} روز` : ""].filter(Boolean).join(" یا ");
        const last = o.lastDate ?? today;
        return `${parts || "سرویس دوره‌ای"}${last !== today ? ` · آخرین: ${formatJalali(last, { short: true })}` : ""}`;
      }
      case "task": {
        const rep = o.repeat ?? it.repeat ?? "none";
        const due = o.due || (o.time || rep !== "none" ? today : undefined);
        return [
          "کار",
          rep !== "none" && REPEAT_LABEL[rep],
          due && (due === today ? "امروز" : formatJalali(due, { short: true })),
          o.time && fa(o.time),
        ]
          .filter(Boolean)
          .join(" · ");
      }
      case "shop":
        return `خرید · ${(o.need ?? !!it.need) ? "ضروری" : "آرزو"}${o.qty && o.qty > 1 ? ` · ${fa(o.qty)} عدد` : ""}${o.price ? ` · ${money(o.price)} تومان` : ""}`;
      case "repair": {
        const d = o.date ?? today;
        const km = o.km ?? vehicle?.odometer;
        return `${d === today ? "امروز" : formatJalali(d, { short: true })}${km ? ` · ${money(km)} km` : ""}${o.cost ? ` · ${money(o.cost)} تومان` : ""}`;
      }
      default:
        return TYPE_LABEL[it.type];
    }
  };

  if (!template) return null;

  /* آیکون ذره‌بین و نوار جستجوی جمع‌شونده در سربرگ Modal کنار ضربدر */
  const headerSearchPortal =
    headerEl &&
    createPortal(
      <div
        data-tp-search-slot=""
        data-tp-search-open={searchOpen ? "true" : undefined}
        className={`flex shrink-0 items-center gap-1.5 ${searchOpen ? "min-w-0 flex-1" : ""}`}
      >
        {searchOpen && (
          <div className="relative min-w-0 flex-1 anim-fade">
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`جستجو در همهٔ موارد ${area.label}…`}
              aria-label="جستجوی مورد"
              autoComplete="off"
              enterKeyHint="search"
              className="h-10 w-full rounded-xl border border-brand/50 bg-surface2/80 pl-8 pr-3 text-[13px] text-ink outline-none transition focus:border-brand focus:bg-surface"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="پاک کردن متن جستجو"
                className="absolute left-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          aria-label={searchOpen ? "بستن جستجو" : "جستجو در موارد این بخش"}
          title={searchOpen ? "بستن جستجو" : "جستجو"}
          aria-expanded={searchOpen}
          onClick={() => {
            if (searchOpen) {
              setSearchOpen(false);
            } else {
              if (newCardMode) setNewCardMode(false);
              setSearchOpen(true);
            }
          }}
          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-lg transition active:scale-95 ${
            searchOpen
              ? "bg-brand-soft text-brand"
              : needle
                ? "bg-brand-soft/70 text-brand hover:bg-brand-soft"
                : "text-muted hover:bg-surface2 hover:text-ink"
          }`}
        >
          <Icon name="search" className="h-[18px] w-[18px]" />
          {!searchOpen && needle && (
            <span
              aria-hidden
              className="absolute left-2 top-2 h-2 w-2 rounded-full bg-brand ring-2 ring-surface"
            />
          )}
        </button>
      </div>,
      headerEl,
    );

  /* حالت ثبت کارت بانکی جدید داخل تب کارت‌های بانکی */
  if (newCardMode && template.id === "finance-cards" && !q) {
    return (
      <div ref={shellRef} data-tp-shell className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 py-4">
        <style>{TP_MODAL_CSS}</style>
        {headerSearchPortal}
        <div className="mb-3">
          <button
            type="button"
            onClick={() => setNewCardMode(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-surface2 px-3 py-1.5 text-xs font-semibold text-muted transition hover:text-ink"
          >
            <Icon name="back" className="h-4 w-4" /> بازگشت به فهرست
          </button>
        </div>
        <BankCardForm onClose={onClose} />
      </div>
    );
  }

  const manualAllowed = Boolean(onManual && template.id !== "finance-cards");
  const triggerManual = () => {
    if (!onManual) return;
    if (!selectedCount || window.confirm("به ثبت دستی بروی؟ انتخاب‌های ذخیره‌نشده کنار گذاشته می‌شوند.")) {
      onManual(template.id, vehicleId);
    }
  };

  return (
    <div ref={shellRef} data-tp-shell className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <style>{TP_MODAL_CSS}</style>
      {headerSearchPortal}

      {/* بدنهٔ دو‌ستونه در دسکتاپ، تک‌ستونه با نوار دسته‌های فشرده در موبایل */}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 overflow-hidden ${
          area.templates.length > 1 ? "md:grid-cols-[13.75rem_minmax(0,1fr)]" : ""
        }`}
      >
        {/* ── ستون دسته‌ها + خودرو (دسکتاپ) ─────────────────────────── */}
        {area.templates.length > 1 && (
          <aside
            aria-label="دسته‌های این بخش"
            className="no-scrollbar hidden min-h-0 flex-col gap-1 overflow-y-auto border-l border-line bg-bg/50 p-2.5 md:flex"
          >
            <div className="px-2 pb-1 pt-0.5 text-[11px] font-bold text-muted">دسته‌های {area.label}</div>
            {area.templates.map((t) => {
              const active = t.id === template.id && !needle;
              const tabSelected = selectedByTab[t.id] ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTemplateId(t.id);
                    setQuery("");
                    setSearchOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-right text-[12.5px] transition ${
                    active
                      ? "bg-brand-soft font-bold text-brand shadow-xs"
                      : "font-medium text-muted hover:bg-surface2 hover:text-ink"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm ${
                      active ? "bg-surface shadow-xs" : "bg-surface2/80"
                    }`}
                    aria-hidden
                  >
                    {t.emoji}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{t.shortLabel ?? t.title}</span>
                  {tabSelected > 0 ? (
                    <span className="num rounded-full bg-brand px-1.5 py-0.5 text-[10.5px] font-bold text-brand-ink">
                      +{fa(tabSelected)}
                    </span>
                  ) : (
                    <span className="num text-[11px] text-muted/80">
                      {t.items.length > 0 ? fa(t.items.length) : "فرم"}
                    </span>
                  )}
                </button>
              );
            })}

            {/* انتخابگر خودرو در پایین ستون کناری (فقط گاراژ) */}
            {isGarage && hasVehicleBound && data.vehicles.length > 0 && (
              <div className="mt-auto rounded-xl border border-line bg-surface p-2.5">
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-muted">
                    <Icon name="car" className="h-3.5 w-3.5" /> خودرو
                  </span>
                  <select
                    aria-label="خودرو"
                    value={vehicleId}
                    onChange={(e) => handleVehicleChange(e.target.value)}
                    className="min-h-9 w-full rounded-lg border border-line bg-surface2/70 px-2.5 text-xs font-semibold text-ink outline-none focus:border-brand"
                  >
                    {allowUnassigned && <option value="">بدون خودرو (عمومی)</option>}
                    {data.vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {vehicleTitle(v)}
                      </option>
                    ))}
                  </select>
                </label>
                {vehicle && (
                  <div className="num mt-1.5 truncate px-0.5 text-[10.5px] text-muted">
                    کارکرد فعلی: {money(vehicle.odometer)} km
                  </div>
                )}
              </div>
            )}
          </aside>
        )}

        {/* ── ستون اصلی: نوار دسته‌های موبایل + جستجو + فهرست ───────── */}
        <div className="flex min-h-0 flex-col overflow-hidden">
          {/* دسته‌های افقی فشرده (فقط موبایل) */}
          {area.templates.length > 1 && (
            <div
              className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto border-b border-line px-3.5 py-2 md:hidden"
              role="group"
              aria-label="دسته‌های این بخش"
            >
              {area.templates.map((t) => {
                const active = t.id === template.id && !needle;
                const tabSelected = selectedByTab[t.id] ?? 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTemplateId(t.id);
                      setQuery("");
                      setSearchOpen(false);
                    }}
                    className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-95 ${
                      active
                        ? "border-brand bg-brand text-brand-ink"
                        : "border-line bg-surface2/60 text-muted hover:text-ink"
                    }`}
                  >
                    <span aria-hidden>{t.emoji}</span>
                    <span>{t.shortLabel ?? t.title}</span>
                    {tabSelected > 0 && (
                      <span
                        className={`num rounded-full px-1.5 text-[10px] font-bold ${
                          active ? "bg-brand-ink/20 text-brand-ink" : "bg-brand-soft text-brand"
                        }`}
                      >
                        +{fa(tabSelected)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* انتخابگر فشردهٔ خودرو در موبایل (فقط گاراژ) */}
          {isGarage && hasVehicleBound && data.vehicles.length > 0 && (
            <div className="flex shrink-0 items-center gap-2 border-b border-line/70 bg-surface2/30 px-3.5 py-1.5 md:hidden">
              <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-muted">
                <Icon name="car" className="h-3.5 w-3.5" /> خودرو:
              </span>
              <select
                aria-label="خودرو"
                value={vehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                className="min-h-8 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink outline-none focus:border-brand"
              >
                {allowUnassigned && <option value="">بدون خودرو (عمومی)</option>}
                {data.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {vehicleTitle(v)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* نوار فشردهٔ راهنما، شمارش و انتخاب همه (جستجو به ذره‌بین کنار ضربدر منتقل شد) */}
          <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pb-2 pt-2.5 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2 text-[11.5px] text-muted">
              <span className="min-w-0 truncate" title={needle ? undefined : template.hint}>
                {needle
                  ? entries.length > 0
                    ? `${fa(entries.length)} مورد برای «${q}» پیدا شد`
                    : `موردی برای «${q}» پیدا نشد`
                  : template.hint}
              </span>
              {needle && !searchOpen && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="shrink-0 text-[11px] font-semibold text-brand hover:underline"
                >
                  پاک کردن
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!needle && entries.length > 0 && (
                <span className="num hidden text-[11px] text-muted/80 sm:inline">
                  {selectableKeys.length > 0
                    ? `${fa(visibleSelectedCount)} از ${fa(selectableKeys.length)}`
                    : "همه افزوده شده‌اند"}
                </span>
              )}
              {selectableKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelected(
                      allSelected
                        ? selected.filter((k) => !selectableKeys.includes(k))
                        : [...new Set([...selected, ...selectableKeys])],
                    )
                  }
                  className="min-h-8 shrink-0 rounded-lg border border-line bg-surface2/60 px-2.5 text-[11.5px] font-semibold text-brand transition hover:border-brand/50 hover:bg-brand-soft/50"
                >
                  {allSelected ? "لغو همه" : "انتخاب همه"}
                </button>
              )}
            </div>
          </div>

          {/* فهرست یکتا و اسکرول‌شونده */}
          <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3.5 pb-3 sm:px-4">
            {/* هشدار ثبت خودرو در گاراژ در صورت نبودن هیچ خودرویی */}
            {isGarage && data.vehicles.length === 0 && template.items.some((x) => x.type === "periodic") && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-800 dark:text-amber-300">
                برای افزودن سرویس‌های دوره‌ای به خودرو، ابتدا یک خودرو در گاراژ ثبت کن. تعمیرات و سایر موارد را می‌توانی بدون خودرو هم ثبت کنی.
              </div>
            )}

            {/* دکمهٔ اختصاصی ثبت کارت بانکی جدید در بخش مالی */}
            {!needle && template.id === "finance-cards" && (
              <button
                type="button"
                onClick={() => setNewCardMode(true)}
                className="flex w-full items-center gap-3 rounded-2xl border border-brand/40 bg-gradient-to-l from-brand to-indigo-700 px-3.5 py-2.5 text-right text-white shadow-sm transition hover:brightness-105 active:scale-[0.99]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/20 text-xl">💳</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold">ثبت کارت بانکی جدید</span>
                  <span className="block truncate text-[11px] opacity-90">
                    شماره کارت، شبا و تاریخ انقضا همراه با طرح کارت و یادآور خودکار
                  </span>
                </span>
                <Icon name="plus" className="h-4 w-4 shrink-0" />
              </button>
            )}

            {/* کارت اختصاصی برای تب اسناد شخصی که لیست الگوی عمومی ندارد */}
            {!needle && template.id === "personal-documents" && template.items.length === 0 && onManual && (
              <div className="rounded-2xl border border-line bg-surface2/50 p-4 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-brand-soft text-xl">🗂️</div>
                <div className="mt-2.5 text-sm font-extrabold">ثبت سند یا مدرک شخصی</div>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
                  شناسنامه، کارت ملی، گذرنامه، گواهینامه، دفترچه بیمه یا سایر مدارک با فیلدهای اختصاصی و عکس سند ثبت می‌شوند.
                </p>
                <Btn s="sm" className="mt-3" onClick={() => onManual("personal-documents")}>
                  <Icon name="plus" className="h-4 w-4" /> باز کردن فرم ثبت سند
                </Btn>
              </div>
            )}

            {/* حالت خالی جستجو */}
            {needle && entries.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-surface2 text-muted">
                  <Icon name="search" className="h-5 w-5" />
                </div>
                <p className="text-xs text-muted">موردی با عبارت «{q}» در این بخش پیدا نشد.</p>
                {manualAllowed && (
                  <Btn v="soft" s="sm" onClick={triggerManual}>
                    <Icon name="plus" className="h-4 w-4" /> ثبت دستی مورد
                  </Btn>
                )}
              </div>
            )}

            {/* گروه‌ها و ردیف‌ها */}
            {groupedEntries.map((grp, gIdx) => (
              <section key={grp.id || `g-${gIdx}`} className="space-y-1">
                {grp.label && (
                  <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-surface/95 px-1 py-1 text-[11px] font-extrabold text-muted backdrop-blur-xs">
                    <span aria-hidden>{grp.emoji}</span>
                    <span>{grp.label}</span>
                    <span className="num text-[10.5px] font-medium text-muted/70">({fa(grp.items.length)})</span>
                    <span className="h-px flex-1 bg-line/70" aria-hidden />
                  </div>
                )}

                <div className="divide-y divide-line/60 overflow-hidden rounded-2xl border border-line bg-surface2/25">
                  {grp.items.map(({ tab, it }) => {
                    const key = itemKey(tab.id, it);
                    const has = isAlreadyAdded(it, vehicleId);
                    const locked = has;
                    const on = !locked && selected.includes(key);
                    const marked = on || has;
                    const o = ovOf(key);
                    const isOpen = editing === key && on;
                    const emoji = o.emoji ?? ("emoji" in it ? it.emoji : undefined);
                    const tuned = Object.keys(o).length > 0;
                    const existingCount = existingCountOf(it, vehicleId);

                    return (
                      <div
                        key={key}
                        className={`transition-colors ${
                          on ? "bg-brand-soft/55" : locked ? "bg-surface2/20 opacity-65" : "hover:bg-surface2/55"
                        }`}
                      >
                        <div className="flex items-center gap-2 px-2.5 py-2">
                          <button
                            type="button"
                            disabled={locked}
                            aria-pressed={marked}
                            onClick={() => toggle(key)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-right"
                          >
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                                marked
                                  ? "border-brand bg-brand text-brand-ink"
                                  : "border-line bg-surface text-transparent"
                              }`}
                              aria-hidden
                            >
                              <Icon name="check" className="h-3.5 w-3.5" />
                            </span>

                            {emoji && (
                              <span className="shrink-0 text-base leading-none" aria-hidden>
                                {emoji}
                              </span>
                            )}

                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-semibold leading-5 text-ink">
                                {o.title?.trim() || it.title}
                              </span>
                              <span className="block truncate text-[11px] leading-4 text-muted">
                                {needle ? `${tab.emoji} ${tab.shortLabel ?? tab.title} · ` : ""}
                                {summaryOf(it, o)}
                              </span>
                            </span>
                          </button>

                          {has ? (
                            <Badge tone="green">افزوده‌شده</Badge>
                          ) : (
                            existingCount > 0 && <Badge tone="brand">{fa(existingCount)} ثبت‌شده</Badge>
                          )}

                          {!locked && (
                            <button
                              type="button"
                              onClick={() => openEditor(key)}
                              aria-label={`تنظیم ${it.title}`}
                              aria-expanded={isOpen}
                              title={it.type === "date" ? getTemplateMeta(it.title, it.category).coreDateLabel : "تنظیم جزئیات"}
                              className={`flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition ${
                                isOpen || tuned
                                  ? "border-brand bg-surface text-brand"
                                  : on
                                    ? "border-brand/40 bg-surface/80 text-brand"
                                    : "border-line bg-surface/70 text-muted hover:border-brand/40 hover:text-ink"
                              }`}
                            >
                              <Icon name={it.type === "date" ? "calendar" : "sliders"} className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">{it.type === "date" ? "تاریخ" : "تنظیم"}</span>
                            </button>
                          )}
                        </div>

                        {isOpen && (
                          <div className="space-y-3 border-t border-line/70 bg-surface px-3 py-3 anim-fade">
                            <ItemEditor
                              it={it}
                              o={o}
                              onPatch={(p) => patch(key, p)}
                              isGarage={isGarage}
                              vehicleOdometer={vehicle?.odometer}
                            />
                            <div className="flex items-center justify-between gap-2 pt-1">
                              {tuned ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOverrides((prev) => {
                                      const n = { ...prev };
                                      delete n[key];
                                      return n;
                                    })
                                  }
                                  className="text-[11px] font-medium text-muted hover:text-red-500"
                                >
                                  بازگشت به پیش‌فرض
                                </button>
                              ) : (
                                <span />
                              )}
                              <Btn s="sm" v="soft" onClick={() => setEditing(null)}>
                                <Icon name="check" className="h-4 w-4" /> بستن جزئیات
                              </Btn>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {/* ── نوار عمل تک‌خطی و چسبان پایین پنجره ───────────────────── */}
      <div className="safe-b flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`num grid h-8 min-w-8 shrink-0 place-items-center rounded-lg px-2 text-xs font-extrabold ${
              selectedCount > 0 ? "bg-brand-soft text-brand" : "bg-surface2 text-muted"
            }`}
          >
            {fa(selectedCount)}
          </span>
          <div className="min-w-0 leading-4">
            <span className="block truncate text-xs font-semibold text-ink">
              {selectedCount > 0 ? "مورد انتخاب شده" : "موردی انتخاب نشده"}
            </span>
            {selectedCount > visibleSelectedCount ? (
              <span className="block truncate text-[10.5px] text-muted">
                {fa(selectedCount - visibleSelectedCount)} مورد در دسته‌های دیگر
              </span>
            ) : null}
          </div>
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelected([]);
                setEditing(null);
              }}
              className="shrink-0 text-[11px] font-semibold text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              پاک‌کردن
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {manualAllowed && (
            <Btn v="ghost" s="sm" onClick={triggerManual}>
              <Icon name="plus" className="h-4 w-4" />
              <span>ثبت دستی</span>
            </Btn>
          )}

          <Btn
            s="sm"
            disabled={selectedCount === 0}
            className="min-h-10 px-4"
            onClick={(e) => {
              const invalid = e.currentTarget
                .closest('[role="dialog"]')
                ?.querySelector<HTMLInputElement>("input:invalid");
              if (invalid) return invalid.reportValidity();
              apply();
            }}
          >
            {selectedCount > 0 ? (
              <>
                <Icon name="check" className="h-4 w-4" />
                <span>افزودن {fa(selectedCount)} مورد</span>
              </>
            ) : (
              <span>افزودن</span>
            )}
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ویرایشگر یکپارچهٔ هر الگو پیش از افزودن (حفظ کامل تمام فیلدهای اختصاصی الگوها) */
function ItemEditor({
  it,
  o,
  onPatch,
  isGarage,
  vehicleOdometer,
}: {
  it: AreaTemplateItem;
  o: Override;
  onPatch: (p: Override) => void;
  isGarage: boolean;
  vehicleOdometer?: number;
}) {
  const today = todayISO();
  const meta = getTemplateMeta(it.title, it.type === "date" ? it.category : undefined);
  const setDetail = (dk: string, dv: string) => onPatch({ details: { ...(o.details ?? {}), [dk]: dv } });
  const titleField = (
    <Field label="عنوان">
      <input className={inputCls} value={o.title ?? it.title} onChange={(e) => onPatch({ title: e.target.value })} />
    </Field>
  );

  const renderUnified = (
    header: ReactNode,
    coreSlots: Partial<Record<CoreBind, ReactNode>>,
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
          <DateInput
            yearRange={it.category === "birthday" ? "birth" : "default"}
            value={o.date ?? today}
            onChange={(d) => onPatch({ date: d ?? today })}
          />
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
              <select
                className={inputCls}
                value={validity}
                onChange={(e) => onPatch({ validityYears: Number(e.target.value) })}
              >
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
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--brand)]"
                checked={o.repeatYearly ?? !!it.repeatYearly}
                onChange={(e) => onPatch({ repeatYearly: e.target.checked })}
              />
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
            <input
              className={`${inputCls} text-center text-lg`}
              value={o.emoji ?? it.emoji}
              maxLength={4}
              onChange={(e) => onPatch({ emoji: e.target.value })}
            />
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
              <NumInput
                value={(o.intervalDays ?? it.intervalDays) || undefined}
                onChange={(n) => onPatch({ intervalDays: n ?? 0 })}
                suffix="روز"
                money={false}
              />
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
                    <NumInput
                      value={(o.intervalKm ?? it.intervalKm) || undefined}
                      onChange={(n) => onPatch({ intervalKm: n ?? 0 })}
                      suffix="کیلومتر"
                    />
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
                  <Field
                    label="کارکرد در آخرین سرویس"
                    hint={vehicleOdometer !== undefined ? `کارکرد فعلی خودرو: ${money(vehicleOdometer)} km` : undefined}
                  >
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
          <DateInput
            value={o.due ?? (recurring || o.time ? today : undefined)}
            onChange={(d) => onPatch({ due: d })}
            clearable={!!o.due}
          />
        </Field>
      );
      const timeField = meta.fields.find((f) => f.bind === "coreTime");
      const time = (
        <Field label={timeField?.label ?? "ساعت (اختیاری)"}>
          <input
            type="time"
            dir="ltr"
            className={inputCls}
            value={o.time ?? ""}
            onChange={(e) => onPatch({ time: e.target.value })}
          />
        </Field>
      );
      const extras: GroupExtra[] = [
        ...(!meta.fields.some((f) => f.bind === "coreDue")
          ? [{ key: "core:coreDue", group: G_DATES, full: true, node: coreDueNode }]
          : []),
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
              <Segmented value={o.repeat ?? it.repeat ?? "none"} onChange={(repeat) => onPatch({ repeat })} options={REPEATS} />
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
            <input
              className={`${inputCls} text-center text-lg`}
              value={o.emoji ?? it.emoji}
              maxLength={4}
              onChange={(e) => onPatch({ emoji: e.target.value })}
            />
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
              <Segmented
                value={(o.need ?? !!it.need) ? "need" : "wish"}
                onChange={(v) => onPatch({ need: v === "need" })}
                options={[
                  { v: "need", label: "ضروری" },
                  { v: "wish", label: "آرزو" },
                ]}
              />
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
      const coreStore = (
        <Field label="محل خرید">
          <input className={inputCls} value={o.store ?? ""} onChange={(e) => onPatch({ store: e.target.value })} />
        </Field>
      );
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
              <textarea
                className={`${inputCls} min-h-24 resize-y`}
                value={o.body ?? it.body}
                onChange={(e) => onPatch({ body: e.target.value })}
              />
            </Field>
          ),
        },
      ];
      return renderUnified(titleField, {}, extras);
    }
    case "repair": {
      const fallbackEmoji = it.kind === "other" ? "📝" : "🔩";
      const header = (
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input
              className={`${inputCls} text-center text-lg`}
              value={o.emoji ?? it.emoji ?? fallbackEmoji}
              maxLength={4}
              onChange={(e) => onPatch({ emoji: e.target.value })}
            />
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
        ...(!meta.fields.some((f) => f.bind === "coreCost")
          ? [{ key: "core:coreCost", group: G_MONEY, node: coreCostNode }]
          : []),
        ...(meta.showPlace && corePlaceNode && !meta.fields.some((f) => f.bind === "corePlace")
          ? [{ key: "core:corePlace", group: G_EXTRA, node: corePlaceNode }]
          : []),
      ];
      return renderUnified(header, { corePlace: corePlaceNode, coreCost: coreCostNode }, extras);
    }
  }
}
