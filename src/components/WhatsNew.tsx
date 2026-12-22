"use client";
import { useEffect, useState } from "react";
import { navigate } from "@/lib/nav";
import { Btn, Icon, Modal } from "./ui";

const WHATS_NEW_VERSION = "garage-catalog-2";
const STORAGE_KEY = "zy-whatsnew-seen";
const OPEN_EVENT = "zy:whats-new";

/** از هر جای برنامه (مثل تنظیمات) پنجرهٔ «چه خبر؟» را باز می‌کند */
export function showWhatsNew() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

type ChangeGroup = { icon: string; title: string; text: string };

const GROUPS: ChangeGroup[] = [
  {
    icon: "repeat",
    title: "یک گزینه برای شمع و وایر",
    text: "در «افزودن مورد» فقط «تعویض شمع و وایر» می‌بینی. در جزئیات، فقط شمع، فقط وایر یا هر دو را انتخاب کن. روغن موتور و فیلترش، لنت جلو و عقب و سرویس روغن و فیلتر گیربکس هم هرکدام یک گزینه دارند.",
  },
  {
    icon: "wrench",
    title: "تعمیرات بدون دورهٔ ساختگی",
    text: "کوئل، واترپمپ، دیسک ترمز، کمک‌فنر، جلوبندی، بلبرینگ، ترموستات، شارژ گاز کولر و تعویض باتری یا لاستیک در «تعمیرات» ثبت می‌شوند. در سرویس‌های دوره‌ای بازدید لنت و تست باتری باقی مانده، نه الزام به تعویض آن‌ها.",
  },
  {
    icon: "shield",
    title: "سوابق قبلی دست‌نخورده‌اند",
    text: "این تغییر فقط برای پیشنهادهای جدید است. یادآورها و تعمیرات ثبت‌شده حذف یا جابه‌جا نمی‌شوند. با جستجوی نام قدیمی هم پیشنهاد مرتبط را پیدا می‌کنی.",
  },
  {
    icon: "cloud",
    title: "اصلاح ساخت نسخهٔ وب",
    text: "فرمان بررسی نوع‌ها که در نسخهٔ آپلودشده جا افتاده بود، به فرایند ساخت GitHub Pages برگشت.",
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
      <p className="pb-2 text-sm leading-6 text-muted">سرویس‌های برنامه‌دار از تعمیرات موردی جدا شدند و پیشنهادهای تکراری یکی شدند.</p>
      <div className="divide-y divide-line">
        {GROUPS.map(({ icon, title, text }) => (
          <section key={title} className="flex items-start gap-3 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name={icon} /></span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold">{title}</h3>
              <p className="mt-1 text-[13px] leading-6 text-muted">{text}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="form-actions flex gap-2">
          <Btn className="flex-1" onClick={() => { close(); navigate("/area/garage"); }}>
            <Icon name="car" /> رفتن به گاراژ
          </Btn>
      </div>
    </Modal>
  );
}
