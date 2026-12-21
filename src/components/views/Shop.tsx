"use client";
import { useMemo, useState } from "react";
import { addItem, buyItem, editPurchase, removeItem, useData, type Priority, type ShopItem } from "@/lib/store";
import { fa, formatJalali } from "@/lib/jalali";
import { Badge, Btn, Card, Empty, Fab, Field, Form, Icon, Modal, NumInput, PageHeader, PRIORITY, Segmented, Stat, Tabs, confirmDelete, inputCls, money, toast, toman } from "../ui";
import { DetailsSummary, LegacyExtraFields, UnifiedTemplateFields, type GroupExtra } from "../ItemFields";
import { safeHttpUrl } from "@/lib/validators";
import {
  G_EXTRA,
  G_MAIN,
  G_MONEY,
  cleanDetails,
  extraLegacyToMap,
  getTemplateMeta,
  hydrateTemplateData,
  validateTemplateDetails,
} from "@/lib/item-fields";

export function ShopForm({ initial, kind, onClose, onSaved }: { initial?: ShopItem; kind: "need" | "wish"; onClose: () => void; onSaved?: (kind: ShopItem["kind"]) => void }) {
  const schemaKey = initial?.templateTitle ?? initial?.title;
  const hydrated = useMemo(
    () => hydrateTemplateData(schemaKey, initial?.details, { price: initial?.price, store: initial?.store }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [f, setF] = useState({
    title: initial?.title ?? "",
    price: initial?.price ?? hydrated.corePatch.price,
    qty: initial?.qty ?? 1,
    priority: (initial?.priority ?? 1) as Priority,
    store: initial?.store ?? hydrated.corePatch.store ?? "",
    link: initial?.link ?? "",
    notes: initial?.notes ?? "",
    kind: initial?.kind ?? kind,
  });
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const resolvedSchemaTitle = initial?.templateTitle ?? (getTemplateMeta(f.title).matched ? f.title : undefined);
  const meta = getTemplateMeta(resolvedSchemaTitle ?? f.title);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const save = () => {
    if (!f.title.trim()) return toast("عنوان خرید را وارد کن.");
    if (f.qty < 1 || !Number.isSafeInteger((f.price ?? 0) * f.qty)) return toast("تعداد یا مبلغ کل معتبر نیست.");
    if (f.link.trim() && !safeHttpUrl(f.link)) return toast("آدرس فروشگاه معتبر نیست.");
    const detailsError = validateTemplateDetails(resolvedSchemaTitle ?? f.title, details, { price: f.price });
    if (detailsError) return toast(detailsError);
    const data = { ...f, title: f.title.trim(), templateTitle: meta.matched ? resolvedSchemaTitle ?? f.title.trim() : undefined, qty: f.qty || 1, details: cleanDetails(details, preservedUnknown) };
    if (initial) {
      if (initial.txnId && !f.price && !confirmDelete("با پاک کردن قیمت، هزینهٔ مرتبط هم از دفتر مالی حذف می‌شود. ادامه می‌دهی؟")) return;
      editPurchase(initial, data);
    } else addItem("shop", { ...data, bought: false });
    if (!initial?.bought) onSaved?.(data.kind);
    toast("ذخیره شد");
    onClose();
  };
  const extraBtn = initial && (
    <Btn
      v="danger"
      onClick={() => {
        if (confirmDelete(initial.txnId ? "خرید از فهرست حذف شود؟ هزینه در دفتر مالی باقی می‌ماند." : undefined)) {
          removeItem("shop", initial.id);
          onClose();
        }
      }}
    >
      حذف
    </Btn>
  );

  if (meta.matched) {
    const priceField = meta.fields.find((x) => x.bind === "corePrice");
    const storeField = meta.fields.find((x) => x.bind === "coreStore");
    const corePriceNode = (
      <Field label={priceField?.label ?? "قیمت تقریبی (هر عدد)"}>
        <NumInput value={f.price} onChange={(n) => set("price", n)} suffix="تومان" />
      </Field>
    );
    const coreStoreNode = (
      <Field label={storeField?.label ?? "فروشگاه / محل خرید"}>
        <input className={inputCls} value={f.store} onChange={(e) => set("store", e.target.value)} />
      </Field>
    );
    const extras: GroupExtra[] = [
      {
        key: "core:kind",
        group: G_MAIN,
        full: true,
        node: (
          <Segmented
            value={f.kind}
            onChange={(v) => set("kind", v)}
            options={[
              { v: "need", label: "لیست خرید" },
              { v: "wish", label: "آرزوها" },
            ]}
          />
        ),
      },
      ...(!priceField ? [{ key: "core:corePrice", group: G_MONEY, node: corePriceNode }] : []),
      {
        key: "core:qty",
        group: G_MONEY,
        node: (
          <Field label="تعداد">
            <NumInput value={f.qty} onChange={(n) => set("qty", n ?? 1)} money={false} />
          </Field>
        ),
      },
      {
        key: "core:priority",
        group: G_EXTRA,
        full: true,
        node: (
          <Field label="اولویت">
            <Segmented<Priority>
              value={f.priority}
              onChange={(v) => set("priority", v)}
              options={[
                { v: 1, label: "کم‌اهمیت" },
                { v: 2, label: "مهم" },
                { v: 3, label: "ضروری" },
              ]}
            />
          </Field>
        ),
      },
      ...(!storeField ? [{ key: "core:coreStore", group: G_EXTRA, node: coreStoreNode }] : []),
      {
        key: "core:link",
        group: G_EXTRA,
        node: (
          <Field label="لینک">
            <input className={inputCls} dir="ltr" value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" />
          </Field>
        ),
      },
      {
        key: "core:notes",
        group: G_EXTRA,
        full: true,
        node: (
          <Field label="یادداشت">
            <textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="مدل، رنگ، سایز…" />
          </Field>
        ),
      },
    ];
    return (
      <Form onSubmit={save} extra={extraBtn}>
        <Field label="عنوان">
          <input data-autofocus required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
          coreSlots={{ corePrice: corePriceNode, coreStore: coreStoreNode }}
          extras={extras}
        />
        <LegacyExtraFields entries={hydrated.extraLegacy} />
      </Form>
    );
  }

  return (
    <Form onSubmit={save} extra={extraBtn}>
      <Segmented
        value={f.kind}
        onChange={(v) => set("kind", v)}
        options={[
          { v: "need", label: "لیست خرید" },
          { v: "wish", label: "آرزوها" },
        ]}
      />
      <Field label="چی می‌خوای بخری؟">
        <input data-autofocus required className={inputCls} value={f.title} onChange={(e) => set("title", e.target.value)} />
      </Field>
      <div className="grid grid-cols-[1fr_90px] gap-3">
        <Field label="قیمت تقریبی (هر عدد)">
          <NumInput value={f.price} onChange={(n) => set("price", n)} suffix="تومان" />
        </Field>
        <Field label="تعداد">
          <NumInput value={f.qty} onChange={(n) => set("qty", n ?? 1)} money={false} />
        </Field>
      </div>
      <Field label="اولویت">
        <Segmented<Priority>
          value={f.priority}
          onChange={(v) => set("priority", v)}
          options={[
            { v: 1, label: "کم‌اهمیت" },
            { v: 2, label: "مهم" },
            { v: 3, label: "ضروری" },
          ]}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="فروشگاه / محل خرید">
          <input className={inputCls} value={f.store} onChange={(e) => set("store", e.target.value)} />
        </Field>
        <Field label="لینک">
          <input className={inputCls} dir="ltr" value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" />
        </Field>
      </div>
      <Field label="توضیحات (مدل، رنگ، سایز…)">
        <input className={inputCls} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <LegacyExtraFields entries={hydrated.extraLegacy} />
    </Form>
  );
}

export function BoughtForm({ item, onClose }: { item: ShopItem; onClose: () => void }) {
  const [price, setPrice] = useState<number | undefined>(item.price);
  const [toMoney, setToMoney] = useState(true);
  return (
    <Form
      submitLabel="خریداری شد"
      onSubmit={() => {
        if (price && !Number.isSafeInteger(price * item.qty)) return toast("مبلغ کل بیش از حد بزرگ است.");
        buyItem(item.id, true, price, toMoney);
        toast(price && toMoney ? "خرید و هزینهٔ آن ثبت شد." : "خرید ثبت شد.");
        onClose();
      }}
    >
      <p className="text-sm">«{item.title}» خریداری شد. قیمت واقعی هر عدد چقدر شد؟</p>
      <Field label="قیمت نهایی (هر عدد)">
        <NumInput value={price} onChange={setPrice} suffix="تومان" />
      </Field>
      {!!price && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={toMoney} onChange={(e) => setToMoney(e.target.checked)} />
          {toman(price * item.qty)} به عنوان هزینه در بخش مالی ثبت شود
        </label>
      )}
    </Form>
  );
}

export default function Shop() {
  const shop = useData("shop");
  const [tab, setTab] = useState<"need" | "wish" | "bought">("need");
  const [edit, setEdit] = useState<ShopItem | null | undefined>(undefined);
  const [buy, setBuy] = useState<ShopItem | null>(null);

  const list = useMemo(
    () =>
      shop
        .filter((s) => (tab === "bought" ? s.bought : !s.bought && s.kind === tab))
        .sort((a, b) => (tab === "bought" ? (b.boughtAt ?? "").localeCompare(a.boughtAt ?? "") : b.priority - a.priority)),
    [shop, tab],
  );
  const sum = (arr: ShopItem[]) => arr.reduce((s, x) => s + (x.price ?? 0) * x.qty, 0);
  const needs = shop.filter((s) => !s.bought && s.kind === "need");
  const wishes = shop.filter((s) => !s.bought && s.kind === "wish");
  const bought = shop.filter((s) => s.bought);

  return (
    <div>
      <PageHeader title="خرید و آرزوها" sub="لیست خرید، چیزهایی که دوست داری بخری و خریدهای انجام‌شده" />
      <div className="totals mb-4 grid grid-cols-3 gap-2">
        <Stat label="لیست خرید" value={money(sum(needs))} sub={`${fa(needs.length)} مورد`} emoji="🛒" />
        <Stat label="آرزوها" value={money(sum(wishes))} sub={`${fa(wishes.length)} مورد`} emoji="✨" tone="amber" />
        <Stat label="خرید شده" value={money(sum(bought))} sub={`${fa(bought.length)} مورد`} emoji="🛍️" tone="green" />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { v: "need", label: "لیست خرید", count: needs.length },
          { v: "wish", label: "آرزوها", count: wishes.length },
          { v: "bought", label: "خریداری‌شده" },
        ]}
      />
      <div className="space-y-2">
        {list.map((s) => (
          <Card key={s.id} className="!p-3">
            <div className="flex items-center gap-3">
              <button
                aria-pressed={s.bought} aria-label={s.bought ? "بازگردانی" : "خریداری شد"}
                onClick={() => {
                  if (!s.bought) return setBuy(s);
                  if (s.txnId && !confirmDelete("این مورد به فهرست خرید برگردد و هزینهٔ مرتبط از دفتر مالی حذف شود؟")) return;
                  buyItem(s.id, false);
                  setTab(s.kind);
                }}
                className={`check-target grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${s.bought ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted"}`}
              >
                {s.bought && <Icon name="check" className="h-3.5 w-3.5" />}
              </button>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setEdit(s)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setEdit(s);
                  }
                }}
                className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <div className={`flex items-start gap-2 text-sm font-medium ${s.bought ? "text-muted line-through" : ""}`}>
                  <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${PRIORITY[s.priority].dot}`} />
                  <span className="line-clamp-2 min-w-0 flex-1">{s.title}</span>
                  {s.qty > 1 && <Badge>×{fa(s.qty)}</Badge>}
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs text-muted">
                  {s.store && `${s.store} · `}
                  {s.bought ? `خرید: ${formatJalali(s.boughtAt)}` : s.notes}
                </div>
                <DetailsSummary title={s.templateTitle ?? s.title} details={s.details} max={2} />
              </div>
              <div className="max-w-[40%] text-left">
                {s.price ? <div className="text-sm font-bold">{money(s.price * s.qty)}</div> : <div className="text-xs text-muted">—</div>}
                <div className="text-[10px] text-muted">تومان</div>
              </div>
              {safeHttpUrl(s.link) && (
                <a href={safeHttpUrl(s.link)} target="_blank" rel="noreferrer" className="text-xs text-brand" aria-label="لینک">
                  🔗
                </a>
              )}
            </div>
          </Card>
        ))}
        {list.length === 0 && <Empty icon="cart" title={tab === "bought" ? "هنوز خریدی ثبت نشده" : "لیست خالیه"} hint={tab === "bought" ? "هر موردی که تیک خریدش را بزنی اینجا می‌آید." : "با دکمهٔ + مورد جدید اضافه کن."} />}
      </div>
      <Fab onClick={() => setEdit(null)} />
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش" : "مورد جدید"}>
        {edit !== undefined && <ShopForm key={edit?.id ?? "new"} initial={edit ?? undefined} kind={tab === "wish" ? "wish" : "need"} onSaved={setTab} onClose={() => setEdit(undefined)} />}
      </Modal>
      <Modal open={!!buy} onClose={() => setBuy(null)} title="ثبت خرید">
        {buy && <BoughtForm item={buy} onClose={() => setBuy(null)} />}
      </Modal>
    </div>
  );
}
