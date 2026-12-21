"use client";
import { useState } from "react";
import type { Vehicle } from "@/lib/store";
import { colorHex, vehicleTitle } from "@/lib/vehicles";
import { fa } from "@/lib/jalali";
import { Icon, money } from "../ui";
import { safeHttpUrl } from "@/lib/validators";
import { useGenerating } from "@/lib/garage-image";

/* سیلوئت ساده‌ی خودرو که با رنگ همان ماشین پر می‌شود؛ وقتی عکسی پیدا نشود نشان داده می‌شود */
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

/* هدر تصویری گاراژ: عکس خودرو، مشخصات، پلاک و کارکرد روی یک کارت بزرگ */
export function GarageHero({ v, alertCount, onEdit, onPhoto }: Props) {
  // وضعیت خطای عکس قبلی را به عکس جدید منتقل نکن؛ عکس با تغییر src دوباره لود می‌شود.
  const [imageState, setImageState] = useState<{ src: string | null; loaded: boolean; failed: boolean }>({ src: null, loaded: false, failed: false });
  const generating = useGenerating(v.id);
  const photoSrc = v.photoUrl ?? null;
  const currentImage = imageState.src === photoSrc ? imageState : { src: photoSrc, loaded: false, failed: false };
  const loaded = currentImage.loaded;
  const failed = currentImage.failed;
  const hex = colorHex(v.color);
  const title = vehicleTitle(v);
  const hasPhoto = !!photoSrc && !failed;
  const specs = [v.brand, v.model, v.year ? `مدل ${fa(v.year)}` : "", v.fuel].filter(Boolean) as string[];

  return (
    <section className="relative isolate overflow-hidden rounded-[28px] bg-[#0d0f1f] text-white shadow-2xl shadow-black/30 ring-1 ring-white/10">
      <div className="relative h-72 w-full md:h-96">
        {/* نور رنگ خودرو پشت صحنه */}
        <div className="absolute -top-16 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-50 blur-3xl" style={{ background: hex }} aria-hidden />

        {hasPhoto ? (
          <>
            {!loaded && <div className="absolute inset-0 animate-pulse bg-white/5" />}
            <img
              src={v.photoUrl}
              alt={title}
              onLoad={() => setImageState({ src: photoSrc, loaded: true, failed: false })}
              onError={() => setImageState({ src: photoSrc, loaded: false, failed: true })}
              className={`absolute inset-0 h-full w-full object-cover transition duration-700 ${loaded ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
            />
          </>
        ) : (
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 42%, ${hex}66 0%, #0d0f1f 70%)` }}>
            <CarSilhouette color={hex} className="absolute left-1/2 top-[34%] w-[68%] max-w-lg -translate-x-1/2 drop-shadow-2xl" />
          </div>
        )}

        {generating && (
          <div className="absolute inset-x-0 top-16 z-10 flex justify-center" role="status" aria-live="polite">
            <span className="animate-pulse rounded-full bg-black/60 px-4 py-1.5 text-xs font-medium backdrop-blur-md">✨ در حال ساخت عکس خودرو…</span>
          </div>
        )}

        {/* لایهٔ خوانایی متن */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0f1f] via-[#0d0f1f]/70 to-black/25" aria-hidden />

        {/* بالای کارت */}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPhoto}
              className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium backdrop-blur-md transition hover:bg-white/25 active:scale-95"
            >
              <Icon name="camera" className="h-4 w-4" />
              {hasPhoto ? "تغییر عکس" : "افزودن عکس"}
            </button>
            {!hasPhoto && <span className="rounded-full bg-black/30 px-2.5 py-1 text-[11px] text-white/80 backdrop-blur-md">عکسی ثبت نشده</span>}
          </div>
          <button
            type="button"
            onClick={onEdit}
            aria-label="ویرایش خودرو"
            className="grid h-9 w-9 place-items-center rounded-full bg-white/15 backdrop-blur-md transition hover:bg-white/25 active:scale-95"
          >
            <Icon name="edit" className="h-4 w-4" />
          </button>
        </div>

        {/* پایین کارت: مشخصات */}
        <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-white/70">
                <span className="inline-block h-2.5 w-2.5 rounded-full ring-2 ring-white/40" style={{ background: hex }} />
                {v.color || "بدون رنگ"}
              </div>
              <h1 className="truncate text-3xl font-black tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,.6)] md:text-4xl">{title}</h1>
              {specs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  {specs.map((s) => (
                    <span key={s} className="rounded-md bg-white/15 px-2 py-0.5 backdrop-blur-sm">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {v.plate && (
              <div className="shrink-0 rounded-md border-2 border-slate-800 bg-white px-2.5 py-1 text-center font-mono text-sm font-bold tracking-wider text-slate-900 shadow-lg">
                {fa(v.plate)}
              </div>
            )}
          </div>

          <div className="mt-4 flex items-end justify-between border-t border-white/15 pt-3">
            <div>
              <div className="text-[11px] text-white/60">کارکرد فعلی</div>
              <div className="text-2xl font-extrabold tabular-nums">
                {money(v.odometer)} <span className="text-sm font-normal text-white/70">km</span>
              </div>
            </div>
            {alertCount > 0 ? (
              <span className="rounded-full bg-red-500/90 px-3 py-1 text-xs font-bold shadow-lg shadow-red-900/40">⚠️ {fa(alertCount)} مورد نیاز به توجه</span>
            ) : (
              <span className="rounded-full bg-emerald-500/90 px-3 py-1 text-xs font-bold shadow-lg shadow-emerald-900/40">✓ همه‌چیز سر موعد است</span>
            )}
          </div>
        </div>
      </div>

      {hasPhoto && v.photoProvider === "commons" && safeHttpUrl(v.photoSource) ? (
        <a
          href={safeHttpUrl(v.photoSource)}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 left-3 text-[9px] text-white/40 transition hover:text-white/80"
        >
          منبع عکس
        </a>
      ) : null}
    </section>
  );
}
