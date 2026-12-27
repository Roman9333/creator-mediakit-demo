import React from "react";
import { Camera } from "lucide-react";
import { AD_FORMATS } from "./CreatorData";

export interface CreatorProfileState {
  name: string;
  bio: string;
  location: string;
  status: string;
  avatar: string;
  ig: string;
  tt: string;
  tg: string;
  prices: Record<string, number>;
}

interface Props {
  data: CreatorProfileState;
  onChange: (next: CreatorProfileState) => void;
  onPickPhoto: () => void;
  onClose: () => void;
}

export function CreatorSettings({ data, onChange, onPickPhoto, onClose }: Props) {
  return (
    <section className="rounded-2xl border border-white/15 bg-zinc-900/95 p-4 space-y-3 shadow-xl">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Режим блогера (живая настройка)</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onPickPhoto} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/15 px-2.5 py-1 text-xs font-medium text-white">
            <Camera className="h-3.5 w-3.5" /><span>Сменить фото</span>
          </button>
          <button type="button" onClick={onClose} className="text-xs text-zinc-400 hover:text-white">Готово</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input type="text" value={data.name} onChange={(e) => onChange({ ...data, name: e.target.value })} placeholder="Имя блогера" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white focus:outline-none" />
        <input type="text" value={data.location} onChange={(e) => onChange({ ...data, location: e.target.value })} placeholder="Город / география" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white focus:outline-none" />
      </div>

      <input type="text" value={data.bio} onChange={(e) => onChange({ ...data, bio: e.target.value })} placeholder="Описание блога" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white focus:outline-none" />
      <input type="text" value={data.status} onChange={(e) => onChange({ ...data, status: e.target.value })} placeholder="Статус в верхней плашке" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white focus:outline-none" />

      <div className="grid grid-cols-3 gap-2">
        <label className="rounded-xl border border-white/10 bg-black/40 p-2 text-[11px] text-zinc-400">Instagram<input type="text" value={data.ig} onChange={(e) => onChange({ ...data, ig: e.target.value })} className="mt-1 w-full bg-transparent text-xs font-bold text-white focus:outline-none" /></label>
        <label className="rounded-xl border border-white/10 bg-black/40 p-2 text-[11px] text-zinc-400">TikTok<input type="text" value={data.tt} onChange={(e) => onChange({ ...data, tt: e.target.value })} className="mt-1 w-full bg-transparent text-xs font-bold text-white focus:outline-none" /></label>
        <label className="rounded-xl border border-white/10 bg-black/40 p-2 text-[11px] text-zinc-400">Telegram<input type="text" value={data.tg} onChange={(e) => onChange({ ...data, tg: e.target.value })} className="mt-1 w-full bg-transparent text-xs font-bold text-white focus:outline-none" /></label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {AD_FORMATS.map((f) => (
          <label key={f.id} className="rounded-xl border border-white/10 bg-black/40 p-2 text-[11px] text-zinc-400">
            <div className="truncate">{f.title}</div>
            <input type="number" value={data.prices[f.id]} onChange={(e) => onChange({ ...data, prices: { ...data.prices, [f.id]: Number(e.target.value) || 0 } })} className="mt-1 w-full bg-transparent text-xs font-bold text-white focus:outline-none" />
          </label>
        ))}
      </div>
    </section>
  );
}
