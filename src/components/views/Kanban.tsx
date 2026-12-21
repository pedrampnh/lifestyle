"use client";
import { useMemo, useState } from "react";
import { toggleTask, updateItem, useData, type Task } from "@/lib/store";
import { fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { Badge, Empty, Fab, Icon, IconBtn, Modal, PageHeader, PRIORITY, toast } from "../ui";
import { TaskForm } from "./Tasks";

type ColKey = "todo" | "doing" | "done";

const COLS: { key: ColKey; label: string; hint: string; dot: string; chip: string }[] = [
  { key: "todo", label: "برای انجام", hint: "هنوز شروع نشده‌اند", dot: "bg-slate-400", chip: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  { key: "doing", label: "در حال انجام", hint: "روی این‌ها کار می‌کنی", dot: "bg-blue-500", chip: "bg-blue-500/10 text-blue-600 dark:text-blue-300" },
  { key: "done", label: "انجام شد", hint: "تمام‌شده‌ها", dot: "bg-emerald-500", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
];

const colOf = (t: Task): ColKey => (t.done ? "done" : t.status === "doing" ? "doing" : "todo");

function BoardCard({
  t,
  onEdit,
  onMove,
  onDragStart,
  onDragEnd,
  dragging,
}: {
  t: Task;
  onEdit: (t: Task) => void;
  onMove: (t: Task, to: ColKey) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  dragging: boolean;
}) {
  const today = todayISO();
  const idx = COLS.findIndex((c) => c.key === colOf(t));
  const prev = COLS[idx - 1];
  const next = COLS[idx + 1];
  const overdue = !t.done && !!t.due && t.due < today;
  const subDone = t.subtasks.filter((s) => s.done).length;

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", t.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(t.id);
      }}
      onDragEnd={onDragEnd}
      onClick={() => onEdit(t)}
      className={`cursor-grab rounded-xl border border-line bg-surface p-3 shadow-sm transition hover:border-brand/40 active:cursor-grabbing ${
        dragging ? "opacity-40" : ""
      }`}
    >
      <button type="button" aria-label={`ویرایش ${t.title}`} onClick={e => { e.stopPropagation(); onEdit(t); }}
        className={`line-clamp-3 min-h-8 w-full text-right text-sm font-semibold leading-6 ${t.done ? "text-muted line-through" : ""}`}>{t.title}</button>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {t.due && (
          <Badge tone={overdue ? "red" : t.due === today ? "brand" : "gray"}>
            {overdue ? "⚠️ " : "📅 "}
            {relativeDays(t.due, today)}
          </Badge>
        )}
        {t.priority > 1 && <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>}
        <Badge>{t.category}</Badge>
        {t.subtasks.length > 0 && (
          <Badge tone="gray">
            ☑ {fa(subDone)}/{fa(t.subtasks.length)}
          </Badge>
        )}
      </div>
      {t.notes && <p className="mt-1.5 line-clamp-2 text-[11px] text-muted">{t.notes}</p>}
      <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-1.5">
        <span className="text-[10.5px] text-muted">
          {t.due ? formatJalali(t.due, { short: true }) : "بدون تاریخ"}
        </span>
        <div className="flex items-center gap-0.5">
          {prev && (
            <span onClick={(e) => e.stopPropagation()}>
              <IconBtn name="chevron" label={`انتقال به ${prev.label}`} className="rotate-180" onClick={() => onMove(t, prev.key)} />
            </span>
          )}
          {next && (
            <span onClick={(e) => e.stopPropagation()}>
              <IconBtn name="chevron" label={`انتقال به ${next.label}`} onClick={() => onMove(t, next.key)} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Kanban() {
  const tasks = useData("tasks");
  const [edit, setEdit] = useState<Task | null>(null);
  const [adding, setAdding] = useState<ColKey | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<ColKey | null>(null);
  const today = todayISO();

  const grouped = useMemo(() => {
    const g: Record<ColKey, Task[]> = { todo: [], doing: [], done: [] };
    tasks.forEach((t) => g[colOf(t)].push(t));
    const byDue = (a: Task, b: Task) => {
      const ad = a.due ?? "9999-99-99";
      const bd = b.due ?? "9999-99-99";
      if (ad !== bd) return ad < bd ? -1 : 1;
      return b.priority - a.priority;
    };
    g.todo.sort(byDue);
    g.doing.sort(byDue);
    g.done.sort((a, b) => String(b.doneAt ?? b.createdAt).localeCompare(String(a.doneAt ?? a.createdAt)));
    return g;
  }, [tasks]);

  function moveTo(t: Task, to: ColKey) {
    const cur = colOf(t);
    if (cur === to) return;
    if (to === "done") {
      toggleTask(t.id);
      toast(t.repeat !== "none" ? "کار تکراری است؛ نوبت بعدی تنظیم شد 🔁" : "آفرین! انجام شد ✅");
      return;
    }
    updateItem("tasks", t.id, { done: false, doneAt: undefined, status: to === "doing" ? "doing" : "todo" });
    if (cur === "done") toast(`به «${to === "doing" ? "در حال انجام" : "برای انجام"}» برگشت`);
  }

  const overdueCount = tasks.filter((t) => !t.done && t.due && t.due < today).length;
  const openCount = tasks.filter((t) => !t.done).length;

  return (
    <div>
      <PageHeader
        title="تختهٔ کار"
        sub="کارت‌ها را بکش و رها کن (یا از فلش‌ها استفاده کن) تا مرحلهٔ کارها را جابه‌جا کنی"
      />

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 font-bold text-brand">
          <Icon name="board" className="h-3.5 w-3.5" />
          {fa(openCount)} کار باز
        </span>
        <span className={`rounded-full px-2.5 py-1 ${overdueCount ? "bg-red-500/10 font-bold text-red-700 dark:text-red-300" : "bg-surface2"}`}>
          {fa(overdueCount)} عقب‌افتاده
        </span>
        <span className="mr-auto hidden text-[11px] text-muted sm:block">برای افزودن، از + روی هر ستون استفاده کن</span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {COLS.map((col) => {
          const items = grouped[col.key];
          return (
            <section
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== col.key) setOver(col.key);
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                setOver((o) => (o === col.key ? null : o));
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain") || dragId;
                setOver(null);
                setDragId(null);
                const t = tasks.find((x) => x.id === id);
                if (t) moveTo(t, col.key);
              }}
              className={`flex flex-col rounded-2xl border p-2.5 transition-colors ${
                over === col.key ? "border-brand bg-brand-soft/60 ring-2 ring-brand/30" : "border-line bg-surface2/50"
              }`}
            >
              <header className="flex items-center gap-2 px-1 pb-1">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} aria-hidden />
                <h2 className="text-sm font-bold">{col.label}</h2>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${col.chip}`}>{fa(items.length)}</span>
                <button
                  type="button"
                  onClick={() => setAdding(col.key)}
                  aria-label={`افزودن کار در ${col.label}`}
                  className="mr-auto grid h-10 w-10 place-items-center rounded-lg text-muted transition hover:bg-surface hover:text-brand"
                >
                  <Icon name="plus" className="h-4 w-4" />
                </button>
              </header>
              <p className="mb-2 px-1 text-[11px] text-muted">{col.hint}</p>

              <div className="flex-1 space-y-2">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11.5px] text-muted">
                    {col.key === "done" ? "هنوز چیزی تمام نشده 💪" : "اینجا خالی است؛ کارتی را بکش و رها کن"}
                  </div>
                ) : (
                  items.map((t) => (
                    <BoardCard
                      key={t.id}
                      t={t}
                      onEdit={setEdit}
                      onMove={moveTo}
                      onDragStart={setDragId}
                      onDragEnd={() => setDragId(null)}
                      dragging={dragId === t.id}
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      {tasks.length === 0 && (
        <div className="mt-4">
          <Empty
            icon="board"
            title="تختهٔ کار خالی است"
            hint="از دکمهٔ افزودن در ستون دلخواهت شروع کن."
          />
        </div>
      )}

      <Fab onClick={() => setAdding("todo")} label="افزودن کار" />

      <Modal open={adding !== null} onClose={() => setAdding(null)} title="کار جدید">
        {adding && <TaskForm defaults={{ status: adding === "doing" ? "doing" : "todo", done: adding === "done", doneAt: adding === "done" ? today : undefined }} onClose={() => setAdding(null)} />}
      </Modal>

      <Modal open={edit !== null} onClose={() => setEdit(null)} title="ویرایش کار">
        {edit && <TaskForm initial={edit} onClose={() => setEdit(null)} />}
      </Modal>
    </div>
  );
}
