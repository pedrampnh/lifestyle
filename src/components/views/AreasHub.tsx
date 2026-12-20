"use client";
import { useStore, dateDaysLeft } from "@/lib/store";
import { computeAlerts } from "@/lib/alerts";
import { AREAS, areaOfItem, type AreaId } from "@/lib/areas";
import { fa, formatJalali, todayISO } from "@/lib/jalali";
import { Icon } from "../ui";

/* صفحهٔ اصلی فقط بخش‌های زندگی و هشدارهایشان را دارد. */
export default function AreasHub() {
  const data = useStore((s) => s);
  const today = todayISO();
  const ov = data.settings.areaOverrides;
  const alerts = computeAlerts(data, today);
  const orderedAreas = data.settings.areaOrder.map((id) => AREAS.find((a) => a.id === id)).filter((a): a is (typeof AREAS)[number] => !!a);

  const statsOf = (id: AreaId) => {
    const is = (c: Parameters<typeof areaOfItem>[0], item: { id: string; category?: string; vehicleId?: string | null }) => areaOfItem(c, item, ov) === id;
    const openTasks = data.tasks.filter((t) => !t.done && is("tasks", t)).length;
    const soon = data.dates.filter((d) => is("dates", d) && dateDaysLeft(d, today).days >= 0 && dateDaysLeft(d, today).days <= 30).length;
    const total = data.tasks.filter((t) => is("tasks", t)).length + data.dates.filter((d) => is("dates", d) && !d.documentId).length + data.periodic.filter((p) => is("periodic", p)).length + data.habits.filter((h) => is("habits", h)).length + data.shop.filter((s) => is("shop", s)).length + data.notes.filter((n) => is("notes", n)).length + data.txns.filter((t) => is("txns", t)).length + data.vehicles.filter((v) => is("vehicles", v)).length + data.homeItems.filter((h) => is("homeItems", h)).length + data.bankCards.filter((c) => is("bankCards", c)).length + data.personalDocuments.filter((d) => is("personalDocuments", d)).length;
    return { openTasks, soon, total };
  };

  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs text-muted">{formatJalali(today, { weekday: true })}</p>
        <h1 className="mt-1 text-2xl font-extrabold">زندگی‌یار</h1>
        <p className="mt-1 text-sm text-muted">همه‌چیز زندگی‌ات در هشت بخش مرتب شده است. یکی را انتخاب کن.</p>
      </section>

      {alerts.length > 0 && (
        <section className="space-y-2 rounded-3xl border border-red-500/20 bg-red-500/5 p-4">
          <div className="text-sm font-bold text-red-600 dark:text-red-400">🔔 {fa(alerts.length)} مورد نیازمند توجه</div>
          {alerts.slice(0, 4).map((a) => (
            <a key={a.id} href={`#${a.route}`} className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-sm transition hover:bg-surface2">
              <span className="text-lg">{a.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{a.title}</span>
                <span className="block truncate text-[11px] text-muted">{a.detail}</span>
              </span>
              <Icon name="back" className="h-4 w-4 text-muted" />
            </a>
          ))}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2" aria-label="بخش‌های زندگی">
        {orderedAreas.map((a) => {
          const s = statsOf(a.id);
          return (
            <a key={a.id} href={`#${a.path}`} className={`group relative overflow-hidden rounded-3xl bg-gradient-to-br ${a.gradient} p-5 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]`}>
              <div className="absolute -left-6 -top-6 text-[92px] opacity-15 transition group-hover:scale-110">{a.emoji}</div>
              <div className="relative flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/20 text-2xl">{a.emoji}</div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-extrabold">{a.label}</h2>
                  <p className="mt-0.5 text-xs leading-5 opacity-90">{a.tagline}</p>
                </div>
              </div>
              <div className="relative mt-4 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full bg-white/20 px-2.5 py-1">{fa(s.total)} مورد</span>
                <span className="rounded-full bg-white/20 px-2.5 py-1">{fa(s.openTasks)} کار باز</span>
                {s.soon > 0 && <span className="rounded-full bg-white px-2.5 py-1 font-bold text-slate-800">{fa(s.soon)} یادآور نزدیک</span>}
              </div>
            </a>
          );
        })}
      </section>
    </div>
  );
}
