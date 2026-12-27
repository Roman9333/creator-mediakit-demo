export const CREATOR_INFO = {
  initials: "AK",
  name: "Артём Ковалёв",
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
  { id: "tg", title: "Пост в Telegram-канале", sub: "Личная рекомендация с фото/кружочком + 48ч в топе", price: 45 },
  { id: "visit", title: "Обзор заведения / выезд", sub: "Съёмка на локации в Бресте + исходники бренду", price: 190 },
];

export const AD_CASES = [
  { brand: "Кофейня в центре Бреста", format: "Reels + 3 Stories", res: "48 200 просмотров · +140 подписчиков бренду" },
  { brand: "Шоурум одежды BY", format: "TikTok + Telegram", res: "31 500 просмотров · 64 перехода по промокоду" },
  { brand: "Барбершоп / Бьюти-студия", format: "Обзор локации в Reels", res: "27 900 просмотров · 19 записей с отметкой" },
];
