"use client";
import { useMemo, useState } from "react";
import { removeItem, saveBankCard, updateItem, useData, type BankCard } from "@/lib/store";
import {
  BANK_THEMES,
  IRANIAN_BANKS,
  bankExpiryStatus,
  bankMetaOf,
  cleanCardDigits,
  detectBankByNumber,
  detectBankBySheba,
  formatCardInput,
  formatCardNumber,
  formatExpiry,
  formatShebaDigits,
  isValidSheba,
  shebaDigits,
  shebaStored,
  themeOfCard,
  type BankThemeId,
} from "@/lib/banks";
import {
  CARD_FINISHES,
  DEFAULT_CARD_FINISH,
  cardDesignKey,
  cardDesignMessage,
  checkCardService,
  findCachedDesign,
  requestCardDesign,
  useCardServiceStatus,
  type CardFinish,
} from "@/lib/card-design";
import { CLOUDFLARE_CARD_PATCH } from "@/lib/cloudflare-worker";
import { trackGeneration, useGenerating } from "@/lib/garage-image";
import { JALALI_MONTHS, fa, isoToJalali, todayISO } from "@/lib/jalali";
import { isValidCardNumber } from "@/lib/validators";
import { Badge, Btn, Empty, Field, Form, Icon, IconBtn, Modal, Segmented, Stat, confirmDelete, inputCls, toast } from "../ui";

const copyText = async (text: string, msg: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    toast("کپی در حافظه انجام نشد");
  }
};

const finishOfKey = (key?: string): CardFinish => {
  const f = key?.split("|")[2];
  return CARD_FINISHES.some((x) => x.id === f) ? (f as CardFinish) : DEFAULT_CARD_FINISH;
};

/* ساخت طرح هوشمند در پس‌زمینه (بعد از ثبت کارت یا با دکمهٔ «ساخت طرح هوشمند») */
async function autoDesignCard(card: Pick<BankCard, "id" | "bank" | "theme" | "designKey">, force = false) {
  const themeId = themeOfCard(card).id;
  const finish = finishOfKey(card.designKey);
  try {
    if (force) await checkCardService(true);
    const url = await trackGeneration(card.id, requestCardDesign({ bank: card.bank, themeId, finish }));
    updateItem("bankCards", card.id, { designUrl: url, designKey: cardDesignKey(card.bank, themeId, finish), designMode: "ai" });
    toast("طرح کارت شبیه نسخهٔ واقعی بانک ساخته شد ✨");
  } catch (error) {
    toast(cardDesignMessage(error));
  }
}

function CardChipSvg() {
  return (
    <svg viewBox="0 0 42 30" className="h-7 w-10 drop-shadow-sm" aria-hidden>
      <defs>
        <linearGradient id="zy-chip-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="40" height="28" rx="6" fill="url(#zy-chip-gold)" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <path d="M1 11h13M1 19h13M28 11h13M28 19h13M14 1v28M28 1v28" stroke="rgba(120,53,15,0.45)" strokeWidth="1.2" fill="none" />
      <rect x="14" y="10" width="14" height="10" rx="2" fill="none" stroke="rgba(120,53,15,0.4)" strokeWidth="1" />
    </svg>
  );
}

function ContactlessSvg() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-white/75" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M8.5 14.5a4 4 0 0 0 0-5" />
      <path d="M11.5 17a7.5 7.5 0 0 0 0-10" />
      <path d="M14.5 19.5a11 11 0 0 0 0-15" />
    </svg>
  );
}

export function BankCardVisual({
  card,
  preview = false,
  busy = false,
  onEdit,
}: {
  card: Omit<BankCard, "id" | "createdAt"> & { id?: string };
  preview?: boolean;
  busy?: boolean;
  onEdit?: () => void;
}) {
  const [revealNumber, setRevealNumber] = useState(preview);
  const [revealCvv, setRevealCvv] = useState(false);
  const generatingNow = useGenerating(card.id ?? "");
  const working = busy || generatingNow;
  const theme = themeOfCard(card);
  const meta = bankMetaOf(card.bank);
  const exp = bankExpiryStatus(card);
  const digits = cleanCardDigits(card.cardNumber);
  const hasDesign = card.designMode !== "color" && /^data:image\/(png|jpeg|webp);base64,/i.test(card.designUrl ?? "");

  const background = hasDesign
    ? `linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.10) 42%, rgba(0,0,0,0.50) 100%), url(${JSON.stringify(card.designUrl)})`
    : theme.bg;

  return (
    <div className="bank-visual group relative min-w-0">
      <div
        className="relative flex aspect-[1.586/1] min-h-[184px] w-full flex-col justify-between overflow-hidden rounded-[20px] bg-cover bg-center p-[5%] text-white shadow-md shadow-black/10 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
        style={{ backgroundImage: background }}
      >
        {/* لایه‌های نوری ظریف مثل کارت‌های موبایل‌بانک (فقط در طرح رنگی) */}
        {!hasDesign && (
          <>
            <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full blur-2xl" style={{ background: theme.accent }} />
            <div className="pointer-events-none absolute -bottom-24 -right-14 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "repeating-linear-gradient(125deg, #fff 0 1px, transparent 1px 16px)" }} />
          </>
        )}

        {/* ردیف بالا: نام بانک و لوگو + وضعیت انقضا */}
        <div className="relative flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/15 text-xs font-extrabold tracking-tight backdrop-blur-sm">{meta.short}</div>
            <div className="min-w-0 drop-shadow">
              <div className="truncate text-base font-extrabold leading-tight">{card.bank ? `بانک ${card.bank}` : "نام بانک"}</div>
              {card.label ? <div className="truncate text-[11px] text-white/85">{card.label}</div> : <div className="text-[10.5px] text-white/70">کارت بانکی عضو شتاب</div>}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!preview && exp.status === "expired" && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">منقضی</span>}
            {!preview && exp.status === "soon" && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900 shadow-sm">{fa(exp.days)} روز</span>}
            <ContactlessSvg />
          </div>
        </div>

        {/* ردیف میانی: تراشه و شماره کارت */}
        <div className="relative space-y-2">
          <div className="flex items-center justify-between">
            <CardChipSvg />
            {!preview && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRevealNumber((v) => !v)}
                  aria-label={revealNumber ? "مخفی کردن شماره کارت" : "نمایش شماره کارت"}
                  className="grid size-9 place-items-center rounded-lg bg-black/25 text-white backdrop-blur-sm transition hover:bg-black/35"
                >
                  <Icon name={revealNumber ? "eyeOff" : "eye"} className="h-3.5 w-3.5" />
                </button>
                {digits.length === 16 && (
                  <button
                    type="button"
                    onClick={() => copyText(digits, "شماره کارت کپی شد ✅")}
                    aria-label="کپی شماره کارت"
                    className="grid size-9 place-items-center rounded-lg bg-black/25 text-white backdrop-blur-sm transition hover:bg-black/35"
                  >
                    <Icon name="copy" className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
          <div dir="ltr" className="bank-number num select-all text-center font-mono font-bold tracking-[0.1em] whitespace-nowrap text-white drop-shadow-md">
            {formatCardNumber(digits, !revealNumber)}
          </div>
        </div>

        {/* ردیف پایین: صاحب کارت، انقضا، CVV2 */}
        <div className="relative flex items-end justify-between gap-2 text-[11px] drop-shadow">
          <div className="min-w-0 flex-1">
            <div className="text-[9.5px] text-white/75">صاحب کارت</div>
            <div className="truncate text-xs font-bold">{card.holder?.trim() || "—"}</div>
          </div>

          <div className="flex shrink-0 items-end gap-4">
            {card.cvv ? (
              <div className="text-center">
                <div className="text-[9.5px] text-white/75">CVV2</div>
                <button
                  type="button"
                  disabled={preview}
                  onClick={() => !preview && setRevealCvv((v) => !v)}
                  aria-label={revealCvv ? "مخفی کردن CVV2" : "نمایش CVV2"}
                  className="num font-mono text-xs font-bold tracking-wider hover:underline disabled:no-underline"
                  title="نمایش یا مخفی کردن CVV2"
                >
                  {revealCvv ? fa(card.cvv) : "•••"}
                </button>
              </div>
            ) : null}
            <div className="text-left">
              <div className="text-[9.5px] text-white/75">انقضا</div>
              <div dir="ltr" className="num font-mono text-xs font-bold">
                {formatExpiry(card.expYear, card.expMonth)}
              </div>
            </div>
          </div>
        </div>

        {working && (
          <div role="status" aria-live="polite" className="absolute inset-0 z-10 grid place-items-center bg-black/45 backdrop-blur-[2px]">
            <div className="flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-xs font-medium">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              در حال ساخت طرح کارت…
            </div>
          </div>
        )}
      </div>

      {/* نوار جزئیات و اکشن زیر کارت */}
      {!preview && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
            <Badge tone={exp.status === "expired" ? "red" : exp.status === "soon" ? "amber" : "green"}>{exp.label}</Badge>
            {hasDesign && <Badge tone="brand">✨ طرح هوشمند</Badge>}
            {card.sheba && (
              <button
                type="button"
                onClick={() => copyText(card.sheba!, "شمارهٔ شبا کپی شد ✅")}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] text-muted transition hover:border-brand hover:text-brand"
                title="کپی شمارهٔ شبا"
              >
                <Icon name="copy" className="h-3 w-3" />
                <span className="max-w-[10.5rem] truncate font-mono" dir="ltr">
                  IR{formatShebaDigits(card.sheba)}
                </span>
              </button>
            )}
            {card.accountNumber && (
              <button
                type="button"
                onClick={() => copyText(card.accountNumber!, "شمارهٔ حساب کپی شد ✅")}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] text-muted transition hover:border-brand hover:text-brand"
                title="کپی شمارهٔ حساب"
              >
                <Icon name="copy" className="h-3 w-3" />
                <span className="max-w-[8rem] truncate font-mono" dir="ltr">
                  {card.accountNumber}
                </span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {card.id && card.designMode === "ai" && !card.designUrl && !working && (
              <Btn s="sm" v="soft" onClick={() => void autoDesignCard({ id: card.id!, bank: card.bank, theme: card.theme, designKey: card.designKey }, true)}>
                <Icon name="spark" className="h-3.5 w-3.5" /> ساخت طرح هوشمند
              </Btn>
            )}
            {onEdit && <IconBtn name="edit" label="ویرایش کارت" onClick={onEdit} />}
            {card.id && (
              <IconBtn
                name="trash"
                label="حذف کارت"
                danger
                onClick={() => {
                  if (confirmDelete("این کارت بانکی و یادآوری انقضای مرتبط با آن حذف شود؟")) {
                    removeItem("bankCards", card.id!);
                    toast("کارت بانکی حذف شد");
                  }
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SERVICE_BADGE = {
  checking: { tone: "gray", text: "در حال بررسی سرویس…" },
  ready: { tone: "green", text: "سرویس هوش مصنوعی آماده است" },
  "needs-update": { tone: "amber", text: "Worker نیاز به افزونه دارد" },
  unreachable: { tone: "red", text: "سرویس در دسترس نیست" },
} as const;

export function BankCardForm({ initial, onClose }: { initial?: BankCard; onClose: () => void }) {
  const todayJ = isoToJalali(todayISO());
  const allCards = useData("bankCards");
  const otherCards = useMemo(() => allCards.filter((c) => c.id !== initial?.id), [allCards, initial?.id]);

  const knownBank = initial ? IRANIAN_BANKS.some((b) => b.name === initial.bank && b.name !== "سایر") : true;
  const [bankChoice, setBankChoice] = useState(initial ? (knownBank ? initial.bank : "سایر") : "ملت");
  const [bankCustom, setBankCustom] = useState(initial && !knownBank ? initial.bank : "");
  const [label, setLabel] = useState(initial?.label ?? "");
  const [holder, setHolder] = useState(initial?.holder ?? "");
  const [cardNumber, setCardNumber] = useState(initial ? formatCardInput(initial.cardNumber) : "");
  const [accountNumber, setAccountNumber] = useState(initial?.accountNumber ?? "");
  const [sheba, setSheba] = useState(initial?.sheba ? shebaDigits(initial.sheba) : "");
  const [cvv, setCvv] = useState(initial?.cvv ?? "");
  const [expYear, setExpYear] = useState(initial?.expYear ?? todayJ.jy + 3);
  const [expMonth, setExpMonth] = useState(initial?.expMonth ?? todayJ.jm);
  const [theme, setTheme] = useState<BankThemeId>((initial?.theme as BankThemeId) ?? bankMetaOf(bankChoice).theme);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  /* طرح کارت */
  const [designMode, setDesignMode] = useState<"ai" | "color">(initial?.designMode ?? "color");
  const { status, recheck } = useCardServiceStatus(designMode === "ai");
  const [finish, setFinish] = useState<CardFinish>(finishOfKey(initial?.designKey));
  const [designUrl, setDesignUrl] = useState<string | undefined>(initial?.designUrl);
  const [designKey, setDesignKey] = useState<string | undefined>(initial?.designKey);
  const [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const resolvedBank = bankChoice === "سایر" ? bankCustom.trim() || "سایر" : bankChoice;
  const digits = cleanCardDigits(cardNumber);
  const yearOptions = Array.from({ length: 14 }, (_, i) => todayJ.jy - 2 + i);
  if (initial && !yearOptions.includes(initial.expYear)) yearOptions.push(initial.expYear);
  const currentKey = cardDesignKey(resolvedBank, theme, finish);
  const designFresh = !!designUrl && designKey === currentKey;
  const shebaOk = sheba.length === 24 && isValidSheba(sheba);

  const handleCardNumberChange = (val: string) => {
    const clean = cleanCardDigits(val);
    setCardNumber(formatCardInput(clean));
    const detected = detectBankByNumber(clean);
    if (detected && !initial) {
      setBankChoice(detected.name);
      setTheme(detected.theme);
    }
  };

  const handleShebaChange = (val: string) => {
    const d = shebaDigits(val);
    setSheba(d);
    // اگر هنوز شمارهٔ کارت کامل نشده، بانک را از کد بانکِ شبا حدس می‌زنیم
    if (!initial && digits.length < 6) {
      const detected = detectBankBySheba(d);
      if (detected) {
        setBankChoice(detected.name);
        setTheme(detected.theme);
      }
    }
  };

  const handleBankChange = (name: string) => {
    setBankChoice(name);
    if (name !== "سایر") setTheme(bankMetaOf(name).theme);
  };

  const generate = async (another: boolean) => {
    setBusy(true);
    setMessage(another ? "در حال ساخت طرح دیگری از همین بانک…" : "در حال ساخت طرح شبیه کارت واقعی بانک…");
    try {
      const nextVariant = another ? variant + 1 : variant;
      const cached = another ? undefined : findCachedDesign(otherCards, currentKey);
      const url = cached ?? (await requestCardDesign({ bank: resolvedBank, themeId: theme, finish, variant: nextVariant }));
      setDesignUrl(url);
      setDesignKey(currentKey);
      setVariant(nextVariant);
      setDesignMode("ai");
      setMessage(cached ? "از طرح قبلاً ساخته‌شدهٔ همین بانک استفاده شد (بدون مصرف سهمیه)." : "طرح ساخته شد ✨ اگر دوست نداشتی «طرح دیگر» را بزن.");
    } catch (error) {
      setMessage(cardDesignMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const previewCard = {
    bank: resolvedBank,
    label: label.trim() || undefined,
    holder: holder.trim() || undefined,
    cardNumber: digits,
    accountNumber: accountNumber.trim() || undefined,
    sheba: shebaOk ? shebaStored(sheba) : undefined,
    cvv: cvv.trim() || undefined,
    expYear,
    expMonth,
    theme,
    notes: notes.trim() || undefined,
    designMode,
    designUrl: designMode === "ai" && designFresh ? designUrl : undefined,
    designKey: designMode === "ai" ? currentKey : undefined,
  };

  const badge = SERVICE_BADGE[status];

  return (
    <Form
      submitLabel={initial ? "ذخیره تغییرات کارت" : "ثبت کارت و تنظیم یادآور"}
      onSubmit={() => {
        if (digits.length < 16) return toast("شماره کارت باید ۱۶ رقم باشد");
        if (digits !== initial?.cardNumber && !isValidCardNumber(digits)) return toast("شمارهٔ کارت معتبر نیست. ارقام را بررسی کن.");
        if (otherCards.some(c => cleanCardDigits(c.cardNumber) === digits) && digits !== initial?.cardNumber) return toast("این کارت قبلاً ثبت شده است.");
        if (cvv && !/^\d{3,4}$/.test(cvv)) return toast("CVV2 باید ۳ یا ۴ رقم باشد.");
        if (bankChoice === "سایر" && !bankCustom.trim()) return toast("نام بانک را مشخص کن");
        if (sheba && !shebaOk) return toast("شمارهٔ شبا معتبر نیست؛ ۲۴ رقم بعد از IR را بررسی کن");

        const data = { ...previewCard, sheba: shebaStored(sheba) };
        // اگر طرح فعلی مال بانک/رنگ دیگری بوده کنار گذاشته می‌شود؛ اول از کش همان بانک استفاده می‌کنیم
        if (designMode === "ai" && !data.designUrl) {
          const cached = findCachedDesign(otherCards, currentKey);
          if (cached) data.designUrl = cached;
        }
        // سرویس هوش مصنوعی قطع یا به‌روزرسانی‌نشده است؟ کارت با رنگ ساده ثبت می‌شود (بعداً با ویرایش می‌شود هوشمندش کرد)
        const serviceDown = status === "needs-update" || status === "unreachable";
        if (designMode === "ai" && !data.designUrl && serviceDown) {
          data.designMode = "color";
          data.designKey = undefined;
        }
        const id = saveBankCard(data, initial?.id);
        toast(
          data.designMode !== designMode
            ? "کارت ثبت شد؛ طرح هوشمند فعلاً در دسترس نیست و با رنگ ساده نمایش داده می‌شود 💳"
            : initial
              ? "کارت بانکی و یادآوری انقضایش به‌روز شد ✅"
              : "کارت بانکی ثبت شد و یادآوری انقضا خودکار تنظیم گردید 💳",
        );
        // طرح هوشمند هنوز ساخته نشده؟ در پس‌زمینه می‌سازیم (اگر سرویس آماده باشد)
        if (data.designMode === "ai" && !data.designUrl && status === "ready") {
          void autoDesignCard({ id, bank: resolvedBank, theme, designKey: currentKey });
        }
        onClose();
      }}
      extra={
        initial && (
          <Btn
            v="danger"
            onClick={() => {
              if (confirmDelete("این کارت بانکی و یادآوری انقضای آن حذف شوند؟")) {
                removeItem("bankCards", initial.id);
                toast("کارت بانکی حذف شد");
                onClose();
              }
            }}
          >
            حذف
          </Btn>
        )
      }
    >
      {/* پیش‌نمایش زنده کارت */}
      <BankCardVisual card={previewCard} preview busy={busy} />

      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-[11px] leading-5 text-emerald-800 dark:text-emerald-300">
        🔒 اطلاعات کارت فقط در حافظهٔ همین دستگاه ذخیره می‌شود. برای ساخت طرح، تنها <b>نام بانک، رنگ و سبک</b> به سرویس هوش مصنوعی می‌رود؛ شماره کارت، CVV2، شبا و نام تو هرگز ارسال نمی‌شوند.
        <br />
        ✨ پس از ثبت، <b>یادآور تاریخ انقضا</b> و کار <b>«درخواست صدور مجدد کارت»</b> (۳۰ روز قبل از انقضا) خودکار ساخته می‌شوند.
      </div>

      <Field label="شماره کارت (۱۶ رقم)" hint="با وارد کردن ۶ رقم اول، نام بانک و رنگ کارت خودکار تشخیص داده می‌شود.">
        <input
          dir="ltr"
          inputMode="numeric"
          className={`${inputCls} font-mono text-base tracking-[0.12em]`}
          placeholder="6104 3370 1234 5678"
          value={cardNumber}
          onChange={(e) => handleCardNumberChange(e.target.value)}
          required
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="نام بانک">
          <select className={inputCls} value={bankChoice} onChange={(e) => handleBankChange(e.target.value)}>
            {IRANIAN_BANKS.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="عنوان کارت (اختیاری)">
          <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="مثلاً کارت حقوق" />
        </Field>
      </div>

      {bankChoice === "سایر" && (
        <Field label="نام بانک دلخواه">
          <input className={inputCls} value={bankCustom} onChange={(e) => setBankCustom(e.target.value)} placeholder="مثلاً بانک قرض‌الحسنه…" required />
        </Field>
      )}

      <Field label="نام صاحب کارت">
        <input className={inputCls} value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="نام و نام خانوادگی روی کارت" />
      </Field>

      <div className="grid grid-cols-3 gap-2">
        <Field label="ماه انقضا">
          <select className={inputCls} value={expMonth} onChange={(e) => setExpMonth(Number(e.target.value))}>
            {JALALI_MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {fa(String(i + 1).padStart(2, "0"))} · {m}
              </option>
            ))}
          </select>
        </Field>
        <Field label="سال انقضا">
          <select className={inputCls} value={expYear} onChange={(e) => setExpYear(Number(e.target.value))}>
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {fa(y)}
              </option>
            ))}
          </select>
        </Field>
      <Field label="CVV2 (اختیاری)" hint="اطلاعات رمزگذاری نمی‌شوند. بهتر است خالی بماند.">
          <input
            dir="ltr"
            inputMode="numeric"
            maxLength={4}
            type="password"
            autoComplete="off"
            className={`${inputCls} text-center font-mono`}
            placeholder="•••"
            value={cvv}
            onChange={(e) => setCvv(cleanCardDigits(e.target.value).slice(0, 4))}
          />
        </Field>
      </div>

      {/* شمارهٔ شبا */}
      <Field label="شمارهٔ شبا (اختیاری)" hint="۲۴ رقم بعد از IR؛ می‌توانی کل شبا را با IR هم جایگذاری کنی.">
        <div className="relative">
          <span dir="ltr" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-muted">
            IR
          </span>
          <input
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            className={`${inputCls} pl-10 font-mono text-[13px] tracking-wide`}
            placeholder="06 2960 0000 0010 0324 2000 01"
            value={formatShebaDigits(sheba)}
            onChange={(e) => handleShebaChange(e.target.value)}
          />
        </div>
        {sheba.length > 0 && (
          <div className={`mt-1 text-[11px] ${shebaOk ? "text-emerald-600 dark:text-emerald-400" : sheba.length === 24 ? "text-red-500" : "text-muted"}`}>
            {shebaOk ? "✓ شمارهٔ شبا معتبر است" : sheba.length === 24 ? "✗ ارقام شبا درست نیست؛ دوباره بررسی کن" : `${fa(24 - sheba.length)} رقم دیگر لازم است`}
          </div>
        )}
      </Field>

      <Field label="شمارهٔ حساب (اختیاری)">
        <input dir="ltr" inputMode="numeric" className={`${inputCls} font-mono text-xs`} placeholder="شمارهٔ حساب سپرده" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
      </Field>

      {/* رنگ و طرح کارت: وصل به سرویس هوش مصنوعی */}
      <div className="space-y-3 rounded-2xl border border-line bg-surface2/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold">🎨 رنگ و طرح کارت</div>
          {designMode === "ai" && <Badge tone={badge.tone}>{badge.text}</Badge>}
        </div>

        <Segmented
          value={designMode}
          onChange={setDesignMode}
          options={[
            { v: "ai", label: "✨ هوشمند (شبیه کارت واقعی بانک)" },
            { v: "color", label: "🎨 رنگ ساده" },
          ]}
        />

        {designMode === "ai" && (
          <div className="space-y-3">
            <p className="text-[11.5px] leading-5 text-muted">
              هوش مصنوعی پس‌زمینهٔ کارت <b>بانک {resolvedBank}</b> را با هویت رنگی و سبک همان بانک می‌سازد (تقریبیِ نزدیک به کارت واقعی، نه کپی دقیق). شماره، نام و تاریخ را خود برنامه روی آن چاپ می‌کند.
            </p>
            <div>
              <div className="mb-1.5 text-xs font-medium text-muted">سبک طرح</div>
              <div className="flex flex-wrap gap-1.5">
                {CARD_FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={finish === f.id}
                    onClick={() => setFinish(f.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${finish === f.id ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:border-brand/50"}`}
                  >
                    {f.emoji} {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => void generate(false)} disabled={busy || status === "checking" || !resolvedBank.trim()}>
                <Icon name="spark" className="h-4 w-4" />
                {busy ? "در حال ساخت…" : designFresh ? "ساخت دوبارهٔ طرح" : `ساخت طرح بانک ${resolvedBank}`}
              </Btn>
              {designFresh && (
                <Btn v="soft" onClick={() => void generate(true)} disabled={busy}>
                  🔄 طرح دیگر
                </Btn>
              )}
              {designUrl && (
                <Btn
                  v="ghost"
                  onClick={() => {
                    setDesignUrl(undefined);
                    setDesignKey(undefined);
                    setMessage("طرح حذف شد؛ از رنگ پایه استفاده می‌شود.");
                  }}
                  disabled={busy}
                >
                  حذف طرح
                </Btn>
              )}
            </div>
            {designUrl && !designFresh && <p className="text-[11px] leading-5 text-amber-700 dark:text-amber-400">طرح فعلی برای بانک یا سبک دیگری ساخته شده؛ برای این انتخاب دوباره بساز.</p>}
            {message && (
              <p role="status" aria-live="polite" className="rounded-xl bg-surface px-3 py-2 text-xs leading-6 text-muted">
                {message}
              </p>
            )}
            {status === "ready" && !designFresh && !busy && (
              <p className="text-[11px] leading-5 text-muted">اگر دکمه را نزنی، بعد از ثبت کارت طرح به‌صورت خودکار در پس‌زمینه ساخته می‌شود.</p>
            )}
            {(status === "needs-update" || status === "unreachable") && (
              <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-6 text-amber-900 dark:text-amber-200">
                {status === "needs-update" ? (
                  <>
                    <b>یک‌بار راه‌اندازی لازم است:</b> سرویس عکس فعلی (نسخهٔ ۲) فقط عکس خودرو می‌سازد و دستور ساخت تصویر داخل خود Worker نگه‌داری می‌شود. افزونهٔ زیر را به Worker اضافه کن؛ بعد از Deploy دکمهٔ «بررسی دوباره» را بزن. تا آن موقع طرح رنگی ساده استفاده می‌شود.
                  </>
                ) : (
                  <>اتصال به سرویس برقرار نشد (اینترنت یا دسترسی دامنه). فعلاً طرح رنگی ساده استفاده می‌شود.</>
                )}
                <div className="flex flex-wrap gap-2">
                  <Btn s="sm" v="soft" onClick={recheck}>
                    بررسی دوباره
                  </Btn>
                  {status === "needs-update" && (
                    <Btn s="sm" v="ghost" onClick={() => void copyText(CLOUDFLARE_CARD_PATCH, "کد افزونهٔ Worker کپی شد ✅")}>
                      <Icon name="copy" className="h-3.5 w-3.5" /> کپی کد افزونه
                    </Btn>
                  )}
                </div>
                {status === "needs-update" && (
                  <details className="rounded-lg bg-black/5 p-2 dark:bg-white/5">
                    <summary className="cursor-pointer text-[11px] font-semibold">نمایش کد افزونه</summary>
                    <pre dir="ltr" className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap text-left font-mono text-[10.5px] leading-5">
                      {CLOUDFLARE_CARD_PATCH}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <div className="mb-1.5 text-xs font-medium text-muted">{designMode === "ai" ? "رنگ پایهٔ بانک (راهنمای رنگی برای هوش مصنوعی)" : "رنگ کارت"}</div>
          <div className="flex flex-wrap gap-2">
            {(Object.entries(BANK_THEMES) as [BankThemeId, (typeof BANK_THEMES)[BankThemeId]][]).map(([id, t]) => {
              const on = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={t.label}
                  aria-pressed={on}
                  title={t.label}
                  onClick={() => setTheme(id)}
                  className={`h-8 w-8 rounded-full border-2 transition ${on ? "scale-110 border-ink ring-2 ring-brand/40" : "border-transparent hover:scale-105"}`}
                  style={{ backgroundImage: t.bg }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <Field label="یادداشت (اختیاری)">
        <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="شعبه، نوع حساب، توضیح…" />
      </Field>
    </Form>
  );
}

export function BankCardsSection({
  onOpenTemplates,
  hideActionBar = false,
}: {
  onOpenTemplates?: () => void;
  hideActionBar?: boolean;
}) {
  const cards = useData("bankCards");
  const [edit, setEdit] = useState<BankCard | "new" | undefined>(undefined);
  const today = todayISO();

  const stats = useMemo(() => {
    let soon = 0;
    let expired = 0;
    for (const c of cards) {
      const s = bankExpiryStatus(c, today).status;
      if (s === "expired") expired++;
      else if (s === "soon") soon++;
    }
    return { total: cards.length, soon, expired };
  }, [cards, today]);

  return (
    <section className="space-y-4">
      {!hideActionBar && (
        <div className="flex flex-wrap items-center gap-2">
          {onOpenTemplates ? (
            <Btn onClick={onOpenTemplates}>
              <Icon name="plus" className="h-4 w-4" /> افزودن
            </Btn>
          ) : (
            <Btn className="whitespace-nowrap" onClick={() => setEdit("new")}>
              <Icon name="plus" className="h-4 w-4" /> ثبت کارت جدید
            </Btn>
          )}
          <span className="basis-full text-[11px] leading-5 text-muted sm:basis-auto sm:flex-1">
            برای هر کارت، یادآور انقضا و کار تمدید در ۳۰ روز مانده به انقضا ساخته می‌شود.
          </span>
        </div>
      )}

      {cards.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="کارت‌های فعال" value={fa(stats.total - stats.expired)} tone="brand" />
          <Stat label="رو به انقضا" value={fa(stats.soon)} emoji="⏳" tone={stats.soon ? "amber" : "green"} />
          <Stat label="منقضی‌شده" value={fa(stats.expired)} emoji="⚠️" tone={stats.expired ? "red" : "green"} />
        </div>
      )}

      {cards.length === 0 ? (
        <Empty
          icon="card"
          title="هنوز کارت بانکی ثبت نشده"
          hint="اطلاعات کارتت را ثبت کن تا مثل موبایل‌بانک نمایش داده شود و پیش از انقضا یادآوری بگیری."
          action={
            <Btn onClick={() => setEdit("new")}>
              <Icon name="plus" className="h-4 w-4" /> ثبت اولین کارت بانکی
            </Btn>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <BankCardVisual key={card.id} card={card} onEdit={() => setEdit(card)} />
          ))}
        </div>
      )}

      <Modal open={edit !== undefined} onClose={() => setEdit(undefined)} title={edit === "new" ? "ثبت کارت بانکی جدید" : "ویرایش کارت بانکی"}>
        {edit !== undefined && <BankCardForm key={edit === "new" ? "new" : edit.id} initial={edit === "new" ? undefined : edit} onClose={() => setEdit(undefined)} />}
      </Modal>
    </section>
  );
}
