"use client";
import { useEffect, useState, type ComponentType } from "react";
import { getState, initStore, useReady, useStore } from "@/lib/store";
import { computeAlerts } from "@/lib/alerts";
import { fa, todayISO } from "@/lib/jalali";
import { goBack } from "@/lib/nav";
import { registerSW, showNotification, usePwa } from "@/lib/pwa";
import { LEGACY_ROUTE_ALIASES, ROUTE_META, type NavPath } from "@/lib/config";
import { AREAS } from "@/lib/areas";
import { Drawer, Icon, ToastHost } from "./ui";
import { Navigation } from "./Navigation";
import AreasHub from "./views/AreasHub";
import AreaView from "./views/AreaView";
import Tasks from "./views/Tasks";
import Shop from "./views/Shop";
import Money from "./views/Money";
import Habits from "./views/Habits";
import Notes from "./views/Notes";
import DatesPage from "./views/Dates";
import SettingsView from "./views/SettingsView";
import Kanban from "./views/Kanban";
import Calendar from "./views/Calendar";
import Templates from "./views/Templates";
import Search from "./views/Search";

const BASE = "";

type Route = { path: NavPath; label: string; icon: string; C: ComponentType };
/* هر بخش زندگی یک مسیر مستقل دارد (مثل #/area/garage) و بعد از خانه در ناوبری می‌آید */
const AREA_ROUTES: Route[] = AREAS.map((a) => ({
  path: a.path,
  label: a.label,
  icon: a.icon,
  C: () => <AreaView areaId={a.id} />,
}));

const ROUTES: Route[] = [
  { path: "/", label: ROUTE_META["/"].label, icon: ROUTE_META["/"].icon, C: AreasHub },
  ...AREA_ROUTES,
  { path: "/tasks", label: ROUTE_META["/tasks"].label, icon: ROUTE_META["/tasks"].icon, C: Tasks },
  { path: "/kanban", label: ROUTE_META["/kanban"].label, icon: ROUTE_META["/kanban"].icon, C: Kanban },
  { path: "/calendar", label: ROUTE_META["/calendar"].label, icon: ROUTE_META["/calendar"].icon, C: Calendar },

  { path: "/shop", label: ROUTE_META["/shop"].label, icon: ROUTE_META["/shop"].icon, C: Shop },
  { path: "/money", label: ROUTE_META["/money"].label, icon: ROUTE_META["/money"].icon, C: Money },
  { path: "/habits", label: ROUTE_META["/habits"].label, icon: ROUTE_META["/habits"].icon, C: Habits },
  { path: "/dates", label: ROUTE_META["/dates"].label, icon: ROUTE_META["/dates"].icon, C: DatesPage },
  { path: "/notes", label: ROUTE_META["/notes"].label, icon: ROUTE_META["/notes"].icon, C: Notes },
  { path: "/templates", label: ROUTE_META["/templates"].label, icon: ROUTE_META["/templates"].icon, C: Templates },
  { path: "/search", label: ROUTE_META["/search"].label, icon: ROUTE_META["/search"].icon, C: Search },
  { path: "/settings", label: ROUTE_META["/settings"].label, icon: ROUTE_META["/settings"].icon, C: SettingsView },
];

const readRoute = () => {
  if (typeof location === "undefined") return "/";
  const raw = location.hash.replace(/^#/, "") || "/";
  const p = LEGACY_ROUTE_ALIASES[raw] ?? raw;
  return ROUTES.some((r) => r.path === p) ? p : "/";
};

function useRoute() {
  // مقدار اولیه از hash خوانده می‌شود تا deep-link بدون فلش صفحه‌ی خانه باز شود.
  // nav با هر جابه‌جایی یکی زیاد می‌شود تا منوی کشویی بفهمد صفحه عوض شده است.
  const [state, setState] = useState(() => ({ path: readRoute(), nav: 0 }));
  useEffect(() => {
    const onChange = () => {
      setState((s) => ({ path: readRoute(), nav: s.nav + 1 }));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return state;
}

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0d0f1f" : "#5457e0");
    };
    apply();
    try {
      localStorage.setItem("zy-theme", theme);
    } catch {}
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", apply);
    else mq.addListener(apply);
    return () => {
      if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", apply);
      else mq.removeListener(apply);
    };
  }, [theme]);
}

function useNotifier() {
  const notify = useStore((s) => s.settings.notify);
  const ready = useReady();
  useEffect(() => {
    if (!ready || !notify || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const check = () => {
      const today = todayISO();
      const alerts = computeAlerts(getState(), today);
      if (!alerts.length) return;
      const sig = `${today}:${alerts.length}`;
      try {
        if (localStorage.getItem("zy-notified") === sig) return;
        localStorage.setItem("zy-notified", sig);
      } catch {}
      showNotification(`زندگی‌یار · ${fa(alerts.length)} مورد نیاز به توجه`, alerts.slice(0, 3).map((a) => `${a.emoji} ${a.title}`).join("\n"));
    };
    check();
    const id = setInterval(check, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, [ready, notify]);
}

const HEADER_BTN = "grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink transition hover:bg-surface2 active:scale-95";

export default function App() {
  const ready = useReady();
  const { path, nav } = useRoute();
  const { online, canInstall, install } = usePwa();
  // منوی کشویی موبایل: شمارهٔ ناوبریِ لحظهٔ باز شدن نگه داشته می‌شود؛
  // پس با هر تغییر صفحه (حتی دکمهٔ بازگشت خودِ گوشی) منو خودبه‌خود بسته است.
  const [menuNav, setMenuNav] = useState<number | null>(null);
  const menu = menuNav === nav;
  const openMenu = () => setMenuNav(nav);
  const closeMenu = () => setMenuNav(null);
  useTheme();
  useNotifier();

  useEffect(() => {
    void initStore();
    void registerSW();
  }, []);

  const route = ROUTES.find((r) => r.path === path) ?? ROUTES[0];
  const View = route.C;
  const isHome = route.path === "/";
  // سلکتور فقط عدد هشدارها را می‌گیرد؛ تغییرات بی‌ربط رندر مجدد App را نمی‌سازد
  const alertCount = useStore((s) => (s.ready ? computeAlerts(s).length : 0));
  const bottomNav = useStore((s) => s.settings.bottomNav);
  const areaOrder = useStore((s) => s.settings.areaOrder);
  const bottomItems = bottomNav.map((p) => ROUTES.find((r) => r.path === p)).filter((r): r is Route => !!r);
  const bottomCols = Math.max(2, Math.min(6, bottomItems.length));

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="text-center">
          <div className="mx-auto grid h-16 w-16 animate-pulse place-items-center rounded-2xl bg-brand text-3xl text-brand-ink">✓</div>
          <div className="mt-3 text-sm text-muted">در حال بارگذاری…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:text-brand-ink"
      >
        رفتن به محتوای اصلی
      </a>

      {/* سایدبار دسکتاپ */}
      <aside className="fixed inset-y-0 right-0 z-30 hidden w-64 flex-col border-l border-line bg-surface p-4 md:flex">
        <div className="mb-6 flex items-center gap-3 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/icons/icon-192.png`} alt="" className="h-10 w-10 rounded-xl" />
          <div>
            <div className="font-extrabold">زندگی‌یار</div>
            <div className="text-[11px] text-muted">مدیریت کارهای شخصی</div>
          </div>
        </div>
        <nav aria-label="بخش‌های برنامه" className="flex-1 overflow-y-auto">
          <Navigation current={path} alertCount={alertCount} areaOrder={areaOrder} />
        </nav>
        {canInstall && (
          <button onClick={install} className="mt-3 rounded-xl bg-brand px-3 py-2.5 text-sm font-medium text-brand-ink">
            📲 نصب برنامه
          </button>
        )}
        {/* وضعیت اتصال فقط وقتی نشان داده می‌شود که واقعاً خبری باشد (آفلاین) */}
        {!online && <div className="mt-3 rounded-xl bg-amber-500/15 px-3 py-2 text-center text-xs text-amber-700 dark:text-amber-400">🟠 حالت آفلاین</div>}
      </aside>

      {/* نوار بالای موبایل: منو و بازگشت در سمت راست (هم‌جهت با کشوی راست‌محور)، جستجو در سمت چپ */}
      <header className="safe-t sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur md:hidden">
        <div className="flex h-12 items-center justify-between gap-2 px-2">
          <div className="flex min-w-0 items-center gap-0.5">
            <button onClick={openMenu} aria-label="باز کردن منو" aria-expanded={menu} aria-controls="app-drawer" className={HEADER_BTN}>
              <Icon name="menu" className="h-[22px] w-[22px]" />
            </button>
            {isHome ? (
              <div className="flex min-w-0 items-center gap-2 pr-1 font-extrabold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${BASE}/icons/icon-192.png`} alt="" className="h-7 w-7 shrink-0 rounded-lg" />
                <span className="truncate">زندگی‌یار</span>
              </div>
            ) : (
              <>
                <button onClick={goBack} aria-label="بازگشت به صفحهٔ قبل" className={HEADER_BTN}>
                  <Icon name="back" className="h-[22px] w-[22px]" />
                </button>
                <h1 className="truncate pr-1 font-extrabold">{route.label}</h1>
              </>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {route.path !== "/search" && (
              <a href="#/search" aria-label="جستجو" className="grid h-10 w-10 place-items-center rounded-xl text-muted transition hover:bg-surface2 hover:text-ink">
                <Icon name="search" className="h-5 w-5" />
              </a>
            )}
            {!online && <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] text-amber-700 dark:text-amber-400">آفلاین</span>}
            {canInstall && (
              <button onClick={install} className="rounded-full bg-brand px-3 py-1 text-[11px] font-medium text-brand-ink">
                نصب
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-3xl px-4 pb-36 pt-4 md:mr-64 md:max-w-none md:px-8 md:pb-16 md:pt-8">
        <div className="mx-auto max-w-3xl anim-fade" key={route.path}>
          <View />
        </div>
      </main>

      {/* نوار پایین موبایل: میان‌برهای قابل شخصی‌سازی از تنظیمات */}
      <nav aria-label="ناوبری پایین" className="safe-b fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${bottomCols}, minmax(0, 1fr))` }}>
          {bottomItems.map((r) => {
            const on = path === r.path;
            return (
              <a
                key={r.path}
                href={`#${r.path}`}
                aria-current={on ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] ${on ? "text-brand" : "text-muted"}`}
              >
                <span className={`grid h-7 w-10 place-items-center rounded-full transition ${on ? "bg-brand-soft" : ""}`}>
                  <Icon name={r.icon} className="h-5 w-5" />
                </span>
                <span className="truncate max-w-full px-1">{r.label}</span>
                {r.path === "/" && alertCount > 0 && <span className="absolute right-[calc(50%-18px)] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] text-white">{fa(alertCount)}</span>}
              </a>
            );
          })}
        </div>
      </nav>

      {/* منوی کشویی موبایل: همان گروه‌بندی و ترتیب سایدبار دسکتاپ */}
      <Drawer id="app-drawer" open={menu} onClose={closeMenu} title="زندگی‌یار · بخش‌های زندگی">
        <Navigation current={path} onNavigate={closeMenu} alertCount={alertCount} areaOrder={areaOrder} />
      </Drawer>
      <ToastHost />
    </div>
  );
}
