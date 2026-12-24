import CutoutWorker from "./car-cutout?worker&inline";
import type { MaskInput, MaskResult } from "./car-cutout";
import { PHOTO_SERVICE_URL, trackGeneration } from "./garage-image";
import { getState, updateItem, type Vehicle } from "./store";
import { brandToEnglish, modelToEnglish } from "./vehicles";
import { safeHttpUrl, searchKey } from "./validators";

const MARK = "cut2|checked|";
const LEGACY = /^cut[12]\|/;
const MAX_SIDE = 1536;
const CANVAS_W = 1200, CANVAS_H = 640, GROUND = 600;
const NO_ORIGINAL = "عکس اصلی در نسخهٔ قبلی ذخیره نشده است. عکس استودیویی خودرو را بساز یا عکس جدیدی آپلود کن.";
const BAD_IMAGE = "عکس خوانده نشد. فایل عکس را از دستگاه انتخاب کن.";
const NO_MASK = "پس‌زمینهٔ این عکس به‌خوبی جدا نشد. عکس دیگری را امتحان کن.";
const NO_REFERENCE = "عکس مناسبی برای این مدل پیدا نشد. می‌توانی عکس آن را از دستگاه خودت آپلود کنی.";

export const isCutout = (v: Pick<Vehicle, "photoUrl" | "photoQuery">) =>
  Boolean(v.photoUrl && v.photoQuery?.startsWith(MARK));

type PhotoInput = string | Blob;
type CarSpec = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;
type Result = { cut: boolean; warning?: string; cancelled?: boolean };

/* ── کتابخانهٔ استودیویی: زاویهٔ ثابت نمای جلو سه‌ربع + نشان واقعی کارخانه ───────────── */
export const STUDIO_CATALOG: { slug: string; label: string }[] = [
  { slug: "samand-lx", label: "سمند" },
  { slug: "mvm-315", label: "ام‌وی‌ام 315" },
  { slug: "pride-111", label: "پراید 111" },
  { slug: "peugeot-206", label: "پژو 206" },
  { slug: "pride-sedan", label: "پراید ۱۳۱ و ۱۳۲" },
  { slug: "dena", label: "دنا" },
  { slug: "tiba", label: "تیبا" },
  { slug: "toyota-corolla", label: "تویوتا کرولا" },
  { slug: "hyundai-elantra", label: "هیوندای النترا" },
  { slug: "tondar-90", label: "تندر ۹۰" },
  { slug: "soren", label: "سورن و سورن پلاس" },
  { slug: "quick", label: "کوییک" },
  { slug: "peugeot-207", label: "پژو 207" },
];

export function studioSlugFor(v: CarSpec): string | null {
  const brand = searchKey(`${v.brand ?? ""} ${v.brandEn ?? ""}`).toLowerCase();
  const model = searchKey(v.model ?? "").toLowerCase();
  const flat = (brand + searchKey(v.model ?? "") + searchKey(v.name ?? "")).toLowerCase();

  // پراید هاچ‌بک 111 جدا از سدان 131 و 132
  if (/پراید|pride/.test(brand) || /پراید|pride/.test(model)) {
    if (model.includes("111") || model.includes("هاچ") || model.includes("hatch")) return "pride-111";
    if (model.includes("151") || model.includes("158") || model.includes("وانت")) return null;
    return "pride-sedan";
  }

  if (flat.includes("سورن") || flat.includes("soren")) return "soren";
  if ((flat.includes("کوییک") || flat.includes("quik") || flat.includes("quick"))) return "quick";

  if (flat.includes("سمند") || flat.includes("samand")) return "samand-lx";

  const isMvm = /mvm|امویام/.test(brand) || /mvm|امویام/.test(flat);
  if (isMvm && model.includes("315")) return "mvm-315";

  const isPeugeot = brand.includes("پژو") || brand.includes("peugeot") || flat.includes("پژو");
  if (isPeugeot && model.includes("207")) return "peugeot-207";
  if (isPeugeot && model.includes("206") && !model.includes("صندوق") && !model.includes("sd")) return "peugeot-206";

  if (flat.includes("دنا") || flat.includes("dena")) return "dena";

  if (flat.includes("کرولا") || flat.includes("corolla")) {
    return flat.includes("کراس") || flat.includes("cross") ? null : "toyota-corolla";
  }
  if ((brand.includes("تویوتا") || brand.includes("toyota")) && !model) return "toyota-corolla";

  if (flat.includes("النترا") || flat.includes("elantra")) return "hyundai-elantra";

  if ((flat.includes("تیبا") || flat.includes("tiba")) && !flat.includes("ساینا") && !flat.includes("saina")) return "tiba";

  if (flat.includes("تندر") || flat.includes("tondar") || model === "l90") return "tondar-90";

  return null;
}

function fromBase(rel: string) {
  if (typeof document === "undefined") return `/${rel}`;
  return new URL(rel, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
}

export function studioPhotoUrl(slug: string) {
  return fromBase(`studio/${slug}.webp`);
}

/* ── ابزار تصویر در مرورگر ─────────────────────────────────────────── */
function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error(BAD_IMAGE);
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

async function readPhoto(src: PhotoInput) {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const img = new Image();
  try {
    if (typeof src === "string" && !src.startsWith("data:") && !src.startsWith(location.origin)) {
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

/* برش هوش مصنوعی سرویس عکس فقط اگر اتصال Images واقعاً فعال باشد؛ در غیر این صورت فقط مدل محلی */
let capability: { until: number; enabled: Promise<boolean> } | undefined;
function hasCloudCutout() {
  if (navigator.onLine === false) return false;
  if (!capability || Date.now() >= capability.until) {
    const enabled = fetch(PHOTO_SERVICE_URL, { cache: "no-store", signal: AbortSignal.timeout(2000) })
      .then(async response => response.ok && (await response.json()).cutout === true)
      .catch(() => false);
    capability = { enabled, until: Date.now() + 120_000 };
  }
  return capability.enabled;
}

async function cloudAlpha(canvas: HTMLCanvasElement, job: AbortSignal): Promise<ImageData | undefined> {
  try {
    if (!await hasCloudCutout() || job.aborted) return;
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
    return;
  }
}

function assetBase() {
  return fromBase("garage-ai/");
}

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
      reject(new Error("مدل برش روی دستگاه لود نشد؛ اتصال اینترنت را بررسی کن."));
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

async function processPhoto(src: PhotoInput, signal: AbortSignal) {
  const ctx = await readPhoto(src);
  signal.throwIfAborted();
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  let clear = 0;
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i] < 24) clear++;
  const transparent = clear > width * height * 0.02;

  if (transparent) {
    const mask = await segment({ base: assetBase(), source: image, kind: "alpha" }, signal);
    return { url: mask ? await frame(mask) : undefined, ratio: width / height };
  }

  const [original, cloud] = await Promise.all([
    dataUrl(ctx.canvas),
    cloudAlpha(ctx.canvas, signal),
  ]);
  signal.throwIfAborted();
  const small = surface(320, 320);
  small.drawImage(ctx.canvas, 0, 0, 320, 320);
  const mask = await segment({
    base: assetBase(), source: image, kind: "photo",
    thumbnail: small.getImageData(0, 0, 320, 320), cloud,
  }, signal);
  signal.throwIfAborted();
  if (!mask) return { original, ratio: width / height };
  return { url: await frame(mask), original, ratio: mask.width / mask.height };
}

export async function cutoutCar(src: PhotoInput) {
  try { return (await processPhoto(src, new AbortController().signal)).url ?? null; }
  catch { return null; }
}

/* ── جستجوی مرجع واقعی فقط با نمای جلو (برای مدل‌های خارج کتابخانهٔ ۱۰تایی) ──────── */
const REJECT_TITLE = /rear|hinten|back|arri[eè]re|traseira|side view|side-view|profile|interior|engine|logo|badge|emblem|wheel|hubcap|close.?up|abandoned|wreck|scrap|crash|accident|burn|rust|police|taxi|rally|racing|wrc|drift|bus\b|truck|lorry|\bvan\b|pickup/i;

function modelTokensFor(v: CarSpec) {
  const brandEn = brandToEnglish(v.brand, v.brandEn) || "car";
  const modelEn = modelToEnglish(v.model) || "";
  const cleanBrand = brandEn.split(" ").filter(w => !/^(iran|khodro)$/i.test(w)).slice(0, 2).join(" ") || brandEn;
  const modelWords = modelEn.split(/\s+/).filter(Boolean);
  const numeric = modelWords.find(w => /\d/.test(w));
  const word = modelWords.find(w => /^[a-z]{3,}$/i.test(w) && !/^(sedan|car|plus|seda)$/i.test(w));
  const token = numeric || word || modelWords[0] || "";
  return { cleanBrand, modelEn: modelEn || token, token };
}

function tokenPresent(title: string, token: string) {
  if (!token) return true;
  return new RegExp(`(^|[^a-z0-9])${token.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(title);
}

type RefItem = { url: string; source: string; score: number; title: string };

async function findStudioReferences(spec: CarSpec, signal: AbortSignal): Promise<RefItem[]> {
  const { cleanBrand, modelEn, token } = modelTokensFor(spec);
  const queries = [
    `${cleanBrand} ${modelEn} front left`,
    `${cleanBrand} ${modelEn} front`,
    ...(token ? [`${cleanBrand} ${token} car`] : []),
  ].map(q => q.trim()).filter(q => q.length >= 3);

  const found = new Map<string, RefItem>();
  for (const q of queries) {
    signal.throwIfAborted();
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: `filetype:bitmap ${q}`,
      gsrnamespace: "6",
      gsrlimit: "24",
      prop: "imageinfo",
      iiprop: "url|size|mime",
      iiurlwidth: "960",
      origin: "*",
      format: "json",
    });
    let pages: Record<string, { title?: string; imageinfo?: { thumburl?: string; url?: string; mime?: string; width?: number; height?: number; descriptionurl?: string }[] }> = {};
    try {
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
        headers: { Accept: "application/json" },
        credentials: "omit",
        signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : signal,
      });
      if (!res.ok) continue;
      pages = (await res.json())?.query?.pages ?? {};
    } catch {
      continue;
    }
    for (const p of Object.values(pages)) {
      const ii = p.imageinfo?.[0];
      const title: string = p.title ?? "";
      if (!ii || !/image\/(jpeg|png)/i.test(ii.mime || "")) continue;
      if (REJECT_TITLE.test(title)) continue;
      if (!tokenPresent(title, token)) continue;
      if (ii.width && ii.height && ii.width < ii.height * 1.12) continue;

      const isFrontLeft = /front[_\s,-]*left/i.test(title);
      const hasFront = /\bfront\b/i.test(title);
      if (!hasFront && !isFrontLeft && !q.endsWith(" car")) continue;

      let score = isFrontLeft ? 120 : hasFront ? 50 : 25;
      if (/corolla/i.test(title) && /\bcross\b/i.test(title) && !/cross/i.test(modelEn)) continue;
      score += /sedan|saloon/i.test(title) ? 12 : 0;
      score += /lx|gl|sl|elx/i.test(title) ? 4 : 0;

      const raw = ii.thumburl || ii.url || "";
      const url = raw.split("?")[0];
      if (!url) continue;
      found.set(url, { url, source: ii.descriptionurl || "https://commons.wikimedia.org", score, title });
    }
    if ([...found.values()].some(x => x.score >= 120)) break;
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 6);
}

async function fetchReferenceBlob(url: string, signal: AbortSignal) {
  const res = await fetch(url.split("?")[0], { credentials: "omit", signal });
  if (!res.ok) throw new Error(BAD_IMAGE);
  return res.blob();
}

/* ── مدیریت کارها و ذخیره در وضعیت خودرو ─────────────────────────── */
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

function runJob(id: string, taskBody: (signal: AbortSignal, before: Vehicle) => Promise<boolean | "cancelled">) {
  jobs.get(id)?.controller.abort();
  const controller = new AbortController();
  const { signal } = controller;
  const cancelled: Result = { cut: false, cancelled: true };
  const before = getState().vehicles.find(v => v.id === id);
  if (!before) return Promise.resolve(cancelled);

  const task = (async (): Promise<Result> => {
    try {
      const done = await taskBody(signal, before);
      return !signal.aborted && done === true ? { cut: true } : cancelled;
    } catch (error) {
      if (signal.aborted) return cancelled;
      const warning = error instanceof Error ? error.message : NO_MASK;
      attempts.set(id, { key: keyOf(before), error: warning });
      return { cut: false, warning };
    }
  })();

  const aborted = new Promise<Result>(resolve => signal.addEventListener("abort", () => resolve(cancelled), { once: true }));
  const work = trackGeneration(id, Promise.race([task, aborted]).finally(() => {
    if (jobs.get(id)?.controller === controller) jobs.delete(id);
  }));
  jobs.set(id, { controller, work });
  return work;
}

function currentPhoto(id: string) {
  return getState().vehicles.find(v => v.id === id);
}

export function applyStudioTemplate(id: string) {
  const v = currentPhoto(id);
  if (!v) return null;
  const slug = studioSlugFor(v);
  if (!slug) return null;
  jobs.get(id)?.controller.abort();
  attempts.delete(id);
  updateItem("vehicles", id, {
    photoUrl: studioPhotoUrl(slug),
    photoOriginal: undefined,
    photoSource: undefined,
    photoProvider: "ai",
    photoQuery: `${MARK}studio|${slug}`,
  });
  return slug;
}

export function generateCarPhoto(id: string, spec: CarSpec) {
  return runJob(id, async (signal) => {
    const slug = studioSlugFor(spec);
    if (slug) {
      if (signal.aborted) return false;
      applyStudioTemplate(id);
      return true;
    }

    // مدل‌های بیرون از کتابخانه: عکس واقعی نمای جلو با لوگوی واقعی خودش از پس‌زمینه جدا می‌شود
    const refs = await findStudioReferences(spec, signal);
    if (!refs.length) throw new Error(NO_REFERENCE);
    for (const ref of refs) {
      if (signal.aborted) return false;
      try {
        const blob = await fetchReferenceBlob(ref.url, signal);
        const beforeNow = currentPhoto(id);
        if (signal.aborted || !beforeNow) return false;
        const res = await processPhoto(blob, signal);
        if (signal.aborted || !res.url) continue;
        if (res.ratio !== undefined && (res.ratio < 1.2 || res.ratio > 4.2)) continue;
        attempts.delete(id);
        updateItem("vehicles", id, {
          photoUrl: res.url,
          photoOriginal: res.original,
          photoProvider: "commons",
          photoSource: ref.source,
          photoQuery: `${MARK}ref|${ref.title}`,
        });
        return true;
      } catch {
        continue;
      }
    }
    throw new Error(NO_REFERENCE);
  });
}

export function saveOwnCarPhoto(id: string, src: PhotoInput) {
  return runJob(id, async (signal, before) => {
    const res = await processPhoto(src, signal);
    if (signal.aborted) return false;
    if (!res.url) throw new Error(NO_MASK);
    const now = currentPhoto(id);
    if (!now || now.photoUrl !== before.photoUrl) return false;
    attempts.delete(id);
    updateItem("vehicles", id, {
      photoUrl: res.url,
      photoOriginal: res.original,
      photoProvider: "manual",
      photoSource: undefined,
      photoQuery: `${MARK}manual`,
    });
    return true;
  });
}

export function ensureCarCutout(v: Vehicle, onlineRetry = false) {
  const now = currentPhoto(v.id);
  if (!now || now.photoUrl !== v.photoUrl || now.photoQuery !== v.photoQuery) return null;
  const active = jobs.get(v.id);
  if (active) return active.work;

  const slug = studioSlugFor(now);
  const isManualPhoto = now.photoProvider === "manual" && isCutout(now);

  // مدل‌های دارای قالب استودیویی (به جز عکس شخصی کاربر) همیشه قالب استاندارد خودشان را می‌گیرند
  if (slug && !isManualPhoto && !now.photoQuery?.includes(`studio|${slug}`)) {
    applyStudioTemplate(v.id);
    return null;
  }
  if (isCutout(now)) return null;

  if (!now.photoUrl) {
    if (now.photoProvider === "manual") return null;
    if (slug) { applyStudioTemplate(v.id); return null; }
    return generateCarPhoto(now.id, now);
  }
  const issue = photoIssue(now);
  if (issue && (!onlineRetry || issue === NO_ORIGINAL)) return null;
  return runJob(now.id, async (signal, before) => {
    const res = await processPhoto(now.photoUrl!, signal);
    if (signal.aborted) return false;
    if (!res.url) throw new Error(NO_MASK);
    attempts.delete(v.id);
    updateItem("vehicles", v.id, {
      photoUrl: res.url,
      photoOriginal: res.original ?? before.photoOriginal,
      photoProvider: before.photoProvider ?? "manual",
      photoQuery: `${MARK}manual`,
    });
    return true;
  });
}
