"use client";
import { searchKey } from "@/lib/validators";
import { useMemo, useState } from "react";
import { addItem, removeItem, updateItem, useData, type Note } from "@/lib/store";
import { formatJalali, localDateOf } from "@/lib/jalali";
import { Btn, Empty, Fab, Field, Form, Icon, Modal, PageHeader, confirmDelete, inputCls, toast } from "../ui";
import { LegacyExtraFields, UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
import { G_EXTRA, cleanDetails, extraLegacyToMap, getTemplateMeta, hydrateTemplateData, validateTemplateDetails } from "@/lib/item-fields";

const COLORS: Record<string, string> = {
  default: "bg-surface border-line",
  yellow: "bg-amber-100 border-amber-200 text-amber-950 dark:bg-amber-400/15 dark:border-amber-400/20 dark:text-amber-100",
  green: "bg-emerald-100 border-emerald-200 text-emerald-950 dark:bg-emerald-400/15 dark:border-emerald-400/20 dark:text-emerald-100",
  blue: "bg-sky-100 border-sky-200 text-sky-950 dark:bg-sky-400/15 dark:border-sky-400/20 dark:text-sky-100",
  pink: "bg-pink-100 border-pink-200 text-pink-950 dark:bg-pink-400/15 dark:border-pink-400/20 dark:text-pink-100",
  purple: "bg-violet-100 border-violet-200 text-violet-950 dark:bg-violet-400/15 dark:border-violet-400/20 dark:text-violet-100",
};
const DOT: Record<string, string> = { default: "bg-slate-300", yellow: "bg-amber-400", green: "bg-emerald-400", blue: "bg-sky-400", pink: "bg-pink-400", purple: "bg-violet-400" };
const COLOR_LABEL: Record<string, string> = { default: "پیش‌فرض", yellow: "زرد", green: "سبز", blue: "آبی", pink: "صورتی", purple: "بنفش" };

export function NoteForm({ initial, onClose }: { initial?: Note; onClose: () => void }) {
  const [f, setF] = useState({ title: initial?.title ?? "", body: initial?.body ?? "", color: initial?.color ?? "default", pinned: initial?.pinned ?? false });
  const hydrated = useMemo(
    () => hydrateTemplateData(initial?.templateTitle ?? initial?.title, initial?.details),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const schema = initial?.templateTitle ?? f.title;
  const meta = getTemplateMeta(schema);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const bodyField = (
    <Field label="متن یادداشت">
      <textarea rows={meta.matched ? 5 : 8} className={inputCls} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
    </Field>
  );
  return (
    <Form
      onSubmit={() => {
        if (!f.title.trim() && !f.body.trim()) return toast("عنوان یا متن یادداشت را بنویس.");
        const detailsError = validateTemplateDetails(schema, details);
        if (detailsError) return toast(detailsError);
        const data = { ...f, title: f.title.trim(), templateTitle: meta.matched ? schema : undefined, updatedAt: new Date().toISOString(), details: cleanDetails(details, preservedUnknown) };
        if (initial) updateItem("notes", initial.id, data);
        else addItem("notes", data);
        toast("یادداشت ذخیره شد.");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete()) {
                removeItem("notes", initial.id);
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >
      <Field label="عنوان">
        <input data-autofocus className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </Field>
      {meta.matched ? (
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
          extras={[{ key: "core:body", group: G_EXTRA, full: true, node: bodyField } as GroupExtra]}
        />
      ) : (
        bodyField
      )}
      <LegacyExtraFields entries={hydrated.extraLegacy} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {Object.keys(COLORS).map((c) => (
            <button type="button" key={c} aria-label={`رنگ ${COLOR_LABEL[c] ?? c}`} aria-pressed={f.color === c} onClick={() => setF({ ...f, color: c })} className={`h-8 w-8 rounded-full ${DOT[c]} ${f.color === c ? "ring-2 ring-brand ring-offset-2 ring-offset-surface" : ""}`} />
          ))}
        </div>
        <button type="button" aria-pressed={f.pinned} onClick={() => setF({ ...f, pinned: !f.pinned })} className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs ${f.pinned ? "bg-brand-soft text-brand" : "bg-surface2 text-muted"}`}>
          <Icon name="pin" className="h-4 w-4" /> سنجاق
        </button>
      </div>
    </Form>
  );
}

export default function Notes() {
  const notes = useData("notes");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Note | null | undefined>(undefined);
  const list = useMemo(
    () =>
      notes
        .filter((n) => !q.trim() || searchKey(n.title + n.body).includes(searchKey(q)))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)),
    [notes, q],
  );
  return (
    <div>
      <PageHeader title="یادداشت‌ها" sub="ایده‌ها و نکته‌هایت را بنویس و موارد مهم را سنجاق کن." />
      <div className="relative mb-3">
        <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input aria-label="جستجو در یادداشت‌ها" className={`${inputCls} !pr-9`} placeholder="جستجو در یادداشت‌ها…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="notes-grid columns-1 gap-3 min-[480px]:columns-2 md:columns-3">
        {list.map((n) => (
          <button key={n.id} onClick={() => setEdit(n)} className={`mb-3 block w-full break-inside-avoid rounded-2xl border p-3 text-right ${COLORS[n.color] ?? COLORS.default}`}>
            <span className="flex items-start justify-between gap-1">
              {n.title && <span className="text-sm font-bold">{n.title}</span>}
              {n.pinned && <Icon name="pin" className="h-3.5 w-3.5 shrink-0 opacity-60" />}
            </span>
            <span className="mt-1 block line-clamp-6 whitespace-pre-wrap text-xs leading-6 opacity-80">{n.body}</span>
            <span className="mt-2 block text-xs opacity-80">{formatJalali(localDateOf(n.updatedAt))}</span>
          </button>
        ))}
      </div>
      {!list.length && (
        <Empty
          icon="note"
          title={q.trim() ? "یادداشتی با این عبارت پیدا نشد" : "یادداشتی نیست"}
          hint={q.trim() ? "عبارت دیگری را امتحان کن یا جستجو را پاک کن." : "اولین ایده یا یادداشتت را اینجا بنویس."}
          action={<Btn onClick={() => setEdit(null)}>یادداشت جدید</Btn>}
        />
      )}
      <Fab onClick={() => setEdit(null)} label="یادداشت جدید" />
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش یادداشت" : "یادداشت جدید"}>
        {edit !== undefined && <NoteForm key={edit?.id ?? "new"} initial={edit ?? undefined} onClose={() => setEdit(undefined)} />}
      </Modal>
    </div>
  );
}
