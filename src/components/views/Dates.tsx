"use client";
import { useMemo, useState } from "react";
import { addItem, dateDaysLeft, removeItem, updateItem, useData, type DateCategory, type ImportantDate } from "@/lib/store";
import { getGarageDateTemplates, getOccasionTemplates, type DateTemplateEntry } from "@/lib/areas";
import { addJalaliMonths, fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, PageHeader, confirmDelete, inputCls, toast, toman } from "../ui";

export const DATE_CATS: Record<DateCategory, { label: string; emoji: string }> = {
  birthday: { label: "تولد / سالگرد", emoji: "🎂" },
  document: { label: "مدرک / گذرنامه", emoji: "🪪" },
  insurance: { label: "بیمه", emoji: "🛡️" },
  inspection: { label: "معاینه فنی", emoji: "🔍" },
  bill: { label: "قبض / عوارض", emoji: "🧾" },
  installment: { label: "قسط / اجاره", emoji: "💳" },
  other: { label: "مناسبت دیگر", emoji: "📌" },
};

/* دسته‌های مجاز در هر بخش: صفحهٔ «مناسبت‌ها» فقط مناسبت/یادآوری شخصی دارد.
 * امور مالی (قبض/قسط) در بخش «مالی» و موارد خودرو در بخش «خودرو» ثبت می‌شوند. */
const OCCASION_CATS: DateCategory[] = ["birthday", "document", "other"];
const CAR_CATS: DateCategory[] = ["insurance", "inspection", "document", "bill", "other"];

type Tpl = DateTemplateEntry;
const CAR_TPL: Tpl[] = getGarageDateTemplates();
const OCCASION_TPL: Tpl[] = getOccasionTemplates();

const allowedCats = (vehicleId?: string | null) => (vehicleId ? CAR_CATS : OCCASION_CATS);

function DateForm({
  initial,
  vehicleId,
  tpl,
  onClose,
}: {
  initial?: ImportantDate;
  vehicleId?: string | null;
  tpl?: Tpl;
  onClose: () => void;
}) {
  const vehicles = useData("vehicles");
  const allowed = allowedCats(vehicleId);
  const fallback = allowed[0];
  const initialCat = initial?.category ?? tpl?.category ?? fallback;
  const [f, setF] = useState({
    title: initial?.title ?? tpl?.title ?? "",
    date: (initial?.date ?? (todayISO() as string)) as string | undefined,
    category: (allowed.includes(initialCat) ? initialCat : fallback) as DateCategory,
    repeatYearly: initial?.repeatYearly ?? tpl?.yearly ?? false,
    amount: initial?.amount,
    notes: initial?.notes ?? "",
    vehicleId: initial?.vehicleId ?? vehicleId ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Form
      onSubmit={() => {
        if (!f.title.trim() || !f.date) return;
        const data = { ...f, date: f.date, title: f.title.trim(), vehicleId: f.vehicleId || null };
        if (initial) updateItem("dates", initial.id, data);
        else addItem("dates", data);
        toast("ذخیره شد");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete()) {
                removeItem("dates", initial.id);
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
        <input autoFocus required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={vehicleId ? "مثلاً بیمه شخص ثالث" : "مثلاً تولد مریم"} />
      </Field>
      <Field label="دسته‌بندی">
        <div className="flex flex-wrap gap-1.5">
          {allowed.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => set("category", c)}
              className={`rounded-full border px-3 py-1 text-xs ${f.category === c ? "border-brand bg-brand-soft text-brand" : "border-line"}`}
            >
              {DATE_CATS[c].emoji} {DATE_CATS[c].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="تاریخ">
        <DateInput value={f.date} onChange={(d) => set("date", d)} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.repeatYearly} onChange={(e) => set("repeatYearly", e.target.checked)} />
        هر سال تکرار شود
      </label>
      <div className={`grid gap-3 ${!vehicleId ? "grid-cols-2" : "grid-cols-2"}`}>
        <Field label="مبلغ (اختیاری)">
          <NumInput value={f.amount} onChange={(n) => set("amount", n)} suffix="تومان" />
        </Field>
        {!vehicleId && (
          <Field label="مربوط به خودرو (اختیاری)">
            <select className={inputCls} value={f.vehicleId ?? ""} onChange={(e) => set("vehicleId", e.target.value)}>
              <option value="">—</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {vehicleTitle(v)}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <Field label="یادداشت">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="شماره سند، توضیح…" />
      </Field>
    </Form>
  );
}

export function DatesList({ vehicleId, onOpenTemplates }: { vehicleId?: string | null; onOpenTemplates?: () => void }) {
  const all = useData("dates");
  const vehicles = useData("vehicles");
  const [edit, setEdit] = useState<{ item?: ImportantDate; tpl?: Tpl } | undefined>();
  const today = todayISO();
  const items = useMemo(() => {
    const src = all.filter((d) => (vehicleId ? d.vehicleId === vehicleId : !d.vehicleId && OCCASION_CATS.includes(d.category)));
    return src.map((d) => ({ d, ...dateDaysLeft(d, today) })).sort((a, b) => a.days - b.days);
  }, [all, vehicleId, today]);
  const tpls = vehicleId ? CAR_TPL : OCCASION_TPL;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {onOpenTemplates ? (
          <>
            <Btn onClick={onOpenTemplates}>
              <Icon name="spark" className="h-4 w-4" /> الگوهای آماده
            </Btn>
            <Btn v="soft" onClick={() => setEdit({})}>
              <Icon name="plus" className="h-4 w-4" /> افزودن
            </Btn>
            <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">
              بیمه و مدارک را از الگوهای آماده انتخاب کن؛ اگر در فهرست نبود، «افزودن» را بزن.
            </span>
          </>
        ) : (
          <>
            <Btn onClick={() => setEdit({})}>
              <Icon name="plus" className="h-4 w-4" /> افزودن
            </Btn>
            {tpls
              .filter((t) => !all.some((d) => d.title === t.title && (!vehicleId || d.vehicleId === vehicleId)))
              .slice(0, 5)
              .map((t) => (
                <Btn key={t.title} v="soft" s="sm" onClick={() => setEdit({ tpl: t })}>
                  + {t.title}
                </Btn>
              ))}
          </>
        )}
      </div>
      <div className="space-y-2">
        {items.map(({ d, days, date }) => {
          const tone = days < 0 ? "red" : days <= 7 ? "red" : days <= 30 ? "amber" : "green";
          const veh = vehicles.find((v) => v.id === d.vehicleId);
          const cat = DATE_CATS[d.category] ?? DATE_CATS.other;
          return (
            <Card key={d.id} className="!p-3">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface2 text-2xl">{cat.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{d.title}</div>
                  <div className="text-xs text-muted">
                    {formatJalali(date)} {d.repeatYearly && "· 🔁 سالانه"}
                    {!vehicleId && veh && ` · 🚗 ${vehicleTitle(veh)}`}
                    {d.amount ? ` · ${toman(d.amount)}` : ""}
                  </div>
                  {d.notes && <div className="mt-0.5 truncate text-[11px] text-muted">{d.notes}</div>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={tone}>{days < 0 ? `منقضی شده (${relativeDays(date)})` : days === 0 ? "امروز!" : `${fa(days)} روز مانده`}</Badge>
                  <div className="flex items-center gap-1">
                    {!d.repeatYearly && days <= 30 && (
                      <Btn
                        s="sm"
                        v="soft"
                        onClick={() => {
                          updateItem("dates", d.id, { date: addJalaliMonths(d.date > today ? d.date : today, 12) });
                          toast("برای یک سال تمدید شد ✅");
                        }}
                      >
                        تمدید ۱ ساله
                      </Btn>
                    )}
                    <IconBtn name="edit" label="ویرایش" onClick={() => setEdit({ item: d })} />
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
        {items.length === 0 && (
          <Empty
            emoji={vehicleId ? "📅" : "🎉"}
            title="موردی ثبت نشده"
            hint={
              vehicleId
                ? "بیمه، معاینه فنی و اسناد خودرو را ثبت کن تا قبل از سررسید یادآوری شوی."
                : "تولد، سالگرد و مناسبت‌های مهم را ثبت کن تا فراموش نشوند."
            }
            action={
              onOpenTemplates ? (
                <Btn onClick={onOpenTemplates}>✨ باز کردن الگوهای آماده</Btn>
              ) : undefined
            }
          />
        )}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(undefined)} title={edit?.item ? "ویرایش" : vehicleId ? "سند / تاریخ خودرو" : "مناسبت جدید"}>
        {edit && (
          <DateForm
            key={edit.item?.id ?? edit.tpl?.title ?? "new"}
            initial={edit.item}
            tpl={edit.tpl}
            vehicleId={vehicleId}
            onClose={() => setEdit(undefined)}
          />
        )}
      </Modal>
    </div>
  );
}

export default function DatesPage() {
  return (
    <div>
      <PageHeader title="مناسبت‌ها و تاریخ‌ها" sub="تولد، سالگرد و مناسبت‌های مهم؛ با یادآوری قبل از سررسید" />
      <DatesList />
    </div>
  );
}
