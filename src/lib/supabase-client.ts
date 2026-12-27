const SUPABASE_URL = "https://amqqlluhtazwzfslekzc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFtcXFsbHVodGF6d3pmc2xla3pjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNTk5NjYsImV4cCI6MjExMjkzNTk2Nn0.JnU7QA4SrXQTliriCp-tJnoLNCb3L_fVv-q7n3J9FmI";


export interface SbBooking {
  id: string;
  client_id?: string | null;
  client_name: string;
  client_contact: string;
  service_name: string;
  duration_minutes: number;
  price: number;
  booking_date: string;
  booking_time: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  notes?: string | null;
  created_at?: string;
}

export interface SbDaySchedule {
  work_date: string;
  mode: "full" | "afternoon" | "morning" | "custom" | "off";
  custom_slots?: string[] | null;
}

export interface SbClient {
  id: string;
  name: string;
  contact: string;
  instagram?: string | null;
  phone?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface SbExpense {
  id: string;
  title: string;
  amount: number;
  category: string;
  expense_date: string;
  notes?: string | null;
  created_at?: string;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,

    "Content-Type": "application/json",
    ...extra,
  };
}

async function sbFetch<T>(path: string, init?: RequestInit): Promise<T> {
    if (typeof window !== "undefined" && window.location.hostname.includes("demo")) {
    return undefined as T;
  }

  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: headers(init?.headers as Record<string, string> | undefined),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Supabase error ${String(response.status)}`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text.length > 0 ? JSON.parse(text) : undefined) as T;
}

export const lashSupabase = {
  async listBookings(): Promise<SbBooking[]> {
    return (
      (await sbFetch<SbBooking[]>(
        "bookings?select=*&order=booking_date.asc,booking_time.asc",
      )) ?? []
    );
  },

  async createBooking(
    payload: Omit<SbBooking, "id" | "created_at">,
  ): Promise<SbBooking | undefined> {
    const rows = await sbFetch<SbBooking[]>("bookings", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    return rows?.[0];
  },

  async updateBooking(
    id: string,
    patch: Partial<SbBooking>,
  ): Promise<SbBooking | undefined> {
    const rows = await sbFetch<SbBooking[]>(`bookings?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(patch),
    });
    return rows?.[0];
  },

  async deleteBooking(id: string): Promise<void> {
    await sbFetch<void>(`bookings?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  async listSchedules(): Promise<SbDaySchedule[]> {
    return (await sbFetch<SbDaySchedule[]>("day_schedules?select=*")) ?? [];
  },

  async upsertSchedule(schedule: SbDaySchedule): Promise<void> {
    await sbFetch<void>("day_schedules?on_conflict=work_date", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(schedule),
    });
  },

  async listClients(): Promise<SbClient[]> {
    return (
      (await sbFetch<SbClient[]>("clients?select=*&order=created_at.desc")) ?? []
    );
  },

  async createClient(
    payload: Omit<SbClient, "id" | "created_at">,
  ): Promise<SbClient | undefined> {
    const rows = await sbFetch<SbClient[]>("clients", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    return rows?.[0];
  },
  async upsertClient(payload: SbClient): Promise<void> {
    await sbFetch<void>("clients?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(payload),
    });
  },

  async deleteClient(id: string): Promise<void> {
    await sbFetch<void>(`clients?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  async listExpenses(): Promise<SbExpense[]> {
    return (
      (await sbFetch<SbExpense[]>(
        "expenses?select=*&order=expense_date.desc,created_at.desc",
      )) ?? []
    );
  },

  async createExpense(
    payload: Omit<SbExpense, "id" | "created_at">,
  ): Promise<SbExpense | undefined> {
    const rows = await sbFetch<SbExpense[]>("expenses", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(payload),
    });
    return rows?.[0];
  },

  async deleteExpense(id: string): Promise<void> {
    await sbFetch<void>(`expenses?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
