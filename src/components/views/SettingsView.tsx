"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DATA_KEYS, getState, importData, setSettings, useStore, wipeAll, type Data } from "@/lib/store";
import { fa, formatJalali, localDateOf } from "@/lib/jalali";
import { usePwa, showNotification } from "@/lib/pwa";
import { AREA_PATHS, DEFAULT_BOTTOM_NAV, ROUTE_META, isNavPath, type NavPath } from "@/lib/config";
import { AreaOrder } from "../AreaOrder";
import { showWhatsNew } from "../WhatsNew";
import { downloadBackup } from "@/lib/backup";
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
  const download = () => {
    if (includeCvvInBackup && !confirmDelete("کدهای CVV2 بدون رمزگذاری در فایل قرار می‌گیرند. مطمئنی؟")) return;
    try {
      downloadBackup({ includeCvv: includeCvvInBackup });
      setIncludeCvvInBackup(false);
      setSettings({ lastBackup: new Date().toISOString() });
      toast("دانلود پشتیبان شروع شد.");
    } catch { toast("دانلود انجام نشد. فضای دستگاه را بررسی کن."); }
  };

  const upload = async (f?: File) => {
    if (!f) return;
    try {
      const text = await f.text();
      const applied = importData(text, count => confirmDelete(`فایل شامل ${fa(count)} مورد است. بخش‌های موجود در فایل جایگزین داده‌های فعلی می‌شوند. ادامه می‌دهی؟`));
      if (applied) toast("اطلاعات بازیابی شد.");
    } catch (e) {
      toast((e as Error).message || "فایل نامعتبر است");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const notif = async () => {
    if (!(window as unknown as { Notification?: unknown }).Notification) return toast("مرورگر شما از اعلان پشتیبانی نمی‌کند");
    if (settings.notify) return setSettings({ notify: false });
    let p: NotificationPermission;
    try { p = await Notification.requestPermission(); } catch { return toast("درخواست مجوز در این مرورگر ممکن نیست."); }
    if (p === "granted") {
      setSettings({ notify: true });
      showNotification("زندگی‌یار", "اعلان‌ها فعال شد؛ سررسیدها را به تو یادآوری می‌کنم.");
    } else toast("اجازه اعلان داده نشد");
  };

  return (
    <div>
      <PageHeader title="تنظیمات" sub="ظاهر، ترتیب بخش‌ها و پشتیبان‌گیری از اطلاعات" />

      <Section title="ظاهر">
        <Field label="پوسته">
          <Segmented value={settings.theme} onChange={(v) => setSettings({ theme: v })} options={[{ v: "system", label: "سیستم" }, { v: "light", label: "روشن" }, { v: "dark", label: "تیره" }]} />
        </Field>
      </Section>

      <Section title="ترتیب بخش‌های زندگی" desc="تغییرات در خانه و منوی برنامه اعمال می‌شوند.">
        <AreaOrder order={settings.areaOrder} onChange={areaOrder => setSettings({ areaOrder })} />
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
                  <IconBtn name="chevron" label={`بالا بردن ${meta.label}`} onClick={() => moveBottom(p, -1)} disabled={i < 2} className="rotate-90" />
                  <IconBtn name="chevron" label={`پایین بردن ${meta.label}`} onClick={() => moveBottom(p, 1)} disabled={i === 0 || i === bottomNav.length - 1} className="-rotate-90" />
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

      <Section title="اپلیکیشن و اعلان‌ها" desc={online ? "آنلاین هستی. ثبت و ویرایش اطلاعات به اینترنت نیاز ندارد." : "آفلاین هستی. اطلاعات روی همین دستگاه ذخیره می‌شود."}>
        {standalone ? (
          <div className="text-sm text-emerald-600 dark:text-emerald-400">برنامه روی دستگاه نصب شده است.</div>
        ) : canInstall ? (
          <Btn onClick={install} className="w-full">نصب برنامه روی دستگاه</Btn>
        ) : (
          <div className="text-xs text-muted">برای نصب: در مرورگر گزینه «افزودن به صفحه اصلی / Install app» را بزن.</div>
        )}
        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-surface2 px-3 py-2.5">
          <span className="text-sm">اعلان سررسیدها (هنگام باز بودن برنامه)</span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={settings.notify} onChange={notif} />
        </label>
        <Btn v="soft" className="w-full" onClick={showWhatsNew}>
          <Icon name="spark" className="h-4 w-4" /> چه خبر؟ تغییرات این نسخه
        </Btn>
      </Section>

      <Section id="backup" title="پشتیبان‌گیری" desc={settings.lastBackup ? `آخرین پشتیبان: ${formatJalali(localDateOf(settings.lastBackup))}` : "هنوز پشتیبانی گرفته نشده است. داده‌ها فقط روی همین دستگاه ذخیره‌اند."}>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={includeCvvInBackup} onChange={(e) => setIncludeCvvInBackup(e.target.checked)} />
          شامل شدن کد CVV2 کارت‌های بانکی در فایل پشتیبان (پیش‌فرض: برای امنیت حذف می‌شود)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Btn v="soft" onClick={download}><Icon name="download" /> دریافت پشتیبان</Btn>
          <Btn v="ghost" onClick={() => fileRef.current?.click()}><Icon name="upload" /> بازیابی از فایل</Btn>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </Section>

      <Section title="مدیریت اطلاعات">
        <div className="text-sm text-muted">{fa(total)} رکورد روی این دستگاه ذخیره شده است.</div>
        <Btn v="danger" onClick={() => {
          if (confirmDelete("همه اطلاعات برنامه به جز تنظیمات ظاهری و دسته‌بندی‌ها برای همیشه پاک می‌شود. مطمئنی؟") && confirmDelete("آخرین هشدار: این کار قابل بازگشت نیست!")) {
            const keep = getState().settings;
            wipeAll();
            setSettings({ ...keep, areaOverrides: {}, lastBackup: "", budget: 0, notify: false });
            toast("همه اطلاعات پاک شد");
          }
        }}>پاک‌کردن همه اطلاعات</Btn>
      </Section>
      <p className="py-4 text-center text-xs text-muted">زندگی‌یار</p>
    </div>
  );
}
