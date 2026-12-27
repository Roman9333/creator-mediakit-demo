import { useState } from "react";
import type { ReactElement, SubmitEvent } from "react";
import { addMonths, startOfMonth, startOfWeek, addDays, format } from "date-fns";
import { ru } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Pencil, Plus, Copy, Coffee, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  dateKey,
  isAvailable,
  timeMinutes,
  scheduleFor,
  appointmentDuration,
  minutesTime,
  dayRanges,
} from "@/lib/lashbase";
import type { Store, Appointment, DaySchedule, TimeRange } from "@/lib/lashbase";

interface ScheduleProps {
  store: Store;
  now: Date;
  book: (date: string, time: string) => void;
  edit: (appointment: Appointment) => void;
  saveDay: (date: string, day: DaySchedule) => void;
  remind: (appointment: Appointment) => void;
}

export function Schedule({ store, now, book, edit, saveDay, remind }: ScheduleProps): ReactElement {
  const [hoursError, setHoursError] = useState("");
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [selected, setSelected] = useState(() => dateKey(now));

  const daySchedule = scheduleFor(store, selected);
  const [draftRanges, setDraftRanges] = useState<Array<TimeRange>>(() =>
    daySchedule.ranges && daySchedule.ranges.length > 0
      ? daySchedule.ranges
      : [{ start: daySchedule.start, end: daySchedule.end }],
  );

  const first = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const days = Array.from({ length: 42 }, (_, index) => addDays(first, index));
  const appointments = store.appointments
    .filter((item) => item.date === selected)
    .toSorted((a, b) => a.time.localeCompare(b.time));

  const off = daySchedule.mode === "off";
  const activeRanges = dayRanges(daySchedule);
  const start = activeRanges[0] ? timeMinutes(activeRanges[0].start) : timeMinutes(daySchedule.start);
  const end = activeRanges.at(-1)
    ? timeMinutes(activeRanges.at(-1)!.end)
    : timeMinutes(daySchedule.end);

  const slots = off
    ? []
    : activeRanges.flatMap((range) => {
        const rStart = timeMinutes(range.start);
        const rEnd = timeMinutes(range.end);
        return Array.from({ length: Math.ceil((rEnd - rStart) / 30) }, (_, index) =>
          minutesTime(rStart + index * 30),
        );
      });

  function saveHours(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const sorted = [...draftRanges].toSorted((a, b) => a.start.localeCompare(b.start));
    for (let i = 0; i < sorted.length; i += 1) {
      if (sorted[i].start >= sorted[i].end) {
        setHoursError(`В промежутке ${i + 1} время «До» должно быть позже времени «С».`);
        return;
      }
      if (i > 0 && sorted[i].start < sorted[i - 1].end) {
        setHoursError("Промежутки времени не должны пересекаться.");
        return;
      }
    }
    setHoursError("");
    saveDay(selected, {
      mode: "custom",
      start: sorted[0].start,
      end: sorted[sorted.length - 1].end,
      ranges: sorted,
    });
  }

  return (
    <div className="schedule-layout">
      <section className="month-calendar" aria-label="Календарь записей">
        <div className="calendar-toolbar">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Предыдущий месяц"
            title="Предыдущий месяц"
            onClick={() => {
              setMonth(addMonths(month, -1));
            }}
          >
            <ChevronLeft />
          </Button>
          <select
            aria-label="Месяц"
            value={month.getMonth()}
            onChange={(event) => {
              setMonth(new Date(month.getFullYear(), Number(event.target.value), 1));
            }}
          >
            {Array.from({ length: 12 }, (_, index) => (
              <option key={index} value={index}>
                {format(new Date(2026, index, 1), "LLLL", { locale: ru })}
              </option>
            ))}
          </select>

          <input
            style={{ minWidth: "96px", flexShrink: 0 }}
            aria-label="Год"
            type="number"
            min="1"
            max="9999"
            value={month.getFullYear()}
            list="calendar-years"
            onChange={(event) => {
              const year = Number(event.target.value);
              if (year >= 1 && year <= 9999) {
                const next = new Date(month);
                next.setFullYear(year);
                setMonth(next);
              }
            }}
          />
          <datalist id="calendar-years">
            {Array.from({ length: 31 }, (_, index) => (
              <option key={index} value={now.getFullYear() - 10 + index} />
            ))}
          </datalist>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Следующий месяц"
            title="Следующий месяц"
            onClick={() => {
              setMonth(addMonths(month, 1));
            }}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const todayKey = dateKey(now);
              setMonth(startOfMonth(now));
              setSelected(todayKey);
              const nextSched = scheduleFor(store, todayKey);
              setDraftRanges(
                nextSched.ranges && nextSched.ranges.length > 0
                  ? nextSched.ranges
                  : [{ start: nextSched.start, end: nextSched.end }],
              );
            }}
          >
            Сегодня
          </Button>
        </div>
        <div className="calendar-weekdays">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {days.map((day) => {
            const key = dateKey(day);
            const count = store.appointments.filter(
              (item) => item.date === key && item.status !== "Отмена",
            ).length;
            const hours = scheduleFor(store, key);
            const dayOff = hours.mode === "off";
            const rangesList = dayRanges(hours);
            return (
              <Button
                key={key}
                variant="ghost"
                aria-label={`${format(day, "d MMMM yyyy", { locale: ru })}, ${dayOff ? "Выходной" : `${String(count)} записей`}`}
                aria-pressed={selected === key}
                className={`calendar-day ${selected === key ? "selected" : ""} ${day.getMonth() === month.getMonth() ? "" : "outside"} ${key === dateKey(now) ? "is-today" : ""}`}
                onClick={() => {
                  setSelected(key);
                  setHoursError("");
                  const nextSched = scheduleFor(store, key);
                  setDraftRanges(
                    nextSched.ranges && nextSched.ranges.length > 0
                      ? nextSched.ranges
                      : [{ start: nextSched.start, end: nextSched.end }],
                  );
                }}
              >
                <strong>{day.getDate()}</strong>
                <span
                  className={
                    dayOff ? "day-off-label" : count > 0 ? "day-booked-label" : "day-free-label"
                  }
                >
                  {dayOff ? "Выходной" : count > 0 ? `${String(count)} зап.` : "Свободно"}
                  {hours.mode !== "full" && hours.mode !== "off" && (
                    <small className="hours-badge">
                      {hours.mode === "afternoon"
                        ? "с 14:00"
                        : rangesList.map((r) => `${r.start}–${r.end}`).join(", ")}
                    </small>
                  )}
                </span>
                {count > 0 && (
                  <span className="booking-dots">
                    {Array.from({ length: Math.min(count, 4) }, (_, index) => (
                      <i key={index} />
                    ))}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      </section>
      <section className="day-timeline" aria-label="Записи выбранного дня">
        <div className="timeline-heading">
          <div>
            <h3>{format(new Date(`${selected}T12:00:00`), "d MMMM, EEEE", { locale: ru })}</h3>
            <span>
              {appointments.filter((item) => item.status !== "Отмена").length} записей ·{" "}
              {off ? "Выходной" : activeRanges.map((r) => `${r.start}–${r.end}`).join(" / ")}
            </span>
          </div>
        </div>
        <div className="day-hours">
          <label>
            Режим работы
            <select
              aria-label="Режим работы дня"
              value={daySchedule.mode}
              onChange={(event) => {
                const mode = event.target.value;
                const choices: Array<DaySchedule> = [
                  { mode: "full", start: "09:00", end: "20:00" },
                  { mode: "afternoon", start: "14:00", end: "20:00" },
                  { mode: "morning", start: "09:00", end: "13:30" },
                  {
                    mode: "custom",
                    start: draftRanges[0]?.start ?? "11:00",
                    end: draftRanges.at(-1)?.end ?? "17:30",
                    ranges: draftRanges,
                  },
                  { mode: "off", start: "09:00", end: "20:00" },
                ];
                const choice = choices.find((entry) => entry.mode === mode);
                if (choice !== undefined) {
                  setHoursError("");
                  saveDay(selected, choice);
                }
              }}
            >
              <option value="full">Полный день (09:00 – 20:00)</option>
              <option value="afternoon">После обеда (14:00 – 20:00)</option>
              <option value="morning">Только утро (09:00 – 13:30)</option>
              <option value="custom">Свои часы (до 3 промежутков)</option>
              <option value="off">Выходной день</option>
            </select>
          </label>
          {daySchedule.mode === "custom" && (
            <form className="space-y-2.5 pt-2" onSubmit={saveHours}>
              {draftRanges.map((range, index) => (
                <div key={index} className="flex flex-wrap items-end gap-2">
                  <label className="min-w-[110px] flex-1">
                    Промежуток {index + 1}: С
                    <input
                      aria-label={`Промежуток ${index + 1} с`}
                      type="time"
                      required
                      value={range.start}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftRanges((prev) =>
                          prev.map((r, idx) => (idx === index ? { ...r, start: val } : r)),
                        );
                      }}
                    />
                  </label>
                  <label className="min-w-[110px] flex-1">
                    До
                    <input
                      aria-label={`Промежуток ${index + 1} до`}
                      type="time"
                      required
                      value={range.end}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftRanges((prev) =>
                          prev.map((r, idx) => (idx === index ? { ...r, end: val } : r)),
                        );
                      }}
                    />
                  </label>
                  {draftRanges.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="Удалить промежуток"
                      onClick={() => {
                        setDraftRanges((prev) => prev.filter((_, idx) => idx !== index));
                      }}
                    >
                      <X size={15} />
                    </Button>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {draftRanges.length < 3 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const lastEnd = draftRanges.at(-1)?.end ?? "14:00";
                      const nextStartMin = Math.min(22 * 60, timeMinutes(lastEnd) + 60);
                      const nextEndMin = Math.min(23 * 60 + 30, nextStartMin + 180);
                      setDraftRanges((prev) => [
                        ...prev,
                        { start: minutesTime(nextStartMin), end: minutesTime(nextEndMin) },
                      ]);
                    }}
                  >
                    <Plus size={14} className="mr-1" /> Добавить промежуток
                  </Button>
                )}
                <Button type="submit" size="sm">
                  Сохранить часы
                </Button>
              </div>
            </form>
          )}
          <p>График сохраняется только для этой даты. Между промежутками — перерыв/обед.</p>
          {hoursError.length > 0 && <p role="alert">{hoursError}</p>}
          {appointments.some(
            (item) =>
              item.status !== "Отмена" &&
              (off ||
                !activeRanges.some(
                  (r) =>
                    timeMinutes(item.time) >= timeMinutes(r.start) &&
                    timeMinutes(item.time) + appointmentDuration(store, item) <=
                      timeMinutes(r.end),
                )),
          ) && (
            <p className="hours-warning">
              Есть записи вне нового графика или во время перерыва — проверьте и перенесите их.
            </p>
          )}
        </div>
        {off && (
          <div className="day-off-banner">
            <Coffee />
            Выходной / перерыв
          </div>
        )}
        <div className="timeline-slots">
          {slots.map((time, index) => {
            const minute = timeMinutes(time);
            const items = appointments.filter(
              (item) => timeMinutes(item.time) >= minute && timeMinutes(item.time) < minute + 30,
            );
            const busy = appointments.some(
              (item) =>
                item.status !== "Отмена" &&
                timeMinutes(item.time) < minute &&
                timeMinutes(item.time) + appointmentDuration(store, item) > minute,
            );
            const matchingRange = activeRanges.find((r) => timeMinutes(r.end) === minute + 30);
            return (
              <div className={`timeline-slot ${busy ? "occupied" : ""}`} key={time}>
                <time>{time}</time>
                <div className="slot-content">
                  {items.map((item) => {
                    const client = store.clients.find((entry) => entry.id === item.clientId);
                    const service = store.services.find((entry) => entry.id === item.serviceId);
                    return (
                      <article
                        className={`timeline-appointment ${item.status === "Отмена" ? "cancelled" : ""}`}
                        key={item.id}
                      >
                        <div>
                          <strong>{client?.name ?? "Клиентка удалена"}</strong>
                          <span>
                            {item.time} · {service?.name} · {item.price} BYN
                          </span>
                          <small>{item.status}</small>
                        </div>
                        <div className="timeline-actions">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Редактировать запись ${client?.name ?? ""} ${item.time}`}
                            title="Редактировать запись"
                            onClick={() => {
                              edit(item);
                            }}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Скопировать напоминание"
                            aria-label="Скопировать напоминание"
                            onClick={() => {
                              remind(item);
                            }}
                          >
                            <Copy />
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                  {items.length === 0 &&
                    !off &&
                    !busy &&
                    isAvailable(store, selected, time, store.services[0]?.duration ?? 60) && (
                      <Button
                        variant="ghost"
                        className="free-slot"
                        onClick={() => {
                          book(selected, time);
                        }}
                      >
                        <Plus />
                        Записать на это время
                      </Button>
                    )}
                  {items.length === 0 && busy && <span className="busy-label">Процедура</span>}
                  {matchingRange && <span className="timeline-end">{matchingRange.end}</span>}
                </div>
              </div>
            );
          })}
          {appointments
            .filter(
              (item) =>
                off ||
                !activeRanges.some(
                  (r) =>
                    timeMinutes(item.time) >= timeMinutes(r.start) &&
                    timeMinutes(item.time) < timeMinutes(r.end),
                ),
            )
            .map((item) => (
              <article className="timeline-appointment" key={item.id}>
                <div>
                  <strong>
                    {store.clients.find((client) => client.id === item.clientId)?.name}
                  </strong>
                  <span>
                    {item.time} · {item.price} BYN · {item.status}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Редактировать запись вне рабочего времени"
                  onClick={() => {
                    edit(item);
                  }}
                >
                  <Pencil />
                </Button>
              </article>
            ))}
        </div>
      </section>
    </div>
  );
}
