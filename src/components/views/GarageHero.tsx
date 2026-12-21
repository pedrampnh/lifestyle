"use client";
import { useState } from "react";
import type { Vehicle } from "@/lib/store";
import { colorHex, vehicleTitle } from "@/lib/vehicles";
import { fa } from "@/lib/jalali";
import { Icon, money } from "../ui";
import { safeHttpUrl } from "@/lib/validators";
import { useGenerating } from "@/lib/garage-image";
import { useCarCutout } from "@/lib/car-cutout";
import carCutoutUrl from "@/assets/car-cutout.webp";

/* سیلوئت ساده‌ی خودرو که با رنگ همان ماشین پر می‌شود؛ آخرین fallback وقتی هیچ عکسی لود نشود */
export function CarSilhouette({ color, className = "" }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 240 120" className={className} aria-hidden>
      <defs>
        <linearGradient id="zy-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#000" stopOpacity=".25" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="104" rx="104" ry="6" fill="#000" opacity=".35" />
      <path
        d="M14 88 V72 Q14 61 27 58 L58 49 Q72 25 94 23 L150 23 Q170 25 184 47 L212 55 Q228 59 228 73 V88 Z"
        fill={color}
        stroke="rgba(255,255,255,.35)"
        strokeWidth="1.5"
      />
      <path d="M14 88 V72 Q14 61 27 58 L58 49 Q72 25 94 23 L150 23 Q170 25 184 47 L212 55 Q228 59 228 73 V88 Z" fill="url(#zy-body)" />
      <path d="M80 48 Q88 34 102 33 L146 33 Q162 35 172 48 Z" fill="#0b1020" opacity=".55" />
      <path d="M96 48 L100 36 M124 48 L124 33" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
      <rect x="219" y="63" width="9" height="6" rx="2" fill="#fff6c9" />
      <rect x="12" y="66" width="7" height="6" rx="2" fill="#ff4d4d" />
      <circle cx="62" cy="88" r="17" fill="#111" />
      <circle cx="62" cy="88" r="8" fill="#c9ced8" />
      <circle cx="182" cy="88" r="17" fill="#111" />
      <circle cx="182" cy="88" r="8" fill="#c9ced8" />
    </svg>
  );
}

type Props = {
  v: Vehicle;
  alertCount: number;
  onEdit: () => void;
  onPhoto: () => void;
};

/* هدر تصویری گاراژ: خودرو به‌صورت برش‌خورده (بدون پس‌زمینه) روی صحنهٔ گرادیانی با سایهٔ نرم کف.
 * عکس واقعی/ساختگی کاربر ابتدا از خط لولهٔ حذف پس‌زمینه رد می‌شود و نتیجه کش می‌شود؛
 * اگر برش ممکن نبود، همان عکس اصلی تمام‌قاب نشان داده می‌شود و بدون عکس، برش پیش‌فرض برنامه. */
export function GarageHero({ v, alertCount, onEdit, onPhoto }: Props) {
  // وضعیت خطای عکس قبلی را به عکس جدید منتقل نکن؛ عکس با تغییر src دوباره لود می‌شود.
  const [imageState, setImageState] = useState<{ src: string | null; loaded: boolean; failed: boolean }>({ src: null, loaded: false, failed: false });
  const generating = useGenerating(v.id);
  const photoSrc = v.photoUrl ?? null;
  const cutout = useCarCutout(photoSrc, !!photoSrc);
  const currentImage = imageState.src === photoSrc ? imageState : { src: photoSrc, loaded: false, failed: false };
  const loaded = currentImage.loaded;
  const failed = currentImage.failed;
  const hex = colorHex(v.color);
  const title = vehicleTitle(v);
  const hasPhoto = !!photoSrc && !failed;
  const showCutout = hasPhoto && cutout.status === "ready" && !!cutout.url;
  const showOriginal = hasPhoto && !showCutout; // در حال پردازش یا ناموفق: همان عکس اصلی
  const specs = [...new Set([v.brand, v.model, v.year ? `مدل ${fa(v.year)}` : "", v.fuel].filter(Boolean))];

  return (
    <section className="relative isolate overflow-hidden rounded-[20px] bg-[#14182e] text-white shadow-md shadow-black/10">
      <div className="relative h-72 w-full md:h-96">
        {/* صحنه: گرادیان پایه + نور رنگ خودرو */}
        <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse 90% 70% at 50% 30%, ${hex}30 0%, transparent 60%), linear-gradient(180deg, #1a1f3a 0%, #14182e 55%, #0d0f1f 100%)` }} aria-hidden />
        <div className="absolute -top-16 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-50 blur-3xl" style={{ background: hex }} aria-hidden />

        {showCutout || !hasPhoto ? (
          /* نمایش برش‌خوردهٔ شناور با سایهٔ نرم کف (عکس پردازش‌شده یا تصویر پیش‌فرض برنامه) */
          <div className="absolute inset-0" aria-hidden={!hasPhoto}>
            <div
              className="absolute left-1/2 top-[52%] h-[46%] w-[80%] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 blur-2xl"
              style={{ background: `radial-gradient(ellipse, ${hex}44 0%, transparent 70%)` }}
            />
            {/* سایهٔ نرم زیر خودرو تا روی صحنه بنشیند و معلق به نظر نرسد */}
            <div className="absolute bottom-[13%] left-1/2 h-[7%] w-[58%] max-w-md -translate-x-1/2 rounded-[50%] bg-black/60 blur-md md:bottom-[15%]" />
            <div className="absolute bottom-[13.5%] left-1/2 h-[4%] w-[40%] max-w-sm -translate-x-1/2 rounded-[50%] bg-black/70 blur-sm md:bottom-[15.5%]" />
            <img
              src={showCutout ? cutout.url! : carCutoutUrl}
              alt={hasPhoto ? title : ""}
              draggable={false}
              onError={hasPhoto ? () => setImageState({ src: photoSrc, loaded: false, failed: true }) : undefined}
              className="absolute bottom-[15%] left-1/2 w-[78%] max-w-xl -translate-x-1/2 object-contain opacity-100 drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)] md:bottom-[17%]"
            />
          </div>
        ) : null}

        {showOriginal ? (
          <>
            {!loaded && <div className="absolute inset-0 animate-pulse bg-white/5" />}
            <img
              src={v.photoUrl}
              alt={title}
              onLoad={() => setImageState({ src: photoSrc, loaded: true, failed: false })}
              onError={() => setImageState({ src: photoSrc, loaded: false, failed: true })}
              className={`absolute inset-0 h-full w-full object-cover transition duration-700 ${loaded ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
            />
            {cutout.status === "busy" && (
              <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2.5 py-1 text-[10px] text-white/90 backdrop-blur">در حال آماده‌سازی نمای برش‌خورده…</span>
            )}
          </>
        ) : null}

        {generating && (
          <div className="absolute inset-x-0 top-16 z-10 flex justify-center" role="status" aria-live="polite">
            <span className="animate-pulse rounded-full bg-black/60 px-4 py-1.5 text-xs font-medium backdrop-blur-md">✨ در حال ساخت عکس خودرو…</span>
          </div>
        )}

        {/* لایهٔ خوانایی متن */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0f1f] via-[#0d0f1f]/55 to-transparent" aria-hidden />

        {/* بالای کارت */}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPhoto}
              className="flex min-h-10 items-center gap-1.5 rounded-xl bg-black/40 px-3 py-1.5 text-xs font-medium backdrop-blur-md transition hover:bg-white/25 active:scale-95"
            >
              <Icon name="camera" className="h-4 w-4" />
              {hasPhoto ? "تغییر عکس" : "افزودن عکس"}
            </button>
          </div>
          <button
            type="button"
            onClick={onEdit}
            aria-label="ویرایش خودرو"
            className="grid size-10 place-items-center rounded-xl bg-black/40 backdrop-blur-md transition hover:bg-white/25 active:scale-95"
          >
            <Icon name="edit" className="h-4 w-4" />
          </button>
        </div>

        {/* پایین کارت: مشخصات */}
        <div className="absolute inset-x-0 bottom-0 p-4 md:p-7">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-white/70">
                <span className="inline-block h-2.5 w-2.5 rounded-full ring-2 ring-white/40" style={{ background: hex }} />
                <span className="truncate">{v.color || "بدون رنگ"}</span>
              </div>
              <h2 className="truncate text-xl font-extrabold drop-shadow-md md:text-3xl" title={title}>{title}</h2>
              {specs.length > 0 && (
                <div className="mt-1 truncate text-xs text-white/90">{specs.join(" · ")}</div>
              )}
            </div>
            {v.plate && (
              <div className="max-w-[53%] shrink-0 truncate rounded-md border border-slate-800 bg-white px-2 py-1 text-center text-xs font-bold text-slate-900 shadow-lg">
                {fa(v.plate)}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
            <div>
              <div className="text-[11px] text-white/80">کارکرد فعلی</div>
              <div className="text-lg font-extrabold tabular-nums md:text-2xl">
                {money(v.odometer)} <span className="text-xs font-normal text-white/85">کیلومتر</span>
              </div>
            </div>
            {alertCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-3 py-1 text-xs font-bold text-red-200 ring-1 ring-red-400/40">
                <span className="size-1.5 animate-pulse rounded-full bg-red-400" />
                {fa(alertCount)} مورد نیاز به توجه
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                <Icon name="check" className="h-3.5 w-3.5" />
                سرویس فوری نداری
              </span>
            )}
          </div>
        </div>
      </div>

      {hasPhoto && v.photoProvider === "commons" && safeHttpUrl(v.photoSource) ? (
        <a
          href={safeHttpUrl(v.photoSource)}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 left-3 z-10 text-[9px] text-white/40 transition hover:text-white/80"
        >
          منبع عکس
        </a>
      ) : null}
    </section>
  );
}
