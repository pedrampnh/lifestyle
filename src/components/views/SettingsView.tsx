"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DATA_KEYS, exportData, getState, importData, setSettings, useStore, wipeAll, type Data } from "@/lib/store";
import { fa, formatJalali } from "@/lib/jalali";
import { usePwa, showNotification } from "@/lib/pwa";
import { AREA_PATHS, DEFAULT_AREA_ORDER, DEFAULT_BOTTOM_NAV, ROUTE_META, isNavPath, type NavPath } from "@/lib/config";
import { AREAS } from "@/lib/areas";
import { clearIntent, peekIntent } from "@/lib/nav";
import { Btn, Card, Field, Icon, IconBtn, PageHeader, Segmented, confirmDelete, toast } from "../ui";

const COUNT_KEYS = DATA_KEYS.filter((k) => k !== "settings") as Exclude<keyof Data, "settings">[];

function Section({ id, title, children, desc }: { id?: string; title: string; desc?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <Card className="mb-3">
        <div className="mb-3">
          <div className="font-bold">{title}</div>
          {desc && <div className="mt-0.5 text-xs text-muted">{desc}</div>}
        </div>
        <div className="space-y-3">{children}</div>
      </Card>
    </section>
  );
}

function move<T>(arr: T[], from: number, to: number) {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function SettingsView() {
  const [intent] = useState(() => peekIntent("/settings"));
  const intentSection = intent?.section;
  const settings = useStore((s) => s.settings);
  const total = useStore((s) => COUNT_KEYS.reduce((n, k) => n + (s[k] as unknown[]).length, 0));
  const { canInstall, install, online, standalone } = usePwa();
  const fileRef = useRef<HTMLInputElement>(null);
  const [includeCvvInBackup, setIncludeCvvInBackup] = useState(false);

  useEffect(() => {
    if (!intentSection) {
      clearIntent();
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(intentSection)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    clearIntent();
    return () => window.cancelAnimationFrame(frame);
  }, [intentSection]);

  const bottomNav = (settings.bottomNav.filter(isNavPath) as NavPath[]).filter((p) => p === "/" || (AREA_PATHS as string[]).includes(p));

  const setBottomNav = (next: NavPath[]) => {
    const uniq = Array.from(new Set(next.filter((p) => p === "/" || (AREA_PATHS as string[]).includes(p))));
    const withHome = ["/" as NavPath, ...uniq.filter((p) => p !== "/")];
    if (withHome.length < 2) return toast("حداقل دو مورد لازم است");
    if (withHome.length > 6) return toast("حداکثر ۶ مورد می‌شود");
    setSettings({ bottomNav: withHome });
  };
  const toggleBottom = (p: NavPath) => {
    if (p === "/") return toast("خانه همیشه در نوار پایین می‌ماند");
    setBottomNav(bottomNav.includes(p) ? bottomNav.filter((x) => x !== p) : [...bottomNav, p]);
  };
  const moveBottom = (p: NavPath, dir: -1 | 1) => {
    const i = bottomNav.indexOf(p);
    const j = i + dir;
    if (p === "/" || i < 0 || j < 1 || j >= bottomNav.length) return;
    setSettings({ bottomNav: move(bottomNav, i, j) });
  };
  const moveArea = (id: string, dir: -1 | 1) => {
    const order = settings.areaOrder;
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    setSettings({ areaOrder: move(order, i, j) });
  };

  const download = () => {
    const blob = new Blob([exportData({ includeCvv: includeCvvInBackup })], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zendegi-yar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setSettings({ lastBackup: new Date().toISOString() });
    toast("فایل پشتیبان ذخیره شد");
  };

  const upload = async (f?: File) => {
    if (!f) return;
    try {
      const text = await f.text();
      if (!confirmDelete("داده‌های فعلی با محتوای فایل جایگزین می‌شود. ادامه می‌دهید؟")) return;
      importData(text);
      toast("اطلاعات با موفقیت بازیابی شد ✅");
    } catch (e) {
      toast((e as Error).message || "فایل نامعتبر است");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const notif = async () => {
    if (!(window as unknown as { Notification?: unknown }).Notification) return toast("مرورگر شما از اعلان پشتیبانی نمی‌کند");
    if (settings.notify) return setSettings({ notify: false });
    const p = await Notification.requestPermission();
    if (p === "granted") {
      setSettings({ notify: true });
      showNotification("زندگی‌یار", "اعلان‌ها فعال شد؛ سررسیدها را به تو یادآوری می‌کنم 🔔");
    } else toast("اجازه اعلان داده نشد");
  };

  return (
    <div>
      <PageHeader title="تنظیمات" sub="فقط بخش‌های فعال برنامه را از اینجا مدیریت کن." />

      <Section title="ظاهر">
        <Field label="پوسته">
          <Segmented value={settings.theme} onChange={(v) => setSettings({ theme: v })} options={[{ v: "system", label: "🖥️ سیستم" }, { v: "light", label: "☀️ روشن" }, { v: "dark", label: "🌙 تیره" }]} />
        </Field>
      </Section>

      <Section title="ترتیب بخش‌های زندگی" desc="همین ۸ بخش در خانه، سایدبار و منوی کشویی نمایش داده می‌شوند.">
        <div className="space-y-1.5">
          {settings.areaOrder.map((id, i) => {
            const a = AREAS.find((x) => x.id === id);
            if (!a) return null;
            return (
              <div key={id} className="flex items-center gap-2 rounded-xl border border-line bg-surface2 px-3 py-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface text-lg">{a.emoji}</span>
                <span className="flex-1 text-sm font-medium">{a.label}</span>
                <IconBtn name="chevron" label="بالا" onClick={() => moveArea(id, -1)} className={i === 0 ? "opacity-30" : "rotate-90"} />
                <IconBtn name="chevron" label="پایین" onClick={() => moveArea(id, 1)} className={i === settings.areaOrder.length - 1 ? "opacity-30" : "-rotate-90"} />
              </div>
            );
          })}
        </div>
        <Btn v="ghost" s="sm" onClick={() => setSettings({ areaOrder: [...DEFAULT_AREA_ORDER] })}>بازگرداندن ترتیب پیش‌فرض</Btn>
      </Section>

      <Section title="نوار پایین موبایل" desc="فقط خانه و بخش‌های زندگی می‌توانند در نوار پایین باشند.">
        <div className="space-y-2">
          {bottomNav.map((p, i) => {
            const meta = ROUTE_META[p];
            return (
              <div key={p} className="flex items-center gap-2 rounded-xl border border-line bg-surface2 px-3 py-2">
                <Icon name={meta.icon} className="h-4 w-4 text-muted" />
                <span className="flex-1 text-sm">{meta.label}</span>
                <div className="flex items-center gap-1">
                  <IconBtn name="chevron" label="بالا" onClick={() => moveBottom(p, -1)} className={i === 0 ? "opacity-30" : "rotate-90"} />
                  <IconBtn name="chevron" label="پایین" onClick={() => moveBottom(p, 1)} className={i === bottomNav.length - 1 ? "opacity-30" : "-rotate-90"} />
                  {p !== "/" && <IconBtn name="x" label="حذف" onClick={() => toggleBottom(p)} />}
                </div>
              </div>
            );
          })}
        </div>
        <Btn v="ghost" s="sm" onClick={() => setSettings({ bottomNav: [...DEFAULT_BOTTOM_NAV] })}>بازگرداندن نوار پیش‌فرض</Btn>
        <div className="flex flex-wrap gap-1.5">
          {AREA_PATHS.filter((p) => !bottomNav.includes(p)).map((p) => (
            <button key={p} type="button" onClick={() => toggleBottom(p)} className="rounded-full border border-dashed border-line px-3 py-1 text-xs text-muted hover:border-brand hover:text-brand">
              + {ROUTE_META[p].label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="اپلیکیشن و اعلان‌ها" desc={online ? "🟢 آنلاین؛ برنامه به‌صورت کامل آفلاین هم کار می‌کند." : "🟠 آفلاین؛ همه‌چیز روی دستگاه تو ذخیره می‌شود."}>
        {standalone ? (
          <div className="text-sm text-emerald-600 dark:text-emerald-400">✅ برنامه روی دستگاه نصب شده است.</div>
        ) : canInstall ? (
          <Btn onClick={install} className="w-full">📲 نصب برنامه روی دستگاه</Btn>
        ) : (
          <div className="text-xs text-muted">برای نصب: در مرورگر گزینه «افزودن به صفحه اصلی / Install app» را بزن.</div>
        )}
        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-surface2 px-3 py-2.5">
          <span className="text-sm">🔔 اعلان سررسیدها (هنگام باز بودن برنامه)</span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={settings.notify} onChange={notif} />
        </label>
      </Section>

      <Section title="پشتیبان‌گیری" desc={settings.lastBackup ? `آخرین پشتیبان: ${formatJalali(settings.lastBackup.slice(0, 10))}` : "هنوز پشتیبانی گرفته نشده است. داده‌ها فقط روی همین دستگاه ذخیره‌اند."}>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={includeCvvInBackup} onChange={(e) => setIncludeCvvInBackup(e.target.checked)} />
          شامل شدن کد CVV2 کارت‌های بانکی در فایل پشتیبان (پیش‌فرض: برای امنیت حذف می‌شود)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Btn v="soft" onClick={download}>⬇️ دریافت فایل پشتیبان</Btn>
          <Btn v="ghost" onClick={() => fileRef.current?.click()}>⬆️ بازیابی از فایل</Btn>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </Section>

      <Section title="اطلاعات ذخیره‌شده">
        <div className="text-sm text-muted">{fa(total)} رکورد روی این دستگاه ذخیره شده است.</div>
        <Btn v="danger" onClick={() => {
          if (confirmDelete("همه اطلاعات برنامه برای همیشه پاک می‌شود. مطمئنی؟") && confirmDelete("آخرین هشدار: این کار قابل بازگشت نیست!")) {
            const keep = getState().settings;
            wipeAll();
            setSettings({ ...keep });
            toast("همه اطلاعات پاک شد");
          }
        }}>🗑️ پاک‌کردن همه اطلاعات</Btn>
      </Section>
      <p className="py-4 text-center text-xs text-muted">زندگی‌یار · نسخه ۲ · زندگی مرتب‌تر در ۸ بخش ✨</p>
    </div>
  );
}
