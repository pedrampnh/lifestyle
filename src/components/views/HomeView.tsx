"use client";
import { useState } from "react";
import { addItem, removeItem, updateItem, useData, type HomeItem } from "@/lib/store";
import { addDays, fa, formatJalali, todayISO } from "@/lib/jalali";
import { Badge, Btn, DateInput, Field, Form, Icon, IconBtn, Modal, NumInput, Stat, confirmDelete, inputCls, toast } from "../ui";

/* وسایل خانه با سرویس دوره‌ای و گارانتی؛ مثل گاراژ، هر وسیله تاریخ سرویس و گارانتی خودش را دارد */
export const HOME_KINDS: { label: string; emoji: string; service?: number }[] = [
  { label: "یخچال", emoji: "🧊", service: 365 },
  { label: "ماشین لباسشویی", emoji: "🧺", service: 180 },
  { label: "ماشین ظرفشویی", emoji: "🍽️", service: 180 },
  { label: "کولر گازی", emoji: "❄️", service: 180 },
  { label: "پکیج / بویلر", emoji: "🔥", service: 365 },
  { label: "آبگرمکن", emoji: "🚿", service: 365 },
  { label: "اجاق گاز", emoji: "🍳", service: 365 },
  { label: "جاروبرقی", emoji: "🧹", service: 180 },
  { label: "تصفیه‌کنندهٔ آب", emoji: "💧", service: 180 },
  { label: "تلویزیون", emoji: "📺" },
  { label: "آیفون / دوربین", emoji: "📹" },
  { label: "مایکروفر / سرخ‌کن", emoji: "🥘" },
  { label: "سیستم گرمایشی / رادیاتور", emoji: "🌡️", service: 365 },
  { label: "مبلمان و چوب‌بست", emoji: "🛋️" },
  { label: "سایر", emoji: "🔧" },
];

export const HOME_BRANDS = ["ال‌جی", "سامسونگ", "پارس خزر", "پاکشوما", "ایده‌آل", "دوو", "بوش", "زانوسی", "مایدیا", "جی‌پلاس", "آریا", "سایر"];
export const HOME_LOCATIONS = ["آشپزخانه", "پذیرایی", "اتاق خواب", "حمام", "سرویس بهداشتی", "راهرو", "تراس", "انباری", "پارکینگ", "حیاط"];

const OTHER = "__other";
const kindOf = (label: string) => HOME_KINDS.find((k) => k.label === label) ?? HOME_KINDS[HOME_KINDS.length - 1];

const dayDiff = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const dayLabel = (n: number) => (n === 0 ? "امروز" : n < 0 ? `${fa(-n)} روز پیش` : `${fa(n)} روز دیگر`);

/* انتخاب از فهرست، با گزینهٔ «سایر» برای تایپ دستی (همان الگوی فیلد سازنده در گاراژ) */
function PickOrType({ value, options, onChange, placeholder }: { value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  const [custom, setCustom] = useState(!!value && !options.includes(value));
  return (
    <div className="space-y-2">
      <select
        className={inputCls}
        value={custom ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="">— انتخاب —</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTHER}>سایر (تایپ کنید)</option>
      </select>
      {custom && <input className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />}
    </div>
  );
}

export function HomeForm({ initial, onClose }: { initial?: HomeItem; onClose: () => void }) {
  const [f, setF] = useState({
    kind: initial?.kind ?? "",
    name: initial?.name ?? "",
    brand: initial?.brand ?? "",
    model: initial?.model ?? "",
    location: initial?.location ?? "",
    purchaseDate: initial?.purchaseDate,
    warrantyUntil: initial?.warrantyUntil,
    serviceEveryDays: initial?.serviceEveryDays,
    lastServiceDate: initial?.lastServiceDate,
    cost: initial?.cost,
    notes: initial?.notes ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  return (
    <Form
      onSubmit={() => {
        if (!f.kind) return toast("نوع وسیله را انتخاب کن");
        if (f.purchaseDate && f.warrantyUntil && f.purchaseDate > f.warrantyUntil) return toast("پایان گارانتی باید بعد از تاریخ خرید باشد.");
        if (f.lastServiceDate && f.lastServiceDate > todayISO()) return toast("آخرین سرویس نمی‌تواند در آینده باشد.");
        const data = {
          kind: f.kind,
          name: f.name.trim() || f.kind,
          brand: f.brand.trim() || undefined,
          model: f.model.trim() || undefined,
          location: f.location.trim() || undefined,
          purchaseDate: f.purchaseDate,
          warrantyUntil: f.warrantyUntil,
          serviceEveryDays: f.serviceEveryDays,
          lastServiceDate: f.lastServiceDate,
          cost: f.cost,
          notes: f.notes.trim() || undefined,
        };
        if (initial) updateItem("homeItems", initial.id, data);
        else addItem("homeItems", data);
        toast("اطلاعات وسیله ثبت شد.");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete("این وسیله و تاریخچهٔ سرویسش حذف شود؟")) {
                removeItem("homeItems", initial.id);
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
        <Field label="نوع وسیله">
          <select
            className={inputCls}
            value={f.kind}
            onChange={(e) => {
              const k = kindOf(e.target.value);
              setF((s) => ({
                ...s,
                kind: e.target.value,
                name: s.name === s.kind ? e.target.value : s.name,
                serviceEveryDays: s.serviceEveryDays === kindOf(s.kind).service ? k.service : s.serviceEveryDays ?? k.service,
              }));
            }}
          >
            <option value="">— انتخاب —</option>
            {HOME_KINDS.map((k) => (
              <option key={k.label} value={k.label}>
                {k.emoji} {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="نام دلخواه" hint="مثلاً یخچال آشپزخانه">
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="اگر خالی بماند، نوع وسیله است" />
        </Field>
        <Field label="برند">
          <PickOrType value={f.brand} options={HOME_BRANDS} onChange={(v) => set("brand", v)} placeholder="نام برند" />
        </Field>
        <Field label="مدل">
          <input className={inputCls} value={f.model} onChange={(e) => set("model", e.target.value)} placeholder="مثلاً GR-B219" />
        </Field>
        <Field label="محل نصب">
          <PickOrType value={f.location} options={HOME_LOCATIONS} onChange={(v) => set("location", v)} placeholder="مثلاً بالکن" />
        </Field>
        <Field label="هزینه خرید">
          <NumInput value={f.cost} onChange={(n) => set("cost", n)} placeholder="تومان" />
        </Field>
        <Field label="تاریخ خرید">
          <DateInput value={f.purchaseDate} onChange={(v) => set("purchaseDate", v)} clearable />
        </Field>
        <Field label="پایان گارانتی">
          <DateInput value={f.warrantyUntil} onChange={(v) => set("warrantyUntil", v)} clearable />
        </Field>
        <Field label="سرویس هر (روز)" hint="خالی یعنی سرویس دوره‌ای ندارد">
          <NumInput value={f.serviceEveryDays} onChange={(n) => set("serviceEveryDays", n)} money={false} suffix="روز" />
        </Field>
        <Field label="آخرین سرویس">
          <DateInput value={f.lastServiceDate} onChange={(v) => set("lastServiceDate", v)} clearable />
        </Field>
      </div>
      <Field label="یادداشت">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="شماره سریال، نوع فیلتر، نمایندگی…" />
      </Field>
    </Form>
  );
}

export function HomeItemsSection({ compact = false }: { compact?: boolean } = {}) {
  const items = useData("homeItems");
  const [edit, setEdit] = useState<HomeItem | "new" | undefined>(undefined);
  const today = todayISO();

  const serviceInfo = (h: HomeItem) => {
    if (!h.serviceEveryDays) return null;
    if (!h.lastServiceDate) return { days: null as number | null, next: null as string | null };
    const next = addDays(h.lastServiceDate, h.serviceEveryDays);
    return { days: dayDiff(today, next), next };
  };
  const warrantyDays = (h: HomeItem) => (h.warrantyUntil ? dayDiff(today, h.warrantyUntil) : null);

  const sorted = [...items].sort((a, b) => (a.location ?? "~").localeCompare(b.location ?? "~", "fa") || a.name.localeCompare(b.name, "fa"));
  const serviceDue = items.filter((h) => {
    const s = serviceInfo(h);
    return s && (s.days === null || s.days <= 14);
  }).length;
  const warrantyEnding = items.filter((h) => {
    const d = warrantyDays(h);
    return d !== null && d >= 0 && d <= 60;
  }).length;

  return (
    <section className="area-section space-y-4">
      {!compact && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="وسایل خانه" value={fa(items.length)} emoji="🏠" tone="brand" />
          <Stat label="سرویس نزدیک" value={fa(serviceDue)} emoji="🔧" tone={serviceDue ? "amber" : "green"} />
          <Stat label="گارانتی رو به پایان" value={fa(warrantyEnding)} emoji="🛡️" tone={warrantyEnding ? "red" : "green"} />
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 text-base font-extrabold">وسایل و بخش‌های خانه</h2>
        <Btn s="sm" v="soft" className="shrink-0 whitespace-nowrap" aria-label="افزودن وسیله" onClick={() => setEdit("new")}>
          <Icon name="plus" className="h-4 w-4" /> افزودن<span className="hidden sm:inline"> وسیله</span>
        </Btn>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm leading-7 text-muted">هنوز وسیله‌ای ثبت نکرده‌ای. یخچال، کولر یا وسایل دیگر را اضافه کن تا تاریخ سرویس و پایان گارانتی آن‌ها یادت بماند.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sorted.map((h) => {
            const kind = kindOf(h.kind);
            const s = serviceInfo(h);
            const wd = warrantyDays(h);
            return (
              <article key={h.id} className="min-w-0 rounded-2xl border border-line bg-surface p-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-2xl">{kind.emoji}</div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 font-extrabold">{h.name}</div>
                    <div className="truncate text-xs text-muted">
                      {[h.kind, h.brand, h.model, h.location].filter(Boolean).join(" • ")}
                    </div>
                  </div>
                  <IconBtn name="edit" label={`ویرایش ${h.name}`} onClick={() => setEdit(h)} />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s === null ? (
                    <Badge tone="gray">بدون سرویس دوره‌ای</Badge>
                  ) : s.days === null ? (
                    <Badge tone="amber">اولین سرویس را ثبت کن</Badge>
                  ) : s.days < 0 ? (
                    <Badge tone="red">سرویس {fa(-s.days)} روز گذشته</Badge>
                  ) : s.days <= 14 ? (
                    <Badge tone="amber">سرویس تا {fa(s.days)} روز دیگر</Badge>
                  ) : (
                    <Badge tone="green">سرویس بعدی: {formatJalali(s.next)}</Badge>
                  )}
                  {wd === null ? (
                    <Badge tone="gray">گارانتی ثبت نشده</Badge>
                  ) : wd < 0 ? (
                    <Badge tone="gray">گارانتی تمام شده</Badge>
                  ) : wd <= 60 ? (
                    <Badge tone="red">گارانتی {dayLabel(wd)} تمام می‌شود</Badge>
                  ) : (
                    <Badge tone="blue">گارانتی تا {formatJalali(h.warrantyUntil)}</Badge>
                  )}
                </div>

                {h.notes && <p className="mt-2 line-clamp-3 text-xs leading-6 text-muted">{h.notes}</p>}

                {s && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                    <span>آخرین سرویس: {h.lastServiceDate ? formatJalali(h.lastServiceDate) : "ثبت نشده"}</span>
                    <Btn
                      v="soft"
                      s="sm"
                      className="whitespace-nowrap"
                      onClick={() => {
                        updateItem("homeItems", h.id, { lastServiceDate: today });
                        toast("سرویس امروز ثبت شد ✅");
                      }}
                    >
                      ثبت سرویس امروز
                    </Btn>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit && edit !== "new" ? "ویرایش وسیله" : "وسیلهٔ جدید"}>
        {edit !== undefined && <HomeForm initial={edit === "new" ? undefined : edit} onClose={() => setEdit(undefined)} />}
      </Modal>
    </section>
  );
}
