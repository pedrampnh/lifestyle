"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { fa, isoToJalali, jalaliToISO, jalaliMonthLength, JALALI_MONTHS, todayISO } from "@/lib/jalali";
import { goBack } from "@/lib/nav";
import { parseWholeNumber } from "@/lib/validators";

/* ---------- آیکون ---------- */
const ICONS: Record<string, string> = {
  home: "M3 10a2 2 0 0 1 .76-1.57l7-5.5a2 2 0 0 1 2.48 0l7 5.5A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2h-4v-6a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6H5a2 2 0 0 1-2-2z",
  tasks: "M9 11l3 3 9-9M21 12v5a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4h9",
  grid: "M5 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm11 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zm11 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
  panel: "M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM15 4v16",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v1.5M12 20.5V22M2 12h1.5M20.5 12H22M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1",
  moon: "M20.9 14.4a9 9 0 1 1-11-11.3 8.5 8.5 0 0 0 11 11.3Z",
  shield: "M12 2l8 3v6c0 5-3 8.5-8 11-5-2.5-8-6-8-11V5zM8.5 11.5l2.5 2.4L16 9",
  users: "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M17 4.5a4 4 0 0 1 0 7.2M19 15a5 5 0 0 1 2.5 4.5",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  health: "M12 21S2 15.5 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 15.5 12 21 12 21Z",
  work: "M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2M9 7V5q0-2 2-2h2q2 0 2 2v2M3 12q9 3 18 0M12 13v2",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  gift: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 6-5 12 8c11 0 6-13 0 0",
  sliders: "M3 7h4m4 0h10M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 17h10m4 0h4m-8 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  arrow: "M20 12H4m7-7-7 7 7 7",
  up: "M12 20V4M5 11l7-7 7 7",
  sort: "M8 20V4M4 8l4-4 4 4m4-4v16m-4-4 4 4 4-4",
  target: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1",
  car: "M5 17h14M3 13l2-6a2 2 0 012-1h10a2 2 0 012 1l2 6v4H3v-4zM7 17v2M17 17v2M7 13h.01M17 13h.01",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3",
  cart: "M3 3h2l2.4 12.2a2 2 0 002 1.8h8.2a2 2 0 002-1.6L21 8H6M9 21h.01M18 21h.01",
  wallet: "M3 7a3 3 0 0 1 3-3h12v4M3 6v11a3 3 0 0 0 3 3h13a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H6Q3 8 3 6M21 12h-4a2 2 0 1 0 0 4h4",
  flame: "M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z",
  note: "M7 3h10a4 4 0 0 1 4 4v8l-6 6H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM15 21v-4a2 2 0 0 1 2-2h4M8 8h8M8 12h4",
  calendar: "M3 8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM3 10h18M8 2v4M16 2v4M8 14h.2M12 14h.2M16 14h.2M8 17h.2M12 17h.2",
  settings: "M9.8 3.6a2.5 2.5 0 0 1 4.4 0l.3.6a2.6 2.6 0 0 0 2.8 1.5l.6-.1a2.6 2.6 0 0 1 2.3 4l-.4.6a3 3 0 0 0 0 3.6l.4.6a2.6 2.6 0 0 1-2.3 4l-.6-.1a2.6 2.6 0 0 0-2.8 1.5l-.3.6a2.5 2.5 0 0 1-4.4 0l-.3-.6a2.6 2.6 0 0 0-2.8-1.5l-.6.1a2.6 2.6 0 0 1-2.3-4l.4-.6a3 3 0 0 0 0-3.6l-.4-.6a2.6 2.6 0 0 1 2.3-4l.6.1a2.6 2.6 0 0 0 2.8-1.5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  check: "M5 13l4 4L19 7",
  x: "M6 6l12 12M18 6L6 18",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  bell: "M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  upload: "M12 15V3M7 8l5-5 5 5M5 21h14",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5",
  chevron: "M15 6l-6 6 6 6",
  pin: "M12 17v5M8 3h8l-1 7 3 3v2H6v-2l3-3z",
  gauge: "M12 14l4-4M3 16a9 9 0 1118 0",
  wrench: "M14.7 6.3a4 4 0 005 5L21 13l-8 8-4-4 8-8zM3 21l4-4",
  cloud: "M7 18a4 4 0 010-8 5 5 0 019.6-1A4.5 4.5 0 0117 18z",
  board: "M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM8 8v5M12 8v8M16 8v3",
  template: "M4 5h16v5H4zM4 13h7v6H4zM13 13h7v6h-7z",
  spark: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z",
  menu: "M4 7h16M4 12h16M4 17h16",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 11.5a3 3 0 100 6 3 3 0 000-6z",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  card: "M2 7a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7zM2 10h20M6 15h4",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z",
  eyeOff: "M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A9.8 9.8 0 0112 5c6.5 0 10 7 10 7a17.6 17.6 0 01-3.2 4.3M6.2 6.2A17.7 17.7 0 002 12s3.5 7 10 7c1.6 0 3.1-.4 4.4-1",
  copy: "M9 9h10v10H9zM5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1",
  // فلش بازگشت در چیدمان راست‌به‌چپ رو به راست است
  back: "M5 12h14M13 6l6 6-6 6",
};
export function Icon({ name, className = "w-5 h-5" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICONS[name] ?? ""} />
    </svg>
  );
}

/* ---------- toast ---------- */
type ToastMsg = { id: number; text: string };
let toastId = 0;
const toastListeners = new Set<(t: ToastMsg) => void>();
export function toast(text: string) {
  const t = { id: ++toastId, text };
  toastListeners.forEach((l) => l(t));
}
export function ToastHost() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const l = (t: ToastMsg) => {
      setItems((s) => [...s, t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), 2600);
    };
    toastListeners.add(l);
    return () => {
      toastListeners.delete(l);
    };
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 text-center md:bottom-8">
      {items.map((t) => (
        <div key={t.id} className="anim-fade rounded-full bg-ink px-4 py-2 text-sm text-bg shadow-lg">
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------- دکمه‌ها ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  v?: "primary" | "soft" | "ghost" | "danger";
  s?: "sm" | "md";
};
export function Btn({ v = "primary", s = "md", className = "", ...p }: BtnProps) {
  const base = "inline-flex max-w-full items-center justify-center gap-1.5 rounded-xl font-semibold transition active:scale-[.97] disabled:opacity-50";
  const size = s === "sm" ? "min-h-9 px-3 py-1.5 text-[13px]" : "min-h-11 px-4 py-2.5 text-sm";
  const variant = {
    primary: "bg-brand text-brand-ink shadow-sm hover:opacity-90",
    soft: "bg-brand-soft text-brand hover:opacity-80",
    ghost: "bg-surface2 text-ink hover:opacity-80",
    danger: "bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20",
  }[v];
  return <button type="button" {...p} className={`${base} ${size} ${variant} ${className}`} />;
}
export function IconBtn({ name, label, onClick, disabled, danger, className = "" }: { name: string; label: string; onClick?: () => void; disabled?: boolean; danger?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface2 disabled:opacity-30 ${danger ? "hover:text-red-500" : "hover:text-ink"} ${className}`}
    >
      <Icon name={name} className="h-[18px] w-[18px]" />
    </button>
  );
}
export function Fab({ onClick, label = "افزودن" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="fab fixed bottom-24 left-4 z-30 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-ink shadow-lg shadow-brand/20 transition active:scale-95 md:bottom-8 md:left-8"
    >
      <Icon name="plus" className="h-7 w-7" />
    </button>
  );
}

/* ---------- ظرف‌ها ---------- */
export function Card({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(20,20,60,.04)] ${className}`}>
      {children}
    </div>
  );
}
export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  // در موبایل عنوان صفحه و دکمهٔ بازگشت در نوار بالای برنامه است و اینجا تکرار نمی‌شود؛
  // در دسکتاپ (که نوار بالا ندارد) هر دو همین‌جا نمایش داده می‌شوند.
  return (
    <div className={`mb-4 items-end justify-between gap-3 ${sub || action ? "flex" : "hidden md:flex"}`}>
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={goBack}
          aria-label="بازگشت به صفحهٔ قبل"
          title="بازگشت"
          className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:border-brand/40 hover:text-ink md:grid"
        >
          <Icon name="back" />
        </button>
        <div className="min-w-0">
          <h1 className="hidden text-2xl font-extrabold md:block">{title}</h1>
          {sub && <p className="text-xs text-muted md:mt-0.5 md:text-sm">{sub}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
export function Empty({ title, hint, action, icon = "tasks" }: { emoji?: string; title: string; hint?: string; action?: ReactNode; icon?: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-10 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon name={icon} className="size-7" /></div>
      <h3 className="mt-4 font-bold">{title}</h3>
      {hint && <p className="mt-1 max-w-xs text-sm leading-6 text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "red" | "amber" | "green" | "brand" | "blue" }) {
  const t = {
    gray: "bg-surface2 text-muted",
    red: "bg-red-500/12 text-red-700 dark:text-red-300",
    amber: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    green: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
    brand: "bg-brand-soft text-brand",
    blue: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  }[tone];
  return <span className={`inline-flex max-w-full shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>;
}
export function Progress({ pct, tone }: { pct: number; tone: "red" | "amber" | "green" | "brand" }) {
  const c = { red: "bg-red-500", amber: "bg-amber-500", green: "bg-emerald-500", brand: "bg-brand" }[tone];
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface2" role="meter" aria-label="درصد" aria-valuenow={Math.round(Math.max(0, Math.min(100, pct)))} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-all ${c}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}
export function Stat({ label, value, sub, tone = "brand", className = "" }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "brand" | "red" | "green" | "amber"; emoji?: string; className?: string }) {
  const c = { brand: "text-brand", red: "text-red-700 dark:text-red-400", green: "text-emerald-700 dark:text-emerald-400", amber: "text-amber-700 dark:text-amber-400" }[tone];
  return (
    <div className={`min-w-0 px-2 py-2 text-center ${className}`}>
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`mt-1 text-base font-extrabold sm:text-xl ${c} ${String(value).length > 8 ? "wide-total" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

/* ---------- بازگشت گوشی برای پنجره‌ها و کشوها ----------
 * هر پنجره یک مدخل موقت در تاریخچه می‌سازد. با بازگشت گوشی فقط همان مدخل برداشته می‌شود و
 * کاربر به صفحهٔ قبلی برنامه برمی‌گردد؛ نه اینکه مستقیم به خانه پرتاب شود. */
const activeOverlays = new Set<string>();
function useOverlayBack(open: boolean, onClose: () => void | false) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const token = `overlay-${Math.random().toString(36).slice(2)}`;
    const readToken = () => (window.history.state as { zyOverlay?: string } | null)?.zyOverlay;
    const old = readToken();
    // Reuse the slot when one sheet replaces another, including StrictMode's
    // effect remount. Otherwise Back would leave a duplicate page in history.
    const method = old && !activeOverlays.has(old) ? "replaceState" : "pushState";
    window.history[method]({ ...(window.history.state ?? {}), zyOverlay: token }, "", window.location.href);
    activeOverlays.add(token);
    let popped = false;
    const onPop = () => {
      // اگر مدخل دیگری (مثلاً پنجرهٔ والد) فعال شده باشد، این پنجره فقط بسته می‌شود.
      if (readToken() === token) return;
      if (onCloseRef.current() === false) {
        window.history.pushState({ ...(window.history.state ?? {}), zyOverlay: token }, "", window.location.href);
        return;
      }
      popped = true;
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      activeOverlays.delete(token);
      if (popped) return;
      // بستن با دکمه/Escape: مدخل موقت را فقط وقتی هنوز فعال است جمع می‌کنیم.
      setTimeout(() => {
        if (readToken() === token) window.history.back();
      }, 0);
    };
  }, [open]);
}

/* ---------- آپلود عکس سند ---------- */
/** عکس را تا حداکثر ۹۰۰ پیکسل و با فرمت JPEG فشرده در حافظهٔ مرورگر نگه می‌دارد. */
export function compressImage(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

export function PhotoField({ value, onChange, label = "عکس سند (اختیاری)" }: { value?: string; onChange: (v: string | undefined) => void; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await compressImage(file));
    } catch {
      toast("عکس خوانده نشد؛ فایل دیگری را امتحان کن");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold text-muted">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-surface2 text-2xl transition hover:border-brand"
          aria-label="انتخاب عکس"
        >
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <Icon name="camera" />}
        </button>
        <div className="flex flex-wrap gap-2">
          <Btn v="soft" s="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? "در حال آماده‌سازی…" : value ? "تعویض عکس" : "آپلود عکس"}
          </Btn>
          {value && (
            <Btn v="danger" s="sm" onClick={() => onChange(undefined)}>
              حذف عکس
            </Btn>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/* ---------- مودال / شیت ----------
 * در موبایل یک «باتم‌شیت» واقعی است: دستگیرهٔ کشیدن دارد و با سوایپ به پایین
 * (بیش از حد آستانه یا با سرعت زیاد) بسته می‌شود؛ در غیر این صورت با حرکت فنری برمی‌گردد.
 * شفافیت پس‌زمینه هم‌گام با ژست کشیدن کم می‌شود. روی دسکتاپ همان مودال وسط‌چین استاندارد است.
 * هیچ فیلدی به‌صورت خودکار فوکوس نمی‌شود تا کیبورد موبایل بدون لمس کاربر باز نشود. */
const SHEET_EXIT_MS = 280;
type SheetPhase = "entering" | "open" | "exiting";

export function Modal({ open, onClose, title, children, confirmClose }: { open: boolean; onClose: () => void; title: string; children: ReactNode; confirmClose?: boolean }) {
  const edited = useRef(false);
  const requestClose = (): void | false => {
    if ((confirmClose ?? edited.current) && !window.confirm("تغییرات ذخیره نشده‌اند. پنجره بسته شود؟")) return false;
    onClose();
  };
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [phase, setPhase] = useState<SheetPhase>(open ? "entering" : "exiting");
  const [render, setRender] = useState(open);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ may: false, active: false, decided: false, startX: 0, startY: 0, lastY: 0, lastT: 0, vel: 0 });
  useOverlayBack(open, requestClose);
  const onCloseRef = useRef(requestClose);
  useEffect(() => {
    onCloseRef.current = requestClose;
  });

  /* چرخهٔ ورود/خروج: پنل تا پایان انیمیشن خروج در DOM می‌ماند */
  useEffect(() => {
    if (open) {
      setRender(true);
      setPhase("entering");
      edited.current = false;
      let nextFrame = 0;
      const raf = requestAnimationFrame(() => { nextFrame = requestAnimationFrame(() => setPhase("open")); });
      return () => { cancelAnimationFrame(raf); cancelAnimationFrame(nextFrame); };
    }
    setPhase("exiting");
    // ترنسفورم درونیِ ژست کشیدن پاک می‌شود تا کلاس فاز خروج از همان نقطه انیمیت شود
    const panel = panelRef.current;
    if (panel) panel.style.transform = "";
    const backdrop = backdropRef.current;
    if (backdrop) backdrop.style.opacity = "";
    const t = window.setTimeout(() => setRender(false), SHEET_EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  /* ژست سوایپ به پایین؛ فقط روی موبایل، فقط از دستگیره/سربرگ یا وقتی محتوا به بالا اسکرول شده است.
   * برای لمس روان ۶۰فریمی، تغییرات مستقیم روی DOM اعمال می‌شود (بدون رندر مجدد). */
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const isMobile = () => window.matchMedia("(max-width: 767px)").matches;
    const setOffset = (y: number) => {
      panel.style.transform = y > 0 ? `translateY(${y}px)` : "";
      const backdrop = backdropRef.current;
      if (backdrop) backdrop.style.opacity = String(Math.max(0, 1 - y / 320));
    };
    const onStart = (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (!isMobile() || e.touches.length !== 1 || target?.closest("input, select, textarea, [contenteditable]")) return;
      const onGrip = !!target?.closest("[data-sheet-grip]");
      // نزدیک‌ترین ناحیهٔ اسکرول‌شوندهٔ زیر انگشت را پیدا کن؛ فقط وقتی ژست بسته‌شدن فعال است
      // که آن ناحیه به بالای فهرست رسیده باشد تا با اسکرول داخلی تداخل نکند.
      let sc = target;
      while (sc && sc !== panel) {
        if (sc.scrollHeight > sc.clientHeight + 2) {
          const oy = getComputedStyle(sc).overflowY;
          if (oy === "auto" || oy === "scroll") break;
        }
        sc = sc.parentElement;
      }
      const scroller = sc && sc !== panel ? sc : scrollerRef.current;
      const atTop = (!scroller || scroller.scrollTop <= 0) && (scrollerRef.current?.scrollTop ?? 0) <= 0;
      const t = e.touches[0];
      drag.current = { may: onGrip || atTop, active: false, decided: false, startX: t.clientX, startY: t.clientY, lastY: t.clientY, lastT: e.timeStamp, vel: 0 };
    };
    const onMove = (e: TouchEvent) => {
      const d = drag.current;
      if (!d.may && !d.active) return;
      const t = e.touches[0];
      const dy = t.clientY - d.startY;
      if (!d.decided) {
        const dx = Math.abs(t.clientX - d.startX);
        if (dx > 8 && dx >= Math.abs(dy)) {
          d.decided = true;
        } else if (dy > 8) {
          d.decided = true;
          d.active = true;
          setDragging(true);
        } else if (dy < -4) {
          d.decided = true; // اسکرول به بالا؛ ژست بستن نمی‌شود
        } else return;
      }
      if (!d.active) return;
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - d.lastT;
      if (dt > 0) d.vel = (t.clientY - d.lastY) / dt;
      d.lastY = t.clientY;
      d.lastT = e.timeStamp;
      setOffset(Math.max(0, dy));
    };
    const onEnd = (e: TouchEvent) => {
      const d = drag.current;
      if (!d.active) {
        d.may = false;
        d.decided = false;
        return;
      }
      const dist = d.lastY - d.startY;
      const shouldClose = e.type === "touchend" && (dist > 100 || (dist >= 24 && e.timeStamp - d.lastT < 120 && d.vel > 0.5));
      d.active = false;
      d.may = false;
      d.decided = false;
      setDragging(false);
      if (shouldClose && onCloseRef.current() !== false) return; // انیمیشن خروج با فاز «exiting» ادامه می‌یابد
      panel.style.transform = ""; // برگشت فنری به جای اول
      const backdrop = backdropRef.current;
      if (backdrop) backdrop.style.opacity = "";
    };
    panel.addEventListener("touchstart", onStart, { passive: true });
    panel.addEventListener("touchmove", onMove, { passive: false });
    panel.addEventListener("touchend", onEnd);
    panel.addEventListener("touchcancel", onEnd);
    return () => {
      panel.removeEventListener("touchstart", onStart);
      panel.removeEventListener("touchmove", onMove);
      panel.removeEventListener("touchend", onEnd);
      panel.removeEventListener("touchcancel", onEnd);
      panel.style.transform = "";
    };
    // A closed sheet mounts its panel after the opening state changes.
  }, [open, render]);

  useLayoutEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const onKey = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (dialogs[dialogs.length - 1] !== panelRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      previousFocus.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  /* فوکوس روی خود قاب پنجره (نه روی فیلدها) تا کیبورد موبایل خودبه‌خود باز نشود؛
   * دسترسی‌پذیری صفحه‌کلید و اسکرین‌ریدر حفظ می‌شود. */
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel || phase !== "open") return;
    if (panel.contains(document.activeElement)) return;
    panel.focus({ preventScroll: true });
  }, [open, phase, title]);

  if (!render) return null;
  return createPortal(
    <div ref={wrapRef} data-phase={phase} data-dragging={dragging || undefined} className="sheet-wrap fixed inset-0 z-[70] flex items-end justify-center md:items-center">
      <div ref={backdropRef} aria-hidden className="sheet-backdrop absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => requestClose()} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        onInputCapture={event => {
          const el = event.target;
          if (el instanceof HTMLElement && el.closest("form") && !el.getAttribute("aria-label")?.startsWith("جستجو")) edited.current = true;
        }}
        aria-labelledby={titleId}
        className="sheet-panel relative flex max-h-[90dvh] w-full flex-col rounded-t-[26px] bg-surface shadow-2xl outline-none md:max-w-lg md:rounded-3xl"
      >
        {/* دستگیرهٔ کشیدن (فقط موبایل) */}
        <div data-sheet-grip className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-2.5 md:hidden" aria-hidden>
          <span className="h-1.5 w-11 rounded-full bg-muted/35" />
        </div>
        <div data-sheet-grip className="flex shrink-0 cursor-grab touch-none items-center justify-between gap-2 border-b border-line px-5 pb-3 pt-1.5 md:cursor-auto md:py-3">
          <h2 id={titleId} className="line-clamp-2 text-lg font-extrabold">{title}</h2>
          <IconBtn name="x" label="بستن" onClick={() => requestClose()} />
        </div>
        <div ref={scrollerRef} className="safe-b min-h-0 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
      </div>
    </div>, document.body,
  );
}

/* ---------- فرم ---------- */

/* ---------- کشوی کناری (Off-canvas) ----------
 * پنل از کنار صفحه داخل می‌آید؛ با کلیک روی پس‌زمینه، Escape، سوایپ یا دکمهٔ بسته می‌شود.
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  side = "right",
  id,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "right" | "left";
  id?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  useOverlayBack(open, onClose);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>("a[href], button")?.focus();
    }, 80);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
      previousFocus.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const fromRight = side === "right";
  // سوایپ افقی به سمت بیرون، پنل را می‌بندد؛ حرکت عمودی برای اسکرول است
  const onMove = (clientX: number, clientY: number) => {
    if (startX.current === null || startY.current === null) return;
    const dx = clientX - startX.current;
    const dy = clientY - startY.current;
    if (Math.abs(dy) > Math.abs(dx)) return;
    setDrag(fromRight ? Math.max(0, dx) : Math.min(0, dx));
  };
  const closing = fromRight ? drag > 70 : drag < -70;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
      <div aria-hidden className="anim-fade absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        id={id}
        ref={panelRef}
        tabIndex={-1}
        onTouchStart={(e) => {
          startX.current = e.touches[0].clientX;
          startY.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => onMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={() => {
          if (closing) onClose();
          setDrag(0);
          startX.current = null;
          startY.current = null;
        }}
        style={drag !== 0 ? { transform: `translateX(${drag}px)`, transition: "none" } : undefined}
        className={`safe-t safe-b absolute inset-y-0 flex w-[84vw] max-w-xs flex-col bg-surface shadow-2xl anim-drawer ${
          fromRight ? "right-0 border-l border-line" : "left-0 border-r border-line"
        }`}
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <IconBtn name="x" label="بستن منو" onClick={onClose} />
          <h2 className="truncate font-extrabold">{title}</h2>
        </div>
        <nav aria-label="بخش‌های برنامه" className="flex-1 overflow-y-auto px-2.5 py-3">{children}</nav>
        {footer && <div className="border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm transition focus:border-brand";
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const labelId = useId();
  const field = useRef<HTMLDivElement>(null);
  // A field may wrap a native control, NumInput, or several named date selects.
  useLayoutEffect(() => {
    const controls = field.current?.querySelectorAll<HTMLElement>('input:not([type="hidden"]),select,textarea');
    if (controls?.length === 1) {
      field.current?.removeAttribute("role");
      field.current?.removeAttribute("aria-labelledby");
    } else {
      field.current?.setAttribute("role", "group");
      field.current?.setAttribute("aria-labelledby", labelId);
    }
    controls?.forEach((control, index) => {
      if (!control.hasAttribute("aria-label") && !control.hasAttribute("aria-labelledby")) control.setAttribute("aria-labelledby", labelId);
      if (!index) {
        control.id ||= `${labelId}-input`;
        const caption = field.current?.querySelector("label");
        if (caption) caption.htmlFor = control.id;
      }
      if (hint) control.setAttribute("aria-describedby", `${labelId}-hint`);
      else if (control.getAttribute("aria-describedby") === `${labelId}-hint`) control.removeAttribute("aria-describedby");
    });
  });
  return (
    <div ref={field} className="form-field block">
      <label id={labelId} className="mb-1.5 block text-[13px] font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && <span id={`${labelId}-hint`} className="mt-1 block text-xs text-muted">{hint}</span>}
    </div>
  );
}
export function Form({ onSubmit, children, submitLabel = "ذخیره", extra }: { onSubmit: () => void; children: ReactNode; submitLabel?: string; extra?: ReactNode }) {
  return (
    <form
      className="space-y-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const empty = [...e.currentTarget.querySelectorAll<HTMLInputElement>("input[required],textarea[required]")].find(el => !el.value.trim());
        if (empty) {
          empty.focus();
          return toast("لطفاً این قسمت را کامل کن.");
        }
        onSubmit();
      }}
    >
      {children}
      <div className="form-actions flex gap-2">
        <Btn type="submit" className="flex-1">
          {submitLabel}
        </Btn>
        {extra}
      </div>
    </form>
  );
}
export function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[] }) {
  return (
    <div role="group" className="flex gap-1 rounded-xl bg-surface2 p-1">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`min-h-9 min-w-0 flex-1 rounded-lg px-1 py-1.5 text-[13px] font-medium transition ${value === o.v ? "bg-surface text-brand shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: string; count?: number }[] }) {
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tab = group.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab && group.current && group.current.scrollWidth > group.current.clientWidth) {
      const offset = tab.getBoundingClientRect().left - group.current.getBoundingClientRect().left;
      group.current.scrollBy({ left: offset - (group.current.clientWidth - tab.clientWidth) / 2 });
    }
  }, [value]);
  return (
    <div ref={group} role="tablist" aria-label="بخش‌ها" className="app-tabs no-scrollbar mb-4 flex overflow-x-auto">
      {options.map((o, i) => {
        const active = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            onKeyDown={(event) => {
              const count = options.length;
              const next = { ArrowLeft: (i + 1) % count, ArrowRight: (i - 1 + count) % count, Home: 0, End: count - 1 }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              onChange(options[next].v);
              (group.current?.children[next] as HTMLElement)?.focus();
            }}
            aria-selected={active}
            onClick={() => onChange(o.v)}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold transition-colors"
          >
            <span>{o.label.replace(/^[^\p{L}\p{N}]+/u, "")}</span>
            {o.count !== undefined && o.count > 0 && (
              <span className={`inline-grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-xs font-bold num ${active ? "bg-brand-soft text-brand" : "bg-surface text-muted"}`}>
                {fa(o.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function NumInput({ value, onChange, placeholder, suffix, money = true, required, label }: { value: number | undefined; onChange: (n: number | undefined) => void; placeholder?: string; suffix?: string; money?: boolean; required?: boolean; label?: string }) {
  const [invalid, setInvalid] = useState<string>();
  const text = value === undefined || Number.isNaN(value) ? "" : money ? value.toLocaleString("fa-IR") : fa(value);
  const error = "عدد صحیح و مثبت وارد کن.";
  return (
    <div className="relative">
      <input
        className={`${inputCls} ${suffix ? "pl-14" : ""}`}
        inputMode="numeric"
        dir="ltr"
        style={{ textAlign: "right" }}
        value={invalid ?? text}
        aria-label={label}
        aria-invalid={invalid !== undefined}
        required={required}
        placeholder={placeholder}
        onChange={(e) => {
          const n = parseWholeNumber(e.target.value);
          setInvalid(n === null ? e.target.value : undefined);
          e.target.setCustomValidity(n === null ? error : "");
          if (n !== null) onChange(n);
        }}
      />
      {suffix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      {invalid !== undefined && <div className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{error}</div>}
    </div>
  );
}

export function DateInput({
  value,
  onChange,
  clearable,
  yearRange = "default",
}: {
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  clearable?: boolean;
  yearRange?: "default" | "birth" | "wide";
}) {
  const today = isoToJalali(todayISO());
  const cur = value ? isoToJalali(value) : null;
  const minY = yearRange === "birth" ? 1310 : yearRange === "wide" ? 1350 : today.jy - 6;
  const maxY = yearRange === "birth" ? today.jy + 1 : yearRange === "wide" ? today.jy + 15 : today.jy + 12;
  const years: number[] = [];
  for (let y = minY; y <= maxY; y++) years.push(y);
  if (cur && !years.includes(cur.jy)) years.push(cur.jy);
  years.sort((a, b) => a - b);
  const set = (part: "jy" | "jm" | "jd", v: number) => {
    const b = cur ?? today;
    const n = { ...b, [part]: v };
    n.jd = Math.min(n.jd, jalaliMonthLength(n.jy, n.jm));
    onChange(jalaliToISO(n.jy, n.jm, n.jd));
  };
  const days = Array.from({ length: cur ? jalaliMonthLength(cur.jy, cur.jm) : 31 }, (_, i) => i + 1);
  const sel = `${inputCls} !px-2 text-center`;
  return (
    <div>
      <div className="date-control grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
        <select aria-label="روز" className={sel} value={cur?.jd ?? ""} onChange={(e) => set("jd", Number(e.target.value))}>
          {!cur && <option value="">روز</option>}
          {days.map((d) => (
            <option key={d} value={d}>
              {fa(d)}
            </option>
          ))}
        </select>
        <select aria-label="ماه" className={sel} value={cur?.jm ?? ""} onChange={(e) => set("jm", Number(e.target.value))}>
          {!cur && <option value="">ماه</option>}
          {JALALI_MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select aria-label="سال" className={sel} value={cur?.jy ?? ""} onChange={(e) => set("jy", Number(e.target.value))}>
          {!cur && <option value="">سال</option>}
          {years.map((y) => (
            <option key={y} value={y}>
              {fa(y)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-0.5 flex gap-4 text-[13px] [&>button]:min-h-8">
        <button type="button" className="text-brand" onClick={() => onChange(todayISO())}>
          امروز
        </button>
        {clearable && value && (
          <button type="button" className="text-muted" onClick={() => onChange(undefined)}>
            پاک کردن تاریخ
          </button>
        )}
      </div>
    </div>
  );
}

export function confirmDelete(msg = "این مورد حذف شود؟") {
  return typeof window !== "undefined" && window.confirm(msg);
}
export const money = (n: number | undefined | null) => (n === undefined || n === null ? "—" : Math.round(n).toLocaleString("fa-IR"));
export const toman = (n: number | undefined | null) => `${money(n)} تومان`;
export const PRIORITY: Record<number, { label: string; tone: "red" | "amber" | "gray"; dot: string }> = {
  3: { label: "فوری", tone: "red", dot: "bg-red-500" },
  2: { label: "مهم", tone: "amber", dot: "bg-amber-500" },
  1: { label: "عادی", tone: "gray", dot: "bg-slate-400" },
};
