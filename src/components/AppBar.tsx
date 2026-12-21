import { assetUrl } from "@/lib/pwa";
import { goBack, navigate } from "@/lib/nav";
import { fa } from "@/lib/jalali";
import { ROUTE_META, type NavPath } from "@/lib/config";
import { setSettings } from "@/lib/store";
import { useEditor } from "./editor-context";
import { Icon } from "./ui";

export function Brand() {
  return <a href="#/" className="brand" aria-label="زندگی‌یار، خانه">
    <img src={assetUrl("icons/icon-192.png")} width="40" height="40" alt="" />
    <span>زندگی‌یار</span>
  </a>;
}

export function search() {
  if (location.hash === "#/search") document.querySelector<HTMLInputElement>("#global-search")?.focus();
  else navigate("/search");
}

type BarProps = { path: NavPath; alertCount: number; dark: boolean; menu: boolean; openMenu: () => void };

export function AppBar({ path, alertCount, dark, menu, openMenu }: BarProps) {
  const open = useEditor();
  const themeAction = dark ? "حالت روشن" : "حالت تیره";
  return (
    <header className="appbar safe-t">
      <div className="mobile-context">
        <button className="icon-action" type="button" aria-label="باز کردن منو" aria-expanded={menu} aria-controls={menu ? "app-drawer" : undefined} onClick={openMenu}>
          <Icon name="menu" className="size-6" />
        </button>
        {path === "/" ? <Brand /> : <h1 className="truncate text-base font-extrabold">{ROUTE_META[path].label}</h1>}
      </div>
      <button type="button" className="global-search" aria-label="جستجو در زندگی‌یار" aria-keyshortcuts="Control+k Meta+k" onClick={search}>
        <Icon name="search" className="size-[21px]" />
        <span>جستجو در زندگی‌یار…</span>
        <kbd dir="ltr">Ctrl K</kbd>
      </button>
      <div className="bar-actions">
        <button type="button" className="icon-action theme-toggle" title={themeAction} aria-label={themeAction} onClick={() => setSettings({ theme: dark ? "light" : "dark" })}>
          <Icon name={dark ? "sun" : "moon"} className="size-[21px]" />
        </button>
        <button type="button" className="icon-action alerts-button" title="یادآورها" aria-label={`یادآورها، ${fa(alertCount)} مورد`} onClick={() => open({ type: "alerts" })}>
          <Icon name="bell" className="size-[21px]" />
          {alertCount > 0 && <span>{fa(alertCount)}</span>}
        </button>
        <button type="button" className="quick-add" aria-label="افزودن سریع" onClick={() => open({ type: "quick" })}>
          <Icon name="plus" className="size-[22px]" /><span>افزودن سریع</span>
        </button>
        {path !== "/" && <button type="button" className="icon-action mobile-back" aria-label="بازگشت به صفحهٔ قبل" onClick={goBack}>
          <Icon name="back" className="size-[22px]" />
        </button>}
      </div>
    </header>
  );
}