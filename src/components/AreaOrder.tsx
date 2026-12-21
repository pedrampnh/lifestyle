import { findArea } from "@/lib/areas";
import { DEFAULT_AREA_ORDER } from "@/lib/config";
import { assetUrl } from "@/lib/pwa";
import { Btn, IconBtn } from "./ui";

export function AreaOrder({ order, onChange }: { order: string[]; onChange: (order: string[]) => void }) {
  function shift(index: number, delta: number) {
    const next = [...order];
    next.splice(index + delta, 0, ...next.splice(index, 1));
    onChange(next);
  }
  return <>
    <ol className="mb-4 divide-y divide-line">
      {order.map((id, i) => {
        const area = findArea(id);
        if (!area) return null;
        return <li key={id} className="flex items-center gap-1 py-1.5">
          <img className="ml-1 size-9 object-contain" src={assetUrl(`art/${id}.webp`)} alt="" />
          <span className="flex-1 text-sm font-semibold">{area.label}</span>
          <IconBtn name="up" label={`انتقال ${area.label} به بالا`} disabled={i === 0} onClick={() => shift(i, -1)} />
          <IconBtn name="up" label={`انتقال ${area.label} به پایین`} disabled={i === order.length - 1} onClick={() => shift(i, 1)} className="rotate-180" />
        </li>;
      })}
    </ol>
    <Btn s="sm" v="ghost" onClick={() => onChange([...DEFAULT_AREA_ORDER])}>ترتیب پیش‌فرض</Btn>
  </>;
}