"use client";
import { useEffect, useState, type ComponentType } from "react";
import { getState, initStore, useReady, useSaveStatus, useStore } from "@/lib/store";
import { computeAlerts } from "@/lib/alerts";
import { fa, todayISO } from "@/lib/jalali";
import { registerSW, showNotification, usePwa } from "@/lib/pwa";
import { LEGACY_ROUTE_ALIASES, ROUTE_META, type NavPath } from "@/lib/config";
import { AREAS } from "@/lib/areas";
import { Drawer, Icon, ToastHost } from "./ui";
import { Navigation } from "./Navigation";
import { AppBar, Brand, search } from "./AppBar";
import { StoreNotice } from "./StoreNotice";
import { WhatsNewHost } from "./WhatsNew";
import { EditorContext, type EditorTarget } from "./editor-context";
import { WorkspaceEditor } from "./WorkspaceEditor";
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
  const theme = useStore((s) => s.ready ? s.settings.theme : null);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    if (!theme) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      setDark(dark);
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
  return dark;
}

function useNotifier(day: string) {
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
      showNotification(`زندگی‌یار · ${fa(alerts.length)} مورد نیاز به توجه`, "برای بررسی کارها و سررسیدها، زندگی‌یار را باز کن.");
    };
    check();
    const id = setInterval(check, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, [ready, notify, day]);
}

function useLocalDay() {
  const [day, setDay] = useState(() => todayISO());
  useEffect(() => {
    let timer: number;
    const sync = () => {
      setDay(todayISO());
      clearTimeout(timer);
      const tomorrow = new Date();
      tomorrow.setHours(24, 0, 0, 50);
      timer = window.setTimeout(sync, tomorrow.getTime() - Date.now());
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  return day;
}

const SHORT_LABELS: Record<string, string> = {
  "/area/home": "منزل", "/area/finance": "مالی", "/area/work": "شغل", "/area/learning": "یادگیری",
  "/area/health": "سلامت", "/area/family": "خانواده", "/area/personal": "شخصی",
};

export default function App() {
  const ready = useReady();
  const storage = useSaveStatus();
  const { path, nav } = useRoute();
  const { online, install, canInstall } = usePwa();
  const [menuNav, setMenuNav] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(() => matchMedia("(max-width: 1023px)").matches);
  const [dialog, setDialog] = useState<{ nav: number; target: EditorTarget }>();
  const menu = menuNav === nav;
  const closeMenu = () => setMenuNav(null);
  const dark = useTheme();
  const day = useLocalDay();
  useNotifier(day);

  useEffect(() => {
    void initStore();
    void registerSW();
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.code !== "KeyK") return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      search();
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const route = ROUTES.find(r => r.path === path) ?? ROUTES[0];
  const View = route.C;
  const alertCount = useStore(s => s.ready ? computeAlerts(s, day).length : 0);
  const areaOrder = useStore(s => s.settings.areaOrder);
  const bottom = useStore(s => s.settings.bottomNav);
  const bottomItems = bottom.map(p => ROUTES.find(r => r.path === p)).filter((r): r is Route => !!r);
  useEffect(() => {
    document.title = `${route.label} | زندگی‌یار`;
    if (!nav || !ready) return;
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById("main");
      if (!main?.contains(document.activeElement) && !document.querySelector('[role="dialog"]')) main?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [route.label, nav, ready]);

  if (storage === "invalid" || storage === "recovery") return <main className="mx-auto max-w-xl p-6 pt-24"><Brand /><StoreNotice /><ToastHost /></main>;
  if (!ready) return <div className="grid min-h-dvh place-items-center" role="status"><div><Brand /><p className="mt-3 text-center text-sm text-muted">در حال بارگذاری…</p></div></div>;

  const installButton = canInstall && <button type="button" onClick={install} className="side-link" aria-label="نصب برنامه"><Icon name="download" /><span>نصب برنامه</span></button>;
  return (
    <EditorContext.Provider value={target => setDialog({ target, nav })}>
      <div className={`workspace${collapsed ? " compact" : ""}`}>
        <a href="#main" className="skip-link" onClick={event => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}>رفتن به محتوای اصلی</a>
        <aside className="sidebar">
          <div className="side-header">
            <Brand />
            <button type="button" className="side-toggle" title={collapsed ? "گسترش منو" : "جمع کردن منو"} aria-label={collapsed ? "گسترش منو" : "جمع کردن منو"}
              aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><Icon name="panel" /></button>
          </div>
          <nav aria-label="بخش‌های برنامه" className="side-scroll">
            <Navigation current={path} areaOrder={areaOrder} onExpand={collapsed ? () => setCollapsed(false) : undefined} />
            {installButton}
          </nav>
        </aside>
        <div className="canvas">
          <AppBar path={path} alertCount={alertCount} dark={dark} menu={menu} openMenu={() => setMenuNav(nav)} />
          {!online && <p className="mb-3 text-center text-sm text-muted" role="status">آفلاین هستی. می‌توانی با داده‌های این دستگاه کار کنی.</p>}
          <StoreNotice />
          <main id="main" tabIndex={-1} className="outline-none">
            <div className={`anim-fade ${path === "/" ? "" : "inner-page"}`} key={path}>
              <View />
            </div>
          </main>
        </div>
        <nav aria-label="ناوبری پایین" className="mobile-nav" style={{ gridTemplateColumns: `repeat(${bottomItems.length}, minmax(0,1fr))` }}>
          {bottomItems.map(r => <a key={r.path} href={`#${r.path}`} aria-current={path === r.path ? "page" : undefined} aria-label={r.label}>
            <Icon name={r.icon} className="size-[22px]" />
            <span>{SHORT_LABELS[r.path] ?? r.label}</span>
          </a>)}
        </nav>
        <Drawer id="app-drawer" open={menu} onClose={closeMenu} title="زندگی‌یار" footer={installButton}>
          <Navigation current={path} onNavigate={closeMenu} areaOrder={areaOrder} />
        </Drawer>
        {dialog?.nav === nav && <WorkspaceEditor target={dialog.target} onClose={() => setDialog(undefined)} />}
        <WhatsNewHost ready={ready} />
        <ToastHost />
      </div>
    </EditorContext.Provider>
  );
}

