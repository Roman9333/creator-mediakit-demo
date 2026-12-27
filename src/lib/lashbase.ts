import { z } from "zod";

export const clientSchema = z.object({
  id: z.string(),
  name: z.string(),
  instagram: z.string(),
  phone: z.string(),
  curl: z.string(),
  length: z.string(),
  thickness: z.string(),
  effect: z.string(),
  note: z.string(),
  lastVisit: z.string(),
  lastDialogue: z.string().default(""),
  visits: z.number(),
  tone: z.number(),
  duration: z.union([z.literal(90), z.literal(120), z.literal(150), z.literal(180)]).default(120),
  channel: z.enum(["Instagram", "Viber", "Телефон"]).default("Instagram"),
});
export type Client = z.infer<typeof clientSchema>;
export const serviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().nonnegative(),
  duration: z.number().positive(),
});
export type Service = z.infer<typeof serviceSchema>;
export const appointmentSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  serviceId: z.string(),
  date: z.string(),
  time: z.string(),
  price: z.number(),
  duration: z.number().positive().optional(),
  status: z.enum(["Ожидается", "Выполнено", "Отмена"]),
});
export type Appointment = z.infer<typeof appointmentSchema>;
export const timeRangeSchema = z
  .object({
    start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
    end: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
  })
  .refine((r) => r.start < r.end);
export type TimeRange = z.infer<typeof timeRangeSchema>;

export const dayScheduleSchema = z
  .object({
    mode: z.enum(["full", "afternoon", "morning", "custom", "off"]),
    start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
    end: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u),
    ranges: z.array(timeRangeSchema).max(3).optional(),
  })
  .refine((day) => day.mode === "off" || day.start < day.end);
export type DaySchedule = z.infer<typeof dayScheduleSchema>;

export const storeSchema = z.object({
  clients: z.array(clientSchema),
  services: z.array(serviceSchema),
  appointments: z.array(appointmentSchema),
  daysOff: z.array(z.string()).default([]),
  schedules: z.record(z.string(), dayScheduleSchema).default({}),
});
export type Store = z.infer<typeof storeSchema>;
export function dateKey(date: Date): string {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dayOffset(now: Date, days: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}
export function daysSince(date: string, now: Date): number {
  return Math.max(
    0,
    Math.floor((new Date(dateKey(now)).getTime() - new Date(date).getTime()) / 86_400_000),
  );
}
export function clientStatus(client: Client, appointments: Array<Appointment>, now: Date): string {
  if (
    appointments.some(
      (item) =>
        item.clientId === client.id && item.status === "Ожидается" && item.date >= dateKey(now),
    )
  ) {
    return "Записана";
  }
  if (client.visits < 2) {
    return "Новая клиентка";
  }
  if (client.lastVisit.length > 0 && daysSince(client.lastVisit, now) >= 21) {
    return "Пора на коррекцию";
  }
  return "Постоянная клиентка";
}
export function matchesClient(client: Client, query: string): boolean {
  const text = query.trim().toLocaleLowerCase();
  const phone = text.replaceAll(/[^\d]/gu, "");
  return (
    `${client.name} @${client.instagram} ${client.phone}`.toLocaleLowerCase().includes(text) ||
    (phone.length > 0 && client.phone.replaceAll(/[^\d]/gu, "").includes(phone))
  );
}
export interface MonthlyStats {
  revenue: number;
  count: number;
  average: number;
}
export function monthlyStats(appointments: Array<Appointment>, now: Date): MonthlyStats {
  const completed = appointments.filter(
    (item) => item.status === "Выполнено" && item.date.slice(0, 7) === dateKey(now).slice(0, 7),
  );
  const revenue = completed.reduce((sum, item) => sum + item.price, 0);
  return {
    revenue,
    count: completed.length,
    average: completed.length === 0 ? 0 : revenue / completed.length,
  };
}
export function reminder(name: string, date: string, time: string, service: string): string {
  return `Привет, ${name.split(" ")[0] ?? name}! 🌸 Напоминаю о нашей записи ${new Date(`${date}T12:00:00`).toLocaleDateString("ru-RU")} в ${time} на ${service}. Буду ждать тебя! Мастер Яна, Брест 💕`;
}
export function createDemo(now: Date): Store {
  const names = [
    "Алина Ковальчук",
    "Екатерина Мороз",
    "Анна Савицкая",
    "Виктория Павлова",
    "Дарья Новик",
    "Ольга Климчук",
    "Полина Жук",
    "Анастасия Левчук",
  ];
  const handles = [
    "alina_brest",
    "kate.lash_by",
    "anna.savitskaya",
    "vika.pavlova",
    "dasha.novik",
    "olga_klim",
    "polina.zhuk",
    "nastya.levchuk",
  ];
  const notes = [
    "Чувствительные глаза. Любит латте без сахара ☕",
    "Любит выраженный эффект, без склеек",
    "Предпочитает естественный образ",
    "Аллергия на патчи — использую ленту",
    "Любит поспать во время процедуры 😴",
    "Ламинирование: состав InLei, выдержка 10 мин",
    "Не любит слишком длинные ресницы",
    "Всегда приходит вовремя. Любит музыку",
  ];
  const offsets = [-26, -8, -24, -12, -30, -15, -6, -28];
  const clients = names.map((name, index) => ({
    id: `c${String(index)}`,
    name,
    instagram: handles[index] ?? "",
    phone: `+375 ${index % 2 === 0 ? "29" : "33"} ${String(631 + index * 23)} ${String(24 + index)} ${String(58 + index)}`,
    curl: index % 3 === 0 ? "D" : "C",
    length: index % 2 === 0 ? "8–12" : "7–11",
    thickness: "0.07",
    effect:
      index === 5
        ? "Ламинирование"
        : index % 3 === 0
          ? "Лисий"
          : index % 3 === 1
            ? "Кукольный"
            : "Натуральный",
    note: notes[index] ?? "",
    lastVisit: dayOffset(now, offsets[index] ?? -7),
    lastDialogue: "",
    visits: 3 + index,
    tone: index % 4,
    duration: 120,
    channel: "Instagram",
  }));
  const services = [
    { id: "s0", name: "Классика", price: 55, duration: 90 },
    { id: "s1", name: "2D", price: 65, duration: 120 },
    { id: "s2", name: "3D", price: 75, duration: 150 },
    { id: "s3", name: "Ламинирование ресниц", price: 50, duration: 60 },
    { id: "s4", name: "Снятие", price: 15, duration: 20 },
  ];
  const appointments: Array<Appointment> = [
    {
      id: "a0",
      clientId: "c1",
      serviceId: "s1",
      date: dateKey(now),
      time: "10:00",
      price: 65,
      status: "Ожидается",
    },
    {
      id: "a1",
      clientId: "c3",
      serviceId: "s2",
      date: dateKey(now),
      time: "13:00",
      price: 75,
      status: "Ожидается",
    },
    {
      id: "a2",
      clientId: "c6",
      serviceId: "s3",
      date: dateKey(now),
      time: "16:00",
      price: 50,
      status: "Ожидается",
    },
    {
      id: "a3",
      clientId: "c2",
      serviceId: "s0",
      date: dayOffset(now, 1),
      time: "11:00",
      price: 55,
      status: "Ожидается",
    },
  ];
  for (let index = 0; index < 18; index += 1) {
    const service = services[index % 4];
    if (service !== undefined) {
      appointments.push({
        id: `h${String(index)}`,
        clientId: `c${String(index % 8)}`,
        serviceId: service.id,
        date: `${dateKey(now).slice(0, 7)}-${String(Math.max(1, now.getDate() - (index % 5) - 1)).padStart(2, "0")}`,
        time: "10:00",
        price: service.price,
        status: "Выполнено",
      });
    }
  }
  return storeSchema.parse({ clients, services, appointments, daysOff: [], schedules: {} });
}

export type ClientFilter = "Все" | "Пора на коррекцию" | "Постоянные" | "Новые";
export type ClientSort = "visit" | "name" | "visits";
export function selectClients(
  store: Store,
  query: string,
  filter: ClientFilter,
  sort: ClientSort,
  now: Date,
): Array<Client> {
  return store.clients
    .filter(
      (client) =>
        matchesClient(client, query) &&
        (filter === "Все" ||
          (filter === "Пора на коррекцию" &&
            clientStatus(client, store.appointments, now) === filter) ||
          (filter === "Постоянные" && client.visits >= 2) ||
          (filter === "Новые" && client.visits < 2)),
    )
    .toSorted((first, second) =>
      sort === "name"
        ? first.name.localeCompare(second.name, "ru")
        : sort === "visits"
          ? second.visits - first.visits
          : second.lastVisit.localeCompare(first.lastVisit),
    );
}
export function timeMinutes(time: string): number {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}
export function dayRanges(day: DaySchedule): Array<TimeRange> {
  if (day.mode === "off") {
    return [];
  }
  if (day.mode === "custom" && day.ranges && day.ranges.length > 0) {
    return day.ranges;
  }
  return [{ start: day.start, end: day.end }];
}

export function isAvailable(
  store: Store,
  date: string,
  time: string,
  duration: number,
  ignoredId = "",
): boolean {
  const start = timeMinutes(time);
  const day = scheduleFor(store, date);
  const ranges = dayRanges(day);
  const fitsRange = ranges.some(
    (r) => start >= timeMinutes(r.start) && start + duration <= timeMinutes(r.end),
  );
  return (
    Number.isFinite(start) &&
    duration > 0 &&
    fitsRange &&
    !store.appointments.some((item) => {
      const occupied = timeMinutes(item.time);
      const length = appointmentDuration(store, item);
      return (
        item.id !== ignoredId &&
        item.date === date &&
        item.status !== "Отмена" &&
        start < occupied + length &&
        start + duration > occupied
      );
    })
  );
}

export interface ImportContact {
  name: string;
  instagram: string;
  phone: string;
  note: string;
  lastDialogue: string;
}
function contactFromText(text: string): ImportContact {
  const instagram =
    /@([\w.]+)/u.exec(text)?.[1] ?? /instagram\.com\/([\w.]+)/u.exec(text)?.[1] ?? "";
  const phone = /\+?375[\s()-]*(?:29|33|25|44)[\s\d()-]{7,16}/u.exec(text)?.[0]?.trim() ?? "";
  const clean = text
    .replaceAll(/@([\w.]+)|https?:\/\/\S+|\+?375[\s()-]*(?:29|33|25|44)[\s\d()-]{7,16}/gu, "")
    .replaceAll(/^[\s\d.)•-]+/gu, "")
    .trim();
  const parts = clean.split(/\s*[:;|—–]\s*/u);
  const name = parts[0]?.trim() ?? "";
  return {
    name: name.length > 0 ? name : instagram.length > 0 ? instagram : phone,
    instagram,
    phone,
    note: parts.slice(1).join("; "),
    lastDialogue: "",
  };
}
export function parseContacts(text: string): Array<ImportContact> {
  return text
    .split(/\r?\n/u)
    .filter((line) => line.trim().length > 0)
    .map((line) => contactFromText(line))
    .filter((item) => item.name.length > 0);
}
type JsonValue = string | number | boolean | null | Array<JsonValue> | { [key: string]: JsonValue };
function decodeInstagram(text: string): string {
  try {
    if (/[ÐÑ]/u.test(text)) {
      return new TextDecoder().decode(
        Uint8Array.from(Array.from(text), (char) => char.codePointAt(0) ?? 0),
      );
    }
  } catch {
    return text;
  }
  return text;
}
export function parseInstagram(text: string): Array<ImportContact> {
  const root: JsonValue = z.json().parse(JSON.parse(text));
  const contacts: Array<ImportContact> = [];
  function walk(value: JsonValue): void {
    const array = z.array(z.json()).safeParse(value);
    if (array.success) {
      array.data.forEach((item) => {
        walk(item);
      });
      return;
    }
    const record = z.record(z.string(), z.json()).safeParse(value);
    if (!record.success) {
      return;
    }
    const thread = z
      .object({
        title: z.string().optional(),
        participants: z.array(z.object({ name: z.string(), username: z.string().optional() })),
        messages: z.array(z.object({ timestamp_ms: z.number().optional() })).default([]),
      })
      .safeParse(record.data);
    if (thread.success) {
      const timestamp = Math.max(
        0,
        ...thread.data.messages.map((message) => message.timestamp_ms ?? 0),
      );
      const title = thread.data.title;
      const people =
        title !== undefined && title.length > 0
          ? [
              {
                name: title,
                username: thread.data.participants.find((person) => person.name === title)
                  ?.username,
              },
            ]
          : thread.data.participants;
      people.forEach((person) => {
        const decoded = decodeInstagram(person.name);
        const contact = contactFromText(decoded);
        contacts.push({
          ...contact,
          instagram: person.username ?? contact.instagram,
          note: "Импорт из Instagram",
          lastDialogue: timestamp > 0 ? dateKey(new Date(timestamp)) : "",
        });
      });
      return;
    }
    Object.values(record.data).forEach((item) => {
      walk(item);
    });
  }
  walk(root);
  return contacts;
}
export interface ImportResult {
  clients: Array<Client>;
  added: number;
  duplicates: number;
}
export function mergeContacts(
  existing: Array<Client>,
  contacts: Array<ImportContact>,
): ImportResult {
  const clients = [...existing];
  let added = 0;
  let duplicates = 0;
  for (const contact of contacts) {
    const handle = contact.instagram.replaceAll("@", "").toLowerCase();
    const phone = contact.phone.replaceAll(/\D/gu, "");
    const duplicate = clients.some(
      (client) =>
        (handle.length > 0 && client.instagram.toLowerCase() === handle) ||
        (phone.length > 0 && client.phone.replaceAll(/\D/gu, "") === phone) ||
        (handle.length === 0 &&
          phone.length === 0 &&
          client.name.toLocaleLowerCase() === contact.name.toLocaleLowerCase()),
    );
    if (duplicate) {
      duplicates += 1;
      continue;
    }
    clients.push({
      id: crypto.randomUUID(),
      name: contact.name,
      instagram: handle,
      phone: contact.phone,
      note: contact.note,
      lastDialogue: contact.lastDialogue,
      curl: "",
      length: "",
      thickness: "",
      effect: "",
      lastVisit: "",
      visits: 0,
      tone: clients.length % 4,
      duration: 120,
      channel: "Instagram",
    });
    added += 1;
  }
  return { clients, added, duplicates };
}
export function clientsCsv(clients: Array<Client>): string {
  const rows = [
    [
      "Имя",
      "Instagram",
      "Телефон",
      "Последний визит",
      "Визитов",
      "Заметки",
      "Дата диалога",
      "Изгиб",
      "Длина",
      "Толщина",
      "Эффект",
      "Длительность, мин.",
      "Канал связи",
    ],
    ...clients.map((client) => [
      client.name,
      client.instagram,
      client.phone,
      client.lastVisit,
      String(client.visits),
      client.note,
      client.lastDialogue,
      client.curl,
      client.length,
      client.thickness,
      client.effect,
      String(client.duration),
      client.channel,
    ]),
  ];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map(
            (value) =>
              '"' + (/^[=+@-]/u.test(value) ? "'" : "") + value.replaceAll('"', '""') + '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}

export function scheduleFor(store: Store, date: string): DaySchedule {
  return (
    store.schedules[date] ??
    (store.daysOff.includes(date)
      ? { mode: "off", start: "09:00", end: "20:00" }
      : { mode: "full", start: "09:00", end: "20:00" })
  );
}
export function appointmentDuration(store: Store, item: Appointment): number {
  return (
    item.duration ??
    store.clients.find((client) => client.id === item.clientId)?.duration ??
    store.services.find((service) => service.id === item.serviceId)?.duration ??
    120
  );
}
export function minutesTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
 export function freeTimes(store: Store, date: string, duration: number, now: Date): Array<string> {
  const day = scheduleFor(store, date);
  const result: Array<string> = [];
  if (date < dateKey(now) || day.mode === "off") {
    return result;
  }
  for (const r of dayRanges(day)) {
    for (
      let minute = timeMinutes(r.start);
      minute + duration <= timeMinutes(r.end);
      minute += 30
    ) {
      const time = minutesTime(minute);
      if (
        (date !== dateKey(now) || minute > now.getHours() * 60 + now.getMinutes()) &&
        isAvailable(store, date, time, duration) &&
        !result.includes(time)
      ) {
        result.push(time);
      }
    }
  }
  return result.toSorted();
}

export function freeWindowsText(store: Store, duration: number, now: Date, name = ""): string {
  const lines: Array<string> = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const date = dayOffset(now, offset);
    const times = freeTimes(store, date, duration, now);
    if (times.length > 0) {
      lines.push(
        `${new Date(`${date}T12:00:00`).toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "long" })}: ${times.join(", ")}`,
      );
    }
  }
  return `${name.length > 0 ? `Привет, ${name.split(" ")[0] ?? name}!` : "Привет!"} 🌸 Мои свободные окошки на ближайшие 7 дней (процедура ${String(duration)} мин.):\n\n${lines.length > 0 ? lines.join("\n") : "Пока подходящих окошек нет — давай подберём другую дату."}\n\nВремя — варианты начала, выберем одно удобное для тебя. С заботой, Яна 💕`;
}
export function contactLink(client: Client, channel: Client["channel"]): string {
  const phone = client.phone.replaceAll(/[^+\d]/gu, "");
  if (channel === "Instagram") {
    return /^[\w.]+$/u.test(client.instagram)
      ? `https://ig.me/m/${encodeURIComponent(client.instagram)}`
      : "";
  }
  if (!/^\+?\d{10,15}$/u.test(phone)) {
    return "";
  }
  return channel === "Viber" ? `viber://chat?number=${encodeURIComponent(phone)}` : `tel:${phone}`;
}
