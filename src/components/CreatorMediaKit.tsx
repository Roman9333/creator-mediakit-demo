import React, { useState } from "react";
import { Check, MapPin, Eye, TrendingUp, Gift, Share2, Sparkles } from "lucide-react";
import { CREATOR_INFO, AD_FORMATS, AD_CASES } from "./CreatorData";

export function CreatorMediaKit() {
  const [selected, setSelected] = useState<string[]>(["reels"]);
  const [barter, setBarter] = useState(false);
  const [brand, setBrand] = useState("");
  const [contact, setContact] = useState("");
  const [brief, setBrief] = useState("");
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggle = (id: string) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const chosen = AD_FORMATS.filter((f) => selected.includes(f.id));
  const raw = chosen.reduce((s, f) => s + f.price, 0);
  const disc = chosen.length >= 2 ? Math.round(raw * 0.1) : 0;
  const total = barter ? 0 : raw - disc;

  const copyUrl = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-14 selection:bg-violet-500/30">
      <main className="mx-auto max-w-2xl px-4 pt-6 sm:pt-10 space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{CREATOR_INFO.status}</span>
          </div>
          <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1 text-xs font-medium">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? "Скопировано" : "Поделиться"}
          </button>
        </div>

        <section className="rounded-3xl border border-white/10 bg-zinc-900/90 p-6 shadow-2xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="h-20 w-20 shrink-0 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-amber-400 p-[2px]">
              <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-zinc-950 text-2xl font-bold">{CREATOR_INFO.initials}</div>
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold">{CREATOR_INFO.name}</h1>
                <span className="rounded-full bg-violet-500/15 border border-violet-400/30 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">{CREATOR_INFO.badge}</span>
              </div>
              <p className="text-sm text-zinc-400">{CREATOR_INFO.bio}</p>
              <div className="flex items-center gap-1 pt-1 text-xs text-zinc-400"><MapPin className="h-3.5 w-3.5 text-violet-400" /><span>{CREATOR_INFO.location}</span></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {CREATOR_INFO.socials.map((s) => (
              <a key={s.name} href="#calc" className="rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] p-3.5 transition">
                <div className={`text-base sm:text-lg font-bold ${s.color}`}>{s.val}</div>
                <div className="text-[11px] text-zinc-400 mt-1">{s.name}</div>
              </a>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 space-y-3">
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wider text-zinc-400">Охваты и ER</span><TrendingUp className="h-4 w-4 text-emerald-400" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/40 border border-white/5 p-3"><div className="flex items-center gap-1 text-xs text-zinc-400"><Eye className="h-3.5 w-3.5 text-violet-400" />Ср. Reels</div><div className="mt-1 text-lg font-bold">18–45K</div></div>
              <div className="rounded-2xl bg-black/40 border border-white/5 p-3"><div className="flex items-center gap-1 text-xs text-zinc-400"><Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />ER</div><div className="mt-1 text-lg font-bold text-emerald-400">9.4%</div></div>
            </div>
            <p className="text-xs text-zinc-400">Живая локальная аудитория без накруток — высокий отклик на обзоры заведений, услуг и брендов.</p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 space-y-3">
            <span className="text-xs uppercase tracking-wider text-zinc-400">География и возраст</span>
            {CREATOR_INFO.bars.map((b) => (
              <div key={b.label} className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300"><span>{b.label}</span><span className="font-semibold">{b.pct}</span></div>
                <div className="h-2 rounded-full bg-white/5 overflow-hidden"><div className={`h-full ${b.color}`} style={{ width: b.pct }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Недавние коллаборации</h2><span className="text-xs text-zinc-400">Реальные показатели</span></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {AD_CASES.map((c) => (
              <div key={c.brand} className="rounded-2xl border border-white/10 bg-black/40 p-3.5 space-y-1">
                <div className="text-[11px] font-medium text-violet-300">{c.format}</div>
                <div className="text-xs font-semibold">{c.brand}</div>
                <div className="text-[11px] text-zinc-400">{c.res}</div>
              </div>
            ))}
          </div>
        </section>

        <section id="calc" className="rounded-3xl border border-violet-500/30 bg-zinc-900/85 p-5 sm:p-6 space-y-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-lg font-bold">Калькулятор интеграции</h2><p className="text-xs text-zinc-400">От 2 форматов действует скидка 10%</p></div>
            <button type="button" onClick={() => setBarter(!barter)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium ${barter ? "border-amber-400/50 bg-amber-500/15 text-amber-200" : "border-white/10 bg-white/5 text-zinc-300"}`}><Gift className="h-3.5 w-3.5" />{barter ? "Выбран бартер" : "Предложить бартер"}</button>
          </div>

          <div className="space-y-2">
            {AD_FORMATS.map((f) => {
              const active = selected.includes(f.id);
              return (
                <button key={f.id} type="button" onClick={() => toggle(f.id)} className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 ${active ? "border-violet-500 bg-violet-500/10" : "border-white/10 bg-white/[0.02]"}`}>
                  <div>
                    <div className="flex items-center gap-2"><span className="text-sm font-semibold">{f.title}</span>{f.tag && <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-300">{f.tag}</span>}</div>
                    <p className="text-xs text-zinc-400 mt-0.5">{f.sub}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0"><span className="text-sm font-bold">{barter ? "Бартер" : `${f.price} BYN`}</span><span className={`flex h-5 w-5 items-center justify-center rounded-md border ${active ? "border-violet-400 bg-violet-500 text-white" : "border-white/20"}`}>{active && <Check className="h-3.5 w-3.5" />}</span></div>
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
              <button type="button" onClick={() => setSent(false)} className="text-xs text-violet-300 underline">Новый расчёт</button>
            </div>
                   ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (brand.trim() && contact.trim()) setSent(true); }} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input type="text" required value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Бренд или заведение" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none" />
                <input type="text" required value={contact} onChange={(e) => setContact(e.target.value)} placeholder="@telegram или телефон" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none" />
              </div>
              <textarea rows={2} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Коротко о задаче (необязательно)" className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none" />
              <button type="submit" className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3 text-sm font-semibold shadow-lg">Отправить запрос на рекламу</button>
            </form>
          )}
        </section>

        <footer className="pt-2 text-center text-xs text-zinc-500">
          Сделано в Бресте ·{" "}
          <a href="https://roman-web-brest.bolt.host" target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-violet-300 underline">@roman.web.brest</a>
        </footer>
      </main>
    </div>
  );
}


