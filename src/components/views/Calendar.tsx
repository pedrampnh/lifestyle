"use client";
import { useMemo, useState } from "react";
import { useData, type ImportantDate } from "@/lib/store";
import {
  JALALI_MONTHS,
  fa,
  formatJalali,
  isoToJalali,
  jalaliMonthLength,
  jalaliToISO,
  todayISO,
  weekdayIndex,
} from "@/lib/jalali";
import { isLicenseTitle } from "@/lib/date-rules";
import { Badge, Btn, Card, Icon, IconBtn, PageHeader, money } from "../ui";

const HEAD = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

type Marks = { t: number; d: number; b: number; h: number };

export default function Calendar() {
  const tasks = useData("tasks");
  const dates = useData("dates");
  const debts = useData("debts");
  const txns = useData("txns");
  const habits = useData("habits");
  const today = todayISO();

  const [cursor, setCursor] = useState(() => {
    const j = isoToJalali(today);
    return { y: j.jy, m: j.jm };
  });
  const [sel, setSel] = useState(today);

  const marks = useMemo(() => {
    const map = new Map<string, Marks>();
    const get = (iso: string) => {
      let v = map.get(iso);
      if (!v) {
        v = { t: 0, d: 0, b: 0, h: 0 };
        map.set(iso, v);
      }
      return v;
    };
    tasks.forEach((t) => {
      if (!t.done && t.due) get(t.due).t++;
    });
    dates.forEach((x) => {
      let iso = x.date;
      if (x.repeatYearly && !isLicenseTitle(x.title)) {
        const j = isoToJalali(x.date);
        iso = jalaliToISO(cursor.y, j.jm, Math.min(j.jd, jalaliMonthLength(cursor.y, j.jm)));
      }
      get(iso).d++;
    });
    debts.forEach((x) => {
      if (!x.settled && x.due) get(x.due).b++;
    });
    habits.forEach((h) => h.days.forEach((d) => get(d).h++));
    return map;
  }, [tasks, dates, debts, habits, cursor.y]);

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
    setCursor({ y, m });
    setSel(jalaliToISO(y, m, 1));
  };

  const goToday = () => {
    const j = isoToJalali(today);
    setCursor({ y: j.jy, m: j.jm });
    setSel(today);
  };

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
  const dayDates = dates.filter((x) => {
    if (x.repeatYearly && !isLicenseTitle(x.title)) {
      const j = isoToJalali(x.date);
      return jalaliToISO(cursor.y, j.jm, Math.min(j.jd, jalaliMonthLength(cursor.y, j.jm))) === sel;
    }
    return x.date === sel;
  });
  const dayDebts = debts.filter((x) => !x.settled && x.due === sel);
  const dayTxns = txns.filter((x) => x.date === sel);
  const dayHabits = habits.filter((h) => h.days.includes(sel));
  const daySpend = dayTxns.filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0);
  const emptyDay = !dayTasks.length && !dayDates.length && !dayDebts.length && !dayTxns.length && !dayHabits.length;
  const monthLabel = `${JALALI_MONTHS[cursor.m - 1]} ${fa(cursor.y)}`;

  return (
    <div>
      <PageHeader
        title="تقویم"
        sub="کارها، سررسیدها، قرض‌ها و عادت‌ها روی یک تقویم شمسی"
        action={
          <Btn v="soft" s="sm" onClick={goToday}>
            امروز
          </Btn>
        }
      />

      <Card className="!p-3 md:!p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <IconBtn name="chevron" label="ماه قبل" onClick={() => shift(-1)} />
          <div className="text-center">
            <div className="font-extrabold md:text-lg">{monthLabel}</div>
            <div className="text-[11px] text-muted">{fa(len)} روز · هفته از شنبه</div>
          </div>
          <IconBtn name="chevron" label="ماه بعد" className="rotate-180" onClick={() => shift(1)} />
        </div>

        <div className="grid grid-cols-7 gap-1">
          {HEAD.map((h, i) => (
            <div key={h} className={`pb-1 text-center text-[10.5px] font-bold ${i === 6 ? "text-red-500/80" : "text-muted"}`}>
              {h}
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
                onClick={() => setSel(iso)}
                aria-label={formatJalali(iso, { weekday: true })}
                aria-pressed={isSel}
                className={`flex h-11 flex-col items-center justify-center rounded-xl border text-[13px] transition sm:h-13 ${
                  isSel
                    ? "border-brand bg-brand-soft font-bold text-brand"
                    : isToday
                      ? "border-brand/50 bg-brand/10 font-bold"
                      : "border-transparent hover:bg-surface2"
                }`}
              >
                <span className={isFri && !isSel ? "text-red-500" : ""}>{fa(day)}</span>
                <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                  {m?.t ? <i className="h-1.5 w-1.5 rounded-full bg-brand" /> : null}
                  {m?.d ? <i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> : null}
                  {m?.b ? <i className="h-1.5 w-1.5 rounded-full bg-red-500" /> : null}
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
        </div>
      </Card>

      <div className="mt-4">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <Icon name="calendar" className="h-4 w-4 text-brand" />
          {formatJalali(sel, { weekday: true })}
        </h2>

        {emptyDay ? (
          <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
            روز خلوتی است 🌿 چیزی برای این روز ثبت نشده.
          </div>
        ) : (
          <div className="space-y-2">
            {dayTasks.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-[11px] font-bold text-brand">کارها</div>
                <div className="space-y-1.5">
                  {dayTasks.map((t) => (
                    <a key={t.id} href="#/tasks" className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${t.done ? "bg-emerald-500" : "bg-brand"}`} />
                      <span className={`min-w-0 flex-1 truncate ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                      {t.time && (
                        <span className="text-[11px] text-muted" dir="ltr">
                          {fa(t.time)}
                        </span>
                      )}
                    </a>
                  ))}
                </div>
              </Card>
            )}

            {dayDates.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-[11px] font-bold text-amber-500">سررسیدها</div>
                <div className="space-y-1.5">
                  {dayDates.map((x: ImportantDate) => (
                    <a key={x.id} href="#/dates" className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{x.title}</span>
                      {x.amount ? <Badge tone="amber">{money(x.amount)} تومان</Badge> : null}
                    </a>
                  ))}
                </div>
              </Card>
            )}

            {dayDebts.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-[11px] font-bold text-red-500">قرض و بدهی</div>
                <div className="space-y-1.5">
                  {dayDebts.map((x) => (
                    <a key={x.id} href="#/money" className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        {x.direction === "owe" ? "پرداخت به" : "دریافت از"} {x.person}
                      </span>
                      <Badge tone="red">{money(x.amount)} تومان</Badge>
                    </a>
                  ))}
                </div>
              </Card>
            )}

            {dayHabits.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 text-[11px] font-bold text-emerald-500">عادت‌های انجام‌شده</div>
                <div className="flex flex-wrap gap-1.5">
                  {dayHabits.map((h) => (
                    <a key={h.id} href="#/habits" className="rounded-lg bg-surface2 px-2.5 py-1.5 text-sm">
                      {h.emoji} {h.title}
                    </a>
                  ))}
                </div>
              </Card>
            )}

            {dayTxns.length > 0 && (
              <Card className="!p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-muted">تراکنش‌های مالی</span>
                  {daySpend > 0 && <span className="text-[11px] text-red-500">خروجی: {money(daySpend)} تومان</span>}
                </div>
                <div className="space-y-1.5">
                  {dayTxns.map((x) => (
                    <a key={x.id} href="#/money" className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{x.note || x.category}</span>
                      <span className={x.type === "expense" ? "text-red-500" : "text-emerald-600"}>
                        {x.type === "expense" ? "−" : "+"} {money(x.amount)}
                      </span>
                    </a>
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
