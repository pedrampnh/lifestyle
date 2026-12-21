"use client";
import { useEffect, useMemo, useState } from "react";
import { clearIntent, peekIntent } from "@/lib/nav";
import { addItem, clearDoneTasks, removeItem, toggleTask, updateItem, uid, useData, useStore, type Priority, type Repeat, type Task } from "@/lib/store";
import { diffDays, fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { searchKey } from "@/lib/validators";
import { Badge, Btn, DateInput, Empty, Fab, Field, Form, Icon, IconBtn, Modal, PageHeader, PRIORITY, Segmented, Tabs, confirmDelete, inputCls, toast } from "../ui";
import { DetailsSummary, LegacyExtraFields, UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
import {
  G_DATES,
  G_EXTRA,
  cleanDetails,
  detailsSearchText,
  extraLegacyToMap,
  getTemplateMeta,
  hydrateTemplateData,
  validateTemplateDetails,
} from "@/lib/item-fields";

const REPEATS: { v: Repeat; label: string }[] = [
  { v: "none", label: "یک‌بار" },
  { v: "daily", label: "روزانه" },
  { v: "weekly", label: "هفتگی" },
  { v: "monthly", label: "ماهانه" },
  { v: "yearly", label: "سالانه" },
];

export function TaskRow({ t, onEdit }: { t: Task; onEdit: (t: Task) => void }) {
  const today = todayISO();
  const overdue = !t.done && t.due && t.due < today;
  const subDone = t.subtasks.filter((s) => s.done).length;
  return (
    <div className="group rounded-2xl border border-line bg-surface p-3.5">
      <div className="flex items-start gap-3">
        <button
          aria-label={`${t.done ? "بازگرداندن" : "انجام"} ${t.title}`}
          aria-pressed={t.done}
          onClick={() => {
            toggleTask(t.id);
            if (!t.done) toast(t.repeat !== "none" ? "انجام شد؛ نوبت بعدی تنظیم شد." : "انجام شد");
          }}
          className={`check-target mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition ${
            t.done ? "border-emerald-500 bg-emerald-500 text-white" : t.priority === 3 ? "border-red-400" : t.priority === 2 ? "border-amber-500" : "border-muted"
          }`}
        >
          {t.done && <Icon name="check" className="h-3.5 w-3.5" />}
        </button>
        <div
          role="button"
          tabIndex={0}
          aria-label={`ویرایش ${t.title}`}
          className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          onClick={() => onEdit(t)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onEdit(t);
            }
          }}
        >
          <div className={`line-clamp-3 text-sm font-semibold ${t.done ? "line-through" : ""}`}>{t.title}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {t.due && (
              <Badge tone={overdue ? "red" : t.due === today ? "brand" : "gray"}>
                {relativeDays(t.due, today)} · {formatJalali(t.due, { short: true })}
                {t.time && ` ${fa(t.time)}`}
              </Badge>
            )}
            {t.priority > 1 && <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>}
            <Badge>{t.category}</Badge>
            {t.repeat !== "none" && <Badge tone="blue">{REPEATS.find((r) => r.v === t.repeat)?.label}</Badge>}
            {t.subtasks.length > 0 && (
              <Badge tone="gray">
                ☑ {fa(subDone)}/{fa(t.subtasks.length)}
              </Badge>
            )}
          </div>
          {t.notes && <p className="mt-1.5 line-clamp-2 text-xs text-muted">{t.notes}</p>}
          <DetailsSummary title={t.templateTitle ?? t.title} details={t.details} max={3} />
        </div>
      </div>
      {t.subtasks.length > 0 && !t.done && (
        <div className="mr-9 mt-2 space-y-1">
          {t.subtasks.map((s) => (
            <label key={s.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--brand)]"
                checked={s.done}
                onChange={() => updateItem("tasks", t.id, { subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })}
              />
              <span className={`line-clamp-2 ${s.done ? "text-muted line-through" : ""}`}>{s.t}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskForm({
  initial,
  onClose,
  defaults,
  onSaved,
}: {
  initial?: Task;
  onClose: () => void;
  defaults?: Partial<Omit<Task, "id" | "createdAt">>;
  onSaved?: (task: Pick<Task, "due" | "done">) => void;
}) {
  const categories = useStore((s) => s.settings.taskCategories);
  const schemaKey = initial?.templateTitle ?? initial?.title ?? defaults?.title;
  const hydrated = useMemo(
    () => hydrateTemplateData(schemaKey, initial?.details, { due: initial?.due ?? defaults?.due, time: initial?.time ?? defaults?.time }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [f, setF] = useState<Omit<Task, "id" | "createdAt">>(() =>
    initial
      ? { ...initial, due: initial.due ?? hydrated.corePatch.due, time: initial.time ?? hydrated.corePatch.time }
      : { title: "", notes: "", due: undefined, time: "", priority: 1, category: categories[0] ?? "شخصی", done: false, repeat: "none", subtasks: [], ...defaults },
  );
  const [sub, setSub] = useState("");
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const resolvedSchemaTitle = initial?.templateTitle ?? (getTemplateMeta(f.title).matched ? f.title : undefined);
  const meta = getTemplateMeta(resolvedSchemaTitle ?? f.title);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const addSub = () => {
    if (!sub.trim()) return;
    set("subtasks", [...f.subtasks, { id: uid(), t: sub.trim(), done: false }]);
    setSub("");
  };
  const save = () => {
    if (!f.title.trim()) return toast("عنوان کار را وارد کن.");
    if (!f.due && (f.repeat !== "none" || f.time)) return toast("برای تکرار یا ساعت، تاریخ انجام را مشخص کن.");
    const detailsError = validateTemplateDetails(resolvedSchemaTitle ?? f.title, details, { due: f.due });
    if (detailsError) return toast(detailsError);
    const data = {
      ...f,
      title: f.title.trim(),
      repeatDay: initial && initial.due === f.due && initial.repeat === f.repeat ? initial.repeatDay : undefined,
      subtasks: sub.trim() ? [...f.subtasks, { id: uid(), t: sub.trim(), done: false }] : f.subtasks,
      templateTitle: meta.matched ? resolvedSchemaTitle ?? f.title.trim() : undefined,
      time: meta.showTime || !meta.matched ? f.time || undefined : initial?.time,
      details: cleanDetails(details, preservedUnknown),
    };
    if (initial) updateItem("tasks", initial.id, data);
    else addItem("tasks", data);
    toast(initial ? "ذخیره شد" : "کار جدید اضافه شد");
    onSaved?.(data);
    onClose();
  };
  const extraBtn = initial && (
    <Btn
      v="danger"
      onClick={() => {
        if (confirmDelete()) {
          removeItem("tasks", initial.id);
          onClose();
        }
      }}
    >
      حذف
    </Btn>
  );

  const subtasksBlock = (
    <Field label="زیرکارها">
      <div className="space-y-1.5">
        {f.subtasks.map((s) => (
          <div key={s.id} className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-1.5 text-sm">
            <span className="flex-1">{s.t}</span>
            <IconBtn name="x" label="حذف" onClick={() => set("subtasks", f.subtasks.filter((x) => x.id !== s.id))} />
          </div>
        ))}
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={sub}
            onChange={(e) => setSub(e.target.value)}
            placeholder="زیرکار جدید…"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSub();
              }
            }}
          />
          <Btn v="soft" aria-label="افزودن زیرکار" disabled={!sub.trim()} onClick={addSub}>
            <Icon name="plus" className="h-4 w-4" />
          </Btn>
        </div>
      </div>
    </Field>
  );

  // حالت الگو: فرم یکپارچه فقط از فیلدهای همان الگو + اسلات‌های ضروری کار
  if (meta.matched) {
    const coreDueNode = (
      <Field label={meta.coreDueLabel}>
        <DateInput value={f.due} onChange={(v) => set("due", v)} clearable />
      </Field>
    );
    const coreTimeNode = meta.showTime ? (
      <Field label={meta.fields.find(field => field.bind === "coreTime")?.label ?? "ساعت (اختیاری)"}>
        <input type="time" dir="ltr" className={inputCls} value={f.time ?? ""} onChange={(e) => set("time", e.target.value)} />
      </Field>
    ) : undefined;
    const extras: GroupExtra[] = [];
    if (!meta.fields.some((x) => x.bind === "coreDue")) {
      extras.push({ key: "core:coreDue", group: G_DATES, full: true, node: coreDueNode });
    }
    if (meta.showTime && coreTimeNode && !meta.fields.some((x) => x.bind === "coreTime")) {
      extras.push({ key: "core:coreTime", group: G_DATES, node: coreTimeNode });
    }
    extras.push({
      key: "core:priority",
      group: G_DATES,
      full: true,
      node: (
        <Field label="اولویت">
          <Segmented<Priority>
            value={f.priority}
            onChange={(v) => set("priority", v)}
            options={[
              { v: 1, label: "عادی" },
              { v: 2, label: "مهم" },
              { v: 3, label: "فوری" },
            ]}
          />
        </Field>
      ),
    });
    extras.push({
      key: "core:repeat",
      group: G_DATES,
      full: true,
      node: (
        <Field label="تکرار" hint={f.repeat !== "none" && !f.due ? "برای تکرار، تاریخ را مشخص کنید" : undefined}>
          <Segmented<Repeat> value={f.repeat} onChange={(v) => set("repeat", v)} options={REPEATS} />
        </Field>
      ),
    });
    if (meta.showSubtasks || f.subtasks.length > 0) {
      extras.push({ key: "core:subtasks", group: G_EXTRA, full: true, node: subtasksBlock });
    }
    extras.push({
      key: "core:notes",
      group: G_EXTRA,
      full: true,
      node: (
        <Field label="یادداشت">
          <textarea className={inputCls} rows={2} value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      ),
    });
    return (
      <Form onSubmit={save} extra={extraBtn}>
        <Field label="عنوان">
          <input data-autofocus className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} required />
        </Field>
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
          coreSlots={{ coreDue: coreDueNode, coreTime: coreTimeNode }}
          extras={extras}
        />
        <LegacyExtraFields entries={hydrated.extraLegacy} />
      </Form>
    );
  }

  // حالت سفارشی: همان فرم عمومی قبلی بدون تغییر
  return (
    <Form onSubmit={save} extra={extraBtn}>
      <Field label="عنوان">
        <input data-autofocus className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="مثلاً: پرداخت قبض برق" required />
      </Field>
      <Field label="توضیحات">
        <textarea className={inputCls} rows={2} value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <Field label="تاریخ انجام">
        <DateInput value={f.due} onChange={(v) => set("due", v)} clearable />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="ساعت (اختیاری)">
          <input type="time" dir="ltr" className={inputCls} value={f.time ?? ""} onChange={(e) => set("time", e.target.value)} />
        </Field>
        <Field label="دسته‌بندی">
          <select className={inputCls} value={f.category} onChange={(e) => set("category", e.target.value)}>
            {!categories.includes(f.category) && f.category && <option value={f.category}>{f.category}</option>}
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="اولویت">
        <Segmented<Priority>
          value={f.priority}
          onChange={(v) => set("priority", v)}
          options={[
            { v: 1, label: "عادی" },
            { v: 2, label: "مهم" },
            { v: 3, label: "فوری" },
          ]}
        />
      </Field>
      <Field label="تکرار" hint={f.repeat !== "none" && !f.due ? "برای تکرار، تاریخ را مشخص کنید" : undefined}>
        <Segmented<Repeat> value={f.repeat} onChange={(v) => set("repeat", v)} options={REPEATS} />
      </Field>
      {subtasksBlock}
      <LegacyExtraFields entries={hydrated.extraLegacy} />
    </Form>
  );
}

type TabKey = "today" | "upcoming" | "all" | "done";

export default function Tasks() {
  const tasks = useData("tasks");
  const categories = useStore((s) => s.settings.taskCategories);

  // پیامِ صفحهٔ قبل (مثلاً «همین کار را برای ویرایش باز کن» یا «تب انجام‌شده را نشان بده») فقط یک‌بار و
  // هنگام ورود خوانده می‌شود. خواندن بدون اثر جانبی است و پاک‌کردنش در effect انجام می‌شود، پس setState داخل effect نداریم.
  const [intent] = useState(() => peekIntent("/tasks"));
  const [edit, setEdit] = useState<Task | null | undefined>(() => (intent?.editTask ? tasks.find((x) => x.id === intent.editTask) : undefined));
  const [tab, setTab] = useState<TabKey>(() => edit?.done || intent?.tab === "done" ? "done" : intent?.tab === "today" ? "today" : "all");
  useEffect(() => {
    clearIntent();
  }, []);

  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const today = todayISO();

  const counts = useMemo(
    () => ({
      today: tasks.filter((t) => !t.done && t.due && t.due <= today).length,
      upcoming: tasks.filter((t) => !t.done && t.due && t.due > today).length,
      all: tasks.filter((t) => !t.done).length,
      done: tasks.filter((t) => t.done).length,
    }),
    [tasks, today],
  );

  const list = useMemo(() => {
    let l = tasks.filter((t) => {
      if (tab === "done") return t.done;
      if (t.done) return false;
      if (tab === "today") return !!t.due && t.due <= today;
      if (tab === "upcoming") return !!t.due && t.due > today;
      return true;
    });
    if (cat) l = l.filter((t) => t.category === cat);
    const needle = searchKey(q);
    if (needle) l = l.filter(t => searchKey([t.title, t.notes, t.category, detailsSearchText(t.details), ...t.subtasks.map(s => s.t)].join(" ")).includes(needle));
    return l.sort((a, b) => {
      if (tab === "done") return (b.doneAt ?? "").localeCompare(a.doneAt ?? "");
      const da = a.due ? diffDays(a.due, today) : 9999;
      const db = b.due ? diffDays(b.due, today) : 9999;
      return da - db || b.priority - a.priority;
    });
  }, [tasks, tab, cat, q, today]);

  const doneCount = counts.done;
  const filtered = !!(q.trim() || cat);
  const clearFilters = () => { setQ(""); setCat(""); };

  return (
    <div>
      <PageHeader title="همهٔ کارها" sub={`${fa(counts.all)} کار باز · ${fa(doneCount)} انجام‌شده`}
        action={doneCount > 0 && tab === "done" && !filtered ? <Btn v="danger" s="sm" onClick={() => confirmDelete(`همهٔ ${fa(doneCount)} کار انجام‌شده پاک شوند؟`) && clearDoneTasks()}>پاک‌سازی</Btn> : undefined} />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { v: "all", label: "همهٔ کارهای باز", count: counts.all },
          { v: "today", label: "امروز و عقب‌افتاده", count: counts.today },
          { v: "upcoming", label: "پیش رو", count: counts.upcoming },
          { v: "done", label: "انجام‌شده", count: counts.done },
        ]}
      />
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input aria-label="جستجو در کارها" className={`${inputCls} !pr-9`} placeholder="جستجو در کارها…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select aria-label="دسته‌بندی کارها" className={`${inputCls} !w-32`} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">همه دسته‌ها</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        {list.map((t) => (
          <TaskRow key={t.id} t={t} onEdit={setEdit} />
        ))}
        {list.length === 0 && (
          <Empty
            icon={filtered ? "search" : "tasks"}
            title={filtered ? "کاری با این مشخصات پیدا نشد" : tab === "done" ? "هنوز کاری انجام نشده" : tab === "today" ? "برای امروز کاری نداری" : tab === "upcoming" ? "کاری برای روزهای آینده نداری" : "هنوز کار بازی نداری"}
            hint={filtered ? "عبارت جستجو یا دسته‌بندی را تغییر بده." : "برای ثبت کار، نوشتن عنوان کافی است. تاریخ و اولویت را هم می‌توانی بعداً تغییر بدهی."}
            action={filtered ? <Btn v="soft" onClick={clearFilters}>پاک کردن فیلترها</Btn> : <Btn onClick={() => setEdit(null)}><Icon name="plus" /> کار جدید</Btn>}
          />
        )}
      </div>
      <Fab onClick={() => setEdit(null)} label="کار جدید" />
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش کار" : "کار جدید"}>
        {edit !== undefined && <TaskForm key={edit?.id ?? "new"} initial={edit ?? undefined}
          defaults={tab === "today" ? { due: today } : undefined}
          onSaved={task => {
            clearFilters();
            if (task.done) setTab("done");
            else if (!task.due || tab === "done") setTab("all");
            else if (tab !== "all") setTab(task.due > today ? "upcoming" : "today");
          }} onClose={() => setEdit(undefined)} />}
      </Modal>
    </div>
  );
}

export { TaskForm };
