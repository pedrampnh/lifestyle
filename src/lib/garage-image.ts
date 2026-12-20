/* ساخت عکس خودرو.
 * مرورگر کاربر فقط با «سرویس عکس» خود برنامه حرف می‌زند (یک Worker روی Cloudflare که مالک برنامه
 * یک بار راه‌اندازی کرده است). کاربر هیچ تنظیمی نمی‌بیند و هیچ کلیدی داخل برنامه نیست.
 * پاسخ سرویس یک تصویر Base64 است؛ آن را به data:image تبدیل و قبل از ذخیره واقعاً باز می‌کنیم. */
import { useSyncExternalStore } from "react";
import type { Vehicle } from "./store";
import { DEFAULT_CAR_TEMPLATE, buildCarRequest, type CarPhotoRequest, type CarTemplateId } from "./car-templates";
import type { GeneratedCarPhoto } from "./vehicles";

/** آدرس سرویس عکس؛ فقط وقتی سرویس را جابه‌جا کنی لازم است عوض شود. */
export const PHOTO_SERVICE_URL = (import.meta.env.VITE_PHOTO_SERVICE_URL as string | undefined) || "https://personal-life.pedram-pnh94.workers.dev/";

/** پیام‌های کاربر عمداً ساده‌اند؛ جزئیات فنی فقط در کنسول می‌ماند. */
export const PHOTO_FAILED_MESSAGE = "ساخت عکس فعلاً انجام نشد؛ کمی بعد دوباره تلاش کن.";
const OFFLINE_MESSAGE = "برای ساخت عکس به اینترنت نیاز است؛ اتصالت را بررسی کن و دوباره تلاش کن.";
const TIMEOUT_MESSAGE = "ساخت عکس بیش از حد طول کشید؛ دوباره تلاش کن.";

function fail(detail: unknown, message = PHOTO_FAILED_MESSAGE): never {
  console.error("[car-photo]", detail);
  throw new Error(message);
}

export function toDataUrl(value: string): string {
  const input = value.trim();
  const match = input.match(/^data:(image\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([\s\S]+)$/i);
  const payload = (match?.[2] ?? input).replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!payload || !/^[a-z0-9+/]*={0,2}$/i.test(payload)) fail("response is not base64");

  const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
  let bytes = "";
  try {
    bytes = atob(padded);
  } catch {
    fail("base64 decode failed");
  }
  if (bytes.length < 100) fail("image is too small");

  const b = (i: number) => bytes.charCodeAt(i);
  let mime = match?.[1]?.toLowerCase();
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) mime = "image/jpeg";
  else if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) mime = "image/png";
  else if (bytes.slice(0, 4) === "RIFF" && bytes.slice(8, 12) === "WEBP") mime = "image/webp";
  if (!mime || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime)) fail(`unsupported image type: ${mime}`);
  return `data:${mime};base64,${padded}`;
}

/** تا وقتی مرورگر تصویر را باز نکرده، آن را ذخیره یا موفق اعلام نمی‌کنیم. */
export function verifyImageLoads(src: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = window.setTimeout(() => {
      image.src = "";
      console.error("[car-photo] image load timeout");
      reject(new Error(PHOTO_FAILED_MESSAGE));
    }, 30_000);
    image.onload = () => {
      window.clearTimeout(timeout);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) resolve();
      else {
        console.error("[car-photo] image has no size");
        reject(new Error(PHOTO_FAILED_MESSAGE));
      }
    };
    image.onerror = () => {
      window.clearTimeout(timeout);
      console.error("[car-photo] browser could not open the image");
      reject(new Error(PHOTO_FAILED_MESSAGE));
    };
    image.src = src;
  });
}

async function requestAiImage(payload: CarPhotoRequest): Promise<string> {
  let res: Response;
  try {
    res = await fetch(PHOTO_SERVICE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") fail(error, TIMEOUT_MESSAGE);
    if (typeof navigator !== "undefined" && navigator.onLine === false) fail(error, OFFLINE_MESSAGE);
    return fail(error);
  }

  const body = (await res.json().catch(() => ({}))) as { image?: unknown; error?: unknown; code?: unknown };
  if (!res.ok) {
    // جزئیات فقط در کنسول برای عیب‌یابی مالک؛ پیام رابط کاربری فنی نیست.
    console.error("[car-photo] service response", { status: res.status, code: body.code ?? "unknown" });
    throw new Error(PHOTO_FAILED_MESSAGE);
  }
  if (typeof body.image !== "string" || !body.image.trim()) fail("response has no image");

  const imageUrl = toDataUrl(body.image as string);
  await verifyImageLoads(imageUrl);
  return imageUrl;
}

export type ImageEditRequest = {
  image?: string;
  imageUrl?: string;
  width: number;
  height: number;
  color?: string;
  colorHex?: string;
  scene: CarTemplateId;
  sport: boolean;
  subject?: string;
};

/** ویرایش عکس واقعیِ پیداشده: شکل خودرو حفظ می‌شود، فقط رنگ و محیط تغییر می‌کند */
export async function requestImageEdit(payload: ImageEditRequest): Promise<string> {
  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let res: Response;
    try {
      res = await fetch(PHOTO_SERVICE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "edit", ...payload }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) fail(error, OFFLINE_MESSAGE);
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }
      if (error instanceof DOMException && error.name === "TimeoutError") fail(error, TIMEOUT_MESSAGE);
      return fail(error);
    }

    const body = (await res.json().catch(() => ({}))) as { image?: unknown; error?: unknown; code?: unknown };
    if (res.ok && typeof body.image === "string" && body.image.trim()) {
      const dataUrl = toDataUrl(body.image);
      await verifyImageLoads(dataUrl);
      return dataUrl;
    }

    const code = String(body.code ?? "unknown");
    console.error("[car-photo] edit service response", { attempt: attempt + 1, status: res.status, code });
    if (code === "WORKERS_AI_DAILY_QUOTA") {
      throw new Error("سهمیهٔ رایگان امروز تمام شده؛ عکس واقعی خودرو حفظ شده است.");
    }
    if (attempt < maxAttempts - 1 && res.status >= 500) {
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      continue;
    }
  }
  throw new Error(PHOTO_FAILED_MESSAGE);
}

type PhotoInput = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;

export async function generateAiCarPhoto(v: PhotoInput, opts?: { templateId?: CarTemplateId }): Promise<GeneratedCarPhoto> {
  const url = await requestAiImage(buildCarRequest(v, opts?.templateId ?? DEFAULT_CAR_TEMPLATE));
  return { url, source: "ai", query: opts?.templateId ?? DEFAULT_CAR_TEMPLATE, provider: "ai" };
}

/* ---------- وضعیت «در حال ساخت عکس» برای نمایش روی کارت خودرو ---------- */
const active = new Map<string, number>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function trackGeneration<T>(vehicleId: string, task: Promise<T>): Promise<T> {
  active.set(vehicleId, (active.get(vehicleId) ?? 0) + 1);
  notify();
  return task.finally(() => {
    const left = (active.get(vehicleId) ?? 1) - 1;
    if (left > 0) active.set(vehicleId, left);
    else active.delete(vehicleId);
    notify();
  });
}

export function useGenerating(vehicleId: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => active.has(vehicleId),
    () => false,
  );
}
