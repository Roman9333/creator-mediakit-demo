import { useEffect, useState, useRef, useMemo } from "react";
import { z } from "zod";
import type { SubmitEvent, ReactElement } from "react";
import {
  CalendarDays,
  Users,
  ChartNoAxesCombined,
  Sparkles,
  Bell,
  RefreshCw,
  Palette,
  RotateCcw,
  Plus,
  Search,
  Camera,
  Phone,
  ArrowUpRight,
  ChevronRight,
  Heart,
  Clock3,
  Check,
  SlidersHorizontal,
  Pencil,
  Trash2,
  Wallet,
  Flower2,
  X,
  MapPin,
  Lock,
  ExternalLink,
  History,
  KeyRound,
  Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  createDemo,
  clientStatus,
  dateKey,
  daysSince,
  selectClients,
  isAvailable,
  mergeContacts,
  monthlyStats,
  reminder,
  storeSchema,
  clientSchema,
  contactLink,
} from "@/lib/lashbase";
import type { Appointment, Client, Service, Store, ClientFilter, ClientSort } from "@/lib/lashbase";
import { lashSupabase } from "@/lib/supabase-client";
import type { SbBooking, SbDaySchedule, SbExpense } from "@/lib/supabase-client";
import { Schedule } from "./schedule";
import { ClientImport } from "./client-import";
import { BookingTools } from "./booking-tools";
import { PublicBooking } from "./public-booking";

type Tab = "clients" | "schedule" | "finance" | "services";
type Modal =

  | { kind: "client"; client: Client | null }
  | { kind: "history"; client: Client }
  | {
      kind: "appointment";
      clientId: string;
      appointment?: Appointment;
      serviceId?: string;
      date?: string;
      time?: string;
    }

  | { kind: "service"; service: Service | null }
  | { kind: "expense" }
  | { kind: "pin" }
  | { kind: "reset" }
  | { kind: "clearAll" }
  | { kind: "delete"; client: Client }
    | { kind: "visitSummary"; appointment: Appointment; client: Client }

  | null;

const tabs: Array<{ id: Tab; title: string; short: string; icon: typeof Users }> = [
  { id: "clients", title: "База клиентов", short: "Клиенты", icon: Users },
  { id: "schedule", title: "Расписание", short: "Записи", icon: CalendarDays },
  { id: "finance", title: "Финансы", short: "Финансы", icon: ChartNoAxesCombined },
  { id: "services", title: "Услуги и прайс", short: "Услуги", icon: Sparkles },
];

const storageKey = "lashbase-demo-v1";
const pinStorageKey = "lashbase-master-pin-v1";
const sessionStorageKey = "lashbase-master-unlocked";

function field(form: FormData, key: string): string {
  const value = form.get(key);
  return z.string().catch("").parse(value).trim();
}

function prettyDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  });
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.slice(0, 1))
    .join("")
    .slice(0, 2);
}

function LashMark(): ReactElement {
  return (
    <svg viewBox="0 0 40 32" fill="none" aria-hidden="true">
      <path
        d="M5 10c7 13 23 13 30 0M8 14l-4 5m10-1-2 7m9-5v7m7-9 3 6m4-10 4 4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Workspace(): ReactElement {
  const [store, setStore] = useState<Store>(() => createDemo(new Date("2026-12-06T12:00:00")));
  const [now, setNow] = useState(new Date("2026-12-06T12:00:00"));
  const [loaded, setLoaded] = useState(false);

  // Режим просмотра: публичная запись клиенток по умолчанию, кабинет мастера по PIN-коду
    const [viewMode, setViewMode] = useState<"public" | "pin" | "master">(() => {
    try {
      return localStorage.getItem("lashbase-master-remember") === "1" ? "master" : "public";
    } catch {
      return "public";
    }
  });

  const [masterPin, setMasterPin] = useState("1234");
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  // Облачные данные из Supabase
  const [sbBookings, setSbBookings] = useState<SbBooking[]>([]);
  const [sbSchedules, setSbSchedules] = useState<SbDaySchedule[]>([]);
    const [visitDetails, setVisitDetails] = useState<
    Record<string, { durationText: string; summary: string }>
  >(() => {
    try {
      const raw = localStorage.getItem("lashbase-visit-details-v1");
      return raw ? (JSON.parse(raw) as Record<string, { durationText: string; summary: string }>) : {};
    } catch {
      return {};
    }
  });

  const [sbExpenses, setSbExpenses] = useState<SbExpense[]>([]);
  const [confirmDurations, setConfirmDurations] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<Tab>("clients");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("Все");
  const [sort, setSort] = useState<ClientSort>("visit");
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const priceRef = useRef<HTMLInputElement>(null);

   async function refreshSupabase(): Promise<void> {
    try {
      const [bookings, schedules, expenses, sbClients] = await Promise.all([
        lashSupabase.listBookings(),
        lashSupabase.listSchedules(),
        lashSupabase.listExpenses(),
        lashSupabase.listClients(),
      ]);
            const isDemoHost =
        typeof window !== "undefined" && window.location.hostname.includes("demo");
      let demoBookings: typeof bookings = [];
      if (isDemoHost) {
        try {
          const raw = window.localStorage.getItem("lashbook_demo_bookings");
          demoBookings = raw ? JSON.parse(raw) : [];
        } catch {}
      }
      setSbBookings(isDemoHost ? [...demoBookings, ...bookings] : bookings);
      setSbSchedules(schedules);
      setSbExpenses(expenses);
            setStore((previous) => {
        const servicesRow = sbClients.find((sc) => sc.id === "__master_services__");
        let syncedServices = previous.services;
        if (servicesRow?.notes) {
          try {
            const parsedServices = JSON.parse(servicesRow.notes);
            if (Array.isArray(parsedServices) && parsedServices.length > 0) {
              syncedServices = parsedServices;
            }
          } catch {}
        }

        const nextClients = sbClients
          .filter((sc) => sc.id !== "__master_services__")
          .map((sc) => {

          const existing = previous.clients.find((c) => c.id === sc.id);
          let extra: Record<string, unknown> = {};
          try {
            if (sc.notes && sc.notes.startsWith("{")) {
              extra = JSON.parse(sc.notes);
            }
          } catch {}
          return {
            id: sc.id,
            name: sc.name,
            instagram:
              sc.instagram ??
              (!/\+?\d[\d\s()-]{6,}/.test(sc.contact ?? "")
                ? (sc.contact ?? "").replaceAll("@", "")
                : "") ??
              existing?.instagram ??
              "",

            phone: sc.phone ?? (sc.contact && /\+?\d[\d\s()-]{6,}/.test(sc.contact) ? sc.contact : "") ??
              existing?.phone ??
              "",
            channel:
              (extra.channel as "Instagram" | "Telegram" | "Viber" | "Телефон") ??
              existing?.channel ??
              "Instagram",
            duration: Number(extra.duration ?? existing?.duration ?? 120),
            curl: String(extra.curl ?? extra.curve ?? existing?.curl ?? "C"),
            length: String(extra.length ?? existing?.length ?? "7-12"),
            thickness: String(extra.thickness ?? existing?.thickness ?? "0.07"),
            effect: String(extra.effect ?? existing?.effect ?? "Натуральный"),
            lastVisit: String(extra.lastVisit ?? existing?.lastVisit ?? ""),
            visits: Number(extra.visits ?? existing?.visits ?? 0),
            note: String(
              extra.note ??
                (sc.notes && !sc.notes.startsWith("{") ? sc.notes : existing?.note ?? ""),
            ),
            lastDialogue: existing?.lastDialogue ?? "",
            tone: existing?.tone ?? 0,
          };
        });


        const mergedSchedule = { ...previous.schedule };
        for (const sch of schedules) {
          const ranges = Array.isArray(sch.custom_slots)
            ? sch.custom_slots
                .map((slot) => {
                  const [start, end] = String(slot).split("-");
                  return start && end ? { start: start.trim(), end: end.trim() } : null;
                })
                .filter((r): r is { start: string; end: string } => r !== null)
            : undefined;
          mergedSchedule[sch.work_date] = {
            mode: sch.mode,
            start: ranges?.[0]?.start ?? (sch.mode === "afternoon" ? "14:00" : "09:00"),
            end:
              ranges?.at(-1)?.end ??
              (sch.mode === "morning" ? "13:30" : "20:00"),
            ...(ranges && ranges.length > 0 ? { ranges } : {}),
          };
        }

                const syncedAppointments = bookings
          .filter((b) => b.status !== "pending" && b.status !== "cancelled")
          .map((b) => {
            const matchedClient = nextClients.find(
              (c) =>
                (b.client_id && c.id === b.client_id) ||
                c.name.trim().toLowerCase() === b.client_name.trim().toLowerCase(),
            );
            const matchedService = syncedServices.find(
              (s) => s.name.trim().toLowerCase() === b.service_name.trim().toLowerCase(),
            );
            return {
              id: b.id,
              clientId: matchedClient?.id ?? b.client_id ?? "",
              serviceId: matchedService?.id ?? syncedServices[0]?.id ?? "s1",
              date: b.booking_date,
              time: b.booking_time,
              price: Number(b.price ?? matchedService?.price ?? 0),
              duration: Number(b.duration_minutes ?? matchedService?.duration ?? 120),
              status:
                b.status === "cancelled"
                  ? ("Отмена" as const)
                  : b.status === "completed"
                    ? ("Выполнено" as const)
                    : ("Ожидается" as const),
            };
          })
          .filter((a) => a.clientId.length > 0);

        return {
          ...previous,
          clients: isDemoHost ? previous.clients : nextClients,
          services: isDemoHost ? previous.services : syncedServices,
          schedule: mergedSchedule,
          appointments: isDemoHost ? previous.appointments : syncedAppointments,
        };
      });

    } catch {
      // работаем даже при временном отсутствии сети
    }
  }


  useEffect(() => {
    const current = new Date();
    setNow(current);
    const savedPin = localStorage.getItem(pinStorageKey);
    if (savedPin && savedPin.length >= 4) {
      setMasterPin(savedPin);
    }
    if (
      window.location.pathname === "/master" ||
      window.location.hash === "#master" ||
      sessionStorage.getItem(sessionStorageKey) === "1"
    ) {
      setViewMode(sessionStorage.getItem(sessionStorageKey) === "1" ? "master" : "pin");
    }
        const isDemoSite =
      typeof window !== "undefined" && window.location.hostname.includes("demo");
    const demoWasCleared = localStorage.getItem("lashbase-demo-cleared") === "1";
    const emptyBase = {
      ...createDemo(current),
      clients: [],
      appointments: [],
    };

           const raw = localStorage.getItem(storageKey);
    if (raw === null) {
      setStore(isDemoSite && !demoWasCleared ? createDemo(current) : emptyBase);
    } else {
      try {
        const rawObj = JSON.parse(raw);
        const parsed = storeSchema.safeParse(rawObj);
        const loadedStore = parsed.success
          ? parsed.data
          : rawObj && Array.isArray(rawObj.clients) && Array.isArray(rawObj.appointments)
            ? { ...emptyBase, ...rawObj }
            : emptyBase;

        if (!isDemoSite) {
          const demoNames = new Set([
            "Анна Савицкая",
            "Дарья Мельник",
            "Екатерина Ковалёва",
            "Мария Соколова",
            "Ольга Новикова",
            "Виктория Мороз",
            "Алина Войцехович",
            "Полина Кравцова",
            "София Лебедева",
          ]);
          const demoClientIds = new Set(
            loadedStore.clients.filter((c: any) => demoNames.has(c.name)).map((c: any) => c.id),
          );
          if (demoClientIds.size > 0) {
            const cleanClients = loadedStore.clients.filter((c: any) => !demoClientIds.has(c.id));
            const cleanAppointments = loadedStore.appointments.filter(
              (a: any) => !demoClientIds.has(a.clientId),
            );
            setStore({
              ...loadedStore,
              clients: cleanClients,
              appointments: cleanAppointments,
            });
          } else {
            setStore(loadedStore);
          }
        } else {
          setStore(loadedStore);
        }
      } catch {
        // не затираем данные при случайной ошибке чтения
      }
    }

    setTimeout(() => setLoaded(true), 50);
       void refreshSupabase();
    const pollTimer = setInterval(() => {
      void refreshSupabase();
    }, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshSupabase();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };

  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(storageKey, JSON.stringify(store));
    }
  }, [store, loaded]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (notice.length > 0) {
        setNotice("");
      }
    }, 3500);
    return () => {
      clearTimeout(timeout);
    };
  }, [notice]);
  const stats = monthlyStats(store.appointments, now);
  const monthPrefix = dateKey(now).slice(0, 7);
  const monthlyExpenses = useMemo(
    () =>
      sbExpenses
        .filter((item) => item.expense_date.slice(0, 7) === monthPrefix)
        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [sbExpenses, monthPrefix],
  );
  const netProfit = stats.revenue - monthlyExpenses;

  const pendingOnline = useMemo(
    () => sbBookings.filter((item) => item.status === "pending"),
    [sbBookings],
  );

  const correction = store.clients.filter(
    (client) => clientStatus(client, store.appointments, now) === "Пора на коррекцию",
  ).length;
  const today = store.appointments.filter(
    (item) => item.date === dateKey(now) && item.status === "Ожидается",
  );
  const shown = selectClients(store, query, filter, sort, now);
  const totalPages = Math.max(1, Math.ceil(shown.length / 24));
  const currentPage = Math.min(page, totalPages);
  const paged = shown.slice((currentPage - 1) * 24, currentPage * 24);

  async function confirmOnlineBooking(booking: SbBooking): Promise<void> {
    const parts = booking.client_contact
      .split("|")
      .map((p) => p.trim())
      .filter(Boolean);
    const phonePart = parts.find((p) => /\+?\d[\d\s()-]{6,}/.test(p)) ?? "";
    const socialPart = parts.find((p) => !/\+?\d[\d\s()-]{6,}/.test(p)) ?? "";
    const cleanContact = booking.client_contact.trim();
    const cleanIg = socialPart.replaceAll("@", "").trim();
    const cleanPhone = phonePart.trim();


    let existingClient = store.clients.find(
      (c) =>
        (cleanIg.length > 0 && c.instagram.toLowerCase() === cleanIg.toLowerCase()) ||
        (cleanPhone.length > 0 &&
          c.phone.replaceAll(/\D/g, "") === cleanPhone.replaceAll(/\D/g, "")) ||
        c.name.toLowerCase() === booking.client_name.trim().toLowerCase(),
    );

    const matchedService =
      store.services.find(
        (s) => s.name.toLowerCase() === booking.service_name.toLowerCase(),
      ) ?? store.services[0];

    let targetClientId = existingClient?.id ?? crypto.randomUUID();
    const finalDuration = confirmDurations[booking.id] ?? 140;

    if (!existingClient) {
      const created: Client = {
        id: targetClientId,
        name: booking.client_name.trim(),
        instagram: cleanIg,
        phone: cleanPhone,
        curl: "C",
        length: "8–12",
        thickness: "0.07",
        effect: "Натуральный",
        note: booking.notes ? `Онлайн-запись: ${booking.notes}` : "Онлайн-запись с сайта",
        lastVisit: booking.booking_date,
        visits: 1,
        lastDialogue: "",
        tone: store.clients.length % 4,
        duration: clientSchema.shape.duration.catch(120).parse(finalDuration),
        channel: cleanPhone.length > 0 && cleanIg.length === 0 ? "Viber" : "Instagram",
      };
      setStore((prev) => ({
        ...prev,
        clients: [created, ...prev.clients],
        appointments: [
          ...prev.appointments,
          {
            id: booking.id,
            clientId: targetClientId,
            serviceId: matchedService?.id ?? "s1",
            date: booking.booking_date,
            time: booking.booking_time,
            price: Number(booking.price || matchedService?.price || 0),
            duration: finalDuration,
            status: "Ожидается",
          },
        ],
      }));
      try {
         await lashSupabase.upsertClient({
          id: targetClientId,
          name: created.name,
          contact: cleanContact,
          instagram: cleanIg || null,
          phone: cleanPhone || null,
          notes: JSON.stringify({
            channel: created.channel,
            duration: created.duration,
            curl: created.curl,
            length: created.length,
            thickness: created.thickness,
            effect: created.effect,
            lastVisit: created.lastVisit,
            visits: created.visits,
            note: created.note,
          }),
        });
      } catch {
        // Уже сохранено локально
      }
    } else {
      setStore((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === existingClient.id
            ? {
                ...c,
                visits: c.visits + 1,
                lastVisit:
                  booking.booking_date > c.lastVisit ? booking.booking_date : c.lastVisit,
                note:
                  booking.notes && booking.notes.length > 0
                    ? `${c.note ? `${c.note} | ` : ""}${booking.notes}`
                    : c.note,
              }
            : c,
        ),
        appointments: [
          ...prev.appointments,
          {
            id: booking.id,
            clientId: existingClient.id,
            serviceId: matchedService?.id ?? "s1",
            date: booking.booking_date,
            time: booking.booking_time,
            price: Number(booking.price || matchedService?.price || 0),
            duration: finalDuration,
            status: "Ожидается",
          },
        ],
      }));
    }

       if (booking.id.startsWith("demo-") && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("lashbook_demo_bookings");
        const prev = raw ? JSON.parse(raw) : [];
        const updated = prev.map((b: SbBooking) =>
          b.id === booking.id
            ? { ...b, client_id: targetClientId, status: "confirmed", duration_minutes: finalDuration }
            : b,
        );
        window.localStorage.setItem("lashbook_demo_bookings", JSON.stringify(updated));
      } catch {}
      await refreshSupabase();
      return;
    }
    try {
      await lashSupabase.updateBooking(booking.id, { client_id: targetClientId, status: "confirmed", duration_minutes: finalDuration });
      await refreshSupabase();
    } catch {
      // Локально уже подтверждено
    }
       const confirmMsg = `Привет, ${booking.client_name.split(" ")[0] ?? booking.client_name}! 🌸 Твоя запись на ${booking.service_name} (${prettyDate(booking.booking_date)} в ${booking.booking_time}) подтверждена! Буду ждать тебя 💕`;
    try {
      await navigator.clipboard.writeText(confirmMsg);
      setNotice(`Подтверждено! Текст для ${booking.client_name} скопирован в буфер обмена`);
    } catch {
      setNotice(`Запись ${booking.client_name} подтверждена и добавлена в базу!`);
    }

  }

  async function cancelOnlineBooking(booking: SbBooking): Promise<void> {
    try {
      await lashSupabase.updateBooking(booking.id, { status: "cancelled" });
      await refreshSupabase();
      setNotice("Онлайн-заявка отклонена, окошко снова свободно");
    } catch {
      setNotice("Не удалось обновить статус заявки");
    }
  }

  function saveClient(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (modal?.kind !== "client") {
      return;
    }
    const form = new FormData(event.currentTarget);
    const existing = modal.client;
    const client: Client = {
      id: existing?.id ?? crypto.randomUUID(),
      name: field(form, "name"),
      instagram: field(form, "instagram").replaceAll("@", ""),
      phone: field(form, "phone"),
      curl: field(form, "curl"),
      length: field(form, "length"),
      thickness: field(form, "thickness"),
      effect: field(form, "effect"),
      note: field(form, "note"),
      lastVisit: field(form, "lastVisit"),
      visits: Number(field(form, "visits")),
      lastDialogue: existing?.lastDialogue ?? "",
      tone: existing?.tone ?? store.clients.length % 4,
      duration: clientSchema.shape.duration.parse(Number(field(form, "duration"))),
      channel: clientSchema.shape.channel.parse(field(form, "channel")),
    };
    setStore((previous) => ({
      ...previous,
      clients:
        existing === null
          ? [client, ...previous.clients]
          : previous.clients.map((item) => (item.id === client.id ? client : item)),
    }));
       setModal(null);
    setNotice("Карточка клиентки сохранена");
    void lashSupabase.upsertClient({
      id: client.id,
      name: client.name,
      contact: client.phone || client.instagram || "",
      instagram: client.instagram || null,
      phone: client.phone || null,
      notes: JSON.stringify({
        channel: client.channel,
        duration: client.duration,
        curve: client.curve,
        length: client.length,
        thickness: client.thickness,
        effect: client.effect,
        lastVisit: client.lastVisit,
        visits: client.visits,
        note: client.note,
      }),
    });
  }


  function saveAppointment(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const service = store.services.find((item) => item.id === field(form, "serviceId"));
    if (service === undefined) {
      return;
    }
    if (modal?.kind !== "appointment") {
      return;
    }
    const existing = modal.appointment;
    const status = z.enum(["Ожидается", "Выполнено", "Отмена"]).parse(field(form, "status"));
    const date = field(form, "date");
    const time = field(form, "time");
    const isFutureSlot = new Date(`${date}T${time || "00:00"}:00`).getTime() > now.getTime();
    if (status === "Выполнено" && isFutureSlot) {
      setNotice("Нельзя отметить будущую запись как выполненную — время процедуры ещё не наступило");
      return;
    }
    const bookingClient = store.clients.find((item) => item.id === field(form, "clientId"));
    if (bookingClient === undefined) {
      return;
    }
    const duration =
      existing?.clientId === bookingClient.id
        ? (existing.duration ?? bookingClient.duration)
        : bookingClient.duration;
    if (status !== "Отмена" && !isAvailable(store, date, time, duration, existing?.id ?? "")) {
      setNotice("Время занято или процедура целиком не помещается в график выбранного дня");
      return;
    }
    const appointment: Appointment = {
      id: existing?.id ?? crypto.randomUUID(),
      clientId: field(form, "clientId"),
      serviceId: service.id,
      date,
      time,
      price: Number(field(form, "price")),
      duration,
      status,
    };
    setStore((previous) => ({
      ...previous,
      appointments:
        existing === undefined
          ? [...previous.appointments, appointment]
          : previous.appointments.map((item) => (item.id === existing.id ? appointment : item)),
      clients:
        status === "Выполнено" && existing?.status !== "Выполнено"
          ? previous.clients.map((client) =>
              client.id === appointment.clientId
                ? { ...client, lastVisit: appointment.date, visits: client.visits + 1 }
                : client,
            )
          : previous.clients,
    }));
        if (existing !== undefined) {
      void lashSupabase
        .updateBooking(existing.id, {
          booking_date: date,
          booking_time: time,
          service_name: service.name,
          price: Number(field(form, "price")),
          status:
            status === "Отмена"
              ? "cancelled"
              : status === "Выполнено"
                ? "completed"
                : "confirmed",
        })
        .then(() => refreshSupabase());
    } else {
      void lashSupabase
        .createBooking({
          client_id: bookingClient.id,
          client_name: bookingClient.name,
          client_contact: bookingClient.instagram || bookingClient.phone || "Мастер",
          service_name: service.name,
          duration_minutes: duration,
          price: Number(field(form, "price")),
          booking_date: date,
          booking_time: time,
          status: status === "Отмена" ? "cancelled" : "confirmed",
        })
        .then(() => refreshSupabase());
    }
        const sessionThickness = field(form, "sessionThickness");
    const sessionCurve = field(form, "sessionCurve");
    const sessionEffect = field(form, "sessionEffect");
    const sessionLength = field(form, "sessionLength");
    const sessionNote = field(form, "sessionNote");
    const hasSessionParams = Boolean(
      sessionThickness || sessionCurve || sessionEffect || sessionLength || sessionNote,
    );

    if (hasSessionParams) {
      const nextThickness = sessionThickness || bookingClient.thickness;
      const nextCurve = sessionCurve || bookingClient.curve;
      const nextEffect = sessionEffect || bookingClient.effect;
      const nextLength = sessionLength || bookingClient.length;
      const summaryParts = [
        nextCurve ? `изгиб ${nextCurve}` : "",
        nextLength ? `длина ${nextLength}` : "",
        nextThickness ? `толщина ${nextThickness}` : "",
        nextEffect ? `эффект ${nextEffect}` : "",
        sessionNote ? `(${sessionNote})` : "",
      ].filter(Boolean);

      const nextDetails = {
        ...visitDetails,
        [appointment.id]: {
          durationText: visitDetails[appointment.id]?.durationText ?? `${duration} мин`,
          summary: summaryParts.join(", "),
        },
      };
      setVisitDetails(nextDetails);
      try {
        localStorage.setItem("lashbase-visit-details-v1", JSON.stringify(nextDetails));
      } catch {}

      setStore((previous) => ({
        ...previous,
        clients: previous.clients.map((c) =>
          c.id === bookingClient.id
            ? {
                ...c,
                thickness: nextThickness,
                curve: nextCurve,
                effect: nextEffect,
                length: nextLength,
                note: sessionNote ? `${sessionNote}${c.note ? ` · ${c.note}` : ""}` : c.note,
              }
            : c,
        ),
      }));
    }
            if (status === "Выполнено" && !hasSessionParams) {
      setModal({ kind: "visitSummary", appointment, client: bookingClient });
      setNotice("Запись выполнена — заполните итоги процедуры");
    } else {
      setModal(null);
      setNotice(existing === undefined ? "Новая запись добавлена" : "Запись сохранена");
    }
  }

  function saveService(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (modal?.kind !== "service") {
      return;
    }
    const form = new FormData(event.currentTarget);
    const existing = modal.service;
    const service: Service = {
      id: existing?.id ?? crypto.randomUUID(),
      name: field(form, "name"),
      price: Number(field(form, "price")),
      duration: Number(field(form, "duration")),
    };
    setStore((previous) => ({
      ...previous,
      services:
        existing === null
          ? [...previous.services, service]
          : previous.services.map((item) => (item.id === service.id ? service : item)),
    }));
    setModal(null);
    setNotice("Услуга сохранена");
      const updatedServices =
      existing === null
        ? [...store.services, service]
        : store.services.map((item) => (item.id === service.id ? service : item));
    void lashSupabase.upsertClient({
      id: "__master_services__",
      name: "__master_services__",
      contact: "",
      notes: JSON.stringify(updatedServices),
    });
}

  async function saveExpense(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = field(form, "title");
    const amount = Number(field(form, "amount"));
    const category = field(form, "category") || "Материалы";
    const expenseDate = field(form, "expenseDate") || dateKey(now);
    if (title.length === 0 || !Number.isFinite(amount) || amount <= 0) {
      return;
    }
    try {
      await lashSupabase.createExpense({
        title,
        amount,
        category,
        expense_date: expenseDate,
      });
      await refreshSupabase();
      setModal(null);
      setNotice("Расход на материалы добавлен");
    } catch {
      setNotice("Не удалось сохранить расход. Проверьте подключение к интернету.");
    }
  }

  async function copyReminder(item: Appointment): Promise<void> {
    const client = store.clients.find((entry) => entry.id === item.clientId);
    const service = store.services.find((entry) => entry.id === item.serviceId);
    if (client === undefined || service === undefined) {
      return;
    }
    try {
      await navigator.clipboard.writeText(
        reminder(client.name, item.date, item.time, service.name),
      );
      setNotice("Напоминание скопировано — можно отправить в Instagram");
    } catch {
      setNotice("Не удалось скопировать. Разрешите доступ к буферу обмена.");
    }
  }

  if (viewMode === "public") {
    return (
      <PublicBooking
        services={store.services}
        bookings={sbBookings}
        schedules={sbSchedules}
        onBooked={refreshSupabase}
        onOpenMaster={() => {
          setPinInput("");
          setPinError("");
          setViewMode("pin");
        }}
      />
    );
  }

  if (viewMode === "pin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fdf8fa] px-4">
        <div className="w-full max-w-sm rounded-3xl border border-pink-100 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-pink-500 text-lg font-bold text-white">
            ЯН
          </div>
          <h1 className="text-xl font-bold text-slate-900">Кабинет мастера</h1>
          <p className="mt-1 text-xs text-slate-500">
            Введите PIN-код мастера
          </p>
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (pinInput.trim() === masterPin) {
                                try {
                  localStorage.setItem("lashbase-master-remember", "1");
                } catch {}

                setViewMode("master");
              } else {
                setPinError("Неверный PIN-код");
              }
            }}
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError("");
              }}
              placeholder="••••"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-pink-500"
            />
            {pinError.length > 0 && (
              <p className="text-xs font-medium text-red-600">{pinError}</p>
            )}
            <Button
              type="submit"
              className="h-11 w-full rounded-xl bg-pink-500 font-semibold text-white hover:bg-pink-600"
            >
              <Lock className="mr-2 h-4 w-4" /> Войти в кабинет
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full text-xs text-slate-500"
              onClick={() => setViewMode("public")}
            >
              ← Вернуться к онлайн-записи клиенток
            </Button>
          </form>
        </div>
      </div>
    );
  }

  const currentTab = tabs.find((item) => item.id === tab);

  const historyAppointments =
    modal?.kind === "history"
      ? store.appointments
          .filter((item) => item.clientId === modal.client.id)
          .toSorted((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      : [];
   const bgThemes = [
    { name: "Розовый", bg: "" },
    { name: "Кремовый", bg: "#fdf8f2" },
    { name: "Лаванда", bg: "#f5f3ff" },
    { name: "Тёмный", bg: "#0f172a" },
  ];
  const cycleBgTheme = () => {
    try {
      const current = Number(localStorage.getItem("lashbase-bg-theme") || 0);
      const next = (current + 1) % bgThemes.length;
      localStorage.setItem("lashbase-bg-theme", String(next));
      const appShell = document.querySelector(".app-shell") as HTMLElement | null;
      const mainShell = document.querySelector(".main-shell") as HTMLElement | null;
      if (appShell) appShell.style.backgroundColor = bgThemes[next].bg;
      if (mainShell) mainShell.style.backgroundColor = bgThemes[next].bg;
      setNotice(`Фон: ${bgThemes[next].name}`);
    } catch {}
  };

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <LashMark />
          </span>
          <span>
            LashBook<span className="brand-caption">ПРОСТРАНСТВО МАСТЕРА</span>
          </span>
        </div>
        <div className="studio-label">МОЯ СТУДИЯ</div>
        <nav aria-label="Основное меню">
          {tabs.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              className={`side-nav ${tab === item.id ? "is-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <item.icon />
              <span>{item.title}</span>
              {item.id === "clients" && <span className="nav-count">{store.clients.length}</span>}
              {item.id === "schedule" && pendingOnline.length > 0 && (
                <span className="nav-count bg-pink-500 text-white">{pendingOnline.length}</span>
              )}
            </Button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="little-note">
            <Flower2 />
            <p>
              Красота начинается
              <br />с заботы <Heart size={12} />
            </p>
          </div>
          <div className="sidebar-profile">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink-500 font-semibold text-white"
              role="img"
              aria-label="Мастер Яна"
            >
              ЯН
            </span>
            <div>
              <strong>Мастер Яна</strong>
              <span>
                <MapPin size={11} /> Брест, Беларусь
              </span>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
              <div className="main-shell">

        <header className="topbar">
          <div className="breadcrumb">
            Моя студия <ChevronRight size={14} />
            <span>{currentTab?.title}</span>
          </div>
          <div className="topbar-actions shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.location.reload()}
                title="Обновить страницу"
              >
                <RefreshCw size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={cycleBgTheme}
                title="Сменить фон"
              >
                <Palette size={14} />
              </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(window.location.origin + "/");
                setNotice("Ссылка для клиенток скопирована — можно вставить в Instagram!");
              }}
            >
              <ExternalLink size={14} /> <span>Ссылка для клиенток</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setModal({ kind: "pin" })}
              title="Изменить PIN-код"
            >
              <KeyRound size={14} /> <span>PIN</span>
            </Button>
                            {loaded && typeof window !== "undefined" && window.location.hostname.includes("demo") && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setModal({ kind: "clearAll" })}
                    title="Очистить демо-базу"
                  >
                    <Trash2 size={14} /> <span>Очистить демо</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setModal({ kind: "reset" })}
                    title="Вернуть демо-данные"
                  >
                    <RotateCcw size={14} />
                  </Button>
                </>
              )}


            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode("public")}
              title="Посмотреть глазами клиентки"
            >
              <Lock size={14} />
            </Button>
          </div>
        </header>
        <main>
          {pendingOnline.length > 0 && (
            <section className="mb-5 rounded-2xl border border-pink-200 bg-pink-50/70 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <strong className="flex items-center gap-2 text-sm font-bold text-pink-900">
                  <Sparkles className="h-4 w-4 text-pink-600" />
                  Новые онлайн-записи с сайта ({pendingOnline.length})
                </strong>
                <span className="text-xs text-pink-700">
                  После подтверждения карточка клиентки создастся автоматически
                </span>
              </div>
              <div className="space-y-2">
                {pendingOnline.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-pink-100 bg-white p-3 sm:flex-row sm:items-center"
                  >
                    <div className="text-sm">
                      <strong className="text-slate-900">{item.client_name}</strong>{" "}
                      <span className="text-slate-500">({item.client_contact})</span>
                      <div className="text-xs text-slate-600">
                        {item.service_name} • {prettyDate(item.booking_date)} в{" "}
                        <strong>{item.booking_time}</strong> ({item.price} BYN)
                        {item.notes ? ` • «${item.notes}»` : ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                    <select aria-label="Длительность процедуры"
                        value={confirmDurations[item.id] ?? 140}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setConfirmDurations((prev) => ({ ...prev, [item.id]: val }));
                        }}
                        className="rounded-lg border border-pink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        <option value={90}>1 ч 30 мин</option>
                        <option value={120}>2 ч 00 мин</option>
                        <option value={140}>2 ч 20 мин</option>
                        <option value={150}>2 ч 30 мин</option>
                        <option value={165}>2 ч 45 мин</option>
                        <option value={180}>3 ч 00 мин</option>
                      </select>

                      <Button
                        size="sm"
                        className="bg-pink-500 text-white hover:bg-pink-600"
                        onClick={() => {
                          void confirmOnlineBooking(item);
                        }}
                      >
                        <Check size={14} /> Подтвердить
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void cancelOnlineBooking(item);
                        }}
                      >
                        Отклонить
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
                  {(() => {
          const tomorrowDate = new Date(now);
          tomorrowDate.setDate(tomorrowDate.getDate() + 1);
          const tomorrowKey = dateKey(tomorrowDate);
          const tomorrowApps = store.appointments
                      .filter((app) => app.date === tomorrowKey && app.status === "Ожидается")
            .sort((a, b) => a.time.localeCompare(b.time));
          if (tomorrowApps.length === 0) return null;
          return (
            <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <strong className="flex items-center gap-2 text-sm font-bold text-amber-900">
                  <Bell className="h-4 w-4 text-amber-600" />
                  Напомнить о записи на завтра ({tomorrowApps.length})
                </strong>
                <span className="text-xs text-amber-700">
                  Нажмите, чтобы скопировать сообщение для клиентки
                </span>
              </div>
              <div className="space-y-2">
                {tomorrowApps.map((app) => {
                  const client = store.clients.find((c) => c.id === app.clientId);
                  const service = store.services.find((s) => s.id === app.serviceId);
                  const isReminded = app.status === "Подтверждено";
                  return (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-amber-100 bg-white p-3 sm:flex-row sm:items-center"
                    >
                                            <div className="text-sm">
                        {client ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModal({ kind: "client", client });
                              }}
                              className="inline-flex flex-wrap items-center gap-1 text-left font-bold text-pink-700 underline decoration-pink-400 underline-offset-2 hover:text-pink-900"
                              title="Открыть личную карточку клиентки"
                            >
                              <span>{client.name}</span>
                              {client.instagram && (
                                <span className="font-normal text-pink-600">
                                  ({client.instagram})
                                </span>
                              )}
                              <span className="ml-1 rounded-md bg-pink-100 px-1.5 py-0.5 text-[11px] font-medium text-pink-700 no-underline">
                                Карточка →
                              </span>
                            </button>
                            {client.instagram && (
                              <a
                                href={
                                  client.instagram.startsWith("http")
                                    ? client.instagram
                                    : `https://instagram.com/${client.instagram.replace(/^@/, "").trim()}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                Написать ↗
                              </a>
                            )}
                          </div>
                        ) : (
                          <strong className="text-slate-900">Клиентка</strong>
                        )}
                        <div className="mt-0.5 text-xs text-slate-600">
                          Завтра в <strong>{app.time}</strong> · {service?.name ?? "Процедура"} (
                          {app.price} BYN)
                        </div>
                      </div>


                      <Button
                        size="sm"
                        variant={isReminded ? "outline" : "default"}
                        className={
                          isReminded
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "bg-amber-500 text-white hover:bg-amber-600"
                        }
                        onClick={() => {
                          const msg = `Привет, ${client?.name ?? ""}! Напоминаю, что ты записана ко мне завтра в ${app.time} на ${service?.name ?? "реснички"}. Подтверди, пожалуйста, всё ли в силе 💕`;
                          void navigator.clipboard.writeText(msg);
                          setStore((prev) => ({
                            ...prev,
                            appointments: prev.appointments.map((item) =>
                              item.id === app.id ? { ...item, status: "Подтверждено" } : item,
                            ),
                          }));
                          setNotice("Напоминание на завтра скопировано — отправь клиентке!");
                        }}
                      >
                        {isReminded ? "✓ Напомнили" : "Скопировать напоминание"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

          <section className="greeting">
            <div>
              <div className="eyebrow">ВАШ МАЛЕНЬКИЙ БЬЮТИ-БИЗНЕС, В БОЛЬШОМ ПОРЯДКЕ</div>
              <h1>
                Привет, Яна <span className="greeting-flower">✳</span>
              </h1>
              <p>Мастер Яна • Брест • Наращивание и ламинирование ресниц</p>
            </div>
            <div className="today-date">
              <CalendarDays />
              <div>
                <strong>
                  {now.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
                </strong>
                <span>{now.toLocaleDateString("ru-RU", { weekday: "long", year: "numeric" })}</span>
              </div>
            </div>
          </section>

          <section className="stats-grid" aria-label="Сводка">
            <div className="stat-card">
              <div className="stat-top">
                <span>Всего клиенток</span>
                <span className="stat-icon pink">
                  <Users />
                </span>
              </div>
              <strong>
                {store.clients.length}
                <span className="stat-note">в вашей базе</span>
              </strong>
              <div className="stat-foot">
                <span className="positive">
                  <Heart size={12} /> С заботой о каждой
                </span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-top">
                <span>Записей сегодня</span>
                <span className="stat-icon lavender">
                  <CalendarDays />
                </span>
              </div>
              <strong>
                {today.length}
                <span className="stat-note">прекрасных встреч</span>
              </strong>
              <div className="stat-foot">
                {today[0] === undefined
                  ? "На сегодня всё свободно"
                  : `Ближайшая — в ${today[0].time}`}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-top">
                <span>Пора на коррекцию</span>
                <span className="stat-icon peach">
                  <Clock3 />
                </span>
              </div>
              <strong>
                {correction}
                <span className="stat-note">клиентки ждут вас</span>
              </strong>
              <Button
                variant="link"
                className="stat-link"
                onClick={() => {
                  setTab("clients");
                  setFilter("Пора на коррекцию");
                }}
              >
                Заглянуть в карточки <ArrowUpRight />
              </Button>
            </div>
            <div className="stat-card">
              <div className="stat-top">
                <span>Чистая прибыль (мес.)</span>
                <span className="stat-icon mint">
                  <Wallet />
                </span>
              </div>
              <strong>
                {netProfit.toLocaleString("ru-RU")}
                <span className="currency">BYN</span>
              </strong>
              <div className="stat-foot">
                Выручка {stats.revenue} − расходы {monthlyExpenses} BYN
              </div>
            </div>
          </section>

          <nav className="content-tabs" aria-label="Разделы">
            {tabs.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                className={`content-tab ${tab === item.id ? "is-active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                <item.icon />
                {item.title}
                {item.id === "clients" && <span className="tab-count">{store.clients.length}</span>}
              </Button>
            ))}
          </nav>

          <section className="section-heading">
            <div>
              <h2>
                {tab === "clients"
                  ? "Ваши клиентки"
                  : tab === "schedule"
                    ? "Расписание записей"
                    : tab === "finance"
                      ? "Финансы и чистая прибыль"
                      : "Услуги и прайс"}
              </h2>
              <p>
                {tab === "clients"
                  ? "Нажмите на «История визитов», чтобы увидеть все прошлые процедуры клиентки."
                  : tab === "schedule"
                    ? "Время для красоты. Все ближайшие встречи в одном месте."
                    : tab === "finance"
                      ? now.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
                      : "Ваше мастерство и его ценность."}
              </p>
            </div>
            <Button
              className="add-button"
              onClick={() => {
                setModal(
                  tab === "clients"
                    ? { kind: "client", client: null }
                    : tab === "schedule"
                      ? { kind: "appointment", clientId: "" }
                      : tab === "finance"
                        ? { kind: "expense" }
                        : { kind: "service", service: null },
                );
              }}
            >
              <Plus />
              {tab === "clients"
                ? "Добавить клиентку"
                : tab === "schedule"
                  ? "Новая запись"
                  : tab === "finance"
                    ? "Добавить расход"
                    : "Добавить услугу"}
            </Button>
          </section>

          {tab === "clients" && (
            <>
              <div className="search-row">
                <div className="search-box">
                  <Search />
                  <input
                    aria-label="Поиск клиенток"
                    placeholder="Имя, Instagram или телефон..."
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(1);
                    }}
                  />
                  {query.length > 0 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Очистить поиск"
                      onClick={() => setQuery("")}
                    >
                      <X />
                    </Button>
                  )}
                </div>
                <div className="filter-wrap">
                  <SlidersHorizontal size={15} />
                  <select
                    aria-label="Сортировка клиенток"
                    value={sort}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === "visit" || value === "name" || value === "visits") {
                        setSort(value);
                        setPage(1);
                      }
                    }}
                  >
                    <option value="visit">По последнему визиту</option>
                    <option value="name">По имени</option>
                    <option value="visits">По количеству визитов</option>
                  </select>
                </div>
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  Импорт из Instagram / Excel
                </Button>
              </div>
              <div className="client-filters" aria-label="Фильтры клиенток">
                {["Все", "Пора на коррекцию", "Постоянные", "Новые"].map((value) => (
                  <Button
                    key={value}
                    variant={filter === value ? "secondary" : "ghost"}
                    aria-pressed={filter === value}
                    onClick={() => {
                      if (
                        value === "Все" ||
                        value === "Пора на коррекцию" ||
                        value === "Постоянные" ||
                        value === "Новые"
                      ) {
                        setFilter(value);
                        setPage(1);
                      }
                    }}
                  >
                    {value}
                  </Button>
                ))}
              </div>
              <div className="clients-grid">
                {paged.map((client) => {
                  const status = clientStatus(client, store.appointments, now);
                  const visitCount = store.appointments.filter(
                    (a) => a.clientId === client.id && a.status !== "Отмена",
                  ).length;
                  return (
                    <article className="client-card" key={client.id}>
                      <div className="client-heading">
                        <div className={`client-avatar tone-${String(client.tone)}`}>
                          {initials(client.name)}
                        </div>
                           <div className="client-identity">                     

                          <h3>{client.name}</h3>
                          {client.instagram.length > 0 && (
                            <a
                              href={`https://instagram.com{client.instagram}/`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Camera size={12} />@{client.instagram}
                              <ArrowUpRight size={11} />
                            </a>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="edit-client"
                          title="Редактировать"
                          onClick={() => setModal({ kind: "client", client })}
                        >
                          <Pencil size={14} />
                        </Button>
                      </div>
                      {client.phone.length > 0 && (
                        <a className="client-phone" href={`tel:${client.phone.replaceAll(" ", "")}`}>
                          <Phone size={12} />
                          {client.phone}
                        </a>
                      )}
                      <div className="client-contact-channels">
                        <span>
                          <Clock3 size={12} />
                          {client.duration} мин. · {client.channel}
                        </span>
                        <div>
                          {(["Instagram", "Viber", "Телефон"] as const).map((channel) => {
                            const href = contactLink(client, channel);
                            return href.length > 0 ? (
                              <a
                                key={channel}
                                href={href}
                                target={channel === "Instagram" ? "_blank" : undefined}
                                rel="noreferrer"
                              >
                                {channel}
                              </a>
                            ) : null;
                          })}
                        </div>
                      </div>
                      <div className="lash-details">
                        <div className="detail-heading">
                          <Sparkles size={13} />
                          СХЕМА ПРОШЛОГО ВИЗИТА
                        </div>
                        <div className="lash-values">
                          <span>
                            <small>Изгиб</small>
                            <strong>{client.curl || "—"}</strong>
                          </span>
                          <span>
                            <small>Длина</small>
                            <strong>{client.length || "—"}</strong>
                          </span>
                          <span>
                            <small>Толщина</small>
                            <strong>{client.thickness || "—"}</strong>
                          </span>
                          <span>
                            <small>Эффект</small>
                            <strong>{client.effect || "—"}</strong>
                          </span>
                        </div>
                      </div>
                      <div className="client-note">
                        <span>✎</span>
                        <p>{client.note.length === 0 ? "Пока без заметок" : client.note}</p>
                      </div>
                      <div className="visit-row">
                        <span>
                          <CalendarDays size={12} />
                          {client.lastVisit.length > 0
                            ? prettyDate(client.lastVisit)
                            : "Ещё не была"}
                        </span>
                        <span>
                          {client.lastVisit.length > 0
                            ? `${String(daysSince(client.lastVisit, now))} дн. назад`
                            : "Новая клиентка"}
                        </span>
                      </div>
                      <div className="client-footer">
                        <span
                          className={`status-badge ${status === "Записана" ? "booked" : status === "Пора на коррекцию" ? "correction" : "regular"}`}
                        >
                          {status}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-pink-600"
                          onClick={() => setModal({ kind: "history", client })}
                        >
                          <History size={13} className="mr-1" /> История ({visitCount})
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Записать клиентку"
                          onClick={() => setModal({ kind: "appointment", clientId: client.id })}
                        >
                          <Plus />
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {totalPages > 1 && (
                <nav className="pagination" aria-label="Страницы клиенток">
                  <Button
                    variant="outline"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Назад
                  </Button>
                  <span>
                    Страница {currentPage} из {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Далее
                  </Button>
                </nav>
              )}
            </>
          )}
          {tab === "schedule" && (
            <>
              <BookingTools
                store={store}
                now={now}
                propose={(answer) => {
                  setModal({
                    kind: "appointment",
                    clientId: answer.clientId,
                    serviceId: answer.serviceId,
                    date: answer.date,
                    time: answer.time,
                  });
                }}
              />
              <Schedule
                store={store}
                now={now}
                book={(date, time) => {
                  setModal({ kind: "appointment", clientId: "", date, time });
                }}
                edit={(appointment) => {
                  setModal({ kind: "appointment", clientId: appointment.clientId, appointment });
                }}
                remind={(appointment) => {
                  void copyReminder(appointment);
                }}
                saveDay={(date, day) => {
                  setStore((previous) => ({
                    ...previous,
                    schedules: { ...previous.schedules, [date]: day },
                    daysOff: previous.daysOff.filter((value) => value !== date),
                  }));
                  void lashSupabase.upsertSchedule({
                    work_date: date,
                    mode: day.mode,
                    custom_slots: day.ranges
                      ? day.ranges.map((r) => `${r.start}-${r.end}`)
                      : null,
                  });
                  setNotice("График дня сохранён и синхронизирован с онлайн-записью");
                }}
              />
            </>
          )}
          {tab === "finance" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <section className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                  <span className="text-xs font-medium text-slate-500">Выручка (грязными)</span>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {stats.revenue.toLocaleString("ru-RU")} <small className="text-sm">BYN</small>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Выполнено процедур: {stats.count}
                  </p>
                </section>
                <section className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
                  <span className="text-xs font-medium text-slate-500">Расходные материалы</span>
                  <div className="mt-1 text-2xl font-bold text-amber-600">
                    −{monthlyExpenses.toLocaleString("ru-RU")}{" "}
                    <small className="text-sm">BYN</small>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">Затраты за текущий месяц</p>
                </section>
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
                  <span className="text-xs font-semibold text-emerald-700">Чистая прибыль</span>
                  <div className="mt-1 text-2xl font-bold text-emerald-700">
                    {netProfit.toLocaleString("ru-RU")} <small className="text-sm">BYN</small>
                  </div>
                  <p className="mt-1 text-xs text-emerald-600">Выручка минус расходники</p>
                </section>
              </div>

              <section className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Receipt size={18} className="text-pink-500" />
                    Учёт расходных материалов
                  </h3>
                  <Button
                    size="sm"
                    className="bg-pink-500 text-white hover:bg-pink-600"
                    onClick={() => setModal({ kind: "expense" })}
                  >
                    <Plus size={14} className="mr-1" /> Добавить расход
                  </Button>
                </div>
                {sbExpenses.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                    Пока нет записей о расходах (ресницы, клей, патчи, аренда). Нажмите «Добавить расход», чтобы учитывать чистую прибыль.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {sbExpenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <div>
                          <strong className="text-slate-900">{exp.title}</strong>
                          <div className="text-xs text-slate-400">
                            {exp.category} • {prettyDate(exp.expense_date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <strong className="text-amber-600">−{exp.amount} BYN</strong>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Удалить расход"
                            onClick={() => {
                              void lashSupabase
                                .deleteExpense(exp.id)
                                .then(() => refreshSupabase());
                            }}
                          >
                            <Trash2 size={14} className="text-slate-400 hover:text-red-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
          {tab === "services" && (
            <div className="services-grid">
              {store.services.map((service) => (
                <article className="service-card" key={service.id}>
                  <span className="service-icon">
                    <Sparkles />
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="service-edit"
                    title="Редактировать услугу"
                    onClick={() => setModal({ kind: "service", service })}
                  >
                    <Pencil />
                  </Button>
                  <h3>{service.name}</h3>
                  <span className="service-duration">
                    <Clock3 size={13} />
                    {service.duration} мин.
                  </span>
                  <strong className="service-price">
                    {service.price} <small>BYN</small>
                  </strong>
                </article>
              ))}
            </div>
          )}
          <footer className="main-footer">
            <span>
              <LashMark />
              LashBook <span>• С заботой о вашем деле</span>
            </span>
            <span>
              Сделано для мастера, с любовью <Heart size={12} />
            </span>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Мобильное меню">
        {tabs.map((item) => (
          <Button
            variant="ghost"
            className={tab === item.id ? "is-active" : ""}
            key={item.id}
            onClick={() => setTab(item.id)}
          >
            <item.icon />
            <span>{item.short}</span>
          </Button>
        ))}
      </nav>
      {notice.length > 0 && (
        <div role="status" className="toast">
          <Check size={17} />
          {notice}
        </div>
      )}
      {importOpen && (
        <ClientImport
          clients={store.clients}
          close={() => setImportOpen(false)}
          save={(contacts) => {
            const result = mergeContacts(store.clients, contacts);
            setStore((previous) => ({ ...previous, clients: result.clients }));
            setImportOpen(false);
            setFilter("Все");
            setQuery("");
            setPage(1);
            setNotice(
              `Добавлено: ${String(result.added)}. Пропущено дублей: ${String(result.duplicates)}`,
            );
          }}
        />
      )}
      <Dialog
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) {
            setModal(null);
          }
        }}
      >
        <DialogContent className="workspace-dialog">
          <DialogTitle>
            {modal?.kind === "client"
              ? modal.client === null
                ? "Новая клиентка"
                : "Карточка клиентки"
              : modal?.kind === "history"
                ? `История процедур: ${modal.client.name}`
                : modal?.kind === "appointment"
                  ? modal.appointment === undefined
                    ? "Новая запись"
                    : "Редактировать запись"
                  : modal?.kind === "service"
                    ? "Услуга и стоимость"
                    : modal?.kind === "expense"
                      ? "Добавить расход на материалы"
                      : modal?.kind === "pin"
                        ? "Сменить PIN-код кабинета"
                        : modal?.kind === "clearAll"
                          ? "Очистить демо-базу?"
                          : modal?.kind === "delete"
                            ? "Удалить клиентку?"
                              : modal?.kind === "visitSummary"
                  ? `Итоги процедуры: ${modal.client.name}`

                            : "Сбросить демо?"}
          </DialogTitle>
          <DialogDescription>
            {modal?.kind === "history"
              ? `Всего визитов: ${modal.client.visits}. Схема: изгиб ${modal.client.curl || "—"}, длина ${modal.client.length || "—"}, эффект ${modal.client.effect || "—"}.`
              : modal?.kind === "clearAll"
                ? "Удалим демо-клиенток и демо-записи, чтобы Яна могла начать с чистого листа (услуги и прайс сохранятся)."
                : "Маленькие детали для красивых встреч."}
          </DialogDescription>

          {modal?.kind === "history" && (
            <div className="space-y-3">
              {modal.client.note.length > 0 && (
                <div className="rounded-xl bg-pink-50/70 p-3 text-xs text-slate-700">
                  <strong>Заметки мастера:</strong> {modal.client.note}
                </div>
              )}
              {historyAppointments.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                  Пока нет записей в истории посещений этой клиентки.
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {historyAppointments.map((app) => {
                    const srv = store.services.find((s) => s.id === app.serviceId);
                                     const detail = visitDetails[app.id];
                  return (
                    <div
                      key={app.id}
                      className="rounded-xl border border-slate-100 bg-white p-3 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <strong className="text-slate-900">{srv?.name ?? "Процедура"}</strong>
                          <div className="text-xs text-slate-500">
                            {prettyDate(app.date)} в {app.time} · {app.status}
                            {detail?.durationText ? ` · Длительность: ${detail.durationText}` : ""}
                          </div>
                        </div>
                        <strong className="text-pink-600">{app.price} BYN</strong>
                      </div>
                      {detail?.summary && (
                        <div className="mt-2 rounded-lg bg-pink-50/70 px-2.5 py-1.5 text-xs text-slate-700">
                          <strong>Что делали:</strong> {detail.summary}
                        </div>
                      )}
                    </div>
                  );

                  })}
                </div>
              )}
              <div className="modal-actions">
                <Button
                  type="button"
                  onClick={() => setModal({ kind: "appointment", clientId: modal.client.id })}
                >
                  <Plus /> Записать снова
                </Button>
              </div>
            </div>
          )}
          {modal?.kind === "visitSummary" && (
            <form
              className="modal-form"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                                  const curve = field(form, "curve") || modal.client.curl;
                  const length = field(form, "length") || modal.client.length;
                  const thickness = field(form, "thickness") || modal.client.thickness;
                  const effect = field(form, "effect") || modal.client.effect;
                  const durationText = field(form, "durationText") || "2 ч 20 мин";
                  const extraNote = field(form, "extraNote");
                  const summary = `изгиб ${curve}, длина ${length}, толщина ${thickness}, эффект ${effect}${extraNote ? ` (${extraNote})` : ""}`;

                  const nextDetails = {
                    ...visitDetails,
                    [modal.appointment.id]: { durationText, summary },
                  };
                  setVisitDetails(nextDetails);
                  try {
                    localStorage.setItem("lashbase-visit-details-v1", JSON.stringify(nextDetails));
                  } catch {
                    // ignore storage errors
                  }

                  const updatedClient = {
                    ...modal.client,
                    curl: curve,
                    length,
                    thickness,
                    effect,
                    note: extraNote
                      ? `${extraNote}${modal.client.note ? ` · ${modal.client.note}` : ""}`
                      : modal.client.note,
                  };
                  setStore((previous) => ({
                    ...previous,
                    clients: previous.clients.map((c) =>
                      c.id === updatedClient.id ? updatedClient : c,
                    ),
                  }));
                  void lashSupabase.upsertClient({
                    id: updatedClient.id,
                    name: updatedClient.name,
                    contact: updatedClient.phone || updatedClient.instagram || "",
                    instagram: updatedClient.instagram || null,
                    phone: updatedClient.phone || null,
                    notes: JSON.stringify({
                      channel: updatedClient.channel,
                      duration: updatedClient.duration,
                      curl: updatedClient.curl,
                      length: updatedClient.length,
                      thickness: updatedClient.thickness,
                      effect: updatedClient.effect,
                      lastVisit: updatedClient.lastVisit,
                      visits: updatedClient.visits,
                      note: updatedClient.note,
                    }),
                  });
                setModal(null);
                setNotice("Итоги процедуры сохранены в историю клиентки!");
              }}
            >
              <p className="text-xs text-slate-500">
                Отметьте, что именно делали в этот визит и сколько заняла процедура — это сразу
                сохранится в истории клиентки.
              </p>
              <div className="form-grid">
                <label>
                  Изгиб
                  <select name="curve" defaultValue={modal.client.curve}>
                    {["C", "C+", "CC", "D", "L", "L+", "M", "B"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Длина (мм)
                  <input name="length" defaultValue={modal.client.length} placeholder="7-12" />
                </label>
                <label>
                  Толщина
                  <select name="thickness" defaultValue={modal.client.thickness}>
                    {["0.05", "0.07", "0.085", "0.10", "0.12", "0.15"].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Эффект
                  <input
                    name="effect"
                    defaultValue={modal.client.effect}
                    placeholder="Лисий / Кукольный / Мокрый"
                  />
                </label>
              </div>
              <label>
                Сколько делалась процедура
                <input
                  name="durationText"
                  defaultValue="2 ч 20 мин"
                  placeholder="Например: 2 ч 20 мин"
                />
              </label>
              <label>
                Комментарий по этому визиту (пожелания, составы, нюансы)
                <textarea
                  name="extraNote"
                  rows={2}
                  placeholder="Например: Попробовали изгиб L, внешний угол 12 мм"
                />
              </label>
              <div className="modal-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setModal(null);
                  }}
                >
                  Пропустить
                </Button>
                <Button type="submit">
                  <Check />
                  Сохранить итоги визита
                </Button>
              </div>
            </form>
          )}

          {modal?.kind === "expense" && (
            <form
              onSubmit={(e) => {
                void saveExpense(e);
              }}
              className="modal-form"
            >
              <label>
                Название расхода
                <input
                  name="title"
                  required
                  placeholder="Например: Клей, ресницы, патчи"
                />
              </label>
              <div className="form-grid">
                <label>
                  Сумма, BYN
                  <input name="amount" type="number" min="0.1" step="0.1" required placeholder="45" />
                </label>
                <label>
                  Категория
                  <select name="category" defaultValue="Материалы">
                    <option>Материалы</option>
                    <option>Аренда / студия</option>
                    <option>Реклама</option>
                    <option>Прочее</option>
                  </select>
                </label>
              </div>
              <label>
                Дата расхода
                <input name="expenseDate" type="date" defaultValue={dateKey(now)} />
              </label>
              <Button type="submit">
                <Check /> Сохранить расход
              </Button>
            </form>
          )}

          {modal?.kind === "pin" && (
            <form
              className="modal-form"
              onSubmit={(e) => {
                e.preventDefault();
                const nextPin = field(new FormData(e.currentTarget), "newPin");
                if (nextPin.length >= 4) {
                  setMasterPin(nextPin);
                  localStorage.setItem(pinStorageKey, nextPin);
                  setModal(null);
                  setNotice("Новый PIN-код сохранён");
                }
              }}
            >
              <label>
                Новый PIN-код (минимум 4 цифры)
                <input
                  name="newPin"
                  inputMode="numeric"
                  minLength={4}
                  maxLength={8}
                  required
                  defaultValue={masterPin}
                />
              </label>
              <Button type="submit">
                <Check /> Сохранить PIN-код
              </Button>
            </form>
          )}

          {modal?.kind === "client" && (
            <form onSubmit={saveClient} className="modal-form">
              <label>
                Имя и фамилия
                <input
                  name="name"
                  required
                  defaultValue={modal.client?.name ?? ""}
                  placeholder="Анна Иванова"
                />
              </label>
              <div className="form-grid">
                <label>
                  Instagram
                  <input
                    name="instagram"
                    defaultValue={modal.client?.instagram ?? ""}
                    placeholder="@username"
                  />
                </label>
                <label>
                  Телефон
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={modal.client?.phone ?? "+375 29 "}
                  />
                </label>
              </div>
                {modal.client && (() => {
                const rawInsta = (modal.client.instagram || "").trim();
                const cleanInsta = rawInsta.replace(/^@/, "");
                const cleanDigits = (modal.client.phone || "").replace(/\D/g, "");
                                const instaHref = rawInsta.startsWith("http")
                  ? rawInsta
                  : cleanInsta
                    ? ["https://instagram.com", cleanInsta].join("/")
                    : "";
                const tgHref = cleanDigits
                  ? ["https://t.me", `+${cleanDigits}`].join("/")
                  : cleanInsta
                    ? ["https://t.me", cleanInsta].join("/")
                    : "";
                const viberHref = cleanDigits ? `viber://chat?number=${cleanDigits}` : "";

                if (!instaHref && !tgHref && !viberHref) return null;
                return (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                    <span className="text-xs font-medium text-slate-500">Написать клиентке:</span>
                    {instaHref && (
                      <a
                        href={instaHref}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                      >
                        Instagram ↗
                      </a>
                    )}
                    {tgHref && (
                      <a
                        href={tgHref}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        Telegram ↗
                      </a>
                    )}
                    {viberHref && (
                      <a
                        href={viberHref}
                        className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                      >
                        Viber ↗
                      </a>
                    )}
                  </div>
                );
              })()}

              <div className="form-grid">
                <label>
                  Длительность процедуры
                  <select name="duration" defaultValue={modal.client?.duration ?? 120}>
                    <option value="90">1 ч 30 мин</option>
                    <option value="120">2 ч</option>
                    <option value="150">2 ч 30 мин</option>
                    <option value="180">3 ч</option>
                  </select>
                </label>
                <label>
                  Канал связи
                  <select name="channel" defaultValue={modal.client?.channel ?? "Instagram"}>
                    <option>Instagram</option>
                    <option>Viber</option>
                    <option>Телефон</option>
                  </select>
                </label>
              </div>
              <div className="form-grid">
                <label>
                  Изгиб
                  <select name="curl" defaultValue={modal.client?.curl ?? "C"}>
                    {["C", "C+", "CC", "CD", "CM", "CL", "D", "L", "L+", "M", "B"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Длина, мм
                  <input name="length" required defaultValue={modal.client?.length ?? "7–12"} />
                </label>
                <label>
                  Толщина
                  <select name="thickness" defaultValue={modal.client?.thickness ?? "0.07"}>
                    <option>0.07</option>
                    <option>0.10</option>
                  </select>
                </label>
                <label>
                  Эффект
                  <select name="effect" defaultValue={modal.client?.effect ?? "Натуральный"}>
                    {["Лисий", "Лиса-кукла", "Кукольный", "Натуральный", "Мокрый", "Ламинирование"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Последний визит
                <input
                  name="lastVisit"
                  type="date"
                  defaultValue={modal.client?.lastVisit ?? dateKey(now)}
                />
              </label>
              <label>
                Количество визитов
                <input
                  name="visits"
                  type="number"
                  min="0"
                  required
                  defaultValue={modal.client?.visits ?? 0}
                />
              </label>
              <label>
                Заметки и состав ламинирования
                <textarea
                  name="note"
                  rows={3}
                  defaultValue={modal.client?.note ?? ""}
                  placeholder="Предпочтения, особенности, маленькие детали..."
                />
              </label>
              <div className="modal-actions">
                {modal.client !== null && (
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      if (modal.client !== null) {
                        setModal({ kind: "delete", client: modal.client });
                      }
                    }}
                  >
                    <Trash2 />
                    Удалить
                  </Button>
                )}
                <Button type="submit">
                  <Check />
                  Сохранить клиентку
                </Button>
              </div>
            </form>
          )}
          {modal?.kind === "appointment" && (
            <form className="modal-form" onSubmit={saveAppointment}>
              <label>
                Клиентка
                <select required name="clientId" defaultValue={modal.clientId}>
                  <option value="" disabled>
                    Выберите клиентку
                  </option>
                  {store.clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Услуга
                <select
                  name="serviceId"
                  required
                  defaultValue={modal.appointment?.serviceId ?? modal.serviceId}
                  onChange={(event) => {
                    const service = store.services.find((item) => item.id === event.target.value);
                    const priceInput = priceRef.current;
                    if (service !== undefined && priceInput !== null) {
                      priceInput.value = String(service.price);
                    }
                  }}
                >
                  {store.services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} — {service.price} BYN
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  Дата
                  <input
                    type="date"
                    name="date"
                    required
                    defaultValue={modal.appointment?.date ?? modal.date ?? dateKey(now)}
                  />
                </label>
                <label>
                  Время
                  <input
                    type="time"
                    name="time"
                    required
                    defaultValue={modal.appointment?.time ?? modal.time ?? "10:00"}
                  />
                </label>
              </div>
              <div className="form-grid">
                <label>
                  Цена, BYN
                  <input
                    ref={priceRef}
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={
                      modal.appointment?.price ??
                      store.services.find((item) => item.id === modal.serviceId)?.price ??
                      store.services[0]?.price ??
                      0
                    }
                  />
                </label>
                <label>
                  Статус
                  <select name="status" defaultValue={modal.appointment?.status ?? "Ожидается"}>
                  <option>Ожидается</option>
                {new Date(
                  `${modal.appointment?.date ?? modal.date ?? dateKey(now)}T${modal.appointment?.time ?? modal.time ?? "00:00"}:00`,
                ).getTime() <= now.getTime() && <option>Выполнено</option>}
                    <option>Отмена</option>
                  </select>
                </label>
              </div>
                            <div className="rounded-xl border border-pink-100 bg-pink-50/40 p-3">
                <div className="mb-2 text-xs font-semibold text-pink-800">
                  Параметры работы на этом сеансе (после выполнения)
                </div>
                <div className="form-grid">
                  <label>
                    Толщина
                    <select name="sessionThickness" defaultValue="">
                      <option value="">Без изменений</option>
                      {["0.05", "0.07", "0.085", "0.10", "0.12", "0.15"].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Изгиб
                    <select name="sessionCurve" defaultValue="">
                      <option value="">Без изменений</option>
                            {["C", "C+", "CC", "CD", "CM", "CL", "D", "L", "L+", "M", "B"].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Эффект
                 <select name="sessionEffect" defaultValue="">
                      <option value="">Без изменений</option>
                      {["Лисий", "Лиса-кукла", "Кукольный", "Натуральный", "Мокрый", "Ламинирование"].map((ef) => (
                        <option key={ef} value={ef}>
                          {ef}
                        </option>
                      ))}
                  </select>
                  </label>
                  <label>
                    Длина (мм)
                    <input name="sessionLength" placeholder="Например: 7-12" />
                  </label>
                </div>
                <label className="mt-2 block">
                  Заметки по сеансу
                  <textarea
                    name="sessionNote"
                    rows={2}
                    placeholder="Пожелания, составы, нюансы процедуры..."
                  />
                </label>
              </div>
              <div className="modal-actions">
                {modal.appointment !== undefined && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      const appointment = modal.appointment;
                      if (appointment !== undefined && window.confirm("Удалить запись?")) {
                        setStore((previous) => ({
                          ...previous,
                          appointments: previous.appointments.filter(
                            (item) => item.id !== appointment.id,
                          ),
                        }));
                        setModal(null);
                        setNotice("Запись удалена");
                        void lashSupabase.deleteBooking(appointment.id);

                      }
                    }}
                  >
                    <Trash2 />
                    Удалить
                  </Button>
                )}
                <Button type="submit">
                  <Check />
                  {modal.appointment === undefined ? "Добавить запись" : "Сохранить запись"}
                </Button>
              </div>
            </form>
          )}
          {modal?.kind === "service" && (
            <form className="modal-form" onSubmit={saveService}>
              <label>
                Название
                <input name="name" required defaultValue={modal.service?.name ?? ""} />
              </label>
              <div className="form-grid">
                <label>
                  Стоимость, BYN
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={modal.service?.price ?? 55}
                  />
                </label>
                <label>
                  Длительность, мин.
                  <input
                    name="duration"
                    type="number"
                    min="1"
                    required
                    defaultValue={modal.service?.duration ?? 90}
                  />
                </label>
              </div>
                <div className="modal-actions">
                {modal.service !== null && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      const target = modal.service;
                      if (target !== null) {
                        setStore((previous) => ({
                          ...previous,
                          services: previous.services.filter((item) => item.id !== target.id),
                        }));
                        setModal(null);
                        setNotice("Услуга удалена");
                      }
                    }}
                  >
                    <Trash2 />
                    Удалить
                  </Button>
                )}
                <Button type="submit">
                  <Check />
                  Сохранить услугу
                </Button>
              </div>

            </form>
          )}
          {(modal?.kind === "reset" || modal?.kind === "delete" || modal?.kind === "clearAll") && (
            <div className="modal-actions">
              <Button variant="outline" onClick={() => setModal(null)}>
                Отмена
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (modal.kind === "reset") {
                    setStore(createDemo(now));
                    setQuery("");
                    setFilter("Все");
                    setNotice("Демо восстановлено");
                                        } else if (modal.kind === "clearAll") {
                        const oldBookingIds = store.appointments.map((a) => a.id);
                        const oldClientIds = store.clients.map((c) => c.id);
                        try {
                          localStorage.setItem("lashbase-demo-cleared", "1");
                        } catch {}
                        setStore((prev) => ({
                          ...prev,
                          clients: [],
                          appointments: [],
                        }));
                        setNotice("Демо-данные очищены — можно работать с нуля!");
                        void Promise.all([
                          ...oldBookingIds.map((id) => lashSupabase.deleteBooking(id).catch(() => {})),
                          ...oldClientIds.map((id) => lashSupabase.deleteClient(id).catch(() => {})),
                        ]).then(() => refreshSupabase());
                      } else {
                        const id = modal.client.id;
                        const clientBookingIds = store.appointments
                          .filter((item) => item.clientId === id)
                          .map((item) => item.id);
                        setStore((previous) => ({
                          ...previous,
                          clients: previous.clients.filter((client) => client.id !== id),
                          appointments: previous.appointments.filter((item) => item.clientId !== id),
                        }));
                        setNotice("Клиентка удалена");
                        void Promise.all([
                          ...clientBookingIds.map((bId) => lashSupabase.deleteBooking(bId).catch(() => {})),
                          lashSupabase.deleteClient(id).catch(() => {}),
                        ]).then(() => refreshSupabase());
                      }

                  setModal(null);
                }}
              >
                {modal.kind === "reset"
                  ? "Сбросить демо"
                  : modal.kind === "clearAll"
                    ? "Очистить демо"
                    : "Удалить"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
