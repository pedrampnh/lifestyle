"use client";
import { DateInput, Field, NumInput, inputCls } from "./ui";
import { fieldsForTitle, type ItemField } from "@/lib/item-fields";

/* بلوک «مشخصات مخصوص این مورد»؛ فقط برای مواردی که در lib/item-fields تعریف شده‌اند نمایش داده می‌شود.
 * مقادیر به‌صورت رشته برگردانده می‌شوند تا مستقیم در فیلد details ذخیره شوند. */
export function ItemDetailFields({
  title,
  values,
  onChange,
  className = "",
}: {
  title: string | undefined | null;
  values: Record<string, string> | undefined;
  onChange: (key: string, value: string) => void;
  className?: string;
}) {
  const fields = fieldsForTitle(title);
  if (!fields.length) return null;
  const current = values ?? {};
  return (
    <div className={`space-y-3 rounded-2xl border border-brand/25 bg-brand-soft/30 p-3 anim-fade ${className}`}>
      <div className="flex items-center gap-2 text-xs font-extrabold text-brand">
        <span aria-hidden>🧩</span>
        <span>مشخصات مخصوص این مورد</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.key} className={field.kind === "textarea" ? "sm:col-span-2" : ""}>
            <ItemFieldInput field={field} value={current[field.key] ?? ""} onChange={(v) => onChange(field.key, v)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemFieldInput({ field, value, onChange }: { field: ItemField; value: string; onChange: (v: string) => void }) {
  switch (field.kind) {
    case "number":
      return (
        <Field label={field.label}>
          <NumInput
            value={value ? Number(value) : undefined}
            onChange={(n) => onChange(n === undefined ? "" : String(n))}
            suffix={field.suffix}
            money={field.suffix === "تومان"}
          />
        </Field>
      );
    case "date":
      return (
        <Field label={field.label}>
          <DateInput value={value || undefined} onChange={(v) => onChange(v ?? "")} clearable />
        </Field>
      );
    case "select":
      return (
        <Field label={field.label}>
          <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">—</option>
            {value && !field.options?.includes(value) && <option value={value}>{value}</option>}
            {field.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Field>
      );
    case "textarea":
      return (
        <Field label={field.label}>
          <textarea rows={2} className={inputCls} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    default:
      return (
        <Field label={field.label}>
          <input className={inputCls} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
  }
}
