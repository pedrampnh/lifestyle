/* تنظیمات ناوبری و شخصی‌سازی؛ مسیرهای قدیمی هنگام بارگذاری به بخش جدید تبدیل می‌شوند */
import { AREAS, type AreaId, type AreaPath } from "./areas";

export type BasePath = "/" | "/tasks" | "/kanban" | "/calendar" | "/shop" | "/money" | "/habits" | "/dates" | "/notes" | "/templates" | "/search" | "/settings";
export type NavPath = BasePath | AreaPath;
export type ShortcutItem = { path: NavPath; emoji: string; label: string };

export const AREA_PATHS = AREAS.map((a) => a.path);
export const DEFAULT_AREA_ORDER: AreaId[] = AREAS.map((a) => a.id);
export const TOOL_PATHS: NavPath[] = ["/tasks", "/kanban", "/calendar", "/shop", "/money", "/habits", "/dates", "/notes", "/templates"];
export const ALL_PATHS: NavPath[] = ["/", ...AREA_PATHS, ...TOOL_PATHS, "/search", "/settings"];

const AREA_META = Object.fromEntries(
  AREAS.map((a) => [a.path, { label: a.label, icon: a.icon, defaultEmoji: a.emoji }]),
) as Record<AreaPath, { label: string; icon: string; defaultEmoji: string }>;

export const ROUTE_META: Record<NavPath, { label: string; icon: string; defaultEmoji: string }> = {
  "/": { label: "خانه", icon: "home", defaultEmoji: "🏠" },
  ...AREA_META,
  "/tasks": { label: "همهٔ کارها", icon: "tasks", defaultEmoji: "✅" },
  "/kanban": { label: "تختهٔ کار", icon: "board", defaultEmoji: "🗂️" },
  "/calendar": { label: "تقویم", icon: "calendar", defaultEmoji: "🗓️" },
  "/shop": { label: "خرید و آرزوها", icon: "cart", defaultEmoji: "🛒" },
  "/money": { label: "دفتر مالی", icon: "wallet", defaultEmoji: "💰" },
  "/habits": { label: "عادت‌ها", icon: "flame", defaultEmoji: "🔥" },
  "/dates": { label: "مناسبت‌ها", icon: "calendar", defaultEmoji: "🎂" },
  "/notes": { label: "یادداشت‌ها", icon: "note", defaultEmoji: "📝" },
  "/templates": { label: "فهرست الگوها", icon: "template", defaultEmoji: "✨" },
  "/search": { label: "جستجو", icon: "search", defaultEmoji: "🔍" },
  "/settings": { label: "تنظیمات", icon: "settings", defaultEmoji: "⚙️" },
};

export const LEGACY_ROUTE_ALIASES: Record<string, NavPath> = {
  "/cars": "/area/garage",
  "/periodic": "/area/garage",
};

export const DEFAULT_BOTTOM_NAV: NavPath[] = ["/", "/area/garage", "/area/home", "/area/finance", "/area/health"];
export const DEFAULT_HOME_SHORTCUTS: ShortcutItem[] = [
  { path: "/calendar", emoji: "🗓️", label: "تقویم" },
  { path: "/dates", emoji: "🎂", label: "مناسبت‌ها" },
  { path: "/notes", emoji: "📝", label: "یادداشت‌ها" },
  { path: "/templates", emoji: "✨", label: "فهرست الگوها" },
];

/* فقط برای سازگاری با فایل‌های قدیمی که ممکن است در ریپو باقی مانده باشند.
 * صفحهٔ اصلی و تنظیمات جدید از این کارت‌ها استفاده نمی‌کنند. */
export type HomeCardId = "tasks" | "money" | "shop" | "habits" | "income" | "completed" | "vehicles" | "serviceDue" | "dates" | "debts" | "notes" | "wishes" | "budget";

export const HOME_CARD_META: Record<HomeCardId, { label: string; emoji: string; path: NavPath }> = {
  tasks: { label: "کارهای باز", emoji: "✅", path: "/tasks" },
  money: { label: "هزینه این ماه", emoji: "💸", path: "/money" },
  shop: { label: "لیست خرید", emoji: "🛒", path: "/shop" },
  habits: { label: "عادت‌های امروز", emoji: "🔥", path: "/habits" },
  income: { label: "درآمد این ماه", emoji: "📈", path: "/money" },
  completed: { label: "انجام‌شده امروز", emoji: "☑️", path: "/tasks" },
  vehicles: { label: "خودروهای گاراژ", emoji: "🚗", path: "/area/garage" },
  serviceDue: { label: "سرویس‌های نزدیک", emoji: "🔧", path: "/area/garage" },
  dates: { label: "تاریخ‌های نزدیک", emoji: "📅", path: "/dates" },
  debts: { label: "بدهی و طلب", emoji: "🤝", path: "/money" },
  notes: { label: "یادداشت‌ها", emoji: "📝", path: "/notes" },
  wishes: { label: "آرزوهای خرید", emoji: "✨", path: "/shop" },
  budget: { label: "مانده بودجه", emoji: "🎯", path: "/money" },
};
export const ALL_HOME_CARDS = Object.keys(HOME_CARD_META) as HomeCardId[];
export const DEFAULT_HOME_CARDS: HomeCardId[] = ["tasks", "money", "shop", "dates"];

export function isNavPath(v: unknown): v is NavPath {
  return typeof v === "string" && (ALL_PATHS as string[]).includes(v);
}

export function isHomeOrArea(p: NavPath) {
  return p === "/" || (AREA_PATHS as string[]).includes(p);
}

function resolvePath(v: unknown): NavPath | undefined {
  if (typeof v !== "string") return undefined;
  const p = LEGACY_ROUTE_ALIASES[v] ?? v;
  return isNavPath(p) ? p : undefined;
}

export function sanitizeBottomNav(v: unknown): NavPath[] {
  const legacyDefault = ["/", "/tasks", "/kanban", "/cars", "/money"];
  if (Array.isArray(v) && v.length === legacyDefault.length && v.every((x, i) => x === legacyDefault[i])) return [...DEFAULT_BOTTOM_NAV];
  const arr = Array.isArray(v) ? v.map(resolvePath).filter((p): p is NavPath => !!p && isHomeOrArea(p)) : [];
  const uniq = Array.from(new Set(arr));
  const withoutHome = uniq.filter((p) => p !== "/");
  const out = ["/" as NavPath, ...withoutHome].slice(0, 6);
  return out.length >= 2 ? out : [...DEFAULT_BOTTOM_NAV];
}

/* فیلدهای قدیمی فقط برای خواندن پشتیبان‌های قبلی حفظ شده‌اند؛ در تنظیمات نمایش داده نمی‌شوند. */
export function sanitizeHomeShortcuts(v: unknown): ShortcutItem[] {
  if (!Array.isArray(v)) return [...DEFAULT_HOME_SHORTCUTS];
  const legacyDefault = ["/calendar", "/dates", "/notes", "/periodic", "/templates"];
  if (v.length === legacyDefault.length && v.every((x, i) => x && typeof x === "object" && (x as { path?: unknown }).path === legacyDefault[i])) return [...DEFAULT_HOME_SHORTCUTS];
  const out: ShortcutItem[] = [];
  const seen = new Set<string>();
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const p = resolvePath(o.path);
    if (!p || p === "/" || seen.has(p) || (AREA_PATHS as string[]).includes(p)) continue;
    seen.add(p);
    const meta = ROUTE_META[p];
    const oldAlias = typeof o.path === "string" && LEGACY_ROUTE_ALIASES[o.path] === p && o.label === "سرویس‌های دوره‌ای";
    out.push({ path: p, emoji: typeof o.emoji === "string" && o.emoji.trim() ? o.emoji.slice(0, 4) : meta.defaultEmoji, label: !oldAlias && typeof o.label === "string" && o.label.trim() ? o.label.trim().slice(0, 24) : meta.label });
  }
  return out.slice(0, 10);
}

export function sanitizeHomeCards(v: unknown): HomeCardId[] {
  const arr = Array.isArray(v) ? v.filter((x): x is HomeCardId => typeof x === "string" && (ALL_HOME_CARDS as string[]).includes(x)) : [];
  const uniq = Array.from(new Set(arr));
  return uniq.length ? uniq : [...DEFAULT_HOME_CARDS];
}

export function sanitizeAreaOrder(v: unknown): AreaId[] {
  const arr = Array.isArray(v) ? v.filter((x): x is AreaId => typeof x === "string" && DEFAULT_AREA_ORDER.includes(x as AreaId)) : [];
  return [...new Set([...arr, ...DEFAULT_AREA_ORDER])];
}
