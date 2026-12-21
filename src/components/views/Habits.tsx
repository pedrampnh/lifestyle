"use client";
import { useMemo, useState } from "react";
import { addItem, removeItem, toggleHabitDay, updateItem, useData, type Habit } from "@/lib/store";
import { getHabitSuggestions } from "@/lib/areas";
import { WEEKDAYS_SHORT, addDays, fa, formatJalali, todayISO, weekdayIndex } from "@/lib/jalali";
import { Btn, Card, Empty, Fab, Field, Form, Icon, IconBtn, Modal, PageHeader, Stat, confirmDelete, inputCls, toast } from "../ui";
import { DetailsSummary, LegacyExtraFields, UnifiedTemplateFields } from "../ItemFields";
import { cleanDetails, extraLegacyToMap, getTemplateMeta, hydrateTemplateData, validateTemplateDetails } from "@/lib/item-fields";

const SUGGEST = getHabitSuggestions();

export function streakOf(days: string[], today = todayISO()) {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function HabitForm({ initial, onClose }: { initial?: Habit; onClose: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? "✅");
  const hydrated = useMemo(
    () => hydrateTemplateData(initial?.templateTitle ?? initial?.title, initial?.details),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [details, setDetails] = useState<Record<string, string>>(hydrated.details);
  const schema = initial?.templateTitle ?? title;
  const meta = getTemplateMeta(schema);
  const preservedUnknown = useMemo(() => extraLegacyToMap(hydrated.extraLegacy), [hydrated.extraLegacy]);
  return (
    <Form
      onSubmit={() => {
        if (!title.trim()) return toast("عنوان عادت را وارد کن.");
        const detailsError = validateTemplateDetails(schema, details);
        if (detailsError) return toast(detailsError);
        const cd = cleanDetails(details, preservedUnknown);
        const values = { title: title.trim(), emoji, details: cd, templateTitle: meta.matched ? schema : undefined };
        if (initial) updateItem("habits", initial.id, values);
        else addItem("habits", { ...values, days: [] });
        toast("عادت ذخیره شد.");
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete("این عادت با تمام سابقه‌اش حذف شود؟")) {
                removeItem("habits", initial.id);
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >
      <div className="grid grid-cols-[64px_1fr] gap-3">
        <Field label="نماد">
          <input aria-label="نماد عادت" className={`${inputCls} text-center text-lg`} value={emoji} maxLength={4} onChange={(e) => setEmoji(e.target.value)} />
        </Field>
        <Field label="نام عادت">
          <input data-autofocus required className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
      </div>
      {meta.matched && (
        <UnifiedTemplateFields
          fields={meta.fields}
          values={details}
          onChange={(k, v) => setDetails((d) => ({ ...d, [k]: v }))}
        />
      )}
      <LegacyExtraFields entries={hydrated.extraLegacy} />
      {!initial && (
        <Field label="پیشنهادها">
          <select className={inputCls} value="" onChange={event => {
            const suggestion = SUGGEST.find(([, t]) => t === event.target.value);
            if (suggestion) { setEmoji(suggestion[0]); setTitle(suggestion[1]); setDetails({}); }
          }}>
            <option value="" disabled>انتخاب یک عادت پیشنهادی</option>
            {SUGGEST.map(([, t]) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
      )}
    </Form>
  );
}

export default function Habits() {
  const habits = useData("habits");
  const [edit, setEdit] = useState<Habit | null | undefined>(undefined);
  const today = todayISO();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const doneToday = habits.filter((h) => h.days.includes(today)).length;
  const best = Math.max(0, ...habits.map((h) => streakOf(h.days)));

  return (
    <div>
      <PageHeader title="عادت‌ها" sub="روزهایی را که به عادتت پایبند بودی، علامت بزن." />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="انجام‌شدهٔ امروز" value={`${fa(doneToday)} از ${fa(habits.length)}`} emoji="✅" tone="green" />
        <Stat label="بهترین زنجیره فعلی" value={`${fa(best)} روز`} emoji="🔥" tone="amber" />
      </div>
      <div className="space-y-3">
        {habits.map((h) => {
          const streak = streakOf(h.days);
          const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter((d) => h.days.includes(d)).length;
          return (
            <Card key={h.id}>
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-surface2 text-2xl">{h.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{h.title}</div>
                  <div className="text-xs text-muted">
                    {fa(streak)} روز پیاپی · {fa(Math.round((last30 / 30) * 100))}٪ در ۳۰ روز اخیر
                  </div>
                  <DetailsSummary title={h.templateTitle ?? h.title} details={h.details} max={2} />
                </div>
                <IconBtn name="edit" label={`ویرایش ${h.title}`} onClick={() => setEdit(h)} />
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-2">
                {week.map((d) => {
                  const on = h.days.includes(d);
                  return (
                    <button
                      key={d}
                      onClick={() => toggleHabitDay(h.id, d)}
                      aria-label={`${h.title}، ${formatJalali(d, { weekday: true })}`}
                      aria-pressed={on}
                      className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] transition active:scale-90 ${d === today ? "ring-2 ring-brand/60 ring-offset-2 ring-offset-surface" : ""} ${on ? "bg-emerald-700 text-white" : "bg-surface2 text-muted"}`}
                    >
                      <span>{WEEKDAYS_SHORT[weekdayIndex(d)]}</span>
                      {on ? <Icon name="check" className="h-4 w-4" /> : <span className="h-4 w-4 rounded-full border border-current opacity-40" />}
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
        {!habits.length && <Empty icon="target" title="هنوز عادتی تعریف نکرده‌ای" hint="یک عادت کوچک شروع کن و هر روز تیکش بزن." action={<Btn onClick={() => setEdit(null)}>عادت جدید</Btn>} />}
      </div>
      <Fab onClick={() => setEdit(null)} label="عادت جدید" />
      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit ? "ویرایش عادت" : "عادت جدید"}>
        {edit !== undefined && <HabitForm key={edit?.id ?? "new"} initial={edit ?? undefined} onClose={() => setEdit(undefined)} />}
      </Modal>
    </div>
  );
}
