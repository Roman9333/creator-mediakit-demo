import { z } from "zod";
import { dateKey, dayOffset, freeTimes, freeWindowsText, reminder } from "./lashbase";
import type { Store } from "./lashbase";
export const assistantAnswerSchema = z.object({
  text: z.string().max(6000),
  clientId: z.string(),
  serviceId: z.string(),
  date: z.string(),
  time: z.string(),
});
export type AssistantAnswer = z.infer<typeof assistantAnswerSchema>;
function textAnswer(text: string): AssistantAnswer {
  return { text, clientId: "", serviceId: "", date: "", time: "" };
}
function normalize(text: string): string {
  return text.toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}
const nameAliases: Record<string, Array<string>> = {
  ольга: ["ольга", "ольгу", "ольге", "оля", "олю", "оле"],
  екатерина: ["екатерина", "екатерину", "екатерине", "катя", "катю", "кате"],
  анастасия: ["анастасия", "анастасию", "анастасии", "настя", "настю", "насте"],
  анна: ["анна", "анну", "анне", "аня", "аню", "ане"],
  виктория: ["виктория", "викторию", "виктории", "вика", "вику", "вике"],
  дарья: ["дарья", "дарью", "дарье", "даша", "дашу", "даше"],
};
function commandDate(command: string, now: Date): string {
  const iso = command.match(/\b\d{4}-\d{2}-\d{2}\b/u)?.[0];
  const short = command.match(/\b(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\b/u);
  if (iso !== undefined || short !== null) {
    const date = iso ?? `${short?.[3] ?? String(now.getFullYear())}-${(short?.[2] ?? "").padStart(2, "0")}-${(short?.[1] ?? "").padStart(2, "0")}`;
    const parsed = new Date(`${date}T12:00:00`);
    return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === date ? date : "";
  }
  if (command.includes("послезавтра")) {
    return dayOffset(now, 2);
  }
  if (command.includes("завтра")) {
    return dayOffset(now, 1);
  }
  if (command.includes("сегодня")) {
    return dayOffset(now, 0);
  }
  const weekdays = ["воскресень", "понедельник", "вторник", "сред", "четверг", "пятниц", "суббот"];
  const weekday = weekdays.findIndex((name) => command.includes(name));
  if (weekday < 0) {
    return "";
  }
  return dayOffset(now, (weekday - now.getDay() + 7) % 7);
}
export function generateLocalYana(command: string, store: Store, now: Date): AssistantAnswer {
  const normalized = normalize(command);
  const tokens = normalized.match(/[\p{L}\p{N}_]+/gu) ?? [];
  const clients = store.clients.filter((client) => {
    const firstName = normalize(client.name.split(" ")[0] ?? "");
    const aliases = nameAliases[firstName] ?? [firstName, `${firstName.slice(0, -1)}у`, `${firstName.slice(0, -1)}е`];
    return aliases.some((alias) => alias.length > 0 && tokens.includes(alias)) ||
      (client.instagram.length > 0 && normalized.includes(`@${normalize(client.instagram)}`));
  });
  const client = clients.length === 1 ? clients[0] : undefined;
  if (clients.length > 1) {
    return textAnswer("Найдено несколько клиенток. Укажите уникальный @ник Instagram, чтобы я не выбрал другую клиентку.");
  }
  if (/окош|свободн/iu.test(normalized)) {
    return textAnswer(freeWindowsText(store, client?.duration ?? 120, now, client?.name ?? ""));
  }
  if (client === undefined) {
    return textAnswer("Укажите клиентку из списка по имени или @нику Instagram. Например: «Запиши Олю на 2D в пятницу в 14:00».");
  }
  if (/напом|коррекц/iu.test(normalized)) {
    const appointments = store.appointments.filter((item) => item.clientId === client.id && item.status === "Ожидается" &&
      (item.date > dateKey(now) || (item.date === dateKey(now) && item.time > `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`)))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const appointment = appointments[0];
    const service = store.services.find((item) => item.id === appointment?.serviceId);
    if (appointment !== undefined && service !== undefined && !normalized.includes("коррекц")) {
      return textAnswer(reminder(client.name, appointment.date, appointment.time, service.name));
    }
    return textAnswer(`Привет, ${client.name.split(" ")[0] ?? client.name}! 🌸 Как твои реснички? Если хочется освежить их, давай подберём удобное окошко для коррекции. С заботой, Яна 💕`);
  }
  if (!/запи|заброниру/iu.test(normalized)) {
    return textAnswer("Я локальный помощник, не полноценный ИИ. Умею: «Запиши Олю на 2D в пятницу в 14:00», «Напомни Оле о записи», «Напоминание Оле о коррекции», «Свободные окошки для Оли».");
  }
  const services = store.services.filter((service) => {
    const name = normalize(service.name);
    const volume = name.match(/[23]d/u)?.[0];
    if (volume !== undefined) {
      return tokens.includes(volume) || tokens.includes(volume.replace("d", "д"));
    }
    const stem = name.includes("класс") ? "класс" : name.includes("ламинир") ? "ламинир" : name.includes("сняти") ? "сняти" : name;
    return normalized.includes(stem);
  });
  const service = services.length === 1 ? services[0] : undefined;
  if (service === undefined) {
    return textAnswer("Уточните одну услугу из списка: Классика, 2D, 3D, Ламинирование или Снятие.");
  }
  const date = commandDate(normalized, now);
  if (date.length === 0 || date < dateKey(now) || date > dayOffset(now, 13)) {
    return textAnswer("Укажите дату в ближайшие 14 дней: сегодня, завтра, день недели, ДД.ММ или ГГГГ-ММ-ДД.");
  }
  const times = freeTimes(store, date, client.duration, now);
  const requested = normalized.match(/\b(\d{1,2}):(\d{2})\b/u);
  const hourOnly = normalized.match(/(?:^|\s)в\s+(\d{1,2})(?:\s*час|\s|$)/u)?.[1];
  const explicitTime = requested !== null || hourOnly !== undefined;
  const time = requested !== null ? `${(requested[1] ?? "").padStart(2, "0")}:${requested[2] ?? ""}` : hourOnly !== undefined ? `${hourOnly.padStart(2, "0")}:00` : times[0] ?? "";
  if (time.length === 0 || !times.includes(time)) {
    return textAnswer(`${explicitTime ? "Указанное время недоступно" : "На эту дату нет окошек"} с учётом графика и длительности ${String(client.duration)} мин.${times.length > 0 ? ` Свободное начало: ${times.join(", ")}. Уточните время.` : " Выберите другой день."}`);
  }
  return {
    text: `${client.name} · ${service.name} · ${date} в ${time}, ${String(client.duration)} мин. Запись пока не сохранена — проверьте и подтвердите её.`,
    clientId: client.id, serviceId: service.id, date, time,
  };
}
export function validProposal(store: Store, answer: AssistantAnswer, now: Date): boolean {
  const client = store.clients.find((item) => item.id === answer.clientId);
  return (
    client !== undefined &&
    store.services.some((item) => item.id === answer.serviceId) &&
    answer.date >= dayOffset(now, 0) &&
    answer.date <= dayOffset(now, 13) &&
    freeTimes(store, answer.date, client.duration, now).includes(answer.time)
  );
}
