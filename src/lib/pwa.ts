import { useEffect, useState } from "react";

// vite-plugin-singlefile uses a relative production base. Resolve it against
// the actual Pages directory, including when opened via index.html#/tasks.
const base = new URL(import.meta.env.BASE_URL, document.baseURI);
export const assetUrl = (path: string) => new URL(path, base).href;

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    subs.forEach((s) => s());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    subs.forEach((s) => s());
  });
}

export function usePwa() {
  const [, force] = useState(0);
  const [online, setOnline] = useState(true);
  // مقدار اولیه مستقیم از مرورگر خوانده می‌شود (بدون setState داخل effect)
  const [standalone] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true),
  );

  useEffect(() => {
    const s = () => force((n) => n + 1);
    subs.add(s);
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      subs.delete(s);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  return {
    online,
    standalone,
    canInstall: !!deferred,
    install: async () => {
      if (!deferred) return;
      try {
        await deferred.prompt();
      } catch (err) {
        console.warn("[zendegi-yar] نصب برنامه ناموفق بود:", err);
      }
      deferred = null;
      subs.forEach((x) => x());
    },
  };
}

export async function registerSW() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(assetUrl("sw.js"), { scope: base.pathname });
  } catch (err) {
    // دیگر خطا بی‌صدا نادیده گرفته نمی‌شود تا در کنسول دیده شود
    console.warn("[zendegi-yar] ثبت سرویس‌ورکر ناموفق بود:", err);
  }
}

export async function showNotification(title: string, body: string) {
  const icon = assetUrl("icons/icon-192.png");
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, icon, badge: icon, dir: "rtl", lang: "fa", tag: "zy-daily" });
    } else {
      new Notification(title, { body, dir: "rtl", lang: "fa" });
    }
  } catch (err) {
    console.warn("[zendegi-yar] نمایش اعلان ناموفق بود:", err);
  }
}
