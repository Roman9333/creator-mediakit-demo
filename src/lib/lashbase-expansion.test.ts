import { describe, expect, it } from "vitest";
import {
  createDemo,
  storeSchema,
  selectClients,
  isAvailable,
  parseContacts,
  parseInstagram,
  mergeContacts,
  clientsCsv,
  clientStatus,
} from "./lashbase";
const now = new Date("2026-12-07T12:00:00");
describe("Expanded LashBook rules", () => {
  it("reads existing browser data without losing clients", () => {
    const demo = createDemo(now);
    const stored = {
      clients: demo.clients,
      services: demo.services,
      appointments: demo.appointments,
    };
    expect(storeSchema.parse(stored).daysOff).toEqual([]);
    expect(storeSchema.parse(stored).clients).toHaveLength(8);
  });
  it("finds names, Instagram, Belarusian phones and notes in pasted lines", () => {
    expect(
      parseContacts(
        "Анна Иванова @anna +375 29 123 45 67 — чувствительные глаза\nМария @maria — натуральный эффект",
      ),
    ).toEqual([
      {
        name: "Анна Иванова",
        instagram: "anna",
        phone: "+375 29 123 45 67",
        note: "чувствительные глаза",
        lastDialogue: "",
      },
      {
        name: "Мария",
        instagram: "maria",
        phone: "",
        note: "натуральный эффект",
        lastDialogue: "",
      },
    ]);
  });
  it("imports standard Instagram threads and dialogue dates without inventing visits", () => {
    const contacts = parseInstagram(
      JSON.stringify({
        title: "Анна",
        participants: [{ name: "Яна" }, { name: "Анна", username: "anna" }],
        messages: [{ timestamp_ms: new Date("2026-12-06T12:00:00Z").getTime() }],
      }),
    );
    expect(contacts).toEqual([
      {
        name: "Анна",
        instagram: "anna",
        phone: "",
        note: "Импорт из Instagram",
        lastDialogue: "2026-12-06",
      },
    ]);
    const merged = mergeContacts([], contacts);
    expect(merged.clients[0]?.visits).toBe(0);
    expect(merged.clients[0]?.lastVisit).toBe("");
  });
  it("deduplicates within a batch and against existing names, handles and phones", () => {
    const contacts = parseContacts(
      "Анна @anna +375 29 123 45 67\nАнна @ANNA\nАня +375291234567\nМария\nМария",
    );
    const first = mergeContacts([], contacts);
    expect(first.added).toBe(2);
    expect(first.duplicates).toBe(3);
    expect(mergeContacts(first.clients, contacts).added).toBe(0);
  });
  it("filters new and regular clients and sorts by name and visit count", () => {
    const store = createDemo(now);
    store.clients = mergeContacts(store.clients, parseContacts("Яна @new_client")).clients;
    expect(selectClients(store, "", "Новые", "name", now).map((client) => client.name)).toEqual([
      "Яна",
    ]);
    expect(selectClients(store, "", "Постоянные", "visits", now)[0]?.visits).toBe(10);
    expect(selectClients(store, "", "Все", "name", now)[0]?.name).toBe("Алина Ковальчук");
    const imported = store.clients.at(-1);
    if (imported === undefined) {
      throw new Error("Missing imported client");
    }
    expect(clientStatus(imported, [], now)).toBe("Новая клиентка");
  });
  it("offers times only between 09:00 and 21:00 and respects procedure duration", () => {
    const store = createDemo(now);
    expect(isAvailable(store, "2026-12-08", "09:00", 90)).toBe(true);
    expect(isAvailable(store, "2026-12-08", "08:30", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-08", "20:00", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-07", "10:30", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-07", "10:00", 120, "a0")).toBe(true);
  });
  it("blocks new bookings on days off but preserves existing appointments", () => {
    const store = createDemo(now);
    store.daysOff.push("2026-12-07");
    expect(isAvailable(store, "2026-12-07", "09:00", 60)).toBe(false);
    expect(store.appointments.find((item) => item.id === "a0")?.date).toBe("2026-12-07");
  });
  it("exports all client fields in Excel CSV and neutralizes spreadsheet formulas", () => {
    const clients = mergeContacts([], parseContacts("Анна @anna — =SUM(A1)")).clients;
    const csv = clientsCsv(clients);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Дата диалога"');
    expect(csv).toContain('"anna"');
    expect(csv).toContain('"\'=SUM(A1)"');
  });
});
