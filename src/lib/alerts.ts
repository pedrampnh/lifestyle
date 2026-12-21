import { dateDaysLeft, periodicInfo, type CollKey, type Data } from "./store";
import { addDays, diffDays, fa, relativeDays, todayISO } from "./jalali";
import { vehicleTitle } from "./vehicles";

export type AlertItem = {
  id: string;
  tone: "red" | "amber";
  date?: string;
  target: { type: CollKey; id: string };
  title: string;
  detail: string;
  rank: number;
};

type Deadline = Pick<AlertItem, "id" | "title" | "target"> & { date: string };

function homeDeadlines(items: Data["homeItems"]) {
  const result: (Deadline & { warranty: boolean })[] = [];
  for (const item of items) {
    const target = { type: "homeItems" as const, id: item.id };
    if (item.lastServiceDate && item.serviceEveryDays) {
      result.push({ id: "service:" + item.id, target, title: `سرویس ${item.name}`, date: addDays(item.lastServiceDate, item.serviceEveryDays), warranty: false });
    }
    if (item.warrantyUntil) {
      result.push({ id: "warranty:" + item.id, target, title: `پایان گارانتی ${item.name}`, date: item.warrantyUntil, warranty: true });
    }
  }
  return result;
}

function scheduledServices(data: Pick<Data, "periodic" | "vehicles">, today: string) {
  const vehicles = new Map(data.vehicles.map(v => [v.id, v]));
  return data.periodic.flatMap(p => {
    const v = p.vehicleId ? vehicles.get(p.vehicleId) : undefined;
    if (p.vehicleId && !v) return [];
    const info = periodicInfo(p, v, today);
    return [{ id: "p" + p.id, target: { type: "periodic" as const, id: p.id }, title: v ? `${p.title} · ${vehicleTitle(v)}` : p.title, info }];
  });
}

export function maintenanceCalendar(data: Pick<Data, "homeItems" | "periodic" | "vehicles">, today: string): Deadline[] {
  const result: Deadline[] = homeDeadlines(data.homeItems);
  for (const { info, ...service } of scheduledServices(data, today)) {
    if (info.dueDate) result.push({ ...service, date: info.dueDate });
  }
  return result;
}

// The store replaces its snapshot on each mutation. Share one calculation
// across the toolbar, notification checker, home agenda and reminder dialog.
let cache: { data: Data; day: string; alerts: AlertItem[] } | undefined;
export function computeAlerts(d: Data, today = todayISO()): AlertItem[] {
  if (cache?.data === d && cache.day === today) return cache.alerts;
  const out: AlertItem[] = [];
  d.tasks
    .filter((t) => !t.done && t.due && t.due <= today)
    .forEach((t) => {
      const late = t.due! < today;
      out.push({
        id: "t" + t.id, target: { type: "tasks", id: t.id }, tone: late ? "red" : "amber", title: t.title,
        date: t.due, rank: late ? 1 : 3,
        detail: late ? `کار عقب‌افتاده (${relativeDays(t.due!, today)})` : `امروز${t.time ? ` ساعت ${fa(t.time)}` : ""}`,
      });
    });
  scheduledServices(d, today).forEach(({ info, ...service }) => {
    if (info.status !== "overdue" && info.status !== "soon") return;
    const parts: string[] = [];
    if (info.dueDate) parts.push(relativeDays(info.dueDate, today));
    if (info.kmLeft !== undefined) parts.push(`${Math.abs(info.kmLeft).toLocaleString("fa-IR")} کیلومتر ${info.kmLeft < 0 ? "گذشته" : "مانده"}`);
    out.push({
      ...service,
      date: info.dueDate,
      tone: info.status === "overdue" ? "red" : "amber",
      detail: parts.join(" · ") || "نزدیک موعد",
      rank: info.status === "overdue" ? 0 : 4,
    });
  });
  d.dates.forEach((x) => {
    const { date, days } = dateDaysLeft(x, today);
    const windowDays = x.cardId ? 60 : 30;
    if (days > windowDays) return;
    out.push({
      id: "d" + x.id,
      target: { type: "dates", id: x.id },
      tone: days <= 14 ? "red" : "amber",
      date,
      title: x.title,
      detail: days < 0 ? `منقضی شده (${relativeDays(x.date, today)})` : days === 0 ? "امروز سررسید است" : `${fa(days)} روز تا سررسید`,
      rank: days < 0 ? 0 : days <= 7 ? 2 : 5,
    });
  });
  d.debts
    .filter((x) => !x.settled && x.due && diffDays(x.due, today) <= 7)
    .forEach((x) => {
      const days = diffDays(x.due!, today);
      out.push({
        id: "b" + x.id, target: { type: "debts", id: x.id }, date: x.due, tone: days < 0 ? "red" : "amber",
        title: `${x.direction === "owe" ? "پرداخت به" : "دریافت از"} ${x.person}`,
        detail: days < 0 ? `${fa(-days)} روز تأخیر` : days === 0 ? "امروز" : `${fa(days)} روز مانده`, rank: days < 0 ? 1 : 4,
      });
    });
  for (const { warranty, ...item } of homeDeadlines(d.homeItems)) {
    const days = diffDays(item.date, today);
    if (warranty ? days < 0 || days > 60 : days > 14) continue;
    out.push({ ...item, tone: days < 0 ? "red" : "amber", detail: relativeDays(item.date, today), rank: days < 0 ? 1 : warranty ? 5 : 4 });
  }
  out.sort((a, b) => a.rank - b.rank || (a.date ?? "").localeCompare(b.date ?? ""));
  cache = { data: d, day: today, alerts: out };
  return out;
}
