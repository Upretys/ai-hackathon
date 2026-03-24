export type Locale = "en" | "es" | "hi" | "ar" | "pt" | "pl" | "ht" | "bn" | "ur" | "zh" | "ko";

export type AuthRole = "guest" | "recipient" | "caseworker" | "admin" | "advocate";

export interface AuthSession {
  role: Exclude<AuthRole, "guest">;
  id: string;
  userName: string;
  emailOrPhone?: string;
  linkedRecipientId?: string;
}

export type RecipientStatus = "compliant" | "on_track" | "falling_behind" | "at_risk";
export type HourLogStatus = "pending" | "verified" | "rejected";
export type VerificationResponse = "Y" | "N" | "TIMEOUT" | null;
export type NotificationType = "rejection" | "at_risk" | "timeout" | "general";
export type WaitlistStatus = "waiting" | "notified" | "cancelled";
export type TimePreference = "morning" | "afternoon" | "evening" | "any";
export type ShiftSignupStatus = "active" | "cancelled";
export type OpportunityType = "paid" | "volunteer" | "training";

export interface ApiListResponse<T> {
  data: T[];
  count?: number;
}

export interface ApiObjectResponse<T> {
  data: T;
}

export interface HealthPayload {
  status: string;
  checks?: {
    server?: string;
    supabase?: string;
  };
  timestamp?: string;
}

export interface OpportunityShift {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slots: number;
  slots_filled: number;
}

export interface OpportunityListItem {
  id: string;
  name: string;
  address: string;
  type: OpportunityType;
  languages: string[];
  bus_route: string;
  distance_miles?: number;
  latitude?: number;
  longitude?: number;
  supervisor_name?: string;
  supervisor_phone?: string;
  requirements: string;
  active?: boolean;
  shifts: OpportunityShift[];
}

export interface OpportunityDetail extends OpportunityListItem {
  total_slots?: number;
  total_filled?: number;
  availability?: string;
}

export interface ShiftListItem {
  id: string;
  org_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slots: number;
  slots_filled: number;
  orgs?: {
    name?: string;
    address?: string;
    type?: OpportunityType;
  };
}

export interface RecipientListRow {
  id: string;
  name: string;
  phone: string;
  language: string;
  last_4_case?: string;
  registered?: boolean;
  created_at?: string;
  total_hours_this_month: number;
  verified_hours_this_month: number;
  pending_hours_this_month: number;
  status: RecipientStatus;
  caseworker_id?: string;
}

export interface RecipientMonthProgress {
  total_hours: number;
  verified_hours: number;
  pending_hours: number;
  rejected_hours: number;
  remaining: number;
  days_left: number;
  hours_per_day_needed: number;
  status: RecipientStatus;
  orgs_worked: string[];
}

export interface RecipientDetail {
  id: string;
  name: string;
  phone: string;
  language: string;
  last_4_case?: string;
  registered?: boolean;
  created_at?: string;
  month_progress: RecipientMonthProgress;
  caseworker?: {
    id?: string;
    name?: string;
    email?: string;
  };
}

export interface RecipientHourLog {
  id: string;
  org_name: string;
  hours: number;
  date: string;
  status: HourLogStatus;
  supervisor_name?: string;
}

export interface RecipientHoursPayload {
  data: RecipientHourLog[];
  total_hours: number;
  verified_hours: number;
}

export interface RecipientHistoryMonth {
  month: number;
  year: number;
  month_name: string;
  total_hours: number;
  verified_hours: number;
  pending_hours: number;
  rejected_hours: number;
  status: RecipientStatus;
  orgs: string[];
}

export interface RecipientHistoryPayload {
  user_id: string;
  months: RecipientHistoryMonth[];
  trend: "stable" | "improving" | "declining";
}

export interface RecipientNote {
  id: string;
  user_id: string;
  caseworker_id: string;
  note: string;
  created_at: string;
  caseworkers?: {
    name?: string;
  };
}

export interface VerificationItem {
  id: string;
  supervisor_phone: string;
  sent_at: string;
  responded_at: string | null;
  response: VerificationResponse;
  hour_logs?: {
    id: string;
    hours: number;
    date: string;
    status: HourLogStatus;
    users?: {
      name?: string;
    };
    orgs?: {
      name?: string;
    };
  };
}

export interface CaseworkerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  created_at?: string;
  recipient_count?: number;
}

export interface NotificationItem {
  id: string;
  caseworker_id: string;
  user_id?: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
  users?: {
    name?: string;
    phone?: string;
  };
}

export interface ConversationItem {
  id: string;
  user_id: string;
  role: "user" | "bot";
  message: string;
  intent:
    | "log_hours"
    | "check_progress"
    | "find_opportunities"
    | "edit_hours"
    | "set_availability"
    | "signup_shift"
    | "my_shifts"
    | "unknown";
  created_at: string;
}

export interface ScheduledMessage {
  id: string;
  user_id: string;
  channel: "whatsapp" | "sms";
  message: string;
  send_at: string;
  sent: boolean;
  sent_at: string | null;
  created_at?: string;
  users?: {
    name?: string;
    phone?: string;
    language?: string;
  };
}

export interface AvailabilitySlot {
  id: string;
  user_id: string;
  day_of_week: number;
  time_preference: TimePreference;
  created_at?: string;
  day_name?: string;
  users?: {
    name?: string;
    phone?: string;
  };
}

export interface OrgRow {
  id: string;
  name: string;
  address: string;
  type: OpportunityType;
  supervisor_name: string;
  supervisor_phone: string;
  supervisor_email?: string;
  languages: string[];
  bus_route: string;
  requirements: string;
  active: boolean;
  created_at?: string;
  shifts: OpportunityShift[];
}

export interface OrgAnalytics {
  org: {
    id: string;
    name: string;
  };
  month: number;
  year: number;
  hours: {
    total: number;
    verified: number;
    pending: number;
    rejected: number;
  };
  recipients: {
    unique_count: number;
  };
  verification: {
    rate: number;
    avg_response_minutes: number;
  };
  capacity: {
    total_slots: number;
    filled: number;
    utilization_percent: number;
    waitlist_count: number;
  };
  hours_by_day: Record<string, number>;
}

export interface MonthlyReportRecipient {
  name: string;
  last_4_case: string;
  total_hours: number;
  verified_hours: number;
  pending_hours?: number;
  orgs_worked: string[];
  status: RecipientStatus;
}

export interface MonthlyReportPayload {
  month: number;
  year: number;
  total_recipients: number;
  fully_compliant?: number;
  at_risk?: number;
  recipients: MonthlyReportRecipient[];
}

export interface StatsPayload {
  month: number;
  year: number;
  recipients: {
    total: number;
    compliant: number;
    on_track: number;
    falling_behind: number;
    at_risk: number;
  };
  hours: {
    total_logged: number;
    verified: number;
    pending: number;
    rejected: number;
  };
  orgs: {
    total_active: number;
    top_by_hours: Array<{ name: string; hours: number }>;
  };
  alerts: {
    pending_verifications: number;
    unread_notifications: number;
  };
}

export interface AuditItem {
  id: string;
  actor_type: "system" | "caseworker" | "recipient" | "supervisor";
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DataExportPayload {
  exported_at: string;
  tables: string[];
  data: Record<string, unknown[]>;
}

export type ExceptionReason =
  | "status_at_risk"
  | "status_falling_behind"
  | "pending_verification"
  | "unread_notification"
  | "high_daily_pace";

export interface InboxTask {
  id: string;
  userId: string;
  recipientName: string;
  recipientPhone: string;
  language: string;
  status: RecipientStatus;
  verifiedHours: number;
  pendingHours: number;
  daysLeft: number;
  hoursPerDayNeeded: number;
  reasons: ExceptionReason[];
  priority: "high" | "medium" | "low";
}

export interface BulkActionPayload {
  recipientIds: string[];
  hourLogIds?: string[];
  message?: string;
  channel?: "whatsapp" | "sms";
  sendAtIso?: string;
  note?: string;
  caseworkerId?: string;
  status?: HourLogStatus;
  notificationIds?: string[];
}

export interface BulkActionResult {
  success: boolean;
  action: string;
  attempted: number;
  succeeded: number;
  failed: number;
  detail?: string;
}

export interface FeatureToggleState {
  exceptionInbox: boolean;
  bulkActions: boolean;
  verificationCommand: boolean;
  recipient360: boolean;
  deadlineSentinel: boolean;
  noTouchLane: boolean;
  noSubmissionTriageLane: boolean;
  softClosePreventionLane: boolean;
  advocateLayerLane: boolean;
  monthEndProcessingLane: boolean;
  goodCauseDecisionLane: boolean;
  exemptionReviewLane: boolean;
  earlyWarningLane: boolean;
}

export interface ShiftSignupAdminRow {
  id: string;
  user_id: string;
  shift_id: string;
  org_id: string;
  status: ShiftSignupStatus;
  created_at: string;
  users?: {
    name?: string;
    phone?: string;
  };
  shifts?: {
    day_of_week?: number;
    start_time?: string;
    end_time?: string;
    org_id?: string;
  };
  orgs?: {
    name?: string;
    address?: string;
  };
}
