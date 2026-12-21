"use client";
import { useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { fa, isoToJalali, jalaliToISO, jalaliMonthLength, JALALI_MONTHS, todayISO } from "@/lib/jalali";
import { goBack } from "@/lib/nav";

/* ---------- آیکون ---------- */
const ICONS: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
  tasks: "M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h9",
  car: "M5 17h14M3 13l2-6a2 2 0 012-1h10a2 2 0 012 1l2 6v4H3v-4zM7 17v2M17 17v2M7 13h.01M17 13h.01",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3",
  cart: "M3 3h2l2.4 12.2a2 2 0 002 1.8h8.2a2 2 0 002-1.6L21 8H6M9 21h.01M18 21h.01",
  wallet: "M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2zM16 14h.01",
  flame: "M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z",
  note: "M5 3h10l4 4v14H5zM14 3v5h5M8 13h8M8 17h5",
  calendar: "M4 6a2 2 0 012-2h12a2 2 0 012 2v14H4zM4 10h16M8 2v4M16 2v4",
  settings: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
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
  board: "M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v16h-4z",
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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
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
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 md:bottom-8">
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
  const base = "inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition active:scale-[.97] disabled:opacity-50 whitespace-nowrap";
  const size = s === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm";
  const variant = {
    primary: "bg-brand text-brand-ink shadow-sm hover:opacity-90",
    soft: "bg-brand-soft text-brand hover:opacity-80",
    ghost: "bg-surface2 text-ink hover:opacity-80",
    danger: "bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20",
  }[v];
  return <button type="button" {...p} className={`${base} ${size} ${variant} ${className}`} />;
}
export function IconBtn({ name, label, onClick, danger, className = "" }: { name: string; label: string; onClick?: () => void; danger?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface2 ${danger ? "hover:text-red-500" : "hover:text-ink"} ${className}`}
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
      className="fixed bottom-24 left-4 z-30 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-ink shadow-xl shadow-brand/30 transition active:scale-95 md:bottom-8 md:left-8"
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
      {action}
    </div>
  );
}
export function Empty({ emoji, title, hint, action }: { emoji: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <div className="text-4xl">{emoji}</div>
      <div className="mt-3 font-bold">{title}</div>
      {hint && <p className="mt-1 max-w-xs text-sm text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "red" | "amber" | "green" | "brand" | "blue" }) {
  const t = {
    gray: "bg-surface2 text-muted",
    red: "bg-red-500/12 text-red-600 dark:text-red-400",
    amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    brand: "bg-brand-soft text-brand",
    blue: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>;
}
export function Progress({ pct, tone }: { pct: number; tone: "red" | "amber" | "green" | "brand" }) {
  const c = { red: "bg-red-500", amber: "bg-amber-500", green: "bg-emerald-500", brand: "bg-brand" }[tone];
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface2">
      <div className={`h-full rounded-full transition-all ${c}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}
export function Stat({ label, value, sub, tone = "brand", emoji, className = "" }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "brand" | "red" | "green" | "amber"; emoji?: string; className?: string }) {
  const c = { brand: "text-brand", red: "text-red-500", green: "text-emerald-500", amber: "text-amber-500" }[tone];
  return (
    <Card className={`!p-3.5 ${className}`}>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
        {emoji && <span className="text-base">{emoji}</span>}
      </div>
      <div className={`mt-1 text-xl font-extrabold ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
    </Card>
  );
}

/* ---------- بازگشت گوشی برای پنجره‌ها و کشوها ----------
 * هر پنجره یک مدخل موقت در تاریخچه می‌سازد. با بازگشت گوشی فقط همان مدخل برداشته می‌شود و
 * کاربر به صفحهٔ قبلی برنامه برمی‌گردد؛ نه اینکه مستقیم به خانه پرتاب شود. */
function useOverlayBack(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const token = `overlay-${Math.random().toString(36).slice(2)}`;
    const readToken = () => (window.history.state as { zyOverlay?: string } | null)?.zyOverlay;
    window.history.pushState({ ...(window.history.state ?? {}), zyOverlay: token }, "", window.location.href);
    let popped = false;
    const onPop = () => {
      // اگر مدخل دیگری (مثلاً پنجرهٔ والد) فعال شده باشد، این پنجره فقط بسته می‌شود.
      if (readToken() === token) return;
      popped = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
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
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <span>📷</span>}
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

/* ---------- مودال / شیت ---------- */
export function Modal({ open, onClose, title, children, confirmClose }: { open: boolean; onClose: () => void; title: string; children: ReactNode; confirmClose?: boolean }) {
  const requestClose = () => {
    if (confirmClose && typeof window !== "undefined" && !window.confirm("تغییرات ذخیره نشده‌اند؛ پنجره بسته شود؟")) return;
    onClose();
  };
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  useOverlayBack(open, requestClose);
  const onCloseRef = useRef(requestClose);
  useEffect(() => {
    onCloseRef.current = requestClose;
  });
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
    const t = setTimeout(() => {
      const panel = panelRef.current;
      const field = panel?.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea');
      const target = field ?? panel?.querySelector<HTMLElement>("button, a[href]");
      (target ?? panel)?.focus();
    }, 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
      previousFocus.current?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div aria-hidden className="anim-fade absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={requestClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="anim-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl md:max-w-lg md:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 id={titleId} className="font-bold">{title}</h2>
          <IconBtn name="x" label="بستن" onClick={requestClose} />
        </div>
        <div className="safe-b overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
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
  "w-full rounded-xl border border-line bg-surface2 px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="block">
      <span id={labelId} className="mb-1 block text-xs font-medium text-muted">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </div>
  );
}
export function Form({ onSubmit, children, submitLabel = "ذخیره", extra }: { onSubmit: () => void; children: ReactNode; submitLabel?: string; extra?: ReactNode }) {
  return (
    <form
      className="space-y-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <div className="flex gap-2 pt-1">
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
          className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition ${value === o.v ? "bg-surface text-brand shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" aria-label="بخش‌ها" className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 py-0.5">
      {options.map((o) => {
        const active = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.v)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-[13px] font-semibold transition active:scale-[0.98] ${
              active
                ? "bg-brand text-brand-ink shadow-sm shadow-brand/25"
                : "border border-line bg-surface text-muted hover:border-brand/50 hover:text-ink"
            }`}
          >
            <span>{o.label}</span>
            {o.count !== undefined && o.count > 0 && (
              <span className={`inline-grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold num ${active ? "bg-white/25 text-white" : "bg-surface2 text-muted"}`}>
                {fa(o.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const toLatin = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export function NumInput({ value, onChange, placeholder, suffix, money = true, required }: { value: number | undefined; onChange: (n: number | undefined) => void; placeholder?: string; suffix?: string; money?: boolean; required?: boolean }) {
  const text = value === undefined || Number.isNaN(value) ? "" : fa(money ? value.toLocaleString("en-US") : String(value));
  return (
    <div className="relative">
      <input
        className={`${inputCls} ${suffix ? "pl-14" : ""}`}
        inputMode="numeric"
        dir="ltr"
        style={{ textAlign: "right" }}
        value={text}
        required={required}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = toLatin(e.target.value).replace(/[^\d]/g, "");
          onChange(raw === "" ? undefined : Number(raw));
        }}
      />
      {suffix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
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
      <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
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
      <div className="mt-1.5 flex gap-3 text-[11px]">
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
export const money = (n: number | undefined | null) => (n === undefined || n === null ? "—" : fa(Math.round(n).toLocaleString("en-US")));
export const toman = (n: number | undefined | null) => `${money(n)} تومان`;
export const PRIORITY: Record<number, { label: string; tone: "red" | "amber" | "gray"; dot: string }> = {
  3: { label: "فوری", tone: "red", dot: "bg-red-500" },
  2: { label: "مهم", tone: "amber", dot: "bg-amber-500" },
  1: { label: "عادی", tone: "gray", dot: "bg-slate-400" },
};
