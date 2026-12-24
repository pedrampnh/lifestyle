import CutoutWorker from "./car-cutout?worker&inline";
import type { MaskInput, MaskResult } from "./car-cutout";
import { editRealCarPhoto, resolveAutomaticCarPhoto, resolveManualRealCarPhoto, type ResolvedCarPhoto } from "./car-photo-service";
import { PHOTO_SERVICE_URL, trackGeneration } from "./garage-image";
import { getState, updateItem, type Vehicle } from "./store";
import { safeHttpUrl } from "./validators";

// Keep the cut2 prefix for previous app versions, but validate both old formats once.
const MARK = "cut2|checked|";
const LEGACY = /^cut[12]\|/;
const MAX_SIDE = 1536;
const CANVAS_W = 1200, CANVAS_H = 640, GROUND = 600;
const NO_ORIGINAL = "عکس اصلی در نسخهٔ قبلی ذخیره نشده است. برای اصلاح برش، عکس اصلی را دوباره بارگذاری کن.";
const BAD_IMAGE = "عکس خوانده نشد. اگر از لینک استفاده کردی، فایل عکس را از دستگاه انتخاب کن.";
const NO_MASK = "برش قابل‌اعتماد نبود. عکس قبلی تغییر نکرد.";
const SAVED_SOURCE = "فعلاً برش مناسبی پیدا نشد. عکس اصلی محفوظ است.";

export const isCutout = (v: Pick<Vehicle, "photoUrl" | "photoQuery">) =>
  Boolean(v.photoUrl && v.photoQuery?.startsWith(MARK));

type PhotoInput = string | File;
type CarSpec = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;
type Result = { cut: boolean; warning?: string; cancelled?: boolean };
type Candidate = Omit<ResolvedCarPhoto, "provider" | "url" | "source"> & {
  url: PhotoInput;
  provider?: Vehicle["photoProvider"];
  source?: string;
  legacy?: boolean;
};

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error(BAD_IMAGE);
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

async function readPhoto(src: PhotoInput | Blob) {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const img = new Image();
  try {
    if (typeof src === "string" && !/^data:image\/(jpeg|png|webp|avif|gif);/i.test(src)) {
      if (!safeHttpUrl(src)) throw new Error(BAD_IMAGE);
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
    }
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { img.src = ""; reject(new Error(BAD_IMAGE)); }, 20_000);
      img.onload = () => { clearTimeout(timer); resolve(); };
      img.onerror = () => { clearTimeout(timer); reject(new Error(BAD_IMAGE)); };
      img.src = url;
    });
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h || w * h > 60_000_000) throw new Error(BAD_IMAGE);
    const ratio = Math.min(1, MAX_SIDE / Math.max(w, h));
    const ctx = surface(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)));
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
    return ctx;
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}

function encode(canvas: HTMLCanvasElement, mime = "image/webp") {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(BAD_IMAGE)), mime, 0.94);
  });
}

async function dataUrl(canvas: HTMLCanvasElement) {
  const blob = await encode(canvas);
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(BAD_IMAGE));
    reader.readAsDataURL(blob);
  });
}

// A configured generation service is not necessarily an Images binding.
let capability: { until: number; enabled: Promise<boolean> } | undefined;
export async function cutoutAvailable(): Promise<boolean> {
  if (navigator.onLine === false) return false;
  if (!capability || Date.now() >= capability.until) {
    const enabled = fetch(PHOTO_SERVICE_URL, { cache: "no-store", signal: AbortSignal.timeout(2400) })
      .then(async response => response.ok && (await response.json()).cutout === true)
      .catch(() => false);
    capability = { enabled, until: Date.now() + 180_000 };
  }
  return capability.enabled;
}

async function cloudAlpha(canvas: HTMLCanvasElement, job: AbortSignal): Promise<ImageData | undefined> {
  try {
    if (!await cutoutAvailable() || job.aborted) return;
    const body = await encode(canvas, "image/jpeg");
    job.throwIfAborted();
    const timeout = AbortSignal.timeout(15_000);
    const response = await fetch(PHOTO_SERVICE_URL, {
      method: "POST", body, headers: { "Content-Type": body.type },
      signal: AbortSignal.any ? AbortSignal.any([job, timeout]) : timeout,
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/png")) return;
    const mask = (await readPhoto(await response.blob())).canvas;
    if (Math.abs(mask.width * canvas.height / (mask.height * canvas.width) - 1) > 0.02) return;
    const scaled = surface(canvas.width, canvas.height);
    scaled.drawImage(mask, 0, 0, canvas.width, canvas.height);
    return scaled.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    // Offline, timeout or malformed output: the local model is independent of Cloudflare.
    return;
  }
}

// One inference session, even when several vehicles are opened in quick succession.
let processor: Worker | undefined;
let idleTimer: number | undefined;
let queue = Promise.resolve();
function dispose() {
  processor?.terminate();
  processor = undefined;
}

function segment(input: MaskInput, signal: AbortSignal) {
  const work = queue.then(() => new Promise<MaskResult | null>((resolve, reject) => {
    if (signal.aborted) return resolve(null);
    clearTimeout(idleTimer);
    const worker = processor ??= new CutoutWorker();
    const fail = () => {
      clearTimeout(timeout);
      dispose();
      reject(new Error("مدل برش در دسترس نیست. اتصال اینترنت یا فایل‌های مدل را بررسی کن."));
    };
    const timeout = window.setTimeout(fail, 75_000);
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.error) return fail();
      clearTimeout(timeout);
      idleTimer = window.setTimeout(dispose, 45_000);
      resolve(data.result);
    };
    const transfer = [input.source.data.buffer];
    if (input.thumbnail) transfer.push(input.thumbnail.data.buffer);
    if (input.cloud) transfer.push(input.cloud.data.buffer);
    worker.postMessage(input, transfer);
  }));
  queue = work.then(() => {}, () => {});
  return work;
}

async function frame(result: MaskResult) {
  const { image, left, top, width, height } = result;
  const src = surface(image.width, image.height);
  src.putImageData(image, 0, 0);
  const scale = Math.min((CANVAS_W - 80) / width, (GROUND - 30) / height);
  const out = surface(CANVAS_W, CANVAS_H);
  out.drawImage(src.canvas, left, top, width, height, (CANVAS_W - width * scale) / 2, GROUND - height * scale, width * scale, height * scale);
  return dataUrl(out.canvas);
}

async function processPhoto(src: PhotoInput, signal: AbortSignal, legacy = false) {
  const ctx = await readPhoto(src);
  signal.throwIfAborted();
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  let clear = 0;
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i] < 24) clear++;
  const transparent = clear > width * height * 0.02;
  const input: MaskInput = {
    base: new URL("garage-ai/", new URL(import.meta.env.BASE_URL, document.baseURI)).href,
    source: image,
    kind: transparent ? (legacy ? "legacy" : "alpha") : "photo",
  };

  // Keep an unmasked, orientation-correct copy. Never flatten transparent uploads to JPEG.
  const [original, cloud] = await Promise.all([
    legacy && transparent ? undefined : dataUrl(ctx.canvas),
    transparent ? undefined : cloudAlpha(ctx.canvas, signal),
  ]);
  signal.throwIfAborted();
  if (!transparent) {
    const small = surface(320, 320);
    small.drawImage(ctx.canvas, 0, 0, 320, 320);
    input.thumbnail = small.getImageData(0, 0, 320, 320);
    input.cloud = cloud;
  }
  let mask;
  try {
    mask = await segment(input, signal);
  } catch (error) {
    if (legacy || signal.aborted) throw error;
    return { original, warning: error instanceof Error ? error.message : NO_MASK };
  }
  if (!mask) return { original, warning: NO_MASK };
  if (legacy && transparent && typeof src === "string" && width === CANVAS_W && height === CANVAS_H) {
    // Don't recompress a healthy, already framed legacy photo.
    return { url: src, original, method: mask.method };
  }
  const url = await frame(mask);
  return { url, original, method: mask.method };
}

export async function cutoutCar(src: string): Promise<string | null> {
  try { return (await processPhoto(src, new AbortController().signal)).url ?? null; }
  catch { return null; }
}

const jobs = new Map<string, { controller: AbortController; work: Promise<Result> }>();
const attempts = new Map<string, { key: string; error?: string }>();
const keyOf = (v: Vehicle) => `${v.photoQuery}|${v.photoUrl?.length}|${v.photoUrl?.slice(-80)}`;

export function cancelCarPhotoJobs(id: string) {
  jobs.get(id)?.controller.abort();
  attempts.delete(id);
}

export function photoIssue(v: Vehicle) {
  const last = attempts.get(v.id);
  return last?.key === keyOf(v) ? last.error : undefined;
}

export function cutoutFailureOf(id: string) {
  return attempts.get(id)?.error ?? "";
}

export function originalPhoto(v: Vehicle) {
  if (v.photoOriginal) return v.photoOriginal;
  return LEGACY.test(v.photoQuery ?? "") ? undefined : v.photoUrl;
}

async function recoverOriginal(v: Vehicle): Promise<Candidate> {
  const source = v.photoSource;
  const query = (v.photoQuery ?? "").replace(LEGACY, "");
  const manual = v.photoProvider === "manual" || query === "manual";
  if (source && (/^data:image\//i.test(source) || /^https:\/\/(upload|thumb)\.wikimedia\.org\//i.test(source))) {
    if (!manual && v.photoProvider === "ai" && (v.color || query.startsWith("edit:"))) {
      try { return await editRealCarPhoto(source, v); } catch { /* Use the real reference instead. */ }
    }
    return { url: source, source, query, provider: manual ? "manual" : "commons" };
  }
  // A flattened, damaged personal upload cannot be reconstructed from its alpha channel.
  if (manual || (!v.brand && !v.model && !v.brandEn)) throw new Error(NO_ORIGINAL);
  if (v.photoProvider === "commons") {
    const real = await resolveManualRealCarPhoto(v);
    if (real) return real;
  }
  if (v.photoProvider === "ai" || v.photoProvider === "commons") return resolveAutomaticCarPhoto(v);
  throw new Error(NO_ORIGINAL);
}

function runJob(id: string, prepare: () => Promise<Candidate>, restoring = false): Promise<Result> {
  const before = getState().vehicles.find(v => v.id === id);
  if (!before) return Promise.resolve({ cut: false, cancelled: true });
  jobs.get(id)?.controller.abort();
  const controller = new AbortController();
  const { signal } = controller;
  const cancelled = { cut: false, cancelled: true };
  const current = () => {
    const now = getState().vehicles.find(v => v.id === id);
    return !signal.aborted && now && now.photoUrl === before.photoUrl && now.photoQuery === before.photoQuery
      && now.photoOriginal === before.photoOriginal && now.photoSource === before.photoSource
      && now.brand === before.brand && now.model === before.model && now.color === before.color && now.year === before.year;
  };

  const task = async (): Promise<Result> => {
    let candidate = await prepare();
    if (!current()) return cancelled;
    let result: Awaited<ReturnType<typeof processPhoto>>;
    try {
      result = await processPhoto(candidate.url, signal, candidate.legacy);
    } catch (error) {
      if (!candidate.legacy || signal.aborted || !(error instanceof Error) || error.message !== BAD_IMAGE) throw error;
      result = { original: undefined, warning: BAD_IMAGE };
    }
    if (!current()) return cancelled;
    if (!result.url && candidate.legacy) {
      candidate = await recoverOriginal(before);
      if (!current()) return cancelled;
      result = await processPhoto(candidate.url, signal);
    }
    if (!current()) return cancelled;
    if (!result.url) {
      // Don't replace a working photo. A first upload can still be recovered after an outage.
      if (!before.photoUrl && result.original) {
        const saved = {
          photoUrl: result.original, photoSource: candidate.source,
          photoProvider: candidate.provider, photoQuery: candidate.query,
        };
        attempts.set(id, { key: keyOf({ ...before, ...saved }), error: SAVED_SOURCE });
        updateItem("vehicles", id, saved);
        return { cut: false, warning: SAVED_SOURCE };
      }
      throw new Error(result.warning || NO_MASK);
    }
    attempts.delete(id);
    updateItem("vehicles", id, {
      photoUrl: result.url,
      photoOriginal: result.original,
      photoProvider: candidate.provider,
      photoSource: candidate.source,
      photoQuery: `${MARK}${result.method}|${candidate.query}`,
    });
    return { cut: true, warning: candidate.editWarning };
  };

  const finished = task().catch((error): Result => {
    if (!current()) return cancelled;
    const warning = error instanceof Error ? error.message : NO_MASK;
    if (restoring || (before.photoUrl && !isCutout(before) && !photoIssue(before))) {
      attempts.set(id, { key: keyOf(before), error: warning });
    }
    return { cut: false, warning };
  });
  const aborted = new Promise<Result>(resolve => signal.addEventListener("abort", () => resolve(cancelled), { once: true }));
  const work = trackGeneration(id, Promise.race([finished, aborted]).finally(() => {
    if (jobs.get(id)?.controller === controller) jobs.delete(id);
  }));
  jobs.set(id, { controller, work });
  return work;
}

export function generateCarPhoto(id: string, spec: CarSpec) {
  return runJob(id, () => resolveAutomaticCarPhoto(spec));
}

export function saveOwnCarPhoto(id: string, src: PhotoInput) {
  return runJob(id, async () => ({ url: src, provider: "manual", query: "manual" }));
}

export function ensureCarCutout(v: Vehicle, onlineRetry = false) {
  if (!v.photoUrl || isCutout(v)) return null;
  if (getState().vehicles.find(item => item.id === v.id)?.photoUrl !== v.photoUrl) return null;
  const active = jobs.get(v.id);
  if (active) return active.work;
  const issue = photoIssue(v);
  if (issue && (!onlineRetry || issue === NO_ORIGINAL)) return null;
  const legacy = LEGACY.test(v.photoQuery ?? "");
  const candidate: Candidate = {
    url: v.photoOriginal || v.photoUrl,
    source: v.photoSource,
    provider: v.photoProvider,
    query: (v.photoQuery ?? "").replace(LEGACY, ""),
    legacy: legacy && !v.photoOriginal,
  };
  return runJob(v.id, async () => candidate, true);
}
