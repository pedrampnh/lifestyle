/* صحنه‌های عکس گاراژ. متن دستور ساخت عکس داخل سرویس عکس نگه‌داری می‌شود (cloudflare/worker.js)؛
 * برنامه فقط مشخصات خودرو و شناسهٔ صحنه را می‌فرستد. */
import type { Vehicle } from "./store";
import { describeVehicleEn } from "./vehicles";

export type CarTemplateId = "studio" | "night" | "coast" | "mountain" | "city";

export type CarTemplate = {
  id: CarTemplateId;
  title: string;
  emoji: string;
  hint: string;
};

export const CAR_TEMPLATES: CarTemplate[] = [
  { id: "studio", title: "استودیو لوکس", emoji: "🎬", hint: "پس‌زمینهٔ مینیمال و نورپردازی استودیویی" },
  { id: "night", title: "شب شهری", emoji: "🌃", hint: "خیابان خیس شب با نورهای نئون" },
  { id: "coast", title: "جاده ساحلی", emoji: "🌊", hint: "غروب آفتاب کنار دریا" },
  { id: "mountain", title: "کوهستان", emoji: "⛰️", hint: "جادهٔ جنگلی و کوه‌های مه‌آلود" },
  { id: "city", title: "خیابان شهری", emoji: "🏙️", hint: "نور روز و خیابان مدرن" },
];

export const DEFAULT_CAR_TEMPLATE: CarTemplateId = "studio";

export type CarInput = Pick<Vehicle, "name" | "brand" | "brandEn" | "model" | "color" | "year">;

export function isCarTemplateId(v: unknown): v is CarTemplateId {
  return typeof v === "string" && CAR_TEMPLATES.some((t) => t.id === v);
}

export type CarPhotoRequest = { subject: string; sport: boolean; scene: CarTemplateId };

const cleanSubject = (s: string) =>
  s
    .replace(/[^A-Za-z0-9 .+\-\/()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

/** مشخصات انگلیسی خودرو (رنگ، سال، سازنده، مدل) از همان منطق گاراژ؛ بدون هیچ متن آزاد دیگری */
export function buildCarRequest(v: CarInput, scene: CarTemplateId): CarPhotoRequest {
  const d = describeVehicleEn(v);
  const subject = cleanSubject([d.paintEn, d.subjectEn].filter(Boolean).join(" ")) || "passenger car";
  return { subject, sport: d.tier === "sport", scene: isCarTemplateId(scene) ? scene : DEFAULT_CAR_TEMPLATE };
}
