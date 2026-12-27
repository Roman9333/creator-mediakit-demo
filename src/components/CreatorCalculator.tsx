import React, { useState } from "react";
import { Check, Gift } from "lucide-react";
import { AD_FORMATS, MEDIATECH_THEMES, ThemeKey } from "./CreatorData";

interface Props {
  themeKey: ThemeKey;
  prices: Record<string, number>;
}

export function CreatorCalculator({ themeKey, prices }: Props) {
  const [selected, setSelected] = useState<string[]>(["reels"]);
  const [barter, setBarter] = useState(false);
  const [brand, setBrand] = useState("");
  const [contact, setContact] = useState("");
  const [brief, setBrief] = useState("");
  const [sent, setSent] = useState(false);

  const t = MEDIATECH_THEMES[themeKey];
  const toggle = (id: string) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const chosen = AD_FORMATS.filter((f) => selected.includes(f.id));
  const raw = chosen.reduce((s, f) => s + (prices[f.id] ?? f.price), 0);
  const disc = chosen.length >= 2 ? Math.round(raw * 0.1) : 0;
  const total = barter ? 0 : raw - disc;

  return (
    <section id="calc" className="rounded-3xl border border-white/15 bg-zinc-900/85 p-5 sm:p-6 space-y-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-lg font-bold">Калькулятор интеграции</h2><p className="text-xs text-zinc-400">От 2 форматов действует скидка 10%</p></div>
        <button type="button" onClick={() => setBarter(!barter)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${barter ? "border-amber-400/50 bg-amber-500/15 text-amber-200" : "border-white/10 bg-white/5 text-zinc-300"}`}>
          <Gift className="h-3.5 w-3.5" />{barter ? "Выбран бартер" : "Предложить бартер"}
        </button>
      </div>

      <div className="space-y-2">
        {AD_FORMATS.map((f) => {
          const active = selected.includes(f.id);
          const price = prices[f.id] ?? f.price;
          return (
            <button key={f.id} type="button" onClick={() => toggle(f.id)} className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${active ? t.active : "border-white/10 bg-white/[0.02]"}`}>
              <div>
                <div className="flex items-center gap-2"><span className="text-sm font-semibold">{f.title}</span>{f.tag && <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${t.badge}`}>{f.tag}</span>}</div>
                <p className="text-xs text-zinc-400 mt-0.5">{f.sub}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0"><span className="text-sm font-bold">{barter ? "Бартер" : `${price} BYN`}</span><span className={`flex h-5 w-5 items-center justify-center rounded-md border ${active ? "border-white bg-white text-black" : "border-white/20"}`}>{active && <Check className="h-3.5 w-3.5" />}</span></div>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/50 p-4 flex items-center justify-between">
        <div><div className="text-xs text-zinc-400">Выбрано: {chosen.length} {!barter && disc > 0 && <span className="text-emerald-400">(скидка −{disc} BYN)</span>}</div><div className="text-[11px] text-zinc-500 mt-0.5">{barter ? "Бартер от 100 BYN" : "Готовность 2–4 дня"}</div></div>
        <div className="text-right"><div className="text-[11px] text-zinc-400">Итого</div><div className="text-xl font-extrabold">{barter ? "Бартер" : `${total} BYN`}</div></div>
      </div>

      {sent ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center space-y-1">
          <div className="text-sm font-semibold text-emerald-300">Заявка отправлена!</div>
          <p className="text-xs text-zinc-300">Блогер получил запрос ({barter ? "бартер" : `${total} BYN`}) в Telegram.</p>
          <button type="button" onClick={() => setSent(false)} className="text-xs text-zinc-300 underline">Новый расчёт</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (brand.trim() && contact.trim()) setSent(true); }} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="text" required value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Бренд или заведение" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:outline-none" />
            <input type="text" required value={contact} onChange={(e) => setContact(e.target.value)} placeholder="@telegram или телефон" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:outline-none" />
          </div>
          <textarea rows={2} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Коротко о задаче (необязательно)" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:outline-none" />
          <button type="submit" className={`w-full rounded-xl bg-gradient-to-r ${t.btn} py-3 text-sm font-semibold text-zinc-950 shadow-lg transition`}>Отправить запрос на рекламу</button>
        </form>
      )}
    </section>
  );
}
