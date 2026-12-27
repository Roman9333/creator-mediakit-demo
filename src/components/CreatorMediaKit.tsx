import React, { useState, useRef, useEffect } from "react";
import { Check, MapPin, Eye, TrendingUp, Share2, Sparkles, SlidersHorizontal, Palette, Camera } from "lucide-react";
import { CREATOR_INFO, AD_FORMATS, AD_CASES, MEDIATECH_THEMES, ThemeKey } from "./CreatorData";
import { CreatorCalculator } from "./CreatorCalculator";
import { CreatorSettings, CreatorProfileState } from "./CreatorSettings";

const DEFAULT_STATE: CreatorProfileState = {
  name: CREATOR_INFO.name,
  bio: CREATOR_INFO.bio,
  location: CREATOR_INFO.location,
  status: CREATOR_INFO.status,
  avatar: "",
  ig: "28.4K",
  tt: "64.2K",
  tg: "6.8K",
  officialRb: true,
  unp: "УНП по запросу",
  prices: Object.fromEntries(AD_FORMATS.map((f) => [f.id, f.price])),
};

export function CreatorMediaKit() {
  const [themeKey, setThemeKey] = useState<ThemeKey>("cyber");
  const [editMode, setEditMode] = useState(false);
  const [data, setData] = useState<CreatorProfileState>(DEFAULT_STATE);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("mediakit_demo_v1");
      if (saved) setData({ ...DEFAULT_STATE, ...JSON.parse(saved) });
    } catch {}
  }, []);

  const updateData = (next: CreatorProfileState) => {
    setData(next);
    try { window.localStorage.setItem("mediakit_demo_v1", JSON.stringify(next)); } catch {}
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") updateData({ ...data, avatar: reader.result }); };
    reader.readAsDataURL(file);
  };

  const t = MEDIATECH_THEMES[themeKey];
  const initials = data.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "AK";

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-14">
      <div className="pointer-events-none fixed inset-0 overflow-hidden"><div className={`absolute -top-32 left-1/2 -translate-x-1/2 h-80 w-[520px] rounded-full ${t.glow} blur-[120px] transition-colors duration-500`} /></div>
            {themeKey === "flora" && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden select-none opacity-25 text-2xl sm:text-4xl">
          <span className="absolute top-12 left-6 animate-pulse">🌸</span>
          <span className="absolute top-36 right-10">🌷</span>
          <span className="absolute top-1/2 left-4">🌺</span>
          <span className="absolute bottom-32 right-8 animate-pulse">🌸</span>
          <span className="absolute bottom-14 left-12">🌿</span>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />

           <main className="relative mx-auto max-w-2xl px-4 pt-6 sm:pt-10 space-y-4">
        <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
              <span>{data.status}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => setEditMode(!editMode)} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium ${editMode ? t.badge : "border-white/10 bg-white/5 text-zinc-300"}`}>
                <SlidersHorizontal className="h-3.5 w-3.5" /><span>Настроить</span>
              </button>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="inline-flex items-center gap-1 rounded-xl bg-white/5 border border-white/10 px-2.5 py-1 text-xs">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1.5">
            <Palette className="h-3.5 w-3.5 text-zinc-400 mx-1" />
            {(Object.keys(MEDIATECH_THEMES) as ThemeKey[]).map((k) => (
              <button key={k} type="button" onClick={() => setThemeKey(k)} className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${themeKey === k ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"}`}>
                {MEDIATECH_THEMES[k].label}
              </button>
            ))}
          </div>
        </div>

        {editMode && <CreatorSettings data={data} onChange={updateData} onPickPhoto={() => fileRef.current?.click()} onClose={() => setEditMode(false)} />}

        <section className="rounded-3xl border border-white/10 bg-zinc-900/90 p-6 shadow-2xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <button type="button" onClick={() => fileRef.current?.click()} className={`group relative h-20 w-20 shrink-0 rounded-2xl bg-gradient-to-tr ${t.ring} p-[2px] overflow-hidden`}>
              {data.avatar ? <img src={data.avatar} alt={data.name} className="h-full w-full rounded-[14px] object-cover" /> : <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-zinc-950 text-2xl font-bold">{initials}</div>}
              <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition text-white"><Camera className="h-5 w-5" /></span>
            </button>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl sm:text-2xl font-bold">{data.name}</h1><span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${t.badge}`}>{CREATOR_INFO.badge}</span></div>
              <p className="text-sm text-zinc-400">{data.bio}</p>
              <div className="flex items-center gap-1 pt-1 text-xs text-zinc-400"><MapPin className="h-3.5 w-3.5" /><span>{data.location}</span></div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { name: "Instagram Reels", val: data.ig, color: "text-pink-400" },
              { name: "TikTok видео", val: data.tt, color: "text-cyan-400" },
              { name: "Telegram канал", val: data.tg, color: "text-sky-400" },
            ].map((s) => (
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
              <div className="rounded-2xl bg-black/40 border border-white/5 p-3"><div className="flex items-center gap-1 text-xs text-zinc-400"><Eye className="h-3.5 w-3.5" />Ср. Reels</div><div className="mt-1 text-lg font-bold">18–45K</div></div>
              <div className="rounded-2xl bg-black/40 border border-white/5 p-3"><div className="flex items-center gap-1 text-xs text-zinc-400"><Sparkles className="h-3.5 w-3.5" />ER</div><div className="mt-1 text-lg font-bold text-emerald-400">9.4%</div></div>
            </div>
            <p className="text-xs text-zinc-400">Живая локальная аудитория без накруток — высокий отклик на обзоры заведений, услуг и брендов.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 space-y-3">
            <span className="text-xs uppercase tracking-wider text-zinc-400">География и возраст</span>
            {CREATOR_INFO.bars.map((b) => (
              <div key={b.label} className="space-y-1 text-xs">
                <div className="flex justify-between text-zinc-300"><span>{b.label}</span><span className="font-semibold">{b.pct}</span></div>
                <div className="h-2 rounded-full bg-white/5 overflow-hidden"><div className={`h-full ${t.bar} transition-all duration-500`} style={{ width: b.pct }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Недавние коллаборации</h2><span className="text-xs text-zinc-400">Реальные показатели</span></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {AD_CASES.map((c) => (
              <div key={c.brand} className="rounded-2xl border border-white/10 bg-black/40 p-3.5 space-y-1">
                <div className="text-[11px] font-medium text-zinc-300">{c.format}</div>
                <div className="text-xs font-semibold">{c.brand}</div>
                <div className="text-[11px] text-zinc-400">{c.res}</div>
              </div>
            ))}
          </div>
        </section>
                {data.officialRb && (
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
            <span>Работаю официально в РБ · НПД / ИП · Реестр МАРТ · чек и договор</span>
            <span className="shrink-0 rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              {data.unp || "РБ · Легально"}
            </span>
          </div>
        )}
        <CreatorCalculator themeKey={themeKey} prices={data.prices} />

        <footer className="pt-4 space-y-2 text-center text-xs text-zinc-500">
          <div>
            Сделано в Бресте ·{" "}
            <a
              href="https://roman-web-brest.bolt.host"
              target="_blank"
              rel="noreferrer"
              className="text-zinc-400 hover:text-white underline underline-offset-4"
            >
              @roman.web.brest
            </a>
          </div>
          <p className="max-w-lg mx-auto text-[11px] leading-relaxed text-zinc-600">
            Демонстрационный проект (образец интерфейса и калькулятора). Указанные показатели, цены и кейсы носят ознакомительный характер и не являются рекламой или публичной офертой (ст. 407 ГК РБ).
          </p>
        </footer>
      </main>
    </div>
  );
}
