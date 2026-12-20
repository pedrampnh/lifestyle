"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { addItem, dateDaysLeft, periodicInfo, removeItem, updateItem, useData, type LogEntry, type Vehicle } from "@/lib/store";
import { GARAGE_REPAIR_GROUPS, GARAGE_REPAIR_TEMPLATES, findArea, templateTabLabel, type RepairTemplate } from "@/lib/areas";
import { fa, formatJalali, isoToJalali, todayISO } from "@/lib/jalali";
import { BRANDS, COLORS, FUELS, MODEL_SUGGESTIONS, OTHER, fileToResizedDataUrl, vehiclePhotoFingerprint, vehicleTitle } from "@/lib/vehicles";
import { PHOTO_FAILED_MESSAGE, trackGeneration, useGenerating } from "@/lib/garage-image";
import { resolveAutomaticCarPhoto, resolveManualRealCarPhoto, styleVehiclePhoto } from "@/lib/car-photo-service";
import { CAR_TEMPLATES, DEFAULT_CAR_TEMPLATE, type CarTemplateId } from "@/lib/car-templates";
import { Badge, Btn, Card, DateInput, Empty, Field, Form, Icon, IconBtn, Modal, NumInput, PageHeader, Segmented, Stat, Tabs, confirmDelete, inputCls, money, toast, toman } from "../ui";
import { PeriodicList } from "./Periodic";
import { DatesList } from "./Dates";
import { GarageHero, CarSilhouette } from "./GarageHero";

const KIND_LABEL = { service: "سرویس", repair: "تعمیر", other: "سایر" } as const;
const KIND_EMOJI = { service: "🛠️", repair: "🔩", other: "📝" } as const;

/* بعد از ثبت یا تغییر خودرو، اول عکس واقعی همان مدل پیدا می‌شود؛ AI فقط با دکمهٔ جداگانه است */
async function autoPhoto(id: string, v: { name: string; brand?: string; brandEn?: string; model?: string; color?: string; year?: string }) {
  try {
    const p = await trackGeneration(id, resolveAutomaticCarPhoto(v));
    updateItem("vehicles", id, { photoUrl: p.url, photoSource: p.source, photoQuery: p.query, photoProvider: p.provider });
    toast(p.editWarning ? p.editWarning : p.provider === "ai" ? "عکس خودرو با رنگ دلخواه آماده شد ✨" : "عکس واقعی همین مدل پیدا و ثبت شد 📸");
  } catch (error) {
    toast(error instanceof Error ? error.message : PHOTO_FAILED_MESSAGE);
  }
}

function VehicleForm({ initial, onClose, onCreated }: { initial?: Vehicle; onClose: () => void; onCreated?: (id: string) => void }) {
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
        const data = {
          name,
          brand: brandFa || undefined,
          brandEn: brandEn || undefined,
          model: model || undefined,
          color: colorLabel || undefined,
          plate: f.plate,
          year: f.year,
          fuel: f.fuel,
          odometer: f.odometer ?? 0,
          notes: f.notes,
        };
        // عکس فقط وقتی دوباره ساخته می‌شود که هویت انگلیسی خودرو واقعاً عوض شده باشد
        const specsChanged = !!initial && vehiclePhotoFingerprint(initial) !== vehiclePhotoFingerprint(data);
        const oldCommonsPhoto = !!initial?.photoUrl && initial.photoSource?.includes("wikimedia.org") && initial.photoProvider !== "ai";
        const needPhoto = !initial || specsChanged || !initial.photoUrl || oldCommonsPhoto;
        let id: string;
        if (initial) {
          updateItem("vehicles", initial.id, data);
          id = initial.id;
        } else {
          id = addItem("vehicles", data);
          onCreated?.(id);
        }
        onClose();
        if (needPhoto && (data.brandEn || data.model || data.name)) void autoPhoto(id, data);
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete("با حذف خودرو، تمام سرویس‌ها، تاریخچه و اسناد آن هم پاک می‌شود. ادامه می‌دهید؟")) {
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
      <Field label="یادداشت">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="شماره شاسی، بیمه‌نامه، نمایندگی…" />
      </Field>
    </Form>
  );
}

/* مدیریت عکس گاراژ: جستجوی دوباره، آدرس دلخواه، آپلود فایل یا حذف */
function PhotoManager({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [templateId, setTemplateId] = useState<CarTemplateId>(DEFAULT_CAR_TEMPLATE);
  const hasPhoto = !!vehicle.photoUrl;
  const generatingNow = useGenerating(vehicle.id);
  const working = busy || generatingNow;

  const applyTemplate = async () => {
    setBusy(true);
    setMessage("در حال آماده‌سازی عکس خودرو با رنگ و محیط انتخابی…");
    try {
      const p = await trackGeneration(vehicle.id, styleVehiclePhoto(vehicle, templateId));
      updateItem("vehicles", vehicle.id, { photoUrl: p.url, photoSource: p.source, photoQuery: p.query, photoProvider: p.provider });
      toast("عکس خودرو آماده شد ✨");
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تغییر رنگ و محیط انجام نشد؛ دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  };

  const search = async () => {
    setBusy(true);
    setMessage("در حال دریافت عکس واقعی همین مدل…");
    try {
      const p = await trackGeneration(vehicle.id, resolveManualRealCarPhoto(vehicle));
      if (p) {
        updateItem("vehicles", vehicle.id, { photoUrl: p.url, photoSource: p.source, photoQuery: p.query, photoProvider: p.provider });
        toast("عکس واقعی خودرو ثبت شد 📸");
        onClose();
      } else {
        setMessage("عکس دقیق این مدل پیدا نشد؛ می‌توانی عکس خودرو را از دستگاه انتخاب کنی.");
      }
    } catch {
      setMessage("جستجوی اینترنتی در دسترس نیست. اتصال را بررسی کن یا عکس را از دستگاه انتخاب کن.");
    } finally {
      setBusy(false);
    }
  };

  const saveUrl = () => {
    const v = url.trim();
    if (!/^https?:\/\//.test(v)) return toast("آدرس باید با http:// یا https:// شروع شود");
    updateItem("vehicles", vehicle.id, { photoUrl: v, photoSource: undefined, photoQuery: undefined, photoProvider: "manual" });
    toast("عکس ثبت شد");
    onClose();
  };

  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("فقط فایل تصویر انتخاب کن");
    try {
      const data = await fileToResizedDataUrl(file);
      updateItem("vehicles", vehicle.id, { photoUrl: data, photoSource: undefined, photoQuery: undefined, photoProvider: "manual" });
      toast("عکس ثبت شد");
      onClose();
    } catch (e) {
      toast((e as Error).message || "عکس خوانده نشد");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const remove = () => {
    if (!confirmDelete("عکس این خودرو حذف شود؟")) return;
    updateItem("vehicles", vehicle.id, { photoUrl: undefined, photoSource: undefined, photoQuery: undefined, photoProvider: undefined });
    toast("عکس حذف شد");
    onClose();
  };

  return (
    <div className="space-y-4">
      <div className="relative h-44 overflow-hidden rounded-2xl bg-[#0d0f1f]">
        {hasPhoto ? (
          <img src={vehicle.photoUrl} alt={vehicleTitle(vehicle)} className="h-full w-full object-cover" />
        ) : (
          <CarSilhouette color="#8a8cff" className="mx-auto h-full w-3/4 p-4" />
        )}
        {vehicle.photoProvider === "ai" && <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2.5 py-1 text-[10px] text-white backdrop-blur">عکس اختصاصی</span>}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {CAR_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTemplateId(t.id)}
            aria-pressed={templateId === t.id}
            title={t.hint}
            className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10.5px] transition ${templateId === t.id ? "border-brand bg-brand-soft text-brand" : "border-line text-muted"}`}
          >
            <span className="text-lg">{t.emoji}</span>
            <span className="truncate">{t.title}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-2">
        <Btn onClick={applyTemplate} disabled={working || (!vehicle.brand && !vehicle.brandEn && !vehicle.model && !vehicle.photoUrl)} className="w-full">
          <Icon name="spark" className="h-4 w-4" />
          {working ? "در حال آماده‌سازی عکس…" : "طراحی عکس خودرو با همین تمپلیت"}
        </Btn>
        <Btn v="soft" onClick={search} disabled={working || (!vehicle.brand && !vehicle.model && !vehicle.name)} className="w-full">
          <Icon name="search" className="h-4 w-4" />
          عکس واقعی خام (بدون تغییر رنگ و محیط)
        </Btn>
        <Btn v="soft" onClick={() => fileRef.current?.click()} className="w-full">
          <Icon name="upload" className="h-4 w-4" /> انتخاب عکس از دستگاه
        </Btn>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
      {message && <p role="status" aria-live="polite" className="rounded-xl bg-surface2 px-3 py-2 text-xs leading-6 text-muted">{message}</p>}

      <div className="space-y-2 rounded-2xl border border-line p-3">
        <div className="text-xs font-bold">آدرس عکس دلخواه</div>
        <div className="flex gap-2">
          <input dir="ltr" className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          <Btn v="ghost" onClick={saveUrl}>
            ثبت
          </Btn>
        </div>
      </div>

      {hasPhoto && (
        <div className="flex items-center justify-between gap-2">
          {vehicle.photoProvider === "ai" ? (
            <span className="text-[11px] text-muted">ساخته‌شده با هوش مصنوعی</span>
          ) : vehicle.photoProvider === "commons" || vehicle.photoSource ? (
            <a href={vehicle.photoSource} target="_blank" rel="noreferrer" className="text-[11px] text-brand">
              {vehicle.photoSource?.includes("wikipedia.org") ? "عکس واقعی از ویکی‌پدیا" : "عکس واقعی از ویکی‌مدیا"}
            </a>
          ) : (
            <span className="text-[11px] text-muted">عکس دستی</span>
          )}
          <Btn v="danger" s="sm" onClick={remove}>
            حذف عکس
          </Btn>
        </div>
      )}
    </div>
  );
}

function LogForm({ vehicle, initial, prefill, onClose }: { vehicle: Vehicle; initial?: LogEntry; prefill?: { title: string; kind: LogEntry["kind"] }; onClose: () => void }) {
  const [f, setF] = useState({
    kind: initial?.kind ?? prefill?.kind ?? ("repair" as LogEntry["kind"]),
    title: initial?.title ?? prefill?.title ?? "",
    date: (initial?.date ?? todayISO()) as string | undefined,
    km: initial?.km ?? (vehicle.odometer as number | undefined),
    cost: initial?.cost,
    place: initial?.place ?? "",
    notes: initial?.notes ?? "",
  });
  const [toMoney, setToMoney] = useState(!initial);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const label = vehicleTitle(vehicle);
  return (
    <Form
      onSubmit={() => {
        if (!f.title.trim()) return;
        const data = { ...f, date: f.date ?? todayISO(), title: f.title.trim(), vehicleId: vehicle.id };
        if (initial) {
          updateItem("logs", initial.id, data);
          // تراکنش مرتبط را با هزینه/تاریخ/شرح جدید هم‌گام کن
          if (initial.txnId) {
            if (f.cost) {
              updateItem("txns", initial.txnId, { amount: f.cost, date: data.date, note: `${label}: ${data.title}` });
            } else {
              removeItem("txns", initial.txnId);
              updateItem("logs", initial.id, { txnId: undefined });
            }
          }
        } else {
          const logId = addItem("logs", data);
          if (f.cost && toMoney) {
            const txnId = addItem("txns", { type: "expense", amount: f.cost, category: "خودرو", date: data.date, note: `${label}: ${data.title}` });
            updateItem("logs", logId, { txnId });
          }
        }
        if (f.km && f.km > vehicle.odometer) updateItem("vehicles", vehicle.id, { odometer: f.km });
        toast("ثبت شد");
        onClose();
      }}
      extra={
        initial && (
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
        )
      }
    >
      {initial?.kind === "service" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface2 px-3 py-2 text-xs leading-5 text-muted">
          <Badge tone="brand">🛠️ سرویس</Badge>
          این مورد از بخش «سرویس‌های دوره‌ای» ثبت شده است؛ سرویس‌های جدید را همان‌جا ثبت کن.
        </div>
      ) : (
        <Segmented
          value={f.kind}
          onChange={(v) => set("kind", v)}
          options={[
            { v: "repair", label: "🔩 تعمیر" },
            { v: "other", label: "📝 سایر" },
          ]}
        />
      )}
      <Field label="شرح کار">
        <input autoFocus required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="مثلاً: تعویض کمک‌فنر جلو" />
      </Field>
      <Field label="تاریخ">
        <DateInput value={f.date} onChange={(d) => set("date", d)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="کارکرد">
          <NumInput value={f.km} onChange={(n) => set("km", n)} suffix="km" />
        </Field>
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
    </Form>
  );
}

/* الگوهای آمادهٔ تعمیرات: بدون هیچ مورد «سرویس» چون سرویس‌ها تب مخصوص خودشان را دارند */
function RepairTemplatePicker({ vehicle, onPick }: { vehicle: Vehicle; onPick: (t: RepairTemplate) => void }) {
  const logs = useData("logs");
  const [q, setQ] = useState("");
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    logs.filter((l) => l.vehicleId === vehicle.id).forEach((l) => m.set(l.title, (m.get(l.title) ?? 0) + 1));
    return m;
  }, [logs, vehicle.id]);
  const needle = q.trim();
  const groups = GARAGE_REPAIR_GROUPS.map((g) => ({ g, items: GARAGE_REPAIR_TEMPLATES.filter((t) => t.group === g.id && (!needle || t.title.includes(needle))) })).filter((x) => x.items.length > 0);
  return (
    <div className="space-y-4">
      <p className="text-xs leading-6 text-muted">
        یکی را انتخاب کن؛ فرم ثبت با همان عنوان باز می‌شود تا تاریخ، کارکرد، هزینه و تعمیرکار را تکمیل کنی. سرویس‌های دوره‌ای (روغن، فیلتر، لنت و…) در تب «سرویس‌های دوره‌ای» ثبت می‌شوند.
      </p>
      <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی تعمیر…" />
      {groups.map(({ g, items }) => (
        <div key={g.id}>
          <div className="mb-1.5 text-xs font-bold text-muted">
            {g.emoji} {g.label}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {items.map((t) => {
              const n = counts.get(t.title) ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onPick(t)}
                  className="flex items-center gap-2 rounded-xl border border-line bg-surface2/40 px-3 py-2 text-right text-sm transition hover:border-brand hover:bg-brand-soft active:scale-[0.99]"
                >
                  <span className="shrink-0 text-lg">{t.emoji}</span>
                  <span className="min-w-0 flex-1 font-medium leading-5">{t.title}</span>
                  {n > 0 && <Badge tone="gray">{fa(n)} بار</Badge>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {groups.length === 0 && <p className="rounded-xl bg-surface2 px-3 py-3 text-center text-xs text-muted">موردی پیدا نشد؛ از «مورد جدید» استفاده کن.</p>}
    </div>
  );
}

function History({ vehicle }: { vehicle: Vehicle }) {
  const logs = useData("logs");
  const [kind, setKind] = useState<"all" | "repair" | "other">("all");
  const [edit, setEdit] = useState<LogEntry | null | undefined>(undefined);
  const [prefill, setPrefill] = useState<{ title: string; kind: LogEntry["kind"] } | undefined>(undefined);
  const [tplOpen, setTplOpen] = useState(false);
  const list = useMemo(
    () => logs.filter((l) => l.vehicleId === vehicle.id && (kind === "all" || l.kind === kind)).sort((a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)),
    [logs, vehicle.id, kind],
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={() => setTplOpen(true)}>
          <Icon name="spark" className="h-4 w-4" /> الگوهای آماده
        </Btn>
        <Btn
          v="soft"
          onClick={() => {
            setPrefill(undefined);
            setEdit(null);
          }}
        >
          <Icon name="plus" className="h-4 w-4" /> مورد جدید
        </Btn>
        <select aria-label="فیلتر نوع" className={`${inputCls} !w-auto`} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="all">همه</option>
          <option value="repair">تعمیرات</option>
          <option value="other">سایر</option>
        </select>
        <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">تعمیر را از الگوهای آماده انتخاب کن؛ اگر در فهرست نبود، «مورد جدید» را بزن. سرویس‌ها در تب «سرویس‌های دوره‌ای» ثبت می‌شوند.</span>
      </div>
      <div className="relative space-y-3 before:absolute before:bottom-2 before:right-[19px] before:top-2 before:w-px before:bg-line">
        {list.map((l) => (
          <div key={l.id} className="relative flex gap-3">
            <div className="z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-lg">{KIND_EMOJI[l.kind]}</div>
            <Card className="flex-1 !p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="text-sm font-bold">{l.title}</div>
                    {l.kind === "service" && <Badge tone="brand">از سرویس دوره‌ای</Badge>}
                  </div>
                  <div className="mt-0.5 text-xs text-muted">
                    {formatJalali(l.date)}
                    {l.km !== undefined && ` · ${money(l.km)} km`}
                    {l.place && ` · ${l.place}`}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {l.cost ? <Badge tone="brand">{toman(l.cost)}</Badge> : null}
                  <IconBtn name="edit" label="ویرایش" onClick={() => setEdit(l)} />
                </div>
              </div>
              {l.notes && <p className="mt-1.5 text-xs text-muted">{l.notes}</p>}
            </Card>
          </div>
        ))}
      </div>
      {list.length === 0 && (
        <Empty
          emoji="📒"
          title="تاریخچه‌ای ثبت نشده"
          hint="هر تعمیر را اینجا ثبت کن تا همیشه سابقهٔ خودرو دستت باشد."
          action={
            <Btn onClick={() => setTplOpen(true)}>
              <Icon name="spark" className="h-4 w-4" /> باز کردن الگوهای آماده
            </Btn>
          }
        />
      )}
      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="✨ الگوهای آمادهٔ تعمیرات">
        {tplOpen && (
          <RepairTemplatePicker
            vehicle={vehicle}
            onPick={(t) => {
              setTplOpen(false);
              setPrefill({ title: t.title, kind: t.kind });
              setEdit(null);
            }}
          />
        )}
      </Modal>
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش" : "ثبت تعمیر جدید"}>
        {edit !== undefined && <LogForm key={edit?.id ?? `new:${prefill?.title ?? ""}`} vehicle={vehicle} initial={edit ?? undefined} prefill={edit ? undefined : prefill} onClose={() => setEdit(undefined)} />}
      </Modal>
    </div>
  );
}

function Costs({ vehicle }: { vehicle: Vehicle }) {
  const logs = useData("logs").filter((l) => l.vehicleId === vehicle.id);
  const total = logs.reduce((s, l) => s + (l.cost ?? 0), 0);
  const byYear = new Map<number, number>();
  logs.forEach((l) => {
    const y = isoToJalali(l.date).jy;
    byYear.set(y, (byYear.get(y) ?? 0) + (l.cost ?? 0));
  });
  const years = [...byYear.entries()].sort((a, b) => b[0] - a[0]);
  const maxY = Math.max(1, ...years.map((y) => y[1]));
  const kinds = (["service", "repair", "other"] as const).map((k) => ({ k, sum: logs.filter((l) => l.kind === k).reduce((s, l) => s + (l.cost ?? 0), 0) }));
  const kms = logs.map((l) => l.km).filter((x): x is number => !!x);
  const span = kms.length > 1 ? Math.max(...kms) - Math.min(...kms) : 0;
  const top = [...logs].filter((l) => l.cost).sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0)).slice(0, 5);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="مجموع هزینه نگهداری" value={money(total)} sub="تومان" emoji="💸" />
        <Stat label="هزینه هر کیلومتر" value={span ? money(total / span) : "—"} sub={span ? "تومان بر km" : "داده کافی نیست"} emoji="📏" tone="amber" />
      </div>
      <Card>
        <div className="mb-2 text-sm font-bold">هزینه به تفکیک سال</div>
        <div className="space-y-2">
          {years.map(([y, s]) => (
            <div key={y}>
              <div className="flex justify-between text-xs">
                <span>{fa(y)}</span>
                <span className="text-muted">{toman(s)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-surface2">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(s / maxY) * 100}%` }} />
              </div>
            </div>
          ))}
          {!years.length && <div className="text-xs text-muted">هنوز هزینه‌ای ثبت نشده.</div>}
        </div>
      </Card>
      <Card>
        <div className="mb-2 text-sm font-bold">به تفکیک نوع</div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {kinds.map(({ k, sum }) => (
            <div key={k} className="rounded-xl bg-surface2 p-2">
              <div className="text-lg">{KIND_EMOJI[k]}</div>
              <div className="text-xs text-muted">{KIND_LABEL[k]}</div>
              <div className="text-sm font-bold">{money(sum)}</div>
            </div>
          ))}
        </div>
      </Card>
      {top.length > 0 && (
        <Card>
          <div className="mb-2 text-sm font-bold">گران‌ترین هزینه‌ها</div>
          {top.map((l) => (
            <div key={l.id} className="flex justify-between border-b border-line py-1.5 text-sm last:border-0">
              <span>{l.title}</span>
              <span className="text-muted">{toman(l.cost)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

const SVC_TONE = { overdue: "red", soon: "amber", ok: "green", unknown: "gray" } as const;
const SVC_LABEL = { overdue: "موعد گذشته", soon: "نزدیک موعد", ok: "در موعد", unknown: "نامشخص" } as const;

function OverviewCard({ title, emoji, count, onMore, children }: { title: string; emoji: string; count: number; onMore: () => void; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-extrabold">
            {emoji} {title}
          </h2>
          <span className="num rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] text-muted">{fa(count)}</span>
        </div>
        <button type="button" onClick={onMore} className="text-xs font-semibold text-brand hover:underline">
          مشاهدهٔ همه ←
        </button>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/* تب «همه» گاراژ: خلاصهٔ سرویس‌ها، بیمه و اسناد و آخرین تعمیرات خودروی انتخاب‌شده */
function GarageOverview({ vehicle, onGoto }: { vehicle: Vehicle; onGoto: (tab: string) => void }) {
  const periodicAll = useData("periodic");
  const datesAll = useData("dates");
  const logsAll = useData("logs");
  const today = todayISO();

  const services = useMemo(() => {
    const rank = { overdue: 0, soon: 1, ok: 2, unknown: 3 };
    return periodicAll
      .filter((p) => p.vehicleId === vehicle.id)
      .map((p) => ({ p, info: periodicInfo(p, vehicle) }))
      .sort((a, b) => rank[a.info.status] - rank[b.info.status] || b.info.pct - a.info.pct);
  }, [periodicAll, vehicle]);
  const docs = useMemo(
    () =>
      datesAll
        .filter((d) => d.vehicleId === vehicle.id)
        .map((d) => ({ d, ...dateDaysLeft(d, today) }))
        .sort((a, b) => a.days - b.days),
    [datesAll, vehicle.id, today],
  );
  const recent = useMemo(() => logsAll.filter((l) => l.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date)), [logsAll, vehicle.id]);

  const emptyRow = (text: string, tab: string) => (
    <button type="button" onClick={() => onGoto(tab)} className="w-full rounded-2xl bg-surface2 px-3 py-3 text-center text-xs text-muted transition hover:text-brand">
      {text}
    </button>
  );

  return (
    <div className="space-y-4">
      <OverviewCard title="سرویس‌های دوره‌ای" emoji="🔁" count={services.length} onMore={() => onGoto("garage-service")}>
        {services.length === 0 && emptyRow("هنوز سرویسی ثبت نشده؛ برای شروع به تب «سرویس‌های دوره‌ای» برو.", "garage-service")}
        {services.slice(0, 4).map(({ p, info }) => (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{p.emoji || "🔁"}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{p.title}</div>
              <div className="text-[11px] text-muted">
                {info.dueDate ? `موعد: ${formatJalali(info.dueDate, { short: true })}` : ""}
                {info.dueDate && info.dueKm !== undefined ? " · " : ""}
                {info.dueKm !== undefined ? `در ${money(info.dueKm)} km` : ""}
                {!info.dueDate && info.dueKm === undefined ? "موعد نامشخص" : ""}
              </div>
            </div>
            <Badge tone={SVC_TONE[info.status]}>{SVC_LABEL[info.status]}</Badge>
          </div>
        ))}
      </OverviewCard>

      <OverviewCard title="بیمه و اسناد" emoji="📄" count={docs.length} onMore={() => onGoto("garage-papers")}>
        {docs.length === 0 && emptyRow("بیمه، معاینهٔ فنی و مدارک خودرو را در تب «بیمه و اسناد» ثبت کن.", "garage-papers")}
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

      <OverviewCard title="آخرین تعمیرات" emoji="📒" count={recent.length} onMore={() => onGoto("history")}>
        {recent.length === 0 && emptyRow("هنوز تعمیری ثبت نشده؛ از تب «تاریخچه تعمیرات» شروع کن.", "history")}
        {recent.slice(0, 3).map((l) => (
          <div key={l.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-lg">{KIND_EMOJI[l.kind]}</div>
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

  const alerts = vehicle
    ? periodic
        .filter((p) => p.vehicleId === vehicle.id)
        .filter((p) => {
          const s = periodicInfo(p, vehicle).status;
          return s !== "ok" && s !== "unknown";
        }).length
    : 0;
  const maintCost = vehicle ? logs.filter((l) => l.vehicleId === vehicle.id).reduce((s, l) => s + (l.cost ?? 0), 0) : 0;

  // یک‌بار پس از به‌روزرسانی، خودروهایی که عکس نسل اشتباه یا عکس خامِ تغییررنگ‌نیافته داشتند با خط لولهٔ جدید اصلاح می‌شوند.
  useEffect(() => {
    if (!vehicles.length) return;
    const FLAG = "zy-photo-pipeline-v2";
    let cancelled = false;
    try {
      if (localStorage.getItem(FLAG)) return;
      localStorage.setItem(FLAG, "1");
    } catch {
      return;
    }
    const targets = vehicles.filter((v) => {
      if (v.photoProvider === "manual") return false;
      if (!v.photoUrl) return true;
      const oldScratchAi = v.photoProvider === "ai" && !String(v.photoQuery ?? "").startsWith("edit:");
      const wrongGeneration = /Logan_III|Logan_202|Sandero_III|Megane.*E-Tech|Dena_Mountain/i.test(`${v.photoUrl} ${v.photoSource ?? ""}`);
      const unstyledCommons = v.photoProvider === "commons";
      return oldScratchAi || wrongGeneration || unstyledCommons;
    });
    if (!targets.length) return;
    void (async () => {
      for (const target of targets) {
        if (cancelled) break;
        try {
          const photo = await trackGeneration(target.id, resolveAutomaticCarPhoto(target));
          if (!cancelled) {
            updateItem("vehicles", target.id, {
              photoUrl: photo.url,
              photoSource: photo.source,
              photoQuery: photo.query,
              photoProvider: photo.provider,
            });
          }
        } catch {}
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicles.length]);

  const vehicleItemsCount = vehicle
    ? periodic.filter((p) => p.vehicleId === vehicle.id).length + datesAll.filter((d) => d.vehicleId === vehicle.id).length + logs.filter((l) => l.vehicleId === vehicle.id).length
    : 0;
  const allCount = vehicleItemsCount + (getTemplateCount ? getTemplateCount("all", vehicle?.id) : 0);
  const templateTabs = garageArea.templates.map((t) => ({
    v: t.id,
    label: templateTabLabel(t),
    count: t.id === "garage-service" && vehicle ? alerts : getTemplateCount ? getTemplateCount(t.id, vehicle?.id) : undefined,
  }));
  /* همان نوار تب همهٔ بخش‌ها: «همه» + الگوها + (تاریخچه تعمیرات و هزینه‌ها مخصوص گاراژ) */
  const tabOptions = [
    { v: "all", label: "📋 همه", count: allCount || undefined },
    ...templateTabs,
    ...(vehicle
      ? [
          { v: "history", label: "📒 تاریخچه تعمیرات", count: logs.filter((l) => l.vehicleId === vehicle.id).length || undefined },
          { v: "costs", label: "💸 هزینه‌ها" },
        ]
      : []),
  ];
  const activeTab = !vehicle && (tab === "history" || tab === "costs") ? "all" : tab;

  return (
    <div className="space-y-4">
      {!embedded && (
        <PageHeader
          title="گاراژ"
          sub="خودروها، سرویس‌ها، تعمیرات، بیمه و هزینه‌ها"
          action={
            <Btn s="sm" onClick={() => setEdit(null)}>
              <Icon name="plus" className="h-4 w-4" /> خودروی جدید
            </Btn>
          }
        />
      )}

      {vehicles.length === 0 && (
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#5457e0] via-[#4a4dd0] to-[#2d2f8f] p-6 text-white shadow-lg shadow-[#5457e0]/20">
          <CarSilhouette color="#ffffff" className="mx-auto h-36 w-full max-w-md opacity-90" />
          <div className="mt-3 text-center">
            <div className="text-xl font-extrabold">گاراژت خالیه</div>
            <p className="mx-auto mt-1 max-w-xs text-sm text-white/80">خودرویت را اضافه کن؛ سرویس‌ها و هزینه‌هایش را دنبال می‌کنیم و می‌توانی برایش عکس هم بسازی.</p>
            <button onClick={() => setEdit(null)} className="mt-4 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#2d2f8f] shadow-lg transition active:scale-95">
              + افزودن اولین خودرو
            </button>
          </div>
        </div>
      )}

      {vehicle && (
        <>
          <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1">
            {vehicles.map((v) => {
              const on = v.id === vehicle.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setSel(v.id)}
                  aria-pressed={on}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl border py-1.5 pl-3 pr-1.5 text-sm transition active:scale-95 ${on ? "border-brand bg-brand-soft font-semibold text-brand" : "border-line bg-surface"}`}
                >
                  <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-xl bg-surface2">
                    {v.photoUrl ? <img src={v.photoUrl} alt="" className="h-full w-full object-cover" /> : <span className="text-base">🚗</span>}
                  </span>
                  {vehicleTitle(v)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setEdit(null)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-dashed border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-muted transition hover:border-brand hover:text-brand"
            >
              <Icon name="plus" className="h-4 w-4" /> خودروی جدید
            </button>
          </div>

          <GarageHero key={vehicle.id} v={vehicle} alertCount={alerts} onEdit={() => setEdit(vehicle)} onPhoto={() => setPhotoOpen(true)} />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Card className="!p-3.5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>ثبت کارکرد جدید</span>
                <span className="text-base">🧭</span>
              </div>
              <form
                className="mt-2 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (odo === undefined) return;
                  updateItem("vehicles", vehicle.id, { odometer: odo });
                  setOdo(undefined);
                  toast("کارکرد به‌روز شد");
                }}
              >
                <div className="min-w-0 flex-1">
                  <NumInput value={odo} onChange={setOdo} placeholder="کیلومتر فعلی" />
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

      {/* نوار تب‌های یکپارچهٔ گاراژ: همه + همهٔ الگوهای آماده (فعلی و آینده) + تاریخچه و هزینه‌ها */}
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
      {activeTab === "history" && vehicle && <History vehicle={vehicle} />}
      {activeTab === "costs" && vehicle && <Costs vehicle={vehicle} />}
      {activeTab !== "all" && activeTab !== "garage-service" && activeTab !== "garage-papers" && activeTab !== "history" && activeTab !== "costs" && renderTemplateTab && renderTemplateTab(activeTab, vehicle?.id)}
      {activeTab === "garage-service" && !vehicle && renderTemplateTab && renderTemplateTab("garage-service", undefined)}

      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش خودرو" : "خودروی جدید"}>
        {edit !== undefined && <VehicleForm key={edit?.id ?? "new"} initial={edit ?? undefined} onClose={() => setEdit(undefined)} onCreated={(id) => { setSel(id); setTab("garage-service"); }} />}
      </Modal>
      <Modal open={photoOpen} onClose={() => setPhotoOpen(false)} title="عکس خودرو">
        {photoOpen && vehicle && <PhotoManager vehicle={vehicle} onClose={() => setPhotoOpen(false)} />}
      </Modal>
    </div>
  );
}
