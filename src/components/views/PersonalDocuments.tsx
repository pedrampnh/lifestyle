"use client";

import { useMemo, useState, type ReactNode } from "react";
import { addItem, getState, removeItem, updateItem, useData, type ImportantDate } from "@/lib/store";
import {
  docExpiryDateLabel,
  docIssueDateLabel,
  getPersonalDocumentType,
  hydratePersonalDocument,
  PERSONAL_DOCUMENT_TYPES,
  personalDocumentReminderTitle,
  type PersonalDocument,
  type PersonalDocumentField,
  type PersonalDocumentKind,
} from "@/lib/personal-documents";
import { diffDays, fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, PhotoField, confirmDelete, inputCls, toast } from "../ui";
import { GroupHeading, ItemDetailsSheet, LegacyExtraFields, type DetailExtraRow } from "../ItemFields";
import { Modal } from "../ui";
import { validationError, type ValidationKind } from "@/lib/validators";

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
  const [inspectDoc, setInspectDoc] = useState<PersonalDocument | null>(null);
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
            const hDoc = hydratePersonalDocument(document);
            const values = type.fields
              .map((field) => {
                const raw = hDoc.fields[field.key]?.trim();
                const text = raw === "سایر" && hDoc.fields[`${field.key}Other`]?.trim() ? hDoc.fields[`${field.key}Other`].trim() : raw;
                return { field, value: text };
              })
              .filter((item): item is { field: (typeof type.fields)[number]; value: string } => !!item.value)
              .slice(0, compact ? 2 : 4);
            const days = document.expiryDate ? diffDays(document.expiryDate, today) : undefined;
            return (
              <Card key={document.id} className="!p-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface2 text-2xl">
                    {document.photo ? <img src={document.photo} alt="" className="h-full w-full object-cover" /> : type.emoji}
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectDoc(document)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setInspectDoc(document);
                      }
                    }}
                    className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  >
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
                      {hDoc.issueDate && <div>صدور: {formatJalali(hDoc.issueDate, { short: true })}</div>}
                      {document.expiryDate && <div>انقضا: {formatJalali(document.expiryDate, { short: true })} ({relativeDays(document.expiryDate, today)})</div>}
                      {!document.expiryDate && <div>یادآور انقضا ندارد</div>}
                      {!compact && hDoc.extraLegacy.map((leg) => (
                        <div key={leg.key} className="truncate">{leg.label}: {leg.value}</div>
                      ))}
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
      <Modal open={!!inspectDoc} onClose={() => setInspectDoc(null)} title={inspectDoc ? `جزئیات سند: ${inspectDoc.title}` : ""}>
        {inspectDoc && (() => {
          const t = getPersonalDocumentType(inspectDoc.kind);
          const h = hydratePersonalDocument(inspectDoc);
          const rows: DetailExtraRow[] = t.fields
            .map((f) => {
              const raw = h.fields[f.key]?.trim();
              const txt = raw === "سایر" && h.fields[`${f.key}Other`]?.trim() ? h.fields[`${f.key}Other`].trim() : raw;
              if (!txt) return null;
              return {
                key: f.key,
                group: (f.group ?? "اطلاعات اصلی") as import("@/lib/item-fields").FieldGroup,
                label: f.label,
                value: f.type === "date" ? formatJalali(txt, { short: true }) : txt,
                copyValue: f.type === "nationalCode" || f.type === "latin" || f.dir === "ltr" ? txt : undefined,
                dir: f.dir,
              };
            })
            .filter(Boolean) as DetailExtraRow[];
          if (h.issueDate) rows.push({ key: "doc-issue", group: "تاریخ‌ها و یادآوری", label: docIssueDateLabel(inspectDoc.kind).replace(" (اختیاری)", ""), value: formatJalali(h.issueDate) });
          if (inspectDoc.expiryDate) rows.push({ key: "doc-exp", group: "تاریخ‌ها و یادآوری", label: docExpiryDateLabel(inspectDoc.kind).replace(" (اختیاری)", ""), value: formatJalali(inspectDoc.expiryDate) });
          return (
            <ItemDetailsSheet
              title={inspectDoc.title}
              coreRows={rows}
              legacyEntries={h.extraLegacy}
              photo={inspectDoc.photo}
              notes={inspectDoc.notes}
              onEdit={() => {
                const target = inspectDoc;
                setInspectDoc(null);
                onEdit(target);
              }}
            />
          );
        })()}
      </Modal>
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
  const hydrated = useMemo(
    () => hydratePersonalDocument(initial),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [typeQuery, setTypeQuery] = useState("");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [fields, setFields] = useState<Record<string, string>>(hydrated.fields);
  const [issueDate, setIssueDate] = useState<string | undefined>(hydrated.issueDate);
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
    for (const field of type.fields) {
      const value = (fields[field.key] ?? "").trim();
      const otherRaw = field.other ? (fields[`${field.key}Other`] ?? "").trim() : "";
      if (field.required && !value) {
        toast(`«${field.label}» را وارد کن`);
        return;
      }
      if (field.other && value === "سایر" && field.required && !otherRaw) {
        toast(`مقدار «سایر» برای «${field.label}» را بنویس`);
        return;
      }
      const validatedKinds: string[] = ["nationalCode", "mobile", "postalCode", "sheba", "cardNo", "latin"];
      if (value && field.type && validatedKinds.includes(field.type)) {
        const error = validationError(field.type as ValidationKind, value);
        if (error) {
          toast(`${field.label}: ${error}`);
          return;
        }
      }
    }
    const cleanFields: Record<string, string> = {};
    if (initial && kind === initial.kind) {
      hydrated.extraLegacy.forEach((leg) => {
        if (leg.value) cleanFields[leg.key] = leg.value;
      });
    }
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

      {(() => {
        const mainFields = type.fields.filter((f) => (f.group ?? "اطلاعات اصلی") === "اطلاعات اصلی");
        const dateFields = type.fields.filter((f) => f.group === "تاریخ‌ها و یادآوری");
        const extraFields = type.fields.filter((f) => f.group === "جزئیات تکمیلی");
        return (
          <div className="space-y-4">
            {mainFields.length > 0 && (
              <div className="space-y-3">
                <GroupHeading title="اطلاعات اصلی" />
                <div className="grid gap-3 sm:grid-cols-2">
                  {mainFields.map((field) => (
                    <DocField key={field.key} field={field} value={fields[field.key] ?? ""} all={fields} onChange={setField} />
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <GroupHeading title="تاریخ‌ها و یادآوری" />
              <div className="grid gap-3 sm:grid-cols-2">
                {dateFields.map((field) => (
                  <DocField key={field.key} field={field} value={fields[field.key] ?? ""} all={fields} onChange={setField} />
                ))}
                <Field label={docIssueDateLabel(kind)}>
                  <DateInput value={issueDate} onChange={setIssueDate} yearRange="wide" clearable />
                </Field>
                <Field label={docExpiryDateLabel(kind)} hint="با وارد کردن این تاریخ، یادآور خودکار ساخته می‌شود.">
                  <DateInput value={expiryDate} onChange={setExpiryDate} clearable />
                </Field>
              </div>
              <div className={`rounded-xl px-3 py-2 text-[11px] leading-5 ${expiryDate ? "bg-brand-soft text-brand" : "bg-surface2 text-muted"}`}>
                <Icon name="bell" className="ml-1 inline h-4 w-4 align-middle" />
                {expiryDate ? `یادآور انقضا برای ${formatJalali(expiryDate, { short: true })} فعال می‌شود.` : "این سند بدون تاریخ انقضا، یادآور ندارد."}
              </div>
            </div>

            <div className="space-y-3">
              <GroupHeading title="جزئیات تکمیلی" />
              {extraFields.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {extraFields.map((field) => (
                    <DocField key={field.key} field={field} value={fields[field.key] ?? ""} all={fields} onChange={setField} />
                  ))}
                </div>
              )}
              <PhotoField value={photo} onChange={setPhoto} />
              <Field label="یادداشت (اختیاری)">
                <textarea className={`${inputCls} min-h-20 resize-y`} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="محل نگهداری، توضیح یا شمارهٔ پیگیری…" />
              </Field>
            </div>

            {initial && kind === initial.kind && <LegacyExtraFields entries={hydrated.extraLegacy} />}
          </div>
        );
      })()}
    </Form>
  );
}

/** ورودی هر فیلد سند شخصی با توجه به نوع آن (انتخابی، چیپ، تاریخ، اعتبارسنجی ایرانی) */
function DocField({
  field,
  value,
  all,
  onChange,
}: {
  field: PersonalDocumentField;
  value: string;
  all: Record<string, string>;
  onChange: (key: string, value: string | undefined) => void;
}) {
  const [touched, setTouched] = useState(false);
  const span = field.type === "textarea" || field.type === "chips" ? "sm:col-span-2" : "";
  const label = field.required ? `${field.label} *` : field.label;
  let control: ReactNode;

  if (field.type === "date") {
    control = <DateInput value={value || undefined} onChange={(v) => onChange(field.key, v)} yearRange={field.key === "birthDate" ? "birth" : "wide"} clearable />;
  } else if (field.type === "textarea") {
    control = (
      <textarea rows={2} className={inputCls} value={value} placeholder={field.placeholder} onChange={(e) => onChange(field.key, e.target.value)} />
    );
  } else if (field.type === "select") {
    const options = field.other && field.options && !field.options.includes("سایر") ? [...field.options, "سایر"] : field.options ?? [];
    control = (
      <div className="space-y-2">
        <select className={inputCls} value={value} onChange={(e) => onChange(field.key, e.target.value)}>
          <option value="">— انتخاب —</option>
          {value && !options.includes(value) && <option value={value}>{value}</option>}
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {field.other && value === "سایر" && (
          <input className={inputCls} value={all[`${field.key}Other`] ?? ""} placeholder="مقدار «سایر» را بنویس…" onChange={(e) => onChange(`${field.key}Other`, e.target.value)} />
        )}
      </div>
    );
  } else if (field.type === "chips") {
    const selected = value ? value.split(/،|,/).map((s) => s.trim()).filter(Boolean) : [];
    const toggle = (o: string) => {
      const next = selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o];
      onChange(field.key, next.join("، "));
    };
    control = (
      <div className="flex flex-wrap gap-1.5">
        {(field.options ?? []).map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o)}
              className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition active:scale-95 ${
                on ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface2/50 text-muted hover:border-brand/40"
              }`}
            >
              {on ? "✓ " : ""}
              {o}
            </button>
          );
        })}
      </div>
    );
  } else {
    const kind = field.type as ValidationKind | undefined;
    const validated = !!kind && ["nationalCode", "mobile", "postalCode", "sheba", "cardNo", "latin"].includes(kind);
    const error = validated && value ? validationError(kind as ValidationKind, value) : null;
    const dir = field.dir ?? (kind === "latin" || kind === "cardNo" || kind === "sheba" ? "ltr" : undefined);
    control = (
      <div>
        <input
          className={`${inputCls} ${dir === "ltr" ? "text-left font-mono placeholder:text-right placeholder:font-sans" : ""} ${error && touched ? "!border-red-400 !ring-2 !ring-red-400/15" : ""}`}
          dir={dir}
          inputMode={kind === "nationalCode" || kind === "postalCode" || kind === "cardNo" || kind === "sheba" ? "numeric" : kind === "mobile" ? "tel" : undefined}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(field.key, e.target.value)}
          onBlur={() => setTouched(true)}
        />
        {error && touched && <p className="mt-1 text-[11px] leading-5 text-red-500">{error}</p>}
      </div>
    );
  }

  return (
    <div className={span}>
      <Field label={label} hint={field.hint}>
        {control}
      </Field>
    </div>
  );
}

export type { FormState as PersonalDocumentFormState };
