import { useStore, type CollKey, type Data } from "@/lib/store";
import { computeAlerts } from "@/lib/alerts";
import { todayISO } from "@/lib/jalali";
import { useEditor, type EditorTarget } from "./editor-context";
import { Empty, Icon, Modal } from "./ui";
import { TaskForm } from "./views/Tasks";
import { NoteForm } from "./views/Notes";
import { DateForm } from "./views/Dates";
import { PeriodicForm } from "./views/Periodic";
import { HomeForm } from "./views/HomeView";
import { VehicleForm, LogForm } from "./views/Cars";
import { PersonalDocumentForm } from "./views/PersonalDocuments";
import { BankCardForm } from "./views/BankCards";
import { BoughtForm, ShopForm } from "./views/Shop";
import { HabitForm } from "./views/Habits";
import { DebtForm, TxnForm } from "./views/Money";

const names: Record<CollKey, string> = {
  tasks: "کار", notes: "یادداشت", txns: "تراکنش", shop: "مورد خرید", dates: "یادآور", habits: "عادت",
  debts: "بدهی یا طلب", homeItems: "وسیله", vehicles: "خودرو", logs: "سابقهٔ خودرو", periodic: "سرویس دوره‌ای",
  personalDocuments: "سند شخصی", bankCards: "کارت بانکی",
};
const quick: [CollKey, string, string][] = [
  ["tasks", "tasks", "کار جدید"], ["dates", "calendar", "یادآور جدید"],
  ["notes", "note", "یادداشت جدید"], ["habits", "target", "عادت جدید"],
  ["txns", "wallet", "درآمد یا هزینه"], ["shop", "cart", "مورد خرید"],
];

function QuickMenu() {
  const open = useEditor();
  return (
    <div className="grid grid-cols-2 gap-2.5 pb-2">
      {quick.map(([type, icon, title]) => (
        <button type="button" key={type} className="quick-option" onClick={() => open({ type, date: todayISO() })}>
          <Icon name={icon} className="size-[22px] text-brand" />{title}
        </button>
      ))}
    </div>
  );
}

function Alerts({ data }: { data: Data }) {
  const alerts = computeAlerts(data);
  const open = useEditor();
  if (!alerts.length) return <Empty icon="bell" title="یادآور فعالی نداری" hint="کارهای امروز، سررسیدهای نزدیک و موارد عقب‌افتاده اینجا نمایش داده می‌شوند." />;
  return (
    <div className="divide-y divide-line">
      {alerts.map(a => (
        <button type="button" key={a.id} className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-right hover:bg-surface2" onClick={() => open(a.target)}>
          <span className={`size-2.5 shrink-0 rounded-full ${a.tone === "red" ? "bg-red-500" : "bg-amber-500"}`} />
          <span className="min-w-0 flex-1"><b className="block text-sm">{a.title}</b><span className="text-xs text-muted">{a.detail}</span></span>
          <Icon name="chevron" className="size-4 text-muted" />
        </button>
      ))}
    </div>
  );
}

// Open the same forms from search, calendar, area rows and quick add. Linked
// expiry dates are edited through their owner, never as independent dates.
function owner(data: Data, target: EditorTarget): EditorTarget {
  if (target.type !== "dates" || !target.id) return target;
  const date = data.dates.find(x => x.id === target.id);
  if (date?.documentId && data.personalDocuments.some(x => x.id === date.documentId)) return { type: "personalDocuments", id: date.documentId };
  if (date?.cardId && data.bankCards.some(x => x.id === date.cardId)) return { type: "bankCards", id: date.cardId };
  return target;
}

function editor(data: Data, { type, id, date }: EditorTarget, onClose: () => void) {
  if (type === "quick") return <QuickMenu />;
  if (type === "alerts") return <Alerts data={data} />;
  if (id && !data[type === "purchase" ? "shop" : type].some(x => x.id === id)) return <p role="alert">این مورد دیگر موجود نیست.</p>;
  const match = (item: { id: string }) => item.id === id;
  switch (type) {
    case "tasks": return <TaskForm initial={data.tasks.find(match)} defaults={{ due: date }} onClose={onClose} />;
    case "notes": return <NoteForm initial={data.notes.find(match)} onClose={onClose} />;
    case "txns": return <TxnForm initial={data.txns.find(match)} date={date} onClose={onClose} />;
    case "debts": return <DebtForm initial={data.debts.find(match)} onClose={onClose} />;
    case "habits": return <HabitForm initial={data.habits.find(match)} onClose={onClose} />;
    case "shop": return <ShopForm initial={data.shop.find(match)} kind="need" onClose={onClose} />;
    case "purchase": return <BoughtForm item={data.shop.find(match)!} onClose={onClose} />;
    case "vehicles": return <VehicleForm initial={data.vehicles.find(match)} onClose={onClose} />;
    case "logs": return <LogForm initial={data.logs.find(match)} onClose={onClose} />;
    case "homeItems": return <HomeForm initial={data.homeItems.find(match)} onClose={onClose} />;
    case "personalDocuments": return <PersonalDocumentForm initial={data.personalDocuments.find(match)} onClose={onClose} />;
    case "bankCards": return <BankCardForm initial={data.bankCards.find(match)} onClose={onClose} />;
    case "dates": {
      const d = data.dates.find(match);
      return <DateForm initial={d} vehicleId={d?.vehicleId} onClose={onClose} />;
    }
    case "periodic": {
      const item = data.periodic.find(match);
      return <PeriodicForm initial={item} vehicleId={item?.vehicleId ?? null} onClose={onClose} />;
    }
  }
}

export function WorkspaceEditor({ target, onClose }: { target: EditorTarget; onClose: () => void }) {
  const data = useStore(s => s);
  const selected = owner(data, target);
  const { type, id } = selected;
  const title = type === "quick" ? "افزودن سریع" : type === "alerts" ? "یادآورها" : type === "purchase" ? "ثبت خرید"
    : id ? `ویرایش ${names[type]}` : `${names[type]} جدید`;
  return (
    <Modal open title={title} onClose={onClose}>
      <div key={type + id}>{editor(data, selected, onClose)}</div>
    </Modal>
  );
}