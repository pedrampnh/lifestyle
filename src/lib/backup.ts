import { exportData } from "./store";
import { todayISO } from "./jalali";

export function downloadBackup(opts?: { includeCvv?: boolean; recovery?: boolean }) {
  const blob = new Blob([exportData(opts)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `zendegi-yar-${opts?.recovery ? "recovery" : "backup"}-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}