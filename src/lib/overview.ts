import { AREAS, areaOfItem, type AreaCollection, type AreaId } from "./areas";
import { dateDaysLeft, type Data } from "./store";
import { monthKey } from "./jalali";

type AreaSummary = { total: number; open: number; soon: number };

export function areaSummaries(data: Data, today: string) {
  const summaries = Object.fromEntries(AREAS.map(a => [a.id, { total: 0, open: 0, soon: 0 }])) as Record<AreaId, AreaSummary>;
  const stats = (key: AreaCollection, row: Data[AreaCollection][number]) => summaries[areaOfItem(key, row, data.settings.areaOverrides)];
  for (const k of ["periodic", "habits", "shop", "notes", "txns", "vehicles", "logs", "homeItems", "bankCards", "personalDocuments"] as const) {
    for (const row of data[k]) stats(k, row).total++;
  }
  for (const t of data.tasks) {
    const area = stats("tasks", t);
    area.total++;
    if (!t.done) area.open++;
  }
  for (const d of data.dates) {
    const area = stats("dates", d);
    if (!d.documentId && !d.cardId) area.total++;
    const { days } = dateDaysLeft(d, today);
    if (days >= 0 && days <= 30) area.soon++;
  }
  return summaries;
}

export function monthlySpend(txns: Data["txns"], day: string) {
  const month = monthKey(day);
  return txns.reduce((sum, txn) => txn.type === "expense" && monthKey(txn.date) === month ? sum + txn.amount : sum, 0);
}