export const CREATOR_INFO = {
  initials: "РЖ",
  name: "Роман Железный",
  badge: "MediaKit 2027",
  bio: "Лайфстайл, обзоры заведений, авто и гаджеты. Снимаю динамичные Reels и TikTok, которые досматривают до конца.",
  location: "Брест · Минск · Вся Беларусь",
  status: "Открыт к рекламе и съёмкам на январь",
  socials: [
    { name: "Instagram Reels", val: "28.4K", color: "text-pink-400" },
    { name: "TikTok видео", val: "64.2K", color: "text-cyan-400" },
    { name: "Telegram канал", val: "6.8K", color: "text-sky-400" },
  ],
  bars: [
    { label: "Беларусь (Брест 46%, Минск 34%)", pct: "84%", color: "bg-violet-500" },
    { label: "Возраст 18–24 года (ядро)", pct: "58%", color: "bg-fuchsia-500" },
    { label: "Возраст 25–34 года", pct: "31%", color: "bg-cyan-400" },
  ],
};

export const AD_FORMATS = [
  { id: "stories", title: "Серия из 3–4 Stories", sub: "Нативный прогрев + кликабельная ссылка + закреп 24ч", price: 60 },
  { id: "reels", title: "Reels / TikTok под ключ", sub: "Сценарий, съёмка, динамичный монтаж и кросспостинг", price: 150, tag: "Хит" },
  { id: "insta-post", title: "Пост / карусель в Instagram", sub: "Фото-обзор или серия слайдов в ленте + активная отметка бренда", price: 85 },
  { id: "tg", title: "Пост в Telegram-канале", sub: "Личная рекомендация с фото/кружочком + 48ч в топе", price: 45 },
  { id: "visit", title: "Обзор заведения / выезд", sub: "Съёмка на локации в Бресте + исходники бренду", price: 190 },
];

export const AD_CASES = [
  { brand: "Кофейня в центре Бреста", format: "Reels + 3 Stories", res: "48 200 просмотров · +140 подписчиков бренду" },
  { brand: "Шоурум одежды BY", format: "TikTok + Telegram", res: "31 500 просмотров · 64 перехода по промокоду" },
  { brand: "Барбершоп / Бьюти-студия", format: "Обзор локации в Reels", res: "27 900 просмотров · 19 записей с отметкой" },
];

export const MEDIATECH_THEMES = {
  neon: { label: "Neon", ring: "from-violet-600 via-fuchsia-500 to-amber-400", badge: "bg-violet-500/15 border-violet-400/30 text-violet-300", bar: "bg-violet-500", active: "border-violet-500 bg-violet-500/10", btn: "from-violet-600 to-fuchsia-600", glow: "bg-violet-600/20" },
  cyber: { label: "CyberPunk", ring: "from-yellow-400 via-pink-500 to-cyan-400", badge: "bg-yellow-400/15 border-yellow-400/40 text-yellow-300", bar: "bg-yellow-400", active: "border-yellow-400 bg-yellow-400/10", btn: "from-yellow-400 via-pink-500 to-cyan-400", glow: "bg-yellow-400/15" },
  lime: { label: "Lime", ring: "from-lime-400 via-emerald-400 to-cyan-400", badge: "bg-lime-500/15 border-lime-400/30 text-lime-300", bar: "bg-lime-400", active: "border-lime-400 bg-lime-500/10", btn: "from-lime-500 to-emerald-600", glow: "bg-lime-500/15" },
  gold: { label: "Gold", ring: "from-amber-300 via-yellow-500 to-orange-500", badge: "bg-amber-500/15 border-amber-400/30 text-amber-300", bar: "bg-amber-400", active: "border-amber-400 bg-amber-500/10", btn: "from-amber-500 to-orange-600", glow: "bg-amber-500/15" },
  rose: { label: "Rose", ring: "from-rose-400 via-pink-400 to-amber-200", badge: "bg-rose-500/15 border-rose-400/30 text-rose-200", bar: "bg-rose-400", active: "border-rose-400 bg-rose-500/10", btn: "from-rose-400 to-pink-500", glow: "bg-rose-500/20" },
  lavender: { label: "Lavender", ring: "from-purple-300 via-indigo-400 to-pink-300", badge: "bg-purple-400/15 border-purple-300/30 text-purple-200", bar: "bg-purple-400", active: "border-purple-400 bg-purple-400/10", btn: "from-purple-400 to-indigo-400", glow: "bg-purple-400/20" },
  flora: { label: "Flora 🌸", ring: "from-pink-300 via-rose-400 to-emerald-300", badge: "bg-pink-400/15 border-pink-300/40 text-pink-200", bar: "bg-gradient-to-r from-pink-400 to-emerald-300", active: "border-pink-300 bg-pink-400/10", btn: "from-pink-400 via-rose-400 to-emerald-400", glow: "bg-pink-400/20" },
};

export type ThemeKey = keyof typeof MEDIATECH_THEMES;
