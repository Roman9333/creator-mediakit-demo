import { describe, expect, it } from "vitest";
import { createDemo, storeSchema, dayScheduleSchema, isAvailable, freeTimes, freeWindowsText, contactLink, appointmentDuration } from "./lashbase";
import { validProposal } from "./yana-assistant";
const now = new Date("2026-12-08T12:00:00");
describe("LashBook flexible family schedule", () => {
  it("migrates old browser data without dropping clients or days off", () => {
    const demo = createDemo(now);
    const clients = demo.clients.map(({duration: _duration, channel: _channel, ...client}) => client);
    const restored = storeSchema.parse({clients, services: demo.services, appointments: demo.appointments, daysOff: ["2026-12-09"]});
    expect(restored.clients).toHaveLength(8);
    expect(restored.clients[0]?.duration).toBe(120);
    expect(restored.clients[0]?.channel).toBe("Instagram");
    expect(restored.schedules).toEqual({});
    expect(isAvailable(restored, "2026-12-09", "10:00", 120)).toBe(false);
  });
  it("limits full days to 09:00–20:00", () => {
    const store = createDemo(now); store.appointments = [];
    expect(isAvailable(store, "2026-12-09", "08:30", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-09", "18:30", 90)).toBe(true);
    expect(isAvailable(store, "2026-12-09", "19:00", 90)).toBe(false);
  });
  it("applies afternoon, morning, custom and off only to their date", () => {
    const store = createDemo(now); store.appointments = [];
    store.schedules["2026-12-09"] = {mode:"afternoon",start:"14:00",end:"20:00"};
    expect(isAvailable(store, "2026-12-09", "13:30", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-09", "14:00", 180)).toBe(true);
    expect(isAvailable(store, "2026-12-10", "09:00", 90)).toBe(true);
    store.schedules["2026-12-09"] = {mode:"morning",start:"09:00",end:"13:30"};
    expect(isAvailable(store, "2026-12-09", "12:00", 90)).toBe(true);
    expect(isAvailable(store, "2026-12-09", "12:30", 90)).toBe(false);
    store.schedules["2026-12-09"] = {mode:"custom",start:"11:00",end:"17:30"};
    expect(isAvailable(store, "2026-12-09", "10:30", 90)).toBe(false);
    expect(isAvailable(store, "2026-12-09", "14:30", 180)).toBe(true);
    store.schedules["2026-12-09"] = {mode:"off",start:"09:00",end:"20:00"};
    expect(freeTimes(store,"2026-12-09",90,now)).toEqual([]);
    expect(dayScheduleSchema.safeParse({mode:"custom",start:"17:30",end:"11:00"}).success).toBe(false);
  });
  it("reserves the individual recorded duration and excludes cancelled appointments", () => {
    const store = createDemo(now); store.appointments = [{id:"test",clientId:"c0",serviceId:"s0",date:"2026-12-09",time:"11:00",duration:180,price:55,status:"Ожидается"}];
    const appointment = store.appointments[0];
    if (appointment === undefined) {throw new Error("Missing appointment");}
    expect(appointmentDuration(store,appointment)).toBe(180);
    expect(isAvailable(store,"2026-12-09","13:30",90)).toBe(false);
    expect(isAvailable(store,"2026-12-09","14:00",90)).toBe(true);
    const client = store.clients[0];
    if (client === undefined) {throw new Error("Missing client");}
    client.duration = 90;
    expect(appointmentDuration(store,appointment)).toBe(180);
    appointment.status = "Отмена";
    expect(isAvailable(store,"2026-12-09","13:30",90)).toBe(true);
  });
  it("generates seven-day slots using the client duration without past times", () => {
    const store = createDemo(now); store.appointments = [];
    store.schedules["2026-12-09"] = {mode:"morning",start:"09:00",end:"13:30"};
    expect(freeTimes(store,"2026-12-08",120,now)[0]).toBe("12:30");
    expect(freeTimes(store,"2026-12-09",180,now)).toEqual(["09:00","09:30","10:00","10:30"]);
    const text = freeWindowsText(store,180,now,"Ольга Климчук");
    expect(text).toContain("Привет, Ольга!");
    expect(text).toContain("14 декабря");
    expect(text).not.toContain("15 декабря");
    expect(text).toContain("180 мин.");
  });
  it("opens Instagram direct, Viber or telephone using valid contacts", () => {
    const client = createDemo(now).clients[0];
    if (client === undefined) {throw new Error("Missing client");}
    expect(contactLink(client,"Instagram")).toBe("https://ig.me/m/alina_brest");
    expect(contactLink(client,"Viber")).toBe("viber://chat?number=%2B375296312458");
    expect(contactLink(client,"Телефон")).toBe("tel:+375296312458");
    expect(contactLink({...client,phone:""},"Viber")).toBe("");
  });
  it("rejects AI proposals outside hours or with unknown clients or occupied time", () => {
    const store = createDemo(now);
    const answer = {text:"Предложение",clientId:"c0",serviceId:"s1",date:"2026-12-11",time:"14:00"};
    store.schedules[answer.date] = {mode:"afternoon",start:"14:00",end:"20:00"};
    expect(validProposal(store,answer,now)).toBe(true);
    expect(validProposal(store,{...answer,time:"13:00"},now)).toBe(false);
    expect(validProposal(store,{...answer,clientId:"unknown"},now)).toBe(false);
    store.appointments.push({id:"busy",clientId:"c1",serviceId:"s1",date:answer.date,time:"14:00",duration:120,price:65,status:"Ожидается"});
    expect(validProposal(store,answer,now)).toBe(false);
  });
});
