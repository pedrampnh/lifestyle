/* موتور عمومی پیدا کردن عکس واقعی خودرو با تشخیص نسل، سال ساخت و نام‌های معادل جهانی (OEM).
 * از چهار لایهٔ سیستماتیک با کش CDN ویکی‌پدیا استفاده می‌کند تا نه نسل جدیدِ اشتباهی بیاورد،
 * نه لوگو/صفحهٔ غیرخودرویی، و نه به محدودیت نرخ درخواست (429) برخورد کند. */
import {
  BAD_COMMONS_TITLE,
  commonsSearch,
  describeVehicleEn,
  findCarPhoto,
  scorePhotoYear,
  toLatinDigits,
  yearToGregorian,
  type CarPhoto,
} from "./vehicles";
import type { Vehicle } from "./store";

type PhotoInput = Pick<Vehicle, "brand" | "brandEn" | "model" | "color" | "year">;
type WikiLang = "fa" | "en" | "fr";

const normText = (s?: string) =>
  toLatinDigits(s ?? "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toFaDigits = (s: string) => s.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const uniq = (list: string[]) => Array.from(new Set(list.filter(Boolean)));

const CAR_TEXT_FA = /(خودرو|اتومبیل|سدان|هاچ‌بک|هاچبک|شاسی‌بلند|کراس‌اوور|کراس‌اور|وانت|کوپه|خودروساز|ساخت شرکت|مونتاژ)/;
const CAR_TEXT_EN = /\b(car|cars|automobile|vehicle|sedan|saloon|hatchback|suv|crossover|coupe|pickup|minivan|wagon|roadster|supercar|subcompact|compact|mid-size|automaker|marque|produced by|manufactured by)\b/i;
const CAR_TEXT_FR = /\b(voiture|automobile|véhicule|berline|citadine|suv|crossover|coupé|cabriolet|constructeur)\b/i;
const NON_CAR_FILE = /\.(svg|gif|tif|tiff|pdf|webm|ogv)(\?|$)|logo|emblem|coat_of_arms|flag|map|headquarters|factory|building|portrait|mountain|bird|general/i;

/** تبدیل آدرس تصویر ویکی‌مدیا به اندازهٔ استاندارد ۹۶۰ پیکسل (سریع، کش‌شده، سازگار با CORS) */
export function wikiThumbUrl(src: string, size = 960): string {
  try {
    const u = new URL(src);
    u.search = "";
    const thumbMatch = u.pathname.match(/^(.*\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+))\/\d+px-[^/]+$/i);
    if (thumbMatch) {
      u.pathname = `${thumbMatch[1]}/${size}px-${thumbMatch[2]}`;
      return u.toString();
    }
    const rawMatch = u.pathname.match(/^(\/wikipedia\/commons)\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|webp))$/i);
    if (rawMatch) {
      u.pathname = `${rawMatch[1]}/thumb/${rawMatch[2]}/${rawMatch[3]}/${size}px-${rawMatch[3]}`;
      return u.toString();
    }
    return u.toString();
  } catch {
    return src;
  }
}

type WikiTarget = { lang: WikiLang; title: string };
type MarketRule = {
  match: (hay: string, yr?: number) => boolean;
  wiki?: WikiTarget[];
  categories?: string[];
  commons?: string[];
  excludeRe?: RegExp;
  preferredRe?: RegExp;
  defaultYear?: number;
};

/* جدول سیستماتیک تطبیق نسل‌های بازار ایران و نام‌های معادل جهانی (OEM) */
const MARKET_RULES: MarketRule[] = [
  // --- رنو بازار ایران (نسل اول تندر ۹۰ / ساندرو / مگان ۲) ---
  {
    match: (h) => /\b(tondar|l90|logan\s*90)\b|تندر|ال\s*90|ال\s*نود/.test(h),
    categories: ["Category:Renault_Tondar_90"],
    wiki: [{ lang: "fr", title: "Dacia_Logan_I" }],
    commons: ["Renault Tondar 90", "Dacia Logan 2008 sedan"],
    excludeRe: /logan[ _-]*(ii|iii|2|3)\b|201[5-9]|202\d|stepway|mcv|van|pickup|station[ _-]?wagon|transporter|arak|کارواش/i,
    preferredRe: /tondar[ _-]?90|pars[ _-]?tondar|logan.*front/i,
    defaultYear: 2010,
  },
  {
    match: (h) => /stepway|استپ/.test(h) && /sandero|ساندرو|renault|رنو/.test(h),
    categories: ["Category:Dacia_Sandero_I"],
    commons: ["Renault Sandero Stepway 2011", "Dacia Sandero Stepway 2010"],
    wiki: [{ lang: "fr", title: "Dacia_Sandero_I" }],
    excludeRe: /sandero[ _-]*(ii|iii|2|3)\b|201[6-9]|202\d/i,
    preferredRe: /stepway/i,
    defaultYear: 2011,
  },
  {
    match: (h) => /\bsandero\b|ساندرو/.test(h),
    wiki: [{ lang: "fr", title: "Dacia_Sandero_I" }],
    categories: ["Category:Dacia_Sandero_I"],
    commons: ["Renault Sandero 2010", "Dacia Sandero 2009"],
    excludeRe: /sandero[ _-]*(ii|iii|2|3)\b|201[5-9]|202\d|stepway/i,
    defaultYear: 2010,
  },
  {
    match: (h, yr) => /\bmegane\b|مگان/.test(h) && (!yr || yr <= 2013),
    wiki: [{ lang: "fr", title: "Renault_Mégane_II" }],
    categories: ["Category:Renault_Mégane_II_sedan"],
    commons: ["Renault Megane Sedan 2007"],
    excludeRe: /megane[ _-]*(iii|iv|3|4)|e-tech|201[4-9]|202\d|cc|cabrio|estate|grandtour/i,
    defaultYear: 2008,
  },

  // --- پژو و ایران‌خودرو ---
  {
    match: (h) => /206/.test(h) && /\bsd\b|صندوق|sedan/.test(h),
    categories: ["Category:Peugeot_206_SD"],
    wiki: [{ lang: "fa", title: "پژو ۲۰۶" }],
    commons: ["Peugeot 206 SD"],
    preferredRe: /206[ _-]?sd|sedan/i,
  },
  {
    match: (h) => /\b206\b/.test(h),
    wiki: [
      { lang: "fa", title: "پژو ۲۰۶" },
      { lang: "en", title: "Peugeot 206" },
    ],
    commons: ["2002 Peugeot 206"],
    excludeRe: /206\+|207|\bcc\b|\bsw\b|sedan|\bsd\b/i,
  },
  {
    match: (h) => /\b207i?\b/.test(h) && /peugeot|پژو|iran khodro|ایران خودرو/.test(h),
    wiki: [{ lang: "fa", title: "پژو ۲۰۷آی" }],
    categories: ["Category:Peugeot_207i", "Category:Peugeot_206+"],
    commons: ["Peugeot 207i", "Peugeot 206+"],
    excludeRe: /\bcc\b|\bsw\b|\brc\b|ep6|gti/i,
    preferredRe: /207i|206\+/i,
  },
  {
    match: (h) => /\bpars\b|پژو\s*پارس|\bپارس\b/.test(h) && !/tondar|تندر/.test(h),
    wiki: [{ lang: "fa", title: "پژو پارس" }],
    categories: ["Category:Peugeot_Pars"],
    commons: ["Peugeot Pars"],
  },
  {
    match: (h) => /\b405\b/.test(h),
    wiki: [{ lang: "fa", title: "پژو ۴۰۵" }],
    categories: ["Category:Peugeot_405_SLX"],
    commons: ["Peugeot 405 sedan"],
    excludeRe: /break|estate|mi16|t16|coupe/i,
  },
  {
    match: (h) => /\b(roa|rd|paykan|peykan)\b|پیکان|آردی|روآ/.test(h),
    wiki: [
      { lang: "fa", title: "پیکان (خودرو)" },
      { lang: "en", title: "Paykan" },
    ],
    categories: ["Category:Peugeot_ROA"],
    commons: ["Peugeot ROA", "IKCO Paykan"],
  },
  {
    match: (h) => /\bsoren\b|سورن/.test(h),
    wiki: [{ lang: "fa", title: "سمند سورن" }],
    categories: ["Category:IKCO_Soren"],
    commons: ["IKCO Soren"],
  },
  {
    match: (h) => /\bsamand\b|سمند/.test(h),
    wiki: [{ lang: "fa", title: "سمند" }],
    categories: ["Category:IKCO_Samand"],
    commons: ["IKCO Samand"],
    excludeRe: /emdad|police|taxi/i,
  },
  {
    match: (h) => /\bdena\b|دنا/.test(h),
    wiki: [{ lang: "fa", title: "دنا (خودرو)" }],
    categories: ["Category:IKCO_Dena"],
    commons: ["IKCO Dena"],
  },
  {
    match: (h) => /\brunna\b|\bruna\b|رانا/.test(h),
    wiki: [{ lang: "en", title: "IKCO Runna" }],
    categories: ["Category:IKCO_Runna"],
    commons: ["IKCO Runna"],
  },
  {
    match: (h) => /\btara\b|تارا/.test(h),
    wiki: [{ lang: "fa", title: "تارا (خودرو)" }],
    categories: ["Category:IKCO_Tara"],
    commons: ["IKCO Tara"],
  },
  {
    match: (h) => /\brira\b|\breera\b|ریرا|ری\s*را/.test(h),
    wiki: [{ lang: "fa", title: "ری‌را (خودرو)" }],
    categories: ["Category:IKCO_Reera"],
    commons: ["IKCO Reera"],
  },

  // --- سایپا و پارس‌خودرو ---
  {
    match: (h) => /\b151\b|پراید\s*وانت/.test(h),
    commons: ["Saipa 151", "Saipa Pride pickup"],
    wiki: [{ lang: "fa", title: "پراید" }],
    excludeRe: /camper|کاروان/i,
  },
  {
    match: (h) => /\b111\b/.test(h) && /pride|saipa|پراید|سایپا/.test(h),
    commons: ["Kia Pride front", "Kia Pride 5-door"],
    wiki: [{ lang: "fa", title: "پراید" }],
    excludeRe: /camper|کاروان/i,
  },
  {
    match: (h) => /\b(pride|131|132)\b|پراید/.test(h),
    wiki: [{ lang: "fa", title: "پراید" }],
    commons: ["Saipa Pride 131"],
    excludeRe: /camper|کاروان|parade|march/i,
  },
  {
    match: (h) => /tiba\s*2|تیبا\s*2|تیبا\s*هاچ/.test(h),
    commons: ["Saipa Tiba 2"],
    wiki: [{ lang: "fa", title: "سایپا تیبا" }],
  },
  {
    match: (h) => /\btiba\b|تیبا/.test(h),
    wiki: [
      { lang: "fa", title: "سایپا تیبا" },
      { lang: "en", title: "Saipa Tiba" },
    ],
    commons: ["Saipa Tiba"],
  },
  {
    match: (h) => /\bsaina\b|ساینا/.test(h),
    wiki: [{ lang: "fa", title: "سایپا ساینا" }],
    commons: ["Saipa Saina"],
  },
  {
    match: (h) => /\bqui?k\b|کوییک|کوئیک/.test(h),
    wiki: [{ lang: "fa", title: "سایپا کوییک" }],
    commons: ["Saipa Quik"],
  },
  {
    match: (h) => /\bshahin\b|\bshaheen\b|شاهین/.test(h),
    wiki: [{ lang: "fa", title: "سایپا شاهین" }],
    commons: ["Saipa Shahin"],
  },
  {
    match: (h) => /\batlas\b|اطلس/.test(h) && /saipa|سایپا/.test(h),
    wiki: [{ lang: "fa", title: "سایپا اطلس" }],
    commons: ["Saipa Atlas"],
  },
  {
    match: (h) => /\bsahand\b|سهند/.test(h),
    wiki: [{ lang: "fa", title: "سایپا سهند" }],
    commons: ["Pars Khodro Sahand"],
  },
  {
    match: (h) => /\baria\b|آریا/.test(h) && /saipa|سایپا/.test(h),
    wiki: [{ lang: "fa", title: "سایپا آریا" }],
    commons: ["Saipa Aria"],
  },

  // --- مدیران خودرو (MVM / Chery / Fownix) ---
  {
    match: (h) => /\b110\b/.test(h) && /mvm|chery|ام\s*وی\s*ام|چری/.test(h),
    wiki: [
      { lang: "fa", title: "ام‌وی‌ام ۱۱۰" },
      { lang: "en", title: "Chery QQ3" },
    ],
    commons: ["Chery QQ3"],
  },
  {
    match: (h) => /\b315\b|fulwin\s*2|\ba13\b/.test(h) && /mvm|chery|modiran|ام\s*وی\s*ام|چری/.test(h),
    wiki: [{ lang: "fa", title: "ام‌وی‌ام ۳۱۵" }],
    commons: ["2010 Chery Fulwin 2 hatchback"],
    excludeRe: /sedan/i,
  },
  {
    match: (h) => /\b530\b/.test(h) && /mvm|chery|ام\s*وی\s*ام/.test(h),
    wiki: [{ lang: "en", title: "Chery A5" }],
    commons: ["Chery A5"],
  },
  {
    match: (h) => /\b550\b/.test(h) && /mvm|chery|ام\s*وی\s*ام/.test(h),
    wiki: [{ lang: "en", title: "Chery E5" }],
    commons: ["Chery E5"],
  },
  {
    match: (h) => /\bx22\b/.test(h),
    wiki: [{ lang: "en", title: "Chery Tiggo 3x" }],
    commons: ["MVM X22", "Chery Tiggo 3x"],
  },
  {
    match: (h) => /\bx33\b/.test(h),
    wiki: [{ lang: "en", title: "Chery_Tiggo_3" }],
    commons: ["Chery Tiggo 3"],
  },
  {
    match: (h) => /\bx55\b/.test(h),
    wiki: [{ lang: "en", title: "Chery Tiggo 5x" }],
    commons: ["Chery Tiggo 5x"],
  },
  {
    match: (h) => /\bfx\b|omoda\s*5/.test(h) && /fownix|chery|فونیکس|چری|omoda/.test(h),
    wiki: [{ lang: "en", title: "Omoda 5" }],
    commons: ["Chery Omoda 5"],
  },
  {
    match: (h) => /tiggo\s*8|تیگو\s*8/.test(h),
    wiki: [{ lang: "en", title: "Chery Tiggo 8" }],
    commons: ["Chery Tiggo 8"],
  },
  {
    match: (h) => /tiggo\s*7|تیگو\s*7/.test(h),
    wiki: [
      { lang: "fa", title: "چری تیگو ۷" },
      { lang: "en", title: "Chery Tiggo 7" },
    ],
    commons: ["Chery Tiggo 7"],
  },
  {
    match: (h) => /tiggo\s*5|تیگو\s*5/.test(h),
    wiki: [{ lang: "en", title: "Chery Tiggo 5" }],
    commons: ["Chery Tiggo 5"],
  },
  {
    match: (h) => /arrizo\s*6|آریزو\s*6/.test(h),
    wiki: [{ lang: "en", title: "Chery Arrizo GX" }],
    commons: ["Chery Arrizo GX"],
  },
  {
    match: (h) => /arrizo\s*5|آریزو\s*5/.test(h),
    wiki: [{ lang: "en", title: "Chery Arrizo 5" }],
    commons: ["Chery Arrizo 5"],
  },
  {
    match: (h) => /arrizo\s*8|آریزو\s*8/.test(h),
    wiki: [{ lang: "en", title: "Chery Arrizo 8" }],
    commons: ["Chery Arrizo 8"],
  },

  // --- کرمان موتور (JAC / KMC) ---
  {
    match: (h) => /\bj4\b/.test(h) && /jac|kmc|جک|کرمان/.test(h),
    wiki: [{ lang: "en", title: "JAC Heyue A30" }],
    commons: ["JAC Heyue A30"],
  },
  {
    match: (h) => /\bj5\b/.test(h) && /jac|kmc|جک/.test(h),
    wiki: [{ lang: "en", title: "JAC Heyue" }],
    commons: ["JAC J5"],
  },
  {
    match: (h) => /\bs3\b/.test(h) && /jac|kmc|جک/.test(h),
    wiki: [{ lang: "en", title: "JAC Refine S3" }],
    commons: ["JAC Refine S3"],
  },
  {
    match: (h) => /\bs5\b/.test(h) && /jac|kmc|جک/.test(h),
    wiki: [
      { lang: "fa", title: "جک اس۵" },
      { lang: "en", title: "JAC Refine S5" },
    ],
    commons: ["JAC S5"],
  },
  {
    match: (h) => /\bj7\b/.test(h) && /jac|kmc|جک|کی\s*ام\s*سی/.test(h),
    wiki: [{ lang: "en", title: "Sehol A5" }],
    commons: ["Sehol A5 Plus"],
  },
  {
    match: (h) => /\bk7\b/.test(h) && /jac|kmc|جک|کی\s*ام\s*سی/.test(h),
    wiki: [{ lang: "en", title: "JAC_Jiayue_X7" }],
    commons: ["JAC Jiayue X7"],
  },
  {
    match: (h) => /\bt8\b/.test(h) && /jac|kmc|جک|کی\s*ام\s*سی/.test(h),
    wiki: [{ lang: "en", title: "JAC Shuailing T8" }],
    commons: ["JAC Shuailing T8"],
  },

  // --- بهمن، فردا، هایما، لیفان، چانگان و وارداتی‌های نسل خاص ---
  {
    match: (h) => /dignity|دیگنیتی/.test(h),
    wiki: [{ lang: "en", title: "Fengon ix5" }],
    commons: ["DFSK Fengon 5"],
  },
  {
    match: (h) => /fidelity|فیدلیتی/.test(h),
    wiki: [{ lang: "en", title: "Jetour X70" }],
    commons: ["Jetour X70"],
  },
  {
    match: (h) => /lamari|لاماری/.test(h),
    wiki: [{ lang: "en", title: "Forthing T5 EVO" }],
    commons: ["Dongfeng Forthing 5"],
  },
  {
    match: (h) => /\bsx5\b/.test(h),
    commons: ["Dongfeng Fengxing Jingyi X5"],
  },
  {
    match: (h) => /\bt5\b/.test(h) && /farda|فردا/.test(h),
    wiki: [{ lang: "en", title: "Forthing_T5" }],
    commons: ["Forthing T5"],
  },
  {
    match: (h) => /\b511\b/.test(h) && /farda|فردا/.test(h),
    wiki: [{ lang: "en", title: "Changan Alsvin" }],
    commons: ["Changan Alsvin"],
  },
  {
    match: (h, yr) => /maxima|ماکسیما/.test(h) && (!yr || yr <= 2012),
    wiki: [{ lang: "en", title: "Nissan Cefiro" }],
    categories: ["Category:Nissan_Maxima_(A33)"],
    commons: ["2002 Nissan Maxima"],
    excludeRe: /201[3-9]|202\d/i,
    defaultYear: 2003,
  },
  {
    match: (h, yr) => /vitara|ویتارا/.test(h) && (!yr || yr <= 2016),
    categories: ["Category:Suzuki_Grand_Vitara_(JT)"],
    commons: ["2010 Suzuki Grand Vitara"],
    wiki: [{ lang: "en", title: "Suzuki_Escudo" }],
    excludeRe: /202\d/i,
    defaultYear: 2010,
  },
];

async function commonsCategoryPhoto(
  category: string,
  excludeRe?: RegExp,
  preferredRe?: RegExp,
  targetYear?: number,
): Promise<CarPhoto | null> {
  const params = new URLSearchParams({
    action: "query",
    generator: "categorymembers",
    gcmtitle: category,
    gcmtype: "file",
    gcmlimit: "25",
    prop: "imageinfo",
    iiprop: "url|mime|size",
    iiurlwidth: "960",
    format: "json",
    origin: "*",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, { cache: "force-cache" });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title: string;
          imageinfo?: { thumburl?: string; mime?: string; width?: number; height?: number; thumbwidth?: number; descriptionurl?: string }[];
        }
      >;
    };
  };
  const candidates: { score: number; url: string; source: string }[] = [];
  for (const p of Object.values(json.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii?.thumburl || !/image\/(jpeg|png|webp)/.test(ii.mime ?? "")) continue;
    if (ii.thumbwidth && ii.thumbwidth < 500) continue;
    if (ii.width && ii.height && ii.width < ii.height * 1.05) continue;
    const t = p.title;
    if (BAD_COMMONS_TITLE.test(t) || NON_CAR_FILE.test(t)) continue;
    if (excludeRe && excludeRe.test(t)) continue;
    const score =
      (preferredRe?.test(t) ? 45 : 0) +
      (/front|3[ _-]?4|quarter|sedan|hatchback/i.test(t) ? 18 : 0) -
      (/\brear\b/i.test(t) ? 10 : 0) +
      scorePhotoYear(t, targetYear);
    candidates.push({
      score,
      url: wikiThumbUrl(ii.thumburl, 960),
      source: ii.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(category)}`,
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  return best ? { url: best.url, source: best.source, query: category, provider: "commons" } : null;
}

async function wikipediaSummary(
  lang: WikiLang,
  title: string,
  opts?: { excludeRe?: RegExp },
): Promise<{ photo: CarPhoto; rawUrl: string } | null> {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`;
  const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "force-cache" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Wikipedia ${lang} HTTP ${res.status}`);
  const data = (await res.json()) as {
    title?: string;
    description?: string;
    extract?: string;
    thumbnail?: { source?: string; width?: number; height?: number };
    originalimage?: { source?: string; width?: number; height?: number };
    type?: string;
  };
  if (data.type === "disambiguation") return null;

  const textSample = `${data.title ?? ""} ${data.description ?? ""} ${data.extract ?? ""}`;
  const isCarArticle =
    lang === "fa"
      ? CAR_TEXT_FA.test(textSample) || CAR_TEXT_EN.test(textSample)
      : lang === "fr"
        ? CAR_TEXT_FR.test(textSample) || CAR_TEXT_EN.test(textSample)
        : CAR_TEXT_EN.test(textSample);
  if (!isCarArticle) return null;

  const raw = data.thumbnail?.source ?? data.originalimage?.source;
  if (!raw || !/^https:\/\//.test(raw) || NON_CAR_FILE.test(raw) || BAD_COMMONS_TITLE.test(raw)) return null;
  if (opts?.excludeRe && opts.excludeRe.test(raw)) return null;

  const w = data.originalimage?.width ?? data.thumbnail?.width ?? 0;
  const h = data.originalimage?.height ?? data.thumbnail?.height ?? 0;
  if (w > 0 && h > 0 && w < h * 1.02) return null;

  return {
    rawUrl: raw,
    photo: {
      url: wikiThumbUrl(raw, 960),
      source: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent((data.title ?? title).replace(/ /g, "_"))}`,
      query: `${lang}.wikipedia:${data.title ?? title}`,
      provider: "commons",
    },
  };
}

function seriesBaseModelEn(brandEn: string, modelEn: string): string | null {
  const b = brandEn.toLowerCase();
  const m = modelEn.trim();
  if (!m) return null;
  if (b === "bmw") {
    const num = m.match(/^([1-8])\d{2}[a-z]*$/i);
    if (num) return `BMW ${num[1]} Series`;
    const mCar = m.match(/^M([2-8])\b/i);
    if (mCar) return `BMW M${mCar[1]}`;
  }
  if (b.includes("mercedes")) {
    const cls = m.match(/^([ABCEGS])\s*\d{2,3}[a-z]*$/i);
    if (cls) return `Mercedes-Benz ${cls[1].toUpperCase()}-Class`;
    const suv = m.match(/^(GL[ABCES]|CLA|CLS)\s*\d*/i);
    if (suv) return `Mercedes-Benz ${suv[1].toUpperCase()}-Class`;
  }
  if (b === "lexus") {
    const lx = m.match(/^(ES|IS|LS|NX|RX|LX|GX|UX|LC|RZ)\b/i);
    if (lx) return `Lexus ${lx[1].toUpperCase()}`;
  }
  const stripped = m
    .replace(/\b(pro|plus|max|ultra|hybrid|phev|ev|turbo|sport|gt|rs|amg|se|ex|elx|glx|slx|lx|sedan|hatchback)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped && stripped.toLowerCase() !== m.toLowerCase() && brandEn) {
    return `${brandEn} ${stripped}`;
  }
  return null;
}

function buildGeneralWikiTitles(v: PhotoInput): { fa: string[]; en: string[] } {
  const faBrand = normText(v.brand);
  const faModelRaw = normText(v.model);
  const faModelBase = faModelRaw
    .replace(/\b(پلاس|پرو|توربو|هیبرید|اتوماتیک|دنده‌ای|هاچ‌بک|صندوق‌دار|سدان|پرميوم|پرمیوم)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const faModel = toFaDigits(faModelRaw);
  const faBase = toFaDigits(faModelBase);
  const d = describeVehicleEn(v);

  const fa: string[] = [];
  if (faBrand && faModel) fa.push(`${faBrand} ${faModel}`);
  if (faBrand && faBase && faBase !== faModel) fa.push(`${faBrand} ${faBase}`);
  if (faBase) fa.push(`${faBase} (خودرو)`);
  if (!faModel && faBrand && /(پراید|سمند|تیبا|رانا|دنا|پیکان|دیگنیتی|فیدلیتی|لاماری)/.test(faBrand)) {
    fa.push(faBrand, `${faBrand} (خودرو)`);
  }

  const en: string[] = [];
  if (d.brandEn && d.modelEn) {
    en.push(`${d.brandEn} ${d.modelEn}`);
    const series = seriesBaseModelEn(d.brandEn, d.modelEn);
    if (series) en.push(series);
  } else if (d.brandEn && /(Samand|Pride|Tiba|Runa|Runna|Dignity|Fidelity|Lamari)/i.test(d.brandEn)) {
    en.push(d.brandEn);
  }

  return { fa: uniq(fa).slice(0, 3), en: uniq(en).slice(0, 3) };
}

const CACHE_STORAGE_KEY = "zy-real-photo-cache-v1";
const photoCache = new Map<string, CarPhoto>();

function readCachedPhoto(key: string): CarPhoto | undefined {
  if (photoCache.has(key)) return photoCache.get(key);
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(CACHE_STORAGE_KEY) : null;
    if (!raw) return undefined;
    const obj = JSON.parse(raw) as Record<string, CarPhoto>;
    if (obj[key]?.url) {
      photoCache.set(key, obj[key]);
      return obj[key];
    }
  } catch {}
  return undefined;
}

function writeCachedPhoto(key: string, val: CarPhoto) {
  photoCache.set(key, val);
  try {
    if (typeof localStorage === "undefined") return;
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    const obj = raw ? (JSON.parse(raw) as Record<string, CarPhoto>) : {};
    const keys = Object.keys(obj);
    if (keys.length > 80) delete obj[keys[0]];
    obj[key] = val;
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

/** پیدا کردن عکس واقعی دقیق خودرو برای همهٔ سازنده‌ها و مدل‌ها */
export async function findRealCarPhoto(v: PhotoInput): Promise<CarPhoto | null> {
  const d = describeVehicleEn(v);
  const yrStr = yearToGregorian(v.year);
  const userYear = yrStr ? Number(yrStr) : undefined;
  const cacheKey = `${normText(v.brand)}|${d.brandEn}|${normText(v.model)}|${d.modelEn}|${userYear ?? ""}`.toLowerCase();
  const cached = readCachedPhoto(cacheKey);
  if (cached) return cached;

  const hay = `${normText(v.brand)} ${v.brandEn ?? ""} ${normText(v.model)} ${d.brandEn} ${d.modelEn}`.toLowerCase();
  const rule = MARKET_RULES.find((r) => r.match(hay, userYear));
  const targetYear = userYear ?? rule?.defaultYear;

  const finish = (res: CarPhoto | null) => {
    if (res) writeCachedPhoto(cacheKey, res);
    return res;
  };

  // ۱) قوانین نسل و معادل‌های بازار ایران (اول مقالات کش‌شدهٔ CDN ویکی‌پدیا، سپس دسته‌ها و کامنز)
  if (rule) {
    for (const w of rule.wiki ?? []) {
      try {
        const hit = await wikipediaSummary(w.lang, w.title, { excludeRe: rule.excludeRe });
        if (hit) return finish(hit.photo);
      } catch {}
    }
    for (const cat of rule.categories ?? []) {
      try {
        const p = await commonsCategoryPhoto(cat, rule.excludeRe, rule.preferredRe, targetYear);
        if (p) return finish(p);
      } catch {}
    }
    for (const q of rule.commons ?? []) {
      try {
        const p = await commonsSearch(q, { excludeRe: rule.excludeRe, targetYear });
        if (p) return finish({ ...p, url: wikiThumbUrl(p.url, 960), query: q, provider: "commons" });
      } catch {}
    }
  }

  // ۲) اگر سال ساخت قدیمی وارد شده، اول جست‌وجوی سال‌محور کامنز را امتحان کن
  if (userYear && userYear <= 2019 && (d.brandEn || d.modelEn)) {
    const yearQuery = [String(userYear), d.brandEn, d.modelEn].filter(Boolean).join(" ");
    try {
      const p = await commonsSearch(yearQuery, { targetYear: userYear });
      if (p) return finish({ ...p, url: wikiThumbUrl(p.url, 960), query: yearQuery, provider: "commons" });
    } catch {}
  }

  // ۳) ویکی‌پدیای فارسی و انگلیسی (اگر سال با عکس اینفوباکس فاصله داشت، آن را به‌عنوان پشتیبان نگه می‌دارد تا هیچ خودرویی بی‌عکس نماند)
  let yearFallback: CarPhoto | null = null;
  const titles = buildGeneralWikiTitles(v);
  for (const t of titles.fa) {
    try {
      const hit = await wikipediaSummary("fa", t);
      if (hit) {
        if (!userYear || scorePhotoYear(hit.rawUrl, userYear) >= -30) return finish(hit.photo);
        yearFallback ??= hit.photo;
      }
    } catch {}
  }
  for (const t of titles.en) {
    try {
      const hit = await wikipediaSummary("en", t);
      if (hit) {
        if (!userYear || scorePhotoYear(hit.rawUrl, userYear) >= -30) return finish(hit.photo);
        yearFallback ??= hit.photo;
      }
    } catch {}
  }

  // ۴) جست‌وجوی عمومی کامنز و در نهایت پشتیبان معتبر ویکی‌پدیا
  try {
    const p = await findCarPhoto(v);
    if (p) return finish({ ...p, url: wikiThumbUrl(p.url, 960) });
  } catch {}

  return finish(yearFallback);
}
