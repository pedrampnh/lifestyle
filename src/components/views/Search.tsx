"use client";
import { useMemo, useState } from "react";
import { dateDaysLeft, useData, type CollKey } from "@/lib/store";
import { useEditor } from "../editor-context";
import { searchKey } from "@/lib/validators";
import { fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { Empty, Icon, PageHeader, money } from "../ui";
import { detailsSearchText } from "@/lib/item-fields";

type Hit = { id: string; title: string; sub: string };
type Group = { key: CollKey; label: string; icon: string; items: Hit[] };

export default function Search() {
  const [q, setQ] = useState("");
  const tasks = useData("tasks");
  const notes = useData("notes");
  const shop = useData("shop");
  const debts = useData("debts");
  const dates = useData("dates");
  const vehicles = useData("vehicles");
  const logs = useData("logs");
  const periodic = useData("periodic");
  const habits = useData("habits");
  const txns = useData("txns");
  const personalDocuments = useData("personalDocuments");
  const bankCards = useData("bankCards");
  const homeItems = useData("homeItems");
  const [limits, setLimits] = useState<Record<string, number>>({});
  const open = useEditor();

  const query = searchKey(q);
  const today = todayISO();

  const groups = useMemo<Group[]>(() => {
    if (!query) return [];
    const hit = (s?: string) => !!s && searchKey(s).includes(query);
    const out: Group[] = [];

    const t = tasks.filter((x) => hit(x.title) || hit(x.notes) || hit(x.category) || hit(detailsSearchText(x.details)) || x.subtasks.some((s) => hit(s.t))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [
        x.due ? relativeDays(x.due, today) : "",
        x.category,
        x.done ? "✓ انجام‌شده" : "",
      ]
        .filter(Boolean)
        .join(" · "),
    }));
    if (t.length) out.push({ key: "tasks", label: "کارها", icon: "tasks", items: t });

    const n = notes.filter((x) => hit(x.title) || hit(x.body) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title || "یادداشت بدون عنوان",
      sub: x.body.replace(/\s+/g, " ").slice(0, 70),
    }));
    if (n.length) out.push({ key: "notes", label: "یادداشت‌ها", icon: "note", items: n });

    const s = shop.filter((x) => hit(x.title) || hit(x.store) || hit(x.notes) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.store || "", x.price ? `${money(x.price)} تومان` : "", x.bought ? "✓ خریداری‌شده" : "در لیست"].filter(Boolean).join(" · "),
    }));
    if (s.length) out.push({ key: "shop", label: "لیست خرید", icon: "cart", items: s });

    const d = debts.filter((x) => hit(x.person) || hit(x.note)).map<Hit>((x) => ({
      id: x.id,
      title: `${x.direction === "owe" ? "پرداخت به" : "دریافت از"} ${x.person}`,
      sub: [`${money(x.amount)} تومان`, x.due ? `سررسید ${formatJalali(x.due, { short: true })}` : "", x.settled ? "✓ تسویه‌شده" : ""]
        .filter(Boolean)
        .join(" · "),
    }));
    if (d.length) out.push({ key: "debts", label: "قرض و بدهی", icon: "wallet", items: d });

    const dt = dates.filter((x) => !x.documentId && (hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.details)))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: formatJalali(dateDaysLeft(x, today).date),
    }));
    if (dt.length) out.push({ key: "dates", label: "تاریخ‌های مهم", icon: "calendar", items: dt });

    const v = vehicles.filter((x) => hit(x.name) || hit(x.brand) || hit(x.model) || hit(x.plate) || hit(x.vin)).map<Hit>((x) => ({
      id: x.id,
      title: vehicleTitle(x),
      sub: [x.plate || "", x.color || "", x.year || ""].filter(Boolean).join(" · ") || "گاراژ",
    }));
    if (v.length) out.push({ key: "vehicles", label: "گاراژ", icon: "car", items: v });

    const lg = logs.filter((x) => hit(x.title) || hit(x.place) || hit(x.notes) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.place || "", formatJalali(x.date, { short: true }), x.cost ? `${money(x.cost)} تومان` : ""].filter(Boolean).join(" · "),
    }));
    if (lg.length) out.push({ key: "logs", label: "سوابق گاراژ", icon: "wrench", items: lg });

    const pe = periodic.filter((x) => hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.intervalKm ? `هر ${fa(x.intervalKm)} کیلومتر` : "", x.intervalDays ? `هر ${fa(x.intervalDays)} روز` : ""].filter(Boolean).join(" · ") || "سرویس دوره‌ای",
    }));
    if (pe.length) out.push({ key: "periodic", label: "سرویس‌های دوره‌ای", icon: "repeat", items: pe });

    const h = habits.filter((x) => hit(x.title) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: `${fa(x.days.length)} روز ثبت‌شده`,
    }));
    if (h.length) out.push({ key: "habits", label: "عادت‌ها", icon: "target", items: h });

    const tr = txns.filter((x) => hit(x.note) || hit(x.category)).map<Hit>((x) => ({
      id: x.id,
      title: x.note || x.category,
      sub: `${x.type === "expense" ? "−" : "+"} ${money(x.amount)} تومان · ${formatJalali(x.date, { short: true })}`,
    }));
    if (tr.length) out.push({ key: "txns", label: "تراکنش‌ها", icon: "wallet", items: tr });

    const pd = personalDocuments.filter((x) => hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.fields))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: x.expiryDate ? `انقضا: ${formatJalali(x.expiryDate, { short: true })}` : "سند شخصی",
    }));
    if (pd.length) out.push({ key: "personalDocuments", label: "اسناد و مدارک", icon: "note", items: pd });

    const bc = bankCards.filter((x) => hit(x.bank) || hit(x.label) || hit(x.holder) || hit(x.cardNumber.slice(-4))).map<Hit>((x) => ({
      id: x.id,
      title: `بانک ${x.bank}${x.label ? ` (${x.label})` : ""}`,
      sub: `•••• ${x.cardNumber.slice(-4)}`,
    }));
    if (bc.length) out.push({ key: "bankCards", label: "کارت‌های بانکی", icon: "card", items: bc });

    const hi = homeItems.filter((x) => hit(x.name) || hit(x.kind) || hit(x.brand) || hit(x.location) || hit(x.notes) || hit(x.model)).map<Hit>((x) => ({
      id: x.id,
      title: x.name,
      sub: [x.kind, x.brand, x.location].filter(Boolean).join(" · "),
    }));
    if (hi.length) out.push({ key: "homeItems", label: "وسایل خانه", icon: "home", items: hi });

    return out;
  }, [query, tasks, notes, shop, debts, dates, vehicles, logs, periodic, habits, txns, personalDocuments, bankCards, homeItems, today]);

  const total = groups.reduce((s, g) => s + g.items.length, 0);

  return (
    <div>
      <PageHeader title="جستجو" sub="جستجو در کارها، یادداشت‌ها، اسناد، خرید و سایر بخش‌ها" />

      <div className="relative mb-4">
        <Icon name="search" className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
        <input
          id="global-search"
          type="search"
          autoFocus
          autoComplete="off"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLimits({}); }}
          placeholder="مثلاً: بیمه، روغن موتور، قبض برق…"
          className="w-full rounded-2xl border border-line bg-surface py-3.5 pr-11 pl-4 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20"
          aria-label="جستجو"
        />
        {q && (
          <button
            type="button"
            onClick={() => { setQ(""); document.getElementById("global-search")?.focus(); }}
            aria-label="پاک کردن جستجو"
            className="absolute left-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-surface2 hover:text-ink"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </div>

      {!query && <Empty icon="search" title="دنبال چه می‌گردی؟" hint="عنوان، بخشی از متن یا چند رقم را بنویس. نتیجه را انتخاب کن تا همان مورد باز شود." />}
      <div className="sr-only" role="status">{query && `${fa(total)} نتیجه`}</div>
      {query && !total && <Empty icon="search" title={`نتیجه‌ای برای «${q.trim()}» پیدا نشد`} hint="املای واژه را بررسی کن یا عبارت کوتاه‌تری بنویس." />}

      {query && total > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 font-bold text-brand">{fa(total)} نتیجه</span>
            <span>در {fa(groups.length)} بخش</span>
          </div>
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold">
                <Icon name={g.icon} className="size-5 text-brand" />
                {g.label}
                <span className="text-[11px] font-normal text-muted">({fa(g.items.length)})</span>
              </h2>
              <div className="space-y-2">
                {g.items.slice(0, limits[g.key] ?? 20).map((it) => (
                  <button key={g.key + it.id} type="button" onClick={() => open({ type: g.key, id: it.id })}
                    className="block w-full rounded-2xl border border-line bg-surface p-3.5 text-right transition hover:border-brand/40 active:scale-[.99]">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{it.title}</span>
                        <Icon name="chevron" className="h-4 w-4 shrink-0 text-muted" />
                      </div>
                      {it.sub && <p className="mt-1 truncate text-[11.5px] text-muted">{it.sub}</p>}
                  </button>
                ))}
                {g.items.length > (limits[g.key] ?? 20) && (
                  <button type="button" className="text-action" onClick={() => setLimits(prev => ({ ...prev, [g.key]: (prev[g.key] ?? 20) + 20 }))}>
                    نمایش نتایج بیشتر در {g.label}
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
