"use client";

import { useState } from "react";
import { addItem, getState, removeItem, updateItem, useData, type ImportantDate } from "@/lib/store";
import {
  getPersonalDocumentType,
  PERSONAL_DOCUMENT_TYPES,
  personalDocumentReminderTitle,
  type PersonalDocument,
  type PersonalDocumentKind,
} from "@/lib/personal-documents";
import { diffDays, fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, PhotoField, confirmDelete, inputCls, toast } from "../ui";

const AREA_TAB = "personal-documents" as const;

type FormState = { initial?: PersonalDocument; kind?: PersonalDocumentKind };

/** فهرست سندهای شخصی؛ فرم توسط والد (AreaView) باز می‌شود تا از همهٔ مسیرها یکسان باشد. */
export function PersonalDocumentsSection({
  onAdd,
  onEdit,
  compact = false,
  onOpenAll,
}: {
  onAdd: (kind?: PersonalDocumentKind) => void;
  onEdit: (document: PersonalDocument) => void;
  compact?: boolean;
  onOpenAll?: () => void;
}) {
  const documents = useData("personalDocuments")
    .filter((document) => document.areaTab === AREA_TAB)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const today = todayISO();
  const shown = compact ? documents.slice(0, 3) : documents;

  return (
    <section className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-extrabold">🗂️ اسناد و مدارک</h2>
          <p className="mt-0.5 text-[11px] leading-5 text-muted">مدارک را ثبت کن؛ تاریخ انقضا به‌صورت خودکار یادآور می‌سازد.</p>
        </div>
        <Btn s="sm" onClick={() => onAdd()}>
          <Icon name="plus" className="h-4 w-4" /> افزودن سند
        </Btn>
      </div>

      {documents.length === 0 ? (
        <Empty
          emoji="🗂️"
          title="هنوز سندی ثبت نشده"
          hint="شناسنامه، کارت ملی، گذرنامه یا سند دلخواهت را با فیلدهای مخصوص خودش ثبت کن."
          action={
            <Btn s="sm" onClick={() => onAdd()}>
              <Icon name="plus" className="h-4 w-4" /> ثبت اولین سند
            </Btn>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map((document) => {
            const type = getPersonalDocumentType(document.kind);
            const values = type.fields
              .map((field) => ({ field, value: document.fields[field.key]?.trim() }))
              .filter((item): item is { field: (typeof type.fields)[number]; value: string } => !!item.value)
              .slice(0, compact ? 2 : 4);
            const days = document.expiryDate ? diffDays(document.expiryDate, today) : undefined;
            return (
              <Card key={document.id} className="!p-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface2 text-2xl">
                    {document.photo ? <img src={document.photo} alt="" className="h-full w-full object-cover" /> : type.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-bold">{document.title}</h3>
                      {days !== undefined && (
                        <Badge tone={days < 0 ? "red" : days <= 30 ? "amber" : "green"}>
                          {days < 0 ? "منقضی شده" : days === 0 ? "انقضا امروز" : `${fa(days)} روز تا انقضا`}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 space-y-0.5 text-[11px] leading-5 text-muted">
                      {values.map(({ field, value }) => (
                        <div key={field.key} className="truncate">
                          {field.label}: {field.type === "date" ? formatJalali(value, { short: true }) : value}
                        </div>
                      ))}
                      {document.issueDate && <div>صدور: {formatJalali(document.issueDate, { short: true })}</div>}
                      {document.expiryDate && <div>انقضا: {formatJalali(document.expiryDate, { short: true })} ({relativeDays(document.expiryDate, today)})</div>}
                      {!document.expiryDate && <div>یادآور انقضا ندارد</div>}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <IconBtn name="edit" label={`ویرایش ${document.title}`} onClick={() => onEdit(document)} />
                    <IconBtn
                      name="trash"
                      label={`حذف ${document.title}`}
                      danger
                      onClick={() => {
                        if (!confirmDelete("این سند و یادآور انقضای آن حذف شود؟")) return;
                        removeItem("personalDocuments", document.id);
                        toast("سند حذف شد");
                      }}
                    />
                  </div>
                </div>
                {document.notes && <p className="mt-2 border-t border-line pt-2 text-[11px] leading-5 text-muted">{document.notes}</p>}
              </Card>
            );
          })}
        </div>
      )}
      {compact && documents.length > shown.length && onOpenAll && (
        <button type="button" onClick={onOpenAll} className="w-full rounded-xl bg-surface2 px-3 py-2 text-xs font-semibold text-brand hover:underline">
          مشاهدهٔ همهٔ {fa(documents.length)} سند ←
        </button>
      )}
    </section>
  );
}

/** فرم ثبت/ویرایش سند با فیلدهای مخصوص نوع انتخاب‌شده. */
export function PersonalDocumentForm({ initial, initialKind, onClose }: { initial?: PersonalDocument; initialKind?: PersonalDocumentKind; onClose: () => void }) {
  const [kind, setKind] = useState<PersonalDocumentKind>(initial?.kind ?? initialKind ?? "national-card");
  const [typeQuery, setTypeQuery] = useState("");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [fields, setFields] = useState<Record<string, string>>(initial?.fields ?? {});
  const [issueDate, setIssueDate] = useState<string | undefined>(initial?.issueDate);
  const [expiryDate, setExpiryDate] = useState<string | undefined>(initial?.expiryDate);
  const [photo, setPhoto] = useState<string | undefined>(initial?.photo);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const type = getPersonalDocumentType(kind);
  const visibleTypes = PERSONAL_DOCUMENT_TYPES.filter((option) => option.label.includes(typeQuery.trim()));

  const setField = (key: string, value: string | undefined) => {
    setFields((previous) => ({ ...previous, [key]: value ?? "" }));
  };
  const chooseKind = (next: PersonalDocumentKind) => {
    if (next === kind) return;
    setKind(next);
    setFields({});
    setTitle("");
  };

  const save = () => {
    const cleanTitle = kind === "other" ? title.trim() : type.label;
    if (!cleanTitle) {
      toast("عنوان سند را وارد کن");
      return;
    }
    const cleanFields: Record<string, string> = {};
    Object.entries(fields).forEach(([key, value]) => {
      const clean = value.trim();
      if (clean) cleanFields[key] = clean;
    });
    const input = {
      kind,
      title: cleanTitle,
      fields: cleanFields,
      photo,
      notes: notes.trim() || undefined,
      issueDate,
      expiryDate,
      areaTab: AREA_TAB,
      updatedAt: new Date().toISOString(),
    };
    const id = initial?.id ?? addItem("personalDocuments", input);
    if (initial) updateItem("personalDocuments", initial.id, input);

    // یادآور فقط برای سندی ساخته می‌شود که واقعاً تاریخ انقضا دارد.
    const existingReminder = getState().dates.find((date) => date.documentId === id);
    if (expiryDate) {
      const reminder: Omit<ImportantDate, "id" | "createdAt"> = {
        title: personalDocumentReminderTitle(cleanTitle),
        date: expiryDate,
        category: "document",
        repeatYearly: false,
        documentId: id,
        areaTab: AREA_TAB,
        notes: "یادآور خودکار انقضای سند شخصی",
      };
      if (existingReminder) updateItem("dates", existingReminder.id, reminder);
      else addItem("dates", reminder);
    } else if (existingReminder) {
      removeItem("dates", existingReminder.id);
    }
    toast(expiryDate ? "سند ذخیره شد و یادآور انقضا فعال شد ✅" : "سند ذخیره شد ✅");
    onClose();
  };

  return (
    <Form onSubmit={save} submitLabel={initial ? "ذخیرهٔ تغییرات" : "ثبت سند"}>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={typeQuery}
          onChange={(event) => setTypeQuery(event.target.value)}
          placeholder="جستجوی نوع سند…"
          aria-label="جستجوی نوع سند"
          className={`${inputCls} !pr-10`}
        />
      </div>
      <Field label="نوع سند">
        <div className="flex flex-wrap gap-1.5">
          {visibleTypes.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => chooseKind(option.id)}
              aria-pressed={kind === option.id}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${kind === option.id ? "border-brand bg-brand-soft text-brand" : "border-line text-muted"}`}
            >
              {option.emoji} {option.label}
            </button>
          ))}
          {visibleTypes.length === 0 && <p className="w-full py-2 text-center text-xs text-muted">نوع سندی پیدا نشد.</p>}
        </div>
      </Field>

      {kind === "other" && (
        <Field label="عنوان سند">
          <input autoFocus className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً سند مالکیت، گواهی و…" />
        </Field>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {type.fields.map((field) => (
          <Field key={field.key} label={field.label}>
            {field.type === "date" ? (
              <DateInput value={fields[field.key]} onChange={(value) => setField(field.key, value)} clearable />
            ) : (
              <input
                className={inputCls}
                value={fields[field.key] ?? ""}
                onChange={(event) => setField(field.key, event.target.value)}
                placeholder={field.placeholder}
              />
            )}
          </Field>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="تاریخ صدور (اختیاری)">
          <DateInput value={issueDate} onChange={setIssueDate} clearable />
        </Field>
        <Field label="تاریخ انقضا (اختیاری)" hint="با وارد کردن این تاریخ، یادآور خودکار ساخته می‌شود.">
          <DateInput value={expiryDate} onChange={setExpiryDate} clearable />
        </Field>
      </div>

      <div className={`rounded-xl px-3 py-2 text-[11px] leading-5 ${expiryDate ? "bg-brand-soft text-brand" : "bg-surface2 text-muted"}`}>
        <Icon name="bell" className="ml-1 inline h-4 w-4 align-middle" />
        {expiryDate ? `یادآور انقضا برای ${formatJalali(expiryDate, { short: true })} فعال می‌شود.` : "این سند بدون تاریخ انقضا، یادآور ندارد."}
      </div>

      <PhotoField value={photo} onChange={setPhoto} />
      <Field label="توضیحات (اختیاری)">
        <textarea className={`${inputCls} min-h-20 resize-y`} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="محل نگهداری، توضیح یا شمارهٔ پیگیری…" />
      </Field>
    </Form>
  );
}

export type { FormState as PersonalDocumentFormState };
