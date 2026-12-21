"use client";
import { useEditor } from "../editor-context";
import { useMemo, useState } from "react";
import { addItem, dateDaysLeft, removeItem, updateItem, useData, type DateCategory, type ImportantDate } from "@/lib/store";
import { getGarageDateTemplates, getOccasionTemplates, type DateTemplateEntry } from "@/lib/areas";
import { isLicenseTitle, licenseValidityYears, LEGACY_LICENSE_VALIDITY_YEARS, NEW_LICENSE_VALIDITY_YEARS } from "@/lib/date-rules";
import { addJalaliMonths, fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, PageHeader, PhotoField, confirmDelete, inputCls, toast, toman } from "../ui";
import { DetailsSummary, ItemDetailsSheet, LegacyExtraFields, UnifiedTemplateFields, type DetailExtraRow, type GroupExtra } from "../ItemFields";
import {
  G_DATES,
  G_EXTRA,
  G_MAIN,
  G_MONEY,
  cleanDetails,
  extraLegacyToMap,
  getTemplateMeta,
  hydrateTemplateData,
  validateTemplateDetails,
} from "@/lib/item-fields";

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

const allowedCats = (vehicleId?: string | null) => vehicleId ? CAR_CATS : OCCASION_CATS;

export function DateForm({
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
  const allowed = [...allowedCats(initial?.vehicleId || vehicleId)];
  if (initial?.category && DATE_CATS[initial.category] && !allowed.includes(initial.category)) allowed.push(initial.category);
  const fallback = vehicleId ? allowed[0] : "other";
  const initialCat = initial?.category ?? tpl?.category ?? fallback;
  const initialTitle = initial?.title ?? tpl?.title ?? "";
  const schemaKey = initial?.templateTitle ?? tpl?.title ?? initialTitle;
  const hydrated = useMemo(
    () =>
      hydrateTemplateData(schemaKey, initial?.details, {
        amount: initial?.amount,
        date: initial?.date,
      }),
    // فقط در مقدار اولیهٔ باز شدن فرم
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [f, setF] = useState({
    title: initialTitle,
    date: (initial?.date ?? hydrated.corePatch.date ?? (todayISO() as string)) as string | undefined,
    category: initialCat as DateCategory,
    repeatYearly: isLicenseTitle(initialTitle) ? false : initial?.repeatYearly ?? tpl?.yearly ?? false,
    validityYears: initial?.validityYears ?? tpl?.validityYears ?? (initial && isLicenseTitle(initial.title) ? LEGACY_LICENSE_VALIDITY_YEARS : NEW_LICENSE_VALIDITY_YEARS),
    amount: initial?.amount ?? hydrated.corePatch.amount,
    notes: initial?.notes ?? "",
    vehicleId: initial?.vehicleId ?? vehicleId ?? "",
    photo: initial?.photo,
  });
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const resolvedSchemaTitle = initial?.templateTitle ?? (tpl?.title || (getTemplateMeta(f.title, f.category).matched ? f.title : undefined));
  const meta = getTemplateMeta(resolvedSchemaTitle ?? f.title, f.category);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const license = isLicenseTitle(resolvedSchemaTitle ?? f.title);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const save = () => {
    if (!f.title.trim() || !f.date) return toast("عنوان و تاریخ را وارد کن.");
    const detailsError = validateTemplateDetails(meta.matched ? resolvedSchemaTitle ?? f.title : f.title, details, {
      amount: f.amount,
      date: f.date,
    });
    if (detailsError) return toast(detailsError);
    const data = {
      ...f,
      date: f.date,
      title: f.title.trim(),
      templateTitle: meta.matched ? resolvedSchemaTitle ?? f.title.trim() : undefined,
      vehicleId: meta.showVehicle ? f.vehicleId || null : initial?.vehicleId ?? null,
      repeatYearly: license ? false : meta.showRepeatYearly ? f.repeatYearly : false,
      validityYears: license ? licenseValidityYears(f.validityYears) : undefined,
      amount: meta.showAmount ? f.amount : initial?.amount,
      photo: meta.showPhoto ? f.photo : initial?.photo,
      details: cleanDetails(details, preservedUnknown),
    };
    if (initial) updateItem("dates", initial.id, data);
    else addItem("dates", data);
    toast("ذخیره شد");
    onClose();
  };
  const extraBtn = initial && (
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
  );

  const titleInput = (
    <Field label="عنوان">
      <input data-autofocus required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={vehicleId ? "مثلاً بیمه شخص ثالث" : "مثلاً تولد مریم"} />
    </Field>
  );

  // ریشهٔ مشترک Form تا هنگام تایپ عنوان الگو فوکوس فیلد عنوان نپرد
  return (
    <Form onSubmit={save} extra={extraBtn}>
      {titleInput}
      {meta.matched ? (() => {
    const coreDateNode = (
      <Field label={meta.coreDateLabel} hint={meta.coreDateHint}>
        <DateInput yearRange={f.category === "birthday" ? "birth" : "default"} value={f.date} onChange={(d) => set("date", d)} />
      </Field>
    );
    const coreAmountNode = meta.showAmount ? (
      <Field label={meta.coreAmountLabel}>
        <NumInput value={f.amount} onChange={(n) => set("amount", n)} suffix="تومان" />
      </Field>
    ) : undefined;
    const extras: GroupExtra[] = [];
    if (!meta.fields.some((x) => x.bind === "coreDate")) {
      extras.push({ key: "core:coreDate", group: G_DATES, node: coreDateNode, full: true });
    }
    if (license) {
      extras.push({
        key: "core:validity",
        group: G_DATES,
        node: (
          <Field label="اعتبار گواهینامه" hint="موارد جدید ۵ سال و موارد قدیمی ۱۰ سال">
            <select className={inputCls} value={f.validityYears ?? NEW_LICENSE_VALIDITY_YEARS} onChange={(e) => set("validityYears", Number(e.target.value))}>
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
            <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.repeatYearly} onChange={(e) => set("repeatYearly", e.target.checked)} />
            هر سال تکرار شود
          </label>
        ),
      });
    }
    if (meta.showAmount && coreAmountNode && !meta.fields.some((x) => x.bind === "coreAmount")) {
      extras.push({ key: "core:coreAmount", group: G_MONEY, node: coreAmountNode });
    }
    if (meta.showVehicle && !vehicleId && vehicles.length > 0) {
      extras.push({
        key: "core:vehicle",
        group: G_MAIN,
        node: (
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
        ),
      });
    }
    if (meta.showPhoto) {
      extras.push({
        key: "core:photo",
        group: G_EXTRA,
        full: true,
        node: <PhotoField value={f.photo} onChange={(photo) => set("photo", photo)} />,
      });
    }
    extras.push({
      key: "core:notes",
      group: G_EXTRA,
      full: true,
      node: (
        <Field label="یادداشت">
          <textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="توضیح تکمیلی…" />
        </Field>
      ),
    });

    return (
      <>
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
          coreSlots={{ coreDate: coreDateNode, coreAmount: coreAmountNode }}
          extras={extras}
        />
        <LegacyExtraFields entries={hydrated.extraLegacy} />
      </>
    );
  })() : (
    <>
      <Field label="دسته‌بندی">
        <select className={inputCls} value={f.category} onChange={event => set("category", event.target.value as DateCategory)}>
          {allowed.map(c => <option key={c} value={c}>{DATE_CATS[c].label}</option>)}
        </select>
      </Field>
      <Field label="تاریخ">
        <DateInput yearRange={f.category === "birthday" ? "birth" : "default"} value={f.date} onChange={(d) => set("date", d)} />
      </Field>
      {license ? (
        <Field label="اعتبار گواهینامه" hint="موارد جدید ۵ سال و موارد قدیمی ۱۰ سال">
          <select className={inputCls} value={f.validityYears ?? NEW_LICENSE_VALIDITY_YEARS} onChange={(e) => set("validityYears", Number(e.target.value))}>
            <option value={5}>۵ ساله (جدید)</option>
            <option value={10}>۱۰ ساله (قدیمی)</option>
          </select>
        </Field>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.repeatYearly} onChange={(e) => set("repeatYearly", e.target.checked)} />
          هر سال تکرار شود
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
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
      <PhotoField value={f.photo} onChange={(photo) => set("photo", photo)} />
      <LegacyExtraFields entries={hydrated.extraLegacy} />
    </>
  )}
    </Form>
  );
}

export function DatesList({ vehicleId, onOpenTemplates }: { vehicleId?: string | null; onOpenTemplates?: () => void }) {
  const all = useData("dates");
  const open = useEditor();
  const vehicles = useData("vehicles");
  const [edit, setEdit] = useState<{ item?: ImportantDate; tpl?: Tpl } | undefined>();
  const [inspect, setInspect] = useState<ImportantDate | undefined>();
  const [tplOpen, setTplOpen] = useState(false);
  const [pickQuery, setPickQuery] = useState("");
  const today = todayISO();
  const items = useMemo(() => {
    const src = all.filter((d) => (vehicleId ? d.vehicleId === vehicleId : !d.vehicleId && OCCASION_CATS.includes(d.category)));
    return src.map((d) => ({ d, ...dateDaysLeft(d, today) })).sort((a, b) => a.days - b.days);
  }, [all, vehicleId, today]);
  const tpls = vehicleId ? CAR_TPL : OCCASION_TPL;
  const availableTpls = tpls.filter((t) => !all.some((d) => d.title === t.title && (!vehicleId || d.vehicleId === vehicleId)));
  const shownTpls = availableTpls.filter((t) => t.title.toLowerCase().includes(pickQuery.trim().toLowerCase()));
  const openPicker = () => {
    if (onOpenTemplates) onOpenTemplates();
    else setTplOpen(true);
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Btn onClick={openPicker}>
          <Icon name="plus" className="h-4 w-4" /> افزودن
        </Btn>
        <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">
          یکی از موارد را انتخاب کن یا از «افزودن» مورد دلخواهت را دستی ثبت کن.
        </span>
      </div>
      <div className="space-y-2">
        {items.map(({ d, days, date }) => {
          const tone = days < 0 ? "red" : days <= 7 ? "red" : days <= 30 ? "amber" : "green";
          const veh = vehicles.find((v) => v.id === d.vehicleId);
          const cat = DATE_CATS[d.category] ?? DATE_CATS.other;
          const license = isLicenseTitle(d.templateTitle ?? d.title);
          const yearly = d.repeatYearly && !license;
          const renewalYears = license ? licenseValidityYears(d.validityYears, LEGACY_LICENSE_VALIDITY_YEARS) : 1;
          return (
            <Card key={d.id} className="!p-3">
              <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                {d.photo ? <img src={d.photo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface2 text-2xl">{cat.emoji}</div>}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspect(d)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setInspect(d);
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  <div className="truncate text-sm font-bold">{d.title}</div>
                  <div className="text-xs text-muted">
                    {formatJalali(date)} {yearly && "· 🔁 سالانه"}{license ? ` · اعتبار ${fa(renewalYears)} ساله` : ""}
                    {!vehicleId && veh && ` · 🚗 ${vehicleTitle(veh)}`}
                    {d.amount ? ` · ${toman(d.amount)}` : ""}
                  </div>
                  {d.notes && <div className="mt-0.5 truncate text-[11px] text-muted">{d.notes}</div>}
                  <DetailsSummary title={d.templateTitle ?? d.title} details={d.details} max={3} />
                </div>
                <div className="flex w-full flex-wrap items-center justify-between gap-1 sm:w-auto sm:flex-col sm:items-end">
                  <Badge tone={tone}>{days < 0 ? `منقضی شده (${relativeDays(date)})` : days === 0 ? "امروز!" : `${fa(days)} روز مانده`}</Badge>
                  <div className="flex items-center gap-1">
                    {!yearly && !d.cardId && !d.documentId && days <= 30 && (
                      <Btn
                        s="sm"
                        v="soft"
                        onClick={() => {
                          const months = renewalYears * 12;
                          updateItem("dates", d.id, {
                            date: addJalaliMonths(d.date > today ? d.date : today, months),
                            ...(license ? { repeatYearly: false, validityYears: renewalYears } : {}),
                          });
                          toast(license ? `برای ${fa(renewalYears)} سال تمدید شد ✅` : "برای یک سال تمدید شد ✅");
                        }}
                      >
                        {license ? `تمدید ${fa(renewalYears)} ساله` : "تمدید ۱ ساله"}
                      </Btn>
                    )}
                    <IconBtn name="edit" label={`ویرایش ${d.title}`} onClick={() => open({ type: "dates", id: d.id })} />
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
            action={<Btn onClick={openPicker}><Icon name="plus" className="h-4 w-4" /> افزودن</Btn>}
          />
        )}
      </div>
      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="افزودن تاریخ / مناسبت">
        <div className="space-y-2">
          <p className="text-xs leading-5 text-muted">یکی از موارد را انتخاب کن تا جزئیات و عکس آن را در فرم بعدی تنظیم کنی.</p>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={pickQuery}
              onChange={(e) => setPickQuery(e.target.value)}
              placeholder="جستجوی مورد…"
              aria-label="جستجوی مورد"
              className={`${inputCls} !pr-10`}
            />
          </div>
          {shownTpls.map((t) => (
            <button
              key={t.title}
              type="button"
              onClick={() => {
                setTplOpen(false);
                setEdit({ tpl: t });
              }}
              className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface2/40 px-3 py-2 text-right text-sm transition hover:border-brand"
            >
              <span>{DATE_CATS[t.category].emoji}</span>
              <span className="flex-1">{t.title}</span>
              <Icon name="plus" className="h-4 w-4 text-brand" />
            </button>
          ))}
          {shownTpls.length === 0 && (
            <p className="text-xs text-muted">{availableTpls.length === 0 ? "همهٔ موارد در دسترس قبلاً اضافه شده‌اند." : "موردی پیدا نشد."}</p>
          )}
          <button
            type="button"
            onClick={() => {
              setTplOpen(false);
              setEdit({});
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs font-semibold text-brand transition hover:border-brand"
          >
            <Icon name="plus" className="h-4 w-4" /> ثبت دستی مورد
          </button>
        </div>
      </Modal>
      <Modal open={!!inspect} onClose={() => setInspect(undefined)} title={inspect ? `جزئیات: ${inspect.title}` : ""}>
        {inspect && (() => {
          const m = getTemplateMeta(inspect.templateTitle ?? inspect.title, inspect.category);
          const rows: DetailExtraRow[] = [
            { key: "core-date", group: G_DATES, label: m.coreDateLabel, value: formatJalali(inspect.date) },
            ...(inspect.amount ? [{ key: "core-amount", group: G_MONEY, label: m.coreAmountLabel, value: toman(inspect.amount) }] : []),
          ];
          return (
            <ItemDetailsSheet
              title={inspect.templateTitle ?? inspect.title}
              subtitle={inspect.title !== (inspect.templateTitle ?? inspect.title) ? inspect.title : undefined}
              details={inspect.details}
              coreRows={rows}
              photo={inspect.photo}
              notes={inspect.notes}
              onEdit={() => {
                const target = inspect;
                setInspect(undefined);
                open({ type: "dates", id: target.id });
              }}
            />
          );
        })()}
      </Modal>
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
