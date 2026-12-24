"use client";
import { useRef, useState } from "react";
import type { Vehicle } from "@/lib/store";
import { colorHex, vehicleTitle } from "@/lib/vehicles";
import { fa } from "@/lib/jalali";
import { Icon, IconBtn, toast } from "../ui";
import { safeHttpUrl } from "@/lib/validators";
import { PHOTO_FAILED_MESSAGE, useGenerating } from "@/lib/garage-image";
import { generateCarPhoto, isCutout, photoIssue, saveOwnCarPhoto } from "@/lib/car-studio";

type Props = {
  v: Vehicle;
  onEdit: () => void;
  onPhoto: () => void;
};

// Anchor the soft shadow to the low points of the tires, even on angled shots.
// The shadow is a display layer and is never baked into a saved cutout.
function ground(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  let pixels;
  try {
    pixels = ctx.getImageData(0, 0, width, height).data;
  } catch { return; }
  finally { ctx.clearRect(0, 0, width, height); }
  const edge = new Uint16Array(width);
  for (let x = 0; x < width; x++) {
    for (let y = height - 1; y > height * 0.67; y--) {
      if (pixels[(y * width + x) * 4 + 3] > 150) { edge[x] = y; break; }
    }
  }
  const contacts: { x: number; y: number; r: number }[] = [];
  const reach = Math.round(width / 15);
  for (let x = 1; x < width - 1; x++) {
    const y = edge[x];
    if (!y || y < Math.max(...edge.subarray(Math.max(0, x - reach), x + reach))) continue;
    if (y - (edge[x - reach] || 0) < 3 || y - (edge[x + reach] || 0) < 3) continue;
    let left = x, right = x;
    while (edge[left - 1] >= y - 2) left--;
    while (edge[right + 1] >= y - 2) right++;
    if (right - left > 4 && right - left < width / 4) contacts.push({ x: (left + right) / 2, y, r: right - left });
    x = right;
  }
  function shade(x: number, y: number, rx: number, ry: number, angle = 0) {
    if (!ctx) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    paint.addColorStop(0, ry > 4 ? "rgba(0,0,0,.42)" : "rgba(0,0,0,.72)");
    paint.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = paint;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  contacts.forEach(({ x, y, r }, i) => {
    shade(x, y, 1.35 * r, 3.2);
    const prev = contacts[i - 1];
    if (prev) shade((x + prev.x) / 2, (y + prev.y) / 2 - 4, (x - prev.x) * 0.8, 12, Math.atan2(y - prev.y, x - prev.x));
  });
}

/* نمای خودرو بدون کادر: مستقیم روی پس‌زمینهٔ صفحه، فقط با سایهٔ نرم زیر لاستیک‌ها */
export function GarageHero({ v, onEdit, onPhoto }: Props) {
  const busy = useGenerating(v.id);
  const file = useRef<HTMLInputElement>(null);
  const shadow = useRef<HTMLCanvasElement>(null);
  const [invalid, setInvalid] = useState<string>();
  const title = vehicleTitle(v);
  const details = [v.color, v.year ? `مدل ${fa(v.year)}` : "", v.fuel].filter(Boolean).join(" · ");
  const source = v.photoProvider !== "manual" ? safeHttpUrl(v.photoSource) : undefined;
  const issue = invalid && invalid === v.photoUrl ? "تصویر ذخیره‌شده باز نشد." : photoIssue(v);
  const ready = isCutout(v) && !issue;
  const pending = busy || (!!v.photoUrl && !ready && !issue);
  const canGenerate = Boolean(v.brand || v.brandEn || v.model);
  const prepare = async (upload?: File) => {
    try {
      const r = await (upload ? saveOwnCarPhoto(v.id, upload) : generateCarPhoto(v.id, v));
      if (!r.cancelled) toast(r.warning ?? "عکس خودرو آماده شد.");
    } catch {
      toast(PHOTO_FAILED_MESSAGE);
    }
  };

  return (
    <section aria-label={title} aria-busy={pending}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-extrabold leading-relaxed md:text-[32px]" title={title}>
            <bdi>{title}</bdi>
          </h2>
          {details && (
            <p className="mt-0.5 flex items-center gap-2 text-[13px] text-muted">
              {v.color && <span className="size-2.5 shrink-0 rounded-full ring-1 ring-line" style={{ background: colorHex(v.color) }} />}
              <span className="truncate">{details}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <IconBtn name="camera" label="عکس خودرو" onClick={onPhoto} className="rounded-xl border border-line bg-surface" />
          <IconBtn name="edit" label="ویرایش خودرو" onClick={onEdit} className="rounded-xl border border-line bg-surface" />
        </div>
      </div>

      {ready ? (
        <button type="button" onClick={onPhoto} aria-label={`نمایش عکس ${title}`} className="anim-fade relative mx-auto block aspect-[15/8] w-full max-w-[40rem] origin-bottom rounded-xl transition-transform duration-300 motion-safe:hover:scale-[1.012]">
          <span aria-hidden className="absolute inset-x-[9%] bottom-[9%] h-[16%] rounded-[50%] bg-black/20 blur-xl dark:bg-black/60" />
          <canvas aria-hidden ref={shadow} width={360} height={192} className="absolute inset-0 h-full w-full opacity-80 dark:opacity-100" />
          <img
            key={v.photoQuery}
            src={v.photoUrl}
            alt={title}
            draggable={false}
            onError={() => setInvalid(v.photoUrl)}
            onLoad={event => { if (shadow.current) ground(shadow.current, event.currentTarget); }}
            className="anim-fade absolute inset-0 h-full w-full object-contain"
          />
        </button>
      ) : !pending && (
        <div className="mx-auto my-4 flex max-w-md flex-col items-center gap-3 py-6 text-center">
          <p className="text-sm leading-6 text-muted" role="status">{issue || "برای این خودرو هنوز عکسی نیست."}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {canGenerate && (
              <button type="button" onClick={() => void prepare()} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-brand-ink transition active:scale-95">
                <Icon name="spark" className="h-4 w-4" /> ساخت عکس با هوش مصنوعی
              </button>
            )}
            <button type="button" onClick={() => file.current?.click()} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand-soft px-4 text-xs font-bold text-brand transition active:scale-95">
              <Icon name="upload" className="h-4 w-4" /> آپلود عکس
            </button>
            <input ref={file} hidden type="file" accept="image/*" onChange={event => {
              const selected = event.target.files?.[0];
              if (selected) void prepare(selected);
              event.target.value = "";
            }} />
          </div>
        </div>
      )}
      {pending && <div role="status" className={`flex items-center justify-center gap-2 text-xs text-muted ${ready ? "py-1" : "mx-auto aspect-[15/8] w-full max-w-[40rem]"}`}>
        <span className="size-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" aria-hidden />
        در حال آماده‌سازی عکس خودرو…
      </div>}

      {(v.plate || source) && <div className="mt-2 flex items-center justify-between gap-3">
        {v.plate && <div className="max-w-full truncate rounded-md border border-line px-2 py-1 text-xs font-bold">{fa(v.plate)}</div>}
        {source && <a href={source} target="_blank" rel="noreferrer" className="mr-auto text-xs text-muted hover:text-brand">منبع عکس مرجع</a>}
      </div>}
    </section>
  );
}
