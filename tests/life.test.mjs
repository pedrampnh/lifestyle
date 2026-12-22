import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Use the app's own TS + alias transform, not a second test transpiler.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const load = name => server.ssrLoadModule(`/src/lib/${name}.ts`);
const [j, store, validators, overview, alerts, areas, fields] = await Promise.all(
  ["jalali", "store", "validators", "overview", "alerts", "areas", "item-fields"].map(load),
);
const { addItem, getState, updateItem, removeItem, importData, exportData } = store;
after(() => server.close());
beforeEach(() => store.wipeAll());

test("Jalali conversion and Esfand length around Nowruz", () => {
  assert.equal(j.jalaliToISO(1403, 12, 30), "2025-03-20");
  assert.deepEqual(j.isoToJalali("2025-03-21"), { jy: 1404, jm: 1, jd: 1 });
  assert.equal(j.jalaliMonthLength(1404, 12), 29);
  assert.equal(j.weekdayIndex("2025-03-22"), 6);
  assert.equal(j.formatJalali("2025-03-22", { weekday: true }), "شنبه ۲ فروردین ۱۴۰۴");
  assert.ok(!j.isISODate("2025-02-29"));
  assert.ok(j.isISODate("2024-02-29"));
});

test("local timestamps use the local day; dates do not shift at DST", () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = "Asia/Tehran";
    assert.equal(j.localDateOf("2025-03-20T21:01:00Z"), "2025-03-21");
    process.env.TZ = "America/New_York";
    assert.equal(j.localDateOf("2025-03-20T01:10:00Z"), "2025-03-19");
    assert.equal(j.localDateOf("2025-03-20"), "2025-03-20");
    assert.equal(j.addDays("2025-03-09", 1), "2025-03-10");
    assert.equal(j.diffDays("2025-03-10", "2025-03-09"), 1);
  } finally {
    if (old === undefined) delete process.env.TZ;
    else process.env.TZ = old;
  }
});

test("annual dates keep the original leap day and never precede their start", () => {
  const date = j.jalaliToISO(1399, 12, 30);
  assert.equal(j.anniversary(date, 1398), undefined);
  assert.equal(j.anniversary(date, 1400), j.jalaliToISO(1400, 12, 29));
  assert.equal(j.nextAnniversary(date, "2025-03-19"), "2025-03-20");
  const license = { title: "مدرک", templateTitle: "گواهینامه رانندگی", date, repeatYearly: true };
  assert.equal(store.dateDaysLeft(license, "2025-03-19").date, date);
});

test("overdue tasks skip missed intervals without a loop; monthly anchors survive short months", () => {
  assert.equal(store.nextRepeat("1950-01-01", "daily", "2025-03-19"), "2025-03-19");
  assert.equal(store.nextRepeat("2025-03-01", "weekly", "2025-03-16"), "2025-03-22");
  const start = j.jalaliToISO(1404, 6, 31);
  const next = store.nextRepeat(start, "monthly", j.jalaliToISO(1404, 12, 1));
  assert.equal(next, j.jalaliToISO(1404, 12, 29));
  assert.equal(store.nextRepeat(next, "monthly", next, 31), j.jalaliToISO(1405, 1, 31));
});

test("completing a recurring task retains history, area and subtask state independently", () => {
  const id = addItem("tasks", { title: "تمرین", category: "کار", due: j.todayISO(), priority: 1, done: false, status: "doing", repeat: "daily", subtasks: [{ id: "s", done: true, t: "اول" }] });
  store.setSettings({ areaOverrides: { [id]: "health" } });
  store.toggleTask(id);
  const [finished, open] = getState().tasks;
  assert.equal(finished.done, true);
  assert.equal(finished.repeat, "none");
  assert.equal(finished.subtasks[0].done, true);
  assert.equal(getState().settings.areaOverrides[finished.id], "health");
  assert.equal(open.id, id);
  assert.equal(open.status, "todo");
  assert.equal(open.subtasks[0].done, false);
  assert.equal(open.due, j.addDays(j.todayISO(), 1));
  removeItem("tasks", finished.id);
  assert.deepEqual(getState().settings.areaOverrides, { [id]: "health" });
});

test("localized digits, keyboard variants and unsafe amounts", () => {
  assert.equal(validators.parseWholeNumber("١۲۳٬۴۵۶"), 123456);
  assert.equal(validators.parseWholeNumber("-50"), null);
  assert.equal(validators.parseWholeNumber("۱٫۵"), null);
  assert.equal(validators.parseWholeNumber("9".repeat(50)), null);
  assert.equal(validators.searchKey("كارت‌ بانكي ۲۴"), validators.searchKey("کارت بانکی 24"));
  assert.equal(validators.safeHttpUrl("javascript:alert(1)"), undefined);
  assert.equal(validators.isValidCardNumber("0000000000000000"), false);
  assert.ok(validators.isValidCardNumber("۴۱۱۱ ۱۱۱۱ ۱۱۱۱ ۱۱۱۱"));
});

test("purchase totals link exactly once, edits keep the ledger date and undo removes the linked expense", () => {
  const id = addItem("shop", { title: "نان", qty: 3, priority: 1, kind: "need", bought: false });
  store.buyItem(id, true, 5000, true);
  store.buyItem(id, true, 5000, true);
  assert.equal(getState().txns.length, 1);
  const [txn] = getState().txns;
  assert.equal(txn.amount, 15000);
  updateItem("txns", txn.id, { date: "2024-09-02" });
  store.editPurchase(getState().shop[0], { qty: 4 });
  assert.equal(getState().txns[0].date, "2024-09-02");
  assert.equal(getState().txns[0].amount, 20000);
  store.buyItem(id, false);
  assert.equal(getState().txns.length, 0);
  assert.equal(getState().shop[0].txnId, undefined);
});

test("deleting an expense detaches links without deleting the item", () => {
  const id = addItem("shop", { title: "کتاب", qty: 1, priority: 2, kind: "wish", bought: false });
  store.buyItem(id, true, 800, true);
  removeItem("txns", getState().txns[0].id);
  assert.equal(getState().shop[0].bought, true);
  assert.equal(getState().shop[0].txnId, undefined);
});

test("a manually changed ledger amount survives subsequent shopping list actions", () => {
  const id = addItem("shop", { title: "هدیه", qty: 2, priority: 1, kind: "need", bought: false });
  store.buyItem(id, true, 500, true);
  store.editTransaction(getState().txns[0], { amount: 1100 });
  assert.equal(getState().shop[0].txnId, undefined);
  store.buyItem(id, false);
  assert.equal(getState().txns[0].amount, 1100);
});

test("partial backup cancellation and bulk completion cleanup preserve open records", () => {
  importData({ tasks: [{ id: "keep", title: "باز" }, { id: "remove", title: "بسته", done: true }] });
  store.setSettings({ areaOverrides: { keep: "home", remove: "work" } });
  const snapshot = getState();
  assert.equal(importData({ tasks: [] }, () => false), false);
  assert.equal(getState(), snapshot);
  store.clearDoneTasks();
  assert.deepEqual(getState().tasks.map(t => t.id), ["keep"]);
  assert.deepEqual(getState().settings.areaOverrides, { keep: "home" });
});

test("area spend uses the same Jalali month as the finance view", () => {
  const txns = [
    { type: "expense", date: "2025-03-20", amount: 7 },
    { type: "expense", date: "2025-03-21", amount: 11 },
    { type: "income", date: "2025-03-21", amount: 15 },
    { type: "expense", date: "2025-04-01", amount: 30 },
  ];
  assert.equal(overview.monthlySpend(txns, "2025-03-24"), 41);
});

test("bad files fail atomically, before replacement", () => {
  importData({ tasks: [{ id: "old", title: "موجود" }] });
  const old = getState();
  for (const bad of [
    "not-json", {}, { app: "other", tasks: [] }, { tasks: [], notes: 1 },
    { tasks: [{ id: "1", title: "a" }, { id: "1", title: "b" }] },
    { tasks: [], txns: [{ id: "1", amount: -4, type: "expense", date: "2025-03-01", category: "کار" }] },
    { dates: [{ id: "1", title: "بد", date: "2025-02-29" }] },
    { tasks: [{ id: "2", title: "بد", repeat: "unknown", due: "2022-02-20" }] },
    { tasks: [{ id: "2", title: {}, subtasks: {} }] },
    { habits: [{ id: "2", title: "بد", days: [1] }] },
    { shop: [{ id: "3", title: "کتاب", qty: 0 }] },
  ]) {
    assert.throws(() => importData(bad));
    assert.equal(getState(), old);
  }
});

test("legacy partial backups keep untouched collections and unknown detail keys", () => {
  importData({ tasks: [{ id: "old", title: "کار شخصی", details: { custom: "یادداشت" } }] });
  importData({ notes: [{ id: "note", body: "متن" }] });
  assert.equal(getState().tasks[0].repeat, "none");
  assert.deepEqual(getState().tasks[0].subtasks, []);
  importData(exportData());
  assert.equal(getState().tasks[0].details.custom, "یادداشت");
  assert.equal(getState().notes[0].body, "متن");
  assert.equal(areas.areaOfItem("notes", { id: "x", areaTab: "home-shopping" }), "home");
});

test("localized legacy fields are mapped or preserved rather than overwritten", () => {
  const example = fields.hydrateTemplateData("جلسهٔ هماهنگی روزانه", { time: "۹:۴۰" });
  assert.equal(example.corePatch.time, "09:40");
  const legacy = { budget: "۱۲۳٬۴۵۶ تومان", annotation: "یادداشت" };
  const result = fields.hydrateTemplateData("مواد غذایی ماه", legacy);
  assert.equal(result.corePatch.price, 123456);
  assert.equal(fields.extraLegacyToMap(result.extraLegacy).annotation, "یادداشت");
  const conflict = fields.hydrateTemplateData("مواد غذایی ماه", legacy, { price: 123 });
  assert.equal(conflict.corePatch.price, undefined);
  assert.equal(fields.extraLegacyToMap(conflict.extraLegacy).budget, legacy.budget);
});

test("appliance service and warranty dates match reminders; overdue debt disappears after settlement", () => {
  const today = "2026-08-12";
  const id = addItem("homeItems", { kind: "سایر", name: "آزمایشی", lastServiceDate: "2026-07-13", serviceEveryDays: 30, warrantyUntil: "2026-08-30" });
  const debtId = addItem("debts", { direction: "owe", person: "آزمایشی", amount: 500, due: "2026-08-01", settled: false });
  const events = alerts.maintenanceCalendar(getState(), today);
  assert.deepEqual(events.map(e => e.date), [today, "2026-08-30"]);
  assert.equal(alerts.computeAlerts(getState(), today).length, 3);
  updateItem("debts", debtId, { settled: true });
  updateItem("homeItems", id, { lastServiceDate: today });
  assert.deepEqual(alerts.computeAlerts(getState(), today).map(e => e.date), ["2026-08-30"]);
});

test("old personal documents are migrated once and their reminders remain linked", () => {
  importData({ dates: [{ id: "d", date: "2026-02-11", title: "تمدید گذرنامه", areaTab: "personal-documents", details: { legacy: "123" } }] });
  const doc = getState().personalDocuments[0];
  assert.equal(doc.fields.legacy, "123");
  assert.equal(doc.kind, "passport");
  assert.equal(getState().dates[0].documentId, doc.id);
  importData(exportData());
  assert.equal(getState().personalDocuments.length, 1);
  removeItem("personalDocuments", doc.id);
  assert.equal(getState().dates.length, 0);
});

test("card updates sync end-of-month expiry and renewal, with CVV omitted by default", () => {
  const example = { bank: "نمونه", cardNumber: "4111111111111111", expMonth: 12, expYear: 1403, cvv: "123" };
  const id = store.saveBankCard(example);
  assert.equal(getState().dates[0].date, "2025-03-20");
  store.saveBankCard({ ...example, expYear: 1404 }, id);
  assert.equal(getState().dates.length, 1);
  assert.equal(getState().tasks.length, 1);
  assert.equal(j.diffDays(getState().dates[0].date, getState().tasks[0].due), 30);
  assert.equal(JSON.parse(exportData()).bankCards[0].cvv, undefined);
  assert.equal(JSON.parse(exportData({ includeCvv: true })).bankCards[0].cvv, "123");
  removeItem("bankCards", id);
  assert.equal(getState().dates.length + getState().tasks.length, 0);
});

test("time or mileage can trigger service; missing vehicle links are ignored", () => {
  const p = { intervalKm: 5000, lastKm: 1000, intervalDays: 30, lastDate: "2026-01-01" };
  assert.equal(store.periodicInfo(p, { odometer: 6001 }, "2026-01-02").status, "overdue");
  assert.equal(store.periodicInfo(p, { odometer: 1000 }, "2026-01-26").status, "soon");
  const id = addItem("vehicles", { name: "خودرو", odometer: 6200 });
  addItem("periodic", { ...p, title: "سرویس", vehicleId: id });
  addItem("periodic", { ...p, title: "بدون خودرو", vehicleId: "missing" });
  assert.equal(alerts.computeAlerts(getState(), "2026-02-04").length, 1);
  removeItem("vehicles", id);
  assert.equal(alerts.computeAlerts(getState(), "2026-02-04").length, 0);
});

test("each section and template can resolve its fields", () => {
  assert.equal(areas.AREAS.length, 8);
  for (const a of areas.AREAS) for (const t of a.templates) for (const item of t.items) {
    const meta = fields.getTemplateMeta(item.title, item.category);
    assert.ok(Array.isArray(meta.fields), item.title);
    assert.ok(fields.hydrateTemplateData(item.title, {}).details);
  }
});

test("garage shows a single suggestion for each merged service, even under a legacy search", () => {
  const garage = areas.findArea("garage");
  const service = garage.templates.find(t => t.id === "garage-service");
  const all = garage.templates.flatMap(t => t.items);
  const cases = [
    ["تعويض شمع", "تعویض شمع و وایر"],
    ["واير شمع", "تعویض شمع و وایر"],
    ["تعویض فیلتر روغن", "تعویض روغن موتور و فیلتر روغن"],
    ["تعویض لنت ترمز عقب", "بازدید لنت ترمز"],
    ["تعویض لنت ترمز جلو", "بازدید لنت ترمز"],
    ["سرویس گیربکس اتوماتیک (روغن و فیلتر)", "سرویس گیربکس (روغن و فیلتر)"],
    ["تعویض تسمه دینام", "تعویض تسمه دینام و هرزگرد"],
    ["تست باتری و برق خودرو", "تست باتری و دینام"],
    ["تعویض برف‌پاک‌کن", "تعویض تیغه برف‌پاک‌کن"],
  ];
  for (const [query, expected] of cases) {
    assert.deepEqual(all.filter(item => areas.matchesTemplateSearch(item, validators.searchKey(query))).map(item => item.title), [expected]);
  }
  assert.deepEqual(all.filter(item => areas.matchesTemplateSearch(item, validators.searchKey("وایر"))).map(item => item.title), ["تعویض شمع و وایر"]);
  const uniqueKeys = new Set(all.map(item => validators.searchKey(item.title)));
  assert.equal(uniqueKeys.size, all.length);
  assert.ok(service.items.every(item => item.type === "periodic" && (item.intervalKm > 0 || item.intervalDays > 0)));
  assert.deepEqual(areas.getVehiclePeriodicTemplates().map(item => item.title), service.items.map(item => item.title));
  assert.deepEqual(fields.fieldsForTitle("تعویض شمع و وایر").find(field => field.key === "parts").options, ["فقط شمع", "فقط وایر", "شمع و وایر"]);
});

test("condition-based garage jobs resolve only to repair templates with no recurring interval", () => {
  const garage = areas.findArea("garage");
  for (const title of [
    "تعویض کوئل", "تعویض واتر پمپ", "سرویس انژکتور و دریچه گاز", "تعویض دیسک ترمز",
    "تعویض کمک‌فنر", "سرویس جلوبندی و سیبک", "تعویض بلبرینگ چرخ", "تعویض ترموستات",
    "شارژ گاز کولر", "تعویض باتری", "تعویض لاستیک‌ها", "تعویض دیسک و صفحه کلاچ", "تعویض گردگیر پلوس",
  ]) {
    const entries = garage.templates.flatMap(tab => tab.items.filter(it => areas.matchesTemplateTitle(it, title)).map(it => ({ tab, it })));
    assert.equal(entries.length, 1, title);
    const [{ tab, it }] = entries;
    assert.equal(tab.id, "garage-repair", title);
    assert.equal(it.kind, "repair", title);
    assert.ok(!("intervalKm" in it) && !("intervalDays" in it), title);
  }
});

test("legacy garage reminders still match merged presets and survive a backup round trip", () => {
  const garage = areas.findArea("garage");
  const vehicleId = addItem("vehicles", { name: "خودروی من", odometer: 20000 });
  const legacy = [
    { vehicleId, title: "شمع خودروی من", templateTitle: "تعویض شمع", intervalKm: 20000, lastKm: 15000, details: { code: "NGK" } },
    { vehicleId, title: "تعویض ترموستات", intervalDays: 365, lastDate: "2025-03-01", details: { temp: "82" } },
  ];
  const [sparkId, thermostatId] = legacy.map(p => addItem("periodic", p));
  const txnId = addItem("txns", { type: "expense", amount: 350000, date: "2025-02-28", category: "خودرو" });
  const logId = addItem("logs", { vehicleId, title: "تعویض وایر شمع", kind: "service", date: "2025-02-28", txnId, details: { quality: "فابریک" } });
  importData(exportData());

  const spark = getState().periodic.find(p => p.id === sparkId);
  const merged = areas.getVehiclePeriodicTemplates().find(t => t.title === "تعویض شمع و وایر");
  assert.ok(areas.matchesTemplateTitle(merged, spark.templateTitle));
  assert.equal(spark.title, legacy[0].title);
  assert.equal(spark.intervalKm, legacy[0].intervalKm);
  assert.equal(fields.hydrateTemplateData(spark.templateTitle, spark.details).details.code, "NGK");
  const thermostat = getState().periodic.find(p => p.id === thermostatId);
  assert.equal(areas.resolveItemAreaTab(garage, "periodic", thermostat), "garage-service");
  assert.equal(thermostat.intervalDays, legacy[1].intervalDays);
  assert.equal(store.periodicInfo(thermostat, undefined, "2026-03-02").status, "overdue");
  assert.equal(areas.resolveItemAreaTab(garage, "task", { title: "تست باتری و برق خودرو" }), "garage-winter");
  const log = getState().logs.find(l => l.id === logId);
  assert.equal(log.txnId, txnId);
  assert.equal(log.kind, "service");
  assert.equal(fields.hydrateTemplateData(log.title, log.details).details.quality, "فابریک");
});