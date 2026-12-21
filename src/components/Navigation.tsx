"use client";
import { useState } from "react";
import { findArea } from "@/lib/areas";
import { navigate } from "@/lib/nav";
import { useSaveStatus } from "@/lib/store";
import { ROUTE_META, TOOL_PATHS, type NavPath } from "@/lib/config";
import { Icon } from "./ui";

function NavLink({ path, current, onClick }: { path: NavPath; current: string; onClick?: () => void }) {
  const meta = ROUTE_META[path];
  const active = path === current;
  return (
    <a
      href={`#${path}`}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={meta.label}
      aria-label={meta.label}
      className="side-link"
    >
      <Icon name={meta.icon} className="size-[21px]" />
      <span>{meta.label}</span>
    </a>
  );
}

export function Navigation({ current, onNavigate, areaOrder, onExpand }: { current: string; onNavigate?: () => void; areaOrder: string[]; onExpand?: () => void }) {
  const inArea = current.startsWith("/area/");
  const [expanded, setExpanded] = useState(inArea);
  const status = useSaveStatus();
  const link = (path: NavPath) => <NavLink key={path} path={path} current={current} onClick={onNavigate} />;
  return (
    <div className="side-links">
      {link("/")}
      <button type="button" className="side-link" title="بخش‌های زندگی" aria-label="بخش‌های زندگی" aria-expanded={expanded && !onExpand}
        data-current={inArea && (!expanded || !!onExpand)} onClick={() => { if (onExpand) onExpand(); setExpanded(onExpand ? true : !expanded); }}>
        <Icon name="grid" className="size-[21px]" />
        <span>بخش‌های زندگی</span>
        <Icon name="chevron" className={`side-caret mr-auto size-4 transition-transform ${expanded ? "rotate-90" : "-rotate-90"}`} />
      </button>
      {expanded && !onExpand && <div className="side-areas anim-fade">
        {areaOrder.map(findArea).map(a => a && link(a.path))}
      </div>}
      <div className="side-title"><span>ابزارها</span></div>
      {TOOL_PATHS.map(link)}
      <div className="side-foot">
        <button type="button" className="side-link" aria-label="پشتیبان‌گیری" title="پشتیبان‌گیری" onClick={() => {
          onNavigate?.();
          if (current === "/settings") document.getElementById("backup")?.scrollIntoView();
          else navigate("/settings", { section: "backup" });
        }}><Icon name="cloud" className="size-[21px]" /><span>پشتیبان‌گیری</span></button>
        {link("/settings")}
      </div>
      <div className="local-status" aria-live="polite">
        <Icon name="shield" className="size-[18px]" />
        <span>{status === "saving" ? "در حال ذخیره…" : status === "saved" || status === "local" ? "ذخیره روی این دستگاه" : "ذخیره نیاز به بررسی دارد"}</span>
      </div>
    </div>
  );
}
