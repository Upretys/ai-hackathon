"use client";

import { AccessGate } from "@/components/access-gate";
import { useAuth, useLanguage } from "@/components/providers";
import { api } from "@/lib/api-client";
import { passaicDemoData } from "@/lib/passaic-demo-data";
import { progressBarClass, statusBadgeClass, statusLabel } from "@/lib/ui";
import { Locale, RecipientDetail, RecipientHoursPayload } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

const hourStatusClass = (status: "verified" | "pending" | "rejected") => {
  if (status === "verified") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "rejected") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
};

type MyHoursKey =
  | "loadingHours"
  | "couldNotLoadProfile"
  | "usingDemoProfile"
  | "loadFailed"
  | "title"
  | "intro"
  | "monthlyProgress"
  | "verifiedHours"
  | "remaining"
  | "dayNeeded"
  | "daysLeft"
  | "verified"
  | "pending"
  | "rejected"
  | "hourLog"
  | "noHourLogsYet"
  | "supervisor";

const MY_HOURS_TEXT: Record<Locale, Record<MyHoursKey, string>> = {
  en: {
    loadingHours: "Loading hours...",
    couldNotLoadProfile: "Could not load your profile.",
    usingDemoProfile: "Using demo profile while backend lookup failed.",
    loadFailed: "Load failed.",
    title: "My Hours",
    intro: "This page shows verified, pending, and rejected monthly logs.",
    monthlyProgress: "Monthly progress",
    verifiedHours: "verified hours",
    remaining: "remaining",
    dayNeeded: "day needed",
    daysLeft: "days left",
    verified: "Verified",
    pending: "Pending",
    rejected: "Rejected",
    hourLog: "Hour log",
    noHourLogsYet: "No hour logs yet.",
    supervisor: "Supervisor"
  },
  es: {
    loadingHours: "Cargando horas...",
    couldNotLoadProfile: "No se pudo cargar tu perfil.",
    usingDemoProfile: "Usando perfil de demostración mientras falla la consulta del backend.",
    loadFailed: "Error de carga.",
    title: "Mis Horas",
    intro: "Esta página muestra horas verificadas, pendientes y rechazadas.",
    monthlyProgress: "Progreso mensual",
    verifiedHours: "horas verificadas",
    remaining: "restantes",
    dayNeeded: "por día requerido",
    daysLeft: "días restantes",
    verified: "Verificadas",
    pending: "Pendientes",
    rejected: "Rechazadas",
    hourLog: "Registro de horas",
    noHourLogsYet: "Aún no hay registros.",
    supervisor: "Supervisor"
  },
  hi: {
    loadingHours: "घंटे लोड हो रहे हैं...",
    couldNotLoadProfile: "आपकी प्रोफ़ाइल लोड नहीं हो सकी।",
    usingDemoProfile: "बैकएंड विफल होने पर डेमो प्रोफ़ाइल उपयोग की जा रही है।",
    loadFailed: "लोड विफल।",
    title: "मेरे घंटे",
    intro: "यह पेज सत्यापित, लंबित और अस्वीकृत मासिक लॉग दिखाता है।",
    monthlyProgress: "मासिक प्रगति",
    verifiedHours: "सत्यापित घंटे",
    remaining: "शेष",
    dayNeeded: "प्रति दिन आवश्यक",
    daysLeft: "दिन बचे",
    verified: "सत्यापित",
    pending: "लंबित",
    rejected: "अस्वीकृत",
    hourLog: "घंटों का लॉग",
    noHourLogsYet: "अभी कोई लॉग नहीं है।",
    supervisor: "पर्यवेक्षक"
  },
  ar: {
    loadingHours: "جارٍ تحميل الساعات...",
    couldNotLoadProfile: "تعذر تحميل ملفك الشخصي.",
    usingDemoProfile: "يتم استخدام الملف التجريبي بسبب فشل الاتصال بالخادم.",
    loadFailed: "فشل التحميل.",
    title: "ساعاتي",
    intro: "تعرض هذه الصفحة السجلات الشهرية المؤكدة والمعلقة والمرفوضة.",
    monthlyProgress: "التقدم الشهري",
    verifiedHours: "ساعات مؤكدة",
    remaining: "متبقي",
    dayNeeded: "مطلوب يوميًا",
    daysLeft: "أيام متبقية",
    verified: "مؤكدة",
    pending: "معلقة",
    rejected: "مرفوضة",
    hourLog: "سجل الساعات",
    noHourLogsYet: "لا توجد سجلات بعد.",
    supervisor: "المشرف"
  },
  pt: {
    loadingHours: "Carregando horas...",
    couldNotLoadProfile: "Não foi possível carregar seu perfil.",
    usingDemoProfile: "Usando perfil de demonstração enquanto a API falha.",
    loadFailed: "Falha ao carregar.",
    title: "Minhas Horas",
    intro: "Esta página mostra registros mensais verificados, pendentes e rejeitados.",
    monthlyProgress: "Progresso mensal",
    verifiedHours: "horas verificadas",
    remaining: "restantes",
    dayNeeded: "por dia necessário",
    daysLeft: "dias restantes",
    verified: "Verificadas",
    pending: "Pendentes",
    rejected: "Rejeitadas",
    hourLog: "Registro de horas",
    noHourLogsYet: "Ainda não há registros.",
    supervisor: "Supervisor"
  },
  pl: {
    loadingHours: "Ładowanie godzin...",
    couldNotLoadProfile: "Nie udało się załadować profilu.",
    usingDemoProfile: "Używany jest profil demo, bo API jest niedostępne.",
    loadFailed: "Błąd ładowania.",
    title: "Moje Godziny",
    intro: "Ta strona pokazuje zweryfikowane, oczekujące i odrzucone wpisy miesięczne.",
    monthlyProgress: "Postęp miesięczny",
    verifiedHours: "zweryfikowane godziny",
    remaining: "pozostało",
    dayNeeded: "na dzień",
    daysLeft: "dni pozostało",
    verified: "Zweryfikowane",
    pending: "Oczekujące",
    rejected: "Odrzucone",
    hourLog: "Dziennik godzin",
    noHourLogsYet: "Brak wpisów.",
    supervisor: "Przełożony"
  },
  ht: {
    loadingHours: "Ap chaje èdtan yo...",
    couldNotLoadProfile: "Nou pa t ka chaje pwofil ou.",
    usingDemoProfile: "N ap itilize pwofil demo pandan API a pa disponib.",
    loadFailed: "Chajman echwe.",
    title: "Èdtan Mwen",
    intro: "Paj sa a montre antre mansyèl verifye, an atant, ak rejte.",
    monthlyProgress: "Pwogrè mansyèl",
    verifiedHours: "èdtan verifye",
    remaining: "ki rete",
    dayNeeded: "pa jou nesesè",
    daysLeft: "jou ki rete",
    verified: "Verifye",
    pending: "An atant",
    rejected: "Rejte",
    hourLog: "Jounal èdtan",
    noHourLogsYet: "Pa gen antre ankò.",
    supervisor: "Sipèvizè"
  },
  bn: {
    loadingHours: "ঘণ্টা লোড হচ্ছে...",
    couldNotLoadProfile: "আপনার প্রোফাইল লোড করা যায়নি।",
    usingDemoProfile: "ব্যাকএন্ড ব্যর্থ হওয়ায় ডেমো প্রোফাইল ব্যবহার হচ্ছে।",
    loadFailed: "লোড ব্যর্থ হয়েছে।",
    title: "আমার ঘণ্টা",
    intro: "এই পেজে যাচাইকৃত, অপেক্ষমাণ এবং বাতিল মাসিক লগ দেখায়।",
    monthlyProgress: "মাসিক অগ্রগতি",
    verifiedHours: "যাচাইকৃত ঘণ্টা",
    remaining: "বাকি",
    dayNeeded: "প্রতিদিন প্রয়োজন",
    daysLeft: "দিন বাকি",
    verified: "যাচাইকৃত",
    pending: "অপেক্ষমাণ",
    rejected: "বাতিল",
    hourLog: "ঘণ্টা লগ",
    noHourLogsYet: "এখনও কোনো লগ নেই।",
    supervisor: "সুপারভাইজার"
  },
  ur: {
    loadingHours: "گھنٹے لوڈ ہو رہے ہیں...",
    couldNotLoadProfile: "آپ کا پروفائل لوڈ نہیں ہو سکا۔",
    usingDemoProfile: "بیک اینڈ ناکام ہونے پر ڈیمو پروفائل استعمال ہو رہی ہے۔",
    loadFailed: "لوڈ ناکام۔",
    title: "میرے گھنٹے",
    intro: "یہ صفحہ تصدیق شدہ، زیر التوا، اور مسترد ماہانہ لاگز دکھاتا ہے۔",
    monthlyProgress: "ماہانہ پیش رفت",
    verifiedHours: "تصدیق شدہ گھنٹے",
    remaining: "باقی",
    dayNeeded: "روزانہ درکار",
    daysLeft: "دن باقی",
    verified: "تصدیق شدہ",
    pending: "زیر التوا",
    rejected: "مسترد",
    hourLog: "گھنٹوں کا لاگ",
    noHourLogsYet: "ابھی کوئی لاگ نہیں۔",
    supervisor: "سپروائزر"
  },
  zh: {
    loadingHours: "正在加载工时...",
    couldNotLoadProfile: "无法加载您的档案。",
    usingDemoProfile: "后端不可用，正在使用演示档案。",
    loadFailed: "加载失败。",
    title: "我的工时",
    intro: "此页面显示每月已验证、待处理和被拒绝的记录。",
    monthlyProgress: "月度进度",
    verifiedHours: "已验证工时",
    remaining: "剩余",
    dayNeeded: "每天需要",
    daysLeft: "剩余天数",
    verified: "已验证",
    pending: "待处理",
    rejected: "已拒绝",
    hourLog: "工时记录",
    noHourLogsYet: "暂无记录。",
    supervisor: "主管"
  },
  ko: {
    loadingHours: "시간을 불러오는 중...",
    couldNotLoadProfile: "프로필을 불러오지 못했습니다.",
    usingDemoProfile: "백엔드 조회 실패로 데모 프로필을 사용합니다.",
    loadFailed: "불러오기 실패.",
    title: "내 시간",
    intro: "이 페이지는 월별 승인, 보류, 거절 로그를 보여줍니다.",
    monthlyProgress: "월간 진행",
    verifiedHours: "승인된 시간",
    remaining: "남음",
    dayNeeded: "일 필요 시간",
    daysLeft: "남은 일수",
    verified: "승인",
    pending: "보류",
    rejected: "거절",
    hourLog: "시간 로그",
    noHourLogsYet: "아직 로그가 없습니다.",
    supervisor: "감독자"
  }
};

function MyHoursContent() {
  const { session } = useAuth();
  const { locale } = useLanguage();
  const tr = MY_HOURS_TEXT[locale] ?? MY_HOURS_TEXT.en;
  const hourStatusLabel = (status: "verified" | "pending" | "rejected") => {
    if (status === "verified") {
      return tr.verified;
    }
    if (status === "pending") {
      return tr.pending;
    }
    return tr.rejected;
  };

  const [loading, setLoading] = useState(true);
  const [healthError, setHealthError] = useState("");
  const [demoMode, setDemoMode] = useState(false);
  const [detail, setDetail] = useState<RecipientDetail | null>(null);
  const [hoursPayload, setHoursPayload] = useState<RecipientHoursPayload | null>(null);

  const normalizePhone = (value: string) => value.replace(/[^\d]/g, "");

  useEffect(() => {
    if (!session?.id) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    Promise.all([api.assertHealthy(), api.getRecipient(session.id), api.getRecipientHours(session.id)])
      .then(([, detailPayload, hours]) => {
        if (!active) {
          return;
        }
        setHealthError("");
        setDemoMode(false);
        setDetail(detailPayload);
        setHoursPayload(hours);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setHealthError(error instanceof Error ? error.message : "Could not load data.");
        setDemoMode(true);

        const byId = passaicDemoData.getRecipientDetail(session.id);
        const byPhone = session.emailOrPhone
          ? passaicDemoData.recipients.find(
              (entry) =>
                normalizePhone(entry.phone) === normalizePhone(session.emailOrPhone || "")
            )
          : null;
        const fallbackId = byId?.id ?? byPhone?.id ?? passaicDemoData.recipients[0]?.id ?? "";

        if (fallbackId) {
          setDetail(passaicDemoData.getRecipientDetail(fallbackId));
          setHoursPayload(passaicDemoData.getRecipientHours(fallbackId));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [session?.id]);

  const totals = useMemo(() => {
    const logs = hoursPayload?.data ?? [];
    return {
      verified: logs.filter((log) => log.status === "verified").reduce((sum, log) => sum + log.hours, 0),
      pending: logs.filter((log) => log.status === "pending").reduce((sum, log) => sum + log.hours, 0),
      rejected: logs.filter((log) => log.status === "rejected").reduce((sum, log) => sum + log.hours, 0)
    };
  }, [hoursPayload]);

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">{tr.loadingHours}</div>;
  }

  if (!detail || !hoursPayload) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {tr.couldNotLoadProfile}
      </div>
    );
  }

  const progress = detail.month_progress;
  const pct = Math.min(100, Math.round((progress.verified_hours / 80) * 100));

  return (
    <section className="space-y-4">
      {healthError && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            demoMode
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <p className="font-semibold">
            {demoMode
              ? tr.usingDemoProfile
              : tr.loadFailed}
          </p>
          <p className="mt-1">{healthError}</p>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{tr.title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {detail.name} · {tr.intro}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-lg font-semibold text-slate-900">{tr.monthlyProgress}</p>
            <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${statusBadgeClass(progress.status)}`}>
              {statusLabel(progress.status, locale)}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-700">
            {progress.verified_hours}/80 {tr.verifiedHours}
          </p>
          <div className="mt-2 h-3 w-full rounded-full bg-slate-100">
            <div className={`${progressBarClass(progress.status)} h-full rounded-full`} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {progress.remaining}h {tr.remaining} • {progress.hours_per_day_needed}h {tr.dayNeeded} • {progress.days_left} {tr.daysLeft}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          <p>
            {tr.verified}: <span className="font-semibold">{totals.verified}</span>
          </p>
          <p className="mt-1">
            {tr.pending}: <span className="font-semibold">{totals.pending}</span>
          </p>
          <p className="mt-1">
            {tr.rejected}: <span className="font-semibold">{totals.rejected}</span>
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">{tr.hourLog}</h2>
        {hoursPayload.data.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">{tr.noHourLogsYet}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {hoursPayload.data.map((log) => (
              <li key={log.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{log.org_name}</p>
                  <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${hourStatusClass(log.status)}`}>
                    {hourStatusLabel(log.status)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {log.date} • {log.hours}h • {log.supervisor_name || tr.supervisor}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function MyHoursPage() {
  return (
    <AccessGate requiredRole="recipient">
      <MyHoursContent />
    </AccessGate>
  );
}
