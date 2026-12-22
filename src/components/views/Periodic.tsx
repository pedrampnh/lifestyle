"use client";
import { useMemo, useState } from "react";
import { addItem, periodicInfo, removeItem, updateItem, useData, type Periodic, type Vehicle } from "@/lib/store";
import { getGeneralPeriodicTemplates, getVehiclePeriodicTemplates, matchesTemplateTitle, type PeriodicTemplateEntry } from "@/lib/areas";
import { fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, Modal, NumInput, PageHeader, Progress, confirmDelete, inputCls, money, toast } from "../ui";
import { DetailsSummary, LegacyExtraFields, UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
import {
  G_DATES,
  G_EXTRA,
  cleanDetails,
  extraLegacyToMap,
  getTemplateMeta,
  hydrateTemplateData,
  validateTemplateDetails,
} from "@/lib/item-fields";

export const VEHICLE_TPL: PeriodicTemplateEntry[] = getVehiclePeriodicTemplates();
export const GENERAL_TPL: PeriodicTemplateEntry[] = getGeneralPeriodicTemplates();

const toneOf = { overdue: "red", soon: "amber", ok: "green", unknown: "gray" } as const;
const labelOf = { overdue: "موعد گذشته", soon: "نزدیک موعد", ok: "در موعد", unknown: "نامشخص" } as const;

function DoneForm({ p, vehicle, onClose }: { p: Periodic; vehicle?: Vehicle; onClose: () => void }) {
  const [date, setDate] = useState<string | undefined>(todayISO());
  const [km, setKm] = useState<number | undefined>(vehicle?.odometer);
  const [cost, setCost] = useState<number | undefined>();
  const [place, setPlace] = useState("");
  const [note, setNote] = useState("");
  const [toMoney, setToMoney] = useState(true);
  return (
    <Form
      submitLabel="ثبت انجام سرویس"
      onSubmit={() => {
        const d = date ?? todayISO();
        if (d > todayISO()) return toast("تاریخ سرویس انجام‌شده نمی‌تواند در آینده باشد.");
        if (p.lastDate && d < p.lastDate) return toast("تاریخ واردشده قبل از آخرین سرویس است.");
        if (vehicle && p.intervalKm && km === undefined) return toast("کارکرد خودرو را در زمان سرویس مشخص کن.");
        if (km !== undefined && p.lastKm !== undefined && km < p.lastKm) return toast("کارکرد از سرویس قبلی کمتر است.");
        updateItem("periodic", p.id, { lastDate: d, lastKm: vehicle ? km : p.lastKm });
        if (vehicle) {
          const logId = addItem("logs", { vehicleId: vehicle.id, kind: "service", title: p.title, templateTitle: p.templateTitle, emoji: p.emoji, date: d, km, cost, place: place || undefined, notes: note || undefined });
          if (cost && toMoney) {
            const txnId = addItem("txns", { type: "expense", amount: cost, category: "خودرو", date: d, note: p.title });
            updateItem("logs", logId, { txnId });
          }
          if (km && km > vehicle.odometer) updateItem("vehicles", vehicle.id, { odometer: km });
        } else if (cost && toMoney) {
          addItem("txns", { type: "expense", amount: cost, category: "سلامت و خانه", date: d, note: p.title });
        }
        toast("سرویس ثبت شد ✅");
        onClose();
      }}
    >
      <Field label="تاریخ انجام">
        <DateInput value={date} onChange={setDate} />
      </Field>
      {vehicle && (
        <Field label="کارکرد خودرو در زمان سرویس">
          <NumInput value={km} onChange={setKm} suffix="کیلومتر" money={false} />
        </Field>
      )}
      <Field label="هزینه (اختیاری)">
        <NumInput value={cost} onChange={setCost} suffix="تومان" />
      </Field>
      {vehicle && (
        <Field label="محل / تعمیرگاه">
          <input className={inputCls} value={place} onChange={(e) => setPlace(e.target.value)} />
        </Field>
      )}
      <Field label="یادداشت">
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {!!cost && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={toMoney} onChange={(e) => setToMoney(e.target.checked)} />
          هزینه در بخش مالی هم ثبت شود
        </label>
      )}
    </Form>
  );
}

export function PeriodicForm({ initial, vehicleId, onClose }: { initial?: Periodic; vehicleId: string | null; onClose: () => void }) {
  const [f, setF] = useState({
    title: initial?.title ?? "",
    emoji: initial?.emoji ?? (vehicleId ? "🔧" : "🔁"),
    intervalKm: initial?.intervalKm,
    intervalDays: initial?.intervalDays,
    lastDate: initial?.lastDate ?? (todayISO() as string | undefined),
    lastKm: initial?.lastKm,
    notes: initial?.notes ?? "",
  });
  const vehicles = useData("vehicles");
  const v = vehicles.find((x) => x.id === vehicleId);
  const schemaKey = initial?.templateTitle ?? initial?.title;
  const hydrated = useMemo(
    () => hydrateTemplateData(schemaKey, initial?.details),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const resolvedSchemaTitle = initial?.templateTitle ?? (getTemplateMeta(f.title).matched ? f.title : undefined);
  const meta = getTemplateMeta(resolvedSchemaTitle ?? f.title);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const set = <K extends keyof typeof f>(k: K, val: (typeof f)[K]) => setF((s) => ({ ...s, [k]: val }));
  const save = () => {
    if (!f.title.trim()) return toast("عنوان را وارد کن.");
    if (!f.intervalDays && !f.intervalKm) return toast("حداقل یکی از دوره‌ها (روز یا کیلومتر) را وارد کنید");
    if (f.lastDate && f.lastDate > todayISO()) return toast("تاریخ آخرین سرویس نمی‌تواند در آینده باشد.");
    if (v && f.lastKm !== undefined && f.lastKm > v.odometer) return toast("کارکرد آخرین سرویس بیشتر از کارکرد فعلی است. ابتدا کارکرد خودرو را تغییر بده.");
    const detailsError = validateTemplateDetails(resolvedSchemaTitle ?? f.title, details);
    if (detailsError) return toast(detailsError);
    const data = {
      ...f,
      title: f.title.trim(),
      templateTitle: meta.matched ? resolvedSchemaTitle ?? f.title.trim() : undefined,
      vehicleId,
      lastKm: vehicleId ? (f.lastKm ?? v?.odometer) : undefined,
      details: cleanDetails(details, preservedUnknown),
    };
    if (initial) updateItem("periodic", initial.id, data);
    else addItem("periodic", data);
    toast("اطلاعات دوره ذخیره شد.");
    onClose();
  };
  const extraBtn = initial && (
    <Btn
      v="danger"
      onClick={() => {
        if (confirmDelete()) {
          removeItem("periodic", initial.id);
          onClose();
        }
      }}
    >
      حذف
    </Btn>
  );

  // حالت الگو: فرم یکپارچه فقط از فیلدهای همان الگو + اسلات‌های دوره/تاریخ در گروه «تاریخ‌ها و یادآوری»
  if (meta.matched) {
    const extras: GroupExtra[] = [
      {
        key: "core:intervalDays",
        group: G_DATES,
        node: (
          <Field label={meta.coreIntervalDaysLabel}>
            <NumInput value={f.intervalDays} onChange={(n) => set("intervalDays", n)} suffix="روز" money={false} />
          </Field>
        ),
      },
      {
        key: "core:lastDate",
        group: G_DATES,
        full: !vehicleId,
        node: (
          <Field label={meta.coreLastDateLabel}>
            <DateInput value={f.lastDate} onChange={(d) => set("lastDate", d)} clearable />
          </Field>
        ),
      },
      ...(vehicleId
        ? [
            {
              key: "core:intervalKm",
              group: G_DATES,
              node: (
                <Field label="هر چند کیلومتر؟">
                  <NumInput value={f.intervalKm} onChange={(n) => set("intervalKm", n)} suffix="km" />
                </Field>
              ),
            },
            {
              key: "core:lastKm",
              group: G_DATES,
              node: (
                <Field label="کارکرد در آخرین سرویس" hint={v ? `کارکرد فعلی خودرو: ${money(v.odometer)} km` : undefined}>
                  <NumInput value={f.lastKm} onChange={(n) => set("lastKm", n)} suffix="km" />
                </Field>
              ),
            },
          ]
        : []),
      {
        key: "core:notes",
        group: G_EXTRA,
        full: true,
        node: (
          <Field label="یادداشت">
            <textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="توضیح تکمیلی…" />
          </Field>
        ),
      },
    ];
    return (
      <Form onSubmit={save} extra={extraBtn}>
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={f.emoji} maxLength={4} onChange={(e) => set("emoji", e.target.value)} />
          </Field>
          <Field label="عنوان">
            <input className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} required />
          </Field>
        </div>
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, val) => setDetails((d) => ({ ...d, [k]: val }))}
          extras={extras}
        />
        <LegacyExtraFields entries={hydrated.extraLegacy} />
      </Form>
    );
  }

  // حالت سفارشی: همان فرم عمومی قبلی بدون تغییر
  return (
    <Form onSubmit={save} extra={extraBtn}>
      <div className="grid grid-cols-[64px_1fr] gap-3">
        <Field label="نماد">
          <input className={`${inputCls} text-center text-lg`} value={f.emoji} maxLength={4} onChange={(e) => set("emoji", e.target.value)} />
        </Field>
        <Field label="عنوان">
          <input className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} required />
        </Field>
      </div>
      <div className={`grid gap-3 ${vehicleId ? "grid-cols-2" : ""}`}>
        <Field label="هر چند روز؟">
          <NumInput value={f.intervalDays} onChange={(n) => set("intervalDays", n)} suffix="روز" money={false} />
        </Field>
        {vehicleId && (
          <Field label="هر چند کیلومتر؟">
            <NumInput value={f.intervalKm} onChange={(n) => set("intervalKm", n)} suffix="km" />
          </Field>
        )}
      </div>
      <Field label="آخرین بار انجام شده">
        <DateInput value={f.lastDate} onChange={(d) => set("lastDate", d)} clearable />
      </Field>
      {vehicleId && (
        <Field label="کارکرد در آخرین سرویس" hint={v ? `کارکرد فعلی خودرو: ${money(v.odometer)} km` : undefined}>
          <NumInput value={f.lastKm} onChange={(n) => set("lastKm", n)} suffix="km" />
        </Field>
      )}
      <Field label="یادداشت">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <LegacyExtraFields entries={hydrated.extraLegacy} />
    </Form>
  );
}

function TemplatePicker({ vehicleId, existing, onClose, onManual }: { vehicleId: string | null; existing: string[]; onClose: () => void; onManual?: () => void }) {
  const tpl = vehicleId ? VEHICLE_TPL : GENERAL_TPL;
  const [sel, setSel] = useState<string[]>([]);
  const vehicles = useData("vehicles");
  const v = vehicles.find((x) => x.id === vehicleId);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">موارد موردنظر را انتخاب کن؛ بعداً می‌توانی دوره و آخرین تاریخ را ویرایش کنی.</p>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {tpl.map((t) => {
          const has = existing.some((title) => matchesTemplateTitle(t, title));
          const on = sel.includes(t.title);
          return (
            <button
              key={t.title}
              disabled={has}
              onClick={() => setSel((s) => (on ? s.filter((x) => x !== t.title) : [...s, t.title]))}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-right text-sm transition ${on ? "border-brand bg-brand-soft" : "border-line"} ${has ? "opacity-40" : ""}`}
            >
              <span className="text-lg">{t.emoji}</span>
              <span className="flex-1">
                {t.title}
                <span className="block text-[11px] text-muted">
                  {t.km ? `هر ${fa(t.km.toLocaleString("en-US"))} km` : ""}
                  {t.km && t.days ? " یا " : ""}
                  {t.days ? `هر ${fa(t.days)} روز` : ""}
                </span>
              </span>
              {has ? <Badge tone="green">افزوده شده</Badge> : on && <Icon name="check" className="h-4 w-4 text-brand" />}
            </button>
          );
        })}
      </div>
      <Btn
        className="w-full"
        disabled={!sel.length}
        onClick={() => {
          const chosen = tpl.filter((t) => sel.includes(t.title) && !existing.some((title) => matchesTemplateTitle(t, title)));
          chosen.forEach((t) =>
            addItem("periodic", { vehicleId, title: t.title, templateTitle: t.title, emoji: t.emoji, intervalKm: vehicleId ? t.km : undefined, intervalDays: t.days ?? (vehicleId ? undefined : 365), lastDate: todayISO(), lastKm: v?.odometer }),
          );
          toast(`${fa(chosen.length)} مورد اضافه شد`);
          onClose();
        }}
      >
        افزودن {sel.length ? `(${fa(sel.length)})` : ""}
      </Btn>
      {onManual && (
        <button
          type="button"
          onClick={onManual}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs font-semibold text-brand transition hover:border-brand"
        >
          <Icon name="plus" className="h-4 w-4" /> ثبت دستی مورد
        </button>
      )}
    </div>
  );
}

export function PeriodicList({ vehicleId, onOpenTemplates }: { vehicleId: string | null; onOpenTemplates?: () => void }) {
  const all = useData("periodic");
  const vehicles = useData("vehicles");
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const [edit, setEdit] = useState<Periodic | null | undefined>(undefined);
  const [done, setDone] = useState<Periodic | null>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const today = todayISO();
  const items = useMemo(() => {
    const rank = { overdue: 0, soon: 1, ok: 2, unknown: 3 };
    return all
      .filter((p) => (vehicleId ? p.vehicleId === vehicleId : !p.vehicleId))
      .map((p) => ({ p, info: periodicInfo(p, vehicle, today) }))
      .sort((a, b) => rank[a.info.status] - rank[b.info.status] || b.info.pct - a.info.pct);
  }, [all, vehicleId, vehicle, today]);
  const openTemplates = () => {
    if (onOpenTemplates) onOpenTemplates();
    else setTplOpen(true);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Btn onClick={openTemplates}>
          <Icon name="plus" className="h-4 w-4" /> افزودن
        </Btn>
        <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">
          یکی از سرویس‌ها را انتخاب کن یا از «افزودن» مورد دلخواهت را دستی ثبت کن.
        </span>
      </div>
      <div className="space-y-2.5">
        {items.map(({ p, info }) => {
          const tone = toneOf[info.status];
          return (
            <Card key={p.id}>
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface2 text-2xl">{p.emoji || "🔁"}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate font-bold">{p.title}</div>
                    <Badge tone={tone}>{labelOf[info.status]}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {info.dueDate && (
                      <span>
                        موعد: {formatJalali(info.dueDate, { short: true })} ({relativeDays(info.dueDate)})
                      </span>
                    )}
                    {info.dueDate && info.dueKm !== undefined && " · "}
                    {info.dueKm !== undefined && (
                      <span>
                        در {money(info.dueKm)} km ({info.kmLeft! >= 0 ? `${money(info.kmLeft)} km مانده` : `${money(-info.kmLeft!)} km گذشته`})
                      </span>
                    )}
                  </div>
                  {info.status !== "unknown" && (
                    <div className="mt-2">
                      <Progress pct={info.pct} tone={tone === "gray" ? "brand" : tone} />
                    </div>
                  )}
                  <div className="mt-1.5 text-[11px] text-muted">
                    آخرین بار: {formatJalali(p.lastDate, { short: true })}
                    {p.lastKm !== undefined && vehicleId ? ` · ${money(p.lastKm)} km` : ""}
                    {" · "}
                    دوره: {p.intervalDays ? `${fa(p.intervalDays)} روز` : ""}
                    {p.intervalDays && p.intervalKm ? " / " : ""}
                    {p.intervalKm ? `${money(p.intervalKm)} km` : ""}
                  </div>
                  <DetailsSummary title={p.templateTitle ?? p.title} details={p.details} max={3} />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Btn s="sm" onClick={() => setDone(p)}>
                  <Icon name="check" className="h-4 w-4" /> انجام شد
                </Btn>
                <Btn s="sm" v="ghost" onClick={() => setEdit(p)}>
                  <Icon name="edit" className="h-4 w-4" /> ویرایش
                </Btn>
              </div>
            </Card>
          );
        })}
        {items.length === 0 && (
          <Empty
            icon="repeat"
            title="هنوز موردی ثبت نشده"
            hint="یکی از سرویس‌ها را انتخاب کن یا مورد دلخواهت را ثبت کن."
          />
        )}
      </div>
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش" : "ثبت دستی مورد"}>
        {edit !== undefined && <PeriodicForm key={edit?.id ?? "new"} initial={edit ?? undefined} vehicleId={vehicleId} onClose={() => setEdit(undefined)} />}
      </Modal>
      <Modal open={!!done} onClose={() => setDone(null)} title={done ? `انجام: ${done.title}` : ""}>
        {done && <DoneForm p={done} vehicle={vehicle} onClose={() => setDone(null)} />}
      </Modal>
      {!onOpenTemplates && (
        <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="افزودن سرویس">
          {tplOpen && <TemplatePicker vehicleId={vehicleId} existing={items.map(({ p }) => p.templateTitle ?? p.title)} onClose={() => setTplOpen(false)} onManual={() => { setTplOpen(false); setEdit(null); }} />}
        </Modal>
      )}
    </div>
  );
}

export default function PeriodicPage() {
  return (
    <div>
      <PageHeader title="سرویس‌های دوره‌ای" sub="کارهایی که هر چند وقت یک‌بار باید تکرار شوند؛ مثل سرویس کولر، چکاپ و تعویض فیلتر" />
      <PeriodicList vehicleId={null} />
    </div>
  );
}
