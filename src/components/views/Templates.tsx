"use client";
import { AREAS } from "@/lib/areas";
import { navigate } from "@/lib/nav";
import { fa } from "@/lib/jalali";
import { Btn, Icon, PageHeader } from "../ui";

/** فهرست الگوها: همهٔ الگوها متعلق به یکی از ۸ بخش‌اند، نه یک دستهٔ نامرتبط */
export default function Templates() {
  return (
    <div className="space-y-4">
      <PageHeader title="فهرست الگوها (ویژهٔ توسعه‌دهنده)" sub="این صفحه فقط برای توسعه‌دهنده است و در منوی برنامه دیده نمی‌شود." />
      <div className="grid gap-3 sm:grid-cols-2">
        {AREAS.map((a) => (
          <section key={a.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${a.gradient} text-2xl text-white`}>{a.emoji}</div>
              <div className="min-w-0 flex-1">
                <h2 className="font-extrabold">{a.label}</h2>
                <p className="mt-0.5 text-xs leading-6 text-muted">{a.tagline}</p>
                <p className="mt-1 text-[11px] text-brand">{fa(a.templates.length)} الگوی آماده (فقط توسعه‌دهنده)</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="truncate text-[11px] text-muted">{a.templates.slice(0, 2).map((t) => t.title).join("، ")}</span>
              <Btn s="sm" v="soft" onClick={() => navigate(a.path, { templates: "open" })}>
                مشاهده <Icon name="chevron" className="h-3.5 w-3.5 rotate-180" />
              </Btn>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
