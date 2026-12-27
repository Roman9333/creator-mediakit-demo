import { useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import {
  CheckCircle2,
  Clock3,
  Heart,
  Lock,
  MapPin,
  Sparkles,
  User,
  Phone,
  MessageSquare,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  dateKey,
  dayOffset,
  isAvailable,
  minutesTime,
  scheduleFor,
  timeMinutes,
} from "@/lib/lashbase";
import type { Service, Store } from "@/lib/lashbase";
import { lashSupabase } from "@/lib/supabase-client";
import type { SbBooking, SbDaySchedule } from "@/lib/supabase-client";

interface PublicBookingProps {
  services: Service[];
  bookings: SbBooking[];
  schedules: SbDaySchedule[];
  onBooked: () => Promise<void>;
  onOpenMaster: () => void;
}

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function PublicBooking({
  services,
  bookings,
  schedules,
  onBooked,
  onOpenMaster,
}: PublicBookingProps): ReactElement {
  const now = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => dateKey(now), [now]);
  const maxDateKey = useMemo(() => dayOffset(now, 365), [now]);

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    services[1]?.id ?? services[0]?.id ?? "s1",
  );
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("+375 ()");
  const [clientContact, setClientContact] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [doneBooking, setDoneBooking] = useState<{
    name: string;
    service: string;
    date: string;
    time: string;
    price: number;
  } | null>(null);
  const [checkOpen, setCheckOpen] = useState(false);
  const [checkQuery, setCheckQuery] = useState("");

  const activeService =
    services.find((item) => item.id === selectedServiceId) ?? services[0];

  const virtualStore: Store = useMemo(() => {
    const scheduleMap: Store["schedules"] = {};
    const daysOff: string[] = [];
    for (const row of schedules) {
      if (row.mode === "off") {
        daysOff.push(row.work_date);
        scheduleMap[row.work_date] = { mode: "off", start: "09:00", end: "20:00" };
      } else if (row.mode === "morning") {
        scheduleMap[row.work_date] = { mode: "morning", start: "09:00", end: "14:00" };
      } else if (row.mode === "afternoon") {
        scheduleMap[row.work_date] = { mode: "afternoon", start: "13:00", end: "20:00" };
      } else {
        scheduleMap[row.work_date] = { mode: "full", start: "09:00", end: "20:00" };
      }
    }
    return {
      clients: [],
      services,
      daysOff,
      schedules: scheduleMap,
      appointments: bookings
        .filter((item) => item.status !== "cancelled")
        .map((item) => ({
          id: item.id,
          clientId: item.client_id ?? "guest",
          serviceId: selectedServiceId,
          date: item.booking_date,
          time: item.booking_time,
          price: Number(item.price ?? 0),
          duration: item.duration_minutes || 120,
          status: "Ожидается" as const,
        })),
    };
  }, [bookings, schedules, services, selectedServiceId]);

  function getSlotsForDate(targetDate: string): string[] {
    if (!activeService || targetDate < todayKey || targetDate > maxDateKey) {
      return [];
    }
    const customRow = schedules.find((row) => row.work_date === targetDate);
    if (customRow?.mode === "off") {
      return [];
    }
            const rawSlots =
      customRow?.mode === "custom" && Array.isArray(customRow.custom_slots)
        ? customRow.custom_slots
        : [];

    const ranges: Array<{ start: string; end: string }> = rawSlots
      .map((item: unknown) => {
        if (typeof item === "string" && item.includes("-")) {
          const [s, e] = item.split("-");
          return { start: s.trim(), end: e.trim() };
        }
        if (item && typeof item === "object" && "start" in item && "end" in item) {
          const obj = item as { start?: unknown; end?: unknown };
          if (typeof obj.start === "string" && typeof obj.end === "string") {
            return { start: obj.start, end: obj.end };
          }
        }
        return null;
      })
      .filter((r): r is { start: string; end: string } => r !== null && r.start < r.end);

    if (ranges.length === 0) {
      const base = scheduleFor(virtualStore, targetDate);
      ranges.push({ start: base.start, end: base.end });
    }

    const slots: string[] = [];
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    for (const range of ranges) {
      for (
        let minute = timeMinutes(range.start);
        minute + activeService.duration <= timeMinutes(range.end);
        minute += 30
      ) {
        const time = minutesTime(minute);
        if (
          (targetDate !== todayKey || minute > nowMinutes + 30) &&
          !slots.includes(time) &&
          !virtualStore.appointments.some((item) => {
            if (typeof item.time !== "string" || !item.time.includes(":")) return false;
            const occ = timeMinutes(item.time);
            return (
              item.date === targetDate &&
              item.status !== "Отмена" &&
              minute < occ + (item.duration || 120) &&
              minute + activeService.duration > occ
            );
          })
        ) {
          slots.push(time);
        }
      }
    }
    return [...slots].sort();


  }
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const totalDays = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{
      key: string;
      dayNum: number;
      inRange: boolean;
      hasSlots: boolean;
    } | null> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d += 1) {
      const key = `${String(viewMonth.year)}-${String(viewMonth.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const inRange = key >= todayKey && key <= maxDateKey;
      cells.push({
        key,
        dayNum: d,
        inRange,
        hasSlots: inRange ? getSlotsForDate(key).length > 0 : false,
      });
    }
    return cells;
  }, [viewMonth, todayKey, maxDateKey, activeService, schedules, virtualStore]);

  const availableSlots = useMemo(
    () => getSlotsForDate(selectedDate),
    [selectedDate, activeService, schedules, virtualStore],
  );
  const nearestSlots = useMemo(() => {
    const found: Array<{ date: string; time: string; label: string }> = [];
    for (let i = 0; i <= 21 && found.length < 4; i += 1) {
      const dKey = dayOffset(now, i);
      const daySlots = getSlotsForDate(dKey);
      const dateLabel =
        i === 0
          ? "Сегодня"
          : i === 1
            ? "Завтра"
            : new Date(`${dKey}T12:00:00`).toLocaleDateString("ru-RU", {
                day: "numeric",
                month: "short",
              });
      for (const slot of daySlots) {
        found.push({ date: dKey, time: slot, label: `${dateLabel} · ${slot}` });
        if (found.length >= 4) break;
      }
    }
    return found;
  }, [now, activeService, schedules, virtualStore]);

  const canGoPrev =
    viewMonth.year > now.getFullYear() ||
    (viewMonth.year === now.getFullYear() && viewMonth.month > now.getMonth());
  const canGoNext =
    viewMonth.year < now.getFullYear() + 1 ||
    (viewMonth.year === now.getFullYear() + 1 && viewMonth.month < now.getMonth());

  function shiftMonth(delta: number): void {
    const next = new Date(viewMonth.year, viewMonth.month + delta, 1);
    setViewMonth({ year: next.getFullYear(), month: next.getMonth() });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!activeService || selectedTime.length === 0) {
      setError("Выберите свободное окошко в календаре");
      return;
    }
    const cleanSocial = clientContact.trim();
    const digitsOnly = clientPhone.replace(/\D/g, "");
    const cleanPhone = digitsOnly.length > 3 ? clientPhone.trim() : "";
    if (clientName.trim().length < 2 || (cleanSocial.length < 2 && cleanPhone.length < 9)) {
      setError("Укажите ваше имя и хотя бы один контакт (Instagram/Telegram или телефон)");
      return;
    }
    const combinedContact = [cleanSocial, cleanPhone].filter(Boolean).join(" | ");
    setSubmitting(true);
    setError("");
    try {
      await lashSupabase.createBooking({
        client_name: clientName.trim(),
        client_contact: combinedContact,

        service_name: activeService.name,
        duration_minutes: 180,
        price: activeService.price,
        booking_date: selectedDate,
        booking_time: selectedTime,
        status: "pending",
        notes: notes.trim() || null,
      });
         if (typeof window !== "undefined" && window.location.hostname.includes("demo")) {
     try {
       const raw = window.localStorage.getItem("lashbook_demo_bookings");
       const prev = raw ? JSON.parse(raw) : [];
       prev.unshift({
         id: `demo-${Date.now()}`,
         client_name: clientName.trim(),
         client_contact: combinedContact,
         service_name: activeService.name,
         duration_minutes: 100,
         price: activeService.price,
         booking_date: selectedDate,
         booking_time: selectedTime,
         status: "pending",
         notes: notes.trim() || null,
         created_at: new Date().toISOString(),
       });
       window.localStorage.setItem("lashbook_demo_bookings", JSON.stringify(prev));
     } catch {}
   }
      const TG_TOKEN = "9064143001:AAEm7EQS6WrGvw7n_nQX_n5CgyaV_U4Vml4";
      const TG_CHAT_ID = "1178101251";
            try {
        const tgLines = [
          "🌸 Новая онлайн-запись!",
          `👤 Клиентка: ${clientName.trim()}`,
          `📱 Контакт: ${combinedContact}`,
          `✨ Услуга: ${activeService.name} (${activeService.price} BYN)`,
          `📅 Дата: ${selectedDate} в ${selectedTime}`,
          notes.trim() ? `💬 Пожелания: ${notes.trim()}` : "",
          "Подтвердить в кабинете: https://yana-lashes.vercel.app",
        ].filter(Boolean);
           if (typeof window === "undefined" || !window.location.hostname.includes("demo"))

        await fetch("https://api." + `telegram.org/bot${TG_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: TG_CHAT_ID,
            text: tgLines.join("\n"),
          }),
        });
      } catch {
        // Игнорируем ошибку сети Telegram
      }


      await onBooked();
      setDoneBooking({
        name: clientName.trim(),
        service: activeService.name,
        date: selectedDate,
        time: selectedTime,
        price: activeService.price,
      });
      setSelectedTime("");
      setNotes("");
      setClientContact("");
      setClientPhone("+375 ()");

    } catch {
      setError("Не удалось отправить запись. Проверьте интернет и попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  const monthTitle = new Date(viewMonth.year, viewMonth.month, 1).toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#fdf8fa] text-slate-900">
      <div className="mx-auto max-w-xl px-4 py-6 sm:py-10">
        <header className="mb-6 rounded-3xl border border-pink-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-pink-500 text-xl font-bold text-white shadow-md shadow-pink-200">
              ЯН
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1 text-xs font-medium text-pink-600">
                <Sparkles className="h-3.5 w-3.5" /> Онлайн-запись 24/7
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                Яна • Лешмейкер
              </h1>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-pink-500" /> Брест • Наращивание и ламинирование ресниц
              </p>
            </div>
          </div>
        </header>

        {doneBooking !== null ? (
          <div className="rounded-3xl border border-emerald-100 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Заявка отправлена, {doneBooking.name}!
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Яна получила вашу запись и скоро подтвердит её в директе или мессенджере.
            </p>
                        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-left text-xs leading-relaxed text-amber-950">
              <strong>Обратите внимание:</strong> Яна лично напишет вам для подтверждения
              записи. Если в течение дня сообщение не придёт (из-за сбоев связи, интернета или
              мессенджеров), пожалуйста, напишите Яне в директ Instagram или позвоните сами!
            </div>

            <div className="mt-5 rounded-2xl bg-pink-50/70 p-4 text-left text-sm">
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Процедура:</span>
                <strong className="text-slate-900">{doneBooking.service}</strong>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Дата и время:</span>
                <strong className="text-slate-900">
                  {new Date(`${doneBooking.date}T12:00:00`).toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  в {doneBooking.time}
                </strong>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Стоимость:</span>
                <strong className="text-pink-600">{doneBooking.price} BYN</strong>
              </div>
            </div>
            <div className="mt-6">
              <Button variant="outline" className="w-full rounded-xl" onClick={() => setDoneBooking(null)}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Записаться ещё раз
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <section className="rounded-3xl border border-pink-100 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pink-500 text-xs font-bold text-white">1</span>
                Выберите процедуру
              </h2>
              <div className="grid gap-2.5">
                {services.map((service) => {
                  const active = service.id === activeService?.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        setSelectedTime("");
                      }}
                      className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? "border-pink-500 bg-pink-50/70 ring-1 ring-pink-500"
                          : "border-slate-200 hover:border-pink-300 hover:bg-pink-50/30"
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{service.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <Clock3 className="h-3.5 w-3.5" /> {service.duration} мин.
                        </div>
                      </div>
                      <div className="text-base font-bold text-pink-600">{service.price} BYN</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-pink-100 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pink-500 text-xs font-bold text-white">2</span>
                Выберите день и свободное окошко
              </h2>
                          {nearestSlots.length > 0 && (
              <div className="mb-3 rounded-2xl border border-pink-100 bg-pink-50/50 p-3">
                <div className="mb-2 text-xs font-medium text-slate-600">
                  Ближайшие свободные окошки:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {nearestSlots.map((item) => {
                    const isPicked = selectedDate === item.date && selectedTime === item.time;
                    return (
                      <button
                        key={`${item.date}-${item.time}`}
                        type="button"
                        onClick={() => {
                          const d = new Date(`${item.date}T12:00:00`);
                          setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
                          setSelectedDate(item.date);
                          setSelectedTime(item.time);
                        }}
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                          isPicked
                            ? "border-pink-500 bg-pink-500 text-white shadow-sm"
                            : "border-pink-200 bg-white text-slate-700 hover:border-pink-400 hover:bg-pink-50"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

              <div className="mb-3 flex items-center justify-between rounded-2xl bg-pink-50/60 px-3 py-2">
                <Button type="button" variant="ghost" size="icon" disabled={!canGoPrev} onClick={() => shiftMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-semibold capitalize text-slate-900">{monthTitle}</span>
                <Button type="button" variant="ghost" size="icon" disabled={!canGoNext} onClick={() => shiftMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-1">{day}</div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, index) => {
                  if (cell === null) {
                    return <div key={`empty-${String(index)}`} />;
                  }
                  const active = cell.key === selectedDate;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={!cell.inRange}
                      onClick={() => {
                        setSelectedDate(cell.key);
                        setSelectedTime("");
                      }}
                      className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-sm font-medium transition ${
                        !cell.inRange
                          ? "cursor-not-allowed text-slate-300"
                          : active
                            ? "bg-pink-500 font-bold text-white shadow-sm"
                            : cell.hasSlots
                              ? "border border-pink-100 bg-pink-50/40 text-slate-800 hover:border-pink-400"
                              : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                      }`}
                    >
                      <span>{cell.dayNum}</span>
                      {cell.inRange && cell.hasSlots && !active && (
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-pink-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="mb-2 text-xs font-medium text-slate-500">
                  Свободное время на{" "}
                  {new Date(`${selectedDate}T12:00:00`).toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                  :
                </div>
                {availableSlots.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                    На этот день свободных окошек не осталось — выберите другую дату ✨
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {availableSlots.map((slot) => {
                      const active = slot === selectedTime;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedTime(slot)}
                          className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                            active
                              ? "border-pink-500 bg-pink-500 text-white shadow-sm"
                              : "border-pink-200 bg-pink-50/40 text-pink-700 hover:bg-pink-100"
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {selectedTime.length > 0 && (
              <form
                onSubmit={(e) => {
                  void handleSubmit(e);
                }}
                className="rounded-3xl border border-pink-200 bg-white p-5 shadow-md"
              >
                <h2 className="mb-3 text-base font-semibold text-slate-900">
                  3. Ваши контакты для подтверждения
                </h2>
                <div className="mb-4 rounded-xl bg-pink-50 px-3.5 py-2.5 text-xs text-pink-800">
                  {activeService?.name} •{" "}
                  {new Date(`${selectedDate}T12:00:00`).toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  в {selectedTime} ({activeService?.price} BYN)
                </div>
                <div className="space-y-3">
                  <input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ваше имя (например, Алина)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-pink-500"
                  />
                              <input
              value={clientContact}
              onChange={(e) => setClientContact(e.target.value)}
              placeholder="Instagram или Telegram (@ник)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-pink-500"
            />
            <input
              type="tel"
              value={clientPhone}
              onFocus={(e) => {
                if (clientPhone === "+375 ()") {
                  requestAnimationFrame(() => e.target.setSelectionRange(6, 6));
                }
              }}
              onChange={(e) => {
                let d = e.target.value.replace(/\D/g, "");
                if (!d.startsWith("375")) d = "375" + d.replace(/^80/, "");
                d = d.slice(0, 12);
                const code = d.slice(3, 5);
                const p1 = d.slice(5, 8);
                const p2 = d.slice(8, 10);
                const p3 = d.slice(10, 12);
                let formatted = `+375 (${code})`;
                if (p1) formatted += ` ${p1}`;
                if (p2) formatted += `-${p2}`;
                if (p3) formatted += `-${p3}`;
                setClientPhone(formatted);
              }}
              placeholder="+375 (29) 123-45-67"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-pink-500"
            />
            <p className="text-xs text-slate-400">
              Заполните ник или телефон (можно оба поля)
            </p>

                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Пожелания (необязательно)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-pink-500"
                  />
                </div>
                {error.length > 0 && (
                  <p className="mt-3 text-xs font-medium text-red-600">{error}</p>
                )}
                <Button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 h-12 w-full rounded-2xl bg-pink-500 text-base font-semibold text-white hover:bg-pink-600"
                >
                  {submitting ? "Отправляем заявку..." : "Записаться на это время"}
                </Button>
              </form>
            )}
          </div>
        )}
        <div className="mt-6 rounded-3xl border border-pink-100 bg-white p-5 shadow-sm">
          <button
            type="button"
            onClick={() => setCheckOpen((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-800"
          >
            <span>Уже записывались? Проверить статус записи</span>
            <span className="text-xs font-medium text-pink-600">
              {checkOpen ? "Скрыть" : "Проверить →"}
            </span>
          </button>
          {checkOpen && (
            <div className="mt-3 space-y-3">
              <input
                value={checkQuery}
                onChange={(e) => setCheckQuery(e.target.value)}
                placeholder="Введите ваш @instagram или номер телефона..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-pink-500"
              />
              {checkQuery.trim().length >= 3 && (
                <div className="space-y-2">
                  {bookings
                    .filter((b) =>
                      b.client_contact
                        .toLowerCase()
                        .replaceAll(/[@\s()-]/g, "")
                        .includes(
                          checkQuery
                            .toLowerCase()
                            .replaceAll(/[@\s()-]/g, ""),
                        ),
                    )
                    .map((b) => (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-slate-100 bg-pink-50/40 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-slate-900">{b.service_name}</strong>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              b.status === "confirmed" || b.status === "completed"
                                ? "bg-emerald-100 text-emerald-700"
                                : b.status === "cancelled"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {b.status === "confirmed" || b.status === "completed"
                              ? "Подтверждена Яной ✅"
                              : b.status === "cancelled"
                                ? "Отменена ❌"
                                : "Ожидает подтверждения ⏳"}
                          </span>
                        </div>
                        <div className="mt-1 text-slate-600">
                          Дата и время:{" "}
                          <strong>
                            {new Date(`${b.booking_date}T12:00:00`).toLocaleDateString("ru-RU", {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}{" "}
                            в {b.booking_time}
                          </strong>{" "}
                          ({b.price} BYN)
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="mt-10 flex flex-col items-center gap-3 text-center text-xs text-slate-400">
          <div className="flex items-center gap-1">
            С заботой о вашей красоте <Heart className="h-3.5 w-3.5 text-pink-400" /> LashBook
          </div>
          <button
            type="button"
            onClick={onOpenMaster}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-500 transition hover:border-pink-300 hover:text-pink-600"
          >
            <Lock className="h-3 w-3" />
            Кабинет мастера
          </button>
        </footer>
      </div>
    </div>
  );
}
