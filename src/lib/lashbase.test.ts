import { describe, expect, it } from "vitest";
import { createDemo, matchesClient, clientStatus, monthlyStats, reminder } from "./lashbase";
const now = new Date("2026-12-06T12:00:00");
describe("LashBook rules", () => {
  it("starts with eight clients and the requested BYN prices", () => {
    const data = createDemo(now);
    expect(data.clients).toHaveLength(8);
    expect(data.services.map((service) => service.price)).toEqual([55, 65, 75, 50, 15]);
  });
  it("searches names, Instagram and unformatted Belarusian phones", () => {
    const client = createDemo(now).clients[0];
    if (client === undefined) {
      throw new Error("Missing demo client");
    }
    expect(matchesClient(client, "@alina")).toBe(true);
    expect(matchesClient(client, "КОВАЛЬ")).toBe(true);
    expect(matchesClient(client, "375296312458")).toBe(true);
    expect(matchesClient(client, "unknown")).toBe(false);
  });
  it("prioritizes bookings and marks correction after 21 days", () => {
    const data = createDemo(now);
    const client = data.clients[0];
    if (client === undefined) {
      throw new Error("Missing demo client");
    }
    expect(clientStatus(client, [], now)).toBe("Пора на коррекцию");
    expect(clientStatus({ ...client, lastVisit: "2026-11-16" }, [], now)).toBe(
      "Постоянная клиентка",
    );
    expect(
      clientStatus(
        client,
        [
          {
            id: "test",
            clientId: client.id,
            serviceId: "s0",
            date: "2026-12-07",
            time: "10:00",
            price: 55,
            status: "Ожидается",
          },
        ],
        now,
      ),
    ).toBe("Записана");
  });
  it("counts only completed procedures in the current month", () => {
    expect(
      monthlyStats(
        [
          {
            id: "1",
            clientId: "c0",
            serviceId: "s0",
            date: "2026-12-01",
            time: "10:00",
            price: 55,
            status: "Выполнено",
          },
          {
            id: "2",
            clientId: "c0",
            serviceId: "s1",
            date: "2026-12-02",
            time: "10:00",
            price: 65,
            status: "Отмена",
          },
        ],
        now,
      ),
    ).toEqual({ revenue: 55, count: 1, average: 55 });
  });
  it("personalizes a reminder from Yana", () => {
    const text = reminder("Анна Савицкая", "2026-12-07", "11:00", "Классика");
    expect(text).toContain("Анна");
    expect(text).toContain("11:00");
    expect(text).toContain("Мастер Яна, Брест");
  });
});
