/* قالب یکسان عکس خودرو: هر عکسی (ساختهٔ هوش مصنوعی یا آپلود کاربر) از پس‌زمینه جدا می‌شود
 * و روی یک بوم شفاف با اندازه و خط زمین ثابت می‌نشیند تا همهٔ خودروها هم‌قاب دیده شوند. */
import { resolveAutomaticCarPhoto } from "./car-photo-service";
import { removeCarBackground } from "./car-cutout";
import { trackGeneration } from "./garage-image";
import { getState, updateItem, type Vehicle } from "./store";

/** Worker جدا برای برش (cloudflare/car-cutout-worker.js) */
export const CUTOUT_SERVICE_URL =
  (import.meta.env.VITE_CUTOUT_SERVICE_URL as string | undefined) || "https://car-cutout.pedram-pnh94.workers.dev/";

const MARK = "cut1|";
export const isCutout = (v: Pick<Vehicle, "photoUrl" | "photoQuery">) => Boolean(v.photoUrl && v.photoQuery?.startsWith(MARK));

const CANVAS_W = 1200;
const CANVAS_H = 640;
const GROUND = 600; // خط زمین: پایین لاستیک‌ها

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => reject(new Error("image timeout")), 30_000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("image load failed"));
    };
    img.src = src;
  });
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas unavailable");
  return { canvas, ctx };
}

/** برش هوش مصنوعی در Cloudflare؛ اگر سرویس در دسترس نباشد null */
async function aiCutout(src: string): Promise<string | null> {
  try {
    const img = await loadImage(src);
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const { canvas, ctx } = canvasOf(Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!jpeg) return null;
    const res = await fetch(CUTOUT_SERVICE_URL, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: jpeg,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok || !res.headers.get("Content-Type")?.startsWith("image/png")) return null;
    const url = URL.createObjectURL(await res.blob());
    try {
      return frameCar(await loadImage(url));
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (error) {
    console.warn("[car-cutout]", error);
    return null;
  }
}

/** حاشیهٔ شفاف را می‌برد و خودرو را روی بوم استاندارد می‌گذارد؛ اگر برشی رخ نداده باشد null */
function frameCar(img: HTMLImageElement): string | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const source = canvasOf(w, h);
  source.ctx.drawImage(img, 0, 0);
  const { data } = source.ctx.getImageData(0, 0, w, h);

  let x0 = w, y0 = h, x1 = -1, y1 = -1, solid = 0, clear = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha < 24) {
        clear++;
        continue;
      }
      solid++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (solid < w * h * 0.04 || clear < w * h * 0.05) return null;

  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const scale = Math.min((CANVAS_W - 80) / bw, (GROUND - 30) / bh);
  const out = canvasOf(CANVAS_W, CANVAS_H);
  out.ctx.imageSmoothingQuality = "high";
  out.ctx.drawImage(source.canvas, x0, y0, bw, bh, (CANVAS_W - bw * scale) / 2, GROUND - bh * scale, bw * scale, bh * scale);
  return out.canvas.toDataURL("image/webp", 0.86);
}

/** اول برش هوش مصنوعی؛ در نبود سرویس، برش داخل مرورگر (فقط برای پس‌زمینه‌های ساده) */
export async function cutoutCar(src: string): Promise<string | null> {
  const ai = await aiCutout(src);
  if (ai) return ai;
  try {
    const local = await removeCarBackground(src);
    return local ? frameCar(await loadImage(local)) : null;
  } catch (error) {
    console.warn("[car-cutout]", error);
    return null;
  }
}

/* فقط آخرین کار هر خودرو اجازهٔ ذخیره دارد (مثلاً وقتی رنگ دوباره عوض شده یا عکس حذف شده) */
const jobs = new Map<string, number>();
function startJob(id: string) {
  const n = (jobs.get(id) ?? 0) + 1;
  jobs.set(id, n);
  const before = getState().vehicles.find((v) => v.id === id)?.photoUrl;
  return () => jobs.get(id) === n && getState().vehicles.find((v) => v.id === id)?.photoUrl === before;
}
export const cancelCarPhotoJobs = (id: string) => void startJob(id);

type CarSpec = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;

/** ساخت عکس بر اساس نام، مدل و رنگ، سپس برش و قاب‌بندی */
export function generateCarPhoto(id: string, spec: CarSpec) {
  const isCurrent = startJob(id);
  return trackGeneration(
    id,
    (async () => {
      const p = await resolveAutomaticCarPhoto(spec);
      const cut = await cutoutCar(p.url);
      if (isCurrent()) {
        updateItem("vehicles", id, {
          photoUrl: cut ?? p.url,
          photoSource: p.source,
          photoQuery: cut ? MARK + p.query : p.query,
          photoProvider: p.provider,
        });
      }
      return { cut: Boolean(cut), warning: p.editWarning };
    })(),
  );
}

/** عکس خود کاربر (فایل یا آدرس): برش و ذخیره؛ اگر برش نشد همان عکس ذخیره می‌شود */
export function saveOwnCarPhoto(id: string, src: string) {
  const isCurrent = startJob(id);
  return trackGeneration(
    id,
    (async () => {
      const cut = await cutoutCar(src);
      if (isCurrent()) {
        updateItem("vehicles", id, {
          photoUrl: cut ?? src,
          photoSource: undefined,
          photoQuery: cut ? MARK + "manual" : undefined,
          photoProvider: "manual",
        });
      }
      return { cut: Boolean(cut) };
    })(),
  );
}

/* عکس‌های قدیمیِ برش‌نخورده یک بار خودکار برش می‌خورند؛ عکس و منبع فعلی حفظ می‌شود */
const attempted = new Set<string>();
export function cutExistingPhoto(v: Vehicle, force = false) {
  const src = v.photoUrl;
  if (!src || isCutout(v)) return null;
  const key = `${v.id}|${src.length}|${src.slice(-48)}`;
  if (!force && attempted.has(key)) return null;
  attempted.add(key);
  const isCurrent = startJob(v.id);
  return trackGeneration(
    v.id,
    cutoutCar(src).then((cut) => {
      if (cut && isCurrent()) updateItem("vehicles", v.id, { photoUrl: cut, photoQuery: MARK + (v.photoQuery ?? "") });
      return Boolean(cut);
    }),
  );
}
