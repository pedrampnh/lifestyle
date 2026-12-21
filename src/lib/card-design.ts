/* ساخت طرح کارت بانکی با همان سرویس هوش مصنوعیِ عکس خودرو (Worker روی Cloudflare).
 * - فقط «نام بانک، رنگ پایه و سبک» فرستاده می‌شود؛ شمارهٔ کارت، CVV2، شبا و نام صاحب کارت هرگز خارج از دستگاه نمی‌روند.
 * - سرویس فقط هنر پس‌زمینه را می‌سازد (بدون هیچ متن/عدد)؛ شماره و نام روی آن توسط خود برنامه چاپ می‌شود.
 * - اگر Worker هنوز به نسخهٔ دارای حالت «card» به‌روز نشده باشد، برنامه خودش متوجه می‌شود (فیلد card در پاسخ GET)
 *   و بدون مصرف سهمیه به طرح رنگیِ داخلی برمی‌گردد. */
import { useEffect, useState } from "react";
import { PHOTO_FAILED_MESSAGE, PHOTO_SERVICE_URL, toDataUrl, verifyImageLoads } from "./garage-image";
import { BANK_THEMES, bankMetaOf, type BankThemeId } from "./banks";
import type { BankCard } from "./store";

export type CardFinish = "glossy" | "classic" | "metallic" | "minimal";

export const CARD_FINISHES: { id: CardFinish; label: string; emoji: string }[] = [
  { id: "glossy", label: "براق مدرن", emoji: "✨" },
  { id: "classic", label: "کلاسیک", emoji: "🏛️" },
  { id: "metallic", label: "فلزی لوکس", emoji: "🪙" },
  { id: "minimal", label: "مینیمال", emoji: "▫️" },
];
export const DEFAULT_CARD_FINISH: CardFinish = "glossy";

export type CardServiceStatus = "checking" | "ready" | "needs-update" | "unreachable";
export type CardDesignErrorCode = "needs-update" | "unreachable" | "quota" | "busy" | "failed";

export class CardDesignError extends Error {
  code: CardDesignErrorCode;
  constructor(code: CardDesignErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

const MESSAGES: Record<CardDesignErrorCode, string> = {
  "needs-update": "سرویس عکس هنوز برای ساخت طرح کارت به‌روز نشده؛ افزونهٔ Worker را اضافه کن (راهنما پایین همین بخش است). فعلاً طرح رنگی ساده فعال است.",
  unreachable: "اتصال به سرویس عکس برقرار نشد؛ اینترنت را بررسی کن. فعلاً طرح رنگی ساده فعال است.",
  quota: "سهمیهٔ رایگان امروز تمام شده؛ فردا دوباره امتحان کن. فعلاً طرح رنگی ساده فعال است.",
  busy: "سرویس شلوغ است؛ چند ثانیه بعد دوباره تلاش کن.",
  failed: PHOTO_FAILED_MESSAGE,
};

/* ---------- بررسی آمادگی سرویس (یک‌بار و با کش) ---------- */
let statusCache: Promise<CardServiceStatus> | null = null;

export function checkCardService(force = false): Promise<CardServiceStatus> {
  if (statusCache && !force) return statusCache;
  statusCache = (async (): Promise<CardServiceStatus> => {
    try {
      const res = await fetch(PHOTO_SERVICE_URL, { method: "GET", signal: AbortSignal.timeout(8000) });
      if (!res.ok) return "unreachable";
      const body = (await res.json().catch(() => ({}))) as { card?: unknown };
      return body.card === true ? "ready" : "needs-update";
    } catch {
      return "unreachable";
    }
  })().then((s) => {
    // خطای شبکه را کش نمی‌کنیم تا دفعهٔ بعد دوباره امتحان شود
    if (s === "unreachable") statusCache = null;
    return s;
  });
  return statusCache;
}

export function useCardServiceStatus(enabled: boolean) {
  const [status, setStatus] = useState<CardServiceStatus>("checking");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void checkCardService(tick > 0).then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, [tick, enabled]);
  return {
    status,
    recheck: () => {
      setStatus("checking");
      setTick((t) => t + 1);
    },
  };
}

/* ---------- کلید و کش طرح ---------- */
export const cardDesignKey = (bank: string, themeId: string, finish: CardFinish) => [bank.trim(), themeId, finish].join("|");

export function findCachedDesign(cards: Pick<BankCard, "designKey" | "designUrl">[], key: string): string | undefined {
  return cards.find((c) => c.designKey === key && c.designUrl)?.designUrl;
}

/* ---------- تبدیل خروجی سرویس به پس‌زمینهٔ سبک با نسبت واقعی کارت ---------- */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image load failed"));
    img.src = src;
  });
}

async function toCardBackground(dataUrl: string): Promise<string> {
  try {
    const img = await loadImage(dataUrl);
    const W = 720;
    const H = Math.round(W / 1.586);
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const sw = W / scale;
    const sh = H / scale;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return dataUrl;
  }
}

/* ---------- درخواست ساخت طرح ---------- */
export type CardDesignInput = { bank: string; themeId: BankThemeId; finish: CardFinish; variant?: number };

export async function requestCardDesign(input: CardDesignInput): Promise<string> {
  const status = await checkCardService();
  if (status === "needs-update") throw new CardDesignError("needs-update", MESSAGES["needs-update"]);
  if (status === "unreachable") throw new CardDesignError("unreachable", MESSAGES.unreachable);

  const meta = bankMetaOf(input.bank);
  // نکته: عمداً هیچ دادهٔ شخصی (شماره کارت، CVV، شبا، نام صاحب کارت) در این بدنه نیست
  const payload = {
    mode: "card",
    bank: input.bank,
    bankEn: meta.en,
    palette: BANK_THEMES[input.themeId].prompt,
    finish: input.finish,
    variant: input.variant ?? 0,
  };

  let res: Response;
  try {
    res = await fetch(PHOTO_SERVICE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    console.error("[card-design]", error);
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new CardDesignError("unreachable", MESSAGES.unreachable);
    throw new CardDesignError("failed", MESSAGES.failed);
  }

  const body = (await res.json().catch(() => ({}))) as { image?: unknown; kind?: unknown; code?: unknown };
  if (!res.ok) {
    console.error("[card-design] service response", { status: res.status, code: body.code ?? "unknown" });
    if (body.code === "WORKERS_AI_DAILY_QUOTA") throw new CardDesignError("quota", MESSAGES.quota);
    if (res.status === 429) throw new CardDesignError("busy", MESSAGES.busy);
    throw new CardDesignError("failed", MESSAGES.failed);
  }
  // اگر Worker قدیمی بوده و درخواست را مثل عکس خودرو جواب داده، آن تصویر را هرگز به‌عنوان کارت نمی‌پذیریم
  if (body.kind !== "card" || typeof body.image !== "string" || !body.image.trim()) {
    throw new CardDesignError("needs-update", MESSAGES["needs-update"]);
  }
  try {
    const url = toDataUrl(body.image);
    await verifyImageLoads(url);
    return await toCardBackground(url);
  } catch {
    throw new CardDesignError("failed", MESSAGES.failed);
  }
}

export const cardDesignMessage = (error: unknown) => (error instanceof Error ? error.message : MESSAGES.failed);
