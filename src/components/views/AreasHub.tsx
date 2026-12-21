import { useMemo, useState } from "react";
import { setSettings, toggleTask, useStore, type Data } from "@/lib/store";
import { assetUrl } from "@/lib/pwa";
import { computeAlerts } from "@/lib/alerts";
import { areaSummaries } from "@/lib/overview";
import { findArea, type AreaId } from "@/lib/areas";
import { fa, formatJalali, todayISO, weekdayIndex, WEEKDAYS } from "@/lib/jalali";
import { AreaOrder } from "../AreaOrder";
import { useEditor } from "../editor-context";
import { Btn, Icon, Modal, toast } from "../ui";

const captions: Record<AreaId, string> = {
  garage: "خودرو، سرویس و بیمه",
  home: "قبض‌ها، خرید و وسایل خانه",
  work: "پروژه‌ها، جلسات و قراردادها",
  personal: "مدارک، عادت‌ها و اهداف",
  family: "دیدارها، تولدها و مناسبت‌ها",
  health: "ورزش، تغذیه و معاینات",
  learning: "کتاب‌ها، مهارت‌ها و دوره‌ها",
  finance: "بودجه، اقساط و پس‌انداز",
};

function Today({ data, today }: { data: Data; today: string }) {
  const open = useEditor();
  const tasks = data.tasks.filter(t => !t.done && t.due && t.due <= today)
    .sort((a, b) => a.due!.localeCompare(b.due!) || b.priority - a.priority || (a.time || "24").localeCompare(b.time || "24"));
  const events = computeAlerts(data, today).filter(a => a.target.type !== "tasks" && a.date === today);
  const total = tasks.length + events.length;
  return (
    <section aria-labelledby="today-heading" className="today-section">
      <div className="section-heading">
        <h2 id="today-heading">برنامه امروز</h2>
        <a className="text-action" href="#/calendar">مشاهده تقویم <Icon name="arrow" className="size-[17px]" /></a>
      </div>
      {total === 0 ? (
        <div className="agenda-empty">
          <img src={assetUrl("art/calendar.webp")} width="60" height="60" alt="" />
          <p>هنوز کاری برای امروز ثبت نکردی.</p>
          <Btn v="soft" onClick={() => open({ type: "tasks", date: today })}><Icon name="plus" className="size-[18px]" /> افزودن کار</Btn>
        </div>
      ) : (
        <div className="agenda">
          {tasks.map(t => <div key={t.id} className="agenda-row">
            <button className="agenda-check" aria-label={`انجام ${t.title}`} onClick={() => { toggleTask(t.id); toast(t.repeat === "none" ? "کار انجام شد." : "نوبت بعدی کار تنظیم شد."); }}><Icon name="check" className="size-4" /></button>
            <button onClick={() => open({ type: "tasks", id: t.id })} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-right">
              <span className="flex-1 font-semibold">{t.title}</span>
              {t.due! < today ? <span className="text-xs text-red-700 dark:text-red-400">عقب‌افتاده</span> : t.time && <time className="text-muted" dir="ltr">{fa(t.time)}</time>}
              <Icon name="chevron" className="size-4 text-muted" />
            </button>
          </div>)}
          {events.map(d => <button type="button" key={d.id} className="agenda-row" onClick={() => open(d.target)}>
            <Icon name="calendar" className="size-5 text-brand" />
            <span className="flex-1 text-right font-semibold">{d.title}</span>
            <Icon name="chevron" className="size-4 text-muted" />
          </button>)}
          <button type="button" onClick={() => open({ type: "tasks", date: today })} className="text-action"><Icon name="plus" /> افزودن کار</button>
        </div>
      )}
    </section>
  );
}

export default function AreasHub() {
  const data = useStore(s => s);
  const today = todayISO();
  const summaries = useMemo(() => areaSummaries(data, today), [data, today]);
  const alertCount = useMemo(() => computeAlerts(data, today).length, [data, today]);
  const openEditor = useEditor();
  const [order, setOrder] = useState<string[]>();
  return (
    <div className="overview">
      <header className="welcome">
        <img className="welcome-art" src={assetUrl("art/morning.webp")} alt="" width="1760" height="576" fetchPriority="high" />
        <div className="welcome-copy">
          <h1>سلام، روزت بخیر!</h1>
          <a href="#/calendar" className="welcome-date">
            <Icon name="calendar" className="size-[19px]" />
            <time dateTime={today}>{WEEKDAYS[weekdayIndex(today)]}، {formatJalali(today)}</time>
          </a>
          {alertCount > 0 && <button type="button" className="welcome-alert" onClick={() => openEditor({ type: "alerts" })}>
            {fa(alertCount)} مورد نیازمند توجه <Icon name="arrow" className="size-4" />
          </button>}
        </div>
      </header>

      <section className="area-directory" aria-labelledby="areas-heading">
        <div className="section-heading">
          <h2 id="areas-heading">بخش‌های زندگی</h2>
          <button type="button" className="arrange-action" onClick={() => setOrder(data.settings.areaOrder)}>
            <Icon name="sliders" className="size-[18px]" /> ویرایش چیدمان
          </button>
        </div>
        <div className="area-grid">
          {data.settings.areaOrder.map(findArea).map(a => {
            if (!a) return null;
            const { total, open, soon } = summaries[a.id];
            return <a key={a.id} data-area={a.id} className="area-link" href={`#${a.path}`}>
              <img className="area-art" src={assetUrl(`art/${a.id}.webp`)} alt="" width="88" height="78" />
              <Icon name="chevron" className="area-arrow" />
              <h3>{a.label}</h3>
              <p>{captions[a.id]}</p>
              {total + soon > 0 && <span className="area-summary">
                {total > 0 && <span>{fa(total)} مورد</span>}
                {open > 0 && <span>{fa(open)} کار باز</span>}
                {soon > 0 && <span>{fa(soon)} یادآور نزدیک</span>}
              </span>}
            </a>;
          })}
        </div>
      </section>
      <Today data={data} today={today} />
      <Modal title="ویرایش چیدمان" open={!!order} onClose={() => setOrder(undefined)}>
        {order && <>
          <p className="mb-3 text-sm leading-6 text-muted">ترتیب بخش‌ها را با دکمه‌های بالا و پایین تغییر بده.</p>
          <AreaOrder order={order} onChange={setOrder} />
          <div className="form-actions mt-4 flex gap-2">
            <Btn className="flex-1" onClick={() => { setSettings({ areaOrder: order }); setOrder(undefined); toast("چیدمان ذخیره شد."); }}>ذخیره چیدمان</Btn>
            <Btn v="ghost" onClick={() => setOrder(undefined)}>انصراف</Btn>
          </div>
        </>}
      </Modal>
    </div>
  );
}