/* حذف پس‌زمینهٔ عکس خودرو درون مرورگر + کش LRU:
 * عکس‌های واقعی/ساختگی خودرو معمولاً پس‌زمینهٔ نسبتاً یکدست دارند؛ با نمونه‌برداری از رنگ‌های
 * حاشیه و پر کردن سیل‌آسا (flood fill) از لبه‌ها، پس‌زمینهٔ متصل به کادر جدا و حذف می‌شود،
 * لبه‌ها نرم (feather) و رنگ لبه‌های نیمه‌شفاف اصلاح می‌شود تا هالهٔ سفید/رنگی باقی نماند.
 * خروجی WebP شفاف است و در localStorage کش می‌شود تا با هر بار باز شدن گاراژ دوباره محاسبه نشود.
 * اگر عکس برای این کار مناسب نباشد (پس‌زمینهٔ شلوغ/پیچیده)، null برمی‌گردد تا همان عکس اصلی نشان داده شود. */
import { useEffect, useState } from "react";

const CACHE_KEY = "zy-car-cutout-v1";
const MAX_ENTRIES = 6;
const MAX_CACHED_CHARS = 420_000; // ≈ ۳۱۵ کیلوبایت base64
const WORK_MAX = 720; // بیشینهٔ ابعاد تصویر کاری برای سرعت پردازش
const OUT_MAX = 880; // بیشینهٔ پهنای خروجی

/** هش ارزان و پایدار برای کلید کش */
function hashSrc(src: string): string {
  let h = 0x811c9dc5;
  const step = Math.max(1, Math.floor(src.length / 4096));
  for (let i = 0; i < src.length; i += step) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}-${src.length}`;
}

type CacheMap = Record<string, { u: string; t: number }>;

function readCache(): CacheMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CacheMap;
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function cacheGet(key: string): string | null {
  const map = readCache();
  return map[key]?.u ?? null;
}

function cachePut(key: string, url: string) {
  if (url.length > MAX_CACHED_CHARS) return;
  const write = (map: CacheMap) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  };
  const map = readCache();
  map[key] = { u: url, t: Date.now() };
  const keys = Object.keys(map);
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => (map[a].t ?? 0) - (map[b].t ?? 0));
    for (const k of keys.slice(0, keys.length - MAX_ENTRIES)) delete map[k];
  }
  if (!write(map)) {
    // پر شدن سهمیه: نیمی از قدیمی‌ها را حذف کن و یک بار دیگر تلاش کن
    const keys2 = Object.keys(map).sort((a, b) => (map[a].t ?? 0) - (map[b].t ?? 0));
    for (const k of keys2.slice(0, Math.ceil(keys2.length / 2))) delete map[k];
    write(map);
  }
}

async function loadImageData(src: string): Promise<ImageData | null> {
  try {
    let objectUrl: string | null = null;
    let blob: Blob;
    if (src.startsWith("data:")) {
      blob = await (await fetch(src)).blob();
    } else {
      const res = await fetch(src, { cache: "force-cache", mode: "cors" });
      if (!res.ok) return null;
      blob = await res.blob();
    }
    objectUrl = URL.createObjectURL(blob);
    try {
      const bmp = await createImageBitmap(blob);
      const scale = Math.min(1, WORK_MAX / Math.max(bmp.width, bmp.height));
      const w = Math.max(2, Math.round(bmp.width * scale));
      const h = Math.max(2, Math.round(bmp.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      return ctx.getImageData(0, 0, w, h);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null; // CORS یا خطای شبکه → پردازش ممکن نیست
  }
}

/**
 * پس‌زمینهٔ متصل به کادر را حذف و خروجی WebP شفاف می‌سازد.
 * اگر پس‌زمینه یکدست نباشد یا نتیجه غیرقابل اعتماد باشد null برمی‌گرداند.
 */
export async function removeCarBackground(src: string): Promise<string | null> {
  const key = hashSrc(src);
  const cached = cacheGet(key);
  if (cached) return cached;

  const img = await loadImageData(src);
  if (!img) return null;
  const { width: w, height: h, data } = img;
  const px = w * h;

  // ۱) رنگ‌های غالب حاشیه (کاندیدهای پس‌زمینه) با کوانتیزیشن ۲۴ سطحی
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  const sample = (i: number) => {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const q = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = buckets.get(q);
    if (e) {
      e.n++;
      e.r += r;
      e.g += g;
      e.b += b;
    } else buckets.set(q, { n: 1, r, g, b });
  };
  for (let x = 0; x < w; x++) {
    sample(x);
    sample((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    sample(y * w);
    sample(y * w + w - 1);
  }
  const borderCount = 2 * w + 2 * h - 4;
  const colors = [...buckets.values()]
    .filter((e) => e.n / borderCount > 0.06)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n }));
  if (!colors.length) return null;

  // ۲) فاصلهٔ رنگی هر پیکسل تا نزدیک‌ترین رنگ پس‌زمینه
  const dist = new Float32Array(px);
  let bgLikeBorder = 0;
  for (let i = 0; i < px; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    let best = Infinity;
    for (const c of colors) {
      const dr = r - c.r, dg = g - c.g, db = b - c.b;
      const d = Math.sqrt(dr * dr * 0.9 + dg * dg * 1.4 + db * db * 0.9);
      if (d < best) best = d;
    }
    dist[i] = best;
  }
  const TOL = 46;
  for (let x = 0; x < w; x++) {
    if (dist[x] < TOL) bgLikeBorder++;
    if (dist[(h - 1) * w + x] < TOL) bgLikeBorder++;
  }
  for (let y = 0; y < h; y++) {
    if (dist[y * w] < TOL) bgLikeBorder++;
    if (dist[y * w + w - 1] < TOL) bgLikeBorder++;
  }
  // اگر بیشتر حاشیه شبیه پس‌زمینه نیست، عکس صحنه‌ای پیچیده است؛ دست نگه می‌داریم
  if (bgLikeBorder / borderCount < 0.55) return null;

  // ۳) پر کردن سیل‌آسا از لبه‌ها روی پیکسل‌های نزدیک به رنگ پس‌زمینه
  const bg = new Uint8Array(px);
  const stack = new Int32Array(px);
  let top = 0;
  const push = (i: number) => {
    if (!bg[i] && dist[i] < TOL) {
      bg[i] = 1;
      stack[top++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (top > 0) {
    const i = stack[--top];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < px - w) push(i + w);
  }
  let bgCount = 0;
  for (let i = 0; i < px; i++) bgCount += bg[i];
  const frac = bgCount / px;
  if (frac < 0.1 || frac > 0.93) return null;

  // ۴) ماسک پیش‌زمینه + فرسایش ۱ پیکسلی برای حذف حلقهٔ ترکیبی لبه
  let fg = new Uint8Array(px);
  for (let i = 0; i < px; i++) fg[i] = bg[i] ? 0 : 1;
  const eroded = new Uint8Array(px);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      eroded[i] = fg[i] & fg[i - 1] & fg[i + 1] & fg[i - w] & fg[i + w];
    }
  }
  fg = eroded;

  // ۵) آلفای نرم: فاصلهٔ رنگی در ناحیهٔ لبه به آلفای جزئی تبدیل می‌شود
  const alpha = new Float32Array(px);
  for (let i = 0; i < px; i++) {
    if (!fg[i]) continue;
    // لبهٔ نزدیک پس‌زمینه؟
    const x = i % w;
    const nearBg =
      (x > 0 && !fg[i - 1]) || (x < w - 1 && !fg[i + 1]) || (i >= w && !fg[i - w]) || (i < px - w && !fg[i + w]) ||
      (x > 1 && !fg[i - 2]) || (x < w - 2 && !fg[i + 2]) || (i >= 2 * w && !fg[i - 2 * w]) || (i < px - 2 * w && !fg[i + 2 * w]);
    if (!nearBg) {
      alpha[i] = 1;
      continue;
    }
    const d = dist[i];
    alpha[i] = d >= TOL ? 1 : Math.max(0.12, (d / TOL) * 0.9);
  }

  // ۶) اصلاح رنگ لبه‌های نیمه‌شفاف از نزدیک‌ترین همسایهٔ کاملاً مات (حذف هاله)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] === 0 || alpha[i] >= 0.98) continue;
      let found = false;
      for (let rad = 1; rad <= 3 && !found; rad++) {
        for (let dy = -rad; dy <= rad && !found; dy++) {
          for (let dx = -rad; dx <= rad && !found; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (alpha[j] >= 0.98) {
              data[i * 4] = data[j * 4];
              data[i * 4 + 1] = data[j * 4 + 1];
              data[i * 4 + 2] = data[j * 4 + 2];
              found = true;
            }
          }
        }
      }
    }
  }

  // ۷) برش به قاب محتوا با کمی حاشیه
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] > 0.05) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const padX = Math.round((x1 - x0) * 0.04);
  const padY = Math.round((y1 - y0) * 0.06);
  x0 = Math.max(0, x0 - padX);
  y0 = Math.max(0, y0 - padY);
  x1 = Math.min(w - 1, x1 + padX);
  y1 = Math.min(h - 1, y1 + padY);

  const outW = x1 - x0 + 1;
  const outH = y1 - y0 + 1;
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const out = ctx.createImageData(outW, outH);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const si = (y0 + y) * w + (x0 + x);
      const di = (y * outW + x) * 4;
      out.data[di] = data[si * 4];
      out.data[di + 1] = data[si * 4 + 1];
      out.data[di + 2] = data[si * 4 + 2];
      out.data[di + 3] = Math.round(alpha[si] * 255);
    }
  }
  ctx.putImageData(out, 0, 0);

  let finalCanvas = canvas;
  if (outW > OUT_MAX) {
    const c2 = document.createElement("canvas");
    c2.width = OUT_MAX;
    c2.height = Math.round((outH * OUT_MAX) / outW);
    const c2x = c2.getContext("2d");
    if (!c2x) return null;
    c2x.drawImage(canvas, 0, 0, c2.width, c2.height);
    finalCanvas = c2;
  }
  const url = finalCanvas.toDataURL("image/webp", 0.86);
  if (!url.startsWith("data:image/webp")) return null;
  cachePut(key, url);
  return url;
}

export type CutoutState = { status: "idle" | "busy" | "ready" | "failed"; url: string | null };

/** هوک واکنش: عکس را به نسخهٔ بدون پس‌زمینه تبدیل می‌کند (با کش) */
export function useCarCutout(src: string | null | undefined, enabled: boolean): CutoutState {
  const [state, setState] = useState<CutoutState>({ status: "idle", url: null });
  useEffect(() => {
    if (!src || !enabled) {
      setState({ status: "idle", url: null });
      return;
    }
    let cancelled = false;
    const key = hashSrc(src);
    const cached = cacheGet(key);
    if (cached) {
      setState({ status: "ready", url: cached });
      return;
    }
    setState({ status: "busy", url: null });
    removeCarBackground(src)
      .then((url) => {
        if (cancelled) return;
        setState(url ? { status: "ready", url } : { status: "failed", url: null });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "failed", url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [src, enabled]);
  return state;
}
