"use client";
import { useMemo, useState } from "react";
import { repeatsYearly, useData, type ImportantDate } from "@/lib/store";
import {
  JALALI_MONTHS,
  anniversary,
  fa,
  formatJalali,
  isoToJalali,
  jalaliMonthLength,
  jalaliToISO,
  todayISO,
  weekdayIndex,
} from "@/lib/jalali";
import { useEditor } from "../editor-context";
import { maintenanceCalendar } from "@/lib/alerts";
import { Badge, Btn, Card, Icon, IconBtn, PageHeader, money } from "../ui";

const HEAD = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

type Marks = { t: number; d: number; b: number; h: number; money: number };
const dateInYear = (d: ImportantDate, year: number) => repeatsYearly(d) ? anniversary(d.date, year) : d.date;

export default function Calendar() {
  const open = useEditor();
  const tasks = useData("tasks");
  const dates = useData("dates");
  const debts = useData("debts");
  const txns = useData("txns");
  const habits = useData("habits");
  const vehicles = useData("vehicles");
  const periodic = useData("periodic");
  const homeItems = useData("homeItems");
  const today = todayISO();
  const serviceDates = useMemo(() => maintenanceCalendar({ vehicles, periodic, homeItems }, today), [vehicles, periodic, homeItems, today]);

  const [picked, setPicked] = useState<string>();
  const sel = picked ?? today;
  const { jy, jm } = isoToJalali(sel);
  const cursor = { y: jy, m: jm };

  const marks = useMemo(() => {
    const map = new Map<string, Marks>();
    const get = (iso: string) => {
      let v = map.get(iso);
      if (!v) {
        v = { t: 0, d: 0, b: 0, h: 0, money: 0 };
        map.set(iso, v);
      }
      return v;
    };
    tasks.forEach((t) => {
      if (t.due) get(t.due).t++;
    });
    dates.forEach((x) => {
      const iso = dateInYear(x, cursor.y);
      if (iso) get(iso).d++;
    });
    txns.forEach(t => get(t.date).money++);
    serviceDates.forEach(s => get(s.date).d++);
    debts.forEach((x) => {
      if (!x.settled && x.due) get(x.due).b++;
    });
    habits.forEach((h) => h.days.forEach((d) => get(d).h++));
    return map;
  }, [tasks, dates, debts, habits, txns, serviceDates, cursor.y]);

  const shift = (n: number) => {
    let m = cursor.m + n;
    let y = cursor.y;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    setPicked(jalaliToISO(y, m, 1));
  };

  const goToday = () => setPicked(undefined);

  const first = jalaliToISO(cursor.y, cursor.m, 1);
  const lead = (weekdayIndex(first) + 1) % 7;
  const len = jalaliMonthLength(cursor.y, cursor.m);
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: len }, (_, i) => jalaliToISO(cursor.y, cursor.m, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  // محتوای روز انتخاب‌شده
  const dayTasks = tasks.filter((t) => t.due === sel);
  const dayDates = dates.filter(d => dateInYear(d, cursor.y) === sel);
  const dayServices = serviceDates.filter(s => s.date === sel);
  const dayDebts = debts.filter((x) => !x.settled && x.due === sel);
  const dayTxns = txns.filter((x) => x.date === sel);
  const dayHabits = habits.filter((h) => h.days.includes(sel));
  const daySpend = dayTxns.filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0);
  const emptyDay = !marks.has(sel);
  const monthLabel = `${JALALI_MONTHS[cursor.m - 1]} ${fa(cursor.y)}`;

  return (
    <div>
      <PageHeader
        title="تقویم"
        sub="برنامه و سررسیدهای هر روز را ببین."
        action={
          <Btn v="soft" s="sm" onClick={goToday}>
            امروز
          </Btn>
        }
      />

      <Card className="!p-3 md:!p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <IconBtn name="chevron" label="ماه قبل" className="rotate-180" onClick={() => shift(-1)} />
          <div className="text-center">
            <div className="font-extrabold md:text-lg">{monthLabel}</div>
            <div className="text-[11px] text-muted">{fa(len)} روز · هفته از شنبه</div>
          </div>
          <IconBtn name="chevron" label="ماه بعد" onClick={() => shift(1)} />
        </div>

        <div className="grid grid-cols-7 gap-1">
          {HEAD.map((h, i) => (
            <div key={h} className={`pb-1 text-center text-xs font-bold ${i === 6 ? "text-red-700 dark:text-red-300" : "text-muted"}`}>
              <span className="hidden sm:inline">{h}</span>
              <abbr title={h} className="no-underline sm:hidden">{h[0]}</abbr>
            </div>
          ))}

          {cells.map((iso, i) => {
            if (!iso) return <div key={`e${i}`} className="h-11 sm:h-13" />;
            const day = isoToJalali(iso).jd;   // روز شمسی (ISO میلادی است)
            const m = marks.get(iso);
            const isToday = iso === today;
            const isSel = iso === sel;
            const isFri = weekdayIndex(iso) === 5;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setPicked(iso === today ? undefined : iso)}
                aria-current={isToday ? "date" : undefined}
                aria-label={formatJalali(iso, { weekday: true }) + (m ? `، ${fa(m.t + m.d + m.b + m.h + m.money)} مورد` : "")}
                aria-pressed={isSel}
                className={`flex h-11 flex-col items-center justify-center rounded-xl border text-[13px] transition sm:h-13 ${
                  isSel
                    ? "border-brand bg-brand-soft font-bold text-brand"
                    : isToday
                      ? "border-brand/50 bg-brand/10 font-bold"
                      : "border-transparent hover:bg-surface2"
                }`}
              >
                <span className={isFri && !isSel ? "text-red-700 dark:text-red-300" : ""}>{fa(day)}</span>
                <span className="mt-0.5 flex h-1.5 items-center gap-0.5 max-[390px]:[&>i]:size-1">
                  {m?.t ? <i className="h-1.5 w-1.5 rounded-full bg-brand" /> : null}
                  {m?.d ? <i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> : null}
                  {m?.b ? <i className="h-1.5 w-1.5 rounded-full bg-red-500" /> : null}
                  {m?.money ? <i className="size-1.5 rounded-full bg-sky-600" /> : null}
                  {m?.h ? <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : null}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-2.5 text-[10.5px] text-muted">
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-brand" /> کار</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> سررسید</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-red-500" /> قرض/بدهی</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> عادت انجام‌شده</span>
          <span className="flex items-center gap-1"><i className="size-1.5 rounded-full bg-sky-600" /> تراکنش</span>
        </div>
      </Card>

      <div className="mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold" aria-live="polite">
          <Icon name="calendar" className="h-4 w-4 text-brand" />
          {formatJalali(sel, { weekday: true })}
        </h2>
        <Btn s="sm" onClick={() => open({ type: "tasks", date: sel })}><Icon name="plus" className="size-4" /> افزودن کار</Btn>
        </div>

        {emptyDay ? (
          <div className="px-4 py-8 text-center text-sm text-muted">
            برای این روز چیزی ثبت نکرده‌ای.
          </div>
        ) : (
          <div className="space-y-2">
            {dayTasks.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-[11px] font-bold text-brand">کارها</div>
                <div className="space-y-1.5">
                  {dayTasks.map((t) => (
                    <button key={t.id} type="button" onClick={() => open({ type: "tasks", id: t.id })} className="w-full text-right flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${t.done ? "bg-emerald-500" : "bg-brand"}`} />
                      <span className={`min-w-0 flex-1 truncate ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                      {t.time && (
                        <span className="text-[11px] text-muted" dir="ltr">
                          {fa(t.time)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {(dayDates.length > 0 || dayServices.length > 0) && (
              <Card className="!p-3">
                <div className="mb-2 text-xs font-bold text-amber-700 dark:text-amber-300">سررسیدها</div>
                <div className="space-y-1.5">
                  {dayServices.map(event => (
                    <button type="button" key={event.id} onClick={() => open(event.target)} className="flex w-full items-center gap-2 rounded-lg bg-surface2 px-3 py-3 text-right text-sm">
                      <Icon name="repeat" className="size-4" /> {event.title}
                    </button>
                  ))}
                  {dayDates.map((x: ImportantDate) => (
                    <button key={x.id} type="button" onClick={() => open({ type: "dates", id: x.id })} className="w-full text-right flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{x.title}</span>
                      {x.amount ? <Badge tone="amber">{money(x.amount)} تومان</Badge> : null}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {dayDebts.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-xs font-bold text-red-700 dark:text-red-300">قرض و بدهی</div>
                <div className="space-y-1.5">
                  {dayDebts.map((x) => (
                    <button key={x.id} type="button" onClick={() => open({ type: "debts", id: x.id })} className="w-full text-right flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        {x.direction === "owe" ? "پرداخت به" : "دریافت از"} {x.person}
                      </span>
                      <Badge tone="red">{money(x.amount)} تومان</Badge>
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {dayHabits.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">عادت‌های انجام‌شده</div>
                <div className="flex flex-wrap gap-1.5">
                  {dayHabits.map((h) => (
                    <button key={h.id} type="button" onClick={() => open({ type: "habits", id: h.id })} className="rounded-lg bg-surface2 px-2.5 py-1.5 text-sm">
                      {h.emoji} {h.title}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {dayTxns.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-muted">تراکنش‌های مالی</span>
                  {daySpend > 0 && <span className="text-xs text-red-700 dark:text-red-300">خروجی: {money(daySpend)} تومان</span>}
                </div>
                <div className="space-y-1.5">
                  {dayTxns.map((x) => (
                    <button key={x.id} type="button" onClick={() => open({ type: "txns", id: x.id })} className="w-full text-right flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{x.note || x.category}</span>
                      <span className={x.type === "expense" ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"}>
                        {x.type === "expense" ? "−" : "+"} {money(x.amount)}
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
