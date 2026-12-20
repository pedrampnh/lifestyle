"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  addItem,
  buyItem,
  dateDaysLeft,
  getState,
  removeItem,
  setSettings,
  toggleHabitDay,
  toggleTask,
  updateItem,
  useStore,
  type DateCategory,
  type Habit,
  type ImportantDate,
  type Note,
  type Periodic,
  type Priority,
  type Repeat,
  type ShopItem,
  type Task,
  type Txn,
} from "@/lib/store";
import {
  AREAS,
  areaOfItem,
  findArea,
  resolveItemAreaTab,
  templateTabLabel,
  type Area,
  type AreaId,
  type AreaTemplate,
  type AreaTemplateItem,
} from "@/lib/areas";
import { addDays, fa, formatJalali, todayISO } from "@/lib/jalali";
import { clearIntent, peekIntent } from "@/lib/nav";
import { Btn, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, Segmented, Tabs, confirmDelete, inputCls, toast, toman } from "../ui";
import Cars from "./Cars";
import { HomeItemsSection } from "./HomeView";
import { BankCardForm, BankCardsSection } from "./BankCards";
import TemplatePicker from "./TemplatePicker";

const dayDiff = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const dayLabel = (n: number) => (n === 0 ? "امروز" : n < 0 ? `${fa(-n)} روز پیش` : `${fa(n)} روز دیگر`);

function moveItem(id: string, to: AreaId) {
  const current = getState().settings.areaOverrides;
  setSettings({ areaOverrides: { ...current, [id]: to } });
  toast(`به بخش «${findArea(to)?.label ?? ""}» منتقل شد`);
}

function MoveSelect({ value, onMove }: { value: AreaId; onMove: (to: AreaId) => void }) {
  return (
    <select
      aria-label="انتقال به بخش دیگر"
      value={value}
      onChange={(e) => onMove(e.target.value as AreaId)}
      className="max-w-[8.5rem] shrink-0 truncate rounded-lg border border-line bg-surface2/60 px-2 py-1 text-[11px] text-muted"
    >
      {AREAS.map((a) => (
        <option key={a.id} value={a.id}>
          {a.emoji} {a.label}
        </option>
      ))}
    </select>
  );
}

function Section({ title, count, children, hint, action }: { title: string; count?: number; children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-extrabold">{title}</h2>
          {count !== undefined && <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] text-muted num">{fa(count)}</span>}
        </div>
        {action}
      </div>
      {hint && <p className="-mt-1 mb-3 text-xs leading-6 text-muted">{hint}</p>}
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Empty2({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-surface2 px-3 py-3 text-center text-xs text-muted">{children}</p>;
}

/* نوار اکشن یکپارچهٔ همهٔ بخش‌ها و تب‌ها (عیناً مثل گاراژ) */
function UnifiedActionBar({
  onOpenTemplates,
  onAddNew,
  addLabel = "مورد جدید",
  hint,
}: {
  onOpenTemplates: () => void;
  onAddNew: () => void;
  addLabel?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Btn onClick={onOpenTemplates}>
        <Icon name="spark" className="h-4 w-4" /> الگوهای آماده
      </Btn>
      <Btn v="soft" onClick={onAddNew}>
        <Icon name="plus" className="h-4 w-4" /> {addLabel}
      </Btn>
      {hint && <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">{hint}</span>}
    </div>
  );
}

/* فرم ثبت سریع مورد جدید برای هر بخش/تب */
function QuickAddForm({
  area,
  areaTab,
  defaultKind = "task",
  onClose,
}: {
  area: Area;
  areaTab?: string;
  defaultKind?: AreaTemplateItem["type"];
  onClose: () => void;
}) {
  const [kind, setKind] = useState<AreaTemplateItem["type"]>(defaultKind);
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState("📌");
  const [due, setDue] = useState<string | undefined>(defaultKind === "date" ? todayISO() : undefined);
  const [repeatYearly, setRepeatYearly] = useState(false);
  const [intervalDays, setIntervalDays] = useState<number | undefined>(30);
  const [priority, setPriority] = useState<Priority>(2);
  const [repeat, setRepeat] = useState<Repeat>("none");
  const [shopKind, setShopKind] = useState<"need" | "wish">("need");
  const [body, setBody] = useState("");

  const kinds: { v: AreaTemplateItem["type"]; label: string }[] = [
    { v: "task", label: "کار" },
    { v: "date", label: "تاریخ" },
    { v: "periodic", label: "دوره‌ای" },
    { v: "habit", label: "عادت" },
    { v: "shop", label: "خرید" },
    { v: "note", label: "یادداشت" },
  ];

  const defaultDateCat = (): DateCategory => {
    if (area.id === "garage") return "insurance";
    if (area.id === "family") return "birthday";
    if (area.id === "finance") return "document";
    if (area.id === "home") return "bill";
    return "other";
  };

  return (
    <Form
      submitLabel="افزودن"
      onSubmit={() => {
        const clean = title.trim();
        if (!clean && kind !== "note") return;
        const now = new Date().toISOString();
        const tag = areaTab && areaTab !== "all" ? areaTab : undefined;
        let id = "";
        switch (kind) {
          case "task":
            id = addItem("tasks", { title: clean, priority, category: area.taskCategory, done: false, repeat, due, subtasks: [], areaTab: tag });
            break;
          case "date":
            id = addItem("dates", { title: clean, date: due ?? todayISO(), category: defaultDateCat(), repeatYearly, areaTab: tag });
            break;
          case "periodic":
            id = addItem("periodic", { title: clean, emoji: emoji || "🔁", intervalDays: intervalDays || 30, lastDate: todayISO(), areaTab: tag });
            break;
          case "habit":
            id = addItem("habits", { title: clean, emoji: emoji || "✅", days: [], areaTab: tag });
            break;
          case "shop":
            id = addItem("shop", { title: clean, qty: 1, priority, kind: shopKind, bought: false, areaTab: tag });
            break;
          case "note":
            id = addItem("notes", { title: clean || "یادداشت جدید", body, color: "default", pinned: false, updatedAt: now, areaTab: tag });
            break;
        }
        if (id) setSettings({ areaOverrides: { ...getState().settings.areaOverrides, [id]: area.id } });
        toast(`به «${area.label}» اضافه شد ✅`);
        onClose();
      }}
    >
      <Field label="نوع مورد">
        <div className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <button
              key={k.v}
              type="button"
              onClick={() => setKind(k.v)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${kind === k.v ? "border-brand bg-brand-soft text-brand" : "border-line text-muted"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </Field>

      <div className={kind === "periodic" || kind === "habit" ? "grid grid-cols-[64px_1fr] gap-3" : ""}>
        {(kind === "periodic" || kind === "habit") && (
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={emoji} maxLength={4} onChange={(e) => setEmoji(e.target.value)} />
          </Field>
        )}
        <Field label="عنوان">
          <input autoFocus required={kind !== "note"} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان مورد جدید…" />
        </Field>
      </div>

      {kind === "task" && (
        <>
          <Field label="مهلت (اختیاری)">
            <DateInput value={due} onChange={setDue} clearable />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="اولویت">
              <Segmented value={priority} onChange={setPriority} options={[{ v: 3, label: "فوری" }, { v: 2, label: "مهم" }, { v: 1, label: "عادی" }]} />
            </Field>
            <Field label="تکرار">
              <select className={inputCls} value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                <option value="none">یک‌بار</option>
                <option value="daily">روزانه</option>
                <option value="weekly">هفتگی</option>
                <option value="monthly">ماهانه</option>
                <option value="yearly">سالانه</option>
              </select>
            </Field>
          </div>
        </>
      )}

      {kind === "date" && (
        <>
          <Field label="تاریخ مناسبت / سررسید">
            <DateInput value={due ?? todayISO()} onChange={(d) => setDue(d ?? todayISO())} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={repeatYearly} onChange={(e) => setRepeatYearly(e.target.checked)} />
            هر سال تکرار شود
          </label>
        </>
      )}

      {kind === "periodic" && (
        <Field label="هر چند روز یک‌بار؟">
          <NumInput value={intervalDays} onChange={setIntervalDays} suffix="روز" money={false} />
        </Field>
      )}

      {kind === "shop" && (
        <Field label="نوع">
          <Segmented value={shopKind} onChange={setShopKind} options={[{ v: "need", label: "ضروری" }, { v: "wish", label: "آرزو" }]} />
        </Field>
      )}

      {kind === "note" && (
        <Field label="متن یادداشت">
          <textarea className={`${inputCls} min-h-24 resize-y`} value={body} onChange={(e) => setBody(e.target.value)} placeholder="متن یادداشت…" />
        </Field>
      )}
    </Form>
  );
}

/* نوع پیش‌فرض برای دکمهٔ «+ مورد جدید» روی هر تب الگو */
function defaultKindOfTemplate(tpl?: AreaTemplate): AreaTemplateItem["type"] {
  if (!tpl || !tpl.items.length) return "task";
  const counts = new Map<AreaTemplateItem["type"], number>();
  for (const it of tpl.items) counts.set(it.type, (counts.get(it.type) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export default function AreaView({ areaId }: { areaId: AreaId }) {
  const area = findArea(areaId) ?? AREAS[0];
  const data = useStore((s) => s);
  const overrides = data.settings.areaOverrides;
  const [activeTab, setActiveTab] = useState<string>("all");
  const [draft, setDraft] = useState("");
  const [picker, setPicker] = useState<{ templateId: string; vehicleId?: string } | null>(null);
  const [quickAdd, setQuickAdd] = useState<{ tabId?: string; kind?: AreaTemplateItem["type"] } | null>(null);
  const [newCardOpen, setNewCardOpen] = useState(false);

  // اگر کاربر از صفحهٔ «فهرست الگوها» با intent باز شدن الگوها وارد شود، پنجرهٔ واحد فوراً باز می‌شود
  useEffect(() => {
    const it = peekIntent(area.path);
    if (it?.templates === "open") {
      setPicker({ templateId: area.templates[0]?.id ?? "" });
      clearIntent();
    }
  }, [area.path, area.templates]);

  const today = todayISO();
  const of = (c: Parameters<typeof areaOfItem>[0], item: { id: string; category?: string; vehicleId?: string | null; cardId?: string | null }) =>
    areaOfItem(c, item, overrides) === area.id;

  const tasks = data.tasks.filter((t) => of("tasks", t));
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || a.priority - b.priority);
  const doneCount = tasks.length - openTasks.length;
  const dates = data.dates.filter((d) => of("dates", d)).sort((a, b) => dateDaysLeft(a).days - dateDaysLeft(b).days);
  const periodic = data.periodic.filter((p) => !p.vehicleId && of("periodic", p));
  const habits = data.habits.filter((h) => of("habits", h));
  const shop = data.shop.filter((s) => !s.bought && of("shop", s));
  const notes = data.notes.filter((n) => of("notes", n));
  const txns = data.txns.filter((t) => of("txns", t)).sort((a, b) => b.date.localeCompare(a.date));
  const homeItems = area.id === "home" ? data.homeItems : [];
  const bankCards = area.id === "finance" ? data.bankCards : [];

  const monthPrefix = today.slice(0, 7);
  const monthSpend = txns.filter((t) => t.type === "expense" && t.date.slice(0, 7) === monthPrefix).reduce((sum, t) => sum + t.amount, 0);
  const upcoming = dates.filter((d) => {
    const n = dateDaysLeft(d).days;
    return n >= 0 && n <= 30;
  }).length;

  /* دسته‌بندی همهٔ موارد این بخش به تب‌های الگو (شامل هر الگوی آینده در areas.ts) */
  const buckets = useMemo(() => {
    const map = new Map<
      string,
      { tasks: Task[]; dates: ImportantDate[]; periodic: Periodic[]; habits: Habit[]; shop: ShopItem[]; notes: Note[] }
    >();
    const ensure = (k: string) => {
      let b = map.get(k);
      if (!b) {
        b = { tasks: [], dates: [], periodic: [], habits: [], shop: [], notes: [] };
        map.set(k, b);
      }
      return b;
    };
    for (const t of area.templates) ensure(t.id);

    openTasks.forEach((x) => {
      const tab = resolveItemAreaTab(area, "task", x);
      if (tab) ensure(tab).tasks.push(x);
    });
    dates.forEach((x) => {
      if (area.id === "garage" && x.vehicleId) return; // مدارک متصل به خودرو داخل DatesList نمایش داده می‌شوند
      const tab = resolveItemAreaTab(area, "date", x);
      if (tab) ensure(tab).dates.push(x);
    });
    periodic.forEach((x) => {
      const tab = resolveItemAreaTab(area, "periodic", x);
      if (tab) ensure(tab).periodic.push(x);
    });
    habits.forEach((x) => {
      const tab = resolveItemAreaTab(area, "habit", x);
      if (tab) ensure(tab).habits.push(x);
    });
    shop.forEach((x) => {
      const tab = resolveItemAreaTab(area, "shop", x);
      if (tab) ensure(tab).shop.push(x);
    });
    notes.forEach((x) => {
      const tab = resolveItemAreaTab(area, "note", x);
      if (tab) ensure(tab).notes.push(x);
    });
    return map;
  }, [area, openTasks, dates, periodic, habits, shop, notes]);

  const countOfTab = (tabId: string) => {
    const b = buckets.get(tabId);
    const base = b ? b.tasks.length + b.dates.length + b.periodic.length + b.habits.length + b.shop.length + b.notes.length : 0;
    if (tabId === "home-maintenance") return base + homeItems.length;
    if (tabId === "finance-cards") return base + bankCards.length;
    if (tabId === "finance-budget") return base + txns.length;
    return base;
  };

  const addTask = (tag?: string) => {
    const title = draft.trim();
    if (!title) return;
    const id = addItem("tasks", {
      title,
      priority: 2,
      category: area.taskCategory,
      done: false,
      repeat: "none",
      subtasks: [],
      areaTab: tag && tag !== "all" ? tag : undefined,
    });
    setSettings({ areaOverrides: { ...getState().settings.areaOverrides, [id]: area.id } });
    setDraft("");
    toast(`کار به «${area.label}» اضافه شد`);
  };

  /* رندر یکپارچهٔ لیست موارد (برای تب «همه» یا یک تب الگوی مشخص) */
  const renderRows = ({
    tList,
    dList,
    pList,
    hList,
    sList,
    nList,
    txList,
    emptyHint,
    compactSections = false,
    suppressEmpty = false,
  }: {
    tList: Task[];
    dList: ImportantDate[];
    pList: Periodic[];
    hList: Habit[];
    sList: ShopItem[];
    nList: Note[];
    txList?: Txn[];
    emptyHint?: string;
    compactSections?: boolean;
    suppressEmpty?: boolean;
  }) => {
    const hasAny = tList.length + dList.length + pList.length + hList.length + sList.length + nList.length + (txList?.length ?? 0) > 0;
    if (compactSections && !hasAny) {
      if (suppressEmpty) return null;
      return (
        <Empty
          emoji={area.templates.find((x) => x.id === activeTab)?.emoji ?? area.emoji}
          title="هنوز موردی در این بخش ثبت نشده"
          hint={emptyHint ?? "از دکمهٔ «الگوهای آماده» یا «مورد جدید» بالا استفاده کن تا خیلی سریع شروع کنی."}
        />
      );
    }

    return (
      <div className="space-y-4">
        {(!compactSections || tList.length > 0) && (
          <Section title="کارها" count={tList.length}>
            {!compactSections && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTask(activeTab);
                }}
              >
                <input className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="کار تازه برای این بخش…" />
                <Btn type="submit" disabled={!draft.trim()}>
                  <Icon name="plus" className="h-4 w-4" />
                </Btn>
              </form>
            )}
            {tList.length === 0 && <Empty2>کار بازی ثبت نشده است.</Empty2>}
            {tList.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                <button
                  type="button"
                  aria-label="انجام شد"
                  onClick={() => toggleTask(t.id)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-brand text-transparent transition hover:bg-brand-soft"
                >
                  ✓
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.title}</div>
                  <div className="text-[11px] text-muted">
                    {t.due ? `تا ${formatJalali(t.due)}` : "بدون مهلت"}
                    {t.cardId ? " • خودکار (کارت بانکی)" : ""}
                  </div>
                </div>
                <MoveSelect value={area.id} onMove={(to) => moveItem(t.id, to)} />
                <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این کار حذف شود؟") && removeItem("tasks", t.id)} />
              </div>
            ))}
            {!compactSections && doneCount > 0 && <p className="pt-1 text-[11px] text-muted">{fa(doneCount)} کار در این بخش انجام شده است.</p>}
          </Section>
        )}

        {(!compactSections || dList.length > 0) && (
          <Section title="یادآورها و تاریخ‌ها" count={dList.length}>
            {dList.length === 0 && <Empty2>تاریخی ثبت نشده است.</Empty2>}
            {dList.map((d) => {
              const n = dateDaysLeft(d).days;
              return (
                <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{d.cardId ? "💳" : "📅"}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{d.title}</div>
                    <div className="text-[11px] text-muted">
                      {formatJalali(d.date)} • <span className={n <= 14 ? "font-semibold text-red-500" : ""}>{dayLabel(n)}</span>
                      {d.repeatYearly ? " • سالانه" : ""}
                      {d.cardId ? " • خودکار" : ""}
                    </div>
                  </div>
                  <MoveSelect value={area.id} onMove={(to) => moveItem(d.id, to)} />
                  <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این یادآور حذف شود؟") && removeItem("dates", d.id)} />
                </div>
              );
            })}
          </Section>
        )}

        {(!compactSections || pList.length > 0) && (
          <Section title="سرویس‌ها و یادآورهای دوره‌ای" count={pList.length} hint="بعد از انجام هر مورد، دکمهٔ ثبت را بزن تا زمان بعدی محاسبه شود.">
            {pList.length === 0 && <Empty2>مورد دوره‌ای ثبت نشده است.</Empty2>}
            {pList.map((p) => {
              const next = p.lastDate && p.intervalDays ? addDays(p.lastDate, p.intervalDays) : null;
              const left = next ? dayDiff(today, next) : null;
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{p.emoji ?? "🔁"}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{p.title}</div>
                    <div className={`text-[11px] ${left !== null && left < 0 ? "text-red-500" : "text-muted"}`}>
                      {next ? `سررسید: ${formatJalali(next)} (${dayLabel(left ?? 0)})` : "هنوز ثبت نشده"}
                    </div>
                  </div>
                  <Btn
                    v="soft"
                    s="sm"
                    onClick={() => {
                      updateItem("periodic", p.id, { lastDate: today });
                      toast("انجام شد و زمان بعدی تنظیم شد ✅");
                    }}
                  >
                    ثبت امروز
                  </Btn>
                  <MoveSelect value={area.id} onMove={(to) => moveItem(p.id, to)} />
                  <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این یادآور حذف شود؟") && removeItem("periodic", p.id)} />
                </div>
              );
            })}
          </Section>
        )}

        {(!compactSections || hList.length > 0) && (
          <Section title="عادت‌ها" count={hList.length}>
            {hList.length === 0 && <Empty2>عادتی ثبت نشده است.</Empty2>}
            {hList.map((h) => {
              const done = h.days.includes(today);
              return (
                <div key={h.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleHabitDay(h.id, today)}
                    aria-pressed={done}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg transition ${done ? "bg-emerald-500 text-white" : "bg-surface2"}`}
                  >
                    {done ? "✓" : h.emoji}
                  </button>
                  <div className="min-w-0 flex-1 truncate text-sm font-semibold">{h.title}</div>
                  <MoveSelect value={area.id} onMove={(to) => moveItem(h.id, to)} />
                  <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این عادت حذف شود؟") && removeItem("habits", h.id)} />
                </div>
              );
            })}
          </Section>
        )}

        {(!compactSections || sList.length > 0) && (
          <Section title="خرید و نیازها" count={sList.length}>
            {sList.length === 0 && <Empty2>موردی برای خرید ثبت نشده است.</Empty2>}
            {sList.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                <button
                  type="button"
                  aria-label="خریداری شد"
                  onClick={() => buyItem(s.id, true)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-brand transition hover:bg-brand-soft"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{s.title}</div>
                  <div className="text-[11px] text-muted">{s.kind === "need" ? "ضروری" : "آرزو"}</div>
                </div>
                <MoveSelect value={area.id} onMove={(to) => moveItem(s.id, to)} />
                <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این مورد حذف شود؟") && removeItem("shop", s.id)} />
              </div>
            ))}
          </Section>
        )}

        {txList && (!compactSections || txList.length > 0) && (
          <Section
            title="مالی این بخش"
            count={txList.length}
            hint="هزینه‌ها و درآمدهایی که دسته‌شان به این بخش تعلق دارد."
            action={
              <a href="#/money" className="text-xs font-semibold text-brand hover:underline">
                دفتر مالی کامل ←
              </a>
            }
          >
            {txList.length === 0 && <Empty2>تراکنشی برای این بخش ثبت نشده است.</Empty2>}
            {txList.slice(0, 8).map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${t.type === "income" ? "bg-emerald-500/15" : "bg-red-500/10"}`}>
                  {t.type === "income" ? "📈" : "💸"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.note || t.category}</div>
                  <div className="text-[11px] text-muted">
                    {t.category} • {formatJalali(t.date)}
                  </div>
                </div>
                <div className={`shrink-0 text-xs font-bold num ${t.type === "income" ? "text-emerald-600" : "text-red-500"}`}>{toman(t.amount)}</div>
                <MoveSelect value={area.id} onMove={(to) => moveItem(t.id, to)} />
              </div>
            ))}
          </Section>
        )}

        {(!compactSections || nList.length > 0) && (
          <Section
            title="یادداشت‌ها"
            count={nList.length}
            action={
              <a href="#/notes" className="text-xs font-semibold text-brand hover:underline">
                ویرایش کامل ←
              </a>
            }
          >
            {nList.length === 0 && <Empty2>یادداشتی ثبت نشده است.</Empty2>}
            {nList.map((n) => (
              <div key={n.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {n.pinned ? "📌 " : ""}
                    {n.title || "بدون عنوان"}
                  </div>
                  {n.body && <div className="line-clamp-2 text-[11.5px] leading-5 text-muted">{n.body}</div>}
                </div>
                <MoveSelect value={area.id} onMove={(to) => moveItem(n.id, to)} />
                <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این یادداشت حذف شود؟") && removeItem("notes", n.id)} />
              </div>
            ))}
          </Section>
        )}
      </div>
    );
  };

  /* رندر محتوای یک تب الگوی مشخص (هم در گاراژ و هم در سایر ۷ بخش) */
  const renderGarageTemplateTab = (templateId: string, vehicleId?: string) => {
    if (templateId === "all") {
      return renderRows({
        tList: openTasks,
        dList: dates.filter((d) => !d.vehicleId),
        pList: periodic,
        hList: habits,
        sList: shop,
        nList: notes,
        compactSections: true,
        suppressEmpty: true,
      });
    }
    const tpl = area.templates.find((t) => t.id === templateId);
    const b = buckets.get(templateId) ?? { tasks: [], dates: [], periodic: [], habits: [], shop: [], notes: [] };
    const isPapers = templateId === "garage-papers";
    const isService = templateId === "garage-service";
    const hasItems = b.tasks.length + b.dates.length + b.periodic.length + b.habits.length + b.shop.length + b.notes.length > 0;

    // داخل تب «بیمه و اسناد» وقتی خودرو هست، DatesList دکمه‌های خودش را دارد و زیرش فقط کارهای مرتبط مثل خلافی نمایش داده می‌شوند
    if (isPapers && vehicleId) {
      if (!b.tasks.length && !b.notes.length && !b.shop.length) return null;
      return renderRows({
        tList: b.tasks,
        dList: [],
        pList: [],
        hList: [],
        sList: b.shop,
        nList: b.notes,
        compactSections: true,
      });
    }

    return (
      <div className="space-y-4">
        <UnifiedActionBar
          onOpenTemplates={() => setPicker({ templateId, vehicleId })}
          onAddNew={() => setQuickAdd({ tabId: templateId, kind: defaultKindOfTemplate(tpl) })}
          hint={tpl ? `${tpl.hint}` : "مورد موردنظر را از الگوهای آماده انتخاب کن یا مورد جدید ثبت کن."}
        />
        {isService && !vehicleId && !hasItems ? (
          <Empty emoji="🚗" title="ابتدا یک خودرو ثبت کن" hint="برای ثبت سرویس‌های دوره‌ای بر اساس کیلومتر و زمان، ابتدا از دکمهٔ بالا خودرویت را اضافه کن." />
        ) : (
          renderRows({
            tList: b.tasks,
            dList: b.dates,
            pList: b.periodic,
            hList: b.habits,
            sList: b.shop,
            nList: b.notes,
            compactSections: true,
            emptyHint: tpl?.hint,
          })
        )}
      </div>
    );
  };

  const renderGarageActionBar = (_templateId: string, vehicleId?: string) => (
    <UnifiedActionBar
      onOpenTemplates={() => setPicker({ templateId: area.templates[0]?.id ?? "", vehicleId })}
      onAddNew={() => setQuickAdd({ tabId: undefined, kind: "task" })}
      hint="موارد آماده را از «الگوهای آماده» انتخاب کن یا با «مورد جدید» مورد دلخواهت را ثبت کن."
    />
  );

  /* تب‌های افقی یکپارچه برای ۷ بخش دیگر (خودکار از روی area.templates ساخته می‌شود) */
  const totalCount =
    openTasks.length + dates.length + periodic.length + habits.length + shop.length + notes.length + txns.length + homeItems.length + bankCards.length;
  const nonGarageTabOptions = [
    { v: "all", label: "📋 همه", count: totalCount || undefined },
    ...area.templates.map((t) => ({
      v: t.id,
      label: templateTabLabel(t),
      count: countOfTab(t.id) || undefined,
    })),
  ];

  const activeTemplate = area.templates.find((t) => t.id === activeTab);
  const activeBucket = buckets.get(activeTab);

  return (
    <div className="space-y-5">
      {/* کارت هیروی یکپارچهٔ همهٔ ۸ بخش زندگی */}
      <section className={`overflow-hidden rounded-3xl bg-gradient-to-br ${area.gradient} p-5 text-white shadow-lg`}>
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/20 text-4xl">{area.emoji}</div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold">{area.label}</h1>
            <p className="mt-1 text-sm leading-6 opacity-90">{area.tagline}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/15 px-2 py-3">
            <div className="text-xl font-extrabold num">{fa(openTasks.length)}</div>
            <div className="text-[11px] opacity-90">کار باز</div>
          </div>
          <div className="rounded-2xl bg-white/15 px-2 py-3">
            <div className="text-xl font-extrabold num">{fa(upcoming)}</div>
            <div className="text-[11px] opacity-90">یادآور ۳۰ روز آینده</div>
          </div>
          <div className="rounded-2xl bg-white/15 px-2 py-3">
            <div className="truncate text-base font-extrabold num">{monthSpend ? toman(monthSpend) : "—"}</div>
            <div className="text-[11px] opacity-90">هزینهٔ این ماه</div>
          </div>
        </div>
      </section>

      {/* گاراژ: همان نوار تب یکپارچه شامل همهٔ الگوهای آماده (فعلی و آینده) + تاریخچه و هزینه‌ها */}
      {area.id === "garage" ? (
        <Cars
          embedded
          onOpenTemplate={(templateId, vehicleId) => setPicker({ templateId, vehicleId })}
          getTemplateCount={(templateId) =>
            templateId === "all" ? openTasks.length + dates.filter((d) => !d.vehicleId).length + periodic.length + habits.length + shop.length + notes.length : countOfTab(templateId)
          }
          renderTemplateTab={renderGarageTemplateTab}
          renderActionBar={renderGarageActionBar}
        />
      ) : (
        <div className="space-y-4">
          {/* نوار تب‌های افقی یکپارچه برای همهٔ بخش‌های زندگی */}
          <Tabs value={activeTab} onChange={setActiveTab} options={nonGarageTabOptions} />

          {/* نوار اکشن یکپارچه: «الگوهای آماده» + «مورد جدید» دقیقاً مثل گاراژ */}
          <UnifiedActionBar
            onOpenTemplates={() => setPicker({ templateId: activeTemplate?.id ?? area.templates[0]?.id ?? "" })}
            onAddNew={() =>
              activeTab === "finance-cards"
                ? setNewCardOpen(true)
                : setQuickAdd({ tabId: activeTab, kind: defaultKindOfTemplate(activeTemplate) })
            }
            addLabel={activeTab === "finance-cards" ? "ثبت کارت جدید" : "مورد جدید"}
            hint={
              activeTemplate
                ? `${activeTemplate.hint}`
                : "موارد آماده را از «الگوهای آماده» انتخاب کن یا با «مورد جدید» مورد دلخواهت را ثبت کن."
            }
          />

          {/* محتوای تب «همه» */}
          {activeTab === "all" && (
            <div className="space-y-4">
              {area.id === "finance" && (
                <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-extrabold">💳 کارت‌های بانکی</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("finance-cards")}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      مدیریت کامل ←
                    </button>
                  </div>
                  <BankCardsSection hideActionBar />
                </section>
              )}
              {area.id === "home" && <HomeItemsSection compact />}
              {renderRows({
                tList: openTasks,
                dList: dates,
                pList: periodic,
                hList: habits,
                sList: shop,
                nList: notes,
                txList: txns,
              })}
            </div>
          )}

          {/* محتوای یک تب الگوی خاص */}
          {activeTab !== "all" && (
            <div className="space-y-4">
              {activeTab === "finance-cards" && <BankCardsSection hideActionBar />}
              {activeTab === "home-maintenance" && <HomeItemsSection />}
              {activeBucket &&
                renderRows({
                  tList: activeBucket.tasks,
                  dList: activeBucket.dates,
                  pList: activeBucket.periodic,
                  hList: activeBucket.habits,
                  sList: activeBucket.shop,
                  nList: activeBucket.notes,
                  txList: activeTab === "finance-budget" ? txns : undefined,
                  compactSections: true,
                  suppressEmpty: activeTab === "finance-cards" || activeTab === "home-maintenance",
                  emptyHint: activeTemplate?.hint,
                })}
            </div>
          )}
        </div>
      )}

      {/* پنجرهٔ واحد الگوهای آماده */}
      <Modal open={!!picker} onClose={() => setPicker(null)} title={`✨ الگوهای آمادهٔ ${area.label}`}>
        {picker && (
          <TemplatePicker
            key={`${picker.templateId}:${picker.vehicleId ?? ""}`}
            area={area}
            initialTemplateId={picker.templateId}
            preferredVehicleId={picker.vehicleId}
            onClose={() => setPicker(null)}
          />
        )}
      </Modal>

      {/* پنجرهٔ ثبت سریع مورد جدید برای هر تب */}
      <Modal
        open={!!quickAdd}
        onClose={() => setQuickAdd(null)}
        title={`مورد جدید${activeTemplate ? ` · ${activeTemplate.shortLabel ?? activeTemplate.title}` : ` در ${area.label}`}`}
      >
        {quickAdd && (
          <QuickAddForm
            key={`${quickAdd.tabId ?? "all"}:${quickAdd.kind ?? "task"}`}
            area={area}
            areaTab={quickAdd.tabId}
            defaultKind={quickAdd.kind}
            onClose={() => setQuickAdd(null)}
          />
        )}
      </Modal>

      {/* پنجرهٔ ثبت سریع کارت بانکی جدید */}
      <Modal open={newCardOpen} onClose={() => setNewCardOpen(false)} title="ثبت کارت بانکی جدید">
        {newCardOpen && <BankCardForm onClose={() => setNewCardOpen(false)} />}
      </Modal>
    </div>
  );
}
