/* کد Worker که در حساب Cloudflare خودت اجرا می‌شود.
 * هیچ کلیدی داخل این کد نیست: اتصال به Workers AI با «binding» انجام می‌شود،
 * و کلید دسترسی اختیاری داخل Worker به‌عنوان Secret با نام ACCESS_KEY تعریف می‌شود. */

/* افزونهٔ «طرح کارت بانکی» برای Workerِ فعلی (نسخهٔ ۲: zendegi-yar-car-photo).
 * متن دستور ساخت تصویر مثل عکس خودرو داخل خود Worker می‌ماند؛ برنامه فقط نام بانک، رنگ پایه و سبک را می‌فرستد
 * و هرگز شمارهٔ کارت، CVV2، شبا یا نام صاحب کارت به سرویس ارسال نمی‌شود.
 * این کد با String.raw نوشته شده تا بک‌اسلش‌ها دست‌نخورده بمانند. */
export const CLOUDFLARE_CARD_PATCH = String.raw`// ───── زندگی‌یار — افزونهٔ طرح کارت بانکی ─────
// ۱) این تابع را به انتهای فایل Worker فعلی‌ات اضافه کن.
// ۲) داخل fetch، درست بعد از جایی که body را با request.json() می‌خوانی (و بعد از بررسی OPTIONS/کلید)، این خط را اضافه کن:
//      if (body && body.mode === "card") return handleCardDesign(body, env, CORS);
//    (CORS همان آبجکت هدرهای CORS خودت است؛ اگر اسم دیگری دارد همان را بنویس.)
// ۳) در پاسخ GET سلامت (همان که version: 2 برمی‌گرداند) دو فیلد card: true و version: 3 را اضافه کن.
// ۴) Deploy کن.

async function handleCardDesign(body, env, corsHeaders) {
  const clean = (s, n) => String(s || "").replace(/[^a-zA-Z0-9 .,&'()\-]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const bank = clean(body.bankEn, 60) || "a major Iranian bank";
  const palette = clean(body.palette, 100) || "deep blue";
  const FINISH = {
    glossy: "glossy modern fintech look with soft light reflections and smooth gradient waves",
    classic: "classic elegant look with fine guilloche line pattern and subtle Persian geometric ornament",
    metallic: "luxury brushed-metal look with a champagne sheen and thin engraved lines",
    minimal: "minimal clean look with two or three large soft shapes and lots of calm space",
  };
  const finish = FINISH[body.finish] || FINISH.glossy;
  const variant = Number.isFinite(Number(body.variant)) ? Math.abs(Math.trunc(Number(body.variant))) % 8 : 0;

  const prompt = [
    "Seamless abstract artwork for the front face of a bank card, filling the entire frame edge to edge,",
    "inspired by the real card design and brand identity of " + bank + " in Iran,",
    "brand colour palette: " + palette + ",",
    finish + ",",
    "composition variant " + variant + ",",
    "premium mobile-banking style, high quality, flat front view,",
    "absolutely no text, no letters, no numbers, no logos, no chip, no hologram, no hands, no border, no drop shadow, no mockup",
  ].join(" ");

  try {
    const result = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: prompt, steps: 4 });
    return Response.json({ image: result.image, kind: "card" }, { headers: corsHeaders });
  } catch (error) {
    const message = String((error && error.message) || error);
    const quota = /quota|limit|neurons/i.test(message);
    return Response.json(
      { error: message, code: quota ? "WORKERS_AI_DAILY_QUOTA" : "CARD_FAILED" },
      { status: quota ? 429 : 500, headers: corsHeaders },
    );
  }
}
`;

export const CLOUDFLARE_WORKER_CODE = `// زندگی‌یار — ساخت عکس خودرو با Workers AI
// این کد را داخل Worker جایگذاری کن و Deploy کن.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Access-Key",
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== "POST") {
      return Response.json({ error: "Only POST is allowed" }, { status: 405, headers: CORS });
    }

    // اگر Secret با نام ACCESS_KEY تعریف شده باشد، درخواست بدون کلید درست رد می‌شود
    if (env.ACCESS_KEY && request.headers.get("X-Access-Key") !== env.ACCESS_KEY) {
      return Response.json({ error: "کلید دسترسی درست نیست." }, { status: 401, headers: CORS });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON" }, { status: 400, headers: CORS });
    }

    const prompt = String(body.prompt || "").slice(0, 1000);
    if (!prompt) {
      return Response.json({ error: "prompt is required" }, { status: 400, headers: CORS });
    }

    try {
      // مدل FLUX.1 schnell؛ خروجی یک رشتهٔ base64 در فیلد image است
      const result = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
        prompt,
        steps: 4,
      });
      return Response.json({ image: result.image }, { headers: CORS });
    } catch (error) {
      return Response.json({ error: String(error?.message || error) }, { status: 500, headers: CORS });
    }
  },
};
`;
