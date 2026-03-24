"use client";

import { useAuth, useLanguage } from "@/components/providers";
import { api } from "@/lib/api-client";
import { createSeedDetail, passaicSeedOpportunities } from "@/lib/passaic-seed";
import { Locale, OpportunityDetail, OpportunityListItem, OpportunityType, ShiftListItem } from "@/lib/types";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type LocationState = "idle" | "ready" | "blocked" | "error";
type GeocodeState = "idle" | "running" | "ready" | "error";
type ViewMode = "opportunities" | "shifts";

const PAGE_SIZE = 20;
const GEO_CACHE_KEY = "passaic_nominatim_geocode_cache_v1";
const distanceOptions = [5, 10, 25, 50, 100];
const supportedUiLanguageCodes = ["en", "es", "hi", "ar", "pt", "pl", "ht", "bn", "ur", "zh", "ko"];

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

const languageLabels: Record<string, string> = {
  en: "🇺🇸 English",
  es: "🇪🇸 Español",
  hi: "🇮🇳 हिन्दी",
  ar: "🇸🇦 العربية",
  pt: "🇧🇷 Português",
  pl: "🇵🇱 Polski",
  ht: "🇭🇹 Kreyòl Ayisyen",
  bn: "🇧🇩 বাংলা",
  ur: "🇵🇰 اردو",
  zh: "🇨🇳 中文",
  ko: "🇰🇷 한국어"
};

type OppKey =
  | "title"
  | "subtitle"
  | "demoBanner"
  | "modeOpportunities"
  | "modeShifts"
  | "clear"
  | "allTypes"
  | "paid"
  | "volunteer"
  | "training"
  | "allLanguages"
  | "anyDay"
  | "searchPlaceholder"
  | "openSlotsOnly"
  | "busOnly"
  | "enableLocation"
  | "useZip"
  | "sortedByDistance"
  | "geocoding"
  | "locationBlocked"
  | "locationError"
  | "expand"
  | "collapse"
  | "languagesSpoken"
  | "supervisor"
  | "busRoute"
  | "noBusRoute"
  | "open"
  | "showing"
  | "of"
  | "opportunitiesWord"
  | "loadMore"
  | "opportunityDetail"
  | "loadingDetail"
  | "selectOpportunity"
  | "type"
  | "requirements"
  | "availability"
  | "none"
  | "shiftsLabel"
  | "noShifts"
  | "loadingOpportunities"
  | "withinMiles"
  | "milesAway"
  | "viewDetails"
  | "trackMyHours"
  | "loginTrackHours"
  | "totalSlots"
  | "addressUnavailable";

const OPP_TEXT: Record<Locale, Record<OppKey, string>> = {
  en: {
    title: "Opportunity Browser",
    subtitle: "Find approved paid, volunteer, and training opportunities in Passaic County.",
    demoBanner: "API unavailable. Showing Passaic seeded data.",
    modeOpportunities: "Opportunities",
    modeShifts: "Open Shifts",
    clear: "Clear filters",
    allTypes: "All types",
    paid: "Paid",
    volunteer: "Volunteer",
    training: "Training",
    allLanguages: "All languages",
    anyDay: "Any day",
    searchPlaceholder: "Search org or address",
    openSlotsOnly: "Open spots only",
    busOnly: "Bus-accessible only",
    enableLocation: "Use my GPS",
    useZip: "Use ZIP",
    sortedByDistance: "Sorted by distance ✓",
    geocoding: "Resolving addresses...",
    locationBlocked: "Location blocked",
    locationError: "Location unavailable / bad ZIP",
    expand: "Expand",
    collapse: "Collapse",
    languagesSpoken: "Languages",
    supervisor: "Supervisor",
    busRoute: "Bus route",
    noBusRoute: "No bus route listed",
    open: "open",
    showing: "showing",
    of: "of",
    opportunitiesWord: "opportunities",
    loadMore: "Load more",
    opportunityDetail: "Opportunity detail",
    loadingDetail: "Loading detail...",
    selectOpportunity: "Select an opportunity to view shifts and requirements.",
    type: "Type",
    requirements: "Requirements",
    availability: "Availability",
    none: "None",
    shiftsLabel: "shifts",
    noShifts: "No shifts match these filters.",
    loadingOpportunities: "Loading opportunities...",
    withinMiles: "within",
    milesAway: "miles away",
    viewDetails: "View details",
    trackMyHours: "Track My Hours",
    loginTrackHours: "Login to Track Hours",
    totalSlots: "total slots",
    addressUnavailable: "Address unavailable"
  },
  es: {
    title: "Buscador de Oportunidades",
    subtitle: "Encuentra oportunidades aprobadas de trabajo, voluntariado y capacitación en Passaic.",
    demoBanner: "API no disponible. Mostrando datos semilla de Passaic.",
    modeOpportunities: "Oportunidades",
    modeShifts: "Turnos Abiertos",
    clear: "Limpiar filtros",
    allTypes: "Todos los tipos",
    paid: "Pagado",
    volunteer: "Voluntariado",
    training: "Capacitación",
    allLanguages: "Todos los idiomas",
    anyDay: "Cualquier día",
    searchPlaceholder: "Buscar organización o dirección",
    openSlotsOnly: "Solo cupos abiertos",
    busOnly: "Solo accesible en bus",
    enableLocation: "Usar mi GPS",
    useZip: "Usar ZIP",
    sortedByDistance: "Ordenado por distancia ✓",
    geocoding: "Resolviendo direcciones...",
    locationBlocked: "Ubicación bloqueada",
    locationError: "Ubicación no disponible / ZIP inválido",
    expand: "Expandir",
    collapse: "Ocultar",
    languagesSpoken: "Idiomas",
    supervisor: "Supervisor",
    busRoute: "Ruta de bus",
    noBusRoute: "Sin ruta de bus registrada",
    open: "abiertos",
    showing: "mostrando",
    of: "de",
    opportunitiesWord: "oportunidades",
    loadMore: "Cargar más",
    opportunityDetail: "Detalle de oportunidad",
    loadingDetail: "Cargando detalle...",
    selectOpportunity: "Selecciona una oportunidad para ver turnos y requisitos.",
    type: "Tipo",
    requirements: "Requisitos",
    availability: "Disponibilidad",
    none: "Ninguno",
    shiftsLabel: "turnos",
    noShifts: "No hay turnos para estos filtros.",
    loadingOpportunities: "Cargando oportunidades...",
    withinMiles: "dentro de",
    milesAway: "millas de distancia",
    viewDetails: "Ver detalles",
    trackMyHours: "Ver Mis Horas",
    loginTrackHours: "Inicia sesión para ver horas",
    totalSlots: "cupos totales",
    addressUnavailable: "Dirección no disponible"
  },
  hi: {
    title: "अवसर ब्राउज़र",
    subtitle: "Passaic County में स्वीकृत पेड, वॉलंटियर और ट्रेनिंग अवसर खोजें।",
    demoBanner: "API उपलब्ध नहीं है। Passaic seed डेटा दिखाया जा रहा है।",
    modeOpportunities: "अवसर",
    modeShifts: "खुले शिफ्ट",
    clear: "फ़िल्टर साफ़ करें",
    allTypes: "सभी प्रकार",
    paid: "पेड",
    volunteer: "स्वयंसेवा",
    training: "प्रशिक्षण",
    allLanguages: "सभी भाषाएं",
    anyDay: "कोई भी दिन",
    searchPlaceholder: "संस्था या पता खोजें",
    openSlotsOnly: "सिर्फ खुले स्लॉट",
    busOnly: "सिर्फ बस-एक्सेसिबल",
    enableLocation: "मेरा GPS उपयोग करें",
    useZip: "ZIP उपयोग करें",
    sortedByDistance: "दूरी के अनुसार क्रमबद्ध ✓",
    geocoding: "पते हल किए जा रहे हैं...",
    locationBlocked: "लोकेशन ब्लॉक है",
    locationError: "लोकेशन उपलब्ध नहीं / गलत ZIP",
    expand: "खोलें",
    collapse: "छिपाएं",
    languagesSpoken: "भाषाएं",
    supervisor: "सुपरवाइज़र",
    busRoute: "बस रूट",
    noBusRoute: "कोई बस रूट सूचीबद्ध नहीं",
    open: "खुले",
    showing: "दिखाए जा रहे हैं",
    of: "में से",
    opportunitiesWord: "अवसर",
    loadMore: "और लोड करें",
    opportunityDetail: "अवसर विवरण",
    loadingDetail: "विवरण लोड हो रहा है...",
    selectOpportunity: "शिफ्ट और आवश्यकताएं देखने के लिए एक अवसर चुनें।",
    type: "प्रकार",
    requirements: "आवश्यकताएं",
    availability: "उपलब्धता",
    none: "कोई नहीं",
    shiftsLabel: "शिफ्ट",
    noShifts: "इन फ़िल्टरों से कोई शिफ्ट नहीं मिला।",
    loadingOpportunities: "अवसर लोड हो रहे हैं...",
    withinMiles: "के भीतर",
    milesAway: "मील दूर",
    viewDetails: "विवरण देखें",
    trackMyHours: "मेरे घंटे देखें",
    loginTrackHours: "घंटे देखने के लिए लॉगिन करें",
    totalSlots: "कुल स्लॉट",
    addressUnavailable: "पता उपलब्ध नहीं"
  },
  ar: {
    title: "متصفح الفرص",
    subtitle: "ابحث عن فرص العمل والتطوع والتدريب المعتمدة في مقاطعة باسيك.",
    demoBanner: "واجهة API غير متاحة. يتم عرض بيانات Passaic التجريبية.",
    modeOpportunities: "الفرص",
    modeShifts: "الورديات المفتوحة",
    clear: "مسح الفلاتر",
    allTypes: "كل الأنواع",
    paid: "مدفوع",
    volunteer: "تطوعي",
    training: "تدريب",
    allLanguages: "كل اللغات",
    anyDay: "أي يوم",
    searchPlaceholder: "ابحث عن جهة أو عنوان",
    openSlotsOnly: "المقاعد المفتوحة فقط",
    busOnly: "يمكن الوصول بالحافلة فقط",
    enableLocation: "استخدم GPS الخاص بي",
    useZip: "استخدم ZIP",
    sortedByDistance: "مرتب حسب المسافة ✓",
    geocoding: "جاري تحديد المواقع...",
    locationBlocked: "تم حظر الموقع",
    locationError: "الموقع غير متاح / ZIP غير صحيح",
    expand: "توسيع",
    collapse: "طي",
    languagesSpoken: "اللغات",
    supervisor: "المشرف",
    busRoute: "مسار الحافلة",
    noBusRoute: "لا يوجد مسار حافلة مسجل",
    open: "متاح",
    showing: "عرض",
    of: "من",
    opportunitiesWord: "فرص",
    loadMore: "تحميل المزيد",
    opportunityDetail: "تفاصيل الفرصة",
    loadingDetail: "جاري تحميل التفاصيل...",
    selectOpportunity: "اختر فرصة لعرض الورديات والمتطلبات.",
    type: "النوع",
    requirements: "المتطلبات",
    availability: "التوفر",
    none: "لا يوجد",
    shiftsLabel: "ورديات",
    noShifts: "لا توجد ورديات تطابق هذه الفلاتر.",
    loadingOpportunities: "جاري تحميل الفرص...",
    withinMiles: "ضمن",
    milesAway: "ميل",
    viewDetails: "عرض التفاصيل",
    trackMyHours: "تتبع ساعاتي",
    loginTrackHours: "سجل الدخول لتتبع الساعات",
    totalSlots: "إجمالي المقاعد",
    addressUnavailable: "العنوان غير متاح"
  },
  pt: {
    title: "Navegador de Oportunidades",
    subtitle: "Encontre oportunidades aprovadas de trabalho, voluntariado e treinamento em Passaic County.",
    demoBanner: "API indisponível. Exibindo dados de demonstração de Passaic.",
    modeOpportunities: "Oportunidades",
    modeShifts: "Turnos Abertos",
    clear: "Limpar filtros",
    allTypes: "Todos os tipos",
    paid: "Pago",
    volunteer: "Voluntário",
    training: "Treinamento",
    allLanguages: "Todos os idiomas",
    anyDay: "Qualquer dia",
    searchPlaceholder: "Buscar organização ou endereço",
    openSlotsOnly: "Apenas vagas abertas",
    busOnly: "Apenas acessível por ônibus",
    enableLocation: "Usar meu GPS",
    useZip: "Usar ZIP",
    sortedByDistance: "Ordenado por distância ✓",
    geocoding: "Resolvendo endereços...",
    locationBlocked: "Localização bloqueada",
    locationError: "Localização indisponível / ZIP inválido",
    expand: "Expandir",
    collapse: "Recolher",
    languagesSpoken: "Idiomas",
    supervisor: "Supervisor",
    busRoute: "Rota de ônibus",
    noBusRoute: "Sem rota de ônibus informada",
    open: "abertas",
    showing: "mostrando",
    of: "de",
    opportunitiesWord: "oportunidades",
    loadMore: "Carregar mais",
    opportunityDetail: "Detalhes da oportunidade",
    loadingDetail: "Carregando detalhes...",
    selectOpportunity: "Selecione uma oportunidade para ver turnos e requisitos.",
    type: "Tipo",
    requirements: "Requisitos",
    availability: "Disponibilidade",
    none: "Nenhum",
    shiftsLabel: "turnos",
    noShifts: "Nenhum turno corresponde a estes filtros.",
    loadingOpportunities: "Carregando oportunidades...",
    withinMiles: "dentro de",
    milesAway: "milhas de distância",
    viewDetails: "Ver detalhes",
    trackMyHours: "Acompanhar minhas horas",
    loginTrackHours: "Entrar para acompanhar horas",
    totalSlots: "vagas totais",
    addressUnavailable: "Endereço indisponível"
  },
  pl: {
    title: "Przeglądarka Ofert",
    subtitle: "Znajdź zatwierdzone oferty pracy, wolontariatu i szkoleń w hrabstwie Passaic.",
    demoBanner: "API niedostępne. Wyświetlanie danych demonstracyjnych Passaic.",
    modeOpportunities: "Oferty",
    modeShifts: "Otwarte Zmiany",
    clear: "Wyczyść filtry",
    allTypes: "Wszystkie typy",
    paid: "Płatne",
    volunteer: "Wolontariat",
    training: "Szkolenie",
    allLanguages: "Wszystkie języki",
    anyDay: "Dowolny dzień",
    searchPlaceholder: "Szukaj organizacji lub adresu",
    openSlotsOnly: "Tylko wolne miejsca",
    busOnly: "Tylko z dojazdem autobusem",
    enableLocation: "Użyj mojego GPS",
    useZip: "Użyj ZIP",
    sortedByDistance: "Posortowano wg odległości ✓",
    geocoding: "Ustalanie adresów...",
    locationBlocked: "Lokalizacja zablokowana",
    locationError: "Lokalizacja niedostępna / błędny ZIP",
    expand: "Rozwiń",
    collapse: "Zwiń",
    languagesSpoken: "Języki",
    supervisor: "Opiekun",
    busRoute: "Trasa autobusu",
    noBusRoute: "Brak podanej trasy autobusu",
    open: "wolne",
    showing: "pokazano",
    of: "z",
    opportunitiesWord: "ofert",
    loadMore: "Pokaż więcej",
    opportunityDetail: "Szczegóły oferty",
    loadingDetail: "Ładowanie szczegółów...",
    selectOpportunity: "Wybierz ofertę, aby zobaczyć zmiany i wymagania.",
    type: "Typ",
    requirements: "Wymagania",
    availability: "Dostępność",
    none: "Brak",
    shiftsLabel: "zmian",
    noShifts: "Brak zmian pasujących do filtrów.",
    loadingOpportunities: "Ładowanie ofert...",
    withinMiles: "w promieniu",
    milesAway: "mil stąd",
    viewDetails: "Zobacz szczegóły",
    trackMyHours: "Śledź moje godziny",
    loginTrackHours: "Zaloguj, aby śledzić godziny",
    totalSlots: "łącznie miejsc",
    addressUnavailable: "Adres niedostępny"
  },
  ht: {
    title: "Navigatè Opòtinite",
    subtitle: "Jwenn opòtinite travay, volontarya, ak fòmasyon ki apwouve nan Passaic County.",
    demoBanner: "API pa disponib. N ap montre done demo Passaic yo.",
    modeOpportunities: "Opòtinite",
    modeShifts: "Orè Ouvè",
    clear: "Netwaye filtè",
    allTypes: "Tout kalite",
    paid: "Peye",
    volunteer: "Volontè",
    training: "Fòmasyon",
    allLanguages: "Tout lang",
    anyDay: "Nenpòt jou",
    searchPlaceholder: "Chèche òganizasyon oswa adrès",
    openSlotsOnly: "Sèlman plas ki ouvè",
    busOnly: "Sèlman aksesib pa bis",
    enableLocation: "Sèvi ak GPS mwen",
    useZip: "Sèvi ak ZIP",
    sortedByDistance: "Triye pa distans ✓",
    geocoding: "N ap rezoud adrès yo...",
    locationBlocked: "Lokalizasyon bloke",
    locationError: "Lokalizasyon pa disponib / ZIP pa bon",
    expand: "Louvri",
    collapse: "Fèmen",
    languagesSpoken: "Lang",
    supervisor: "Sipèvizè",
    busRoute: "Wout bis",
    noBusRoute: "Pa gen wout bis ki make",
    open: "ouvè",
    showing: "ap montre",
    of: "sou",
    opportunitiesWord: "opòtinite",
    loadMore: "Chaje plis",
    opportunityDetail: "Detay opòtinite",
    loadingDetail: "N ap chaje detay...",
    selectOpportunity: "Chwazi yon opòtinite pou wè orè ak kondisyon yo.",
    type: "Kalite",
    requirements: "Kondisyon",
    availability: "Disponibilite",
    none: "Okenn",
    shiftsLabel: "orè",
    noShifts: "Pa gen orè ki matche ak filtè sa yo.",
    loadingOpportunities: "N ap chaje opòtinite yo...",
    withinMiles: "nan",
    milesAway: "mil distans",
    viewDetails: "Wè detay",
    trackMyHours: "Swiv èdtan mwen",
    loginTrackHours: "Konekte pou swiv èdtan",
    totalSlots: "plas total",
    addressUnavailable: "Adrès pa disponib"
  },
  bn: {
    title: "সুযোগ ব্রাউজার",
    subtitle: "Passaic County-তে অনুমোদিত কাজ, স্বেচ্ছাসেবা এবং প্রশিক্ষণের সুযোগ খুঁজুন।",
    demoBanner: "API উপলব্ধ নয়। Passaic ডেমো ডেটা দেখানো হচ্ছে।",
    modeOpportunities: "সুযোগ",
    modeShifts: "খোলা শিফট",
    clear: "ফিল্টার মুছুন",
    allTypes: "সব ধরন",
    paid: "বেতনভিত্তিক",
    volunteer: "স্বেচ্ছাসেবা",
    training: "প্রশিক্ষণ",
    allLanguages: "সব ভাষা",
    anyDay: "যেকোনো দিন",
    searchPlaceholder: "সংস্থা বা ঠিকানা খুঁজুন",
    openSlotsOnly: "শুধু খালি স্থান",
    busOnly: "শুধু বাসে যাতায়াতযোগ্য",
    enableLocation: "আমার GPS ব্যবহার করুন",
    useZip: "ZIP ব্যবহার করুন",
    sortedByDistance: "দূরত্ব অনুযায়ী সাজানো ✓",
    geocoding: "ঠিকানা যাচাই হচ্ছে...",
    locationBlocked: "লোকেশন ব্লক করা হয়েছে",
    locationError: "লোকেশন নেই / ZIP ভুল",
    expand: "খুলুন",
    collapse: "লুকান",
    languagesSpoken: "ভাষা",
    supervisor: "সুপারভাইজার",
    busRoute: "বাস রুট",
    noBusRoute: "কোনো বাস রুট তালিকাভুক্ত নয়",
    open: "খোলা",
    showing: "দেখানো হচ্ছে",
    of: "এর মধ্যে",
    opportunitiesWord: "সুযোগ",
    loadMore: "আরও দেখুন",
    opportunityDetail: "সুযোগের বিবরণ",
    loadingDetail: "বিবরণ লোড হচ্ছে...",
    selectOpportunity: "শিফট ও শর্ত দেখতে একটি সুযোগ নির্বাচন করুন।",
    type: "ধরন",
    requirements: "শর্ত",
    availability: "উপলব্ধতা",
    none: "কিছু নেই",
    shiftsLabel: "শিফট",
    noShifts: "এই ফিল্টারে কোনো শিফট নেই।",
    loadingOpportunities: "সুযোগ লোড হচ্ছে...",
    withinMiles: "মধ্যে",
    milesAway: "মাইল দূরে",
    viewDetails: "বিস্তারিত দেখুন",
    trackMyHours: "আমার ঘণ্টা দেখুন",
    loginTrackHours: "ঘণ্টা দেখতে লগইন করুন",
    totalSlots: "মোট স্লট",
    addressUnavailable: "ঠিকানা উপলব্ধ নয়"
  },
  ur: {
    title: "مواقع براؤزر",
    subtitle: "Passaic County میں منظور شدہ ملازمت، رضاکارانہ اور تربیتی مواقع تلاش کریں۔",
    demoBanner: "API دستیاب نہیں۔ Passaic ڈیمو ڈیٹا دکھایا جا رہا ہے۔",
    modeOpportunities: "مواقع",
    modeShifts: "اوپن شفٹس",
    clear: "فلٹر صاف کریں",
    allTypes: "تمام اقسام",
    paid: "ادا شدہ",
    volunteer: "رضاکارانہ",
    training: "تربیت",
    allLanguages: "تمام زبانیں",
    anyDay: "کوئی بھی دن",
    searchPlaceholder: "ادارہ یا پتہ تلاش کریں",
    openSlotsOnly: "صرف خالی جگہیں",
    busOnly: "صرف بس سے قابل رسائی",
    enableLocation: "میرا GPS استعمال کریں",
    useZip: "ZIP استعمال کریں",
    sortedByDistance: "فاصلے کے مطابق ترتیب ✓",
    geocoding: "پتوں کی جانچ ہو رہی ہے...",
    locationBlocked: "لوکیشن بلاک ہے",
    locationError: "لوکیشن دستیاب نہیں / غلط ZIP",
    expand: "کھولیں",
    collapse: "بند کریں",
    languagesSpoken: "زبانیں",
    supervisor: "نگران",
    busRoute: "بس روٹ",
    noBusRoute: "کوئی بس روٹ درج نہیں",
    open: "کھلے",
    showing: "دکھائے جا رہے",
    of: "میں سے",
    opportunitiesWord: "مواقع",
    loadMore: "مزید لوڈ کریں",
    opportunityDetail: "موقع کی تفصیل",
    loadingDetail: "تفصیل لوڈ ہو رہی ہے...",
    selectOpportunity: "شفٹ اور تقاضے دیکھنے کے لیے ایک موقع منتخب کریں۔",
    type: "قسم",
    requirements: "تقاضے",
    availability: "دستیابی",
    none: "کوئی نہیں",
    shiftsLabel: "شفٹس",
    noShifts: "ان فلٹرز کے لیے کوئی شفٹ نہیں ملی۔",
    loadingOpportunities: "مواقع لوڈ ہو رہے ہیں...",
    withinMiles: "اندر",
    milesAway: "میل دور",
    viewDetails: "تفصیل دیکھیں",
    trackMyHours: "میرے گھنٹے دیکھیں",
    loginTrackHours: "گھنٹے دیکھنے کے لیے لاگ ان کریں",
    totalSlots: "کل سلاٹس",
    addressUnavailable: "پتہ دستیاب نہیں"
  },
  zh: {
    title: "机会浏览器",
    subtitle: "查找帕塞伊县已批准的有薪、志愿和培训机会。",
    demoBanner: "API 不可用，正在显示 Passaic 演示数据。",
    modeOpportunities: "机会",
    modeShifts: "开放班次",
    clear: "清除筛选",
    allTypes: "所有类型",
    paid: "有薪",
    volunteer: "志愿",
    training: "培训",
    allLanguages: "所有语言",
    anyDay: "任意日期",
    searchPlaceholder: "搜索机构或地址",
    openSlotsOnly: "仅显示空位",
    busOnly: "仅公交可达",
    enableLocation: "使用我的 GPS",
    useZip: "使用 ZIP",
    sortedByDistance: "按距离排序 ✓",
    geocoding: "正在解析地址...",
    locationBlocked: "位置被阻止",
    locationError: "位置不可用 / ZIP 无效",
    expand: "展开",
    collapse: "收起",
    languagesSpoken: "语言",
    supervisor: "主管",
    busRoute: "公交线路",
    noBusRoute: "未提供公交线路",
    open: "空位",
    showing: "显示",
    of: "共",
    opportunitiesWord: "个机会",
    loadMore: "加载更多",
    opportunityDetail: "机会详情",
    loadingDetail: "正在加载详情...",
    selectOpportunity: "请选择一个机会以查看班次和要求。",
    type: "类型",
    requirements: "要求",
    availability: "可用性",
    none: "无",
    shiftsLabel: "个班次",
    noShifts: "没有符合筛选条件的班次。",
    loadingOpportunities: "正在加载机会...",
    withinMiles: "范围",
    milesAway: "英里外",
    viewDetails: "查看详情",
    trackMyHours: "查看我的工时",
    loginTrackHours: "登录后查看工时",
    totalSlots: "总名额",
    addressUnavailable: "地址不可用"
  },
  ko: {
    title: "기회 브라우저",
    subtitle: "Passaic County에서 승인된 유급, 자원봉사, 교육 기회를 찾으세요.",
    demoBanner: "API를 사용할 수 없어 Passaic 데모 데이터를 표시합니다.",
    modeOpportunities: "기회",
    modeShifts: "열린 근무",
    clear: "필터 지우기",
    allTypes: "모든 유형",
    paid: "유급",
    volunteer: "자원봉사",
    training: "교육",
    allLanguages: "모든 언어",
    anyDay: "요일 전체",
    searchPlaceholder: "기관 또는 주소 검색",
    openSlotsOnly: "빈 자리만 보기",
    busOnly: "버스 접근 가능만",
    enableLocation: "내 GPS 사용",
    useZip: "ZIP 사용",
    sortedByDistance: "거리순 정렬 ✓",
    geocoding: "주소 확인 중...",
    locationBlocked: "위치 권한 차단됨",
    locationError: "위치 사용 불가 / ZIP 오류",
    expand: "펼치기",
    collapse: "접기",
    languagesSpoken: "언어",
    supervisor: "담당자",
    busRoute: "버스 노선",
    noBusRoute: "버스 노선 정보 없음",
    open: "자리",
    showing: "표시 중",
    of: "/",
    opportunitiesWord: "기회",
    loadMore: "더 보기",
    opportunityDetail: "기회 상세",
    loadingDetail: "상세 로딩 중...",
    selectOpportunity: "근무 시간과 요구사항을 보려면 기회를 선택하세요.",
    type: "유형",
    requirements: "요구사항",
    availability: "가용성",
    none: "없음",
    shiftsLabel: "근무",
    noShifts: "이 필터와 일치하는 근무가 없습니다.",
    loadingOpportunities: "기회 로딩 중...",
    withinMiles: "반경",
    milesAway: "마일 거리",
    viewDetails: "상세 보기",
    trackMyHours: "내 시간 추적",
    loginTrackHours: "시간 추적하려면 로그인",
    totalSlots: "총 슬롯",
    addressUnavailable: "주소 정보 없음"
  }
};

const zipCenters: Record<string, { lat: number; lng: number }> = {
  "07055": { lat: 40.8568, lng: -74.1285 },
  "07501": { lat: 40.9167, lng: -74.1718 },
  "07502": { lat: 40.9194, lng: -74.1937 },
  "07013": { lat: 40.8734, lng: -74.1651 },
  "07470": { lat: 40.9484, lng: -74.2535 }
};

const haversineMiles = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeAddressKey = (address: string): string => address.trim().toLowerCase().replace(/\s+/g, " ");

const dayLabel = (day: number, locale: Locale, style: "short" | "long" = "short"): string => {
  const baseDate = new Date(Date.UTC(2024, 0, 7 + day));
  return new Intl.DateTimeFormat(localeTags[locale], { weekday: style }).format(baseDate);
};

const geocodeWithNominatim = async (address: string): Promise<{ lat: number; lng: number } | null> => {
  const params = new URLSearchParams({
    q: `${address}, Passaic County, New Jersey`,
    format: "jsonv2",
    limit: "1",
    countrycodes: "us"
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`);
  if (!response.ok) {
    return null;
  }
  const payload = (await response.json()) as Array<{ lat?: string; lon?: string }>;
  const hit = payload[0];
  if (!hit?.lat || !hit?.lon) {
    return null;
  }
  const lat = Number(hit.lat);
  const lng = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
};

const localFilter = (
  rows: OpportunityListItem[],
  filters: {
    type: "all" | OpportunityType;
    language: string;
    day: string;
    availableOnly: boolean;
    busAccessibleOnly: boolean;
    search: string;
  }
) => {
  const q = filters.search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.type !== "all" && row.type !== filters.type) {
      return false;
    }
    if (filters.language !== "all" && !row.languages.includes(filters.language)) {
      return false;
    }
    if (filters.day !== "all" && !row.shifts.some((shift) => shift.day_of_week === Number(filters.day))) {
      return false;
    }
    if (filters.busAccessibleOnly && !row.bus_route) {
      return false;
    }
    if (filters.availableOnly && !row.shifts.some((shift) => shift.slots_filled < shift.slots)) {
      return false;
    }
    if (q && !row.name.toLowerCase().includes(q) && !row.address.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
};

const toSeedShifts = (rows: OpportunityListItem[]): ShiftListItem[] =>
  rows.flatMap((row) =>
    row.shifts.map((shift) => ({
      id: shift.id,
      org_id: row.id,
      day_of_week: shift.day_of_week,
      start_time: shift.start_time,
      end_time: shift.end_time,
      slots: shift.slots,
      slots_filled: shift.slots_filled,
      orgs: {
        name: row.name,
        address: row.address,
        type: row.type
      }
    }))
  );

export default function OpportunitiesPage() {
  const { locale } = useLanguage();
  const { role } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [demoMode, setDemoMode] = useState(false);

  const [typeFilter, setTypeFilter] = useState<"all" | OpportunityType>("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [dayFilter, setDayFilter] = useState("all");
  const [busAccessibleOnly, setBusAccessibleOnly] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [availableOnly, setAvailableOnly] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("opportunities");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<OpportunityListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [shifts, setShifts] = useState<ShiftListItem[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<OpportunityDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [locationState, setLocationState] = useState<LocationState>("idle");
  const [geocodeState, setGeocodeState] = useState<GeocodeState>("idle");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [zip, setZip] = useState("");
  const [distanceMiles, setDistanceMiles] = useState(25);
  const [sortByDistance, setSortByDistance] = useState(false);

  const [orgCoords, setOrgCoords] = useState<Record<string, { lat: number; lng: number }>>({});
  const geocodeCacheRef = useRef<Record<string, { lat: number; lng: number }>>({});
  const geocodeAttemptedRef = useRef<Set<string>>(new Set());

  const tr = OPP_TEXT[locale] ?? OPP_TEXT.en;

  const languageOptions = useMemo(() => {
    const set = new Set<string>(supportedUiLanguageCodes);
    rows.forEach((row) => row.languages.forEach((lang) => set.add(lang.toLowerCase())));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const dayOptions = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6].map((day) => ({
        value: String(day),
        label: dayLabel(day, locale, "long")
      })),
    [locale]
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      const raw = window.localStorage.getItem(GEO_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, { lat: number; lng: number }>;
        geocodeCacheRef.current = parsed;
      }
    } catch {
      geocodeCacheRef.current = {};
    }
  }, []);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, languageFilter, dayFilter, busAccessibleOnly, searchFilter, availableOnly]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const load = async () => {
      try {
        const payload = await api.getOpportunities({
          type: typeFilter === "all" ? undefined : typeFilter,
          language: languageFilter === "all" ? undefined : languageFilter,
          day: dayFilter === "all" ? undefined : Number(dayFilter),
          transport: busAccessibleOnly ? "true" : undefined,
          search: searchFilter || undefined,
          available: availableOnly,
          limit: PAGE_SIZE * page,
          offset: 0
        });

        const shiftPayload = await api.getShifts({
          day: dayFilter === "all" ? undefined : Number(dayFilter),
          available: availableOnly
        });

        if (!active) {
          return;
        }
        setDemoMode(false);
        setError("");
        setRows(payload.data);
        setTotalCount(payload.count ?? payload.data.length);
        setShifts(shiftPayload);
        if (!selectedId && payload.data.length) {
          setSelectedId(payload.data[0].id);
        }
      } catch (e) {
        if (!active) {
          return;
        }
        setDemoMode(true);
        setError(e instanceof Error ? e.message : tr.locationError);
        const fallback = localFilter(passaicSeedOpportunities, {
          type: typeFilter,
          language: languageFilter,
          day: dayFilter,
          availableOnly,
          busAccessibleOnly,
          search: searchFilter
        });
        const sliced = fallback.slice(0, PAGE_SIZE * page);
        setRows(sliced);
        setTotalCount(fallback.length);
        setShifts(toSeedShifts(sliced));
        if (!selectedId && sliced.length) {
          setSelectedId(sliced[0].id);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [availableOnly, busAccessibleOnly, dayFilter, languageFilter, page, searchFilter, selectedId, typeFilter]);

  useEffect(() => {
    if (!selectedId || viewMode !== "opportunities") {
      setSelected(null);
      return;
    }

    let active = true;
    setLoadingDetail(true);

    const loadDetail = async () => {
      if (demoMode) {
        const found = rows.find((row) => row.id === selectedId);
        setSelected(found ? createSeedDetail(found) : null);
        setLoadingDetail(false);
        return;
      }

      try {
        const detail = await api.getOpportunity(selectedId);
        if (!active) {
          return;
        }
        setSelected(detail);
      } catch {
        const found = rows.find((row) => row.id === selectedId);
        setSelected(found ? createSeedDetail(found) : null);
      } finally {
        if (active) {
          setLoadingDetail(false);
        }
      }
    };

    void loadDetail();

    return () => {
      active = false;
    };
  }, [demoMode, rows, selectedId, viewMode]);

  useEffect(() => {
    if (!rows.length) {
      return;
    }
    const seeded: Record<string, { lat: number; lng: number }> = {};
    rows.forEach((row) => {
      if (typeof row.latitude === "number" && typeof row.longitude === "number") {
        seeded[row.id] = { lat: row.latitude, lng: row.longitude };
        return;
      }
      const cached = geocodeCacheRef.current[normalizeAddressKey(row.address)];
      if (cached) {
        seeded[row.id] = cached;
      }
    });
    if (Object.keys(seeded).length) {
      setOrgCoords((prev) => ({ ...prev, ...seeded }));
    }
  }, [rows]);

  useEffect(() => {
    let cancelled = false;
    const unresolved = rows.filter((row) => !orgCoords[row.id]);
    if (!unresolved.length) {
      if (rows.length > 0) {
        setGeocodeState("ready");
      }
      return;
    }

    const run = async () => {
      setGeocodeState("running");
      let resolvedAny = false;
      for (const row of unresolved) {
        if (cancelled) {
          return;
        }
        const key = normalizeAddressKey(row.address);
        if (geocodeAttemptedRef.current.has(key)) {
          continue;
        }
        geocodeAttemptedRef.current.add(key);
        try {
          const point = await geocodeWithNominatim(row.address);
          if (point) {
            resolvedAny = true;
            geocodeCacheRef.current[key] = point;
            if (typeof window !== "undefined") {
              window.localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geocodeCacheRef.current));
            }
            setOrgCoords((prev) => {
              const next = { ...prev };
              rows.forEach((item) => {
                if (normalizeAddressKey(item.address) === key) {
                  next[item.id] = point;
                }
              });
              return next;
            });
          }
        } catch {
          setGeocodeState("error");
        }
        await sleep(300);
      }
      if (!cancelled) {
        if (resolvedAny || rows.every((row) => Boolean(orgCoords[row.id]))) {
          setGeocodeState("ready");
        } else {
          setGeocodeState("error");
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [orgCoords, rows]);

  const distanceByOrg = useMemo(() => {
    const map = new Map<string, number>();
    if (!coords) {
      return map;
    }
    rows.forEach((row) => {
      const point =
        orgCoords[row.id] ??
        (typeof row.latitude === "number" && typeof row.longitude === "number"
          ? { lat: row.latitude, lng: row.longitude }
          : null);
      if (!point) {
        return;
      }
      map.set(row.id, haversineMiles(coords.lat, coords.lng, point.lat, point.lng));
    });
    return map;
  }, [coords, orgCoords, rows]);

  const knownDistanceCount = useMemo(
    () => rows.reduce((sum, row) => sum + (distanceByOrg.has(row.id) ? 1 : 0), 0),
    [distanceByOrg, rows]
  );

  const canSortByDistance = useMemo(() => Boolean(coords) && knownDistanceCount > 0, [coords, knownDistanceCount]);

  useEffect(() => {
    if (canSortByDistance) {
      setSortByDistance(true);
    }
  }, [canSortByDistance]);

  const sortedRows = useMemo(() => {
    let base = [...rows];
    if (sortByDistance && canSortByDistance) {
      base.sort((a, b) => {
        const ad = distanceByOrg.get(a.id) ?? 999;
        const bd = distanceByOrg.get(b.id) ?? 999;
        return ad - bd;
      });
      base = base.filter((row) => {
        const dist = distanceByOrg.get(row.id);
        if (dist === undefined) {
          return true;
        }
        return dist <= distanceMiles;
      });
    }
    return base;
  }, [canSortByDistance, distanceByOrg, distanceMiles, rows, sortByDistance]);

  const filteredShifts = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const validOrgIds = new Set(rows.map((row) => row.id));
    return shifts.filter((shift) => {
      if (!validOrgIds.has(shift.org_id)) {
        return false;
      }
      if (typeFilter !== "all" && (shift.orgs?.type ?? "volunteer") !== typeFilter) {
        return false;
      }
      if (dayFilter !== "all" && shift.day_of_week !== Number(dayFilter)) {
        return false;
      }
      if (availableOnly && shift.slots_filled >= shift.slots) {
        return false;
      }
      if (
        q &&
        !(shift.orgs?.name ?? "").toLowerCase().includes(q) &&
        !(shift.orgs?.address ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [availableOnly, dayFilter, rows, searchFilter, shifts, typeFilter]);

  const canLoadMore = rows.length < totalCount;

  const enableLocation = () => {
    if (!navigator.geolocation) {
      setLocationState("error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocationState("ready");
      },
      () => setLocationState("blocked"),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const applyZip = () => {
    const center = zipCenters[zip.trim()];
    if (!center) {
      setLocationState("error");
      return;
    }
    setCoords({ lat: center.lat, lng: center.lng });
    setLocationState("ready");
  };

  const clearFilters = () => {
    setTypeFilter("all");
    setLanguageFilter("all");
    setDayFilter("all");
    setBusAccessibleOnly(false);
    setSearchFilter("");
    setAvailableOnly(true);
    setDistanceMiles(25);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]));
  };

const readableLanguage = (code: string) => languageLabels[code.toLowerCase()] ?? code.toUpperCase();

  const typeLabel = (type: OpportunityType): string => {
    if (type === "paid") {
      return tr.paid;
    }
    if (type === "training") {
      return tr.training;
    }
    return tr.volunteer;
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {tr.loadingOpportunities}
      </div>
    );
  }

  return (
    <section className="fade-rise space-y-4">
      <div className="card-sheen soft-panel rounded-3xl p-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{tr.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{tr.subtitle}</p>
      </div>

      {demoMode && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{tr.demoBanner}</p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      <div className="soft-panel rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewMode("opportunities")}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              viewMode === "opportunities"
                ? "bg-gradient-to-r from-teal-700 to-emerald-700 text-white shadow-sm"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {tr.modeOpportunities}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("shifts")}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              viewMode === "shifts"
                ? "bg-gradient-to-r from-teal-700 to-emerald-700 text-white shadow-sm"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {tr.modeShifts}
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | OpportunityType)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">{tr.allTypes}</option>
            <option value="paid">{tr.paid}</option>
            <option value="volunteer">{tr.volunteer}</option>
            <option value="training">{tr.training}</option>
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">{tr.allLanguages}</option>
            {languageOptions.map((lang) => (
              <option key={lang} value={lang}>
                {readableLanguage(lang)}
              </option>
            ))}
          </select>

          <select value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="all">{tr.anyDay}</option>
            {dayOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">
            <input type="checkbox" checked={busAccessibleOnly} onChange={(e) => setBusAccessibleOnly(e.target.checked)} />
            {tr.busOnly}
          </label>

          <input
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder={tr.searchPlaceholder}
          />

          <button type="button" onClick={clearFilters} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">
            {tr.clear}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
            {tr.openSlotsOnly}
          </label>

          <button
            type="button"
            onClick={enableLocation}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {tr.enableLocation}
          </button>

          <input
            value={zip}
            onChange={(e) => setZip(e.target.value)}
            placeholder={tr.useZip}
            className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={applyZip}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {tr.useZip}
          </button>

          {coords ? (
            <select
              value={String(distanceMiles)}
              onChange={(e) => setDistanceMiles(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              {distanceOptions.map((miles) => (
                <option key={miles} value={miles}>
                  {`${tr.withinMiles} ${miles} ${locale === "en" ? "mi" : ""}`.trim()}
                </option>
              ))}
            </select>
          ) : null}

          {canSortByDistance ? (
            <label className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <input type="checkbox" checked={sortByDistance} onChange={(e) => setSortByDistance(e.target.checked)} />
              {tr.sortedByDistance}
            </label>
          ) : null}

          {!canSortByDistance && coords && geocodeState === "running" ? (
            <span className="text-xs text-amber-700">{tr.geocoding}</span>
          ) : null}
          {locationState === "blocked" && <span className="text-xs text-amber-700">{tr.locationBlocked}</span>}
          {locationState === "error" && <span className="text-xs text-rose-700">{tr.locationError}</span>}
        </div>
      </div>

      {viewMode === "opportunities" ? (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="soft-panel rounded-2xl p-4">
            <p className="mb-2 text-xs text-slate-500">
              {tr.showing} {sortedRows.length} {tr.of} {totalCount} {tr.opportunitiesWord}
            </p>
            <ul className="space-y-2">
              {sortedRows.map((row) => {
                const dist = distanceByOrg.get(row.id);
                const isExpanded = expandedIds.includes(row.id);
                return (
                  <li key={row.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedId(row.id)}
                          className="text-left font-semibold text-slate-900 hover:underline"
                        >
                          {row.name}
                        </button>
                        <p className="text-xs text-slate-600">{row.address}</p>
                        <p className="text-xs text-slate-600">
                          {typeLabel(row.type)} • {Math.max(0, row.shifts.reduce((sum, shift) => sum + (shift.slots - shift.slots_filled), 0))}{" "}
                          {tr.open}
                        </p>
                        {typeof dist === "number" && sortByDistance ? (
                          <p className="text-xs text-slate-500">{dist.toFixed(1)} {tr.milesAway}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(row.id)}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isExpanded ? tr.collapse : tr.expand}
                      </button>
                    </div>

                    {isExpanded ? (
                      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                        <p>
                          <span className="font-semibold">{tr.supervisor}: </span>
                          {row.supervisor_name || tr.none}
                        </p>
                        <p className="mt-1">
                          <span className="font-semibold">{tr.busRoute}: </span>
                          {row.bus_route || tr.noBusRoute}
                        </p>
                        <p className="mt-1">
                          <span className="font-semibold">{tr.languagesSpoken}: </span>
                          {row.languages.map((lang) => readableLanguage(lang)).join(", ")}
                        </p>
                        <ul className="mt-2 space-y-1">
                          {row.shifts.map((shift) => (
                            <li key={shift.id} className="rounded bg-white px-2 py-1">
                              {dayLabel(shift.day_of_week, locale)} {shift.start_time}-{shift.end_time} •{" "}
                              {Math.max(0, shift.slots - shift.slots_filled)} {tr.open}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.id)}
                        className="rounded-lg bg-slate-900 px-2 py-1 text-xs font-semibold text-white"
                      >
                        {tr.viewDetails}
                      </button>
                      {role === "recipient" || role === "admin" ? (
                        <Link href="/my-hours" className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700">
                          {tr.trackMyHours}
                        </Link>
                      ) : (
                        <Link href="/login?role=recipient" className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700">
                          {tr.loginTrackHours}
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {canLoadMore ? (
              <button
                type="button"
                onClick={() => setPage((prev) => prev + 1)}
                className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tr.loadMore}
              </button>
            ) : null}
          </div>

          <div className="soft-panel rounded-2xl p-4">
            <h2 className="text-lg font-semibold text-slate-900">{tr.opportunityDetail}</h2>
            {loadingDetail ? (
              <p className="mt-2 text-sm text-slate-600">{tr.loadingDetail}</p>
            ) : !selected ? (
              <p className="mt-2 text-sm text-slate-600">{tr.selectOpportunity}</p>
            ) : (
              <div className="mt-2 space-y-2 text-sm">
                <p className="font-semibold text-slate-900">{selected.name}</p>
                <p className="text-slate-600">{selected.address}</p>
                <p className="text-slate-600">
                  {tr.type}: {typeLabel(selected.type)}
                </p>
                <p className="text-slate-600">
                  {tr.requirements}: {selected.requirements || tr.none}
                </p>
                <p className="text-slate-600">
                  {tr.availability}: {selected.availability || `${selected.total_slots ?? 0} ${tr.totalSlots}`}
                </p>
                <ul className="mt-2 space-y-1">
                  {selected.shifts.map((shift) => (
                    <li key={shift.id} className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700">
                      {dayLabel(shift.day_of_week, locale)} {shift.start_time}-{shift.end_time} •{" "}
                      {Math.max(0, shift.slots - shift.slots_filled)} {tr.open}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="soft-panel rounded-2xl p-4">
          <p className="mb-2 text-xs text-slate-500">
            {filteredShifts.length} {tr.shiftsLabel}
          </p>
          <ul className="space-y-2">
            {filteredShifts.map((shift) => (
              <li key={shift.id} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{shift.orgs?.name ?? shift.org_id}</p>
                <p className="text-xs text-slate-600">{shift.orgs?.address ?? tr.addressUnavailable}</p>
                <p className="mt-1 text-xs text-slate-700">
                  {dayLabel(shift.day_of_week, locale)} {shift.start_time}-{shift.end_time}
                </p>
                <p className="text-xs text-slate-600">
                  {Math.max(0, shift.slots - shift.slots_filled)} {tr.open} {tr.of} {shift.slots}
                </p>
              </li>
            ))}
            {!filteredShifts.length ? <li className="text-sm text-slate-600">{tr.noShifts}</li> : null}
          </ul>
        </div>
      )}
    </section>
  );
}
