/* قالب یکسان عکس خودرو: هر عکس (ساختهٔ هوش مصنوعی یا آپلود کاربر) با مدل هوش مصنوعیِ سرویس عکس
 * از پس‌زمینه جدا می‌شود و روی یک بوم شفاف با اندازه و خط زمین ثابت می‌نشیند.
 * برش فقط با همان مدل انجام می‌شود: اگر سرویس در دسترس نباشد عکس اصلی دست‌نخورده می‌ماند و بعداً
 * خودکار بریده می‌شود. هیچ برش تقریبیِ داخل مرورگر در کار نیست، چون روی عکس واقعی خودرو را خراب می‌کرد. */
import { resolveAutomaticCarPhoto } from "./car-photo-service";
import { PHOTO_SERVICE_URL, trackGeneration } from "./garage-image";
import { getState, updateItem, type Vehicle } from "./store";

const MARK = "cut2|"; // برش با مدل هوش مصنوعی
const OLD_MARK = "cut1|"; // نسخهٔ قبل؛ ممکن است با روش ضعیف داخل مرورگر بریده شده باشد

/** عکس شفافِ قاب‌بندی‌شده است (قدیمی یا جدید) */
export const isCutout = (v: Pick<Vehicle, "photoUrl" | "photoQuery">) => Boolean(v.photoUrl && /^cut[12]\|/.test(v.photoQuery ?? ""));

const CANVAS_W = 1200;
const CANVAS_H = 640;
const GROUND = 600; // خط زمین: پایین لاستیک‌ها

/* ---------- وضعیت سرویس برش ---------- */
let probe: { at: number; ok?: boolean; pending: Promise<boolean> } | null = null;

/** آیا سرویس عکس قابلیت برش دارد (اتصال IMAGES در Worker)؟ پاسخ منفی هر ۳۰ ثانیه دوباره بررسی می‌شود. */
export function cutoutAvailable(): Promise<boolean> {
  if (probe && (probe.ok !== false || Date.now() - probe.at < 30_000)) return probe.pending;
  const entry: NonNullable<typeof probe> = { at: Date.now(), pending: Promise.resolve(false) };
  entry.pending = fetch(PHOTO_SERVICE_URL, { signal: AbortSignal.timeout(12_000) })
    .then((res) => (res.ok ? res.json() : null))
    .then((info: { cutout?: unknown } | null) => info?.cutout === true)
    .catch(() => false)
    .then((ok) => {
      entry.ok = ok;
      entry.at = Date.now();
      return ok;
    });
  probe = entry;
  return entry.pending;
}

/* ---------- ابزار تصویر ---------- */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) img.crossOrigin = "anonymous";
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

/** گسترش ماسک به اندازهٔ r پیکسل (برای بستن شکاف‌های باریک مثل پایهٔ آینه و آنتن) */
function dilate(mask: Uint8Array, w: number, h: number, r: number) {
  const a = new Uint8Array(mask.length);
  const b = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    let d = r + 1;
    for (let x = 0, i = y * w; x < w; x++, i++) {
      d = mask[i] ? 0 : d + 1;
      if (d <= r) a[i] = 1;
    }
    d = r + 1;
    for (let x = w - 1, i = y * w + w - 1; x >= 0; x--, i--) {
      d = mask[i] ? 0 : d + 1;
      if (d <= r) a[i] = 1;
    }
  }
  for (let x = 0; x < w; x++) {
    let d = r + 1;
    for (let y = 0, i = x; y < h; y++, i += w) {
      d = a[i] ? 0 : d + 1;
      if (d <= r) b[i] = 1;
    }
    d = r + 1;
    for (let y = h - 1, i = (h - 1) * w + x; y >= 0; y--, i -= w) {
      d = a[i] ? 0 : d + 1;
      if (d <= r) b[i] = 1;
    }
  }
  return b;
}

/** خروجی شفاف مدل را تمیز می‌کند و خودرو را روی بوم استاندارد می‌گذارد؛ اگر برش معتبر نباشد null.
 * فقط بزرگ‌ترین تکهٔ پیوسته (خودرو) می‌ماند؛ تکه‌های جدا و ته‌ماندهٔ کم‌رنگ پس‌زمینه حذف می‌شوند. */
function frameCar(img: HTMLImageElement): string | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 32 || h < 32) return null;
  const source = canvasOf(w, h);
  source.ctx.drawImage(img, 0, 0);
  const image = source.ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const n = w * h;

  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] >= 128) solid[i] = 1;
  const wide = dilate(solid, w, h, Math.max(2, Math.round(Math.max(w, h) / 320)));

  // برچسب‌گذاری تکه‌های پیوسته و انتخاب بزرگ‌ترین
  const label = new Int32Array(n);
  const stack = new Int32Array(n);
  let best = 0;
  let bestArea = 0;
  let count = 0;
  for (let start = 0; start < n; start++) {
    if (!wide[start] || label[start]) continue;
    const id = ++count;
    let top = 0;
    let area = 0;
    stack[top++] = start;
    label[start] = id;
    while (top > 0) {
      const i = stack[--top];
      area += solid[i];
      const x = i % w;
      if (x > 0 && wide[i - 1] && !label[i - 1]) {
        label[i - 1] = id;
        stack[top++] = i - 1;
      }
      if (x < w - 1 && wide[i + 1] && !label[i + 1]) {
        label[i + 1] = id;
        stack[top++] = i + 1;
      }
      if (i >= w && wide[i - w] && !label[i - w]) {
        label[i - w] = id;
        stack[top++] = i - w;
      }
      if (i < n - w && wide[i + w] && !label[i + w]) {
        label[i + w] = id;
        stack[top++] = i + w;
      }
    }
    if (area > bestArea) {
      bestArea = area;
      best = id;
    }
  }
  // خودرو باید بخش معناداری از قاب باشد و پس‌زمینه هم واقعاً حذف شده باشد
  if (bestArea < n * 0.03 || bestArea > n * 0.92) return null;

  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < n; i++) {
    const raw = label[i] === best ? data[i * 4 + 3] : 0;
    // لبهٔ خیلی کم‌رنگ رنگ پس‌زمینهٔ قدیمی را دارد و روی زمینهٔ اپ هاله می‌شود؛ کمی جمع می‌شود
    const alpha = raw <= 40 ? 0 : Math.min(255, Math.round((raw - 40) * 1.275));
    data[i * 4 + 3] = alpha;
    if (alpha < 24) continue;
    const x = i % w;
    const y = (i - x) / w;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < x0 || y1 < y0) return null;
  source.ctx.putImageData(image, 0, 0);

  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const scale = Math.min((CANVAS_W - 80) / bw, (GROUND - 30) / bh);
  const out = canvasOf(CANVAS_W, CANVAS_H);
  out.ctx.imageSmoothingQuality = "high";
  out.ctx.drawImage(source.canvas, x0, y0, bw, bh, (CANVAS_W - bw * scale) / 2, GROUND - bh * scale, bw * scale, bh * scale);
  return out.canvas.toDataURL("image/webp", 0.88);
}

/* علت برش‌نشدنِ آخرین تلاش هر خودرو، برای نمایش به مالک برنامه */
let lastFailure = "";
const failures = new Map<string, string>();
export const cutoutFailureOf = (id: string) => failures.get(id) ?? "";
const noteResult = (id: string, cut: string | null) => (cut || !lastFailure ? failures.delete(id) : failures.set(id, lastFailure));

/** برش با مدل هوش مصنوعی سرویس عکس؛ اگر سرویس فعال نباشد یا برش معتبر نباشد null (عکس اصلی حفظ می‌شود) */
export async function cutoutCar(src: string): Promise<string | null> {
  lastFailure = "";
  try {
    if (!(await cutoutAvailable())) return null;
    const img = await loadImage(src);
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const { canvas, ctx } = canvasOf(Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!jpeg) return null;
    const res = await fetch(PHOTO_SERVICE_URL, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: jpeg,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok || !res.headers.get("Content-Type")?.startsWith("image/png")) {
      console.warn("[car-cutout] service response", res.status);
      lastFailure = `سرویس برش خطای ${res.status} داد`;
      return null;
    }
    const url = URL.createObjectURL(await res.blob());
    try {
      const framed = frameCar(await loadImage(url));
      if (!framed) lastFailure = "خودرو در این عکس تشخیص داده نشد";
      return framed;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (error) {
    console.warn("[car-cutout]", error);
    lastFailure = "عکس خوانده نشد یا ارتباط با سرویس برقرار نشد";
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
      noteResult(id, cut);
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

/** عکس خود کاربر (فایل یا آدرس): برش و ذخیره؛ اگر برش نشد همان عکس اصلی ذخیره می‌شود تا بعداً بریده شود */
export function saveOwnCarPhoto(id: string, src: string) {
  const isCurrent = startJob(id);
  return trackGeneration(
    id,
    (async () => {
      const cut = await cutoutCar(src);
      noteResult(id, cut);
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

/* بدون دخالت کاربر، هر بار که خودرو دیده می‌شود:
 * - عکس برش‌نخورده با مدل بریده می‌شود؛
 * - برش‌های نسخهٔ قبل (که اصلشان نگه داشته نشده) اگر از مشخصات خودرو ساخته شده بودند، از نو ساخته و بریده می‌شوند.
 * عکسی که خود کاربر آپلود کرده و با نسخهٔ قبل بریده شده، قابل بازسازی نیست و همان می‌ماند تا دوباره آپلود شود. */
const attempted = new Set<string>();
export function ensureCarCutout(v: Vehicle) {
  const src = v.photoUrl;
  const query = v.photoQuery ?? "";
  if (!src || query.startsWith(MARK)) return;
  const key = `${v.id}|${src.length}|${src.slice(-48)}`;
  if (attempted.has(key)) return;
  attempted.add(key);
  void cutoutAvailable().then(async (ok): Promise<void> => {
    if (!ok) {
      attempted.delete(key); // سرویس برش هنوز فعال نیست؛ دفعهٔ بعد دوباره بررسی می‌شود
      return;
    }
    if (query.startsWith(OLD_MARK)) {
      if (v.photoProvider === "manual" || !(v.brand || v.brandEn || v.model)) return;
      await generateCarPhoto(v.id, v).catch(() => undefined);
      return;
    }
    const isCurrent = startJob(v.id);
    await trackGeneration(
      v.id,
      cutoutCar(src).then((cut) => {
        noteResult(v.id, cut);
        if (cut && isCurrent()) updateItem("vehicles", v.id, { photoUrl: cut, photoQuery: MARK + query });
      }),
    ).catch(() => undefined);
  });
}
