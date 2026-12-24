"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { addItem, dateDaysLeft, periodicInfo, removeItem, updateItem, useData, type LogEntry, type Vehicle } from "@/lib/store";
import { findArea, templateTabLabel, GARAGE_OTHER_TEMPLATES, matchesTemplateTitle } from "@/lib/areas";
import { fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { BRANDS, COLORS, FUELS, MODEL_SUGGESTIONS, OTHER, vehicleTitle } from "@/lib/vehicles";
import { PHOTO_FAILED_MESSAGE, useGenerating } from "@/lib/garage-image";
import { cancelCarPhotoJobs, ensureCarCutout, generateCarPhoto, isCutout, originalPhoto, saveOwnCarPhoto, studioPhotoUrl, studioSlugFor } from "@/lib/car-studio";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, PageHeader, Stat, Tabs, confirmDelete, inputCls, money, toast, toman } from "../ui";
import { PeriodicList } from "./Periodic";
import { DatesList } from "./Dates";
import { GarageHero } from "./GarageHero";
import { isValidVin, toLatinDigits } from "@/lib/validators";
import { DetailsSummary, LegacyExtraFields, UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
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

const KIND_EMOJI = { service: "🛠️", repair: "🔩", other: "📝" } as const;

/* دسته‌های «سایر» گاراژ: هر ثبت با تب ذخیره‌شده یا عنوان الگو در دستهٔ خودش می‌نشیند */
export const GARAGE_OTHER_TABS = ["garage-care", "garage-gear", "garage-legal"];
function otherTabOf(log: LogEntry & { areaTab?: string }) {
  if (log.areaTab && GARAGE_OTHER_TABS.includes(log.areaTab)) return log.areaTab;
  const match = GARAGE_OTHER_TEMPLATES.find((t) => matchesTemplateTitle(t, log.templateTitle ?? log.title));
  return `garage-${match?.group ?? "legal"}`;
}

/* بعد از ثبت خودرو یا تغییر سازنده/مدل/رنگ، عکس تازه ساخته و از پس‌زمینه جدا می‌شود */
async function autoPhoto(id: string, v: { name: string; brand?: string; brandEn?: string; model?: string; color?: string; year?: string }) {
  try {
    const result = await generateCarPhoto(id, v);
    if (result.cancelled || !result.cut) return;
    if (!result.warning) return; // قالب استودیویی سریع است و پیام تکراری لازم ندارد
  } catch (error) {
    toast(error instanceof Error ? error.message : PHOTO_FAILED_MESSAGE);
  }
}

export function VehicleForm({ initial, onClose, onCreated }: { initial?: Vehicle; onClose: () => void; onCreated?: (id: string) => void }) {
  const knownBrand = BRANDS.some((b) => b.fa === initial?.brand);
  const knownColor = COLORS.some((c) => c.fa === initial?.color);
  const generatedName = [initial?.brand, initial?.model].filter(Boolean).join(" ");
  const customName = initial?.name && initial.name !== generatedName ? initial.name : "";
  const [f, setF] = useState({
    brand: initial ? (knownBrand ? (initial.brand ?? "") : initial.brand ? OTHER : "") : "",
    brandCustom: initial && !knownBrand ? (initial.brandEn ?? initial.brand ?? "") : "",
    model: initial?.model ?? "",
    name: customName,
    color: initial?.color ? (knownColor ? initial.color : OTHER) : "",
    colorCustom: initial?.color && !knownColor ? initial.color : "",
    plate: initial?.plate ?? "",
    vin: initial?.vin ?? "",
    year: initial?.year ?? "",
    fuel: initial?.fuel ?? "بنزین",
    odometer: initial?.odometer as number | undefined,
    notes: initial?.notes ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const modelSuggestions = f.brand && f.brand !== OTHER ? (MODEL_SUGGESTIONS[f.brand] ?? []) : [];
  const [modelOther, setModelOther] = useState(!!f.model && !modelSuggestions.includes(f.model));

  return (
    <Form
      onSubmit={() => {
        const brandFa = f.brand === OTHER ? f.brandCustom.trim() : f.brand;
        const brandEn = f.brand === OTHER ? f.brandCustom.trim() : (BRANDS.find((b) => b.fa === f.brand)?.en ?? "");
        const colorLabel = f.color === OTHER ? f.colorCustom.trim() : f.color;
        const model = f.model.trim();
        const name = f.name.trim() || [brandFa, model].filter(Boolean).join(" ");
        if (!name) return toast("حداقل سازنده یا نام خودرو را وارد کن");
        if (f.vin.trim() && f.vin !== initial?.vin && !isValidVin(f.vin)) return toast("شماره شاسی معتبر نیست. باید ۱۷ حرف یا رقم باشد.");
        const data = {
          name,
          brand: brandFa || undefined,
          brandEn: brandEn || undefined,
          model: model || undefined,
          color: colorLabel || undefined,
          plate: f.plate.trim(),
          vin: f.vin.trim().toUpperCase() || undefined,
          year: f.year,
          fuel: f.fuel,
          odometer: f.odometer ?? 0,
          notes: f.notes,
        };
        let id: string;
        if (initial) {
          updateItem("vehicles", initial.id, data);
          id = initial.id;
        } else {
          id = addItem("vehicles", data);
          onCreated?.(id);
        }
        onClose();
        toast("خودرو ذخیره شد.");
        const looksChanged = !initial || initial.brand !== data.brand || initial.model !== data.model || initial.color !== data.color || initial.year !== data.year;
        // عکسی که خود کاربر گذاشته با تغییر مشخصات جایگزین نمی‌شود
        if (looksChanged && initial?.photoProvider !== "manual" && (data.brandEn || data.model)) void autoPhoto(id, data);
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete("با حذف خودرو، تمام سرویس‌ها، تاریخچه و اسناد آن هم پاک می‌شود. ادامه می‌دهید؟")) {
                cancelCarPhotoJobs(initial.id);
                removeItem("vehicles", initial.id);
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >

      <div className="grid grid-cols-2 gap-3">
        <Field label="سازنده">
          <select
            className={inputCls}
            value={f.brand}
            onChange={(e) => {
              set("brand", e.target.value);
              set("model", "");
              setModelOther(false);
            }}
          >
            <option value="">— انتخاب —</option>
            {BRANDS.map((b) => (
              <option key={b.fa} value={b.fa}>
                {b.fa}
              </option>
            ))}
            <option value={OTHER}>سایر (تایپ کنید)</option>
          </select>
        </Field>
        <Field label="مدل">
          <select
            className={inputCls}
            value={modelOther ? OTHER : f.model}
            disabled={!f.brand}
            onChange={(e) => {
              if (e.target.value === OTHER) {
                setModelOther(true);
                set("model", "");
              } else {
                setModelOther(false);
                set("model", e.target.value);
              }
            }}
          >
            <option value="">{f.brand ? "— انتخاب مدل —" : "اول سازنده را انتخاب کن"}</option>
            {modelSuggestions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
            {f.brand ? <option value={OTHER}>سایر (تایپ کنید)</option> : null}
          </select>
          {modelOther && <input className={`${inputCls} mt-2`} value={f.model} onChange={(e) => set("model", e.target.value)} placeholder="مثلاً Saina S" autoComplete="off" />}
        </Field>
      </div>

      {f.brand === OTHER && (
        <Field label="نام سازنده" hint="فارسی یا انگلیسی بنویس؛ برنامه خودش به انگلیسی تبدیلش می‌کند (مثلاً سایپا یا Chery)">
          <input className={inputCls} value={f.brandCustom} onChange={(e) => set("brandCustom", e.target.value)} />
        </Field>
      )}

      <Field label="نام دلخواه (اختیاری)" hint="اگر خالی بماند، از سازنده و مدل ساخته می‌شود">
        <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="مثلاً ماشین بابا" />
      </Field>

      <Field label="رنگ">
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map((c) => (
            <button
              type="button"
              key={c.fa}
              onClick={() => set("color", c.fa)}
              aria-pressed={f.color === c.fa}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${f.color === c.fa ? "border-brand bg-brand-soft text-brand" : "border-line"}`}
            >
              <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
              {c.fa}
            </button>
          ))}
          <button
            type="button"
            onClick={() => set("color", OTHER)}
            aria-pressed={f.color === OTHER}
            className={`rounded-full border px-2.5 py-1 text-xs transition ${f.color === OTHER ? "border-brand bg-brand-soft text-brand" : "border-line"}`}
          >
            سایر
          </button>
        </div>
        {f.color === OTHER && <input className={`${inputCls} mt-2`} value={f.colorCustom} onChange={(e) => set("colorCustom", e.target.value)} placeholder="مثلاً سبز زیتونی" />}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="سال ساخت">
          <input className={inputCls} value={f.year} onChange={(e) => set("year", e.target.value)} placeholder="۱۴۰۰" inputMode="numeric" />
        </Field>
        <Field label="پلاک">
          <input className={inputCls} value={f.plate} onChange={(e) => set("plate", e.target.value)} placeholder="۱۲ ب ۳۴۵ - ایران ۶۷" />
        </Field>
        <Field label="سوخت">
          <select className={inputCls} value={f.fuel} onChange={(e) => set("fuel", e.target.value)}>
            {FUELS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="کارکرد فعلی">
          <NumInput value={f.odometer} onChange={(n) => set("odometer", n)} suffix="km" />
        </Field>
      </div>
      <Field label="شماره شاسی / VIN (اختیاری)" hint="۱۷ کاراکتر انگلیسی/عدد، بدون I، O و Q">
        <input className={`${inputCls} text-left font-mono`} dir="ltr" inputMode="text" maxLength={17} value={f.vin} onChange={(e) => set("vin", toLatinDigits(e.target.value).toUpperCase())} placeholder="مثلاً VF1XXXXXXXXXXXXXX" />
      </Field>
      <Field label="یادداشت">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="بیمه‌نامه، نمایندگی، توضیح…" />
      </Field>
      <p className="text-xs leading-5 text-muted">عکس خودرو از زاویهٔ ثابت استودیو همراه با نشان واقعی کارخانه نمایش داده می‌شود و پس‌زمینه ندارد.</p>
    </Form>
  );
}

/* مدیریت عکس خودرو: ساخت با هوش مصنوعی، آپلود عکس خود کاربر یا حذف */
function PhotoManager({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [showOriginal, setShowOriginal] = useState(false);
  const original = originalPhoto(vehicle);
  const current = isCutout(vehicle) ? vehicle.photoUrl : undefined;
  const preview = showOriginal || !current ? original : current;
  const fileRef = useRef<HTMLInputElement>(null);
  const generatingNow = useGenerating(vehicle.id);
  const working = busy || generatingNow;

  const run = async (text: string, task: () => ReturnType<typeof saveOwnCarPhoto>) => {
    setBusy(true);
    setMessage(text);
    try {
      const result = await task();
      if (result.cancelled) return;
      if (!result.cut) return setMessage(result.warning ?? "عکس آماده نشد.");
      toast(result.warning ?? "عکس خودرو آماده شد.");
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : PHOTO_FAILED_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  const generate = () => run("در حال آماده‌سازی عکس استودیویی خودرو…", () => generateCarPhoto(vehicle.id, vehicle));

  const saveUrl = () => {
    const v = url.trim();
    if (!/^https?:\/\//.test(v)) return toast("آدرس باید با http:// یا https:// شروع شود");
    void run("در حال جدا کردن خودرو از پس‌زمینه…", () => saveOwnCarPhoto(vehicle.id, v));
  };

  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("فقط فایل تصویر انتخاب کن");
    await run("در حال جدا کردن خودرو از پس‌زمینه…", () => saveOwnCarPhoto(vehicle.id, file));
    if (fileRef.current) fileRef.current.value = "";
  };

  const remove = () => {
    if (!confirmDelete("عکس این خودرو حذف شود؟")) return;
    cancelCarPhotoJobs(vehicle.id);
    updateItem("vehicles", vehicle.id, { photoUrl: undefined, photoOriginal: undefined, photoSource: undefined, photoQuery: undefined, photoProvider: undefined });
    toast("عکس حذف شد");
    onClose();
  };

  return (
    <div className="space-y-3 pb-4">
      {preview && (
        <div className="mx-auto aspect-[15/8] w-full">
          <img key={preview === original ? "original" : "cut"} src={preview} alt={vehicleTitle(vehicle)} className="anim-fade h-full w-full object-contain" />
        </div>
      )}
      {current && original && (
        <div className="mx-auto flex w-fit gap-1 rounded-xl bg-surface2 p-1 text-xs font-semibold" role="group" aria-label="مقایسه با عکس اصلی">
          {[false, true].map((raw) => (
            <button type="button" key={String(raw)} aria-pressed={showOriginal === raw} onClick={() => setShowOriginal(raw)}
              className="min-h-9 rounded-lg px-4 text-muted transition-colors aria-pressed:bg-brand-soft aria-pressed:text-brand">
              {raw ? "عکس اصلی" : "بدون پس‌زمینه"}
            </button>
          ))}
        </div>
      )}
      <Btn onClick={generate} disabled={working || (!vehicle.brand && !vehicle.brandEn && !vehicle.model)} className="w-full">
        <Icon name="spark" className="h-4 w-4" />
        {working ? "در حال آماده‌سازی…" : "دریافت عکس استودیویی (همان زاویه)"}
      </Btn>
      <Btn v="soft" onClick={() => fileRef.current?.click()} disabled={busy} className="w-full">
        <Icon name="upload" className="h-4 w-4" /> آپلود عکس خودم
      </Btn>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
      {message && (
        <p role="status" className="text-center text-xs leading-5 text-muted">
          {message}
        </p>
      )}
      <details>
        <summary className="cursor-pointer text-xs text-muted">افزودن از آدرس اینترنتی</summary>
        <div className="mt-2 flex items-center gap-2">
          <input className={`${inputCls} text-left`} dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label="آدرس عکس" />
          <Btn s="sm" v="ghost" onClick={saveUrl} disabled={working}>
            ثبت
          </Btn>
        </div>
      </details>
      <p className="text-xs leading-6 text-muted">مدل‌های کتابخانهٔ استودیو از همان زاویه و با نشان واقعی نشان داده می‌شوند؛ برای مدل‌های دیگر هم عکس واقعی خودرو از پس‌زمینه جدا می‌شود تا لوگوی اصلی حفظ شود.</p>
      {vehicle.photoUrl && (
        <Btn v="danger" s="sm" onClick={remove} className="w-full">
          حذف عکس
        </Btn>
      )}
    </div>
  );
}

export function LogForm({
  vehicle,
  initial,
  prefill,
  onClose,
}: {
  vehicle?: Vehicle | null;
  initial?: LogEntry;
  prefill?: { title: string; kind: LogEntry["kind"]; templateTitle?: string; emoji?: string; vehicleId?: string | null; areaTab?: string };
  onClose: () => void;
}) {
  const vehicles = useData("vehicles");
  const initialKind = initial?.kind ?? prefill?.kind ?? ("repair" as LogEntry["kind"]);
  const initialVehicleId = initial
    ? initial.vehicleId ?? ""
    : prefill?.vehicleId === undefined
      ? vehicle?.id ?? ""
      : prefill.vehicleId ?? "";
  const schemaTitle = initial?.templateTitle ?? prefill?.templateTitle ?? initial?.title ?? prefill?.title ?? "";
  const hydrated = useMemo(
    () =>
      hydrateTemplateData(schemaTitle, initial?.details, {
        cost: initial?.cost,
        place: initial?.place,
        date: initial?.date,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [f, setF] = useState({
    vehicleId: initialVehicleId,
    kind: initialKind,
    title: initial?.title ?? prefill?.title ?? "",
    emoji: initial?.emoji ?? prefill?.emoji ?? (initialKind === "other" ? "📝" : "🔩"),
    templateTitle: initial?.templateTitle ?? prefill?.templateTitle,
    areaTab: (initial as (LogEntry & { areaTab?: string }) | undefined)?.areaTab ?? prefill?.areaTab,
    date: (initial?.date ?? hydrated.corePatch.date ?? todayISO()) as string | undefined,
    km: initial?.km ?? (initialVehicleId ? vehicle?.odometer : undefined),
    cost: initial?.cost ?? hydrated.corePatch.cost,
    place: initial?.place ?? hydrated.corePatch.place ?? "",
    notes: initial?.notes ?? "",
  });
  const [toMoney, setToMoney] = useState(!initial);
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const meta = getTemplateMeta(f.templateTitle || f.title);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const selectedVehicle = vehicles.find((v) => v.id === f.vehicleId) ?? (vehicle?.id === f.vehicleId ? vehicle : null);
  const label = selectedVehicle ? vehicleTitle(selectedVehicle) : "";
  const changeVehicle = (id: string) => {
    const next = vehicles.find((v) => v.id === id);
    setF((previous) => ({ ...previous, vehicleId: id, km: id ? (previous.km ?? next?.odometer) : undefined }));
  };

  const save = () => {
    if (!f.title.trim()) return;
    const detailsError = validateTemplateDetails(f.templateTitle || f.title, details);
    if (detailsError) return toast(detailsError);
    const data = {
      ...f,
      date: f.date ?? todayISO(),
      title: f.title.trim(),
      emoji: f.emoji.trim() || undefined,
      templateTitle: f.templateTitle || undefined,
      vehicleId: f.vehicleId || null,
      km: f.vehicleId ? f.km : undefined,
      details: cleanDetails(details, preservedUnknown),
    };
    if (initial) {
      updateItem("logs", initial.id, data);
      if (initial.txnId) {
        if (f.cost) {
          updateItem("txns", initial.txnId, { amount: f.cost, date: data.date, note: label ? `${label}: ${data.title}` : data.title });
        } else {
          removeItem("txns", initial.txnId);
          updateItem("logs", initial.id, { txnId: undefined });
        }
      }
    } else {
      const logId = addItem("logs", data);
      if (f.cost && toMoney) {
        const txnId = addItem("txns", {
          type: "expense",
          amount: f.cost,
          category: "خودرو",
          date: data.date,
          note: label ? `${label}: ${data.title}` : data.title,
        });
        updateItem("logs", logId, { txnId });
      }
    }
    if (selectedVehicle && f.km && f.km > selectedVehicle.odometer) updateItem("vehicles", selectedVehicle.id, { odometer: f.km });
    toast("ثبت شد");
    onClose();
  };
  const extraBtn = initial && (
    <Btn
      v="danger"
      onClick={() => {
        if (confirmDelete()) {
          if (initial.txnId) removeItem("txns", initial.txnId);
          removeItem("logs", initial.id);
          onClose();
        }
      }}
    >
      حذف
    </Btn>
  );

  if (meta.matched) {
    const corePlaceNode = meta.showPlace ? (
      <Field label={meta.corePlaceLabel}>
        <input className={inputCls} value={f.place} onChange={(e) => set("place", e.target.value)} />
      </Field>
    ) : undefined;
    const coreCostNode = (
      <Field label={meta.coreCostLabel}>
        <NumInput value={f.cost} onChange={(n) => set("cost", n)} suffix="تومان" />
      </Field>
    );
    const extras: GroupExtra[] = [
      {
        key: "core:vehicle",
        group: G_MAIN,
        node: (
          <Field label="خودرو (اختیاری)" hint="می‌توانی فعلاً بدون خودرو ثبت کنی و بعداً آن را متصل کنی.">
            <select className={inputCls} value={f.vehicleId} onChange={(e) => changeVehicle(e.target.value)}>
              <option value="">بدون خودرو</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  <span className="max-w-[10rem] truncate">{vehicleTitle(v)}</span>
                </option>
              ))}
            </select>
          </Field>
        ),
      },
      ...(selectedVehicle
        ? [
            {
              key: "core:km",
              group: G_MAIN,
              node: (
                <Field label="کارکرد" hint={`کارکرد فعلی: ${money(selectedVehicle.odometer)} km`}>
                  <NumInput value={f.km} onChange={(n) => set("km", n)} suffix="km" />
                </Field>
              ),
            },
          ]
        : []),
      {
        key: "core:date",
        group: G_DATES,
        full: true,
        node: (
          <Field label="تاریخ انجام">
            <DateInput value={f.date} onChange={(d) => set("date", d)} />
          </Field>
        ),
      },
      ...(!meta.fields.some((x) => x.bind === "coreCost") ? [{ key: "core:coreCost", group: G_MONEY, node: coreCostNode }] : []),
      ...(!initial && f.cost
        ? [
            {
              key: "core:toMoney",
              group: G_MONEY,
              full: true,
              node: (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={toMoney} onChange={(e) => setToMoney(e.target.checked)} />
                  هزینه در بخش مالی هم ثبت شود
                </label>
              ),
            },
          ]
        : []),
      ...(meta.showPlace && corePlaceNode && !meta.fields.some((x) => x.bind === "corePlace")
        ? [{ key: "core:corePlace", group: G_EXTRA, node: corePlaceNode }]
        : []),
      {
        key: "core:notes",
        group: G_EXTRA,
        full: true,
        node: (
          <Field label="یادداشت">
            <textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
        ),
      },
    ];
    return (
      <Form onSubmit={save} extra={extraBtn}>
        {initial?.kind === "service" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface2 px-3 py-2 text-xs leading-5 text-muted">
            <Badge tone="brand">🛠️ سرویس</Badge>
            این مورد از بخش «سرویس‌های دوره‌ای» ثبت شده است؛ سرویس‌های جدید را همان‌جا ثبت کن.
          </div>
        ) : null}
        <div className="grid grid-cols-[64px_1fr] gap-3">
          <Field label="نماد">
            <input className={`${inputCls} text-center text-lg`} value={f.emoji} maxLength={4} onChange={(e) => set("emoji", e.target.value)} />
          </Field>
          <Field label="عنوان">
            <input required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
        </div>
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
          coreSlots={{ corePlace: corePlaceNode, coreCost: coreCostNode }}
          extras={extras}
        />
        <LegacyExtraFields entries={hydrated.extraLegacy} />
      </Form>
    );
  }

  return (
    <Form onSubmit={save} extra={extraBtn}>
      {initial?.kind === "service" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface2 px-3 py-2 text-xs leading-5 text-muted">
          <Badge tone="brand">🛠️ سرویس</Badge>
          این مورد از بخش «سرویس‌های دوره‌ای» ثبت شده است؛ سرویس‌های جدید را همان‌جا ثبت کن.
        </div>
      ) : null}
      <div className="grid grid-cols-[64px_1fr] gap-3">
        <Field label="نماد">
          <input className={`${inputCls} text-center text-lg`} value={f.emoji} maxLength={4} onChange={(e) => set("emoji", e.target.value)} />
        </Field>
        <Field label="عنوان">
          <input required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="مثلاً: تعمیر گیربکس" />
        </Field>
      </div>
      <Field label="خودرو (اختیاری)" hint="می‌توانی فعلاً بدون خودرو ثبت کنی و بعداً آن را متصل کنی.">
        <select className={inputCls} value={f.vehicleId} onChange={(e) => changeVehicle(e.target.value)}>
          <option value="">بدون خودرو</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {vehicleTitle(v)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="تاریخ">
        <DateInput value={f.date} onChange={(d) => set("date", d)} />
      </Field>
      <div className={`grid gap-3 ${selectedVehicle ? "grid-cols-2" : ""}`}>
        {selectedVehicle && (
          <Field label="کارکرد" hint={`کارکرد فعلی: ${money(selectedVehicle.odometer)} km`}>
            <NumInput value={f.km} onChange={(n) => set("km", n)} suffix="km" />
          </Field>
        )}
        <Field label="هزینه">
          <NumInput value={f.cost} onChange={(n) => set("cost", n)} suffix="تومان" />
        </Field>
      </div>
      <Field label="محل / تعمیرکار">
        <input className={inputCls} value={f.place} onChange={(e) => set("place", e.target.value)} />
      </Field>
      <Field label="توضیحات">
        <textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      {!initial && !!f.cost && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={toMoney} onChange={(e) => setToMoney(e.target.checked)} />
          هزینه در بخش مالی هم ثبت شود
        </label>
      )}
      <LegacyExtraFields entries={hydrated.extraLegacy} />
    </Form>
  );
}

function History({ vehicle, mode = "repair", tab, onOpenTemplates }: { vehicle?: Vehicle | null; mode?: "repair" | "other"; tab?: string; onOpenTemplates?: () => void }) {
  const isOther = mode === "other";
  const logs = useData("logs");
  const [edit, setEdit] = useState<LogEntry | null | undefined>(undefined);
  const [prefill, setPrefill] = useState<
    { title: string; kind: LogEntry["kind"]; templateTitle?: string; emoji?: string; vehicleId?: string | null; areaTab?: string } | undefined
  >(undefined);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const vehicleId = vehicle?.id ?? "";
  const list = useMemo(
    () =>
      logs
        .filter((l) => {
          const inScope = vehicleId ? l.vehicleId === vehicleId || !l.vehicleId : !l.vehicleId;
          return inScope && (isOther ? l.kind === "other" && (!tab || otherTabOf(l) === tab) : l.kind !== "other");
        })
        .sort((a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)),
    [logs, vehicleId, isOther, tab],
  );

  /* هر تعمیر/مورد دیگر یک کارت دارد و تمام دفعات ثبت آن داخل همان کارت جمع می‌شوند. */
  const groups = useMemo(() => {
    const map = new Map<string, LogEntry[]>();
    for (const log of list) {
      const key = `${log.vehicleId ?? "unassigned"}|${log.kind}|${(log.templateTitle ?? log.title).trim()}`;
      const items = map.get(key) ?? [];
      items.push(log);
      map.set(key, items);
    }
    return [...map.entries()]
      .map(([key, items]) => ({ key, items: items.sort((a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)) }))
      .sort((a, b) => b.items[0].date.localeCompare(a.items[0].date) || (b.items[0].km ?? 0) - (a.items[0].km ?? 0));
  }, [list]);

  const toggleGroup = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const repeat = (log: LogEntry) => {
    setPrefill({ title: log.title, kind: log.kind, templateTitle: log.templateTitle, emoji: log.emoji, vehicleId: log.vehicleId ?? "", areaTab: tab });
    setEdit(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {onOpenTemplates && (
          <Btn onClick={onOpenTemplates}>
            <Icon name="plus" className="h-4 w-4" /> افزودن
          </Btn>
        )}
        <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">
          {isOther
            ? "بدون خودرو هم می‌توانی مورد ثبت کنی؛ نماد و جزئیات را مثل سرویس‌ها خودت انتخاب کن."
            : "بدون خودرو هم می‌توانی تعمیر ثبت کنی؛ برای ثبت دوباره از «+ ثبت دوباره» همان کارت استفاده کن."}
        </span>
      </div>
      <div className="space-y-3">
        {groups.map(({ key, items }) => {
          const latest = items[0];
          const open = expanded.has(key);
          return (
            <Card key={key} className="!p-3">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface2 text-2xl">{latest.emoji || KIND_EMOJI[latest.kind]}</div>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => toggleGroup(key)} aria-expanded={open} className="w-full rounded-lg text-right">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="truncate text-sm font-bold">{latest.title}</div>
                      {items.length > 1 && <Badge tone="brand">{fa(items.length)} بار ثبت</Badge>}
                      {!latest.vehicleId && <Badge tone="gray">بدون خودرو</Badge>}
                      {latest.kind === "service" && <Badge tone="brand">از سرویس دوره‌ای</Badge>}
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      آخرین ثبت: {formatJalali(latest.date)}
                      {latest.km !== undefined && ` · ${money(latest.km)} km`}
                      {latest.place && ` · ${latest.place}`}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-brand">
                      <Icon name="chevron" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : "-rotate-90"}`} />
                      {open ? "بستن سوابق" : items.length > 1 ? `مشاهدهٔ ${fa(items.length)} سابقه` : "مشاهدهٔ جزئیات"}
                    </div>
                  </button>
                </div>
                {latest.cost ? <Badge tone="brand">{toman(latest.cost)}</Badge> : null}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Btn s="sm" v="soft" onClick={() => repeat(latest)}>
                  <Icon name="plus" className="h-4 w-4" /> ثبت دوباره
                </Btn>
                <Btn s="sm" v="ghost" onClick={() => setEdit(latest)}>
                  <Icon name="edit" className="h-4 w-4" /> ویرایش
                </Btn>
              </div>
              {open && (
                <div className="mt-3 space-y-2 border-t border-line pt-3 anim-fade">
                  {items.map((log, index) => (
                    <div key={log.id} className="flex items-start gap-2 rounded-xl bg-surface2/60 px-3 py-2">
                      <span className="mt-0.5 text-lg">{log.emoji || KIND_EMOJI[log.kind]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold">{index === 0 ? "آخرین ثبت" : `ثبت ${fa(items.length - index)}`}</div>
                        <div className="mt-0.5 text-[11px] text-muted">
                          {formatJalali(log.date)}
                          {log.km !== undefined && ` · ${money(log.km)} km`}
                          {log.cost ? ` · ${toman(log.cost)}` : ""}
                          {log.place && ` · ${log.place}`}
                          {!log.vehicleId && " · بدون خودرو"}
                        </div>
                          {log.notes && <p className="mt-1 text-[11px] leading-5 text-muted">{log.notes}</p>}
                          <DetailsSummary title={log.templateTitle ?? log.title} details={log.details} max={3} />
                        </div>
                        <IconBtn name="edit" label={`ویرایش ثبت ${formatJalali(log.date)}`} onClick={() => setEdit(log)} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {groups.length === 0 && (
        <Empty
          emoji={isOther ? "📝" : "🧰"}
          title={isOther ? "موردی ثبت نشده" : "تعمیری ثبت نشده"}
          hint={vehicle ? "می‌توانی مورد جدید ثبت کنی یا موردی را بدون خودرو اضافه کنی." : "بدون ثبت خودرو هم می‌توانی شروع کنی؛ بعداً مورد را به خودرو متصل کن."}
          action={
            onOpenTemplates ? (
              <Btn onClick={onOpenTemplates}>
                <Icon name="plus" className="h-4 w-4" /> افزودن
              </Btn>
            ) : undefined
          }
        />
      )}
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش" : isOther ? "ثبت مورد جدید" : "ثبت تعمیر جدید"}>
        {edit !== undefined && (
          <LogForm
            key={edit?.id ?? `new:${prefill?.vehicleId ?? "none"}:${prefill?.title ?? ""}`}
            vehicle={vehicle}
            initial={edit ?? undefined}
            prefill={edit ? undefined : prefill}
            onClose={() => setEdit(undefined)}
          />
        )}
      </Modal>
    </div>
  );
}

const SVC_TONE = { overdue: "red", soon: "amber", ok: "green", unknown: "gray" } as const;
const SVC_LABEL = { overdue: "موعد گذشته", soon: "نزدیک موعد", ok: "در موعد", unknown: "نامشخص" } as const;

function OverviewCard({ title, emoji, count, onMore, children }: { title: string; emoji: string; count: number; onMore: () => void; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-soft text-base" aria-hidden>{emoji}</span>
          <h2 className="truncate font-extrabold">{title}</h2>
          <span className="num shrink-0 rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] text-muted">{fa(count)}</span>
        </div>
        <button type="button" onClick={onMore} className="min-h-9 shrink-0 text-xs font-semibold text-brand hover:underline">
          مشاهدهٔ همه ←
        </button>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/* تب «همه» گاراژ: خلاصهٔ سرویس‌ها، اسناد و مدارک و آخرین تعمیرات خودروی انتخاب‌شده */
function GarageOverview({ vehicle, onGoto }: { vehicle: Vehicle; onGoto: (tab: string) => void }) {
  const periodicAll = useData("periodic");
  const datesAll = useData("dates");
  const logsAll = useData("logs");
  const today = todayISO();

  const services = useMemo(() => {
    const rank = { overdue: 0, soon: 1, ok: 2, unknown: 3 };
    return periodicAll
      .filter((p) => p.vehicleId === vehicle.id)
      .map((p) => ({ p, info: periodicInfo(p, vehicle, today) }))
      .sort((a, b) => rank[a.info.status] - rank[b.info.status] || b.info.pct - a.info.pct);
  }, [periodicAll, vehicle, today]);
  const docs = useMemo(
    () =>
      datesAll
        .filter((d) => d.vehicleId === vehicle.id)
        .map((d) => ({ d, ...dateDaysLeft(d, today) }))
        .sort((a, b) => a.days - b.days),
    [datesAll, vehicle.id, today],
  );
  const recent = useMemo(() => logsAll.filter((l) => l.vehicleId === vehicle.id && l.kind !== "other").sort((a, b) => b.date.localeCompare(a.date)), [logsAll, vehicle.id]);

  const emptyRow = (text: string, tab: string) => (
    <button type="button" onClick={() => onGoto(tab)} className="w-full rounded-2xl bg-surface2 px-3 py-3 text-center text-xs text-muted transition hover:text-brand">
      {text}
    </button>
  );

  return (
    <div className="space-y-4">
      <OverviewCard title="سرویس‌های دوره‌ای" emoji="🔁" count={services.length} onMore={() => onGoto("garage-service")}>
        {services.length === 0 && emptyRow("هنوز سرویسی ثبت نشده؛ برای شروع به تب «سرویس‌های دوره‌ای» برو.", "garage-service")}
        {services.slice(0, 4).map(({ p, info }) => {
          const dot = { overdue: "bg-red-500", soon: "bg-amber-500", ok: "bg-emerald-500", unknown: "bg-slate-400" }[info.status];
          const tile = {
            overdue: "bg-red-500/12",
            soon: "bg-amber-500/12",
            ok: "bg-emerald-500/10",
            unknown: "bg-surface2",
          }[info.status];
          const remaining =
            info.status === "overdue"
              ? [info.dueDate ? `${relativeDays(info.dueDate, today)} گذشته` : "", info.kmLeft !== undefined ? `${money(-info.kmLeft)} km گذشته` : ""].filter(Boolean).join(" · ")
              : [info.dueDate ? relativeDays(info.dueDate, today) : "", info.kmLeft !== undefined ? `${money(info.kmLeft)} km مانده` : ""].filter(Boolean).join(" · ");
          return (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
              <div className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg ${tile}`}>
                {p.emoji || "🔁"}
                <span className={`absolute -left-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-surface ${dot}`} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{p.title}</div>
                <div className="truncate text-[11px] text-muted">
                  {remaining || "موعد نامشخص"}
                  {info.dueDate && remaining ? ` · ${formatJalali(info.dueDate, { short: true })}` : ""}
                </div>
              </div>
              <Badge tone={SVC_TONE[info.status]}>{SVC_LABEL[info.status]}</Badge>
            </div>
          );
        })}
      </OverviewCard>

      <OverviewCard title="اسناد و مدارک" emoji="📄" count={docs.length} onMore={() => onGoto("garage-papers")}>
        {docs.length === 0 && emptyRow("بیمه، معاینهٔ فنی و سایر اسناد خودرو را در تب «اسناد و مدارک» ثبت کن.", "garage-papers")}
        {docs.slice(0, 4).map(({ d, days }) => (
          <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">📄</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{d.title}</div>
              <div className="text-[11px] text-muted">{formatJalali(d.date)}</div>
            </div>
            <Badge tone={days < 0 || days <= 7 ? "red" : days <= 30 ? "amber" : "green"}>{days < 0 ? "منقضی شده" : days === 0 ? "امروز" : `${fa(days)} روز`}</Badge>
          </div>
        ))}
      </OverviewCard>

      <OverviewCard title="آخرین تعمیرات" emoji="🧰" count={recent.length} onMore={() => onGoto("garage-repair")}>
        {recent.length === 0 && emptyRow("هنوز تعمیری ثبت نشده؛ از تب «تعمیرات» شروع کن.", "garage-repair")}
        {recent.slice(0, 3).map((l) => (
          <div key={l.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{l.emoji || KIND_EMOJI[l.kind]}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{l.title}</div>
              <div className="text-[11px] text-muted">
                {formatJalali(l.date)}
                {l.km !== undefined ? ` · ${money(l.km)} km` : ""}
              </div>
            </div>
            {l.cost ? <Badge tone="brand">{toman(l.cost)}</Badge> : null}
          </div>
        ))}
      </OverviewCard>
    </div>
  );
}

export default function Cars({
  embedded = false,
  onOpenTemplate,
  getTemplateCount,
  renderTemplateTab,
  renderActionBar,
}: {
  embedded?: boolean;
  onOpenTemplate?: (templateId: string, vehicleId?: string) => void;
  getTemplateCount?: (templateId: string, vehicleId?: string) => number;
  renderTemplateTab?: (templateId: string, vehicleId?: string) => ReactNode;
  renderActionBar?: (templateId: string, vehicleId?: string) => ReactNode;
} = {}) {
  const garageArea = findArea("garage")!;
  const vehicles = useData("vehicles");
  const periodic = useData("periodic");
  const logs = useData("logs");
  const datesAll = useData("dates");
  const [sel, setSel] = useState<string>("");
  const [tab, setTab] = useState<string>("all");
  const [edit, setEdit] = useState<Vehicle | null | undefined>(undefined);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [odo, setOdo] = useState<number | undefined>();
  const vehicle = vehicles.find((v) => v.id === sel) ?? vehicles[vehicles.length - 1];

  // Repair the visible vehicle first. Avoid running the whole fleet in parallel on mobile.
  useEffect(() => {
    if (!vehicle) return;
    let disposed = false;
    const prepare = async (online = false) => {
      for (const item of [vehicle, ...vehicles.filter(v => v.id !== vehicle.id)]) {
        if (disposed) break;
        const task = ensureCarCutout(item, online);
        if (task) await task;
      }
    };
    const retry = () => void prepare(true);
    void prepare();
    window.addEventListener("online", retry);
    return () => { disposed = true; window.removeEventListener("online", retry); };
  }, [vehicle, vehicles]);

  const alerts = vehicle
    ? periodic
        .filter((p) => p.vehicleId === vehicle.id)
        .filter((p) => {
          const s = periodicInfo(p, vehicle).status;
          return s !== "ok" && s !== "unknown";
        }).length
    : 0;
  const maintCost = vehicle ? logs.filter((l) => l.vehicleId === vehicle.id).reduce((s, l) => s + (l.cost ?? 0), 0) : 0;

  const scopedLogs = logs.filter((l) => (vehicle ? l.vehicleId === vehicle.id || !l.vehicleId : !l.vehicleId));
  const vehicleItemsCount = vehicle
    ? periodic.filter((p) => p.vehicleId === vehicle.id).length + datesAll.filter((d) => d.vehicleId === vehicle.id).length + scopedLogs.length
    : scopedLogs.length;
  const allCount = vehicleItemsCount + (getTemplateCount ? getTemplateCount("all", vehicle?.id) : 0);
  const templateTabs = garageArea.templates.map((t) => ({
    v: t.id,
    label: templateTabLabel(t),
    count:
      t.id === "garage-service" && vehicle
        ? alerts
        : t.id === "garage-repair"
          ? scopedLogs.filter((l) => l.kind !== "other").length || undefined
          : GARAGE_OTHER_TABS.includes(t.id)
            ? scopedLogs.filter((l) => l.kind === "other" && otherTabOf(l) === t.id).length || undefined
          : getTemplateCount
            ? getTemplateCount(t.id, vehicle?.id)
            : undefined,
  }));
  /* نوار تب‌های گاراژ: «همه» و تب‌های بخش‌ها؛ تب جداگانهٔ هزینه‌ها حذف شده است. */
  const tabOptions = [
    { v: "all", label: "📋 همه", count: allCount || undefined },
    ...templateTabs,
  ];
  const activeTab = tab;

  return (
    <div className="space-y-4">
      {!embedded && (
        <PageHeader
          title="گاراژ"
          sub="خودروها، سرویس‌ها، تعمیرات و اسناد و مدارک"
          action={
            <Btn s="sm" onClick={() => setEdit(null)}>
              <Icon name="plus" className="h-4 w-4" /> خودروی جدید
            </Btn>
          }
        />
      )}

      {vehicles.length === 0 && (
        <Empty icon="car" title="هنوز خودرویی ثبت نکرده‌ای"
          hint="با ثبت خودرو می‌توانی زمان سرویس، کارکرد، هزینه‌ها و انقضای بیمه را پیگیری کنی."
          action={<Btn onClick={() => setEdit(null)}><Icon name="plus" /> افزودن اولین خودرو</Btn>} />
      )}

      {vehicle && (
        <>
          <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1" role="group" aria-label="خودروهای من">
            {vehicles.slice().reverse().map((v) => {
              const on = v.id === vehicle.id;
              return (
                <button
                  key={v.id}
                  aria-pressed={on}
                  onClick={() => { setSel(v.id); setOdo(undefined); }}
                  className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl border py-1.5 pl-4 pr-2 text-sm transition active:scale-95 ${on ? "border-brand/80 bg-brand-soft font-bold text-brand" : "border-line bg-surface text-muted hover:border-brand/50 hover:text-ink"}`}
                >
                  <span className="grid h-8 w-14 shrink-0 place-items-center overflow-hidden rounded-lg">
                    {v.photoUrl ? (
                      <img src={v.photoUrl} alt="" className={`h-full w-full ${isCutout(v) ? "object-contain" : "rounded-md object-cover"}`} />
                    ) : studioSlugFor(v) ? (
                      <img src={studioPhotoUrl(studioSlugFor(v)!)} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <Icon name="car" className="h-5 w-5 text-muted" />
                    )}
                  </span>
                  {vehicleTitle(v)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setEdit(null)}
              className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-line px-3.5 text-xs font-semibold text-muted transition hover:border-brand hover:text-brand"
            >
              <Icon name="plus" className="h-4 w-4" /> خودروی جدید
            </button>
          </div>

          <GarageHero key={vehicle.id} v={vehicle} onEdit={() => setEdit(vehicle)} onPhoto={() => setPhotoOpen(true)} />

          <div className="grid grid-cols-2 items-center gap-3 md:grid-cols-3">
            <Card className="col-span-2 !p-3.5 md:col-span-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted">کارکرد فعلی</span>
                <span className="num text-lg font-extrabold">{money(vehicle.odometer)} <span className="text-xs font-normal text-muted">کیلومتر</span></span>
              </div>
              <form
                key={vehicle.id}
                className="mt-2 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (odo === undefined) return toast("کارکرد جدید را وارد کن.");
                  if (odo < vehicle.odometer && !window.confirm("این عدد از کارکرد فعلی کمتر است. کارکرد اصلاح شود؟")) return;
                  updateItem("vehicles", vehicle.id, { odometer: odo });
                  setOdo(undefined);
                  toast("کارکرد به‌روز شد");
                }}
              >
                <div className="min-w-0 flex-1">
                  <NumInput value={odo} onChange={setOdo} placeholder="کارکرد جدید" label="کارکرد جدید به کیلومتر" required />
                </div>
                <Btn type="submit" s="sm">
                  ثبت
                </Btn>
              </form>
            </Card>
            <Stat label="نیاز به توجه" value={fa(alerts)} sub="سرویس دوره‌ای" emoji="⚠️" tone={alerts ? "red" : "green"} />
            <Stat label="هزینه نگهداری" value={money(maintCost)} sub="تومان" emoji="💸" tone="amber" />
          </div>
        </>
      )}

      {/* نوار تب‌های یکپارچهٔ گاراژ */}
      <Tabs value={activeTab} onChange={setTab} options={tabOptions} />

      {activeTab === "all" && (
        <div className="space-y-4">
          {renderActionBar?.("all", vehicle?.id)}
          {vehicle && <GarageOverview vehicle={vehicle} onGoto={setTab} />}
          {renderTemplateTab?.("all", vehicle?.id)}
        </div>
      )}
      {activeTab === "garage-service" && vehicle && (
        <PeriodicList
          vehicleId={vehicle.id}
          onOpenTemplates={onOpenTemplate ? () => onOpenTemplate("garage-service", vehicle.id) : undefined}
        />
      )}
      {activeTab === "garage-papers" && (
        <div className="space-y-4">
          {vehicle && (
            <DatesList
              vehicleId={vehicle.id}
              onOpenTemplates={onOpenTemplate ? () => onOpenTemplate("garage-papers", vehicle.id) : undefined}
            />
          )}
          {renderTemplateTab && renderTemplateTab("garage-papers", vehicle?.id)}
        </div>
      )}
      {GARAGE_OTHER_TABS.includes(activeTab) && (
        <History key={activeTab} vehicle={vehicle ?? null} mode="other" tab={activeTab} onOpenTemplates={onOpenTemplate ? () => onOpenTemplate(activeTab, vehicle?.id) : undefined} />
      )}
      {activeTab === "garage-repair" && (
        <History vehicle={vehicle ?? null} onOpenTemplates={onOpenTemplate ? () => onOpenTemplate("garage-repair", vehicle?.id) : undefined} />
      )}
      {activeTab !== "all" && activeTab !== "garage-service" && activeTab !== "garage-papers" && activeTab !== "garage-repair" && !GARAGE_OTHER_TABS.includes(activeTab) && renderTemplateTab && renderTemplateTab(activeTab, vehicle?.id)}
      {activeTab === "garage-service" && !vehicle && renderTemplateTab && renderTemplateTab("garage-service", undefined)}

      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش خودرو" : "خودروی جدید"}>
        {edit !== undefined && <VehicleForm key={edit?.id ?? "new"} initial={edit ?? undefined} onClose={() => setEdit(undefined)} onCreated={(id) => { setSel(id); setOdo(undefined); setTab("garage-service"); }} />}
      </Modal>
      <Modal open={photoOpen} onClose={() => setPhotoOpen(false)} title="عکس خودرو">
        {photoOpen && vehicle && <PhotoManager vehicle={vehicle} onClose={() => setPhotoOpen(false)} />}
      </Modal>
    </div>
  );
}
