import { Component, type ReactNode } from "react";
import AppRoot from "./components/App";
import { downloadBackup } from "./lib/backup";
import { getState } from "./lib/store";

class RecoveryBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-lg px-5 py-24 text-center">
        <h1 className="text-2xl font-extrabold">این بخش باز نشد</h1>
        <p role="alert" className="my-4 leading-7 text-muted">برای ادامه به خانه برگرد. اگر مشکل ادامه داشت، از اطلاعاتت یک نسخهٔ پشتیبان بگیر.</p>
        <button className="rounded-xl bg-brand px-5 py-3 text-brand-ink" onClick={() => { location.hash = "/"; location.reload(); }}>بازگشت به خانه</button>
        {getState().ready && <button className="px-5 py-3 text-brand" onClick={() => downloadBackup()}>دریافت پشتیبان</button>}
      </main>
    );
  }
}

export default function App() {
  return <RecoveryBoundary><AppRoot /></RecoveryBoundary>;
}
