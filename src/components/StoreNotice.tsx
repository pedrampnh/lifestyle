import { useState } from "react";
import { canRecover, discardConflictCopy, importData, retrySave, useSaveStatus } from "@/lib/store";
import { downloadBackup } from "@/lib/backup";
import { Btn, Icon, toast } from "./ui";

export function StoreNotice() {
  const status = useSaveStatus();
  const [downloaded, setDownloaded] = useState(false);
  if (status === "saved" || status === "saving") return null;
  const messages = {
    local: "ذخیره‌سازی اصلی در دسترس نیست. اطلاعات در حافظهٔ محدود مرورگر ذخیره می‌شوند. یک نسخهٔ پشتیبان بگیر.",
    error: "ذخیره انجام نشد. فضای مرورگر یا مجوز ذخیره‌سازی را بررسی کن و قبل از خروج یک نسخهٔ پشتیبان بگیر.",
    conflict: "اطلاعات در برگهٔ دیگری تغییر کرده است. برای جلوگیری از بازنویسی، ذخیره متوقف شد. از تغییرات این برگه پشتیبان بگیر و صفحه را دوباره بارگذاری کن.",
    recovery: "دو نسخهٔ متفاوت پیدا شد. ابتدا نسخهٔ جایگزین را دریافت کن. سپس برای استفاده از نسخهٔ اصلی، ادامه را بزن. می‌توانی فایل را در تنظیمات بازیابی کنی.",
    invalid: canRecover() ? "ساختار اطلاعات خوانده نشد. هیچ داده‌ای بازنویسی نشد. نسخهٔ موجود را دریافت کن، سپس فایل سالم را برای بازیابی انتخاب کن." : "خواندن حافظه ممکن نیست. مجوزها را بررسی کن و دوباره تلاش کن. اطلاعات روی دستگاه تغییر نکرد.",
  };
  return (
    <section className="store-notice" role="alert">
      <p>{messages[status]}</p>
      <div className="flex flex-wrap gap-2">
        {(status !== "invalid" || canRecover()) && <Btn v="ghost" s="sm" onClick={() => {
          try {
            downloadBackup({ recovery: status === "invalid" || status === "recovery" });
            setDownloaded(true);
          } catch { toast("فایلی برای دریافت در دسترس نیست."); }
        }}><Icon name="download" />دریافت پشتیبان</Btn>}
        {status === "invalid" && downloaded && <label>بازیابی از فایل سالم
          <input type="file" className="block w-full py-2" accept=".json,application/json" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try { importData(await file.text(), () => window.confirm("داده‌های این دستگاه با فایل سالم جایگزین شوند؟")); }
            catch (e) { toast((e as Error).message); }
          }} />
        </label>}
        {status === "error" && <Btn s="sm" onClick={retrySave}>تلاش دوباره</Btn>}
        {(status === "invalid" || status === "conflict") && <Btn s="sm" onClick={() => location.reload()}>بارگذاری دوباره</Btn>}
        {status === "recovery" && downloaded && <Btn s="sm" onClick={() => {
          if (window.confirm("فایل دانلود شده را بررسی کرده‌ای؟ نسخهٔ جایگزین از مرورگر پاک می‌شود.")) {
            discardConflictCopy();
            location.reload();
          }
        }}>ادامه با نسخهٔ اصلی</Btn>}
      </div>
    </section>
  );
}