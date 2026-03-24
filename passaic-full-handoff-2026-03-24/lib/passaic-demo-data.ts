import { createSeedDetail, passaicSeedOpportunities } from "@/lib/passaic-seed";
import {
  AvailabilitySlot,
  CaseworkerRow,
  ConversationItem,
  MonthlyReportPayload,
  NotificationItem,
  OrgAnalytics,
  OrgRow,
  RecipientDetail,
  RecipientHistoryPayload,
  RecipientHoursPayload,
  RecipientListRow,
  RecipientNote,
  ScheduledMessage,
  ShiftSignupAdminRow,
  StatsPayload,
  VerificationItem
} from "@/lib/types";

const nowIso = new Date().toISOString();

const caseworkers: CaseworkerRow[] = [
  {
    id: "demo-caseworker-1",
    name: "Jane Doe",
    email: "jane.doe@passaic.gov",
    phone: "+19735559991",
    created_at: nowIso,
    recipient_count: 6
  },
  {
    id: "demo-caseworker-2",
    name: "Jordan Diaz",
    email: "jordan.diaz@passaic.gov",
    phone: "+19735559992",
    created_at: nowIso,
    recipient_count: 6
  }
];

const recipients: RecipientListRow[] = [
  {
    id: "r-001",
    name: "Maria Rodriguez",
    phone: "+19735551001",
    language: "es",
    last_4_case: "1001",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 92,
    verified_hours_this_month: 88,
    pending_hours_this_month: 4,
    status: "compliant",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-002",
    name: "Luis Rivera",
    phone: "+19735551002",
    language: "en",
    last_4_case: "1002",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 82,
    verified_hours_this_month: 82,
    pending_hours_this_month: 0,
    status: "compliant",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-003",
    name: "Ana Gomez",
    phone: "+19735551003",
    language: "es",
    last_4_case: "1003",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 82,
    verified_hours_this_month: 80,
    pending_hours_this_month: 2,
    status: "compliant",
    caseworker_id: "demo-caseworker-2"
  },
  {
    id: "r-004",
    name: "Juan Garcia",
    phone: "+19735551004",
    language: "es",
    last_4_case: "1004",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 80,
    verified_hours_this_month: 72,
    pending_hours_this_month: 8,
    status: "on_track",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-005",
    name: "Fatima Ali",
    phone: "+19735551005",
    language: "en",
    last_4_case: "1005",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 73,
    verified_hours_this_month: 67,
    pending_hours_this_month: 6,
    status: "on_track",
    caseworker_id: "demo-caseworker-2"
  },
  {
    id: "r-006",
    name: "Priya Patel",
    phone: "+19735551006",
    language: "en",
    last_4_case: "1006",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 64,
    verified_hours_this_month: 61,
    pending_hours_this_month: 3,
    status: "on_track",
    caseworker_id: "demo-caseworker-2"
  },
  {
    id: "r-007",
    name: "Oleg Ivanov",
    phone: "+19735551007",
    language: "ru",
    last_4_case: "1007",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 62,
    verified_hours_this_month: 60,
    pending_hours_this_month: 2,
    status: "on_track",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-008",
    name: "Carmen Lopez",
    phone: "+19735551008",
    language: "es",
    last_4_case: "1008",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 54,
    verified_hours_this_month: 49,
    pending_hours_this_month: 5,
    status: "falling_behind",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-009",
    name: "David Camacho",
    phone: "+19735551009",
    language: "en",
    last_4_case: "1009",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 44,
    verified_hours_this_month: 38,
    pending_hours_this_month: 6,
    status: "falling_behind",
    caseworker_id: "demo-caseworker-2"
  },
  {
    id: "r-010",
    name: "Igor Petrov",
    phone: "+19735551010",
    language: "uk",
    last_4_case: "1010",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 35,
    verified_hours_this_month: 31,
    pending_hours_this_month: 4,
    status: "falling_behind",
    caseworker_id: "demo-caseworker-2"
  },
  {
    id: "r-011",
    name: "Nabila Khan",
    phone: "+19735551011",
    language: "en",
    last_4_case: "1011",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 29,
    verified_hours_this_month: 22,
    pending_hours_this_month: 7,
    status: "at_risk",
    caseworker_id: "demo-caseworker-1"
  },
  {
    id: "r-012",
    name: "Sofia Mendez",
    phone: "+19735551012",
    language: "es",
    last_4_case: "1012",
    registered: true,
    created_at: nowIso,
    total_hours_this_month: 19,
    verified_hours_this_month: 14,
    pending_hours_this_month: 5,
    status: "at_risk",
    caseworker_id: "demo-caseworker-2"
  }
];

const orgs: OrgRow[] = passaicSeedOpportunities.map((entry) => ({
  id: entry.id,
  name: entry.name,
  address: entry.address,
  type: entry.type,
  supervisor_name: entry.supervisor_name || "Supervisor",
  supervisor_phone: entry.supervisor_phone || "",
  supervisor_email: "",
  languages: entry.languages,
  bus_route: entry.bus_route,
  requirements: entry.requirements,
  active: true,
  created_at: nowIso,
  shifts: entry.shifts
}));

const sampleHoursByRecipient: Record<string, RecipientHoursPayload> = Object.fromEntries(
  recipients.map((recipient, index) => {
    const orgA = orgs[index % orgs.length];
    const orgB = orgs[(index + 3) % orgs.length];
    const logs = [
      {
        id: `log-${recipient.id}-1`,
        org_name: orgA.name,
        hours: Number((recipient.verified_hours_this_month * 0.45).toFixed(1)),
        date: new Date(new Date().getFullYear(), new Date().getMonth(), 4).toISOString().slice(0, 10),
        status: "verified" as const,
        supervisor_name: orgA.supervisor_name
      },
      {
        id: `log-${recipient.id}-2`,
        org_name: orgB.name,
        hours: Number((recipient.verified_hours_this_month * 0.55).toFixed(1)),
        date: new Date(new Date().getFullYear(), new Date().getMonth(), 12).toISOString().slice(0, 10),
        status: "verified" as const,
        supervisor_name: orgB.supervisor_name
      },
      ...(recipient.pending_hours_this_month > 0
        ? [
            {
              id: `log-${recipient.id}-3`,
              org_name: orgA.name,
              hours: recipient.pending_hours_this_month,
              date: new Date(new Date().getFullYear(), new Date().getMonth(), 19).toISOString().slice(0, 10),
              status: "pending" as const,
              supervisor_name: orgA.supervisor_name
            }
          ]
        : [])
    ];

    return [
      recipient.id,
      {
        data: logs,
        total_hours: logs.reduce((sum, item) => sum + item.hours, 0),
        verified_hours: logs.filter((item) => item.status === "verified").reduce((sum, item) => sum + item.hours, 0)
      }
    ];
  })
);

const notesByRecipient: Record<string, RecipientNote[]> = Object.fromEntries(
  recipients.map((recipient, index) => [
    recipient.id,
    [
      {
        id: `note-${recipient.id}-1`,
        user_id: recipient.id,
        caseworker_id: recipient.caseworker_id || "demo-caseworker-1",
        note: index % 2 === 0 ? "Spoke by phone. Confirmed transportation plan." : "Sent bilingual reminder for weekly logging.",
        created_at: new Date(new Date().getTime() - (index + 2) * 86400000).toISOString(),
        caseworkers: {
          name: caseworkers.find((cw) => cw.id === recipient.caseworker_id)?.name || "Caseworker"
        }
      }
    ]
  ])
);

const conversationsByRecipient: Record<string, ConversationItem[]> = Object.fromEntries(
  recipients.map((recipient, index) => [
    recipient.id,
    [
      {
        id: `conv-${recipient.id}-1`,
        user_id: recipient.id,
        role: "user",
        message: recipient.language === "es" ? "cuantas horas tengo" : "how many hours do I have",
        intent: "check_progress",
        created_at: new Date(new Date().getTime() - (index + 1) * 3600000).toISOString()
      },
      {
        id: `conv-${recipient.id}-2`,
        user_id: recipient.id,
        role: "bot",
        message: `You have ${recipient.verified_hours_this_month} verified hours this month.`,
        intent: "check_progress",
        created_at: new Date(new Date().getTime() - index * 3600000).toISOString()
      }
    ]
  ])
);

const verifications: VerificationItem[] = [
  {
    id: "ver-001",
    supervisor_phone: orgs[0].supervisor_phone,
    sent_at: new Date(new Date().getTime() - 40 * 3600000).toISOString(),
    responded_at: null,
    response: null,
    hour_logs: {
      id: "log-r-011-3",
      hours: 4,
      date: new Date().toISOString().slice(0, 10),
      status: "pending",
      users: { name: "Nabila Khan" },
      orgs: { name: orgs[0].name }
    }
  },
  {
    id: "ver-002",
    supervisor_phone: orgs[1].supervisor_phone,
    sent_at: new Date(new Date().getTime() - 30 * 3600000).toISOString(),
    responded_at: null,
    response: null,
    hour_logs: {
      id: "log-r-012-3",
      hours: 5,
      date: new Date().toISOString().slice(0, 10),
      status: "pending",
      users: { name: "Sofia Mendez" },
      orgs: { name: orgs[1].name }
    }
  },
  {
    id: "ver-003",
    supervisor_phone: orgs[2].supervisor_phone,
    sent_at: new Date(new Date().getTime() - 20 * 3600000).toISOString(),
    responded_at: null,
    response: null,
    hour_logs: {
      id: "log-r-009-3",
      hours: 3,
      date: new Date().toISOString().slice(0, 10),
      status: "pending",
      users: { name: "David Camacho" },
      orgs: { name: orgs[2].name }
    }
  }
];

const notifications: NotificationItem[] = [
  {
    id: "notif-1",
    caseworker_id: "demo-caseworker-1",
    user_id: "r-011",
    type: "at_risk",
    title: "At-risk recipient",
    body: "Nabila Khan is below 30 verified hours.",
    read: false,
    created_at: nowIso,
    users: { name: "Nabila Khan", phone: "+19735551011" }
  },
  {
    id: "notif-2",
    caseworker_id: "demo-caseworker-2",
    user_id: "r-012",
    type: "at_risk",
    title: "At-risk recipient",
    body: "Sofia Mendez is below 30 verified hours.",
    read: false,
    created_at: nowIso,
    users: { name: "Sofia Mendez", phone: "+19735551012" }
  },
  {
    id: "notif-3",
    caseworker_id: "demo-caseworker-2",
    user_id: "r-009",
    type: "timeout",
    title: "Verification timeout risk",
    body: "Pending verification for David Camacho exceeds 24h.",
    read: false,
    created_at: nowIso,
    users: { name: "David Camacho", phone: "+19735551009" }
  }
];

const availabilityRows: AvailabilitySlot[] = [
  {
    id: "avail-r-011-mon",
    user_id: "r-011",
    day_of_week: 1,
    time_preference: "morning",
    created_at: nowIso,
    day_name: "Monday",
    users: { name: "Nabila Khan", phone: "+19735551011" }
  },
  {
    id: "avail-r-012-wed",
    user_id: "r-012",
    day_of_week: 3,
    time_preference: "afternoon",
    created_at: nowIso,
    day_name: "Wednesday",
    users: { name: "Sofia Mendez", phone: "+19735551012" }
  }
];

const scheduledMessages: ScheduledMessage[] = [
  {
    id: "sched-1",
    user_id: "r-011",
    channel: "whatsapp",
    message: "Weekly reminder: log your hours.",
    send_at: new Date(new Date().getTime() + 86400000).toISOString(),
    sent: false,
    sent_at: null,
    created_at: nowIso,
    users: {
      name: "Nabila Khan",
      phone: "+19735551011",
      language: "en"
    }
  }
];

const shiftSignups: ShiftSignupAdminRow[] = [
  {
    id: "signup-1",
    user_id: "r-011",
    shift_id: orgs[0].shifts[0]?.id ?? "shift-1",
    org_id: orgs[0].id,
    status: "active",
    created_at: nowIso,
    users: { name: "Nabila Khan", phone: "+19735551011" },
    shifts: {
      day_of_week: orgs[0].shifts[0]?.day_of_week ?? 1,
      start_time: orgs[0].shifts[0]?.start_time ?? "09:00",
      end_time: orgs[0].shifts[0]?.end_time ?? "13:00",
      org_id: orgs[0].id
    },
    orgs: { name: orgs[0].name, address: orgs[0].address }
  },
  {
    id: "signup-2",
    user_id: "r-012",
    shift_id: orgs[1].shifts[0]?.id ?? "shift-2",
    org_id: orgs[1].id,
    status: "active",
    created_at: nowIso,
    users: { name: "Sofia Mendez", phone: "+19735551012" },
    shifts: {
      day_of_week: orgs[1].shifts[0]?.day_of_week ?? 2,
      start_time: orgs[1].shifts[0]?.start_time ?? "10:00",
      end_time: orgs[1].shifts[0]?.end_time ?? "14:00",
      org_id: orgs[1].id
    },
    orgs: { name: orgs[1].name, address: orgs[1].address }
  }
];

const stats: StatsPayload = {
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  recipients: {
    total: recipients.length,
    compliant: recipients.filter((r) => r.status === "compliant").length,
    on_track: recipients.filter((r) => r.status === "on_track").length,
    falling_behind: recipients.filter((r) => r.status === "falling_behind").length,
    at_risk: recipients.filter((r) => r.status === "at_risk").length
  },
  hours: {
    total_logged: recipients.reduce((sum, item) => sum + item.total_hours_this_month, 0),
    verified: recipients.reduce((sum, item) => sum + item.verified_hours_this_month, 0),
    pending: recipients.reduce((sum, item) => sum + item.pending_hours_this_month, 0),
    rejected: 12
  },
  orgs: {
    total_active: orgs.length,
    top_by_hours: [
      { name: orgs[0].name, hours: 188 },
      { name: orgs[1].name, hours: 171 }
    ]
  },
  alerts: {
    pending_verifications: verifications.length,
    unread_notifications: notifications.length
  }
};

const orgAnalyticsById: Record<string, OrgAnalytics> = Object.fromEntries(
  orgs.map((org, index) => [
    org.id,
    {
      org: { id: org.id, name: org.name },
      month: stats.month,
      year: stats.year,
      hours: {
        total: 80 + index * 8,
        verified: 65 + index * 6,
        pending: 10,
        rejected: 5
      },
      recipients: {
        unique_count: 8 + (index % 4)
      },
      verification: {
        rate: 0.82,
        avg_response_minutes: 160
      },
      capacity: {
        total_slots: org.shifts.reduce((sum, item) => sum + item.slots, 0),
        filled: org.shifts.reduce((sum, item) => sum + item.slots_filled, 0),
        utilization_percent: Number(
          (
            (org.shifts.reduce((sum, item) => sum + item.slots_filled, 0) /
              Math.max(1, org.shifts.reduce((sum, item) => sum + item.slots, 0))) *
            100
          ).toFixed(1)
        ),
        waitlist_count: 2
      },
      hours_by_day: {
        Monday: 20,
        Wednesday: 24,
        Friday: 18
      }
    }
  ])
);

const auditRows = [
  {
    id: "audit-1",
    action: "hours_logged",
    entity_type: "hour_log",
    created_at: new Date(new Date().getTime() - 3600000).toISOString()
  },
  {
    id: "audit-2",
    action: "message_scheduled",
    entity_type: "scheduled_message",
    created_at: new Date(new Date().getTime() - 7200000).toISOString()
  },
  {
    id: "audit-3",
    action: "verification_pending",
    entity_type: "verification",
    created_at: new Date(new Date().getTime() - 10800000).toISOString()
  }
];

const monthlyReport: MonthlyReportPayload = {
  month: stats.month,
  year: stats.year,
  total_recipients: recipients.length,
  fully_compliant: recipients.filter((item) => item.status === "compliant").length,
  at_risk: recipients.filter((item) => item.status === "at_risk").length,
  recipients: recipients.map((recipient) => ({
    name: recipient.name,
    last_4_case: recipient.last_4_case || "0000",
    total_hours: recipient.total_hours_this_month,
    verified_hours: recipient.verified_hours_this_month,
    pending_hours: recipient.pending_hours_this_month,
    orgs_worked: [orgs[0].name, orgs[1].name],
    status: recipient.status
  }))
};

export const passaicDemoData = {
  stats,
  recipients,
  verifications,
  notifications,
  orgs,
  caseworkers,
  shiftSignups,
  scheduledMessages: scheduledMessages,
  availabilityRows,
  auditRows,
  monthlyReport,
  orgAnalyticsById,
  listOpportunities: passaicSeedOpportunities,
  detailOpportunity: createSeedDetail,
  getRecipientDetail(recipientId: string): RecipientDetail | null {
    const recipient = recipients.find((entry) => entry.id === recipientId);
    if (!recipient) {
      return null;
    }
    const daysLeft = Math.max(1, new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate() + 1);
    const remaining = Math.max(0, 80 - recipient.verified_hours_this_month);
    return {
      id: recipient.id,
      name: recipient.name,
      phone: recipient.phone,
      language: recipient.language,
      last_4_case: recipient.last_4_case,
      registered: recipient.registered,
      created_at: recipient.created_at,
      month_progress: {
        total_hours: recipient.total_hours_this_month,
        verified_hours: recipient.verified_hours_this_month,
        pending_hours: recipient.pending_hours_this_month,
        rejected_hours: 0,
        remaining,
        days_left: daysLeft,
        hours_per_day_needed: Number((remaining / daysLeft).toFixed(1)),
        status: recipient.status,
        orgs_worked: [orgs[0].name, orgs[1].name]
      },
      caseworker: {
        id: recipient.caseworker_id,
        name: caseworkers.find((entry) => entry.id === recipient.caseworker_id)?.name || "Caseworker",
        email: caseworkers.find((entry) => entry.id === recipient.caseworker_id)?.email || ""
      }
    };
  },
  getRecipientHours(recipientId: string): RecipientHoursPayload {
    return sampleHoursByRecipient[recipientId] ?? { data: [], total_hours: 0, verified_hours: 0 };
  },
  getRecipientHistory(recipientId: string): RecipientHistoryPayload {
    const recipient = recipients.find((entry) => entry.id === recipientId);
    if (!recipient) {
      return { user_id: recipientId, months: [], trend: "stable" };
    }
    const months = Array.from({ length: 6 }, (_, index) => {
      const dt = new Date();
      dt.setMonth(dt.getMonth() - index);
      const verifiedBase = Math.max(8, recipient.verified_hours_this_month - index * 4);
      const total = verifiedBase + Math.max(0, recipient.pending_hours_this_month - index);
      return {
        month: dt.getMonth() + 1,
        year: dt.getFullYear(),
        month_name: dt.toLocaleString("en-US", { month: "long" }),
        total_hours: total,
        verified_hours: verifiedBase,
        pending_hours: total - verifiedBase,
        rejected_hours: 0,
        status:
          verifiedBase >= 80
            ? ("compliant" as const)
            : verifiedBase >= 60
              ? ("on_track" as const)
              : verifiedBase >= 30
                ? ("falling_behind" as const)
                : ("at_risk" as const),
        orgs: [orgs[0].name, orgs[1].name]
      };
    });
    return {
      user_id: recipientId,
      months,
      trend: recipient.status === "at_risk" ? "declining" : recipient.status === "falling_behind" ? "stable" : "improving"
    };
  },
  getRecipientNotes(recipientId: string): RecipientNote[] {
    return notesByRecipient[recipientId] ?? [];
  },
  getRecipientConversations(recipientId: string): ConversationItem[] {
    return conversationsByRecipient[recipientId] ?? [];
  }
};
