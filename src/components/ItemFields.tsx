"use client";
import { useState, type ReactNode } from "react";
import { DateInput, Field, NumInput, inputCls } from "./ui";
import {
  FIELD_GROUPS,
  G_EXTRA,
  G_MAIN,
  formatFieldValue,
  hydrateTemplateData,
  visibleFields,
  type CoreBind,
  type FieldGroup,
  type ItemDetails,
  type ItemField,
} from "@/lib/item-fields";
import { validationError, type ValidationKind } from "@/lib/validators";

/** خط جداکنندهٔ گروه در فرم‌های یکپارچه (هم‌راستا با استایل موجود اپ، بدون باکس اضافه) */
export function GroupHeading({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 pt-1 text-[11px] font-extrabold text-brand">
      <span className="h-px flex-1 bg-line" />
      <span>{title}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** فیلد اضافهٔ متصل به گروه مشخص (مثلاً فیلدهای هسته‌ای که مستقیم در گروه مناسبشان رندر می‌شوند) */
export type GroupExtra = {
  key: string;
  group: FieldGroup;
  node: ReactNode;
  full?: boolean;
};

/** رندر یکپارچهٔ همهٔ فیلدهای یک الگو مستقیماً درون فرم اصلی، بدون هیچ قاب یا عنوان میانی.
 * فیلدهای دارای `bind` از طریق `coreSlots` در همان جایگاه گروهیِ درستشان قرار می‌گیرند. */
export function UnifiedTemplateFields({
  fields,
  values,
  onChange,
  coreSlots = {},
  extras = [],
  className = "",
}: {
  fields: ItemField[];
  values: ItemDetails | undefined;
  onChange: (key: string, value: string) => void;
  coreSlots?: Partial<Record<CoreBind, ReactNode>>;
  extras?: GroupExtra[];
  className?: string;
}) {
  const current = values ?? {};
  const buckets = new Map<FieldGroup, { key: string; node: ReactNode; full?: boolean }[]>();
  const push = (g: FieldGroup, entry: { key: string; node: ReactNode; full?: boolean }) => {
    let arr = buckets.get(g);
    if (!arr) {
      arr = [];
      buckets.set(g, arr);
    }
    arr.push(entry);
  };

  const renderedBinds = new Set<CoreBind>();
  for (const field of fields) {
    if (field.show && !field.show(current)) continue;
    const g: FieldGroup = field.group ?? G_MAIN;
    if (field.bind) {
      const slot = coreSlots[field.bind];
      if (!slot) continue;
      renderedBinds.add(field.bind);
      push(g, { key: `core-${field.bind}`, node: slot, full: field.full });
      continue;
    }
    push(g, {
      key: field.key,
      full: field.full || field.kind === "textarea" || field.kind === "chips",
      node: (
        <Field label={field.required ? `${field.label} *` : field.label} hint={field.hint}>
          <ItemFieldControl field={field} value={current[field.key] ?? ""} current={current} onChange={onChange} />
        </Field>
      ),
    });
  }

  // اسلات‌های هسته‌ای اضافه (مثل یادداشت و پیوست، یا فیلدهای مرتبط با خودرو / دوره)
  for (const ex of extras) {
    if (ex.key.startsWith("core:") && renderedBinds.has(ex.key.slice(5) as CoreBind)) continue;
    push(ex.group, ex);
  }

  // فقط گروه‌هایی که واقعاً حداقل یک فیلد دارند نمایش داده می‌شوند
  const nonEmpty = FIELD_GROUPS.map((g) => ({ group: g, items: buckets.get(g) ?? [] })).filter((x) => x.items.length > 0);
  if (!nonEmpty.length) return null;

  return (
    <div className={`space-y-4 ${className}`}>
      {nonEmpty.map(({ group, items }) => (
        <div key={group} className="space-y-3">
          <GroupHeading title={group} />
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
              <div key={item.key} className={`min-w-0 ${item.full ? "sm:col-span-2" : ""}`}>
                {item.node}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** کنترل ورودی هر فیلد متناسب با نوع داده و اعتبارسنجی ایرانی */
export function ItemFieldControl({
  field,
  value,
  current,
  onChange,
}: {
  field: ItemField;
  value: string;
  current: ItemDetails;
  onChange: (key: string, value: string) => void;
}) {
  const [touched, setTouched] = useState(false);
  const set = (v: string) => onChange(field.key, v);

  if (field.kind === "number") {
    return (
      <NumInput
        value={value ? Number(value) : undefined}
        onChange={(n) => set(n === undefined ? "" : String(n))}
        suffix={field.suffix}
        money={field.suffix === "تومان"}
      />
    );
  }
  if (field.kind === "date") {
    return <DateInput value={value || undefined} onChange={(v) => set(v ?? "")} clearable />;
  }
  if (field.kind === "textarea") {
    return (
      <textarea
        rows={2}
        className={inputCls}
        value={value}
        placeholder={field.placeholder}
        onChange={(e) => set(e.target.value)}
      />
    );
  }
  if (field.kind === "checkbox") {
    const on = value === "1" || value === "true";
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => set(on ? "" : "1")}
        className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface2/60 px-3 py-2.5 text-right text-sm transition hover:border-brand/40"
      >
        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 text-[11px] ${on ? "border-brand bg-brand text-brand-ink" : "border-line"}`}>
          {on ? "✓" : ""}
        </span>
        <span className="min-w-0 truncate">{field.label}</span>
      </button>
    );
  }
  if (field.kind === "select") {
    const options = field.other && field.options && !field.options.includes("سایر") ? [...field.options, "سایر"] : field.options ?? [];
    return (
      <div className="space-y-2">
        <select className={inputCls} value={value} onChange={(e) => set(e.target.value)}>
          <option value="">— انتخاب —</option>
          {value && !options.includes(value) && <option value={value}>{value}</option>}
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {field.other && value === "سایر" && (
          <input
            className={inputCls}
            value={current[`${field.key}Other`] ?? ""}
            onChange={(e) => onChange(`${field.key}Other`, e.target.value)}
            placeholder="مقدار سایر را بنویس…"
          />
        )}
      </div>
    );
  }
  if (field.kind === "chips") {
    const selected = value ? value.split(/،|,/).map((x) => x.trim()).filter(Boolean) : [];
    const toggle = (opt: string) => {
      const next = selected.includes(opt) ? selected.filter((x) => x !== opt) : [...selected, opt];
      set(next.join("، "));
    };
    const extraTokens = selected.filter((x) => !(field.options ?? []).includes(x));
    return (
      <div className="space-y-2">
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
          {extraTokens.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed
              onClick={() => toggle(o)}
              className="rounded-full border border-brand bg-brand-soft px-3 py-1.5 text-[11.5px] font-medium text-brand"
            >
              ✓ {o}
            </button>
          ))}
        </div>
        {field.other && (
          <input
            className={inputCls}
            value={current[`${field.key}Other`] ?? ""}
            onChange={(e) => onChange(`${field.key}Other`, e.target.value)}
            placeholder="سایر موارد را با «،» جدا کن و بنویس…"
          />
        )}
      </div>
    );
  }

  const isValidation = ["nationalCode", "sheba", "cardNo", "mobile", "postalCode", "sayad", "vin", "plate", "email", "latin"].includes(field.kind);
  const err = isValidation && value ? validationError(field.kind as ValidationKind, value) : null;
  return (
    <div>
      <input
        className={`${inputCls} ${field.dir === "ltr" ? "text-left font-mono placeholder:text-right placeholder:font-sans" : ""} ${err && touched ? "!border-red-400 !ring-2 !ring-red-400/15" : ""}`}
        value={value}
        placeholder={field.placeholder}
        dir={field.dir}
        inputMode={field.inputMode}
        maxLength={
          field.kind === "nationalCode" || field.kind === "postalCode"
            ? 10
            : field.kind === "sayad"
              ? 16
              : field.kind === "vin"
                ? 17
                : field.key === "last4"
                  ? 4
                  : field.max && field.max > 6 && (field.key === "billId" || field.key === "payId" || field.key === "taxId")
                    ? field.max
                    : undefined
        }
        onChange={(e) => set(e.target.value)}
        onBlur={() => setTouched(true)}
      />
      {err && touched && <p className="mt-1 text-[11px] leading-5 text-red-500">{err}</p>}
    </div>
  );
}

/** نمایش مقادیر قدیمی/ناشناخته فقط وقتی حداقل یک مقدار غیرخالی وجود دارد */
export function LegacyExtraFields({ entries }: { entries: { key: string; label: string; value: string }[] }) {
  if (!entries.length) return null;
  return (
    <div className="space-y-2 pt-1">
      <GroupHeading title="سایر اطلاعات ثبت‌شده" />
      <div className="space-y-1 rounded-xl border border-line bg-surface2/50 px-3 py-2.5 text-xs">
        {entries.map((e) => (
          <div key={e.key} className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-muted">{e.label}</span>
            <span className="font-medium break-all">{e.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** خلاصهٔ فشردهٔ مقادیر اختصاصی برای کارت‌ها و فهرست‌ها (همراه با نگاشت کلیدهای قدیمی) */
export function DetailsSummary({
  title,
  details,
  max = 3,
  className = "",
}: {
  title?: string | null;
  details?: ItemDetails | null;
  max?: number;
  className?: string;
}) {
  if (!details) return null;
  const hydrated = hydrateTemplateData(title, details);
  const fields = visibleFields(title, hydrated.details);
  const rows: { key: string; label: string; text: string }[] = [];
  for (const field of fields) {
    const raw = hydrated.details[field.key];
    if (!raw) continue;
    const text = raw === "سایر" && hydrated.details[`${field.key}Other`] ? hydrated.details[`${field.key}Other`] : formatFieldValue(field, raw);
    if (text) rows.push({ key: field.key, label: field.label, text });
    if (rows.length >= max) break;
  }
  if (rows.length < max) {
    for (const leg of hydrated.extraLegacy) {
      rows.push({ key: leg.key, label: leg.label, text: leg.value });
      if (rows.length >= max) break;
    }
  }
  if (!rows.length) return null;
  return (
    <div className={`mt-1 space-y-0.5 text-[11px] leading-5 text-muted ${className}`}>
      {rows.map((r) => (
        <div key={r.key} className="truncate" title={`${r.label}: ${r.text}`}>
          <span className="font-medium text-muted/90">{r.label}:</span> {r.text}
        </div>
      ))}
    </div>
  );
}

export { G_EXTRA };
