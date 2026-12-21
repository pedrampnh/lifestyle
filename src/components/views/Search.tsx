"use client";
import { useMemo, useState } from "react";
import { useData } from "@/lib/store";
import { fa, formatJalali, relativeDays, todayISO } from "@/lib/jalali";
import { vehicleTitle } from "@/lib/vehicles";
import { Card, Icon, PageHeader, money } from "../ui";
import { detailsSearchText } from "@/lib/item-fields";
import { areaOfItem } from "@/lib/areas";
import { useStore } from "@/lib/store";

type Hit = { id: string; title: string; sub: string; href: string };
type Group = { key: string; label: string; emoji: string; items: Hit[] };

const SUGGESTIONS = ["بیمه", "روغن", "قبض", "سفر", "مطالعه"];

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
  const overrides = useStore((s) => s.settings.areaOverrides);

  const query = q.trim().toLowerCase();
  const today = todayISO();

  const groups = useMemo<Group[]>(() => {
    if (!query) return [];
    const hit = (s?: string) => !!s && s.toLowerCase().includes(query);
    const out: Group[] = [];

    const t = tasks.filter((x) => hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.details)) || x.subtasks.some((s) => hit(s.t))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [
        x.due ? `📅 ${relativeDays(x.due, today)}` : "",
        x.category,
        x.done ? "✓ انجام‌شده" : "",
      ]
        .filter(Boolean)
        .join(" · "),
      href: "#/tasks",
    }));
    if (t.length) out.push({ key: "tasks", label: "کارها", emoji: "✅", items: t });

    const n = notes.filter((x) => hit(x.title) || hit(x.body) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: x.body.replace(/\s+/g, " ").slice(0, 70),
      href: "#/notes",
    }));
    if (n.length) out.push({ key: "notes", label: "یادداشت‌ها", emoji: "📝", items: n });

    const s = shop.filter((x) => hit(x.title) || hit(x.store) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.store || "", x.price ? `${money(x.price)} تومان` : "", x.bought ? "✓ خریداری‌شده" : "در لیست"].filter(Boolean).join(" · "),
      href: "#/shop",
    }));
    if (s.length) out.push({ key: "shop", label: "لیست خرید", emoji: "🛒", items: s });

    const d = debts.filter((x) => hit(x.person) || hit(x.note)).map<Hit>((x) => ({
      id: x.id,
      title: `${x.direction === "owe" ? "پرداخت به" : "دریافت از"} ${x.person}`,
      sub: [`${money(x.amount)} تومان`, x.due ? `سررسید ${formatJalali(x.due, { short: true })}` : "", x.settled ? "✓ تسویه‌شده" : ""]
        .filter(Boolean)
        .join(" · "),
      href: "#/money",
    }));
    if (d.length) out.push({ key: "debts", label: "قرض و بدهی", emoji: "💸", items: d });

    const dt = dates.filter((x) => !x.documentId && (hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.details)))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: formatJalali(x.date, { weekday: false }),
      href: x.vehicleId
        ? "#/area/garage"
        : x.cardId
          ? "#/area/finance"
          : ["insurance", "inspection", "bill", "installment"].includes(x.category)
            ? `#/area/${areaOfItem("dates", x, overrides)}`
            : "#/dates",
    }));
    if (dt.length) out.push({ key: "dates", label: "تاریخ‌های مهم", emoji: "📅", items: dt });

    const v = vehicles.filter((x) => hit(x.name) || hit(x.brand) || hit(x.model) || hit(x.plate) || hit(x.vin)).map<Hit>((x) => ({
      id: x.id,
      title: vehicleTitle(x),
      sub: [x.plate || "", x.color || "", x.year || ""].filter(Boolean).join(" · ") || "گاراژ",
      href: "#/area/garage",
    }));
    if (v.length) out.push({ key: "vehicles", label: "گاراژ", emoji: "🚗", items: v });

    const lg = logs.filter((x) => hit(x.title) || hit(x.place) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.place || "", formatJalali(x.date, { short: true }), x.cost ? `${money(x.cost)} تومان` : ""].filter(Boolean).join(" · "),
      href: "#/area/garage",
    }));
    if (lg.length) out.push({ key: "logs", label: "سوابق گاراژ", emoji: "🧰", items: lg });

    const pe = periodic.filter((x) => hit(x.title) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: [x.intervalKm ? `هر ${fa(x.intervalKm)} کیلومتر` : "", x.intervalDays ? `هر ${fa(x.intervalDays)} روز` : ""].filter(Boolean).join(" · ") || "سرویس دوره‌ای",
      href: x.vehicleId ? "#/area/garage" : `#/area/${areaOfItem("periodic", x, overrides)}`,
    }));
    if (pe.length) out.push({ key: "periodic", label: "سرویس‌های دوره‌ای", emoji: "🔁", items: pe });

    const h = habits.filter((x) => hit(x.title) || hit(detailsSearchText(x.details))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: `${fa(x.days.length)} روز ثبت‌شده`,
      href: "#/habits",
    }));
    if (h.length) out.push({ key: "habits", label: "عادت‌ها", emoji: "🔥", items: h });

    const tr = txns.filter((x) => hit(x.note) || hit(x.category)).map<Hit>((x) => ({
      id: x.id,
      title: x.note || x.category,
      sub: `${x.type === "expense" ? "−" : "+"} ${money(x.amount)} تومان · ${formatJalali(x.date, { short: true })}`,
      href: "#/money",
    }));
    if (tr.length) out.push({ key: "txns", label: "تراکنش‌ها", emoji: "📊", items: tr });

    const pd = personalDocuments.filter((x) => hit(x.title) || hit(x.notes) || hit(detailsSearchText(x.fields))).map<Hit>((x) => ({
      id: x.id,
      title: x.title,
      sub: x.expiryDate ? `انقضا: ${formatJalali(x.expiryDate, { short: true })}` : "سند شخصی",
      href: "#/area/personal",
    }));
    if (pd.length) out.push({ key: "personalDocuments", label: "اسناد و مدارک", emoji: "🪪", items: pd });

    const bc = bankCards.filter((x) => hit(x.bank) || hit(x.label) || hit(x.holder) || hit(x.cardNumber.slice(-4))).map<Hit>((x) => ({
      id: x.id,
      title: `بانک ${x.bank}${x.label ? ` (${x.label})` : ""}`,
      sub: `•••• ${x.cardNumber.slice(-4)}`,
      href: "#/area/finance",
    }));
    if (bc.length) out.push({ key: "bankCards", label: "کارت‌های بانکی", emoji: "💳", items: bc });

    const hi = homeItems.filter((x) => hit(x.name) || hit(x.kind) || hit(x.brand) || hit(x.location)).map<Hit>((x) => ({
      id: x.id,
      title: x.name,
      sub: [x.kind, x.brand, x.location].filter(Boolean).join(" · "),
      href: "#/area/home",
    }));
    if (hi.length) out.push({ key: "homeItems", label: "وسایل خانه", emoji: "🏠", items: hi });

    return out;
  }, [query, tasks, notes, shop, debts, dates, vehicles, logs, periodic, habits, txns, personalDocuments, bankCards, homeItems, overrides, today]);

  const total = groups.reduce((s, g) => s + g.items.length, 0);

  return (
    <div>
      <PageHeader title="جستجو" sub="در همهٔ بخش‌ها دنبال بگرد: کارها، یادداشت‌ها، خرید، مالی، خودرو و…" />

      <div className="relative mb-4">
        <Icon name="search" className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
        <input
          autoFocus
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="مثلاً: بیمه، روغن موتور، قبض برق…"
          className="w-full rounded-2xl border border-line bg-surface py-3.5 pr-11 pl-4 text-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20"
          aria-label="جستجو"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="پاک کردن جستجو"
            className="absolute left-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-surface2 hover:text-ink"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </div>

      {!query && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQ(s)}
                className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] text-muted transition hover:border-brand hover:text-brand"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center">
            <div className="text-3xl">🔍</div>
            <p className="mt-2 text-sm font-bold">دنبال چه می‌گردی؟</p>
            <p className="mt-1 text-[12px] text-muted">
              جستجو در {fa(tasks.length + notes.length + shop.length + debts.length + dates.length + vehicles.length + logs.length + periodic.length + habits.length + txns.length)}{" "}
              مورد ثبت‌شده انجام می‌شود.
            </p>
          </div>
        </div>
      )}

      {query && total === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center">
          <div className="text-3xl">🤷</div>
          <p className="mt-2 text-sm font-bold">چیزی با «{q.trim()}» پیدا نشد</p>
          <p className="mt-1 text-[12px] text-muted">املای دیگر را امتحان کن یا کلمهٔ کوتاه‌تری بنویس.</p>
        </div>
      )}

      {query && total > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 font-bold text-brand">{fa(total)} نتیجه</span>
            <span>در {fa(groups.length)} بخش</span>
          </div>
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-surface2 text-sm">{g.emoji}</span>
                {g.label}
                <span className="text-[11px] font-normal text-muted">({fa(g.items.length)})</span>
              </h2>
              <div className="space-y-2">
                {g.items.slice(0, 20).map((it) => (
                  <a key={g.key + it.id} href={it.href} className="block transition active:scale-[.99]">
                    <Card className="!p-3 hover:border-brand/40">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{it.title}</span>
                        <Icon name="chevron" className="h-4 w-4 shrink-0 text-muted" />
                      </div>
                      {it.sub && <p className="mt-1 truncate text-[11.5px] text-muted">{it.sub}</p>}
                    </Card>
                  </a>
                ))}
                {g.items.length > 20 && (
                  <div className="text-center text-[11.5px] text-muted">و {fa(g.items.length - 20)} مورد دیگر…</div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
