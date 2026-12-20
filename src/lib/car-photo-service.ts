/* خط لولهٔ یکپارچهٔ عکس خودرو برای همهٔ مدل‌ها:
 * ۱) پیدا کردن عکس واقعیِ دقیق همان نسل و مدل (از موتور عمومی real-car-photo).
 * ۲) ویرایش تصویرمحور (حفظ ۱۰۰٪ بدنه و مدل واقعی خودرو، تغییر رنگ بدنه به رنگ ثبت‌شده و تغییر محیط به تمپلیت انتخابی).
 * ۳) نگه‌داشتن مرجعِ تمیزِ اصلی تا با هر بار عوض کردن رنگ یا تمپلیت، ویرایش از روی عکس خامِ باکیفیت انجام شود. */
import type { Vehicle } from "./store";
import { colorOf, colorToEnglish, describeVehicleEn, modelToEnglish } from "./vehicles";
import type { CarTemplateId } from "./car-templates";
import { DEFAULT_CAR_TEMPLATE } from "./car-templates";
import { findRealCarPhoto } from "./real-car-photo";
import { generateAiCarPhoto, requestImageEdit, verifyImageLoads } from "./garage-image";

export type ResolvedCarPhoto = {
  url: string;
  source: string;
  query: string;
  provider: "commons" | "ai";
  editWarning?: string;
};

type PhotoInput = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;

const MAX_REFERENCE = 384;

async function loadPhotoElement(source: string): Promise<HTMLImageElement> {
  let objectUrl: string | null = null;
  try {
    const img = new Image();
    img.decoding = "sync";
    const src = source.startsWith("data:")
      ? source
      : await (async () => {
          const res = await fetch(source, { cache: "force-cache" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          objectUrl = URL.createObjectURL(await res.blob());
          return objectUrl;
        })();
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("timeout")), 20_000);
      img.onload = () => {
        window.clearTimeout(timer);
        resolve();
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("image load failed"));
      };
      img.src = src;
    });
    return img;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/** کوچک‌سازی مرجع به مضرب ۳۲ زیر ۵۱۲ پیکسل و خروجی مضرب ۶۴ استاندارد مدل FLUX.2 */
function resizeForFlux(img: HTMLImageElement) {
  const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 1.5;
  const scale = Math.min(1, MAX_REFERENCE / Math.max(img.width, img.height));
  const w = Math.max(128, Math.min(448, Math.round((img.width * scale) / 32) * 32));
  const h = Math.max(128, Math.min(448, Math.round((img.height * scale) / 32) * 32));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(img, 0, 0, w, h);

  let outW = 768;
  let outH = 512;
  if (ratio < 1.15) {
    outW = 768;
    outH = 768;
  } else if (ratio < 1.42) {
    outW = 768;
    outH = 576;
  }

  return {
    image: canvas.toDataURL("image/jpeg", 0.88).split(",")[1] ?? "",
    width: outW,
    height: outH,
  };
}

async function prepareReferencePayload(source: string) {
  try {
    const img = await loadPhotoElement(source);
    return resizeForFlux(img);
  } catch (error) {
    if (/^https:\/\/(upload|thumb)\.wikimedia\.org\//i.test(source)) {
      return { imageUrl: source, width: 768, height: 512 };
    }
    throw error;
  }
}

/** ویرایش عکس مرجع واقعی با حفظ کامل بدنهٔ خودرو و اعمال رنگ ثبت‌شده + صحنهٔ تمپلیت */
export async function editRealCarPhoto(
  referenceSource: string,
  v: PhotoInput,
  scene: CarTemplateId = DEFAULT_CAR_TEMPLATE,
): Promise<ResolvedCarPhoto> {
  const prepared = await prepareReferencePayload(referenceSource);
  const identity = describeVehicleEn(v);
  const hasExplicitColor = Boolean(v.color?.trim());
  const paintEn = hasExplicitColor ? colorToEnglish(v.color) : undefined;
  const paintHex = hasExplicitColor ? colorOf(v.color)?.hex : undefined;

  const imageUrl = await requestImageEdit({
    ...prepared,
    color: paintEn,
    colorHex: paintHex,
    scene,
    sport: identity.tier === "sport",
    subject: identity.subjectEn || undefined,
  });

  return {
    url: imageUrl,
    source: referenceSource.startsWith("https://") ? referenceSource : "ai",
    query: `edit:${paintEn || "original"}|${scene}|${modelToEnglish(v.model)}`,
    provider: "ai",
  };
}

/** جریان خودکار پس از ثبت یا تغییر مشخصات خودرو: پیدا کردن عکس دقیق + اعمال رنگ و تمپلیت استودیو */
export async function resolveAutomaticCarPhoto(v: PhotoInput): Promise<ResolvedCarPhoto> {
  const real = await findRealCarPhoto(v);
  if (!real) {
    return generateAiCarPhoto(v, { templateId: DEFAULT_CAR_TEMPLATE });
  }
  try {
    return await editRealCarPhoto(real.url, v, DEFAULT_CAR_TEMPLATE);
  } catch (error) {
    const warning = error instanceof Error ? error.message : "تغییر رنگ انجام نشد؛ عکس واقعی خودرو ثبت شد.";
    return { ...real, editWarning: warning };
  }
}

export async function resolveManualRealCarPhoto(v: PhotoInput): Promise<ResolvedCarPhoto | null> {
  return findRealCarPhoto(v);
}

const isDirectImageUrl = (s?: string) =>
  Boolean(s && /^https:\/\/(upload|thumb)\.wikimedia\.org\//i.test(s));

/** طراحی عکس خودرو با تمپلیت و رنگ فعلی (همیشه از روی عکس مرجعِ تمیز، نه ویرایش روی ویرایش قبلی) */
export async function styleVehiclePhoto(
  vehicle: Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year" | "photoUrl" | "photoSource" | "photoProvider">,
  scene: CarTemplateId,
): Promise<ResolvedCarPhoto> {
  // ۱) اگر کاربر خودش عکسی از گوشی/لینک گذاشته، روی همان عکسِ خودش تمپلیت و رنگ را اعمال کن
  if (vehicle.photoProvider === "manual" && vehicle.photoUrl) {
    const edited = await editRealCarPhoto(vehicle.photoUrl, vehicle, scene);
    await verifyImageLoads(edited.url);
    return { ...edited, source: vehicle.photoUrl };
  }

  // ۲) پیدا کردن عکس مرجعِ تمیزِ همین مدل (یا استفاده از مرجع ویکی‌مدیای ذخیره‌شده)
  const real = await findRealCarPhoto(vehicle);
  const cleanRef = real?.url ?? (isDirectImageUrl(vehicle.photoSource) ? vehicle.photoSource! : undefined);

  if (cleanRef) {
    const edited = await editRealCarPhoto(cleanRef, vehicle, scene);
    await verifyImageLoads(edited.url);
    return edited;
  }

  // ۳) اگر کاربر عکس دیگری روی خودرو دارد، از همان استفاده کن
  if (vehicle.photoUrl) {
    const edited = await editRealCarPhoto(vehicle.photoUrl, vehicle, scene);
    await verifyImageLoads(edited.url);
    return edited;
  }

  // ۴) تنها برای مدل‌هایی که هیچ عکس مرجعی در اینترنت ندارند
  return generateAiCarPhoto(vehicle, { templateId: scene });
}
