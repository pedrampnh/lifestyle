/* ناوبری داخل برنامه
 * مسیرها با hash آدرس‌دهی می‌شوند (مثل ‎#/tasks). این ماژول سه کار می‌کند:
 *  ۱) navigate: رفتن به یک مسیر
 *  ۲) goBack: دکمهٔ «بازگشت». اگر صفحهٔ قبلیِ تاریخچه متعلق به همین برنامه باشد یک قدم برمی‌گردد؛
 *     وگرنه (مثلاً وقتی برنامه مستقیم روی همین صفحه باز شده) به خانه می‌رود تا هیچ‌وقت از برنامه بیرون نزند.
 *  ۳) intent: پیام یک‌بارمصرف برای صفحهٔ مقصد (مثلاً «همین کار را برای ویرایش باز کن»)
 */

const currentPath = () => location.hash.replace(/^#/, "") || "/";

/* ---------- پیام یک‌بارمصرف برای صفحهٔ مقصد ---------- */
type Intent = { path: string; data: Record<string, string>; at: number };
let intent: Intent | null = null;

export function setIntent(path: string, data: Record<string, string>) {
  intent = { path, data, at: Date.now() };
}
/** فقط می‌خواند و چیزی را تغییر نمی‌دهد؛ برای مقداردهی اولیهٔ state مناسب است. */
export function peekIntent(path: string): Record<string, string> | undefined {
  return intent && intent.path === path && Date.now() - intent.at < 3000 ? intent.data : undefined;
}
export function clearIntent() {
  intent = null;
}

/* ---------- پشتهٔ مسیرهای پیموده‌شده (برای مرورگرهایی که Navigation API ندارند) ----------
 * فقط جابه‌جایی‌هایی که از داخل برنامه شروع شده‌اند به پشته اضافه می‌شوند.
 * هر حرکت نامشخصِ مرورگر (جلو/عقب) پشته را محتاطانه از نو می‌سازد؛
 * بنابراین طول پشته هیچ‌وقت از تاریخچهٔ واقعیِ داخل برنامه بیشتر نمی‌شود و history.back() کاربر را بیرون نمی‌برد.
 */
let stack: string[] = [];
let pushPending = false;

function onHashChange() {
  const p = currentPath();
  if (pushPending) stack.push(p);
  else if (stack.length > 1 && stack[stack.length - 2] === p) stack.pop();
  else stack = [p];
  pushPending = false;
  if (intent && intent.path !== p) intent = null;
}

function onDocumentClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  if (a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search) return;
  if (a.hash === location.hash) return; // همان نشانی؛ مرورگر مدخل تازه‌ای در تاریخچه نمی‌سازد
  if (window.history.state?.zyOverlay && a.hash.startsWith("#/")) {
    e.preventDefault();
    navigate(a.hash.slice(1));
    return;
  }
  pushPending = true;
}

if (typeof window !== "undefined") {
  stack = [currentPath()];
  window.addEventListener("hashchange", onHashChange);
  document.addEventListener("click", onDocumentClick);
}

type HistoryEntryLike = { index: number; sameDocument: boolean };
type NavigationLike = { currentEntry: HistoryEntryLike | null; entries: () => HistoryEntryLike[] };

/** آیا یک قدم عقب‌تر در تاریخچه، هنوز داخل همین برنامه هستیم؟ */
function hasInAppHistory() {
  const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
  if (nav?.currentEntry && typeof nav.entries === "function") {
    const prev = nav.entries()[nav.currentEntry.index - 1];
    return !!prev && prev.sameDocument === true;
  }
  return stack.length > 1;
}

export function navigate(path: string, data?: Record<string, string>) {
  if (data) setIntent(path, data);
  const hash = `#${path}`;
  if (location.hash === hash) return;
  pushPending = true;
  // A drawer already pushed a Back entry. Reuse it for its destination so
  // the user does not have to press Back twice to leave the previous page.
  if (window.history.state?.zyOverlay) {
    const oldURL = location.href;
    window.history.replaceState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange", { oldURL, newURL: location.href }));
    return;
  }
  location.hash = hash;
}

export function goBack() {
  if (hasInAppHistory()) window.history.back();
  else navigate("/");
}
