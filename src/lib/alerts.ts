import { dateDaysLeft, periodicInfo, type Data } from "./store";
import { areaOfItem } from "./areas";
import { diffDays, fa, relativeDays, todayISO } from "./jalali";
import { vehicleTitle } from "./vehicles";

export type AlertItem = {
  id: string;
  tone: "red" | "amber";
  emoji: string;
  title: string;
  detail: string;
  route: string;
  rank: number;
};

export function computeAlerts(d: Data, today = todayISO()): AlertItem[] {
  const out: AlertItem[] = [];
  d.tasks
    .filter((t) => !t.done && t.due && t.due <= today)
    .forEach((t) => {
      const late = t.due! < today;
      out.push({ id: "t" + t.id, tone: late ? "red" : "amber", emoji: late ? "⏰" : "📌", title: t.title, detail: late ? `کار عقب‌افتاده (${relativeDays(t.due!, today)})` : `امروز${t.time ? ` ساعت ${fa(t.time)}` : ""}`, route: "/tasks", rank: late ? 1 : 3 });
    });
  d.periodic.forEach((p) => {
    const v = d.vehicles.find((x) => x.id === p.vehicleId);
    if (p.vehicleId && !v) return;
    const info = periodicInfo(p, v, today);
    if (info.status !== "overdue" && info.status !== "soon") return;
    const parts: string[] = [];
    if (info.daysLeft !== undefined && (info.daysLeft < 0 || info.status === "soon")) parts.push(info.daysLeft < 0 ? `${fa(-info.daysLeft)} روز از موعد گذشته` : `${fa(info.daysLeft)} روز مانده`);
    if (info.kmLeft !== undefined && (info.kmLeft < 0 || info.status === "soon")) parts.push(info.kmLeft < 0 ? `${fa(Math.round(-info.kmLeft).toLocaleString("en-US"))} km گذشته` : `${fa(Math.round(info.kmLeft).toLocaleString("en-US"))} km مانده`);
    out.push({
      id: "p" + p.id,
      tone: info.status === "overdue" ? "red" : "amber",
      emoji: p.emoji || "🔧",
      title: `${p.title}${v ? ` · ${vehicleTitle(v)}` : ""}`,
      detail: parts.join(" · ") || "نزدیک موعد",
      route: v ? "/area/garage" : `/area/${areaOfItem("periodic", p, d.settings.areaOverrides)}`,
      rank: info.status === "overdue" ? 0 : 4,
    });
  });
  d.dates.forEach((x) => {
    const { days } = dateDaysLeft(x, today);
    const windowDays = x.cardId ? 60 : 30;
    if (days > windowDays) return;
    out.push({
      id: "d" + x.id,
      tone: days <= 14 ? "red" : "amber",
      emoji: x.documentId ? "🗂️" : x.cardId ? "💳" : "📅",
      title: x.title,
      detail: days < 0 ? `منقضی شده (${relativeDays(x.date, today)})` : days === 0 ? "امروز سررسید است" : `${fa(days)} روز تا سررسید`,
      route: x.documentId
        ? "/area/personal"
        : x.cardId
          ? "/area/finance"
          : x.vehicleId
            ? "/area/garage"
            : ["insurance", "inspection", "bill", "installment"].includes(x.category)
              ? `/area/${areaOfItem("dates", x, d.settings.areaOverrides)}`
              : "/dates",
      rank: days < 0 ? 0 : days <= 7 ? 2 : 5,
    });
  });
  d.debts
    .filter((x) => !x.settled && x.due && diffDays(x.due, today) <= 7)
    .forEach((x) => {
      const days = diffDays(x.due!, today);
      out.push({ id: "b" + x.id, tone: days < 0 ? "red" : "amber", emoji: x.direction === "owe" ? "📤" : "📥", title: `${x.direction === "owe" ? "پرداخت به" : "دریافت از"} ${x.person}`, detail: days < 0 ? `${fa(-days)} روز تأخیر` : days === 0 ? "امروز" : `${fa(days)} روز مانده`, route: "/money", rank: days < 0 ? 1 : 4 });
    });
  return out.sort((a, b) => a.rank - b.rank);
}
