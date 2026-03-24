import { Locale, RecipientStatus } from "@/lib/types";

const statusLabelsByLocale: Record<Locale, Record<RecipientStatus, string>> = {
  en: {
    compliant: "Compliant",
    on_track: "On Track",
    falling_behind: "Falling Behind",
    at_risk: "At Risk"
  },
  es: {
    compliant: "Cumple",
    on_track: "En camino",
    falling_behind: "Quedándose atrás",
    at_risk: "En riesgo"
  },
  hi: {
    compliant: "अनुपालन में",
    on_track: "पथ पर",
    falling_behind: "पीछे चल रहा",
    at_risk: "जोखिम में"
  },
  ar: {
    compliant: "ملتزم",
    on_track: "على المسار",
    falling_behind: "متأخر",
    at_risk: "معرّض للخطر"
  },
  pt: {
    compliant: "Em conformidade",
    on_track: "No caminho",
    falling_behind: "Atrasando",
    at_risk: "Em risco"
  },
  pl: {
    compliant: "Zgodny",
    on_track: "Na dobrej drodze",
    falling_behind: "Opóźniony",
    at_risk: "Zagrożony"
  },
  ht: {
    compliant: "Konfòm",
    on_track: "Sou bon chimen",
    falling_behind: "Ap rete dèyè",
    at_risk: "An risk"
  },
  bn: {
    compliant: "সম্মতিতে",
    on_track: "সঠিক পথে",
    falling_behind: "পিছিয়ে পড়ছে",
    at_risk: "ঝুঁকিতে"
  },
  ur: {
    compliant: "تعمیل میں",
    on_track: "درست رفتار پر",
    falling_behind: "پیچھے رہ رہا ہے",
    at_risk: "خطرے میں"
  },
  zh: {
    compliant: "合规",
    on_track: "进度正常",
    falling_behind: "进度落后",
    at_risk: "高风险"
  },
  ko: {
    compliant: "준수",
    on_track: "정상 진행",
    falling_behind: "진행 지연",
    at_risk: "위험"
  }
};

export const statusLabel = (status: RecipientStatus, locale: Locale = "en") =>
  statusLabelsByLocale[locale]?.[status] ?? statusLabelsByLocale.en[status];

export const statusBadgeClass = (status: RecipientStatus) => {
  if (status === "compliant") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "on_track") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (status === "falling_behind") {
    return "bg-orange-50 text-orange-700 border-orange-200";
  }
  return "bg-rose-50 text-rose-700 border-rose-200";
};

export const progressBarClass = (status: RecipientStatus) => {
  if (status === "compliant") {
    return "bg-emerald-500";
  }
  if (status === "on_track") {
    return "bg-sky-500";
  }
  if (status === "falling_behind") {
    return "bg-orange-500";
  }
  return "bg-rose-500";
};
