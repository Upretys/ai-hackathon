"use client";

import {
  ApiListResponse,
  ApiObjectResponse,
  AuditItem,
  AvailabilitySlot,
  CaseworkerRow,
  ConversationItem,
  DataExportPayload,
  HealthPayload,
  HourLogStatus,
  MonthlyReportPayload,
  NotificationItem,
  OpportunityDetail,
  OpportunityListItem,
  OpportunityShift,
  OpportunityType,
  OrgAnalytics,
  OrgRow,
  RecipientDetail,
  RecipientHistoryMonth,
  RecipientHistoryPayload,
  RecipientHourLog,
  RecipientHoursPayload,
  RecipientListRow,
  RecipientMonthProgress,
  RecipientNote,
  RecipientStatus,
  ScheduledMessage,
  ShiftListItem,
  StatsPayload,
  TimePreference,
  VerificationItem,
  VerificationResponse
} from "@/lib/types";

class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface OpportunityFilters {
  type?: OpportunityType;
  language?: string;
  transport?: "true" | "false";
  day?: number;
  time?: string;
  available?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface ShiftFilters {
  org_id?: string;
  day?: number;
  available?: boolean;
}

export interface OrgWritePayload {
  name: string;
  address: string;
  type: OpportunityType;
  supervisor_name: string;
  supervisor_phone: string;
  supervisor_email?: string;
  languages?: string[];
  bus_route?: string;
  requirements?: string;
  active?: boolean;
  shifts: Array<{
    day_of_week: number;
    start_time: string;
    end_time: string;
    slots: number;
  }>;
}

export interface RecipientsSearchFilters {
  q?: string;
  status?: RecipientStatus;
  language?: string;
  caseworker_id?: string;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://hackathon-six-lyart.vercel.app").replace(/\/$/, "");

const numeric = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const optionalNumber = (value: unknown): number | undefined => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const stringValue = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
};

const boolValue = (value: unknown, fallback = false): boolean => {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") {
      return true;
    }
    if (value.toLowerCase() === "false") {
      return false;
    }
  }
  return fallback;
};

const arrayValue = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const daysLeftInMonth = (): number => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  return Math.max(1, lastDay - now.getDate() + 1);
};

const normalizeStatus = (raw: unknown, verifiedHours: number): RecipientStatus => {
  const value = stringValue(raw).toLowerCase();
  if (value === "compliant" || value === "on_track" || value === "falling_behind" || value === "at_risk") {
    return value;
  }
  if (verifiedHours >= 80) {
    return "compliant";
  }
  if (verifiedHours >= 60) {
    return "on_track";
  }
  if (verifiedHours >= 30) {
    return "falling_behind";
  }
  return "at_risk";
};

const buildUrl = (path: string, query?: Record<string, string | number | boolean | undefined>): string => {
  const basePath = path.startsWith("http") ? path : `${API_BASE}${path}`;
  if (!query) {
    return basePath;
  }
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      return;
    }
    params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
};

const getArrayPayload = <T,>(payload: unknown): ApiListResponse<T> => {
  const data = arrayValue<T>(asRecord(payload).data ?? payload);
  const countRaw = asRecord(payload).count;
  return {
    data,
    count: typeof countRaw === "number" ? countRaw : data.length
  };
};

const getObjectPayload = <T extends object>(payload: unknown): T => {
  const root = asRecord(payload);
  if (root.data && typeof root.data === "object") {
    return root.data as T;
  }
  return root as T;
};

const mapShift = (raw: unknown): OpportunityShift => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    day_of_week: numeric(row.day_of_week),
    start_time: stringValue(row.start_time),
    end_time: stringValue(row.end_time),
    slots: numeric(row.slots),
    slots_filled: numeric(row.slots_filled)
  };
};

const mapOpportunity = (raw: unknown): OpportunityListItem => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    name: stringValue(row.name, "Unknown organization"),
    address: stringValue(row.address, "Address unavailable"),
    type: (stringValue(row.type, "volunteer") as OpportunityType) || "volunteer",
    languages: arrayValue<string>(row.languages).map((entry) => stringValue(entry)),
    bus_route: stringValue(row.bus_route),
    distance_miles: optionalNumber(row.distance_miles),
    latitude: optionalNumber(row.latitude),
    longitude: optionalNumber(row.longitude),
    supervisor_name: stringValue(row.supervisor_name),
    supervisor_phone: stringValue(row.supervisor_phone),
    requirements: stringValue(row.requirements, "None listed"),
    active: boolValue(row.active, true),
    shifts: arrayValue(row.shifts).map(mapShift)
  };
};

const mapRecipientRow = (raw: unknown): RecipientListRow => {
  const row = asRecord(raw);
  const verifiedHours = numeric(row.verified_hours_this_month ?? row.verified_hours ?? row.verified_hours_this_month ?? 0);
  const pendingHours = numeric(row.pending_hours_this_month ?? row.pending_hours ?? 0);
  const totalHours = numeric(row.total_hours_this_month ?? row.total_hours ?? verifiedHours + pendingHours);

  return {
    id: stringValue(row.id),
    name: stringValue(row.name, "Unnamed recipient"),
    phone: stringValue(row.phone),
    language: stringValue(row.language, "en"),
    last_4_case: stringValue(row.last_4_case),
    registered: boolValue(row.registered, false),
    created_at: stringValue(row.created_at),
    total_hours_this_month: totalHours,
    verified_hours_this_month: verifiedHours,
    pending_hours_this_month: pendingHours,
    status: normalizeStatus(row.status, verifiedHours),
    caseworker_id: stringValue(row.caseworker_id)
  };
};

const mapMonthProgress = (raw: unknown): RecipientMonthProgress => {
  const row = asRecord(raw);
  const verified = numeric(row.verified_hours);
  const pending = numeric(row.pending_hours);
  const total = numeric(row.total_hours, verified + pending);
  const rejected = numeric(row.rejected_hours);
  const remaining = Math.max(0, 80 - verified);
  const daysLeft = Math.max(1, numeric(row.days_left, daysLeftInMonth()));
  const hoursPerDayNeeded =
    typeof row.hours_per_day_needed === "number"
      ? numeric(row.hours_per_day_needed)
      : Number((remaining / daysLeft).toFixed(1));

  return {
    total_hours: total,
    verified_hours: verified,
    pending_hours: pending,
    rejected_hours: rejected,
    remaining,
    days_left: daysLeft,
    hours_per_day_needed: hoursPerDayNeeded,
    status: normalizeStatus(row.status, verified),
    orgs_worked: arrayValue<string>(row.orgs_worked).map((item) => stringValue(item))
  };
};

const mapRecipientDetail = (raw: unknown): RecipientDetail => {
  const row = asRecord(raw);
  const monthProgressRaw = row.month_progress && typeof row.month_progress === "object" ? row.month_progress : row;

  return {
    id: stringValue(row.id),
    name: stringValue(row.name, "Unnamed recipient"),
    phone: stringValue(row.phone),
    language: stringValue(row.language, "en"),
    last_4_case: stringValue(row.last_4_case),
    registered: boolValue(row.registered, false),
    created_at: stringValue(row.created_at),
    month_progress: mapMonthProgress(monthProgressRaw),
    caseworker: row.caseworker && typeof row.caseworker === "object" ? (row.caseworker as RecipientDetail["caseworker"]) : undefined
  };
};

const mapHourLog = (raw: unknown): RecipientHourLog => {
  const row = asRecord(raw);
  const statusRaw = stringValue(row.status, "pending").toLowerCase();
  const status: HourLogStatus = statusRaw === "verified" || statusRaw === "rejected" ? (statusRaw as HourLogStatus) : "pending";

  return {
    id: stringValue(row.id),
    org_name: stringValue(row.org_name ?? row.organization, "Unknown organization"),
    hours: numeric(row.hours),
    date: stringValue(row.date).slice(0, 10),
    status,
    supervisor_name: stringValue(row.supervisor_name)
  };
};

const mapHistoryMonth = (raw: unknown): RecipientHistoryMonth => {
  const row = asRecord(raw);
  const verified = numeric(row.verified_hours);

  return {
    month: numeric(row.month),
    year: numeric(row.year),
    month_name: stringValue(row.month_name),
    total_hours: numeric(row.total_hours),
    verified_hours: verified,
    pending_hours: numeric(row.pending_hours),
    rejected_hours: numeric(row.rejected_hours),
    status: normalizeStatus(row.status, verified),
    orgs: arrayValue<string>(row.orgs).map((entry) => stringValue(entry))
  };
};

const mapVerification = (raw: unknown): VerificationItem => {
  const row = asRecord(raw);
  const responseRaw = row.response;
  const response = responseRaw === "Y" || responseRaw === "N" || responseRaw === "TIMEOUT" ? (responseRaw as VerificationResponse) : null;
  const hourLogs = row.hour_logs && typeof row.hour_logs === "object" ? asRecord(row.hour_logs) : null;

  return {
    id: stringValue(row.id),
    supervisor_phone: stringValue(row.supervisor_phone),
    sent_at: stringValue(row.sent_at),
    responded_at: row.responded_at ? stringValue(row.responded_at) : null,
    response,
    hour_logs: hourLogs
      ? {
          id: stringValue(hourLogs.id),
          hours: numeric(hourLogs.hours),
          date: stringValue(hourLogs.date),
          status: (stringValue(hourLogs.status, "pending") as HourLogStatus) || "pending",
          users: hourLogs.users && typeof hourLogs.users === "object" ? (hourLogs.users as { name?: string }) : undefined,
          orgs: hourLogs.orgs && typeof hourLogs.orgs === "object" ? (hourLogs.orgs as { name?: string }) : undefined
        }
      : undefined
  };
};

const mapNotification = (raw: unknown): NotificationItem => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    caseworker_id: stringValue(row.caseworker_id),
    user_id: stringValue(row.user_id),
    type: (stringValue(row.type, "general") as NotificationItem["type"]) || "general",
    title: stringValue(row.title),
    body: stringValue(row.body),
    read: boolValue(row.read, false),
    created_at: stringValue(row.created_at),
    users: row.users && typeof row.users === "object" ? (row.users as NotificationItem["users"]) : undefined
  };
};

const mapConversation = (raw: unknown): ConversationItem => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    user_id: stringValue(row.user_id),
    role: stringValue(row.role, "user") === "bot" ? "bot" : "user",
    message: stringValue(row.message),
    intent: (stringValue(row.intent, "unknown") as ConversationItem["intent"]) || "unknown",
    created_at: stringValue(row.created_at)
  };
};

const mapScheduledMessage = (raw: unknown): ScheduledMessage => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    user_id: stringValue(row.user_id),
    channel: stringValue(row.channel, "whatsapp") === "sms" ? "sms" : "whatsapp",
    message: stringValue(row.message),
    send_at: stringValue(row.send_at),
    sent: boolValue(row.sent, false),
    sent_at: row.sent_at ? stringValue(row.sent_at) : null,
    created_at: stringValue(row.created_at),
    users: row.users && typeof row.users === "object" ? (row.users as ScheduledMessage["users"]) : undefined
  };
};

const mapAvailability = (raw: unknown): AvailabilitySlot => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    user_id: stringValue(row.user_id),
    day_of_week: numeric(row.day_of_week),
    time_preference: (stringValue(row.time_preference, "any") as TimePreference) || "any",
    created_at: stringValue(row.created_at),
    day_name: stringValue(row.day_name),
    users: row.users && typeof row.users === "object" ? (row.users as AvailabilitySlot["users"]) : undefined
  };
};

const mapOrg = (raw: unknown): OrgRow => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    name: stringValue(row.name),
    address: stringValue(row.address),
    type: (stringValue(row.type, "volunteer") as OpportunityType) || "volunteer",
    supervisor_name: stringValue(row.supervisor_name),
    supervisor_phone: stringValue(row.supervisor_phone),
    supervisor_email: stringValue(row.supervisor_email),
    languages: arrayValue<string>(row.languages).map((item) => stringValue(item)),
    bus_route: stringValue(row.bus_route),
    requirements: stringValue(row.requirements),
    active: boolValue(row.active, true),
    created_at: stringValue(row.created_at),
    shifts: arrayValue(row.shifts).map(mapShift)
  };
};

const mapCaseworker = (raw: unknown): CaseworkerRow => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    name: stringValue(row.name),
    email: stringValue(row.email),
    phone: stringValue(row.phone),
    created_at: stringValue(row.created_at),
    recipient_count: numeric(row.recipient_count)
  };
};

const mapAudit = (raw: unknown): AuditItem => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    actor_type: (stringValue(row.actor_type, "system") as AuditItem["actor_type"]) || "system",
    actor_id: stringValue(row.actor_id),
    action: stringValue(row.action),
    entity_type: stringValue(row.entity_type),
    entity_id: stringValue(row.entity_id),
    details: asRecord(row.details),
    created_at: stringValue(row.created_at)
  };
};

const mapRecipientNote = (raw: unknown): RecipientNote => {
  const row = asRecord(raw);
  return {
    id: stringValue(row.id),
    user_id: stringValue(row.user_id),
    caseworker_id: stringValue(row.caseworker_id),
    note: stringValue(row.note),
    created_at: stringValue(row.created_at),
    caseworkers: row.caseworkers && typeof row.caseworkers === "object" ? (row.caseworkers as RecipientNote["caseworkers"]) : undefined
  };
};

const requestJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(buildUrl(path), {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new ApiError(errText || `Request failed (${response.status})`, response.status);
  }

  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  if (!text) {
    return {} as T;
  }
  return JSON.parse(text) as T;
};

const requestText = async (path: string, init?: RequestInit): Promise<string> => {
  const response = await fetch(buildUrl(path), {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.headers ?? {})
    }
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new ApiError(errText || `Request failed (${response.status})`, response.status);
  }
  return response.text();
};

export const api = {
  errorClass: ApiError,

  async getHealth(): Promise<HealthPayload> {
    return requestJson<HealthPayload>("/api/health");
  },

  async assertHealthy(): Promise<HealthPayload> {
    const health = await api.getHealth();
    if (stringValue(health.status).toLowerCase() !== "healthy") {
      throw new Error("Backend is unavailable right now.");
    }
    if (health.checks?.server && health.checks.server !== "ok") {
      throw new Error("Backend server check failed.");
    }
    return health;
  },

  async getOpportunities(filters: OpportunityFilters = {}): Promise<ApiListResponse<OpportunityListItem>> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/opportunities", {
        type: filters.type,
        language: filters.language,
        transport: filters.transport,
        day: filters.day,
        time: filters.time,
        available: filters.available,
        search: filters.search,
        limit: filters.limit,
        offset: filters.offset
      }).replace(API_BASE, "")
    );
    const parsed = getArrayPayload(payload);
    return {
      data: parsed.data.map(mapOpportunity),
      count: parsed.count
    };
  },

  async getOpportunity(id: string): Promise<OpportunityDetail> {
    const payload = await requestJson<unknown>(`/api/opportunities/${id}`);
    const data = getObjectPayload<Record<string, unknown>>(payload);
    const base = mapOpportunity(data);
    return {
      ...base,
      total_slots: numeric(data.total_slots),
      total_filled: numeric(data.total_filled),
      availability: stringValue(data.availability)
    };
  },

  async getShifts(filters: ShiftFilters = {}): Promise<ShiftListItem[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/shifts", {
        org_id: filters.org_id,
        day: filters.day,
        available: filters.available
      }).replace(API_BASE, "")
    );
    const parsed = getArrayPayload<Record<string, unknown>>(payload);
    return parsed.data.map((raw) => {
      const row = asRecord(raw);
      return {
        id: stringValue(row.id),
        org_id: stringValue(row.org_id),
        day_of_week: numeric(row.day_of_week),
        start_time: stringValue(row.start_time),
        end_time: stringValue(row.end_time),
        slots: numeric(row.slots),
        slots_filled: numeric(row.slots_filled),
        orgs: row.orgs && typeof row.orgs === "object" ? (row.orgs as ShiftListItem["orgs"]) : undefined
      };
    });
  },

  async getStats(month?: number, year?: number): Promise<StatsPayload> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/stats", {
        month,
        year
      }).replace(API_BASE, "")
    );
    const row = asRecord(payload);
    return {
      month: numeric(row.month, new Date().getMonth() + 1),
      year: numeric(row.year, new Date().getFullYear()),
      recipients: {
        total: numeric(asRecord(row.recipients).total),
        compliant: numeric(asRecord(row.recipients).compliant),
        on_track: numeric(asRecord(row.recipients).on_track),
        falling_behind: numeric(asRecord(row.recipients).falling_behind),
        at_risk: numeric(asRecord(row.recipients).at_risk)
      },
      hours: {
        total_logged: numeric(asRecord(row.hours).total_logged),
        verified: numeric(asRecord(row.hours).verified),
        pending: numeric(asRecord(row.hours).pending),
        rejected: numeric(asRecord(row.hours).rejected)
      },
      orgs: {
        total_active: numeric(asRecord(row.orgs).total_active),
        top_by_hours: arrayValue(asRecord(row.orgs).top_by_hours).map((entry) => {
          const item = asRecord(entry);
          return { name: stringValue(item.name), hours: numeric(item.hours) };
        })
      },
      alerts: {
        pending_verifications: numeric(asRecord(row.alerts).pending_verifications),
        unread_notifications: numeric(asRecord(row.alerts).unread_notifications)
      }
    };
  },

  async getRecipients(): Promise<RecipientListRow[]> {
    const payload = await requestJson<unknown>("/api/recipients");
    return getArrayPayload(payload).data.map(mapRecipientRow);
  },

  async searchRecipients(filters: RecipientsSearchFilters): Promise<ApiListResponse<RecipientListRow>> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/recipients/search", {
        q: filters.q,
        status: filters.status,
        language: filters.language,
        caseworker_id: filters.caseworker_id
      }).replace(API_BASE, "")
    );
    const parsed = getArrayPayload(payload);
    return {
      data: parsed.data.map(mapRecipientRow),
      count: parsed.count
    };
  },

  async getRecipient(id: string): Promise<RecipientDetail> {
    const payload = await requestJson<unknown>(`/api/recipients/${id}`);
    return mapRecipientDetail(getObjectPayload(payload));
  },

  async getRecipientHours(id: string): Promise<RecipientHoursPayload> {
    const payload = await requestJson<unknown>(`/api/recipients/${id}/hours`);
    const row = asRecord(payload);
    const list = getArrayPayload(row.data ?? row).data.map(mapHourLog);
    return {
      data: list,
      total_hours: numeric(row.total_hours, list.reduce((sum, item) => sum + item.hours, 0)),
      verified_hours: numeric(
        row.verified_hours,
        list.filter((item) => item.status === "verified").reduce((sum, item) => sum + item.hours, 0)
      )
    };
  },

  async getRecipientHistory(id: string, months = 6): Promise<RecipientHistoryPayload> {
    const payload = await requestJson<unknown>(
      buildUrl(`/api/recipients/${id}/history`, {
        months
      }).replace(API_BASE, "")
    );
    const row = asRecord(payload);
    return {
      user_id: stringValue(row.user_id, id),
      months: arrayValue(row.months).map(mapHistoryMonth),
      trend: (stringValue(row.trend, "stable") as RecipientHistoryPayload["trend"]) || "stable"
    };
  },

  async getRecipientNotes(id: string): Promise<RecipientNote[]> {
    const payload = await requestJson<unknown>(`/api/recipients/${id}/notes`);
    return getArrayPayload(payload).data.map(mapRecipientNote);
  },

  async addRecipientNote(id: string, caseworkerId: string, note: string): Promise<RecipientNote> {
    const payload = await requestJson<unknown>(`/api/recipients/${id}/notes`, {
      method: "POST",
      body: JSON.stringify({ caseworker_id: caseworkerId, note })
    });
    return mapRecipientNote(getObjectPayload(payload));
  },

  async registerRecipient(payload: {
    name: string;
    phone: string;
    last_4_case: string;
    language?: string;
    caseworker_id?: string;
  }) {
    return requestJson<unknown>("/api/recipients/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async bulkRegisterRecipients(payload: {
    recipients: Array<{ name: string; phone: string; last_4_case: string; language?: string }>;
    caseworker_id?: string;
  }) {
    return requestJson<unknown>("/api/recipients/register", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  },

  async postHours(payload: { user_id: string; org_id: string; hours: number; date: string }) {
    return requestJson<unknown>("/api/hours", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async verifyHour(id: string, status: Exclude<HourLogStatus, "pending">) {
    return requestJson<unknown>(`/api/hours/${id}/verify`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
  },

  async batchVerifyHours(ids: string[], status: Exclude<HourLogStatus, "pending">) {
    return requestJson<{ success: boolean; updated: number; status: string }>("/api/hours/batch-verify", {
      method: "POST",
      body: JSON.stringify({ ids, status })
    });
  },

  async getVerifications(status: "pending" | "responded" = "pending", limit = 50): Promise<VerificationItem[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/verifications", {
        status,
        limit
      }).replace(API_BASE, "")
    );
    return getArrayPayload(payload).data.map(mapVerification);
  },

  async getNotifications(caseworkerId: string, unread?: boolean): Promise<NotificationItem[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/notifications", {
        caseworker_id: caseworkerId,
        unread
      }).replace(API_BASE, "")
    );
    return getArrayPayload(payload).data.map(mapNotification);
  },

  async markNotificationsRead(ids: string[]) {
    return requestJson<{ success: boolean }>("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify({ ids })
    });
  },

  async getConversations(userId: string, limit = 50): Promise<ConversationItem[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/conversations", {
        user_id: userId,
        limit
      }).replace(API_BASE, "")
    );
    return getArrayPayload(payload).data.map(mapConversation);
  },

  async sendMessage(payload: { user_id: string; message: string; channel?: "whatsapp" | "sms" }) {
    return requestJson<{ success: boolean }>("/api/messages/send", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async sendBulkMessage(payload: { user_ids: string[]; message: string; channel?: "whatsapp" | "sms" }) {
    return requestJson<unknown>("/api/messages/send", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  },

  async getScheduledMessages(params: { sent?: boolean; user_id?: string } = {}): Promise<ScheduledMessage[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/messages/schedule", {
        sent: params.sent,
        user_id: params.user_id
      }).replace(API_BASE, "")
    );
    return getArrayPayload(payload).data.map(mapScheduledMessage);
  },

  async scheduleMessage(payload: {
    user_id: string;
    message: string;
    send_at: string;
    channel?: "whatsapp" | "sms";
  }) {
    return requestJson<unknown>("/api/messages/schedule", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async deleteScheduledMessage(id: string) {
    return requestJson<{ success: boolean }>("/api/messages/schedule", {
      method: "DELETE",
      body: JSON.stringify({ id })
    });
  },

  async getOrgs(): Promise<OrgRow[]> {
    const payload = await requestJson<unknown>("/api/orgs");
    return getArrayPayload(payload).data.map(mapOrg);
  },

  async createOrg(payload: OrgWritePayload) {
    return requestJson<unknown>("/api/orgs", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async updateOrg(id: string, payload: OrgWritePayload) {
    return requestJson<unknown>(`/api/orgs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  },

  async deleteOrg(id: string) {
    return requestJson<{ success?: boolean }>(`/api/orgs/${id}`, {
      method: "DELETE"
    });
  },

  async getOrgAnalytics(id: string, month?: number, year?: number): Promise<OrgAnalytics> {
    return requestJson<OrgAnalytics>(
      buildUrl(`/api/orgs/${id}/analytics`, {
        month,
        year
      }).replace(API_BASE, "")
    );
  },

  async importOrgs(payload: { orgs: Array<Record<string, unknown>> }) {
    return requestJson<unknown>("/api/orgs/import", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async getCaseworkers(): Promise<CaseworkerRow[]> {
    const payload = await requestJson<unknown>("/api/caseworkers");
    return getArrayPayload(payload).data.map(mapCaseworker);
  },

  async createCaseworker(payload: { name: string; email: string; phone: string }) {
    return requestJson<unknown>("/api/caseworkers", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async assignRecipients(caseworkerId: string, userIds: string[]) {
    return requestJson<{ success: boolean; assigned?: number }>(`/api/caseworkers/${caseworkerId}/assign`, {
      method: "POST",
      body: JSON.stringify({ user_ids: userIds })
    });
  },

  async unassignRecipients(caseworkerId: string, userIds: string[]) {
    return requestJson<{ success: boolean }>(`/api/caseworkers/${caseworkerId}/assign`, {
      method: "DELETE",
      body: JSON.stringify({ user_ids: userIds })
    });
  },

  async getMonthlyReport(month: number, year: number): Promise<MonthlyReportPayload> {
    return requestJson<MonthlyReportPayload>(
      buildUrl("/api/reports/monthly", {
        month,
        year
      }).replace(API_BASE, "")
    );
  },

  async exportMonthlyReport(month: number, year: number, format: "csv" | "json" = "csv") {
    if (format === "csv") {
      return requestText(
        buildUrl("/api/reports/export", {
          month,
          year,
          format
        }).replace(API_BASE, "")
      );
    }
    return requestJson<unknown>(
      buildUrl("/api/reports/export", {
        month,
        year,
        format
      }).replace(API_BASE, "")
    );
  },

  async getAudit(params: {
    action?: string;
    entity_type?: string;
    entity_id?: string;
    actor_type?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<ApiListResponse<AuditItem>> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/audit", {
        action: params.action,
        entity_type: params.entity_type,
        entity_id: params.entity_id,
        actor_type: params.actor_type,
        from: params.from,
        to: params.to,
        limit: params.limit,
        offset: params.offset
      }).replace(API_BASE, "")
    );
    const parsed = getArrayPayload(payload);
    return {
      data: parsed.data.map(mapAudit),
      count: parsed.count
    };
  },

  async getDataExport(tables?: string[]): Promise<DataExportPayload> {
    return requestJson<DataExportPayload>(
      buildUrl("/api/export", {
        tables: tables?.join(",")
      }).replace(API_BASE, "")
    );
  },

  async getAvailability(userId?: string, day?: number): Promise<AvailabilitySlot[]> {
    const payload = await requestJson<unknown>(
      buildUrl("/api/availability", {
        user_id: userId,
        day
      }).replace(API_BASE, "")
    );
    const list = Array.isArray(payload) ? payload : getArrayPayload(payload).data;
    return arrayValue(list).map(mapAvailability);
  },

  async setAvailability(payload: { user_id: string; slots: Array<{ day_of_week: number; time_preference?: TimePreference }> }) {
    return requestJson<{ success: boolean; slots_saved: number }>("/api/availability", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  },

  async clearAvailability(userId: string) {
    return requestJson<{ success: boolean }>(
      buildUrl("/api/availability", {
        user_id: userId
      }).replace(API_BASE, ""),
      {
        method: "DELETE"
      }
    );
  },

  async getWaitlist(shiftId?: string, userId?: string) {
    return requestJson<unknown>(
      buildUrl("/api/waitlist", {
        shift_id: shiftId,
        user_id: userId
      }).replace(API_BASE, "")
    );
  },

  async addWaitlist(payload: { user_id: string; shift_id: string }) {
    return requestJson<unknown>("/api/waitlist", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  async removeWaitlist(payload: { user_id: string; shift_id: string }) {
    return requestJson<{ success: boolean }>("/api/waitlist", {
      method: "DELETE",
      body: JSON.stringify(payload)
    });
  },

  async chat(payload: { phone: string; message: string }): Promise<{ response: string }> {
    return requestJson<{ response: string }>("/api/chat", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  }
};

export type ApiClient = typeof api;
