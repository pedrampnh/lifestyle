"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  addItem,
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
import { isLicenseTitle, licenseValidityYears, LEGACY_LICENSE_VALIDITY_YEARS, NEW_LICENSE_VALIDITY_YEARS } from "@/lib/date-rules";
import { clearIntent, goBack, peekIntent } from "@/lib/nav";
import { Btn, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, PhotoField, Segmented, Tabs, confirmDelete, inputCls, toast, toman } from "../ui";
import Cars, { LogForm } from "./Cars";
import { DateForm } from "./Dates";
import { PeriodicForm } from "./Periodic";
import { HomeItemsSection } from "./HomeView";
import { BankCardsSection } from "./BankCards";
import TemplatePicker from "./TemplatePicker";
import { PersonalDocumentForm, PersonalDocumentsSection, type PersonalDocumentFormState } from "./PersonalDocuments";
import { DetailsSummary, ItemDetailsSheet, UnifiedTemplateFields, type DetailExtraRow, type GroupExtra } from "../ItemFields";
import { G_DATES, G_EXTRA, G_MAIN, G_MONEY, cleanDetails, getTemplateMeta, validateTemplateDetails } from "@/lib/item-fields";
import { useEditor } from "../editor-context";
import { assetUrl } from "@/lib/pwa";
import { monthlySpend } from "@/lib/overview";

const dayDiff = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const dayLabel = (n: number) => (n === 0 ? "امروز" : n < 0 ? `${fa(-n)} روز پیش` : `${fa(n)} روز دیگر`);

function moveItem(id: string, to: AreaId) {
  const current = getState().settings.areaOverrides;
  setSettings({ areaOverrides: { ...current, [id]: to } });
  toast(`به بخش «${findArea(to)?.label ?? ""}» منتقل شد`);
}

function MoveSelect({ value, onMove }: { value: AreaId; onMove: (to: AreaId) => void }) {
  return (
    <label className="move-select">
      <span className="move-caption" aria-hidden="true">انتقال</span>
      <select
        aria-label="انتقال به بخش دیگر"
        value={value}
        onChange={(e) => onMove(e.target.value as AreaId)}
        className="min-h-9 min-w-0 flex-1 truncate rounded-lg border border-line bg-surface px-2 py-1 text-xs text-muted"
      >
        {AREAS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Section({ title, count, children, hint, action }: { title: string; count?: number; children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <section className="area-section">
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

/* نوار اکشن یکپارچهٔ همهٔ بخش‌ها و تب‌ها (عیناً مثل گاراژ) */
function UnifiedActionBar({
  onAddNew,
  addLabel = "افزودن مورد",
  hint,
}: {
  onAddNew: () => void;
  addLabel?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Btn onClick={onAddNew}>
        <Icon name="plus" className="h-4 w-4" /> {addLabel}
      </Btn>
      {hint && <span className="min-w-32 flex-1 text-[13px] leading-6 text-muted">{hint}</span>}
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
  const [amount, setAmount] = useState<number | undefined>();
  const [price, setPrice] = useState<number>();
  const [store, setStore] = useState("");
  const [time, setTime] = useState("");
  const [photo, setPhoto] = useState<string | undefined>();
  const [validityYears, setValidityYears] = useState<number>(NEW_LICENSE_VALIDITY_YEARS);
  const [details, setDetails] = useState<Record<string, string>>({});

  const kinds: { v: AreaTemplateItem["type"]; label: string }[] = [
    { v: "task", label: "کار" },
    { v: "date", label: "تاریخ" },
    { v: "periodic", label: "دوره‌ای" },
    { v: "habit", label: "عادت" },
    { v: "shop", label: "خرید" },
    { v: "note", label: "یادداشت" },
  ];

  const defaultDateCat = (): DateCategory => {
    const value = title.trim();
    if (/بیمه/.test(value)) return "insurance";
    if (/معاینه/.test(value)) return "inspection";
    if (/عوارض|قبض|مالیات/.test(value)) return "bill";
    if (/گواهینامه|گذرنامه|کارت ملی|سند|مدارک|کارت/.test(value)) return "document";
    if (area.id === "family") return "birthday";
    if (area.id === "home") return "bill";
    if (area.id === "finance" || areaTab === "personal-documents") return "document";
    if (area.id === "garage") return "document";
    return "other";
  };
  const license = isLicenseTitle(title);

  return (
    <Form
      submitLabel="افزودن"
      onSubmit={() => {
        const clean = title.trim();
        if (!clean && (kind !== "note" || !body.trim())) return toast("عنوان یا متن مورد را بنویس.");
        if (kind === "periodic" && !intervalDays) return toast("فاصلهٔ زمانی باید بیشتر از صفر باشد.");
        if (kind === "task" && (repeat !== "none" || time) && !due) return toast("برای تکرار یا ساعت، مهلت را مشخص کن.");
        const now = new Date().toISOString();
        const tag = areaTab && areaTab !== "all" ? areaTab : undefined;
        let id = "";
        const detailsError = validateTemplateDetails(clean, details, { amount, price, date: due ?? todayISO(), due });
        if (detailsError) return toast(detailsError);
        const common = { areaTab: tag, templateTitle: getTemplateMeta(clean).matched ? clean : undefined, details: cleanDetails(details) };
        switch (kind) {
          case "task":
            id = addItem("tasks", { ...common, title: clean, priority, category: area.taskCategory, done: false, repeat, due, time: time || undefined, subtasks: [] });
            break;
          case "date":
            id = addItem("dates", {
              title: clean,
              date: due ?? todayISO(),
              category: defaultDateCat(),
              repeatYearly: license ? false : repeatYearly,
              validityYears: license ? licenseValidityYears(validityYears) : undefined,
              amount: getTemplateMeta(clean, defaultDateCat()).showAmount ? amount : undefined,
              photo,
              ...common,
            });
            break;
          case "periodic":
            id = addItem("periodic", { ...common, title: clean, emoji, intervalDays, lastDate: todayISO() });
            break;
          case "habit":
            id = addItem("habits", { ...common, title: clean, emoji, days: [] });
            break;
          case "shop":
            id = addItem("shop", { ...common, title: clean, qty: 1, price, store: store.trim() || undefined, priority, kind: shopKind, bought: false });
            break;
          case "note":
            id = addItem("notes", { ...common, title: clean || "یادداشت جدید", body, color: "default", pinned: false, updatedAt: now });
            break;
        }
        if (id) setSettings({ areaOverrides: { ...getState().settings.areaOverrides, [id]: area.id } });
        toast(`به «${area.label}» اضافه شد.`);
        onClose();
      }}
    >
      <Field label="نوع مورد">
        <div className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <button
              key={k.v}
              type="button"
              aria-pressed={kind === k.v}
              onClick={() => setKind(k.v)}
              className={`min-h-10 rounded-lg border px-3 py-1 text-[13px] font-medium transition ${kind === k.v ? "border-brand bg-brand-soft text-brand" : "border-line text-muted"}`}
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
          <input required={kind !== "note"} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان مورد جدید…" />
        </Field>
      </div>

      {(() => {
        const meta = getTemplateMeta(title, kind === "date" ? defaultDateCat() : undefined);
        if (meta.matched) {
          const coreDateNode = (
            <Field label={meta.coreDateLabel} hint={meta.coreDateHint}>
              <DateInput yearRange={defaultDateCat() === "birthday" ? "birth" : "default"} value={due ?? todayISO()} onChange={(d) => setDue(d ?? todayISO())} />
            </Field>
          );
          const coreDueNode = (
            <Field label={meta.coreDueLabel}>
              <DateInput value={due} onChange={setDue} clearable />
            </Field>
          );
          const extras: GroupExtra[] = [];
          const coreTime = <Field label="ساعت (اختیاری)"><input className={inputCls} type="time" dir="ltr" value={time} onChange={e => setTime(e.target.value)} /></Field>;
          const corePrice = <Field label={meta.fields.find(x => x.bind === "corePrice")?.label ?? "قیمت تقریبی"}><NumInput value={price} onChange={setPrice} suffix="تومان" /></Field>;
          const coreStore = <Field label="محل خرید"><input className={inputCls} value={store} onChange={e => setStore(e.target.value)} /></Field>;
          if (kind === "task") {
            if (!meta.fields.some((x) => x.bind === "coreDue")) extras.push({ key: "core:coreDue", group: G_DATES, full: true, node: coreDueNode });
            if (meta.showTime) extras.push({ key: "core:coreTime", group: G_DATES, node: coreTime });
            extras.push({
              key: "core:priority",
              group: G_DATES,
              node: (
                <Field label="اولویت">
                  <Segmented value={priority} onChange={setPriority} options={[{ v: 3, label: "فوری" }, { v: 2, label: "مهم" }, { v: 1, label: "عادی" }]} />
                </Field>
              ),
            });
            extras.push({
              key: "core:repeat",
              group: G_DATES,
              node: (
                <Field label="تکرار">
                  <select className={inputCls} value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                    <option value="none">یک‌بار</option>
                    <option value="daily">روزانه</option>
                    <option value="weekly">هفتگی</option>
                    <option value="monthly">ماهانه</option>
                    <option value="yearly">سالانه</option>
                  </select>
                </Field>
              ),
            });
          } else if (kind === "date") {
            if (!meta.fields.some((x) => x.bind === "coreDate")) extras.push({ key: "core:coreDate", group: G_DATES, full: true, node: coreDateNode });
            if (license) {
              extras.push({
                key: "core:validity",
                group: G_DATES,
                node: (
                  <Field label="اعتبار گواهینامه" hint="جدید: ۵ سال · قدیمی: ۱۰ سال">
                    <select className={inputCls} value={validityYears} onChange={(e) => setValidityYears(Number(e.target.value))}>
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
                    <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={repeatYearly} onChange={(e) => setRepeatYearly(e.target.checked)} />
                    هر سال تکرار شود
                  </label>
                ),
              });
            }
            if (meta.showAmount) {
              extras.push({
                key: "core:coreAmount",
                group: G_MONEY,
                node: (
                  <Field label={meta.coreAmountLabel}>
                    <NumInput value={amount} onChange={setAmount} suffix="تومان" />
                  </Field>
                ),
              });
            }
            if (meta.showPhoto) extras.push({ key: "core:photo", group: G_EXTRA, full: true, node: <PhotoField value={photo} onChange={setPhoto} /> });
          } else if (kind === "periodic") {
            extras.push({
              key: "core:intervalDays",
              group: G_DATES,
              node: (
                <Field label={meta.coreIntervalDaysLabel}>
                  <NumInput value={intervalDays} onChange={setIntervalDays} suffix="روز" money={false} />
                </Field>
              ),
            });
          } else if (kind === "shop") {
            extras.push({ key: "core:corePrice", group: G_MONEY, node: corePrice });
            extras.push({
              key: "core:need",
              group: G_MAIN,
              full: true,
              node: (
                <Field label="نوع">
                  <Segmented value={shopKind} onChange={setShopKind} options={[{ v: "need", label: "ضروری" }, { v: "wish", label: "آرزو" }]} />
                </Field>
              ),
            });
          } else if (kind === "note") {
            extras.push({
              key: "core:body",
              group: G_EXTRA,
              full: true,
              node: (
                <Field label="متن یادداشت">
                  <textarea className={`${inputCls} min-h-24 resize-y`} value={body} onChange={(e) => setBody(e.target.value)} placeholder="متن یادداشت…" />
                </Field>
              ),
            });
          }
          return (
            <UnifiedTemplateFields
              fields={meta.fields}
              values={details}
              onChange={(dk, dv) => setDetails((d) => ({ ...d, [dk]: dv }))}
              coreSlots={{ coreDate: coreDateNode, coreDue: coreDueNode, coreTime, corePrice, coreStore }}
              extras={extras}
            />
          );
        }
        return (
          <>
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
                  <DateInput yearRange={defaultDateCat() === "birthday" ? "birth" : "default"} value={due ?? todayISO()} onChange={(d) => setDue(d ?? todayISO())} />
                </Field>
                {license ? (
                  <Field label="اعتبار گواهینامه" hint="جدید: ۵ سال · قدیمی: ۱۰ سال">
                    <select className={inputCls} value={validityYears} onChange={(e) => setValidityYears(Number(e.target.value))}>
                      <option value={5}>۵ ساله (جدید)</option>
                      <option value={10}>۱۰ ساله (قدیمی)</option>
                    </select>
                  </Field>
                ) : (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={repeatYearly} onChange={(e) => setRepeatYearly(e.target.checked)} />
                    هر سال تکرار شود
                  </label>
                )}
                <PhotoField value={photo} onChange={setPhoto} />
              </>
            )}

            {kind === "periodic" && (
              <Field label="هر چند روز یک‌بار؟">
                <NumInput value={intervalDays} onChange={setIntervalDays} suffix="روز" money={false} />
              </Field>
            )}

            {kind === "shop" && (
              <Field label="قیمت تقریبی"><NumInput value={price} onChange={setPrice} suffix="تومان" /></Field>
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
          </>
        );
      })()}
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
  const openEditor = useEditor();
  const area = findArea(areaId) ?? AREAS[0];
  const data = useStore((s) => s);
  const overrides = data.settings.areaOverrides;
  const [activeTab, setActiveTab] = useState<string>("all");
  const [draft, setDraft] = useState("");
  const [picker, setPicker] = useState<{ templateId: string; vehicleId?: string } | null>(null);
  const [quickAdd, setQuickAdd] = useState<{ tabId?: string; kind?: AreaTemplateItem["type"] } | null>(null);
  /* ثبت دستیِ موارد وابسته به خودرو (سرویس، سند، تعمیر) با همان فرم‌های اختصاصی */
  const [garageForm, setGarageForm] = useState<{ kind: "log" | "periodic" | "date"; vehicleId: string; mode?: "repair" | "other"; areaTab?: string } | null>(null);
  const [documentForm, setDocumentForm] = useState<PersonalDocumentFormState | null>(null);
  const [inspectEntity, setInspectEntity] = useState<
    | { kind: "task"; item: Task }
    | { kind: "date"; item: ImportantDate }
    | { kind: "periodic"; item: Periodic }
    | null
  >(null);

  // اگر از صفحهٔ توسعه‌دهنده با intent وارد شود، پنجرهٔ افزودن فوراً باز می‌شود
  useEffect(() => {
    const it = peekIntent(area.path);
    if (it?.templates !== "open") return;
    // intent را در فریم بعد مصرف می‌کنیم تا setState هم‌زمان با بدنهٔ effect انجام نشود.
    const frame = window.requestAnimationFrame(() => {
      const first = area.templates[0];
      if (first?.id === "personal-documents") setActiveTab(first.id);
      else setPicker({ templateId: first?.id ?? "" });
      clearIntent();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [area.path, area.templates]);

  /* «ثبت دستی مورد» داخل پنجرهٔ افزودن: برای گاراژ فرم اختصاصی همان تب باز می‌شود */
  const openManual = (templateId: string, vehicleId?: string) => {
    if (area.id !== "garage" && activeTab !== "all") setActiveTab(templateId);
    const tpl = area.templates.find((t) => t.id === templateId);
    setPicker(null);
    if (templateId === "personal-documents") {
      setDocumentForm({});
      return;
    }
    // تعمیرات و سایر مانند سرویس‌های عمومی، بدون خودرو هم قابل ثبت دستی هستند.
    const isOther = ["garage-care", "garage-gear", "garage-legal"].includes(templateId);
    if (area.id === "garage" && (templateId === "garage-repair" || isOther)) {
      setGarageForm({
        kind: "log",
        vehicleId: vehicleId ?? data.vehicles[data.vehicles.length - 1]?.id ?? "",
        mode: isOther ? "other" : "repair",
        areaTab: isOther ? templateId : undefined,
      });
      return;
    }
    const vehicleBound = area.id === "garage" && (templateId === "garage-service" || templateId === "garage-papers");
    if (vehicleBound) {
      const vid = vehicleId ?? data.vehicles[data.vehicles.length - 1]?.id;
      if (!vid) {
        toast("ابتدا یک خودرو در گاراژ ثبت کن");
        return;
      }
      if (templateId === "garage-service") setGarageForm({ kind: "periodic", vehicleId: vid });
      else setGarageForm({ kind: "date", vehicleId: vid });
      return;
    }
    setQuickAdd({ tabId: templateId, kind: defaultKindOfTemplate(tpl) });
  };

  const today = todayISO();
  const of = (c: Parameters<typeof areaOfItem>[0], item: { id: string; category?: string; vehicleId?: string | null; cardId?: string | null }) =>
    areaOfItem(c, item, overrides) === area.id;

  const tasks = data.tasks.filter((t) => of("tasks", t));
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || b.priority - a.priority);
  const doneCount = tasks.length - openTasks.length;
  // یادآورهای متصل به سند شخصی داخل کارت همان سند نمایش داده می‌شوند، نه به‌عنوان تاریخ عمومی.
  const dates = data.dates.filter((d) => of("dates", d) && !d.documentId).sort((a, b) => dateDaysLeft(a).days - dateDaysLeft(b).days);
  const documentReminders = data.dates.filter((d) => of("dates", d) && !!d.documentId);
  const periodic = data.periodic.filter((p) => !p.vehicleId && of("periodic", p));
  const habits = data.habits.filter((h) => of("habits", h));
  const shop = data.shop.filter((s) => !s.bought && of("shop", s));
  const notes = data.notes.filter((n) => of("notes", n));
  const txns = data.txns.filter((t) => of("txns", t)).sort((a, b) => b.date.localeCompare(a.date));
  const homeItems = area.id === "home" ? data.homeItems : [];
  const bankCards = area.id === "finance" ? data.bankCards : [];
  const personalDocuments = area.id === "personal" ? data.personalDocuments.filter((document) => document.areaTab === "personal-documents") : [];

  const monthSpend = monthlySpend(txns, today);
  const upcoming = [...dates, ...documentReminders].filter((d) => {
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
    // آرایه‌های وابسته هر رندر از فیلتر دادهٔ immutable ساخته می‌شوند.
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
  }, [area, openTasks, dates, periodic, habits, shop, notes]);

  const countOfTab = (tabId: string) => {
    const b = buckets.get(tabId);
    const base = b ? b.tasks.length + b.dates.length + b.periodic.length + b.habits.length + b.shop.length + b.notes.length : 0;
    if (tabId === "home-maintenance") return base + homeItems.length;
    if (tabId === "finance-cards") return base + bankCards.length;
    if (tabId === "finance-budget") return base + txns.length;
    if (tabId === "personal-documents") return personalDocuments.length;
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
          hint={emptyHint ?? "با دکمهٔ «افزودن» بالا شروع کن."}
        />
      );
    }

    return (
      <div className="space-y-4">
        {(!compactSections || tList.length > 0) && (
          <Section title="کارها" count={tList.length || undefined}>
            {!compactSections && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTask(activeTab);
                }}
              >
                <input aria-label="کار تازه برای این بخش" className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="کار تازه برای این بخش…" />
                <Btn type="submit" aria-label="ثبت کار" disabled={!draft.trim()}>
                  <Icon name="plus" className="h-4 w-4" />
                </Btn>
              </form>
            )}
            {tList.length === 0 && doneCount === 0 && <p className="mt-3 text-[13px] leading-6 text-muted">عنوان کار را بنویس و دکمهٔ افزودن را بزن. بعد می‌توانی برای آن مهلت و اولویت تعیین کنی.</p>}
            {tList.map((t) => (
              <div key={t.id} className="area-row">
                <button
                  type="button"
                  aria-label={`انجام ${t.title}`}
                  onClick={() => toggleTask(t.id)}
                  className="check-target grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-brand text-transparent transition hover:bg-brand-soft"
                >
                  ✓
                </button>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspectEntity({ kind: "task", item: t })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setInspectEntity({ kind: "task", item: t });
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  <div className="truncate text-sm font-semibold">{t.title}</div>
                  <div className="text-[11px] text-muted">
                    {t.due ? `تا ${formatJalali(t.due)}` : "بدون مهلت"}
                    {t.cardId ? " • خودکار (کارت بانکی)" : ""}
                  </div>
                  <DetailsSummary title={t.templateTitle ?? t.title} details={t.details} max={2} />
                </div>
                <div className="row-actions">
                  <MoveSelect value={area.id} onMove={(to) => moveItem(t.id, to)} />
                <IconBtn name="edit" label={`ویرایش ${t.title}`} onClick={() => openEditor({ type: "tasks", id: t.id })} />
                <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این کار حذف شود؟") && removeItem("tasks", t.id)} />
                </div>
              </div>
            ))}
            {!compactSections && doneCount > 0 && <p className="pt-1 text-[11px] text-muted">{fa(doneCount)} کار در این بخش انجام شده است.</p>}
          </Section>
        )}

        {dList.length > 0 && (
          <Section title="یادآورها و تاریخ‌ها" count={dList.length}>
            {dList.map((d) => {
              const { days: n, date } = dateDaysLeft(d, today);
              const license = isLicenseTitle(d.templateTitle ?? d.title);
              const yearly = d.repeatYearly && !license;
              const validity = licenseValidityYears(d.validityYears, LEGACY_LICENSE_VALIDITY_YEARS);
              return (
                <div key={d.id} className="area-row">
                  <Icon name={d.cardId ? "card" : "calendar"} className="size-[22px] text-brand" />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectEntity({ kind: "date", item: d })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setInspectEntity({ kind: "date", item: d });
                      }
                    }}
                    className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  >
                    <div className="truncate text-sm font-semibold">{d.title}</div>
                    <div className="text-[11px] text-muted">
                      {formatJalali(date)} • <span className={n <= 14 ? "font-semibold text-red-700 dark:text-red-300" : ""}>{dayLabel(n)}</span>
                      {yearly ? " • سالانه" : license ? ` • اعتبار ${fa(validity)} ساله` : ""}
                      {d.cardId ? " • خودکار" : ""}
                    </div>
                    <DetailsSummary title={d.templateTitle ?? d.title} details={d.details} max={2} />
                  </div>
                  <div className="row-actions">
                    {!d.cardId && <MoveSelect value={area.id} onMove={(to) => moveItem(d.id, to)} />}
                    <IconBtn name="edit" label={`ویرایش ${d.title}`} onClick={() => openEditor({ type: "dates", id: d.id })} />
                    {!d.cardId && <IconBtn name="trash" label={`حذف ${d.title}`} danger onClick={() => confirmDelete("این یادآور حذف شود؟") && removeItem("dates", d.id)} />}
                  </div>
                </div>
              );
            })}
          </Section>
        )}

        {pList.length > 0 && (
          <Section title="سرویس‌ها و یادآورهای دوره‌ای" count={pList.length} hint="بعد از انجام هر مورد، دکمهٔ ثبت را بزن تا زمان بعدی محاسبه شود.">
            {pList.map((p) => {
              const next = p.lastDate && p.intervalDays ? addDays(p.lastDate, p.intervalDays) : null;
              const left = next ? dayDiff(today, next) : null;
              return (
                <div key={p.id} className="area-row">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{p.emoji ?? "🔁"}</div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectEntity({ kind: "periodic", item: p })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setInspectEntity({ kind: "periodic", item: p });
                      }
                    }}
                    className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  >
                    <div className="truncate text-sm font-semibold">{p.title}</div>
                    <div className={`text-[11px] ${left !== null && left < 0 ? "text-red-700 dark:text-red-300" : "text-muted"}`}>
                      {next ? `سررسید: ${formatJalali(next)} (${dayLabel(left ?? 0)})` : "هنوز ثبت نشده"}
                    </div>
                    <DetailsSummary title={p.templateTitle ?? p.title} details={p.details} max={2} />
                  </div>
                  <div className="row-actions">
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
                    <IconBtn name="edit" label={`ویرایش ${p.title}`} onClick={() => openEditor({ type: "periodic", id: p.id })} />
                    <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این یادآور حذف شود؟") && removeItem("periodic", p.id)} />
                  </div>
                </div>
              );
            })}
          </Section>
        )}

        {hList.length > 0 && (
          <Section title="عادت‌ها" count={hList.length}>
            {hList.map((h) => {
              const done = h.days.includes(today);
              return (
                <div key={h.id} className="area-row">
                  <button
                    type="button"
                    onClick={() => toggleHabitDay(h.id, today)}
                    aria-pressed={done}
                    aria-label={`ثبت امروز برای ${h.title}`}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg transition ${done ? "bg-emerald-500 text-white" : "bg-surface2"}`}
                  >
                    {done ? "✓" : h.emoji}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{h.title}</div>
                    <DetailsSummary title={h.templateTitle ?? h.title} details={h.details} max={2} />
                  </div>
                  <div className="row-actions">
                    <MoveSelect value={area.id} onMove={(to) => moveItem(h.id, to)} />
                    <IconBtn name="edit" label={`ویرایش ${h.title}`} onClick={() => openEditor({ type: "habits", id: h.id })} />
                    <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این عادت حذف شود؟") && removeItem("habits", h.id)} />
                  </div>
                </div>
              );
            })}
          </Section>
        )}

        {sList.length > 0 && (
          <Section title="خرید و نیازها" count={sList.length}>
            {sList.map((s) => (
              <div key={s.id} className="area-row">
                <button
                  type="button"
                  aria-label={`ثبت خرید ${s.title}`}
                  onClick={() => openEditor({ type: "purchase", id: s.id })}
                  className="check-target grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-brand transition hover:bg-brand-soft"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{s.title}</div>
                  <div className="text-[11px] text-muted">{s.kind === "need" ? "ضروری" : "آرزو"}</div>
                  <DetailsSummary title={s.templateTitle ?? s.title} details={s.details} max={2} />
                </div>
                <div className="row-actions">
                  <MoveSelect value={area.id} onMove={(to) => moveItem(s.id, to)} />
                  <IconBtn name="edit" label={`ویرایش ${s.title}`} onClick={() => openEditor({ type: "shop", id: s.id })} />
                  <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این مورد حذف شود؟") && removeItem("shop", s.id)} />
                </div>
              </div>
            ))}
          </Section>
        )}

        {txList && txList.length > 0 && (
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
            {txList.map((t) => (
              <div key={t.id} className="area-row">
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base ${t.type === "income" ? "bg-emerald-500/15" : "bg-red-500/10"}`}>
                  {t.type === "income" ? "📈" : "💸"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{t.note || t.category}</div>
                  <div className="text-[11px] text-muted">
                    {t.category} • {formatJalali(t.date)}
                  </div>
                </div>
                <div className={`max-w-[45%] text-xs font-bold num ${t.type === "income" ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>{toman(t.amount)}</div>
                <div className="row-actions">
                  <MoveSelect value={area.id} onMove={(to) => moveItem(t.id, to)} />
                  <IconBtn name="edit" label={`ویرایش ${t.note || t.category}`} onClick={() => openEditor({ type: "txns", id: t.id })} />
                </div>
              </div>
            ))}
          </Section>
        )}

        {nList.length > 0 && (
          <Section
            title="یادداشت‌ها"
            count={nList.length}
            action={
              <a href="#/notes" className="text-xs font-semibold text-brand hover:underline">
                ویرایش کامل ←
              </a>
            }
          >
            {nList.map((n) => (
              <div key={n.id} className="area-row">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {n.pinned ? "📌 " : ""}
                    {n.title || "بدون عنوان"}
                  </div>
                  {n.body && <div className="line-clamp-2 text-[11.5px] leading-5 text-muted">{n.body}</div>}
                  <DetailsSummary title={n.templateTitle ?? n.title} details={n.details} max={2} />
                </div>
                <div className="row-actions">
                  <MoveSelect value={area.id} onMove={(to) => moveItem(n.id, to)} />
                  <IconBtn name="edit" label={`ویرایش ${n.title || "یادداشت"}`} onClick={() => openEditor({ type: "notes", id: n.id })} />
                  <IconBtn name="trash" label="حذف" danger onClick={() => confirmDelete("این یادداشت حذف شود؟") && removeItem("notes", n.id)} />
                </div>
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

    // داخل تب «اسناد و مدارک» وقتی خودرو هست، DatesList دکمه‌های خودش را دارد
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
          onAddNew={() => setPicker({ templateId, vehicleId })}
          hint={tpl ? `${tpl.hint}` : "از الگوهای آماده استفاده کن یا مورد دلخواهت را بنویس."}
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

  const renderGarageActionBar = (templateId: string, vehicleId?: string) => (
    <UnifiedActionBar
      onAddNew={() => setPicker({ templateId: templateId === "all" ? area.templates[0]?.id ?? "" : templateId, vehicleId })}
      hint="از الگوهای آماده استفاده کن یا مورد دلخواهت را بنویس."
    />
  );

  /* تب‌های افقی یکپارچه برای ۷ بخش دیگر (خودکار از روی area.templates ساخته می‌شود) */
  const totalCount =
    openTasks.length + dates.length + periodic.length + habits.length + shop.length + notes.length + txns.length + homeItems.length + bankCards.length + personalDocuments.length;
  const nonGarageTabOptions = [
    { v: "all", label: "همه", count: totalCount || undefined },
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
      <header className="area-intro" data-area={area.id}>
        <button type="button" className="icon-action" aria-label="بازگشت به صفحهٔ قبل" onClick={goBack}>
          <Icon name="back" />
        </button>
        <img src={assetUrl(`art/${area.id}.webp`)} className="size-20 object-contain" alt="" />
        <div className="min-w-0">
          <h1 className="hidden text-2xl font-extrabold md:block">{area.label}</h1>
          <p className="text-sm leading-6 text-muted md:mt-1">{area.tagline}</p>
          {(openTasks.length > 0 || upcoming > 0 || monthSpend > 0) && <p className="mt-1 text-[13px] leading-6 text-brand">
            {[openTasks.length ? `${fa(openTasks.length)} کار باز` : "", upcoming ? `${fa(upcoming)} یادآور تا ۳۰ روز آینده` : "", monthSpend ? `هزینهٔ این ماه: ${toman(monthSpend)}` : ""].filter(Boolean).join(" · ")}
          </p>}
        </div>
      </header>

      {/* گاراژ: نوار تب یکپارچهٔ بخش‌ها */}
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

          {/* نوار اکشن یکپارچهٔ همهٔ بخش‌ها؛ اسناد شخصی فرم اختصاصی خودش را دارد */}
          {activeTab !== "personal-documents" && (
            <UnifiedActionBar
              onAddNew={() =>
                setPicker({
                  templateId:
                    activeTemplate?.id ?? area.templates.find((template) => template.id !== "personal-documents")?.id ?? area.templates[0]?.id ?? "",
                })
              }
              hint={activeTemplate ? `${activeTemplate.hint}` : "از الگوهای آماده استفاده کن یا مورد دلخواهت را بنویس."}
            />
          )}

          {/* محتوای تب «همه» */}
          {activeTab === "all" && (
            <div className="space-y-4">
              {area.id === "finance" && (
                <section className="area-section">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-extrabold">کارت‌های بانکی</h2>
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
              {area.id === "personal" && (
                <PersonalDocumentsSection
                  compact
                  onAdd={(kind) => setDocumentForm({ kind })}
                  onEdit={(document) => setDocumentForm({ initial: document })}
                  onOpenAll={() => setActiveTab("personal-documents")}
                />
              )}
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
              {activeTab === "personal-documents" && (
                <PersonalDocumentsSection
                  onAdd={(kind) => setDocumentForm({ kind })}
                  onEdit={(document) => setDocumentForm({ initial: document })}
                />
              )}
              {activeTab !== "personal-documents" && activeBucket &&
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

      {/* پنجرهٔ افزودن مورد */}
      <Modal open={!!picker} onClose={() => setPicker(null)} title={`افزودن مورد به ${area.label}`}>
        {picker && (
          <TemplatePicker
            key={`${picker.templateId}:${picker.vehicleId ?? ""}`}
            area={area}
            initialTemplateId={picker.templateId}
            preferredVehicleId={picker.vehicleId}
            onManual={openManual}
            onAdded={id => { if (activeTab !== "all" && area.id !== "garage") setActiveTab(id); }}
            onClose={() => setPicker(null)}
          />
        )}
      </Modal>

      {/* پنجرهٔ ثبت/ویرایش سند شخصی */}
      <Modal open={!!documentForm} onClose={() => setDocumentForm(null)} title={documentForm?.initial ? "ویرایش سند" : "ثبت سند"}>
        {documentForm && (
          <PersonalDocumentForm
            key={documentForm.initial?.id ?? documentForm.kind ?? "new"}
            initial={documentForm.initial}
            initialKind={documentForm.kind}
            onClose={() => setDocumentForm(null)}
          />
        )}
      </Modal>

      {/* پنجرهٔ ثبت دستی مورد برای تب‌های عمومی */}
      <Modal
        open={!!quickAdd}
        onClose={() => setQuickAdd(null)}
        title={`ثبت دستی مورد${activeTemplate ? ` · ${activeTemplate.shortLabel ?? activeTemplate.title}` : ` در ${area.label}`}`}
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

      {/* نمایش خواندنی یکپارچهٔ جزئیات با ۴ گروه منطقی */}
      <Modal
        open={!!inspectEntity}
        onClose={() => setInspectEntity(null)}
        title={inspectEntity ? `جزئیات: ${inspectEntity.item.title}` : ""}
      >
        {inspectEntity?.kind === "date" && (() => {
          const d = inspectEntity.item;
          const m = getTemplateMeta(d.templateTitle ?? d.title, d.category);
          const rows: DetailExtraRow[] = [
            { key: "core-date", group: G_DATES, label: m.coreDateLabel, value: formatJalali(d.date) },
            ...(d.amount ? [{ key: "core-amount", group: G_MONEY, label: m.coreAmountLabel, value: toman(d.amount) }] : []),
          ];
          return (
            <ItemDetailsSheet
              title={d.templateTitle ?? d.title}
              details={d.details}
              coreRows={rows}
              photo={d.photo}
              notes={d.notes}
              onEdit={() => {
                setInspectEntity(null);
                openEditor({ type: "dates", id: d.id });
              }}
            />
          );
        })()}
        {inspectEntity?.kind === "periodic" && (() => {
          const p = inspectEntity.item;
          const m = getTemplateMeta(p.templateTitle ?? p.title);
          const rows: DetailExtraRow[] = [
            ...(p.intervalDays ? [{ key: "core-days", group: G_DATES, label: m.coreIntervalDaysLabel, value: `${fa(p.intervalDays)} روز` }] : []),
            ...(p.lastDate ? [{ key: "core-last", group: G_DATES, label: m.coreLastDateLabel, value: formatJalali(p.lastDate) }] : []),
          ];
          return (
            <ItemDetailsSheet
              title={p.templateTitle ?? p.title}
              details={p.details}
              coreRows={rows}
              notes={p.notes}
              onEdit={() => {
                setInspectEntity(null);
                openEditor({ type: "periodic", id: p.id });
              }}
            />
          );
        })()}
        {inspectEntity?.kind === "task" && (() => {
          const t = inspectEntity.item;
          const m = getTemplateMeta(t.templateTitle ?? t.title);
          const rows: DetailExtraRow[] = t.due ? [{ key: "core-due", group: G_DATES, label: m.coreDueLabel, value: formatJalali(t.due) }] : [];
          return (
            <ItemDetailsSheet
              title={t.templateTitle ?? t.title}
              details={t.details}
              coreRows={rows}
              notes={t.notes}
              onEdit={() => {
                setInspectEntity(null);
                openEditor({ type: "tasks", id: t.id });
              }}
            />
          );
        })()}
      </Modal>

      {/* ثبت دستی سرویس / سند / تعمیر و سایر هزینه‌های خودرو */}
      <Modal open={!!garageForm} onClose={() => setGarageForm(null)} title="ثبت دستی مورد">
        {garageForm &&
          (() => {
            const v = data.vehicles.find((x) => x.id === garageForm.vehicleId);
            if (garageForm.kind === "log") {
              return (
                <LogForm
                  vehicle={v ?? null}
                  prefill={{ title: "", kind: garageForm.mode ?? "repair", vehicleId: v?.id ?? "", areaTab: garageForm.areaTab }}
                  onClose={() => setGarageForm(null)}
                />
              );
            }
            if (!v) return <p className="text-xs text-muted">این خودرو پیدا نشد؛ ابتدا خودرو را در گاراژ ثبت کن.</p>;
            if (garageForm.kind === "periodic") return <PeriodicForm vehicleId={v.id} onClose={() => setGarageForm(null)} />;
            return <DateForm vehicleId={v.id} onClose={() => setGarageForm(null)} />;
          })()}
      </Modal>
    </div>
  );
}
