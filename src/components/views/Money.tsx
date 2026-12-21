"use client";
import { useMemo, useState } from "react";
import { addItem, editTransaction, removeItem, setSettings, updateItem, useData, useStore, type Debt, type Txn } from "@/lib/store";
import { fa, formatJalali, jalaliToISO, monthKey, todayISO, JALALI_MONTHS } from "@/lib/jalali";
import { Badge, Btn, Card, DateInput, Empty, Fab, Field, Form, Icon, IconBtn, Modal, NumInput, PageHeader, Progress, Segmented, Stat, Tabs, confirmDelete, inputCls, money, toast, toman } from "../ui";
import { BankCardsSection } from "./BankCards";

const CAT_EMOJI: Record<string, string> = {
  خوراک: "🍽️", "حمل‌ونقل": "🚌", خودرو: "🚗", "خانه و اجاره": "🏠", قبوض: "🧾", خرید: "🛍️", "سلامت و خانه": "💊", تفریح: "🎬", آموزش: "📚", اقساط: "💳", "هدیه و خیریه": "🎁", سایر: "📦", حقوق: "💼", "کار آزاد": "🧑‍💻", هدیه: "🎁", "سرمایه‌گذاری": "📈",
};
const catEmoji = (c: string) => CAT_EMOJI[c] ?? "📦";

const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

export function TxnForm({ initial, onClose, onSaved, date }: { initial?: Txn; onClose: () => void; onSaved?: (date: string) => void; date?: string }) {
  const expenseCats = useStore((s) => s.settings.expenseCategories);
  const incomeCats = useStore((s) => s.settings.incomeCategories);
  const linked = useStore(s => !!initial && (s.shop.some(x => x.txnId === initial.id) || s.logs.some(x => x.txnId === initial.id)));
  const [f, setF] = useState({
    type: initial?.type ?? ("expense" as Txn["type"]),
    amount: initial?.amount,
    category: initial?.category ?? (expenseCats[0] ?? "خوراک"),
    date: (initial?.date ?? date ?? todayISO()) as string | undefined,
    note: initial?.note ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const cats = f.type === "expense" ? expenseCats : incomeCats;
  return (
    <Form
      onSubmit={() => {
        if (!f.amount) return toast("مبلغ باید بیشتر از صفر باشد.");
        const data = { ...f, amount: f.amount, date: f.date ?? todayISO() };
        if (initial) editTransaction(initial, data);
        else addItem("txns", data);
        onSaved?.(data.date);
        toast("ثبت شد");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete()) {
                removeItem("txns", initial.id);
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >
      {linked && <p className="text-[13px] leading-6 text-muted">این هزینه به خرید یا سابقهٔ خودرو متصل است. با تغییر نوع یا مبلغ، تراکنش مستقل می‌شود و خرید یا سابقه تغییر نمی‌کند.</p>}
      <Segmented
        value={f.type}
        onChange={(v) => setF((s) => ({ ...s, type: v, category: v === "expense" ? (expenseCats[0] ?? "خوراک") : (incomeCats[0] ?? "حقوق") }))}
        options={[
          { v: "expense", label: "هزینه" },
          { v: "income", label: "درآمد" },
        ]}
      />
      <Field label="مبلغ">
        <NumInput value={f.amount} onChange={(n) => set("amount", n)} suffix="تومان" required />
      </Field>
      <Field label="دسته‌بندی">
        <select className={inputCls} value={f.category} onChange={e => set("category", e.target.value)}>
          {[...new Set([...cats, f.category])].map(c => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="تاریخ">
        <DateInput value={f.date} onChange={(d) => set("date", d)} />
      </Field>
      <Field label="توضیح">
        <input className={inputCls} value={f.note} onChange={(e) => set("note", e.target.value)} />
      </Field>
    </Form>
  );
}

export function DebtForm({ initial, onClose }: { initial?: Debt; onClose: () => void }) {
  const [f, setF] = useState({
    person: initial?.person ?? "",
    amount: initial?.amount,
    direction: initial?.direction ?? ("owed" as Debt["direction"]),
    due: initial?.due,
    note: initial?.note ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Form
      onSubmit={() => {
        if (!f.person.trim()) return toast("نام طرف حساب را وارد کن.");
        if (!f.amount) return toast("مبلغ باید بیشتر از صفر باشد.");
        const data = { ...f, person: f.person.trim(), amount: f.amount };
        if (initial) updateItem("debts", initial.id, data);
        else addItem("debts", { ...data, settled: false });
        toast("ثبت شد.");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete()) {
                removeItem("debts", initial.id);
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >
      <Segmented
        value={f.direction}
        onChange={(v) => set("direction", v)}
        options={[
          { v: "owed", label: "طلب دارم (او به من بدهکار است)" },
          { v: "owe", label: "بدهکارم" },
        ]}
      />
      <Field label="نام شخص">
        <input data-autofocus required className={inputCls} value={f.person} onChange={(e) => set("person", e.target.value)} />
      </Field>
      <Field label="مبلغ">
        <NumInput value={f.amount} onChange={(n) => set("amount", n)} suffix="تومان" required />
      </Field>
      <Field label="سررسید (اختیاری)">
        <DateInput value={f.due} onChange={(d) => set("due", d)} clearable />
      </Field>
      <Field label="توضیح">
        <input className={inputCls} value={f.note} onChange={(e) => set("note", e.target.value)} />
      </Field>
    </Form>
  );
}

export default function Money() {
  const txns = useData("txns");
  const debts = useData("debts");
  const bankCards = useData("bankCards");
  const budget = useStore((s) => s.settings.budget);
  const [tab, setTab] = useState<"overview" | "txns" | "debts" | "cards">("overview");
  const [monthChoice, setMonthChoice] = useState<string>();
  const mk = monthChoice ?? monthKey(todayISO());
  const setMk = (key: string) => setMonthChoice(key === monthKey(todayISO()) ? undefined : key);
  const [edit, setEdit] = useState<Txn | null | undefined>(undefined);
  const [dedit, setDedit] = useState<Debt | null | undefined>(undefined);

  const months = useMemo(() => {
    const groups = new Map<string, Txn[]>();
    for (const t of txns) {
      const key = monthKey(t.date);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(t);
    }
    return groups;
  }, [txns]);
  const month = useMemo(() => months.get(mk) ?? [], [months, mk]);
  const income = month.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = month.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    month.filter((t) => t.type === "expense").forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [month]);
  const series = useMemo(() => {
    const keys = Array.from({ length: 6 }, (_, i) => shiftMonth(mk, i - 5));
    return keys.map((k) => ({
      k,
      inc: (months.get(k) ?? []).reduce((s, t) => s + (t.type === "income" ? t.amount : 0), 0),
      exp: (months.get(k) ?? []).reduce((s, t) => s + (t.type === "expense" ? t.amount : 0), 0),
    }));
  }, [months, mk]);
  const maxS = Math.max(1, ...series.flatMap((s) => [s.inc, s.exp]));
  const grouped = useMemo(() => {
    const m = new Map<string, Txn[]>();
    [...month].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).forEach((t) => m.set(t.date, [...(m.get(t.date) ?? []), t]));
    return [...m.entries()];
  }, [month]);

  const owe = debts.filter((d) => !d.settled && d.direction === "owe").reduce((s, d) => s + d.amount, 0);
  const owed = debts.filter((d) => !d.settled && d.direction === "owed").reduce((s, d) => s + d.amount, 0);
  const pct = budget ? (expense / budget) * 100 : 0;
  const [mj, mm] = mk.split("-").map(Number);

  return (
    <div>
      <PageHeader title="دفتر مالی" sub="درآمد، هزینه، بودجه و بدهی‌ها به تومان"
        action={tab === "overview" && series.some(s => s.inc || s.exp) && <Btn s="sm" onClick={() => setEdit(null)}><Icon name="plus" /> تراکنش جدید</Btn>} />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { v: "overview", label: "📊 نمای کلی" },
          { v: "cards", label: "💳 کارت‌های بانکی", count: bankCards.length },
          { v: "txns", label: "🧾 تراکنش‌ها" },
          { v: "debts", label: "🤝 بدهی و طلب" },
        ]}
      />
      {tab !== "debts" && tab !== "cards" && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-line bg-surface px-2 py-1.5">
          <IconBtn name="chevron" label="ماه قبل" className="rotate-180" onClick={() => setMk(shiftMonth(mk, -1))} />
          <div className="text-sm font-bold">
            {JALALI_MONTHS[mm - 1]} {fa(mj)}
          </div>
          <IconBtn name="chevron" label="ماه بعد" onClick={() => setMk(shiftMonth(mk, 1))} />
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-3">
          <div className="totals grid grid-cols-3 gap-2">
            <Stat label="درآمد" value={money(income)} tone="green" emoji="⬆️" sub="تومان" />
            <Stat label="هزینه" value={money(expense)} tone="red" emoji="⬇️" sub="تومان" />
            <Stat label="تراز" value={money(income - expense)} tone={income - expense >= 0 ? "brand" : "red"} emoji="⚖️" sub="تومان" />
          </div>
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex w-full items-center justify-between gap-2 text-sm font-bold">بودجه ماهانه
              <span className="block w-44 max-w-[58%] font-normal">
                <NumInput value={budget || undefined} onChange={(n) => setSettings({ budget: n ?? 0 })} placeholder="تعیین سقف" suffix="تومان" />
              </span></label>
            </div>
            {budget > 0 ? (
              <>
                <Progress pct={pct} tone={pct >= 100 ? "red" : pct >= 80 ? "amber" : "green"} />
                <div className="mt-1.5 text-xs text-muted">
                  {expense === budget ? "تمام بودجه مصرف شده است." : expense > budget ? `${toman(expense - budget)} از بودجه بیشتر خرج کرده‌ای` : `${toman(budget - expense)} از بودجه باقی مانده (${fa(Math.round(pct))}٪ مصرف شده)`}
                </div>
              </>
            ) : (
              <div className="text-xs text-muted">برای کنترل خرج‌ها، سقف هزینه ماهانه را تعیین کن.</div>
            )}
          </Card>
          {!series.some(s => s.inc || s.exp) ? <Empty icon="wallet" title="تراکنشی در شش ماه گذشته نداری"
            hint="اولین درآمد یا هزینه را ثبت کن تا روند شش‌ماهه و سهم هر دسته را ببینی."
            action={<Btn onClick={() => setEdit(null)}><Icon name="plus" /> تراکنش جدید</Btn>} /> : <>
          <Card>
            <div className="mb-3 text-sm font-bold">روند ۶ ماه اخیر</div>
            <div className="flex h-36 items-end justify-between gap-2">
              {series.map((s) => (
                <div key={s.k} role="img" aria-label={`${JALALI_MONTHS[Number(s.k.split("-")[1]) - 1]}، درآمد ${toman(s.inc)}، هزینه ${toman(s.exp)}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div className="w-3 rounded-t bg-emerald-500" style={{ height: `${(s.inc / maxS) * 100}%`, minHeight: s.inc ? 3 : 0 }} title={toman(s.inc)} />
                    <div className="w-3 rounded-t bg-red-400" style={{ height: `${(s.exp / maxS) * 100}%`, minHeight: s.exp ? 3 : 0 }} title={toman(s.exp)} />
                  </div>
                  <div className="text-[10px] text-muted">{JALALI_MONTHS[Number(s.k.split("-")[1]) - 1]}</div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-center gap-4 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-emerald-500" />درآمد</span>
              <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-red-400" />هزینه</span>
            </div>
          </Card>
          <Card>
            <div className="mb-2 text-sm font-bold">هزینه‌ها به تفکیک دسته</div>
            <div className="space-y-2.5">
              {cats.map(([c, s]) => (
                <div key={c}>
                  <div className="flex justify-between text-xs">
                    <span>
                      {catEmoji(c)} {c}
                    </span>
                    <span className="text-muted">
                      {toman(s)} · {fa(Math.round((s / expense) * 100))}٪
                    </span>
                  </div>
                  <div className="mt-1">
                    <Progress pct={(s / (cats[0]?.[1] || 1)) * 100} tone="brand" />
                  </div>
                </div>
              ))}
              {!cats.length && <div className="text-xs text-muted">در این ماه هزینه‌ای ثبت نشده.</div>}
            </div>
          </Card>
          </>}
        </div>
      )}

      {tab === "txns" && (
        <div className="space-y-4">
          {grouped.map(([d, list]) => (
            <div key={d}>
              <div className="mb-1.5 text-xs font-medium text-muted">{formatJalali(d, { weekday: true })}</div>
              <div className="space-y-1.5">
                {list.map((t) => (
                  <button key={t.id} onClick={() => setEdit(t)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-right">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-surface2 text-xl">{catEmoji(t.category)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{t.category}</div>
                      {t.note && <div className="truncate text-xs text-muted">{t.note}</div>}
                    </div>
                    <div className={`text-sm font-bold ${t.type === "income" ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                      {t.type === "income" ? "+" : "−"}
                      {money(t.amount)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!grouped.length && <Empty icon="wallet" title="تراکنشی در این ماه نیست" hint="درآمدها و هزینه‌هایت را ثبت کن تا گزارش ماهانه بگیری." />}
          <Fab onClick={() => setEdit(null)} label="تراکنش جدید" />
        </div>
      )}

      {tab === "cards" && <BankCardsSection />}

      {tab === "debts" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="طلب من" value={money(owed)} tone="green" emoji="📥" sub="تومان" />
            <Stat label="بدهی من" value={money(owe)} tone="red" emoji="📤" sub="تومان" />
          </div>
          <Btn onClick={() => setDedit(null)}>
            <Icon name="plus" className="h-4 w-4" /> ثبت بدهی / طلب
          </Btn>
          {[...debts].sort((a, b) => Number(a.settled) - Number(b.settled)).map((d) => (
            <Card key={d.id} className="!p-3">
              <div className="flex items-center gap-3">
                <button
                  aria-label={`تسویه با ${d.person}`}
                  aria-pressed={d.settled}
                  onClick={() => updateItem("debts", d.id, { settled: !d.settled })}
                  className={`check-target grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${d.settled ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted"}`}
                >
                  {d.settled && <Icon name="check" className="h-3.5 w-3.5" />}
                </button>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setDedit(d)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDedit(d);
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  <div className={`text-sm font-bold ${d.settled ? "text-muted line-through" : ""}`}>{d.person}</div>
                  <div className="text-xs text-muted">
                    {d.direction === "owed" ? "باید به من بدهد" : "باید به او بدهم"}
                    {d.due && ` · سررسید ${formatJalali(d.due, { short: true })}`}
                    {d.note && ` · ${d.note}`}
                  </div>
                </div>
                <Badge tone={d.direction === "owed" ? "green" : "red"}>{toman(d.amount)}</Badge>
              </div>
            </Card>
          ))}
          {!debts.length && <Empty icon="wallet" title="بدهی یا طلبی ثبت نشده" />}
        </div>
      )}

      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش تراکنش" : "تراکنش جدید"}>
        {edit !== undefined && <TxnForm key={edit?.id ?? "new"} initial={edit ?? undefined}
          date={monthKey(todayISO()) === mk ? todayISO() : jalaliToISO(mj, mm, 1)}
          onSaved={day => setMk(monthKey(day))} onClose={() => setEdit(undefined)} />}
      </Modal>
      <Modal open={dedit !== undefined} onClose={() => setDedit(undefined)} title={dedit ? "ویرایش" : "بدهی / طلب جدید"}>
        {dedit !== undefined && <DebtForm key={dedit?.id ?? "new"} initial={dedit ?? undefined} onClose={() => setDedit(undefined)} />}
      </Modal>
    </div>
  );
}
