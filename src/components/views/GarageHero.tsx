"use client";
import { useEffect, useState } from "react";
import type { Vehicle } from "@/lib/store";
import { colorHex, vehicleTitle } from "@/lib/vehicles";
import { fa } from "@/lib/jalali";
import { Icon, IconBtn, money, toast } from "../ui";
import { safeHttpUrl } from "@/lib/validators";
import { PHOTO_FAILED_MESSAGE, useGenerating } from "@/lib/garage-image";
import { cutoutAvailable, cutoutFailureOf, ensureCarCutout, generateCarPhoto, isCutout } from "@/lib/car-studio";

type Props = {
  v: Vehicle;
  onEdit: () => void;
  onPhoto: () => void;
};

/* نمای خودرو بدون کادر: خودروی بریده‌شده مستقیم روی پس‌زمینهٔ صفحه، فقط با سایهٔ نرم زیر لاستیک‌ها.
 * برش خودکار است و دکمه‌ای برای آن وجود ندارد. */
export function GarageHero({ v, onEdit, onPhoto }: Props) {
  const busy = useGenerating(v.id);
  const cut = isCutout(v);
  const title = vehicleTitle(v);
  const details = [v.color, v.year ? `مدل ${fa(v.year)}` : "", v.fuel].filter(Boolean).join(" · ");
  const source = v.photoProvider !== "manual" ? safeHttpUrl(v.photoSource) : undefined;
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const failure = cutoutFailureOf(v.id);

  useEffect(() => {
    if (!busy) ensureCarCutout(v);
  }, [v, busy]);

  // فقط برای عکس برش‌نخورده: آیا سرویس برش فعال است؟
  useEffect(() => {
    if (!v.photoUrl || cut) return;
    let alive = true;
    void cutoutAvailable().then((ok) => {
      if (alive) setAiReady(ok);
    });
    return () => {
      alive = false;
    };
  }, [v.photoUrl, cut]);

  const canGenerate = Boolean(v.brand || v.brandEn || v.model);
  const generate = () => {
    generateCarPhoto(v.id, v).then(
      (r) => toast(r.warning ?? (r.cut ? "عکس خودرو آماده شد ✨" : "عکس خودرو ثبت شد.")),
      (e) => toast(e instanceof Error ? e.message : PHOTO_FAILED_MESSAGE),
    );
  };

  return (
    <section aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-extrabold md:text-3xl" title={title}>
            {title}
          </h2>
          {details && (
            <p className="mt-1 flex items-center gap-2 text-xs text-muted">
              {v.color && <span className="size-2.5 shrink-0 rounded-full ring-1 ring-line" style={{ background: colorHex(v.color) }} />}
              <span className="truncate">{details}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center">
          <IconBtn name="camera" label="عکس خودرو" onClick={onPhoto} />
          <IconBtn name="edit" label="ویرایش خودرو" onClick={onEdit} />
        </div>
      </div>

      {v.photoUrl ? (
        <div className="relative mx-auto mt-2 aspect-[15/8] w-full max-w-2xl">
          {/* سایه هم‌تراز با خط زمین قالب (۶۰۰ از ۶۴۰)؛ فقط برای خودروی بریده‌شده */}
          {cut && <div aria-hidden className="absolute bottom-[2%] left-[12%] right-[12%] h-[8%] rounded-[50%] bg-black/20 blur-md dark:bg-black/55" />}
          <img
            src={v.photoUrl}
            alt={title}
            draggable={false}
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${cut ? "object-contain" : "rounded-3xl object-cover"} ${
              busy ? "opacity-40" : ""
            }`}
          />
          {busy && (
            <div role="status" className="absolute inset-0 grid place-items-center">
              <span className="animate-pulse rounded-full bg-brand-soft px-4 py-2 text-xs font-bold text-brand">در حال جدا کردن خودرو از پس‌زمینه…</span>
            </div>
          )}
        </div>
      ) : (
        /* بدون عکس: هیچ تصویر پیش‌فرضی نشان داده نمی‌شود */
        <div className="mx-auto my-4 flex max-w-md flex-col items-center gap-3 py-6 text-center">
          {busy ? (
            <span role="status" className="animate-pulse rounded-full bg-brand-soft px-4 py-2 text-xs font-bold text-brand">در حال ساخت عکس خودرو…</span>
          ) : (
            <>
              <p className="text-xs leading-6 text-muted">برای این خودرو هنوز عکسی نیست.</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {canGenerate && (
                  <button type="button" onClick={generate} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-brand-ink transition active:scale-95">
                    <Icon name="spark" className="h-4 w-4" /> ساخت عکس با هوش مصنوعی
                  </button>
                )}
                <button type="button" onClick={onPhoto} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-soft px-4 text-xs font-bold text-brand transition active:scale-95">
                  <Icon name="camera" className="h-4 w-4" /> آپلود عکس
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* وضعیت واقعی، نه درخواست تأیید: تا وقتی سرویس برش فعال نشده، عکس اصلی سالم می‌ماند */}
      {v.photoUrl && !cut && !busy && aiReady !== null && (aiReady === false || failure) && (
        <p className="mt-2 text-center text-[11px] leading-5 text-muted">
          {aiReady === false
            ? "برش هوش مصنوعی هنوز فعال نیست (اتصال IMAGES در Worker)؛ با فعال شدنش همین عکس خودکار بریده می‌شود."
            : `این عکس بریده نشد: ${failure}.`}
        </p>
      )}

      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <div className="text-[11px] text-muted">کارکرد فعلی</div>
          <div className="text-xl font-extrabold tabular-nums">
            {money(v.odometer)} <span className="text-xs font-normal text-muted">کیلومتر</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col items-end gap-1">
          {v.plate && <div className="max-w-full truncate rounded-md border border-line px-2 py-1 text-xs font-bold">{fa(v.plate)}</div>}
          {source && (
            <a href={source} target="_blank" rel="noreferrer" className="text-[10px] text-muted hover:text-brand">
              منبع عکس مرجع
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
