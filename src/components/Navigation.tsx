"use client";
import type { ReactNode } from "react";
import { AREAS } from "@/lib/areas";
import { ROUTE_META, TOOL_PATHS, type NavPath } from "@/lib/config";
import { Icon } from "./ui";

function NavLink({ path, current, onClick, badge }: { path: NavPath; current: string; onClick?: () => void; badge?: ReactNode }) {
  const meta = ROUTE_META[path];
  const active = path === current;
  return (
    <a
      href={`#${path}`}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl border-r-2 px-3 py-2 text-sm font-medium transition ${active ? "border-brand bg-brand-soft text-brand" : "border-transparent text-muted hover:bg-surface2 hover:text-ink"}`}
    >
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${active ? "bg-brand text-brand-ink" : "bg-surface2"}`}>
        <Icon name={meta.icon} className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1 truncate">{meta.label}</span>
      {badge}
    </a>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <div className="px-3 pb-1 pt-2 text-[10.5px] font-bold tracking-wide text-muted">{title}</div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

export function Navigation({ current, onNavigate, alertCount = 0, areaOrder }: { current: string; onNavigate?: () => void; alertCount?: number; areaOrder: string[] }) {
  const orderedAreas = areaOrder.map((id) => AREAS.find((a) => a.id === id)).filter((a): a is (typeof AREAS)[number] => !!a);
  return (
    <>
      <Group title="شروع">
        <NavLink path="/" current={current} onClick={onNavigate} badge={alertCount > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">{alertCount.toLocaleString("fa-IR")}</span>} />
      </Group>
      <Group title="بخش‌های زندگی">
        {orderedAreas.map((a) => <NavLink key={a.id} path={a.path} current={current} onClick={onNavigate} />)}
      </Group>
      <Group title="ابزارهای مشترک">
        {TOOL_PATHS.map((p) => <NavLink key={p} path={p} current={current} onClick={onNavigate} />)}
      </Group>
      <Group title="برنامه">
        <NavLink path="/settings" current={current} onClick={onNavigate} />
      </Group>
    </>
  );
}
