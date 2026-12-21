"use client";
/* پنجرهٔ «چه خبر؟» — خلاصهٔ تغییرات نسخه داخل خود اپ.
 * یک بار برای هر نسخه به‌صورت خودکار باز می‌شود و از تنظیمات هم قابل بازخوانی است. */
import { useEffect, useState } from "react";
import { Btn, Icon, Modal } from "./ui";

const WHATS_NEW_VERSION = "2026-06-garage";
const STORAGE_KEY = "zy-whatsnew-seen";
const OPEN_EVENT = "zy:whats-new";

/** از هر جای برنامه (مثل تنظیمات) پنجرهٔ «چه خبر؟» را باز می‌کند */
export function showWhatsNew() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

type ChangeGroup = { emoji: string; title: string; items: string[] };

const GROUPS: ChangeGroup[] = [
  {
    emoji: "🚗",
    title: "گاراژ و عکس خودرو",
    items: [
      "عکس خودرو حالا بدون پس‌زمینه (برش تمیز با لبه‌های نرم) روی صحنهٔ گاراژ با سایهٔ واقع‌گرایانه نمایش داده می‌شود؛ در حالت روشن و تیره هم تمیز است.",
      "عکس پیش‌فرض گاراژ با یک تصویر شفافِ برش‌خوردهٔ جدید جایگزین شد.",
      "برای عکس‌هایی که از اینترنت پیدا یا با هوش مصنوعی ساخته می‌شوند، حذف پس‌زمینه روی خود دستگاه انجام و نتیجه کش می‌شود تا هر بار دوباره محاسبه نشود؛ اگر عکس برای برش مناسب نبود، همان عکس اصلی نشان داده می‌شود.",
      "وضعیت سرویس‌ها در نمای «همه» با رنگ‌بندی واضح (موعد گذشته / نزدیک / در موعد) و زمان باقی‌ماندهٔ خوانا خلاصه می‌شود.",
    ],
  },
  {
    emoji: "🧰",
    title: "سرویس‌های دوره‌ای کامل‌تر شد",
    items: [
      "فهرست سرویس‌ها به ۳۵ مورد در ۶ دسته رسید: موتور، ترمز و تعلیق، گیربکس و انتقال قدرت، خنک‌کاری و کولر، برق و لاستیک، بدنه و دیداری.",
      "موارد جدید مثل «تعویض شمع و وایر»، وایر شمع، کوئل، تسمه دینام و هرزگرد، واتر پمپ، لنت جلو/عقب، دیسک ترمز، کمک‌فنر، جلوبندی و سیبک، بلبرینگ چرخ، سرویس گیربکس اتوماتیک، ترموستات، رادیاتور و فن، تست باتری و دینام و جابه‌جایی لاستیک‌ها با بازهٔ پیش‌فرض قابل ویرایش.",
      "به تعمیرات هم «تعویض پلوس یا گاردان» و «تعویض گردگیر پلوس» اضافه شد.",
    ],
  },
  {
    emoji: "✨",
    title: "پنجرهٔ «افزودن مورد» نو شد",
    items: [
      "دیگر با باز شدن پنجره کیبورد موبایل خودبه‌خود بالا نمی‌آید؛ جستجو فقط با لمس تو فعال می‌شود.",
      "بخش «پرتکرارها» بر اساس استفاده‌های قبلی‌ات نمایش داده می‌شود.",
      "با انتخاب هر مورد، فرم جزئیاتش (تاریخ، کارکرد، هزینه و…) همان‌جا زیرش باز می‌شود؛ دکمهٔ افزودن هم همیشه پایین پنجره می‌ماند.",
    ],
  },
  {
    emoji: "👆",
    title: "کل برنامه",
    items: [
      "همهٔ پنجره‌ها را می‌توانی با کشیدن به پایین (سوایپ) ببندی؛ با سرعت زیاد یا بیش از حد آستانه بسته می‌شوند وگرنه نرم برمی‌گردند.",
      "بستن با دکمهٔ ضربدر، ضربه روی پس‌زمینه و کلید Escape مثل قبل کار می‌کند و انیمیشن‌ها فنری و نرم شد.",
    ],
  },
];

export function WhatsNewHost({ ready }: { ready: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  useEffect(() => {
    if (!ready) return;
    let seen = false;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === WHATS_NEW_VERSION;
    } catch {}
    if (seen) return;
    const t = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(t);
  }, [ready]);
  const close = () => {
    try {
      localStorage.setItem(STORAGE_KEY, WHATS_NEW_VERSION);
    } catch {}
    setOpen(false);
  };
  return (
    <Modal open={open} onClose={close} title="چه خبر؟ تغییرات این نسخه">
      <div className="space-y-4">
        <p className="rounded-2xl bg-brand-soft px-3 py-2.5 text-[13px] leading-6 text-brand">
          این نسخه روی «گاراژ» و تجربهٔ پنجره‌ها تمرکز داشته؛ خلاصهٔ مهم‌ترین تغییرات:
        </p>
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h3 className="mb-1.5 flex items-center gap-2 text-sm font-extrabold">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-surface2 text-base" aria-hidden>{g.emoji}</span>
              {g.title}
            </h3>
            <ul className="space-y-1.5 pr-10 text-[12.5px] leading-6 text-muted">
              {g.items.map((it, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="mt-2.5 size-1 shrink-0 rounded-full bg-brand/70" aria-hidden />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="form-actions">
          <Btn className="!min-h-12 w-full !rounded-2xl text-[15px]" onClick={close}>
            <Icon name="check" className="h-5 w-5" /> عالیه، متوجه شدم
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
