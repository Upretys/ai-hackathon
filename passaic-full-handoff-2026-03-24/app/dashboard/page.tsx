"use client";

import { AccessGate } from "@/components/access-gate";
import { useAuth, useLanguage } from "@/components/providers";
import { api } from "@/lib/api-client";
import { tx } from "@/lib/i18n";
import { passaicDemoData } from "@/lib/passaic-demo-data";
import { progressBarClass, statusBadgeClass, statusLabel } from "@/lib/ui";
import {
  CaseworkerRow,
  ConversationItem,
  FeatureToggleState,
  Locale,
  NotificationItem,
  OrgRow,
  RecipientDetail,
  RecipientHistoryPayload,
  RecipientHoursPayload,
  RecipientListRow,
  RecipientNote,
  RecipientStatus,
  ScheduledMessage,
  StatsPayload,
  VerificationItem
} from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

interface InboxRow {
  recipient: RecipientListRow;
  pendingVerifications: number;
  unreadAlerts: number;
  hoursPerDayNeeded: number;
  reasonSummary: string;
  priority: "high" | "medium" | "low";
}

type NoSubmissionReasonKey =
  | "unreachable_phone"
  | "language_barrier"
  | "no_advocate"
  | "previously_missed"
  | "housing_instability"
  | "other";

interface AdvocateAccessRow {
  recipientId: string;
  recipientName: string;
  advocateName: string;
  advocatePhone: string;
  advocateLanguage: string;
  relation: string;
  code: string;
  createdAt: string;
  active: boolean;
}

type GoodCauseCategoryKey =
  | "illness_medical"
  | "childcare_unavailable"
  | "transportation_unavailable"
  | "family_emergency"
  | "worksite_closed"
  | "other";

type ExemptionTypeKey =
  | "pregnancy"
  | "physical_mental_unfit"
  | "caregiver_child_under_14"
  | "caregiver_incapacitated"
  | "unemployment"
  | "treatment_program"
  | "student_half_time"
  | "other";

interface EarlyWarningItem {
  id: string;
  recipient: RecipientListRow;
  message: string;
  suggestedAction: "send_reminder" | "flag_exemption_screen" | "log_outreach";
}

interface ExemptionRequirement {
  id: string;
  label: string;
}

interface ExemptionPolicy {
  key: ExemptionTypeKey;
  label: string;
  citation: string;
  requirements: ExemptionRequirement[];
  reviewNote: string;
}

const FEATURE_KEY = "passaic-dashboard-features-v1";

const defaultFeatures: FeatureToggleState = {
  exceptionInbox: true,
  bulkActions: true,
  verificationCommand: true,
  recipient360: true,
  deadlineSentinel: true,
  noTouchLane: true,
  noSubmissionTriageLane: true,
  softClosePreventionLane: true,
  advocateLayerLane: true,
  monthEndProcessingLane: true,
  goodCauseDecisionLane: true,
  exemptionReviewLane: true,
  earlyWarningLane: true
};

const nowIso = () => new Date().toISOString();
const toLocalDateTimeInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000).toISOString().slice(0, 16);

const isAppointmentReminder = (message?: string) =>
  Boolean(message && message.toLowerCase().includes("[appointment]"));

const endOfMonthDaysLeft = () => {
  const now = new Date();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, monthEnd - now.getDate() + 1);
};

const priorityPillClass: Record<InboxRow["priority"], string> = {
  high: "bg-rose-50 text-rose-700 border-rose-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-slate-50 text-slate-700 border-slate-200"
};

const noSubmissionReasonLabels: Record<NoSubmissionReasonKey, string> = {
  unreachable_phone: "Unreachable by phone",
  language_barrier: "Language barrier",
  no_advocate: "No advocate on file",
  previously_missed: "Previously missed months (pattern)",
  housing_instability: "Known housing instability",
  other: "Other"
};

const goodCauseCategories: Array<{
  key: GoodCauseCategoryKey;
  label: string;
  spanish: string;
  citation: string;
}> = [
  {
    key: "illness_medical",
    label: "Illness or medical limitation",
    spanish: "Enfermedad o limitación médica",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  },
  {
    key: "childcare_unavailable",
    label: "No childcare available",
    spanish: "Sin cuidado infantil disponible",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  },
  {
    key: "transportation_unavailable",
    label: "No transportation available",
    spanish: "Sin transporte disponible",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  },
  {
    key: "family_emergency",
    label: "Family or household emergency",
    spanish: "Emergencia familiar o del hogar",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  },
  {
    key: "worksite_closed",
    label: "Worksite or volunteer site disruption",
    spanish: "Interrupción del sitio de trabajo o voluntariado",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  },
  {
    key: "other",
    label: "Other documented reason",
    spanish: "Otra razón documentada",
    citation: "NJ SNAP ABAWD Good Cause guidance"
  }
];

const exemptionPolicies: ExemptionPolicy[] = [
  {
    key: "physical_mental_unfit",
    label: "Physically or mentally unfit for work",
    citation: "N.J.A.C. 10:87-10.10 / NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "doctor_note", label: "Doctor's note or medical statement (if condition not obvious)" },
      { id: "case_summary", label: "Caseworker case summary note" }
    ],
    reviewNote: "Use when recipient reports a medical limitation that prevents meeting work requirements."
  },
  {
    key: "pregnancy",
    label: "Pregnancy",
    citation: "N.J.A.C. 10:87-10.10 / NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "pregnancy_statement", label: "Self-attestation or medical confirmation" },
      { id: "due_date", label: "Expected due date (if available)" }
    ],
    reviewNote: "Pregnant recipients are exempt from ABAWD work requirement."
  },
  {
    key: "caregiver_child_under_14",
    label: "Caretaker of child under 14 in household",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "household_proof", label: "Household composition proof" },
      { id: "child_age", label: "Child age verification" }
    ],
    reviewNote: "Verify caretaker relationship and age before assigning countable month."
  },
  {
    key: "caregiver_incapacitated",
    label: "Caretaker of incapacitated person",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "caregiver_statement", label: "Caretaker statement" },
      { id: "incapacitated_proof", label: "Incapacitated person verification" }
    ],
    reviewNote: "Use when recipient provides regular care that limits work participation."
  },
  {
    key: "unemployment",
    label: "Receiving or applying for unemployment insurance",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "ui_claim", label: "UI claim filing proof" },
      { id: "benefit_status", label: "Current unemployment status" }
    ],
    reviewNote: "Recipients actively in UI workflow may qualify for exemption."
  },
  {
    key: "treatment_program",
    label: "Participating in drug/alcohol treatment program",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "program_letter", label: "Program participation letter" },
      { id: "attendance", label: "Attendance confirmation if available" }
    ],
    reviewNote: "Treatment participation can satisfy exemption requirements."
  },
  {
    key: "student_half_time",
    label: "Student enrolled at least half-time",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "enrollment_proof", label: "Enrollment verification" },
      { id: "schedule", label: "School or training schedule" }
    ],
    reviewNote: "Use school enrollment documents for exemption screening."
  },
  {
    key: "other",
    label: "Other exemption reason",
    citation: "NJ SNAP ABAWD FAQ",
    requirements: [
      { id: "supporting_doc", label: "Supporting documentation" },
      { id: "caseworker_justification", label: "Caseworker justification note" }
    ],
    reviewNote: "Capture specific policy basis before approval or denial."
  }
];

const languageNameFromCode = (code?: string) => {
  if (!code) {
    return "English";
  }
  const normalized = code.toLowerCase();
  if (normalized === "es") {
    return "Spanish";
  }
  if (normalized === "ar") {
    return "Arabic";
  }
  if (normalized === "bn") {
    return "Bengali";
  }
  if (normalized === "ur") {
    return "Urdu";
  }
  if (normalized === "ht") {
    return "Haitian Creole";
  }
  if (normalized === "hi") {
    return "Hindi";
  }
  if (normalized === "pt") {
    return "Portuguese";
  }
  if (normalized === "pl") {
    return "Polish";
  }
  if (normalized === "zh") {
    return "Chinese";
  }
  if (normalized === "ko") {
    return "Korean";
  }
  return normalized.toUpperCase();
};

const localeTags: Record<Locale, string> = {
  en: "en-US",
  es: "es-ES",
  hi: "hi-IN",
  ar: "ar",
  pt: "pt-BR",
  pl: "pl-PL",
  ht: "ht-HT",
  bn: "bn-BD",
  ur: "ur-PK",
  zh: "zh-CN",
  ko: "ko-KR"
};

const formatDateTime = (value?: string | null, locale: Locale = "en") => {
  if (!value) {
    return "N/A";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString(localeTags[locale] ?? "en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
};

const matchRecipientByVerification = (
  verification: VerificationItem,
  recipientsByLowerName: Map<string, RecipientListRow>
) => {
  const name = verification.hour_logs?.users?.name?.toLowerCase().trim();
  if (!name) {
    return null;
  }
  return recipientsByLowerName.get(name) ?? null;
};

const loadFeatures = (): FeatureToggleState => {
  if (typeof window === "undefined") {
    return defaultFeatures;
  }
  try {
    const raw = window.localStorage.getItem(FEATURE_KEY);
    if (!raw) {
      return defaultFeatures;
    }
    const parsed = JSON.parse(raw) as Partial<FeatureToggleState>;
    return { ...defaultFeatures, ...parsed };
  } catch {
    return defaultFeatures;
  }
};

function DashboardContent() {
  const { locale } = useLanguage();
  const { role, session } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [banner, setBanner] = useState("");
  const [features, setFeatures] = useState<FeatureToggleState>(defaultFeatures);

  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [caseworkers, setCaseworkers] = useState<CaseworkerRow[]>([]);
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [recipients, setRecipients] = useState<RecipientListRow[]>([]);
  const [verifications, setVerifications] = useState<VerificationItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [activeCaseworkerId, setActiveCaseworkerId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RecipientStatus>("all");

  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [selectedVerificationIds, setSelectedVerificationIds] = useState<string[]>([]);

  const [detail, setDetail] = useState<RecipientDetail | null>(null);
  const [hours, setHours] = useState<RecipientHoursPayload | null>(null);
  const [history, setHistory] = useState<RecipientHistoryPayload | null>(null);
  const [notes, setNotes] = useState<RecipientNote[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);

  const [bulkMessage, setBulkMessage] = useState("Reminder: please keep logging SNAP hours weekly.");
  const [bulkScheduleAt, setBulkScheduleAt] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [hoursOrgId, setHoursOrgId] = useState("");
  const [hoursDate, setHoursDate] = useState(new Date().toISOString().slice(0, 10));
  const [hoursValue, setHoursValue] = useState("4");
  const [actionNotice, setActionNotice] = useState("");
  const [appointmentRecipientId, setAppointmentRecipientId] = useState<string | null>(null);
  const [appointmentAt, setAppointmentAt] = useState(toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
  const [appointmentType, setAppointmentType] = useState<"phone" | "in_person" | "virtual">("phone");
  const [appointmentNote, setAppointmentNote] = useState("Monthly SNAP hours follow-up");
  const [scheduledFollowUps, setScheduledFollowUps] = useState<ScheduledMessage[]>([]);

  const [noSubmissionReasons, setNoSubmissionReasons] = useState<Record<NoSubmissionReasonKey, boolean>>({
    unreachable_phone: false,
    language_barrier: false,
    no_advocate: false,
    previously_missed: false,
    housing_instability: false,
    other: false
  });
  const [noSubmissionOther, setNoSubmissionOther] = useState("");

  const [advocateRows, setAdvocateRows] = useState<AdvocateAccessRow[]>([]);
  const [advocateName, setAdvocateName] = useState("");
  const [advocatePhone, setAdvocatePhone] = useState("");
  const [advocateLanguage, setAdvocateLanguage] = useState("en");
  const [advocateRelation, setAdvocateRelation] = useState("Family member");
  const [advocateConsent, setAdvocateConsent] = useState(false);

  const [goodCauseClaimText, setGoodCauseClaimText] = useState("");
  const [goodCauseChecks, setGoodCauseChecks] = useState<Record<GoodCauseCategoryKey, boolean>>({
    illness_medical: false,
    childcare_unavailable: false,
    transportation_unavailable: false,
    family_emergency: false,
    worksite_closed: false,
    other: false
  });
  const [goodCauseDocsSubmitted, setGoodCauseDocsSubmitted] = useState(false);
  const [exemptionType, setExemptionType] = useState<ExemptionTypeKey>("physical_mental_unfit");
  const [exemptionClaimSummary, setExemptionClaimSummary] = useState("");
  const [exemptionDocsUploaded, setExemptionDocsUploaded] = useState(false);
  const [exemptionDocChecklist, setExemptionDocChecklist] = useState<Record<string, boolean>>({});
  const [exemptionDenialReason, setExemptionDenialReason] = useState("Insufficient documentation");

  const [onlyNeedsAttentionToday, setOnlyNeedsAttentionToday] = useState(true);
  const [activeWorkflowLane, setActiveWorkflowLane] = useState<
    "all" | "recipient_radar" | "verification" | "operations" | "recipient_360"
  >("all");
  const [activeFeatureTab, setActiveFeatureTab] = useState<"core" | "outreach" | "compliance">("core");

  const l = (copy: Partial<Record<Locale, string>> & { en: string }) => tx(locale, copy);

  const tr = {
    title: l({
      en: "Caseworker Dashboard",
      es: "Panel del Trabajador Social",
      hi: "केसवर्कर डैशबोर्ड",
      ar: "لوحة موظف الحالة",
      pt: "Painel do Assistente Social",
      pl: "Panel Pracownika",
      ht: "Tablo Travayè Ka",
      bn: "কেসওয়ার্কার ড্যাশবোর্ড",
      ur: "کیس ورکر ڈیش بورڈ",
      zh: "个案管理仪表盘",
      ko: "케이스워커 대시보드"
    }),
    subtitle: l({
      en: "Action-first caseload view to protect SNAP eligibility before month end.",
      es: "Vista orientada a la acción para proteger la elegibilidad SNAP antes de fin de mes.",
      hi: "महीने के अंत से पहले SNAP पात्रता सुरक्षित रखने के लिए कार्रवाई-केंद्रित केस दृश्य।",
      ar: "عرض موجّه للإجراء لحماية أهلية SNAP قبل نهاية الشهر.",
      pt: "Visão orientada para ação para proteger a elegibilidade SNAP antes do fim do mês.",
      pl: "Widok nastawiony na działanie, aby chronić uprawnienia SNAP przed końcem miesiąca.",
      ht: "Yon vizyon aksyon-priyorite pou pwoteje kalifikasyon SNAP anvan fen mwa a.",
      bn: "মাসের শেষে SNAP যোগ্যতা রক্ষার জন্য অ্যাকশন-ফার্স্ট কেসলোড ভিউ।",
      ur: "ماہ کے اختتام سے پہلے SNAP اہلیت کے تحفظ کے لیے ایکشن-فرسٹ کیس لوڈ ویو۔",
      zh: "以行动为先，在月底前保护 SNAP 资格。",
      ko: "월말 전에 SNAP 자격을 보호하기 위한 액션 중심 사례 보기입니다."
    }),
    demoBannerTitle: l({
      en: "API unavailable. Running with your Passaic demo dataset.",
      es: "API no disponible. Ejecutando con datos de demostración de Passaic.",
      hi: "API उपलब्ध नहीं। Passaic डेमो डेटा के साथ चल रहा है।",
      ar: "واجهة API غير متاحة. يتم التشغيل ببيانات Passaic التجريبية.",
      pt: "API indisponível. Executando com o conjunto de demonstração de Passaic.",
      pl: "API niedostępne. Uruchomiono dane demonstracyjne Passaic.",
      ht: "API a pa disponib. N ap itilize done demo Passaic yo.",
      bn: "API পাওয়া যাচ্ছে না। Passaic ডেমো ডেটা ব্যবহার হচ্ছে।",
      ur: "API دستیاب نہیں۔ Passaic ڈیمو ڈیٹا کے ساتھ چل رہا ہے۔",
      zh: "API 不可用，正在使用 Passaic 演示数据。",
      ko: "API를 사용할 수 없어 Passaic 데모 데이터로 실행 중입니다."
    }),
    refresh: l({ en: "Refresh Dashboard", es: "Actualizar Panel", hi: "डैशबोर्ड रीफ्रेश करें", ar: "تحديث اللوحة", pt: "Atualizar Painel", pl: "Odśwież panel", ht: "Rafrechi tablo a", bn: "ড্যাশবোর্ড রিফ্রেশ", ur: "ڈیش بورڈ ریفریش", zh: "刷新仪表盘", ko: "대시보드 새로고침" }),
    refreshing: l({ en: "Refreshing...", es: "Actualizando...", hi: "रीफ्रेश हो रहा है...", ar: "جارٍ التحديث...", pt: "Atualizando...", pl: "Odświeżanie...", ht: "Ap rafrechi...", bn: "রিফ্রেশ হচ্ছে...", ur: "ریفریش ہو رہا ہے...", zh: "正在刷新...", ko: "새로고침 중..." }),
    exceptionInbox: l({ en: "Exception Inbox", es: "Bandeja de Excepciones", hi: "एक्सेप्शन इनबॉक्स", ar: "صندوق الاستثناءات", pt: "Caixa de Exceções", pl: "Skrzynka wyjątków", ht: "Bwat eksepsyon", bn: "এক্সসেপশন ইনবক্স", ur: "استثنا ان باکس", zh: "异常队列", ko: "예외 수신함" }),
    recipient360: l({ en: "Recipient 360", es: "Vista 360 del Beneficiario", hi: "रिसिपिएंट 360", ar: "عرض المستفيد 360", pt: "Visão 360 do Beneficiário", pl: "Widok 360 odbiorcy", ht: "Resevwa 360", bn: "রিসিপিয়েন্ট 360", ur: "ریسیپیئنٹ 360", zh: "受助人 360", ko: "수혜자 360" }),
    verificationQueue: l({ en: "Verification Queue", es: "Cola de Verificación", hi: "सत्यापन कतार", ar: "قائمة التحقق", pt: "Fila de Verificação", pl: "Kolejka weryfikacji", ht: "Lis verifikasyon", bn: "ভেরিফিকেশন কিউ", ur: "ویریفیکیشن قطار", zh: "核验队列", ko: "검증 대기열" }),
    notifications: l({ en: "Notifications", es: "Notificaciones", hi: "सूचनाएं", ar: "الإشعارات", pt: "Notificações", pl: "Powiadomienia", ht: "Notifikasyon", bn: "নোটিফিকেশন", ur: "اطلاعات", zh: "通知", ko: "알림" }),
    noTouchLane: l({ en: "No-Touch Lane", es: "Carril Sin Intervención", hi: "नो-टच लेन", ar: "مسار بدون تدخل", pt: "Faixa sem toque", pl: "Tor bez interwencji", ht: "Chemen san entèvansyon", bn: "নো-টাচ লেন", ur: "نو ٹچ لین", zh: "免干预通道", ko: "무개입 레인" }),
    sendReminder: l({ en: "Send Reminder", es: "Enviar Recordatorio", hi: "रिमाइंडर भेजें", ar: "إرسال تذكير", pt: "Enviar lembrete", pl: "Wyślij przypomnienie", ht: "Voye rapèl", bn: "রিমাইন্ডার পাঠান", ur: "یاددہانی بھیجیں", zh: "发送提醒", ko: "알림 보내기" }),
    logPhoneCall: l({ en: "Log Phone Call", es: "Registrar llamada", hi: "फोन कॉल लॉग करें", ar: "تسجيل مكالمة", pt: "Registrar chamada", pl: "Zapisz rozmowę", ht: "Anrejistre apèl", bn: "ফোন কল লগ করুন", ur: "فون کال لاگ کریں", zh: "记录电话", ko: "통화 기록" }),
    scheduleAppointment: l({ en: "Schedule Appointment", es: "Programar cita", hi: "अपॉइंटमेंट शेड्यूल करें", ar: "جدولة موعد", pt: "Agendar compromisso", pl: "Umów spotkanie", ht: "Pwograme randevou", bn: "অ্যাপয়েন্টমেন্ট নির্ধারণ", ur: "اپائنٹمنٹ شیڈول کریں", zh: "安排预约", ko: "예약 일정 잡기" }),
    logHours: l({ en: "Log Hours for Client", es: "Registrar Horas del Cliente", hi: "क्लाइंट के लिए घंटे दर्ज करें", ar: "تسجيل ساعات للعميل", pt: "Registrar horas do cliente", pl: "Zapisz godziny klienta", ht: "Anrejistre èdtan pou kliyan", bn: "ক্লায়েন্টের ঘণ্টা লগ করুন", ur: "کلائنٹ کے لیے گھنٹے لاگ کریں", zh: "为客户记录工时", ko: "클라이언트 시간 기록" }),
    addNote: l({ en: "Add Note", es: "Agregar Nota", hi: "नोट जोड़ें", ar: "إضافة ملاحظة", pt: "Adicionar nota", pl: "Dodaj notatkę", ht: "Ajoute nòt", bn: "নোট যোগ করুন", ur: "نوٹ شامل کریں", zh: "添加备注", ko: "메모 추가" }),
    followUp: l({ en: "Follow Up", es: "Seguimiento", hi: "फॉलो-अप", ar: "متابعة", pt: "Acompanhamento", pl: "Dalszy kontakt", ht: "Swivi", bn: "ফলো আপ", ur: "فالو اپ", zh: "跟进", ko: "후속 조치" }),
    select: l({ en: "select", es: "seleccionar", hi: "चुनें", ar: "تحديد", pt: "selecionar", pl: "wybierz", ht: "chwazi", bn: "নির্বাচন", ur: "منتخب", zh: "选择", ko: "선택" }),
    liveApi: l({ en: "Live API", es: "API en vivo", hi: "लाइव API", ar: "واجهة API مباشرة", pt: "API ao vivo", pl: "API na żywo", ht: "API an dirèk", bn: "লাইভ API", ur: "لائیو API", zh: "在线 API", ko: "실시간 API" }),
    demoMode: l({ en: "Demo Mode", es: "Modo de demostración", hi: "डेमो मोड", ar: "وضع تجريبي", pt: "Modo demo", pl: "Tryb demo", ht: "Mòd demo", bn: "ডেমো মোড", ur: "ڈیمو موڈ", zh: "演示模式", ko: "데모 모드" }),
    countySnapshot: l({ en: "County Monthly Snapshot", es: "Resumen Mensual del Condado", hi: "काउंटी मासिक स्नैपशॉट", ar: "اللقطة الشهرية للمقاطعة", pt: "Resumo mensal do condado", pl: "Miesięczna migawka powiatu", ht: "Rezime chak mwa konte a", bn: "কাউন্টি মাসিক স্ন্যাপশট", ur: "کاؤنٹی ماہانہ اسنیپ شاٹ", zh: "县级月度概览", ko: "카운티 월간 스냅샷" }),
    totalRecipients: l({ en: "Total recipients", es: "Total de beneficiarios", hi: "कुल लाभार्थी", ar: "إجمالي المستفيدين", pt: "Total de beneficiários", pl: "Łączna liczba odbiorców", ht: "Total benefisyè", bn: "মোট গ্রাহক", ur: "کل مستفیدین", zh: "受助人总数", ko: "총 수혜자" }),
    approvedHours: l({ en: "Approved hours", es: "Horas aprobadas", hi: "स्वीकृत घंटे", ar: "الساعات المعتمدة", pt: "Horas aprovadas", pl: "Zatwierdzone godziny", ht: "Èdtan apwouve", bn: "অনুমোদিত ঘণ্টা", ur: "منظور شدہ گھنٹے", zh: "已批准工时", ko: "승인 시간" }),
    pendingHours: l({ en: "Pending hours", es: "Horas pendientes", hi: "लंबित घंटे", ar: "الساعات المعلقة", pt: "Horas pendentes", pl: "Oczekujące godziny", ht: "Èdtan an atant", bn: "অপেক্ষমাণ ঘণ্টা", ur: "زیر التوا گھنٹے", zh: "待处理工时", ko: "보류 시간" }),
    atRiskRecipients: l({ en: "At risk recipients", es: "Beneficiarios en riesgo", hi: "जोखिम वाले लाभार्थी", ar: "المستفيدون المعرّضون للخطر", pt: "Beneficiários em risco", pl: "Odbiorcy zagrożeni", ht: "Benefisyè an risk", bn: "ঝুঁকিপূর্ণ গ্রাহক", ur: "خطرے میں مستفیدین", zh: "高风险受助人", ko: "위험 수혜자" }),
    workflowLanes: l({ en: "Workflow Lanes", es: "Carriles de Flujo", hi: "वर्कफ्लो लेन", ar: "مسارات العمل", pt: "Faixas de fluxo", pl: "Kanały pracy", ht: "Chemen workflow", bn: "ওয়ার্কফ্লো লেন", ur: "ورک فلو لینز", zh: "工作流通道", ko: "워크플로 레인" }),
    customizeModules: l({ en: "Customize visible modules", es: "Personalizar módulos visibles", hi: "दिखने वाले मॉड्यूल कस्टमाइज़ करें", ar: "تخصيص الوحدات المرئية", pt: "Personalizar módulos visíveis", pl: "Dostosuj widoczne moduły", ht: "Pèsonalize modil vizib yo", bn: "দৃশ্যমান মডিউল কাস্টমাইজ করুন", ur: "نظر آنے والے ماڈیول حسب ضرورت بنائیں", zh: "自定义可见模块", ko: "표시 모듈 사용자 지정" }),
    core: l({ en: "Core", es: "Núcleo", hi: "कोर", ar: "أساسي", pt: "Núcleo", pl: "Podstawowe", ht: "Nwayo", bn: "কোর", ur: "بنیادی", zh: "核心", ko: "핵심" }),
    outreach: l({ en: "Outreach", es: "Alcance", hi: "आउटरीच", ar: "التواصل", pt: "Alcance", pl: "Kontakt", ht: "Siveyans", bn: "আউটরিচ", ur: "رسائی", zh: "外展", ko: "아웃리치" }),
    compliance: l({ en: "Compliance", es: "Cumplimiento", hi: "अनुपालन", ar: "الامتثال", pt: "Conformidade", pl: "Zgodność", ht: "Konfòmite", bn: "সম্মতি", ur: "تعمیل", zh: "合规", ko: "준수" }),
    takeAction: l({ en: "Take Action", es: "Tomar Acción", hi: "कार्रवाई करें", ar: "اتخذ إجراء", pt: "Tomar ação", pl: "Podejmij działanie", ht: "Pran aksyon", bn: "অ্যাকশন নিন", ur: "اقدام کریں", zh: "采取操作", ko: "조치 실행" }),
    searchPlaceholder: l({ en: "Search name / phone / case", es: "Buscar nombre / teléfono / caso", hi: "नाम / फोन / केस खोजें", ar: "ابحث بالاسم / الهاتف / الحالة", pt: "Buscar nome / telefone / caso", pl: "Szukaj: imię / telefon / sprawa", ht: "Chèche non / telefòn / dosye", bn: "নাম / ফোন / কেস খুঁজুন", ur: "نام / فون / کیس تلاش کریں", zh: "搜索姓名 / 电话 / 案件", ko: "이름 / 전화 / 케이스 검색" }),
    allStatuses: l({ en: "All statuses", es: "Todos los estados", hi: "सभी स्टेटस", ar: "كل الحالات", pt: "Todos os status", pl: "Wszystkie statusy", ht: "Tout estati", bn: "সব স্ট্যাটাস", ur: "تمام اسٹیٹس", zh: "全部状态", ko: "모든 상태" }),
    statusCompliant: l({ en: "Compliant", es: "Cumple", hi: "अनुपालन में", ar: "ملتزم", pt: "Conforme", pl: "Zgodny", ht: "Konfòm", bn: "সম্মতিতে", ur: "تعمیل میں", zh: "合规", ko: "준수" }),
    statusOnTrack: l({ en: "On track", es: "En camino", hi: "पथ पर", ar: "على المسار", pt: "No caminho", pl: "Na dobrej drodze", ht: "Sou bon chimen", bn: "সঠিক পথে", ur: "درست رفتار پر", zh: "进度正常", ko: "정상 진행" }),
    statusFallingBehind: l({ en: "Falling behind", es: "Quedándose atrás", hi: "पीछे", ar: "متأخر", pt: "Atrasando", pl: "Opóźniony", ht: "Ap rete dèyè", bn: "পিছিয়ে", ur: "پیچھے", zh: "进度落后", ko: "지연" }),
    statusAtRisk: l({ en: "At risk", es: "En riesgo", hi: "जोखिम में", ar: "معرّض للخطر", pt: "Em risco", pl: "Zagrożony", ht: "An risk", bn: "ঝুঁকিতে", ur: "خطرے میں", zh: "高风险", ko: "위험" }),
    noExceptions: l({ en: "No exceptions in this view.", es: "No hay excepciones en esta vista.", hi: "इस दृश्य में कोई अपवाद नहीं।", ar: "لا توجد استثناءات في هذا العرض.", pt: "Sem exceções nesta visualização.", pl: "Brak wyjątków w tym widoku.", ht: "Pa gen eksepsyon nan vi sa a.", bn: "এই ভিউতে কোনো এক্সসেপশন নেই।", ur: "اس منظر میں کوئی استثنا نہیں۔", zh: "当前视图没有异常。", ko: "이 보기에는 예외가 없습니다." }),
    loadingDashboard: l({ en: "Loading dashboard...", es: "Cargando panel...", hi: "डैशबोर्ड लोड हो रहा है...", ar: "جارٍ تحميل اللوحة...", pt: "Carregando painel...", pl: "Ładowanie panelu...", ht: "Ap chaje tablo a...", bn: "ড্যাশবোর্ড লোড হচ্ছে...", ur: "ڈیش بورڈ لوڈ ہو رہا ہے...", zh: "正在加载仪表盘...", ko: "대시보드 로딩 중..." })
  };

  const updateFeature = (key: keyof FeatureToggleState, value: boolean) => {
    setFeatures((prev) => {
      const next = { ...prev, [key]: value };
      if (typeof window !== "undefined") {
        window.localStorage.setItem(FEATURE_KEY, JSON.stringify(next));
      }
      return next;
    });
  };

  const refreshDashboard = async (nextCaseworkerId?: string) => {
    setRefreshing(true);
    setActionNotice("");

    try {
      const health = await api.getHealth();
      if ((health.status ?? "").toLowerCase() !== "healthy") {
        throw new Error("Backend health check is not healthy.");
      }

      const [statsPayload, caseworkerRows, orgRows, recipientRows, verificationRows, scheduledRows] = await Promise.all([
        api.getStats(),
        api.getCaseworkers(),
        api.getOrgs(),
        api.getRecipients(),
        api.getVerifications("pending", 100),
        api.getScheduledMessages({ sent: false })
      ]);

      const desiredCaseworkerId =
        nextCaseworkerId ??
        (role === "caseworker" ? session?.id ?? "" : activeCaseworkerId || caseworkerRows[0]?.id || "");
      const notificationRows = desiredCaseworkerId ? await api.getNotifications(desiredCaseworkerId, true) : [];

      setDemoMode(false);
      setBanner("");
      setStats(statsPayload);
      setCaseworkers(caseworkerRows);
      setOrgs(orgRows);
      setRecipients(recipientRows);
      setVerifications(verificationRows);
      setNotifications(notificationRows);
      setScheduledFollowUps(scheduledRows.filter((item) => isAppointmentReminder(item.message)));
      setActiveCaseworkerId(desiredCaseworkerId);

      if (!selectedRecipientId && recipientRows.length) {
        setSelectedRecipientId(recipientRows[0].id);
      }
      if (!hoursOrgId && orgRows.length) {
        setHoursOrgId(orgRows[0].id);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Load failed.";

      const fallbackCaseworkerId =
        nextCaseworkerId ??
        (role === "caseworker" ? session?.id ?? "" : activeCaseworkerId || passaicDemoData.caseworkers[0]?.id || "");
      const fallbackNotifications = fallbackCaseworkerId
        ? passaicDemoData.notifications.filter((item) => item.caseworker_id === fallbackCaseworkerId && !item.read)
        : passaicDemoData.notifications.filter((item) => !item.read);

      setDemoMode(true);
      setBanner(message);
      setStats({
        ...passaicDemoData.stats,
        alerts: {
          ...passaicDemoData.stats.alerts,
          unread_notifications: fallbackNotifications.length
        }
      });
      setCaseworkers([...passaicDemoData.caseworkers]);
      setOrgs([...passaicDemoData.orgs]);
      setRecipients([...passaicDemoData.recipients]);
      setVerifications([...passaicDemoData.verifications]);
      setNotifications(fallbackNotifications);
      setScheduledFollowUps(
        [...passaicDemoData.scheduledMessages].filter((item) => isAppointmentReminder(item.message))
      );
      setActiveCaseworkerId(fallbackCaseworkerId);

      if (!selectedRecipientId && passaicDemoData.recipients.length) {
        setSelectedRecipientId(passaicDemoData.recipients[0].id);
      }
      if (!hoursOrgId && passaicDemoData.orgs.length) {
        setHoursOrgId(passaicDemoData.orgs[0].id);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setFeatures(loadFeatures());
    void refreshDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, session?.id]);

  useEffect(() => {
    if (!selectedRecipientId) {
      setDetail(null);
      setHours(null);
      setHistory(null);
      setNotes([]);
      setConversations([]);
      return;
    }

    if (demoMode) {
      const detailPayload = passaicDemoData.getRecipientDetail(selectedRecipientId);
      setDetail(detailPayload);
      setHours(passaicDemoData.getRecipientHours(selectedRecipientId));
      setHistory(passaicDemoData.getRecipientHistory(selectedRecipientId));
      setNotes(passaicDemoData.getRecipientNotes(selectedRecipientId));
      setConversations(passaicDemoData.getRecipientConversations(selectedRecipientId));
      return;
    }

    let active = true;
    Promise.all([
      api.getRecipient(selectedRecipientId),
      api.getRecipientHours(selectedRecipientId),
      api.getRecipientHistory(selectedRecipientId, 6),
      api.getRecipientNotes(selectedRecipientId),
      api.getConversations(selectedRecipientId, 20)
    ])
      .then(([detailPayload, hourPayload, historyPayload, notePayload, convoPayload]) => {
        if (!active) {
          return;
        }
        setDetail(detailPayload);
        setHours(hourPayload);
        setHistory(historyPayload);
        setNotes(notePayload);
        setConversations(convoPayload);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setActionNotice(error instanceof Error ? error.message : "Could not load recipient panel.");
      });

    return () => {
      active = false;
    };
  }, [demoMode, selectedRecipientId]);

  useEffect(() => {
    const policy = exemptionPolicies.find((item) => item.key === exemptionType);
    if (!policy) {
      return;
    }
    setExemptionDocChecklist((prev) => {
      const next: Record<string, boolean> = {};
      policy.requirements.forEach((req) => {
        next[req.id] = prev[req.id] ?? false;
      });
      return next;
    });
  }, [exemptionType]);

  const recipientsById = useMemo(() => new Map(recipients.map((row) => [row.id, row])), [recipients]);
  const recipientsByLowerName = useMemo(
    () => new Map(recipients.map((row) => [row.name.toLowerCase(), row])),
    [recipients]
  );

  const visibleRecipients = useMemo(() => {
    return recipients.filter((recipient) => {
      const byCaseworker = activeCaseworkerId ? recipient.caseworker_id === activeCaseworkerId : true;
      const byStatus = statusFilter === "all" ? true : recipient.status === statusFilter;
      const q = search.trim().toLowerCase();
      const bySearch =
        !q ||
        recipient.name.toLowerCase().includes(q) ||
        recipient.phone.toLowerCase().includes(q) ||
        (recipient.last_4_case ?? "").toLowerCase().includes(q);
      return byCaseworker && byStatus && bySearch;
    });
  }, [activeCaseworkerId, recipients, search, statusFilter]);

  useEffect(() => {
    if (appointmentRecipientId) {
      return;
    }
    if (selectedRecipientId) {
      setAppointmentRecipientId(selectedRecipientId);
      return;
    }
    if (visibleRecipients[0]?.id) {
      setAppointmentRecipientId(visibleRecipients[0].id);
    }
  }, [appointmentRecipientId, selectedRecipientId, visibleRecipients]);

  const pendingVerificationsByRecipient = useMemo(() => {
    const map = new Map<string, number>();
    verifications.forEach((verification) => {
      const recipient = matchRecipientByVerification(verification, recipientsByLowerName);
      if (!recipient) {
        return;
      }
      map.set(recipient.id, (map.get(recipient.id) ?? 0) + 1);
    });
    return map;
  }, [recipientsByLowerName, verifications]);

  const unreadByRecipient = useMemo(() => {
    const map = new Map<string, number>();
    notifications.forEach((notification) => {
      if (!notification.user_id) {
        return;
      }
      map.set(notification.user_id, (map.get(notification.user_id) ?? 0) + 1);
    });
    return map;
  }, [notifications]);

  const inbox = useMemo<InboxRow[]>(() => {
    const daysLeft = endOfMonthDaysLeft();
    return visibleRecipients
      .map((recipient) => {
        const pendingCount = pendingVerificationsByRecipient.get(recipient.id) ?? 0;
        const unreadCount = unreadByRecipient.get(recipient.id) ?? 0;
        const remaining = Math.max(0, 80 - recipient.verified_hours_this_month);
        const hoursPerDayNeeded = Number((remaining / daysLeft).toFixed(1));

        const reasons: string[] = [];
        if (recipient.status === "at_risk") {
          reasons.push("at risk");
        }
        if (recipient.status === "falling_behind") {
          reasons.push("falling behind");
        }
        if (pendingCount > 0) {
          reasons.push(`${pendingCount} pending verification`);
        }
        if (unreadCount > 0) {
          reasons.push(`${unreadCount} unread alert`);
        }
        if (hoursPerDayNeeded >= 3) {
          reasons.push(`${hoursPerDayNeeded}h/day needed`);
        }

        const hasException =
          recipient.status === "at_risk" ||
          recipient.status === "falling_behind" ||
          pendingCount > 0 ||
          unreadCount > 0 ||
          hoursPerDayNeeded >= 3;

        if (!hasException) {
          return null;
        }

        const priority: InboxRow["priority"] =
          recipient.status === "at_risk" || hoursPerDayNeeded >= 4 ? "high" : recipient.status === "falling_behind" ? "medium" : "low";

        return {
          recipient,
          pendingVerifications: pendingCount,
          unreadAlerts: unreadCount,
          hoursPerDayNeeded,
          reasonSummary: reasons.join(" · "),
          priority
        };
      })
      .filter((row): row is InboxRow => Boolean(row))
      .sort((a, b) => {
        const rank = { high: 0, medium: 1, low: 2 };
        const prio = rank[a.priority] - rank[b.priority];
        if (prio !== 0) {
          return prio;
        }
        return a.recipient.name.localeCompare(b.recipient.name);
      });
  }, [pendingVerificationsByRecipient, unreadByRecipient, visibleRecipients]);

  const sentinelRows = useMemo(
    () => inbox.filter((row) => row.hoursPerDayNeeded >= 2.5).sort((a, b) => b.hoursPerDayNeeded - a.hoursPerDayNeeded).slice(0, 6),
    [inbox]
  );

  const noTouchCount = useMemo(
    () =>
      visibleRecipients.filter((recipient) => {
        const pendingCount = pendingVerificationsByRecipient.get(recipient.id) ?? 0;
        const unreadCount = unreadByRecipient.get(recipient.id) ?? 0;
        return recipient.status === "compliant" && pendingCount === 0 && unreadCount === 0;
      }).length,
    [pendingVerificationsByRecipient, unreadByRecipient, visibleRecipients]
  );

  const nonSubmitters = useMemo(
    () => visibleRecipients.filter((recipient) => recipient.total_hours_this_month <= 0),
    [visibleRecipients]
  );

  const reachableNonSubmitters = useMemo(
    () => nonSubmitters.filter((recipient) => Boolean(recipient.phone && recipient.phone.length >= 10)),
    [nonSubmitters]
  );

  const unreachableNonSubmitters = useMemo(
    () => nonSubmitters.filter((recipient) => !reachableNonSubmitters.find((row) => row.id === recipient.id)),
    [nonSubmitters, reachableNonSubmitters]
  );

  const todayDate = new Date().toISOString().slice(0, 10);
  const daysLeft = endOfMonthDaysLeft();

  const submissionsReceivedToday = useMemo(
    () => verifications.filter((item) => (item.sent_at ?? "").slice(0, 10) === todayDate).length,
    [todayDate, verifications]
  );

  const monthEndSummary = useMemo(() => {
    const submittedVerified = visibleRecipients.filter(
      (recipient) => recipient.total_hours_this_month > 0 && recipient.pending_hours_this_month === 0
    ).length;
    const submittedPending = visibleRecipients.filter((recipient) => recipient.pending_hours_this_month > 0).length;
    const notSubmitted = visibleRecipients.filter((recipient) => recipient.total_hours_this_month <= 0).length;
    const atRisk = visibleRecipients.filter((recipient) => recipient.status === "at_risk").length;
    return { submittedVerified, submittedPending, notSubmitted, atRisk };
  }, [visibleRecipients]);

  const triageCandidates = useMemo(
    () => visibleRecipients.filter((recipient) => recipient.total_hours_this_month <= 0 && daysLeft <= 20),
    [daysLeft, visibleRecipients]
  );

  const earlyWarnings = useMemo<EarlyWarningItem[]>(() => {
    const warnings: EarlyWarningItem[] = [];
    visibleRecipients.forEach((recipient) => {
      if (recipient.total_hours_this_month <= 0 && daysLeft <= 15) {
        warnings.push({
          id: `${recipient.id}-zero-hours`,
          recipient,
          message: "Client has logged 0 hours this month — 15 days left.",
          suggestedAction: "send_reminder"
        });
      }
      if (recipient.status === "at_risk" && daysLeft <= 15) {
        warnings.push({
          id: `${recipient.id}-month3-risk`,
          recipient,
          message: "Client is at risk and could enter countable month 3 soon — run exemption screen now.",
          suggestedAction: "flag_exemption_screen"
        });
      }
      const hasTimeoutAlert = notifications.some(
        (item) => item.user_id === recipient.id && (item.type === "timeout" || item.type === "general")
      );
      if (hasTimeoutAlert && daysLeft <= 15) {
        warnings.push({
          id: `${recipient.id}-no-response`,
          recipient,
          message: "No response to outreach alerts — consider advocate or community outreach now.",
          suggestedAction: "log_outreach"
        });
      }
    });

    return warnings;
  }, [daysLeft, notifications, visibleRecipients]);

  const displayedWarnings = useMemo(
    () => (onlyNeedsAttentionToday ? earlyWarnings.slice(0, 8) : earlyWarnings),
    [earlyWarnings, onlyNeedsAttentionToday]
  );

  const selectedRecipient = selectedRecipientId ? recipientsById.get(selectedRecipientId) ?? null : null;

  const workflowLaneItems = useMemo(() => {
    const hasUrgentInbox = inbox.some((row) => row.priority === "high");
    const hasOverdueVerification = verifications.some((item) => {
      if (!item.sent_at) {
        return false;
      }
      const ageHours = (Date.now() - new Date(item.sent_at).getTime()) / (1000 * 60 * 60);
      return ageHours >= 48;
    });

    return [
      {
        key: "all",
        label: l({ en: "All Lanes", es: "Todos los carriles", hi: "सभी लेन", ar: "كل المسارات", pt: "Todas as faixas", pl: "Wszystkie kanały", ht: "Tout chemen", bn: "সব লেন", ur: "تمام لینز", zh: "所有通道", ko: "전체 레인" }),
        count: inbox.length + verifications.length + notifications.length,
        urgency: "routine",
        icon: "◉"
      },
      {
        key: "recipient_radar",
        label: l({ en: "Recipient Radar", es: "Radar de Beneficiarios", hi: "रिसिपिएंट रडार", ar: "رادار المستفيدين", pt: "Radar de Beneficiários", pl: "Radar odbiorców", ht: "Radar benefisyè", bn: "রিসিপিয়েন্ট রাডার", ur: "ریسیپیئنٹ ریڈار", zh: "受助人雷达", ko: "수혜자 레이더" }),
        count: inbox.length,
        urgency: hasUrgentInbox ? "urgent" : inbox.length ? "pending" : "routine",
        icon: "◐"
      },
      {
        key: "verification",
        label: l({ en: "Verification Command", es: "Comando de Verificación", hi: "सत्यापन कमांड", ar: "مركز التحقق", pt: "Comando de Verificação", pl: "Dowodzenie weryfikacją", ht: "Sant verifikasyon", bn: "ভেরিফিকেশন কমান্ড", ur: "ویریفیکیشن کمانڈ", zh: "核验指挥", ko: "검증 명령" }),
        count: verifications.length,
        urgency: hasOverdueVerification ? "urgent" : verifications.length ? "pending" : "routine",
        icon: "✓"
      },
      {
        key: "operations",
        label: l({ en: "Intervention Scheduler", es: "Planificador de Intervenciones", hi: "हस्तक्षेप शेड्यूलर", ar: "جدولة التدخل", pt: "Agendador de Intervenções", pl: "Harmonogram interwencji", ht: "Orè entèvansyon", bn: "ইন্টারভেনশন শিডিউলার", ur: "مداخلتی شیڈیولر", zh: "干预调度", ko: "개입 일정" }),
        count: Math.max(triageCandidates.length, notifications.length),
        urgency: triageCandidates.length > 0 ? "urgent" : notifications.length ? "pending" : "routine",
        icon: "⚑"
      },
      {
        key: "recipient_360",
        label: tr.recipient360,
        count: selectedRecipientId ? 1 : 0,
        urgency: selectedRecipientId ? "pending" : "routine",
        icon: "◎"
      }
    ] as const;
  }, [inbox, notifications.length, selectedRecipientId, triageCandidates.length, verifications]);

  const workflowUrgencyClass = (urgency: "urgent" | "pending" | "routine") => {
    if (urgency === "urgent") {
      return "border-rose-200 bg-rose-50 text-rose-700";
    }
    if (urgency === "pending") {
      return "border-amber-200 bg-amber-50 text-amber-700";
    }
    return "border-slate-200 bg-slate-100 text-slate-600";
  };

  const showLane = (lane: "recipient_radar" | "verification" | "operations" | "recipient_360") =>
    activeWorkflowLane === "all" || activeWorkflowLane === lane;

  const featureLabels: Record<keyof FeatureToggleState, string> = {
    exceptionInbox: l({ en: "Recipient Radar", es: "Radar de Beneficiarios", hi: "रिसिपिएंट रडार", ar: "رادار المستفيدين", pt: "Radar de Beneficiários", pl: "Radar odbiorców", ht: "Radar benefisyè", bn: "রিসিপিয়েন্ট রাডার", ur: "ریسیپیئنٹ ریڈار", zh: "受助人雷达", ko: "수혜자 레이더" }),
    bulkActions: l({ en: "Bulk Actions", es: "Acciones Masivas", hi: "बल्क कार्रवाइयाँ", ar: "إجراءات جماعية", pt: "Ações em massa", pl: "Działania zbiorcze", ht: "Aksyon an gwoup", bn: "বাল্ক অ্যাকশন", ur: "بلک ایکشنز", zh: "批量操作", ko: "일괄 작업" }),
    verificationCommand: l({ en: "Verification Command", es: "Comando de Verificación", hi: "सत्यापन कमांड", ar: "مركز التحقق", pt: "Comando de Verificação", pl: "Dowodzenie weryfikacją", ht: "Sant verifikasyon", bn: "ভেরিফিকেশন কমান্ড", ur: "ویریفیکیشن کمانڈ", zh: "核验指挥", ko: "검증 명령" }),
    recipient360: tr.recipient360,
    deadlineSentinel: l({ en: "Deadline Sentinel", es: "Centinela de Plazos", hi: "डेडलाइन सेंटिनल", ar: "مراقبة المواعيد", pt: "Sentinela de Prazo", pl: "Strażnik terminów", ht: "Gadyen dat limit", bn: "ডেডলাইন সেন্টিনেল", ur: "ڈیڈ لائن سنٹینل", zh: "截止预警", ko: "마감 감시" }),
    noTouchLane: tr.noTouchLane,
    noSubmissionTriageLane: l({ en: "No Submission Triage", es: "Triaje sin envío", hi: "नो सबमिशन ट्रायाज", ar: "فرز عدم الإرسال", pt: "Triagem sem envio", pl: "Triage braku zgłoszenia", ht: "Triaj pa gen soumèt", bn: "নো-সাবমিশন ট্রায়াজ", ur: "بغیر جمع کرائے ٹرائیج", zh: "未提交分诊", ko: "미제출 분류" }),
    softClosePreventionLane: l({ en: "Soft Close Prevention", es: "Prevención de Cierre Silencioso", hi: "सॉफ्ट क्लोज़ प्रिवेंशन", ar: "منع الإغلاق الصامت", pt: "Prevenção de fechamento silencioso", pl: "Zapobieganie cichemu zamknięciu", ht: "Prevansyon fèmen silans", bn: "সফট ক্লোজ প্রিভেনশন", ur: "سافٹ کلوز روک تھام", zh: "静默结案预防", ko: "소프트 클로즈 예방" }),
    advocateLayerLane: l({ en: "Advocate Access Layer", es: "Capa de Acceso para Defensores", hi: "एडवोकेट एक्सेस लेयर", ar: "طبقة وصول المناصر", pt: "Camada de acesso de defensor", pl: "Warstwa dostępu rzecznika", ht: "Kouch aksè defansè", bn: "অ্যাডভোকেট এক্সেস লেয়ার", ur: "ایڈووکیٹ رسائی لیئر", zh: "代理访问层", ko: "옹호자 접근 레이어" }),
    monthEndProcessingLane: l({ en: "End-of-Month Processing", es: "Procesamiento de Fin de Mes", hi: "माह-अंत प्रोसेसिंग", ar: "معالجة نهاية الشهر", pt: "Processamento de fim de mês", pl: "Przetwarzanie na koniec miesiąca", ht: "Pwosesis fen mwa", bn: "মাস শেষে প্রসেসিং", ur: "ماہ کے آخر کی پروسیسنگ", zh: "月末处理", ko: "월말 처리" }),
    goodCauseDecisionLane: l({ en: "Good Cause Decision Support", es: "Apoyo para Decisión de Causa Justificada", hi: "गुड कॉज़ निर्णय सहायता", ar: "دعم قرار السبب المقبول", pt: "Suporte à decisão de justa causa", pl: "Wsparcie decyzji dobrej przyczyny", ht: "Sipò desizyon bon koz", bn: "গুড কজ সিদ্ধান্ত সহায়তা", ur: "گڈ کاز فیصلے کی معاونت", zh: "正当理由决策支持", ko: "정당 사유 결정 지원" }),
    exemptionReviewLane: l({ en: "Exemption Review", es: "Revisión de Exención", hi: "छूट समीक्षा", ar: "مراجعة الإعفاء", pt: "Revisão de isenção", pl: "Przegląd zwolnień", ht: "Revizyon egzanpsyon", bn: "এক্সেম্পশন রিভিউ", ur: "استثنا جائزہ", zh: "豁免审查", ko: "면제 검토" }),
    earlyWarningLane: l({ en: "15-Day Early Warning", es: "Alerta Temprana de 15 Días", hi: "15-दिन प्रारंभिक चेतावनी", ar: "إنذار مبكر لمدة 15 يومًا", pt: "Alerta antecipado de 15 dias", pl: "15-dniowe wczesne ostrzeżenie", ht: "Avètisman 15 jou", bn: "১৫ দিনের আর্লি ওয়ার্নিং", ur: "15 روزہ ابتدائی انتباہ", zh: "15天预警", ko: "15일 조기 경고" })
  };

  const featureTabs: Record<"core" | "outreach" | "compliance", Array<keyof FeatureToggleState>> = {
    core: ["exceptionInbox", "verificationCommand", "recipient360", "deadlineSentinel", "noTouchLane", "bulkActions"],
    outreach: ["noSubmissionTriageLane", "softClosePreventionLane", "advocateLayerLane"],
    compliance: ["monthEndProcessingLane", "goodCauseDecisionLane", "exemptionReviewLane", "earlyWarningLane"]
  };

  const toggleSelectedRecipient = (recipientId: string) => {
    setSelectedRecipients((prev) =>
      prev.includes(recipientId) ? prev.filter((id) => id !== recipientId) : [...prev, recipientId]
    );
  };

  const toggleSelectedVerification = (verificationId: string) => {
    setSelectedVerificationIds((prev) =>
      prev.includes(verificationId) ? prev.filter((id) => id !== verificationId) : [...prev, verificationId]
    );
  };

  const selectedHourLogIds = useMemo(
    () =>
      selectedVerificationIds
        .map((id) => verifications.find((item) => item.id === id)?.hour_logs?.id)
        .filter((id): id is string => Boolean(id)),
    [selectedVerificationIds, verifications]
  );


  const sendBulkReminder = async () => {
    if (!selectedRecipients.length || !bulkMessage.trim()) {
      setActionNotice("Pick recipients and message text first.");
      return;
    }

    if (demoMode) {
      setActionNotice(`Demo mode: reminder sent to ${selectedRecipients.length} recipient(s).`);
      return;
    }

    try {
      await api.sendBulkMessage({
        user_ids: selectedRecipients,
        message: bulkMessage,
        channel: "whatsapp"
      });
      setActionNotice(`Reminder sent to ${selectedRecipients.length} recipient(s).`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Bulk send failed.");
    }
  };

  const scheduleBulkReminder = async () => {
    if (!selectedRecipients.length || !bulkMessage.trim() || !bulkScheduleAt) {
      setActionNotice("Pick recipients, message, and schedule time first.");
      return;
    }

    if (demoMode) {
      setActionNotice(`Demo mode: reminder scheduled for ${selectedRecipients.length} recipient(s).`);
      return;
    }

    try {
      await Promise.all(
        selectedRecipients.map((recipientId) =>
          api.scheduleMessage({
            user_id: recipientId,
            message: bulkMessage,
            send_at: bulkScheduleAt,
            channel: "whatsapp"
          })
        )
      );
      setActionNotice(`Scheduled ${selectedRecipients.length} reminder(s).`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Schedule failed.");
    }
  };

  const markAllNotificationsRead = async () => {
    const unreadIds = notifications.filter((item) => !item.read).map((item) => item.id);
    if (!unreadIds.length) {
      setActionNotice("No unread notifications.");
      return;
    }

    if (demoMode) {
      setNotifications([]);
      setActionNotice("Demo mode: notifications marked read.");
      return;
    }

    try {
      await api.markNotificationsRead(unreadIds);
      setNotifications([]);
      setActionNotice("Notifications marked read.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not mark notifications read.");
    }
  };

  const sendVerificationFollowUp = async (verification: VerificationItem) => {
    const recipient = matchRecipientByVerification(verification, recipientsByLowerName);
    if (!recipient) {
      setActionNotice("Could not find recipient for this verification record.");
      return;
    }

    const message = `Follow-up: your monthly hours are still pending supervisor confirmation. Please check in with ${verification.hour_logs?.orgs?.name ?? "your organization"} today.`;

    if (demoMode) {
      setActionNotice(`Demo mode: follow-up sent to ${recipient.name}.`);
      return;
    }

    try {
      await api.sendMessage({
        user_id: recipient.id,
        channel: "whatsapp",
        message
      });
      setActionNotice(`Follow-up sent to ${recipient.name}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Follow-up failed.");
    }
  };

  const overrideVerification = async (verification: VerificationItem, status: "verified" | "rejected") => {
    const hourLogId = verification.hour_logs?.id;
    if (!hourLogId) {
      setActionNotice("Verification row does not include an hour log id.");
      return;
    }

    if (demoMode) {
      setVerifications((prev) => prev.filter((item) => item.id !== verification.id));
      setActionNotice(`Demo mode: log ${status}.`);
      return;
    }

    try {
      await api.verifyHour(hourLogId, status);
      setVerifications((prev) => prev.filter((item) => item.id !== verification.id));
      setActionNotice(`Hour log marked ${status}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Verification override failed.");
    }
  };

  const batchOverrideSelected = async (status: "verified" | "rejected") => {
    if (!selectedHourLogIds.length) {
      setActionNotice("Select verification rows first.");
      return;
    }

    if (demoMode) {
      setVerifications((prev) => prev.filter((item) => !selectedVerificationIds.includes(item.id)));
      setSelectedVerificationIds([]);
      setActionNotice(`Demo mode: ${selectedHourLogIds.length} logs marked ${status}.`);
      return;
    }

    try {
      await api.batchVerifyHours(selectedHourLogIds, status);
      setVerifications((prev) => prev.filter((item) => !selectedVerificationIds.includes(item.id)));
      setSelectedVerificationIds([]);
      setActionNotice(`${selectedHourLogIds.length} logs marked ${status}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Batch verification failed.");
    }
  };

  const saveRecipientNote = async (recipientId: string, value: string) => {
    const caseworkerId = activeCaseworkerId || session?.id || "caseworker";
    if (demoMode) {
      setNotes((prev) => [
        {
          id: `demo-note-${Date.now()}`,
          user_id: recipientId,
          caseworker_id: caseworkerId,
          note: value,
          created_at: nowIso(),
          caseworkers: { name: "Demo Caseworker" }
        },
        ...prev
      ]);
      return;
    }

    const saved = await api.addRecipientNote(recipientId, caseworkerId, value);
    setNotes((prev) => [saved, ...prev]);
  };

  const addRecipientNote = async (forcedNote?: string) => {
    const value = (forcedNote ?? noteInput).trim();
    if (!selectedRecipientId || !value) {
      setActionNotice("Select a recipient and add a note.");
      return;
    }

    try {
      await saveRecipientNote(selectedRecipientId, value);
      setNoteInput("");
      setActionNotice("Note saved.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not save note.");
    }
  };

  const flagGoodCause = async (recipient: RecipientListRow) => {
    setSelectedRecipientId(recipient.id);
    const template = `Good Cause flagged (${new Date().toLocaleDateString()}): client reported illness/transportation/childcare barrier. Review required before adverse action.`;
    try {
      await saveRecipientNote(recipient.id, template);
      setActionNotice(`Good-cause flag logged for ${recipient.name}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not save good-cause flag.");
    }
  };


  const logHoursForSelectedRecipient = async () => {
    if (!selectedRecipientId || !hoursOrgId) {
      setActionNotice("Select recipient and organization first.");
      return;
    }
    const numericHours = Number(hoursValue);
    if (!Number.isFinite(numericHours) || numericHours <= 0) {
      setActionNotice("Hours must be a positive number.");
      return;
    }

    if (demoMode) {
      setActionNotice(`Demo mode: ${numericHours}h logged for selected recipient.`);
      return;
    }

    try {
      await api.postHours({
        user_id: selectedRecipientId,
        org_id: hoursOrgId,
        hours: numericHours,
        date: hoursDate
      });
      setActionNotice("Hours logged and sent for verification.");
      const reloadedHours = await api.getRecipientHours(selectedRecipientId);
      setHours(reloadedHours);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not log hours.");
    }
  };

  const quickReminderForRecipient = async (recipient: RecipientListRow) => {
    const message = "Friendly reminder: please submit or confirm your SNAP hours this week.";
    if (demoMode) {
      setActionNotice(`Demo mode: reminder sent to ${recipient.name}.`);
      return;
    }
    try {
      await api.sendMessage({
        user_id: recipient.id,
        message,
        channel: "whatsapp"
      });
      setActionNotice(`Reminder sent to ${recipient.name}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not send reminder.");
    }
  };

  const logPhoneCallForRecipient = async (recipient: RecipientListRow) => {
    setSelectedRecipientId(recipient.id);
    const note = `Phone call logged (${new Date().toLocaleString()}): attempted outreach with ${recipient.name} at ${recipient.phone}.`;
    try {
      await saveRecipientNote(recipient.id, note);
      setActionNotice(`Phone call log saved for ${recipient.name}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not save phone-call log.");
    }
  };

  const refreshAppointmentFollowUps = async () => {
    if (demoMode) {
      setScheduledFollowUps(
        [...passaicDemoData.scheduledMessages].filter((item) => isAppointmentReminder(item.message))
      );
      return;
    }
    const rows = await api.getScheduledMessages({ sent: false });
    setScheduledFollowUps(rows.filter((item) => isAppointmentReminder(item.message)));
  };

  const scheduleAppointmentForRecipient = async (recipient: RecipientListRow) => {
    setSelectedRecipientId(recipient.id);
    setAppointmentRecipientId(recipient.id);
    setAppointmentAt(toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
    setAppointmentType("phone");
    setAppointmentNote("Monthly SNAP hours follow-up");
    setActionNotice(`Appointment scheduler is ready for ${recipient.name}.`);
  };

  const applyAndScheduleAppointment = async () => {
    if (!appointmentRecipientId || !appointmentAt) {
      setActionNotice("Select recipient and appointment date/time first.");
      return;
    }

    const recipient = recipientsById.get(appointmentRecipientId);
    if (!recipient) {
      setActionNotice("Could not find selected recipient.");
      return;
    }

    const sendAt = new Date(appointmentAt);
    if (Number.isNaN(sendAt.getTime())) {
      setActionNotice("Appointment date/time is invalid.");
      return;
    }

    const appointmentLabel =
      appointmentType === "in_person" ? "in-person" : appointmentType === "virtual" ? "virtual" : "phone";
    const messageBody =
      recipient.language === "es"
        ? `Cita de seguimiento SNAP programada (${appointmentLabel}) para ${new Date(appointmentAt).toLocaleString()}. Nota: ${appointmentNote || "Seguimiento de horas mensuales."}`
        : `SNAP follow-up appointment scheduled (${appointmentLabel}) for ${new Date(appointmentAt).toLocaleString()}. Note: ${appointmentNote || "Monthly hours check-in."}`;
    const message = `[APPOINTMENT] ${messageBody}`;

    if (demoMode) {
      setScheduledFollowUps((prev) => [
        {
          id: `demo-appt-${Date.now()}`,
          user_id: recipient.id,
          channel: "whatsapp",
          message,
          send_at: sendAt.toISOString(),
          sent: false,
          sent_at: null,
          users: {
            name: recipient.name,
            phone: recipient.phone,
            language: recipient.language
          }
        },
        ...prev
      ]);
      setActionNotice(`Demo mode: appointment scheduled for ${recipient.name}.`);
      return;
    }

    try {
      await api.scheduleMessage({
        user_id: recipient.id,
        message,
        send_at: sendAt.toISOString(),
        channel: "whatsapp"
      });
      await saveRecipientNote(
        recipient.id,
        `Appointment scheduled (${new Date().toLocaleString()}): ${appointmentLabel} on ${sendAt.toLocaleString()}. Note: ${appointmentNote || "N/A"}.`
      );
      await refreshAppointmentFollowUps();
      setActionNotice(`Appointment scheduled for ${recipient.name}.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not schedule appointment.");
    }
  };

  const cancelAppointmentFollowUp = async (id: string) => {
    if (demoMode) {
      setScheduledFollowUps((prev) => prev.filter((item) => item.id !== id));
      setActionNotice("Demo mode: scheduled appointment cancelled.");
      return;
    }
    try {
      await api.deleteScheduledMessage(id);
      await refreshAppointmentFollowUps();
      setActionNotice("Scheduled appointment cancelled.");
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not cancel scheduled appointment.");
    }
  };

  const toggleNoSubmissionReason = (key: NoSubmissionReasonKey, checked: boolean) => {
    setNoSubmissionReasons((prev) => ({ ...prev, [key]: checked }));
  };

  const saveNoSubmissionTriage = async () => {
    if (!selectedRecipientId) {
      setActionNotice("Select a recipient first.");
      return;
    }
    const selectedReasons = (Object.keys(noSubmissionReasons) as NoSubmissionReasonKey[])
      .filter((key) => noSubmissionReasons[key])
      .map((key) => noSubmissionReasonLabels[key]);

    if (!selectedReasons.length && !noSubmissionOther.trim()) {
      setActionNotice("Select at least one reason in triage.");
      return;
    }

    const recommendedAction = noSubmissionReasons.unreachable_phone
      ? "Recommend advocate outreach + alternate contact method."
      : noSubmissionReasons.language_barrier
        ? "Recommend bilingual outreach script or interpreter callback."
        : noSubmissionReasons.no_advocate
          ? "Recommend adding advocate contact on file."
          : "Recommend targeted reminder and follow-up.";

    const triageNote = [
      `No-submission triage (${new Date().toLocaleString()}):`,
      `No submission received by day 20.`,
      `Reasons selected: ${selectedReasons.join("; ") || "N/A"}.`,
      noSubmissionOther.trim() ? `Other detail: ${noSubmissionOther.trim()}.` : null,
      `Suggested intervention: ${recommendedAction}`
    ]
      .filter(Boolean)
      .join(" ");

    await addRecipientNote(triageNote);
    setActionNotice("No-submission triage logged with intervention recommendation.");
  };

  const generateAdvocateCode = () => String(Math.floor(100000 + Math.random() * 900000));

  const createAdvocateAccess = async () => {
    if (!selectedRecipient) {
      setActionNotice("Select a recipient first.");
      return;
    }
    if (!advocateConsent) {
      setActionNotice("Client consent is required before linking an advocate.");
      return;
    }
    if (!advocateName.trim() || !advocatePhone.trim()) {
      setActionNotice("Add advocate name and phone.");
      return;
    }

    const code = generateAdvocateCode();
    const createdAt = nowIso();
    setAdvocateRows((prev) => [
      {
        recipientId: selectedRecipient.id,
        recipientName: selectedRecipient.name,
        advocateName: advocateName.trim(),
        advocatePhone: advocatePhone.trim(),
        advocateLanguage,
        relation: advocateRelation.trim() || "Advocate",
        code,
        createdAt,
        active: true
      },
      ...prev.filter((row) => row.recipientId !== selectedRecipient.id)
    ]);

    await addRecipientNote(
      `Advocate access created (${new Date(createdAt).toLocaleString()}): ${advocateName.trim()} (${advocateRelation.trim() || "Advocate"}), phone ${advocatePhone.trim()}, language ${languageNameFromCode(advocateLanguage)}, consent confirmed. PIN code issued: ${code}.`
    );
    setActionNotice("Advocate access created and logged.");
  };

  const revokeAdvocateAccess = async (recipientId: string) => {
    setAdvocateRows((prev) =>
      prev.map((row) => (row.recipientId === recipientId ? { ...row, active: false } : row))
    );
    if (selectedRecipientId === recipientId) {
      await addRecipientNote(`Advocate access revoked (${new Date().toLocaleString()}).`);
    }
    setActionNotice("Advocate access revoked.");
  };

  const runSoftClosePrevention = async () => {
    if (!nonSubmitters.length) {
      setActionNotice("No non-submitters detected right now.");
      return;
    }

    const reached = nonSubmitters.filter((item) => Boolean(item.phone && item.phone.length >= 10));
    const unreachable = nonSubmitters.filter((item) => !reached.find((row) => row.id === item.id));

    if (!demoMode) {
      try {
        await Promise.all(
          reached.map((recipient) =>
            api.sendMessage({
              user_id: recipient.id,
              channel: "whatsapp",
              message:
                recipient.language === "es"
                  ? "Recordatorio: todavía no recibimos sus horas de SNAP este mes. Responda con sus horas o contacte a su trabajadora social."
                  : "Reminder: we still have not received your SNAP hours this month. Reply with your hours or contact your caseworker."
            })
          )
        );
      } catch (error) {
        setActionNotice(error instanceof Error ? error.message : "Soft-close outreach failed.");
        return;
      }
    }

    const note = `Soft close prevention run (${new Date().toLocaleString()}): reached ${reached.length}, unreachable ${unreachable.length}. Unreachable clients flagged for advocate/community outreach.`;
    if (selectedRecipientId) {
      await addRecipientNote(note);
    }
    setActionNotice(
      `Soft-close prevention completed. Reached ${reached.length}; unreachable ${unreachable.length}.`
    );
  };

  const sendReminderToAllNonSubmitters = async () => {
    if (!nonSubmitters.length) {
      setActionNotice("No non-submitters to remind.");
      return;
    }
    if (demoMode) {
      setActionNotice(`Demo mode: reminders sent to ${nonSubmitters.length} non-submitter(s).`);
      return;
    }
    try {
      await Promise.all(
        nonSubmitters.map((recipient) =>
          api.sendMessage({
            user_id: recipient.id,
            channel: "whatsapp",
            message:
              recipient.language === "es"
                ? "Recordatorio de fin de mes: envíe sus horas de SNAP hoy para evitar riesgo de cierre."
                : "Month-end reminder: submit your SNAP hours today to avoid case closure risk."
          })
        )
      );
      setActionNotice(`Reminder sent to ${nonSubmitters.length} non-submitter(s).`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not send non-submitter reminders.");
    }
  };

  const bulkApproveTier1 = async () => {
    const tier1Ids = verifications
      .filter((item) => (item.hour_logs?.hours ?? 0) <= 8)
      .map((item) => item.hour_logs?.id)
      .filter((id): id is string => Boolean(id));

    if (!tier1Ids.length) {
      setActionNotice("No Tier-1 pending verifications found.");
      return;
    }
    if (demoMode) {
      setActionNotice(`Demo mode: approved ${tier1Ids.length} Tier-1 entries.`);
      return;
    }
    try {
      await api.batchVerifyHours(tier1Ids, "verified");
      setVerifications((prev) => prev.filter((item) => !tier1Ids.includes(item.hour_logs?.id ?? "")));
      setActionNotice(`Approved ${tier1Ids.length} Tier-1 entries.`);
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Tier-1 bulk approval failed.");
    }
  };

  const applyEarlyWarningAction = async (item: EarlyWarningItem) => {
    setSelectedRecipientId(item.recipient.id);
    if (item.suggestedAction === "send_reminder") {
      await quickReminderForRecipient(item.recipient);
      return;
    }
    if (item.suggestedAction === "flag_exemption_screen") {
      await addRecipientNote(
        `Early-warning action (${new Date().toLocaleString()}): exemption screen requested due to month-3 risk signal.`
      );
      setActionNotice(`Exemption-screen task logged for ${item.recipient.name}.`);
      return;
    }
    await addRecipientNote(
      `Early-warning action (${new Date().toLocaleString()}): outreach logged after non-response alert.`
    );
    setActionNotice(`Outreach action logged for ${item.recipient.name}.`);
  };

  const evaluateGoodCauseRecommendation = () => {
    const selectedCategories = goodCauseCategories.filter((category) => goodCauseChecks[category.key]);
    if (!selectedCategories.length) {
      return {
        decision: "Request more info",
        rationale: "No good-cause category selected yet.",
        citation: "NJ SNAP ABAWD Good Cause guidance"
      };
    }

    if (goodCauseDocsSubmitted) {
      return {
        decision: "Approve",
        rationale: `Matches ${selectedCategories.map((category) => category.label).join(", ")} with documentation.`,
        citation: selectedCategories[0].citation
      };
    }

    return {
      decision: "Request proof within 10 days",
      rationale: `Potential match to ${selectedCategories.map((category) => category.label).join(", ")} but documentation is missing.`,
      citation: selectedCategories[0].citation
    };
  };

  const saveGoodCauseDecision = async () => {
    if (!selectedRecipientId) {
      setActionNotice("Select a recipient first.");
      return;
    }
    const rec = evaluateGoodCauseRecommendation();
    const selectedCategories = goodCauseCategories.filter((category) => goodCauseChecks[category.key]);
    const note = [
      `Good Cause decision support (${new Date().toLocaleString()}):`,
      `Claimed reason: ${goodCauseClaimText.trim() || "Not provided"}.`,
      `Category match: ${selectedCategories.map((category) => category.label).join("; ") || "None selected"}.`,
      `Documentation submitted: ${goodCauseDocsSubmitted ? "Yes" : "No"}.`,
      `Recommended decision: ${rec.decision}.`,
      `Rationale: ${rec.rationale}.`,
      `Policy citation used: ${rec.citation}.`
    ].join(" ");
    await addRecipientNote(note);
    setActionNotice("Good-cause decision log saved with policy citation.");
  };

  const selectedExemptionPolicy = useMemo(
    () => exemptionPolicies.find((policy) => policy.key === exemptionType) ?? exemptionPolicies[0],
    [exemptionType]
  );

  const processExemptionDecision = async (decision: "approve" | "request_docs" | "deny") => {
    if (!selectedRecipientId || !selectedRecipient) {
      setActionNotice("Select a recipient first.");
      return;
    }

    const completedDocs = selectedExemptionPolicy.requirements
      .filter((req) => exemptionDocChecklist[req.id])
      .map((req) => req.label);

    const letterByDecision = {
      approve: `Your exemption claim for "${selectedExemptionPolicy.label}" has been approved. No ABAWD adverse action will be taken for this period.`,
      request_docs: `We need additional documents to review your exemption claim for "${selectedExemptionPolicy.label}". Please submit within 10 calendar days.`,
      deny: `Your exemption claim for "${selectedExemptionPolicy.label}" was denied. Reason: ${exemptionDenialReason}. You may submit additional evidence or request review.`
    } as const;

    const note = [
      `Exemption review (${new Date().toLocaleString()}):`,
      `Type: ${selectedExemptionPolicy.label}.`,
      `Claim summary: ${exemptionClaimSummary.trim() || "Not provided"}.`,
      `Required docs complete: ${completedDocs.length ? completedDocs.join("; ") : "None selected"}.`,
      `Documentation uploaded: ${exemptionDocsUploaded ? "Yes" : "No"}.`,
      `Decision: ${decision}.`,
      `Citation: ${selectedExemptionPolicy.citation}.`,
      `Notice text: ${letterByDecision[decision]}`
    ].join(" ");

    try {
      await saveRecipientNote(selectedRecipientId, note);
      if (!demoMode) {
        await api.sendMessage({
          user_id: selectedRecipientId,
          message: letterByDecision[decision],
          channel: "whatsapp"
        });
      }
      setActionNotice(
        decision === "approve"
          ? `Exemption approved and notice sent to ${selectedRecipient.name}.`
          : decision === "request_docs"
            ? `Documentation request sent to ${selectedRecipient.name}.`
            : `Denial notice sent to ${selectedRecipient.name}.`
      );
    } catch (error) {
      setActionNotice(error instanceof Error ? error.message : "Could not complete exemption decision.");
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {tr.loadingDashboard}
      </div>
    );
  }

  return (
    <section className="fade-rise space-y-5">
      <div className="card-sheen rounded-[28px] border border-slate-200/70 bg-white/95 p-6 shadow-[0_10px_30px_rgba(12,23,20,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Passaic County • Case Operations</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">{tr.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{tr.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                demoMode ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              {demoMode ? tr.demoMode : tr.liveApi}
            </span>
            <button
              type="button"
              onClick={() => void refreshDashboard(activeCaseworkerId)}
              className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              disabled={refreshing}
            >
              {refreshing ? tr.refreshing : tr.refresh}
            </button>
          </div>
        </div>
      </div>

      {demoMode && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          <p className="font-semibold">{tr.demoBannerTitle}</p>
          {banner ? <p className="mt-1">{banner}</p> : null}
        </div>
      )}

      {actionNotice && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
          {actionNotice}
        </div>
      )}

      <div className="sticky top-2 z-20 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-[0_8px_24px_rgba(20,35,31,0.08)] backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{tr.countySnapshot}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-slate-600">{tr.totalRecipients}</p>
            <p className="text-xl font-bold text-slate-900">{stats?.recipients.total ?? 0}</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-emerald-700">{tr.approvedHours}</p>
            <p className="text-xl font-bold text-emerald-800">{stats?.hours.verified ?? 0}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-amber-700">{tr.pendingHours}</p>
            <p className="text-xl font-bold text-amber-800">{stats?.hours.pending ?? 0}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <p className="text-[11px] font-semibold text-rose-700">{tr.atRiskRecipients}</p>
            <p className="text-xl font-bold text-rose-800">{stats?.recipients.at_risk ?? 0}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">{tr.workflowLanes}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {workflowLaneItems.map((lane) => (
            <button
              key={lane.key}
              type="button"
              onClick={() => setActiveWorkflowLane(lane.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                activeWorkflowLane === lane.key
                  ? "border-slate-800 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span className="text-[13px]">{lane.icon}</span>
              <span>{lane.label}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] ${
                  activeWorkflowLane === lane.key ? "border-white/30 bg-white/20 text-white" : workflowUrgencyClass(lane.urgency)
                }`}
              >
                {lane.count}
              </span>
            </button>
          ))}
        </div>

        <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-700">{tr.customizeModules}</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { key: "core", label: tr.core },
              { key: "outreach", label: tr.outreach },
              { key: "compliance", label: tr.compliance }
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveFeatureTab(item.key as "core" | "outreach" | "compliance")}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  activeFeatureTab === item.key
                    ? "border-slate-800 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {featureTabs[activeFeatureTab].map((key) => (
              <label key={key} className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={features[key]}
                  onChange={(event) => updateFeature(key, event.target.checked)}
                />
                <span>{featureLabels[key]}</span>
              </label>
            ))}
          </div>
        </details>
      </div>

      {features.deadlineSentinel && showLane("recipient_radar") && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">{featureLabels.deadlineSentinel}</h2>
          <ul className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {sentinelRows.map((row) => (
              <li key={row.recipient.id} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{row.recipient.name}</p>
                <p className="mt-1 text-xs text-slate-600">{row.hoursPerDayNeeded}h/day needed</p>
                <p className="text-xs text-slate-500">{row.reasonSummary}</p>
              </li>
            ))}
            {!sentinelRows.length ? <li className="text-sm text-slate-600">{l({ en: "No urgent pace risks detected.", es: "No se detectan riesgos urgentes de ritmo.", hi: "कोई तात्कालिक गति जोखिम नहीं मिला।", ar: "لا توجد مخاطر وتيرة عاجلة.", pt: "Nenhum risco urgente de ritmo detectado.", pl: "Nie wykryto pilnych zagrożeń tempa.", ht: "Pa gen risk ritm ijan detekte.", bn: "কোনও জরুরি গতি ঝুঁকি শনাক্ত হয়নি।", ur: "رفتار کا کوئی فوری خطرہ نہیں ملا۔", zh: "未检测到紧急进度风险。", ko: "긴급한 진행 위험이 감지되지 않았습니다." })}</li> : null}
          </ul>
        </div>
      )}

      {features.noTouchLane && showLane("recipient_radar") && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-semibold text-slate-900">
            {tr.noTouchLane}: {noTouchCount} compliant recipients need no action.
          </p>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-4">
          {features.exceptionInbox && showLane("recipient_radar") && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{l({ en: "Recipient Radar → At Risk Interventions", es: "Radar de Beneficiarios → Intervenciones en Riesgo", hi: "रिसिपिएंट रडार → जोखिम हस्तक्षेप", ar: "رادار المستفيدين ← تدخلات الخطر", pt: "Radar de Beneficiários → Intervenções de Risco", pl: "Radar odbiorców → Interwencje ryzyka", ht: "Radar benefisyè → Entèvansyon risk", bn: "রিসিপিয়েন্ট রাডার → ঝুঁকি ইন্টারভেনশন", ur: "ریسیپیئنٹ ریڈار → خطرے کی مداخلت", zh: "受助人雷达 → 高风险干预", ko: "수혜자 레이더 → 위험 개입" })}</h2>
                  <p className="text-xs text-slate-600">{inbox.length} {l({ en: "recipient(s) requiring action now", es: "beneficiario(s) requieren acción ahora", hi: "लाभार्थी को अभी कार्रवाई चाहिए", ar: "مستفيد بحاجة إلى إجراء الآن", pt: "beneficiário(s) exigem ação agora", pl: "odbiorcy wymagają działania teraz", ht: "benefisyè bezwen aksyon kounye a", bn: "গ্রাহক এখনই পদক্ষেপ প্রয়োজন", ur: "مستفیدین کو ابھی کارروائی درکار ہے", zh: "位受助人需要立即处理", ko: "명의 수혜자에게 즉시 조치 필요" })}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {role === "admin" ? (
                    <select
                      value={activeCaseworkerId}
                      onChange={(event) => {
                        const value = event.target.value;
                        setActiveCaseworkerId(value);
                        void refreshDashboard(value);
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      {caseworkers.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    placeholder={tr.searchPlaceholder}
                  />
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as "all" | RecipientStatus)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="all">{tr.allStatuses}</option>
                    <option value="compliant">{tr.statusCompliant}</option>
                    <option value="on_track">{tr.statusOnTrack}</option>
                    <option value="falling_behind">{tr.statusFallingBehind}</option>
                    <option value="at_risk">{tr.statusAtRisk}</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {inbox.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-4 text-sm text-slate-600">{tr.noExceptions}</p>
                ) : (
                  inbox.map((item) => (
                    <article key={item.recipient.id} className="rounded-xl border border-slate-200 p-3 transition hover:-translate-y-0.5 hover:shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            className="text-left text-sm font-semibold text-slate-900 hover:underline"
                            onClick={() => setSelectedRecipientId(item.recipient.id)}
                          >
                            {item.recipient.name}
                          </button>
                          <p className="mt-1 text-xs text-slate-600">
                            {item.recipient.phone} · {item.recipient.language.toUpperCase()}
                          </p>
                          <p className="mt-1 text-xs text-slate-700">
                            {Math.max(0, 80 - item.recipient.verified_hours_this_month)}h left ·{" "}
                            {item.recipient.total_hours_this_month <= 0
                              ? "No submission this month"
                              : `${item.recipient.total_hours_this_month}h submitted this month`}{" "}
                            · Preferred: {languageNameFromCode(item.recipient.language)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{item.reasonSummary}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${statusBadgeClass(item.recipient.status)}`}>
                            {statusLabel(item.recipient.status, locale)}
                          </span>
                          <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${priorityPillClass[item.priority]}`}>
                            {item.priority}
                          </span>
                          <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                            <input
                              type="checkbox"
                              checked={selectedRecipients.includes(item.recipient.id)}
                              onChange={() => toggleSelectedRecipient(item.recipient.id)}
                            />
                            {tr.select}
                          </label>
                        </div>
                      </div>
                      <details className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-800">{tr.takeAction}</summary>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => void logPhoneCallForRecipient(item.recipient)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-white"
                          >
                            📞 {tr.logPhoneCall}
                          </button>
                          <button
                            type="button"
                            onClick={() => void quickReminderForRecipient(item.recipient)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-white"
                          >
                            ✉️ Send Reminder
                          </button>
                          <button
                            type="button"
                            onClick={() => void scheduleAppointmentForRecipient(item.recipient)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-left text-xs font-semibold text-slate-700 hover:bg-white"
                          >
                            📅 {tr.scheduleAppointment}
                          </button>
                        </div>
                      </details>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {features.bulkActions && showLane("operations") && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-end gap-2">
                <div className="grow">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">{l({ en: "Bulk message", es: "Mensaje masivo", hi: "बल्क संदेश", ar: "رسالة جماعية", pt: "Mensagem em massa", pl: "Wiadomość zbiorcza", ht: "Mesaj an gwoup", bn: "বাল্ক মেসেজ", ur: "بلک پیغام", zh: "群发消息", ko: "대량 메시지" })}</label>
                  <textarea
                    value={bulkMessage}
                    onChange={(event) => setBulkMessage(event.target.value)}
                    className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="w-full sm:w-auto">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">{l({ en: "Schedule (optional)", es: "Programar (opcional)", hi: "शेड्यूल (वैकल्पिक)", ar: "الجدولة (اختياري)", pt: "Agendar (opcional)", pl: "Harmonogram (opcjonalnie)", ht: "Orè (opsyonèl)", bn: "সিডিউল (ঐচ্ছিক)", ur: "شیڈول (اختیاری)", zh: "计划发送（可选）", ko: "예약(선택)" })}</label>
                  <input
                    type="datetime-local"
                    value={bulkScheduleAt}
                    onChange={(event) => setBulkScheduleAt(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void sendBulkReminder()}
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {l({ en: "Send Now", es: "Enviar Ahora", hi: "अभी भेजें", ar: "إرسال الآن", pt: "Enviar agora", pl: "Wyślij teraz", ht: "Voye kounye a", bn: "এখন পাঠান", ur: "ابھی بھیجیں", zh: "立即发送", ko: "지금 보내기" })} ({selectedRecipients.length})
                </button>
                <button
                  type="button"
                  onClick={() => void scheduleBulkReminder()}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {l({ en: "Schedule", es: "Programar", hi: "शेड्यूल", ar: "جدولة", pt: "Agendar", pl: "Zaplanuj", ht: "Pwograme", bn: "সিডিউল", ur: "شیڈول", zh: "安排", ko: "예약" })} ({selectedRecipients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecipients([])}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {l({ en: "Clear Selection", es: "Limpiar selección", hi: "चयन साफ़ करें", ar: "مسح التحديد", pt: "Limpar seleção", pl: "Wyczyść wybór", ht: "Netwaye seleksyon", bn: "সিলেকশন পরিষ্কার", ur: "انتخاب صاف کریں", zh: "清除选择", ko: "선택 해제" })}
                </button>
              </div>
            </div>
          )}

          {showLane("operations") && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">{l({ en: "Appointment Scheduler", es: "Programador de Citas", hi: "अपॉइंटमेंट शेड्यूलर", ar: "جدولة المواعيد", pt: "Agendador de compromissos", pl: "Harmonogram wizyt", ht: "Pwograme randevou", bn: "অ্যাপয়েন্টমেন্ট শিডিউলার", ur: "اپائنٹمنٹ شیڈیولر", zh: "预约调度", ko: "예약 스케줄러" })}</h2>
              <p className="mt-1 text-xs text-slate-600">
                {l({ en: "Caseworker follow-up scheduling with direct recipient notice and audit note.", es: "Programación de seguimiento con aviso directo al beneficiario y nota de auditoría.", hi: "सीधे प्राप्तकर्ता नोटिस और ऑडिट नोट के साथ फॉलो-अप शेड्यूलिंग।", ar: "جدولة متابعة مع إشعار مباشر للمستفيد وملاحظة تدقيق.", pt: "Agendamento de acompanhamento com aviso direto ao beneficiário e nota de auditoria.", pl: "Planowanie kontaktu z bezpośrednim powiadomieniem odbiorcy i notatką audytową.", ht: "Orè swivi ak avi dirèk pou benefisyè a ak nòt odit.", bn: "প্রাপকের নোটিশ ও অডিট নোটসহ ফলো-আপ শিডিউলিং।", ur: "براہ راست نوٹس اور آڈٹ نوٹ کے ساتھ فالو اپ شیڈیولنگ۔", zh: "带有受助人通知和审计备注的跟进预约。", ko: "수혜자 알림과 감사 메모를 포함한 후속 일정." })}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <select
                  value={appointmentRecipientId ?? ""}
                  onChange={(event) => setAppointmentRecipientId(event.target.value || null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">{l({ en: "Select recipient", es: "Seleccionar beneficiario", hi: "लाभार्थी चुनें", ar: "اختر مستفيدًا", pt: "Selecionar beneficiário", pl: "Wybierz odbiorcę", ht: "Chwazi benefisyè", bn: "গ্রাহক নির্বাচন করুন", ur: "مستفید منتخب کریں", zh: "选择受助人", ko: "수혜자 선택" })}</option>
                  {visibleRecipients.map((recipient) => (
                    <option key={recipient.id} value={recipient.id}>
                      {recipient.name}
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={appointmentAt}
                  onChange={(event) => setAppointmentAt(event.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={appointmentType}
                  onChange={(event) =>
                    setAppointmentType(event.target.value as "phone" | "in_person" | "virtual")
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="phone">{l({ en: "Phone", es: "Teléfono", hi: "फोन", ar: "هاتف", pt: "Telefone", pl: "Telefon", ht: "Telefòn", bn: "ফোন", ur: "فون", zh: "电话", ko: "전화" })}</option>
                  <option value="in_person">{l({ en: "In-person", es: "Presencial", hi: "सामने-सामने", ar: "حضوري", pt: "Presencial", pl: "Osobiście", ht: "An pèsòn", bn: "সামনা-সামনি", ur: "بالمشافہ", zh: "线下", ko: "대면" })}</option>
                  <option value="virtual">{l({ en: "Virtual", es: "Virtual", hi: "वर्चुअल", ar: "افتراضي", pt: "Virtual", pl: "Wirtualnie", ht: "Vityèl", bn: "ভার্চুয়াল", ur: "ورچوئل", zh: "线上", ko: "가상" })}</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedRecipientId) {
                      if (visibleRecipients[0]?.id) {
                        setAppointmentRecipientId(visibleRecipients[0].id);
                        setActionNotice(`Using ${visibleRecipients[0].name} from current filtered list.`);
                        return;
                      }
                      setActionNotice("Select a recipient from Recipient Radar first.");
                      return;
                    }
                    setAppointmentRecipientId(selectedRecipientId);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {l({ en: "Use Selected Recipient", es: "Usar Beneficiario Seleccionado", hi: "चयनित लाभार्थी का उपयोग करें", ar: "استخدم المستفيد المحدد", pt: "Usar beneficiário selecionado", pl: "Użyj wybranego odbiorcy", ht: "Itilize benefisyè chwazi a", bn: "নির্বাচিত গ্রাহক ব্যবহার করুন", ur: "منتخب مستفید استعمال کریں", zh: "使用已选受助人", ko: "선택된 수혜자 사용" })}
                </button>
              </div>
              <textarea
                value={appointmentNote}
                onChange={(event) => setAppointmentNote(event.target.value)}
                className="mt-2 min-h-16 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={l({ en: "Appointment note for client", es: "Nota de cita para beneficiario", hi: "लाभार्थी के लिए अपॉइंटमेंट नोट", ar: "ملاحظة الموعد للمستفيد", pt: "Nota de compromisso para beneficiário", pl: "Notatka wizyty dla odbiorcy", ht: "Nòt randevou pou benefisyè", bn: "গ্রাহকের জন্য অ্যাপয়েন্টমেন্ট নোট", ur: "مستفید کے لیے اپائنٹمنٹ نوٹ", zh: "给受助人的预约备注", ko: "수혜자 예약 메모" })}
              />
              <button
                type="button"
                onClick={() => void applyAndScheduleAppointment()}
                className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {l({ en: "Apply & Schedule", es: "Aplicar y Programar", hi: "लागू करें और शेड्यूल करें", ar: "تطبيق وجدولة", pt: "Aplicar e agendar", pl: "Zastosuj i zaplanuj", ht: "Aplike epi pwograme", bn: "প্রয়োগ ও সিডিউল", ur: "لاگو کریں اور شیڈول کریں", zh: "应用并安排", ko: "적용 및 예약" })}
              </button>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {l({ en: "Scheduled Follow-ups", es: "Seguimientos Programados", hi: "शेड्यूल किए गए फॉलो-अप", ar: "متابعات مجدولة", pt: "Acompanhamentos agendados", pl: "Zaplanowane kontakty", ht: "Swivi pwograme", bn: "সিডিউল করা ফলো-আপ", ur: "شیڈول شدہ فالو اپ", zh: "已安排跟进", ko: "예약된 후속 조치" })} ({scheduledFollowUps.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshAppointmentFollowUps()}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                  >
                    {tr.refresh}
                  </button>
                </div>
                <ul className="mt-2 space-y-2">
                  {scheduledFollowUps.slice(0, 6).map((row) => (
                    <li key={row.id} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700">
                      <p className="font-semibold text-slate-900">{row.users?.name ?? recipientsById.get(row.user_id)?.name ?? row.user_id}</p>
                        <p>{new Date(row.send_at).toLocaleString(localeTags[locale] ?? "en-US")} · {row.channel}</p>
                      <p className="mt-1 text-slate-600">{row.message.replace("[APPOINTMENT] ", "")}</p>
                      <button
                        type="button"
                        onClick={() => void cancelAppointmentFollowUp(row.id)}
                        className="mt-1 rounded border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        {l({ en: "Cancel", es: "Cancelar", hi: "रद्द करें", ar: "إلغاء", pt: "Cancelar", pl: "Anuluj", ht: "Anile", bn: "বাতিল", ur: "منسوخ", zh: "取消", ko: "취소" })}
                      </button>
                    </li>
                  ))}
                  {!scheduledFollowUps.length ? (
                    <li className="text-xs text-slate-500">{l({ en: "No scheduled appointment follow-ups yet.", es: "Aún no hay seguimientos de cita programados.", hi: "अभी तक कोई शेड्यूल फॉलो-अप नहीं।", ar: "لا توجد متابعات مواعيد مجدولة حتى الآن.", pt: "Ainda não há acompanhamentos de compromisso agendados.", pl: "Brak zaplanowanych follow-upów wizyt.", ht: "Pa gen swivi randevou pwograme ankò.", bn: "এখনও কোনো সিডিউল ফলো-আপ নেই।", ur: "ابھی تک کوئی شیڈول فالو اپ نہیں۔", zh: "暂无已安排的预约跟进。", ko: "예약된 후속 일정이 없습니다." })}</li>
                  ) : null}
                </ul>
              </div>
            </div>
          )}

          {features.verificationCommand && showLane("verification") && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-900">{tr.verificationQueue}</h2>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                  {verifications.length} {l({ en: "pending", es: "pendientes", hi: "लंबित", ar: "معلقة", pt: "pendentes", pl: "oczekujące", ht: "an atant", bn: "অপেক্ষমাণ", ur: "زیر التوا", zh: "待处理", ko: "보류" })}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void batchOverrideSelected("verified")}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  {l({ en: "Batch Verify", es: "Verificar en lote", hi: "बैच सत्यापित करें", ar: "تحقق جماعي", pt: "Verificar em lote", pl: "Zweryfikuj zbiorczo", ht: "Verifye an gwoup", bn: "ব্যাচ ভেরিফাই", ur: "بیچ ویریفائی", zh: "批量核验", ko: "일괄 승인" })} ({selectedHourLogIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => void batchOverrideSelected("rejected")}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  {l({ en: "Batch Reject", es: "Rechazar en lote", hi: "बैच अस्वीकार करें", ar: "رفض جماعي", pt: "Rejeitar em lote", pl: "Odrzuć zbiorczo", ht: "Rejte an gwoup", bn: "ব্যাচ রিজেক্ট", ur: "بیچ مسترد", zh: "批量拒绝", ko: "일괄 거절" })} ({selectedHourLogIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVerificationIds([])}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {l({ en: "Clear", es: "Limpiar", hi: "साफ़ करें", ar: "مسح", pt: "Limpar", pl: "Wyczyść", ht: "Netwaye", bn: "ক্লিয়ার", ur: "صاف", zh: "清空", ko: "지우기" })}
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {verifications.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-4 text-sm text-slate-600">{l({ en: "No pending verifications.", es: "No hay verificaciones pendientes.", hi: "कोई लंबित सत्यापन नहीं।", ar: "لا توجد عمليات تحقق معلقة.", pt: "Sem verificações pendentes.", pl: "Brak oczekujących weryfikacji.", ht: "Pa gen verifikasyon an atant.", bn: "কোনও অপেক্ষমাণ ভেরিফিকেশন নেই।", ur: "کوئی زیر التوا ویریفیکیشن نہیں۔", zh: "没有待处理核验。", ko: "대기 중인 검증이 없습니다." })}</p>
                ) : (
                  verifications.map((verification) => {
                    const recipient = matchRecipientByVerification(verification, recipientsByLowerName);
                    const selectable = Boolean(verification.hour_logs?.id);
                    return (
                      <article key={verification.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {recipient?.name ?? verification.hour_logs?.users?.name ?? "Unknown recipient"}
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                              {verification.hour_logs?.orgs?.name ?? l({ en: "Organization", es: "Organización", hi: "संगठन", ar: "المؤسسة", pt: "Organização", pl: "Organizacja", ht: "Òganizasyon", bn: "সংগঠন", ur: "ادارہ", zh: "机构", ko: "기관" })} · {verification.hour_logs?.hours ?? 0}h ·{" "}
                              {verification.hour_logs?.date ?? l({ en: "No date", es: "Sin fecha", hi: "कोई तिथि नहीं", ar: "لا يوجد تاريخ", pt: "Sem data", pl: "Brak daty", ht: "Pa gen dat", bn: "তারিখ নেই", ur: "تاریخ نہیں", zh: "无日期", ko: "날짜 없음" })}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {l({ en: "sent", es: "enviado", hi: "भेजा गया", ar: "أُرسل", pt: "enviado", pl: "wysłano", ht: "voye", bn: "পাঠানো", ur: "بھیجا گیا", zh: "已发送", ko: "전송" })}: {formatDateTime(verification.sent_at, locale)} · {l({ en: "supervisor", es: "supervisor", hi: "पर्यवेक्षक", ar: "المشرف", pt: "supervisor", pl: "przełożony", ht: "sipèvizè", bn: "সুপারভাইজার", ur: "سپروائزر", zh: "主管", ko: "감독자" })}: {verification.supervisor_phone}
                            </p>
                          </div>
                          {selectable ? (
                            <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                              <input
                                type="checkbox"
                                checked={selectedVerificationIds.includes(verification.id)}
                                onChange={() => toggleSelectedVerification(verification.id)}
                              />
                              {tr.select}
                            </label>
                          ) : null}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void sendVerificationFollowUp(verification)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {tr.followUp}
                          </button>
                          <button
                            type="button"
                            onClick={() => void overrideVerification(verification, "verified")}
                            className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            {l({ en: "Verify", es: "Verificar", hi: "सत्यापित", ar: "تحقق", pt: "Verificar", pl: "Zweryfikuj", ht: "Verifye", bn: "ভেরিফাই", ur: "تصدیق", zh: "核验", ko: "승인" })}
                          </button>
                          <button
                            type="button"
                            onClick={() => void overrideVerification(verification, "rejected")}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            {l({ en: "Reject", es: "Rechazar", hi: "अस्वीकार", ar: "رفض", pt: "Rejeitar", pl: "Odrzuć", ht: "Rejte", bn: "রিজেক্ট", ur: "مسترد", zh: "拒绝", ko: "거절" })}
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          {showLane("operations") && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{tr.notifications}</h2>
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {l({ en: "Mark all read", es: "Marcar todo leído", hi: "सब पढ़ा मार्क करें", ar: "وضع الكل كمقروء", pt: "Marcar tudo como lido", pl: "Oznacz wszystko jako przeczytane", ht: "Make tout kòm li", bn: "সব পড়া হিসেবে চিহ্নিত", ur: "سب کو پڑھا ہوا نشان زد کریں", zh: "全部标记已读", ko: "모두 읽음 처리" })}
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {notifications.length === 0 ? (
                <li className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600">{l({ en: "No unread notifications.", es: "No hay notificaciones sin leer.", hi: "कोई अपठित सूचना नहीं।", ar: "لا توجد إشعارات غير مقروءة.", pt: "Sem notificações não lidas.", pl: "Brak nieprzeczytanych powiadomień.", ht: "Pa gen notifikasyon pa li.", bn: "কোনও অপঠিত নোটিফিকেশন নেই।", ur: "کوئی غیر پڑھی اطلاع نہیں۔", zh: "没有未读通知。", ko: "읽지 않은 알림이 없습니다." })}</li>
              ) : (
                notifications.map((item) => (
                  <li key={item.id} className="rounded-lg border border-slate-200 p-3">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{item.body}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{formatDateTime(item.created_at, locale)}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
          )}

          {features.monthEndProcessingLane && showLane("operations") && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
              <h2 className="text-lg font-semibold text-indigo-900">{featureLabels.monthEndProcessingLane}</h2>
              <p className="mt-1 text-xs text-indigo-800">
                {l({ en: "Days left in month", es: "Días restantes del mes", hi: "महीने में बचे दिन", ar: "الأيام المتبقية في الشهر", pt: "Dias restantes no mês", pl: "Dni do końca miesiąca", ht: "Jou ki rete nan mwa a", bn: "মাসে বাকি দিন", ur: "مہینے میں باقی دن", zh: "本月剩余天数", ko: "월 남은 일수" })}: <span className="font-bold">{daysLeft}</span> · {l({ en: "submissions today", es: "envíos hoy", hi: "आज सबमिशन", ar: "الإرسالات اليوم", pt: "envios hoje", pl: "zgłoszenia dziś", ht: "soumèt jodi a", bn: "আজ জমা", ur: "آج جمع شدہ", zh: "今日提交", ko: "오늘 제출" })}:{" "}
                <span className="font-bold">{submissionsReceivedToday}</span> / {l({ en: "expected", es: "esperado", hi: "अपेक्षित", ar: "المتوقع", pt: "esperado", pl: "oczekiwane", ht: "atandi", bn: "প্রত্যাশিত", ur: "متوقع", zh: "预计", ko: "예상" })} {visibleRecipients.length}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded bg-emerald-100 px-2 py-1 text-emerald-900">
                  {l({ en: "Submitted + verified", es: "Enviado + verificado", hi: "जमा + सत्यापित", ar: "مُرسل + مُتحقق", pt: "Enviado + verificado", pl: "Złożone + zweryfikowane", ht: "Soumèt + verifye", bn: "জমা + যাচাইকৃত", ur: "جمع + تصدیق شدہ", zh: "已提交+已核验", ko: "제출+검증" })}: {monthEndSummary.submittedVerified}
                </div>
                <div className="rounded bg-amber-100 px-2 py-1 text-amber-900">
                  {l({ en: "Submitted + pending", es: "Enviado + pendiente", hi: "जमा + लंबित", ar: "مُرسل + مُعلق", pt: "Enviado + pendente", pl: "Złożone + oczekujące", ht: "Soumèt + an atant", bn: "জমা + অপেক্ষমাণ", ur: "جمع + زیر التوا", zh: "已提交+待处理", ko: "제출+보류" })}: {monthEndSummary.submittedPending}
                </div>
                <div className="rounded bg-slate-200 px-2 py-1 text-slate-900">
                  {l({ en: "Not yet submitted", es: "Aún no enviado", hi: "अभी तक जमा नहीं", ar: "لم يُرسل بعد", pt: "Ainda não enviado", pl: "Jeszcze nie złożono", ht: "Poko pa soumèt", bn: "এখনও জমা নয়", ur: "ابھی تک جمع نہیں", zh: "尚未提交", ko: "아직 미제출" })}: {monthEndSummary.notSubmitted}
                </div>
                <div className="rounded bg-rose-100 px-2 py-1 text-rose-900">
                  {tr.statusAtRisk}: {monthEndSummary.atRisk}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void bulkApproveTier1()}
                  className="rounded-lg bg-indigo-700 px-2 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  {l({ en: "Bulk approve Tier 1", es: "Aprobar en lote Nivel 1", hi: "टियर 1 बल्क स्वीकृत", ar: "اعتماد جماعي للمستوى 1", pt: "Aprovar em lote Nível 1", pl: "Zbiorczo zatwierdź poziom 1", ht: "Apwouve an gwoup Nivo 1", bn: "টিয়ার 1 বাল্ক অনুমোদন", ur: "ٹئیر 1 بلک منظوری", zh: "批量通过一级", ko: "Tier 1 일괄 승인" })}
                </button>
                <button
                  type="button"
                  onClick={() => void sendReminderToAllNonSubmitters()}
                  className="rounded-lg border border-indigo-300 px-2 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
                >
                  {l({ en: "Send reminder to non-submitters", es: "Enviar recordatorio a no enviados", hi: "नॉन-सबमिटर्स को रिमाइंडर भेजें", ar: "إرسال تذكير لغير المرسلين", pt: "Enviar lembrete para não enviados", pl: "Wyślij przypomnienie do niezgłaszających", ht: "Voye rapèl bay sa ki pa soumèt", bn: "নন-সাবমিটারদের রিমাইন্ডার পাঠান", ur: "جمع نہ کرانے والوں کو یاددہانی بھیجیں", zh: "向未提交者发送提醒", ko: "미제출자 알림 보내기" })}
                </button>
              </div>
            </div>
          )}

          {features.softClosePreventionLane && showLane("operations") && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <h2 className="text-lg font-semibold text-amber-900">{featureLabels.softClosePreventionLane}</h2>
              <p className="mt-1 text-xs text-amber-800">
                Non-submitters by day 20: {triageCandidates.length}
              </p>
              <div className="mt-2 text-xs text-amber-900">
                <p>Reached via last-known channel: {reachableNonSubmitters.length}</p>
                <p>Unreachable: {unreachableNonSubmitters.length}</p>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-amber-900">
                {unreachableNonSubmitters.slice(0, 3).map((recipient) => (
                  <li key={recipient.id} className="rounded bg-white px-2 py-1">
                    {recipient.name}: Consider advocate outreach / verify contact path.
                  </li>
                ))}
                {!unreachableNonSubmitters.length ? <li className="text-amber-800">No unreachable clients flagged.</li> : null}
              </ul>
              <button
                type="button"
                onClick={() => void runSoftClosePrevention()}
                className="mt-2 rounded-lg border border-amber-300 px-2 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                {l({ en: "Run soft-close prevention now", es: "Ejecutar prevención ahora", hi: "सॉफ्ट-क्लोज़ प्रिवेंशन चलाएँ", ar: "تشغيل منع الإغلاق الآن", pt: "Executar prevenção agora", pl: "Uruchom zapobieganie teraz", ht: "Lanse prevansyon kounye a", bn: "এখনই প্রিভেনশন চালান", ur: "ابھی سافٹ کلوز روک تھام چلائیں", zh: "立即运行预防", ko: "지금 예방 실행" })}
              </button>
            </div>
          )}

          {features.advocateLayerLane && showLane("operations") && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
              <h2 className="text-lg font-semibold text-teal-900">{featureLabels.advocateLayerLane}</h2>
              <p className="mt-1 text-xs text-teal-800">
                Secondary family/advocate support login with consent and auditable PIN.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  value={advocateName}
                  onChange={(event) => setAdvocateName(event.target.value)}
                  className="rounded-lg border border-teal-300 px-2 py-1.5 text-xs"
                  placeholder="Advocate name"
                />
                <input
                  value={advocatePhone}
                  onChange={(event) => setAdvocatePhone(event.target.value)}
                  className="rounded-lg border border-teal-300 px-2 py-1.5 text-xs"
                  placeholder="Advocate phone"
                />
                <input
                  value={advocateRelation}
                  onChange={(event) => setAdvocateRelation(event.target.value)}
                  className="rounded-lg border border-teal-300 px-2 py-1.5 text-xs"
                  placeholder="Relation (family, org worker, etc.)"
                />
                <select
                  value={advocateLanguage}
                  onChange={(event) => setAdvocateLanguage(event.target.value)}
                  className="rounded-lg border border-teal-300 px-2 py-1.5 text-xs"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="ar">Arabic</option>
                  <option value="bn">Bengali</option>
                  <option value="ur">Urdu</option>
                </select>
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-teal-900">
                <input
                  type="checkbox"
                  checked={advocateConsent}
                  onChange={(event) => setAdvocateConsent(event.target.checked)}
                />
                Client consent confirmed for advocate link
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void createAdvocateAccess()}
                  className="rounded-lg border border-teal-300 px-2 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                >
                  Create advocate access
                </button>
                {selectedRecipient && advocateRows.some((row) => row.recipientId === selectedRecipient.id && row.active) ? (
                  <button
                    type="button"
                    onClick={() => void revokeAdvocateAccess(selectedRecipient.id)}
                    className="rounded-lg border border-rose-300 px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Revoke current advocate access
                  </button>
                ) : null}
              </div>
              <ul className="mt-2 space-y-1 text-xs text-teal-900">
                {advocateRows
                  .filter((row) => row.active)
                  .slice(0, 3)
                  .map((row) => (
                    <li key={`${row.recipientId}-${row.createdAt}`} className="rounded bg-white px-2 py-1">
                      {row.recipientName}: {row.advocateName} ({row.relation}) · PIN {row.code}
                    </li>
                  ))}
                {!advocateRows.filter((row) => row.active).length ? (
                  <li className="text-teal-800">No active advocate links yet.</li>
                ) : null}
              </ul>
            </div>
          )}

          {features.earlyWarningLane && showLane("operations") && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <h2 className="text-lg font-semibold text-rose-900">{featureLabels.earlyWarningLane}</h2>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-rose-800">
                <span>{earlyWarnings.length} critical warning(s)</span>
                <label className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={onlyNeedsAttentionToday}
                    onChange={(event) => setOnlyNeedsAttentionToday(event.target.checked)}
                  />
                  {l({ en: "Needs attention today", es: "Requiere atención hoy", hi: "आज ध्यान जरूरी", ar: "يحتاج اهتمام اليوم", pt: "Precisa de atenção hoje", pl: "Wymaga uwagi dziś", ht: "Bezwen atansyon jodi a", bn: "আজ মনোযোগ দরকার", ur: "آج توجہ درکار", zh: "今日需关注", ko: "오늘 조치 필요" })}
                </label>
              </div>
              <ul className="mt-2 space-y-1">
                {displayedWarnings.map((item) => (
                  <li key={item.id} className="rounded bg-white px-2 py-2 text-xs text-rose-900">
                    <p className="font-semibold">{item.recipient.name}</p>
                    <p>{item.message}</p>
                    <button
                      type="button"
                      onClick={() => void applyEarlyWarningAction(item)}
                      className="mt-1 rounded border border-rose-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      {l({ en: "Run suggested action", es: "Ejecutar acción sugerida", hi: "सुझाया गया कार्य चलाएँ", ar: "تنفيذ الإجراء المقترح", pt: "Executar ação sugerida", pl: "Uruchom sugerowane działanie", ht: "Lanse aksyon sijere", bn: "প্রস্তাবিত অ্যাকশন চালান", ur: "تجویز کردہ کارروائی چلائیں", zh: "执行建议操作", ko: "권장 조치 실행" })}
                    </button>
                  </li>
                ))}
                {!displayedWarnings.length ? <li className="text-xs text-rose-800">{l({ en: "No early warnings right now.", es: "No hay alertas tempranas ahora.", hi: "अभी कोई प्रारंभिक चेतावनी नहीं।", ar: "لا توجد إنذارات مبكرة الآن.", pt: "Sem alertas antecipados agora.", pl: "Brak wczesnych ostrzeżeń teraz.", ht: "Pa gen avètisman bonè kounye a.", bn: "এখন কোনো আর্লি ওয়ার্নিং নেই।", ur: "اس وقت کوئی ابتدائی انتباہ نہیں۔", zh: "当前没有预警。", ko: "현재 조기 경고가 없습니다." })}</li> : null}
              </ul>
            </div>
          )}

          {features.recipient360 && showLane("recipient_360") && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">{tr.recipient360}</h2>
              {!selectedRecipient ? (
                <p className="mt-3 text-sm text-slate-600">{l({ en: "Select a recipient from the exception inbox.", es: "Selecciona un beneficiario desde la bandeja de excepciones.", hi: "एक्सेप्शन इनबॉक्स से लाभार्थी चुनें।", ar: "اختر مستفيدًا من صندوق الاستثناءات.", pt: "Selecione um beneficiário na caixa de exceções.", pl: "Wybierz odbiorcę ze skrzynki wyjątków.", ht: "Chwazi benefisyè nan bwat eksepsyon an.", bn: "এক্সসেপশন ইনবক্স থেকে একজন গ্রাহক নির্বাচন করুন।", ur: "استثنا ان باکس سے مستفید منتخب کریں۔", zh: "请从异常队列中选择受助人。", ko: "예외 수신함에서 수혜자를 선택하세요." })}</p>
              ) : (
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{selectedRecipient.name}</p>
                    <p className="text-xs text-slate-600">
                      {selectedRecipient.phone} · {selectedRecipient.language.toUpperCase()}
                    </p>
                  </div>

                  {detail ? (
                    <div className="rounded-lg bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${statusBadgeClass(detail.month_progress.status)}`}>
                          {statusLabel(detail.month_progress.status, locale)}
                        </span>
                        <span className="text-xs text-slate-600">
                          {detail.month_progress.verified_hours}/80 {l({ en: "verified", es: "verificadas", hi: "सत्यापित", ar: "مؤكدة", pt: "verificadas", pl: "zweryfikowane", ht: "verifye", bn: "যাচাইকৃত", ur: "تصدیق شدہ", zh: "已核验", ko: "승인" })}
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full rounded-full bg-slate-200">
                        <div
                          className={`${progressBarClass(detail.month_progress.status)} h-full rounded-full`}
                          style={{ width: `${Math.min(100, Math.round((detail.month_progress.verified_hours / 80) * 100))}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-slate-600">
                        {detail.month_progress.remaining}h {l({ en: "left", es: "restantes", hi: "बाकी", ar: "متبقي", pt: "restantes", pl: "pozostało", ht: "ki rete", bn: "বাকি", ur: "باقی", zh: "剩余", ko: "남음" })} · {detail.month_progress.hours_per_day_needed}h/{l({ en: "day needed", es: "día requerido", hi: "दिन आवश्यक", ar: "مطلوب يوميًا", pt: "dia necessário", pl: "dzień potrzebny", ht: "jou nesesè", bn: "দিনে প্রয়োজন", ur: "دن درکار", zh: "每天需要", ko: "일 필요" })} ·{" "}
                        {detail.month_progress.days_left} {l({ en: "days left", es: "días restantes", hi: "दिन शेष", ar: "أيام متبقية", pt: "dias restantes", pl: "dni pozostało", ht: "jou ki rete", bn: "দিন বাকি", ur: "دن باقی", zh: "天剩余", ko: "일 남음" })}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600">{l({ en: "Loading recipient details...", es: "Cargando detalles del beneficiario...", hi: "लाभार्थी विवरण लोड हो रहे हैं...", ar: "جارٍ تحميل تفاصيل المستفيد...", pt: "Carregando detalhes do beneficiário...", pl: "Ładowanie szczegółów odbiorcy...", ht: "Ap chaje detay benefisyè a...", bn: "গ্রাহকের বিবরণ লোড হচ্ছে...", ur: "مستفید کی تفصیلات لوڈ ہو رہی ہیں...", zh: "正在加载受助人详情...", ko: "수혜자 세부 정보 로딩 중..." })}</p>
                  )}

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tr.logHours}</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <select
                        value={hoursOrgId}
                        onChange={(event) => setHoursOrgId(event.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        {orgs.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={hoursDate}
                        onChange={(event) => setHoursDate(event.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={hoursValue}
                        onChange={(event) => setHoursValue(event.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        placeholder={l({ en: "Hours", es: "Horas", hi: "घंटे", ar: "الساعات", pt: "Horas", pl: "Godziny", ht: "Èdtan", bn: "ঘণ্টা", ur: "گھنٹے", zh: "工时", ko: "시간" })}
                      />
                      <button
                        type="button"
                        onClick={() => void logHoursForSelectedRecipient()}
                        className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                      >
                        {l({ en: "Save Hours", es: "Guardar Horas", hi: "घंटे सहेजें", ar: "حفظ الساعات", pt: "Salvar horas", pl: "Zapisz godziny", ht: "Sove èdtan", bn: "ঘণ্টা সেভ করুন", ur: "گھنٹے محفوظ کریں", zh: "保存工时", ko: "시간 저장" })}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{tr.addNote}</p>
                    <textarea
                      value={noteInput}
                      onChange={(event) => setNoteInput(event.target.value)}
                      placeholder={l({ en: "Call summary, barrier, good-cause context...", es: "Resumen de llamada, barrera, contexto de causa justificada...", hi: "कॉल सारांश, बाधा, गुड-कॉज़ संदर्भ...", ar: "ملخص المكالمة، العائق، وسياق السبب المقبول...", pt: "Resumo da ligação, barreira e contexto de justa causa...", pl: "Podsumowanie rozmowy, bariera, kontekst dobrej przyczyny...", ht: "Rezime apèl, baryè, kontèks bon koz...", bn: "কল সারাংশ, বাধা, গুড-কজ প্রেক্ষিত...", ur: "کال خلاصہ، رکاوٹ، گڈ کاز پس منظر...", zh: "通话摘要、障碍和正当理由背景...", ko: "통화 요약, 장벽, 정당 사유 맥락..." })}
                      className="mt-2 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => void addRecipientNote()}
                      className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {l({ en: "Save Note", es: "Guardar Nota", hi: "नोट सहेजें", ar: "حفظ الملاحظة", pt: "Salvar nota", pl: "Zapisz notatkę", ht: "Sove nòt", bn: "নোট সেভ করুন", ur: "نوٹ محفوظ کریں", zh: "保存备注", ko: "메모 저장" })}
                    </button>
                  </div>

                  {features.noSubmissionTriageLane && (
                    <details className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-amber-900">
                        {l({ en: "Why No Submission? Triage", es: "¿Por qué no hay envío? Triaje", hi: "सबमिशन क्यों नहीं? ट्रायाज", ar: "لماذا لا يوجد إرسال؟ فرز", pt: "Por que não houve envio? Triagem", pl: "Dlaczego brak zgłoszenia? Triage", ht: "Poukisa pa gen soumèt? Triaj", bn: "কেন সাবমিশন নেই? ট্রায়াজ", ur: "جمع کیوں نہیں؟ ٹرائیج", zh: "为何未提交？分诊", ko: "왜 미제출? 분류" })}
                      </summary>
                      <p className="mt-2 text-[11px] text-amber-800">
                        {l({ en: "No submission received. Select possible reasons and log intervention.", es: "No se recibió envío. Selecciona posibles razones y registra la intervención.", hi: "कोई सबमिशन नहीं मिला। संभावित कारण चुनें और हस्तक्षेप लॉग करें।", ar: "لم يتم استلام إرسال. حدد الأسباب المحتملة وسجل التدخل.", pt: "Nenhum envio recebido. Selecione possíveis motivos e registre a intervenção.", pl: "Brak zgłoszenia. Wybierz możliwe powody i zapisz interwencję.", ht: "Pa gen soumèt. Chwazi rezon posib yo epi anrejistre entèvansyon an.", bn: "কোনও সাবমিশন পাওয়া যায়নি। সম্ভাব্য কারণ বাছাই করে ইন্টারভেনশন লগ করুন।", ur: "کوئی جمع کرانا موصول نہیں ہوا۔ ممکنہ وجوہات منتخب کریں اور مداخلت لاگ کریں۔", zh: "未收到提交。请选择可能原因并记录干预。", ko: "제출이 없습니다. 가능한 원인을 선택하고 개입을 기록하세요." })}
                      </p>
                      <div className="mt-2 grid gap-1 sm:grid-cols-2">
                        {(Object.keys(noSubmissionReasonLabels) as NoSubmissionReasonKey[]).map((key) => (
                          <label key={key} className="inline-flex items-center gap-2 rounded bg-white px-2 py-1 text-xs text-amber-900">
                            <input
                              type="checkbox"
                              checked={noSubmissionReasons[key]}
                              onChange={(event) => toggleNoSubmissionReason(key, event.target.checked)}
                            />
                            {noSubmissionReasonLabels[key]}
                          </label>
                        ))}
                      </div>
                      <textarea
                        value={noSubmissionOther}
                        onChange={(event) => setNoSubmissionOther(event.target.value)}
                        className="mt-2 min-h-14 w-full rounded-lg border border-amber-300 px-2 py-1.5 text-xs"
                        placeholder={l({ en: "Other details", es: "Otros detalles", hi: "अन्य विवरण", ar: "تفاصيل أخرى", pt: "Outros detalhes", pl: "Inne szczegóły", ht: "Lòt detay", bn: "অন্যান্য বিবরণ", ur: "دیگر تفصیلات", zh: "其他细节", ko: "기타 세부사항" })}
                      />
                      <button
                        type="button"
                        onClick={() => void saveNoSubmissionTriage()}
                        className="mt-2 rounded-lg border border-amber-300 px-2 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        {l({ en: "Save Triage + Suggested Intervention", es: "Guardar triaje + intervención sugerida", hi: "ट्रायाज + सुझाया हस्तक्षेप सहेजें", ar: "حفظ الفرز + التدخل المقترح", pt: "Salvar triagem + intervenção sugerida", pl: "Zapisz triage + sugerowaną interwencję", ht: "Sove triaj + entèvansyon sijere", bn: "ট্রায়াজ + প্রস্তাবিত ইন্টারভেনশন সেভ", ur: "ٹرائیج + تجویز کردہ مداخلت محفوظ کریں", zh: "保存分诊+建议干预", ko: "분류+권장 개입 저장" })}
                      </button>
                    </details>
                  )}

                  {features.goodCauseDecisionLane && (
                    <details className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-emerald-900">
                        {featureLabels.goodCauseDecisionLane}
                      </summary>
                      <p className="mt-2 text-[11px] text-emerald-800">
                        {l({ en: "Decision support with policy citation to protect caseworker audit trail.", es: "Apoyo de decisión con cita de política para proteger la trazabilidad del caso.", hi: "केसवर्कर ऑडिट ट्रेल सुरक्षित रखने के लिए नीति-संदर्भ सहित निर्णय सहायता।", ar: "دعم قرار مع الاستشهاد بالسياسة لحماية أثر التدقيق.", pt: "Suporte de decisão com citação de política para trilha de auditoria.", pl: "Wsparcie decyzji z cytatem polityki dla ścieżki audytu.", ht: "Sipò desizyon ak referans politik pou pwoteje tras odit la.", bn: "কেসওয়ার্কার অডিট ট্রেইল রক্ষায় পলিসি সাইটেশনসহ সিদ্ধান্ত সহায়তা।", ur: "آڈٹ ٹریل کے تحفظ کے لیے پالیسی حوالہ کے ساتھ فیصلہ معاونت۔", zh: "带政策依据的决策支持，保护审计追踪。", ko: "감사 추적 보호를 위한 정책 근거 기반 의사결정 지원." })}
                      </p>
                      <textarea
                        value={goodCauseClaimText}
                        onChange={(event) => setGoodCauseClaimText(event.target.value)}
                        className="mt-2 min-h-14 w-full rounded-lg border border-emerald-300 px-2 py-1.5 text-xs"
                        placeholder={l({ en: "Claimed reason from client", es: "Razón declarada por el cliente", hi: "क्लाइंट द्वारा बताई गई वजह", ar: "السبب الذي ذكره العميل", pt: "Motivo informado pelo cliente", pl: "Powód zgłoszony przez klienta", ht: "Rezon kliyan an deklare", bn: "ক্লায়েন্টের দাবি করা কারণ", ur: "کلائنٹ کی بتائی وجہ", zh: "客户申报原因", ko: "클라이언트 주장 사유" })}
                      />
                      <label className="mt-2 inline-flex items-center gap-2 text-xs text-emerald-900">
                        <input
                          type="checkbox"
                          checked={goodCauseDocsSubmitted}
                          onChange={(event) => setGoodCauseDocsSubmitted(event.target.checked)}
                        />
                        {l({ en: "Supporting documentation submitted", es: "Documentación de respaldo enviada", hi: "समर्थन दस्तावेज़ जमा", ar: "تم تقديم المستندات الداعمة", pt: "Documentação de apoio enviada", pl: "Przesłano dokumenty potwierdzające", ht: "Dokiman sipò soumèt", bn: "সহায়ক ডকুমেন্ট জমা হয়েছে", ur: "معاون دستاویزات جمع", zh: "已提交支持材料", ko: "증빙 서류 제출됨" })}
                      </label>
                      <div className="mt-2 rounded bg-white px-2 py-2 text-xs text-emerald-900">
                        <p className="font-semibold">
                          {l({ en: "Recommended decision", es: "Decisión recomendada", hi: "सुझाया निर्णय", ar: "القرار المقترح", pt: "Decisão recomendada", pl: "Zalecana decyzja", ht: "Desizyon rekòmande", bn: "প্রস্তাবিত সিদ্ধান্ত", ur: "تجویز کردہ فیصلہ", zh: "建议决定", ko: "권장 결정" })}: {evaluateGoodCauseRecommendation().decision}
                        </p>
                        <p>{evaluateGoodCauseRecommendation().rationale}</p>
                        <p className="text-[11px] text-emerald-700">
                          {l({ en: "Citation", es: "Cita", hi: "उद्धरण", ar: "الاستشهاد", pt: "Citação", pl: "Cytat", ht: "Sitasyon", bn: "উদ্ধৃতি", ur: "حوالہ", zh: "依据", ko: "근거" })}: {evaluateGoodCauseRecommendation().citation}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void saveGoodCauseDecision()}
                        className="mt-2 rounded-lg border border-emerald-300 px-2 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        {l({ en: "Save Decision + Citation", es: "Guardar decisión + cita", hi: "निर्णय + उद्धरण सहेजें", ar: "حفظ القرار + الاستشهاد", pt: "Salvar decisão + citação", pl: "Zapisz decyzję + cytat", ht: "Sove desizyon + sitasyon", bn: "সিদ্ধান্ত + উদ্ধৃতি সেভ", ur: "فیصلہ + حوالہ محفوظ کریں", zh: "保存决定+依据", ko: "결정+근거 저장" })}
                      </button>
                    </details>
                  )}

                  {features.exemptionReviewLane && (
                    <details className="rounded-lg border border-violet-200 bg-violet-50 p-3">
                      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-violet-900">
                        {featureLabels.exemptionReviewLane}
                      </summary>
                      <p className="mt-2 text-[11px] text-violet-800">
                        Checklist review with required documents and policy citation before final decision.
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <select
                          value={exemptionType}
                          onChange={(event) => setExemptionType(event.target.value as ExemptionTypeKey)}
                          className="rounded-lg border border-violet-300 px-2 py-1.5 text-xs"
                        >
                          {exemptionPolicies.map((policy) => (
                            <option key={policy.key} value={policy.key}>
                              {policy.label}
                            </option>
                          ))}
                        </select>
                        <label className="inline-flex items-center gap-2 rounded-lg border border-violet-300 bg-white px-2 py-1.5 text-xs text-violet-900">
                          <input
                            type="checkbox"
                            checked={exemptionDocsUploaded}
                            onChange={(event) => setExemptionDocsUploaded(event.target.checked)}
                          />
                          {l({ en: "Documentation uploaded", es: "Documentación cargada", hi: "दस्तावेज़ अपलोड", ar: "تم رفع المستندات", pt: "Documentação enviada", pl: "Dokumentacja przesłana", ht: "Dokiman telechaje", bn: "ডকুমেন্ট আপলোড", ur: "دستاویزات اپ لوڈ", zh: "已上传材料", ko: "서류 업로드 완료" })}
                        </label>
                      </div>
                      <textarea
                        value={exemptionClaimSummary}
                        onChange={(event) => setExemptionClaimSummary(event.target.value)}
                        className="mt-2 min-h-14 w-full rounded-lg border border-violet-300 px-2 py-1.5 text-xs"
                        placeholder="Claim summary from caseworker interview"
                      />
                      <div className="mt-2 rounded-lg border border-violet-200 bg-white p-2 text-xs text-violet-900">
                        <p className="font-semibold">{l({ en: "Required documentation", es: "Documentación requerida", hi: "आवश्यक दस्तावेज़", ar: "المستندات المطلوبة", pt: "Documentação necessária", pl: "Wymagana dokumentacja", ht: "Dokiman obligatwa", bn: "প্রয়োজনীয় ডকুমেন্ট", ur: "مطلوب دستاویزات", zh: "所需材料", ko: "필수 서류" })}</p>
                        <ul className="mt-1 space-y-1">
                          {selectedExemptionPolicy.requirements.map((req) => (
                            <li key={req.id}>
                              <label className="inline-flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={Boolean(exemptionDocChecklist[req.id])}
                                  onChange={(event) =>
                                    setExemptionDocChecklist((prev) => ({
                                      ...prev,
                                      [req.id]: event.target.checked
                                    }))
                                  }
                                />
                                <span>{req.label}</span>
                              </label>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-[11px] text-violet-700">{l({ en: "Citation", es: "Cita", hi: "उद्धरण", ar: "الاستشهاد", pt: "Citação", pl: "Cytat", ht: "Sitasyon", bn: "উদ্ধৃতি", ur: "حوالہ", zh: "依据", ko: "근거" })}: {selectedExemptionPolicy.citation}</p>
                        <p className="text-[11px] text-violet-700">{selectedExemptionPolicy.reviewNote}</p>
                      </div>
                      <input
                        value={exemptionDenialReason}
                        onChange={(event) => setExemptionDenialReason(event.target.value)}
                        className="mt-2 w-full rounded-lg border border-violet-300 px-2 py-1.5 text-xs"
                        placeholder={l({ en: "Denial reason to include in client notice", es: "Motivo de denegación para aviso al cliente", hi: "क्लाइंट नोटिस में शामिल अस्वीकृति कारण", ar: "سبب الرفض لإضافته في إشعار العميل", pt: "Motivo da negação para incluir no aviso", pl: "Powód odmowy do pisma dla klienta", ht: "Rezon refi pou mete nan avi kliyan an", bn: "ক্লায়েন্ট নোটিশে অন্তর্ভুক্ত বাতিলের কারণ", ur: "کلائنٹ نوٹس میں شامل کرنے کی وجہ", zh: "写入客户通知的拒绝原因", ko: "고객 통지에 포함할 거절 사유" })}
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void processExemptionDecision("approve")}
                          className="rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          {l({ en: "Approve", es: "Aprobar", hi: "स्वीकृत", ar: "موافقة", pt: "Aprovar", pl: "Zatwierdź", ht: "Apwouve", bn: "অনুমোদন", ur: "منظور", zh: "批准", ko: "승인" })}
                        </button>
                        <button
                          type="button"
                          onClick={() => void processExemptionDecision("request_docs")}
                          className="rounded-lg border border-amber-300 px-2 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          {l({ en: "Request Docs", es: "Solicitar documentos", hi: "दस्तावेज़ माँगें", ar: "طلب مستندات", pt: "Solicitar docs", pl: "Poproś o dokumenty", ht: "Mande dokiman", bn: "ডকস চাইুন", ur: "دستاویزات طلب کریں", zh: "补充材料", ko: "자료 요청" })}
                        </button>
                        <button
                          type="button"
                          onClick={() => void processExemptionDecision("deny")}
                          className="rounded-lg bg-rose-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          {l({ en: "Deny", es: "Denegar", hi: "अस्वीकार", ar: "رفض", pt: "Negar", pl: "Odrzuć", ht: "Refize", bn: "প্রত্যাখ্যান", ur: "رد", zh: "拒绝", ko: "거부" })}
                        </button>
                      </div>
                    </details>
                  )}

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{l({ en: "Recent activity", es: "Actividad reciente", hi: "हाल की गतिविधि", ar: "النشاط الأخير", pt: "Atividade recente", pl: "Ostatnia aktywność", ht: "Aktivite resan", bn: "সাম্প্রতিক কার্যকলাপ", ur: "حالیہ سرگرمی", zh: "近期活动", ko: "최근 활동" })}</p>
                    <ul className="mt-2 space-y-1">
                      {(hours?.data ?? []).slice(0, 4).map((row) => (
                        <li key={row.id} className="text-xs text-slate-700">
                          {row.date} · {row.org_name} · {row.hours}h · {row.status}
                        </li>
                      ))}
                        {!hours?.data?.length ? <li className="text-xs text-slate-500">{l({ en: "No logs yet.", es: "Aún no hay registros.", hi: "अभी कोई लॉग नहीं।", ar: "لا توجد سجلات بعد.", pt: "Sem registros ainda.", pl: "Brak wpisów.", ht: "Pa gen log ankò.", bn: "এখনও কোনো লগ নেই।", ur: "ابھی کوئی لاگ نہیں۔", zh: "暂无记录。", ko: "아직 로그가 없습니다." })}</li> : null}
                      </ul>
                    </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{l({ en: "History trend", es: "Tendencia histórica", hi: "इतिहास रुझान", ar: "اتجاه السجل", pt: "Tendência histórica", pl: "Trend historii", ht: "Tandans istwa", bn: "ইতিহাস প্রবণতা", ur: "تاریخی رجحان", zh: "历史趋势", ko: "이력 추세" })}</p>
                    <p className="mt-1 text-xs text-slate-600">{l({ en: "Trend", es: "Tendencia", hi: "रुझान", ar: "الاتجاه", pt: "Tendência", pl: "Trend", ht: "Tandans", bn: "প্রবণতা", ur: "رجحان", zh: "趋势", ko: "추세" })}: {history?.trend ?? "n/a"}</p>
                    <ul className="mt-2 space-y-1">
                      {(history?.months ?? []).slice(0, 3).map((month) => (
                        <li key={`${month.year}-${month.month}`} className="text-xs text-slate-700">
                          {month.month_name} {month.year}: {month.verified_hours} verified ({month.status})
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{l({ en: "Conversation log", es: "Registro de conversación", hi: "वार्तालाप लॉग", ar: "سجل المحادثة", pt: "Registro de conversa", pl: "Dziennik rozmów", ht: "Jounal konvèsasyon", bn: "কনভারসেশন লগ", ur: "گفتگو لاگ", zh: "会话记录", ko: "대화 기록" })}</p>
                    <ul className="mt-2 space-y-1">
                      {conversations.slice(-4).map((entry) => (
                        <li key={entry.id} className="text-xs text-slate-700">
                          <span className="font-semibold">{entry.role}</span>: {entry.message}
                        </li>
                      ))}
                      {!conversations.length ? <li className="text-xs text-slate-500">{l({ en: "No bot messages yet.", es: "Aún no hay mensajes del bot.", hi: "अभी तक कोई बॉट संदेश नहीं।", ar: "لا توجد رسائل بوت حتى الآن.", pt: "Ainda sem mensagens do bot.", pl: "Brak wiadomości bota.", ht: "Pa gen mesaj bot ankò.", bn: "এখনও বট মেসেজ নেই।", ur: "ابھی تک کوئی بوٹ پیغام نہیں۔", zh: "暂无机器人消息。", ko: "아직 봇 메시지가 없습니다." })}</li> : null}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{l({ en: "Latest notes", es: "Notas recientes", hi: "हाल की नोट्स", ar: "أحدث الملاحظات", pt: "Notas recentes", pl: "Najnowsze notatki", ht: "Dènye nòt", bn: "সাম্প্রতিক নোট", ur: "تازہ نوٹس", zh: "最新备注", ko: "최신 메모" })}</p>
                    <ul className="mt-2 space-y-1">
                      {notes.slice(0, 4).map((entry) => (
                        <li key={entry.id} className="text-xs text-slate-700">
                          {formatDateTime(entry.created_at, locale)} · {entry.note}
                        </li>
                      ))}
                      {!notes.length ? <li className="text-xs text-slate-500">{l({ en: "No notes yet.", es: "Aún no hay notas.", hi: "अभी कोई नोट नहीं।", ar: "لا توجد ملاحظات بعد.", pt: "Sem notas ainda.", pl: "Brak notatek.", ht: "Pa gen nòt ankò.", bn: "এখনও কোনো নোট নেই।", ur: "ابھی کوئی نوٹ نہیں۔", zh: "暂无备注。", ko: "아직 메모가 없습니다." })}</li> : null}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

        </aside>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  return (
    <AccessGate requiredRole="caseworker">
      <DashboardContent />
    </AccessGate>
  );
}
