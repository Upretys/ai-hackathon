"use client";

import { AccessGate } from "@/components/access-gate";
import { useLanguage } from "@/components/providers";
import { api, OrgWritePayload } from "@/lib/api-client";
import { tx } from "@/lib/i18n";
import { passaicDemoData } from "@/lib/passaic-demo-data";
import { supabaseShiftSignups } from "@/lib/supabase-signups";
import {
  AuditItem,
  AvailabilitySlot,
  CaseworkerRow,
  MonthlyReportPayload,
  OrgAnalytics,
  OrgRow,
  RecipientListRow,
  RecipientStatus,
  ScheduledMessage,
  ShiftSignupAdminRow
} from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

type Tab = "orgs" | "caseworkers" | "recipients" | "reports" | "messaging" | "audit" | "shift_signups";

const monthOptions = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const toIsoLocal = (date: Date) => {
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

const emptyOrgForm = {
  id: "",
  name: "",
  address: "",
  type: "volunteer" as "paid" | "volunteer" | "training",
  supervisor_name: "",
  supervisor_phone: "",
  supervisor_email: "",
  languages: "en,es",
  bus_route: "",
  requirements: "None",
  shift_day: "1",
  shift_start: "09:00",
  shift_end: "13:00",
  shift_slots: "5"
};

function AdminContent() {
  const { locale } = useLanguage();

  const [tab, setTab] = useState<Tab>("orgs");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [banner, setBanner] = useState("");
  const [notice, setNotice] = useState("");

  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [caseworkers, setCaseworkers] = useState<CaseworkerRow[]>([]);
  const [recipients, setRecipients] = useState<RecipientListRow[]>([]);
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>([]);
  const [auditRows, setAuditRows] = useState<AuditItem[]>([]);

  const [orgForm, setOrgForm] = useState(emptyOrgForm);
  const [selectedOrgAnalytics, setSelectedOrgAnalytics] = useState<OrgAnalytics | null>(null);
  const [orgImportJson, setOrgImportJson] = useState("");

  const [selectedCaseworkerId, setSelectedCaseworkerId] = useState("");
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([]);
  const [newCaseworkerName, setNewCaseworkerName] = useState("");
  const [newCaseworkerEmail, setNewCaseworkerEmail] = useState("");
  const [newCaseworkerPhone, setNewCaseworkerPhone] = useState("");

  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientStatus, setRecipientStatus] = useState("all");
  const [recipientLanguage, setRecipientLanguage] = useState("all");
  const [registerName, setRegisterName] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");
  const [registerCase4, setRegisterCase4] = useState("");
  const [registerLanguage, setRegisterLanguage] = useState("en");
  const [bulkRegisterText, setBulkRegisterText] = useState("");
  const [availabilityRows, setAvailabilityRows] = useState<AvailabilitySlot[]>([]);
  const [availabilityRecipientId, setAvailabilityRecipientId] = useState("");
  const [searchResults, setSearchResults] = useState<RecipientListRow[] | null>(null);
  const [searchMeta, setSearchMeta] = useState("");

  const today = new Date();
  const [reportMonth, setReportMonth] = useState(String(today.getMonth() + 1));
  const [reportYear, setReportYear] = useState(String(today.getFullYear()));
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReportPayload | null>(null);

  const [bulkMessageText, setBulkMessageText] = useState("County update: please continue submitting weekly hours.");
  const [bulkMessageRecipientIds, setBulkMessageRecipientIds] = useState<string[]>([]);
  const [scheduleRecipientId, setScheduleRecipientId] = useState("");
  const [scheduleMessageText, setScheduleMessageText] = useState("Weekly reminder: log your SNAP hours.");
  const [scheduleAt, setScheduleAt] = useState(toIsoLocal(new Date(Date.now() + 24 * 60 * 60 * 1000)));

  const [auditAction, setAuditAction] = useState("");
  const [auditEntityType, setAuditEntityType] = useState("");

  const [shiftSignups, setShiftSignups] = useState<ShiftSignupAdminRow[]>([]);
  const [shiftSignupError, setShiftSignupError] = useState("");

  const tr = {
    title: tx(locale, { en: "Admin Panel", es: "Panel de Administración" }),
    subtitle: tx(locale, {
      en: "County operations for organizations, staffing, outreach, and compliance reporting.",
      es: "Operaciones del condado para organizaciones, personal, seguimiento y reportes."
    }),
    demoBanner: tx(locale, {
      en: "API unavailable. Running with provided Passaic demo data.",
      es: "API no disponible. Ejecutando con datos de demostración de Passaic."
    }),
    refresh: tx(locale, { en: "Refresh Dashboard", es: "Actualizar Panel" })
  };

  const refreshBase = async () => {
    setRefreshing(true);
    setNotice("");
    try {
      const health = await api.getHealth();
      if ((health.status ?? "").toLowerCase() !== "healthy") {
        throw new Error("Backend health check is not healthy.");
      }

      const [orgRows, caseworkerRows, recipientRows, scheduledRows, auditPayload] = await Promise.all([
        api.getOrgs(),
        api.getCaseworkers(),
        api.getRecipients(),
        api.getScheduledMessages({ sent: false }),
        api.getAudit({ limit: 100, offset: 0 })
      ]);

      setDemoMode(false);
      setBanner("");
      setOrgs(orgRows);
      setCaseworkers(caseworkerRows);
      setRecipients(recipientRows);
      setSearchResults(null);
      setSearchMeta("");
      setScheduledMessages(scheduledRows);
      setAuditRows(auditPayload.data);
      if (!selectedCaseworkerId && caseworkerRows.length) {
        setSelectedCaseworkerId(caseworkerRows[0].id);
      }
      if (!scheduleRecipientId && recipientRows.length) {
        setScheduleRecipientId(recipientRows[0].id);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Load failed.";
      setDemoMode(true);
      setBanner(message);
      setOrgs([...passaicDemoData.orgs]);
      setCaseworkers([...passaicDemoData.caseworkers]);
      setRecipients([...passaicDemoData.recipients]);
      setSearchResults(null);
      setSearchMeta("");
      setScheduledMessages([...passaicDemoData.scheduledMessages]);
      setAuditRows([...passaicDemoData.auditRows] as AuditItem[]);
      if (!selectedCaseworkerId && passaicDemoData.caseworkers.length) {
        setSelectedCaseworkerId(passaicDemoData.caseworkers[0].id);
      }
      if (!scheduleRecipientId && passaicDemoData.recipients.length) {
        setScheduleRecipientId(passaicDemoData.recipients[0].id);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void refreshBase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab !== "shift_signups") {
      return;
    }
    if (demoMode) {
      setShiftSignups([...passaicDemoData.shiftSignups]);
      setShiftSignupError("");
      return;
    }
    supabaseShiftSignups
      .listActive(200)
      .then((rows) => {
        setShiftSignups(rows);
        setShiftSignupError("");
      })
      .catch((error) => {
        setShiftSignups([]);
        setShiftSignupError(error instanceof Error ? error.message : "Could not load shift signups.");
      });
  }, [demoMode, tab]);

  const filteredRecipients = useMemo(() => {
    return recipients.filter((row) => {
      const q = recipientSearch.trim().toLowerCase();
      const bySearch = !q || row.name.toLowerCase().includes(q) || row.phone.toLowerCase().includes(q);
      const byStatus = recipientStatus === "all" ? true : row.status === recipientStatus;
      const byLanguage = recipientLanguage === "all" ? true : row.language === recipientLanguage;
      return bySearch && byStatus && byLanguage;
    });
  }, [recipientLanguage, recipientSearch, recipientStatus, recipients]);

  const recipientRowsForList = searchResults ?? filteredRecipients;

  const caseworkerRecipientCounts = useMemo(() => {
    const counts = new Map<string, number>();
    recipients.forEach((recipient) => {
      if (!recipient.caseworker_id) {
        return;
      }
      counts.set(recipient.caseworker_id, (counts.get(recipient.caseworker_id) ?? 0) + 1);
    });
    return counts;
  }, [recipients]);

  const buildOrgPayload = (): OrgWritePayload => ({
    name: orgForm.name.trim(),
    address: orgForm.address.trim(),
    type: orgForm.type,
    supervisor_name: orgForm.supervisor_name.trim(),
    supervisor_phone: orgForm.supervisor_phone.trim(),
    supervisor_email: orgForm.supervisor_email.trim(),
    languages: orgForm.languages
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    bus_route: orgForm.bus_route.trim(),
    requirements: orgForm.requirements.trim(),
    shifts: [
      {
        day_of_week: Number(orgForm.shift_day),
        start_time: orgForm.shift_start,
        end_time: orgForm.shift_end,
        slots: Number(orgForm.shift_slots)
      }
    ]
  });

  const submitOrg = async () => {
    if (!orgForm.name.trim() || !orgForm.address.trim()) {
      setNotice("Organization name and address are required.");
      return;
    }

    const payload = buildOrgPayload();
    if (demoMode) {
      const normalizedLanguages = payload.languages ?? ["en"];
      if (orgForm.id) {
        setOrgs((prev) =>
          prev.map((row) =>
            row.id === orgForm.id
              ? {
                  ...row,
                  name: payload.name,
                  address: payload.address,
                  type: payload.type,
                  supervisor_name: payload.supervisor_name,
                  supervisor_phone: payload.supervisor_phone,
                  supervisor_email: payload.supervisor_email,
                  languages: normalizedLanguages,
                  bus_route: payload.bus_route ?? "",
                  requirements: payload.requirements ?? "None",
                  shifts: payload.shifts.map((shift, index) => ({
                    id: row.shifts[index]?.id ?? `demo-shift-${Date.now()}-${index}`,
                    day_of_week: shift.day_of_week,
                    start_time: shift.start_time,
                    end_time: shift.end_time,
                    slots: shift.slots,
                    slots_filled: row.shifts[index]?.slots_filled ?? 0
                  }))
                }
              : row
          )
        );
        setNotice("Demo mode: organization updated.");
      } else {
        const created: OrgRow = {
          id: `demo-org-${Date.now()}`,
          created_at: new Date().toISOString(),
          active: true,
          name: payload.name,
          address: payload.address,
          type: payload.type,
          supervisor_name: payload.supervisor_name,
          supervisor_phone: payload.supervisor_phone,
          supervisor_email: payload.supervisor_email,
          languages: normalizedLanguages,
          bus_route: payload.bus_route ?? "",
          requirements: payload.requirements ?? "None",
          shifts: payload.shifts.map((shift, index) => ({
            id: `demo-shift-${Date.now()}-${index}`,
            day_of_week: shift.day_of_week,
            start_time: shift.start_time,
            end_time: shift.end_time,
            slots: shift.slots,
            slots_filled: 0
          }))
        };
        setOrgs((prev) => [created, ...prev]);
        setNotice("Demo mode: organization created.");
      }
      setOrgForm(emptyOrgForm);
      return;
    }

    try {
      if (orgForm.id) {
        await api.updateOrg(orgForm.id, payload);
        setNotice("Organization updated.");
      } else {
        await api.createOrg(payload);
        setNotice("Organization created.");
      }
      setOrgForm(emptyOrgForm);
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save organization.");
    }
  };

  const editOrg = (org: OrgRow) => {
    const shift = org.shifts[0];
    setOrgForm({
      id: org.id,
      name: org.name,
      address: org.address,
      type: org.type,
      supervisor_name: org.supervisor_name,
      supervisor_phone: org.supervisor_phone,
      supervisor_email: org.supervisor_email ?? "",
      languages: org.languages.join(","),
      bus_route: org.bus_route,
      requirements: org.requirements,
      shift_day: String(shift?.day_of_week ?? 1),
      shift_start: shift?.start_time ?? "09:00",
      shift_end: shift?.end_time ?? "13:00",
      shift_slots: String(shift?.slots ?? 5)
    });
  };

  const removeOrg = async (orgId: string) => {
    if (demoMode) {
      setOrgs((prev) => prev.filter((row) => row.id !== orgId));
      setNotice("Demo mode: organization removed.");
      if (orgForm.id === orgId) {
        setOrgForm(emptyOrgForm);
      }
      return;
    }
    try {
      await api.deleteOrg(orgId);
      setNotice("Organization removed.");
      if (orgForm.id === orgId) {
        setOrgForm(emptyOrgForm);
      }
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove organization.");
    }
  };

  const loadOrgAnalytics = async (orgId: string) => {
    if (demoMode) {
      setSelectedOrgAnalytics(passaicDemoData.orgAnalyticsById[orgId] ?? null);
      return;
    }
    try {
      const payload = await api.getOrgAnalytics(orgId, Number(reportMonth), Number(reportYear));
      setSelectedOrgAnalytics(payload);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load analytics.");
    }
  };

  const importOrgsFromJson = async () => {
    if (!orgImportJson.trim()) {
      setNotice("Paste organization JSON first.");
      return;
    }

    let parsed: Array<Record<string, unknown>> = [];
    try {
      const raw = JSON.parse(orgImportJson) as unknown;
      if (Array.isArray(raw)) {
        parsed = raw as Array<Record<string, unknown>>;
      } else if (raw && typeof raw === "object" && Array.isArray((raw as { orgs?: unknown[] }).orgs)) {
        parsed = ((raw as { orgs: unknown[] }).orgs as Array<Record<string, unknown>>) ?? [];
      }
    } catch {
      setNotice("Invalid JSON. Use an array of org objects or { orgs: [...] }.");
      return;
    }

    if (!parsed.length) {
      setNotice("No organizations found in provided JSON.");
      return;
    }

    if (demoMode) {
      const generated: OrgRow[] = parsed.map((entry, index) => {
        const shifts = Array.isArray(entry.shifts) ? entry.shifts : [];
        return {
          id: `demo-import-org-${Date.now()}-${index}`,
          created_at: new Date().toISOString(),
          active: true,
          name: String(entry.name ?? `Imported Org ${index + 1}`),
          address: String(entry.address ?? "Address missing"),
          type:
            entry.type === "paid" || entry.type === "training" || entry.type === "volunteer"
              ? entry.type
              : "volunteer",
          supervisor_name: String(entry.supervisor_name ?? "Supervisor"),
          supervisor_phone: String(entry.supervisor_phone ?? ""),
          supervisor_email: String(entry.supervisor_email ?? ""),
          languages: Array.isArray(entry.languages) ? entry.languages.map((item) => String(item)) : ["en"],
          bus_route: String(entry.bus_route ?? ""),
          requirements: String(entry.requirements ?? "None"),
          shifts: shifts.map((shift, shiftIndex) => ({
            id: `demo-import-shift-${Date.now()}-${index}-${shiftIndex}`,
            day_of_week: Number((shift as { day_of_week?: number }).day_of_week ?? 1),
            start_time: String((shift as { start_time?: string }).start_time ?? "09:00"),
            end_time: String((shift as { end_time?: string }).end_time ?? "13:00"),
            slots: Number((shift as { slots?: number }).slots ?? 5),
            slots_filled: 0
          }))
        };
      });
      setOrgs((prev) => [...generated, ...prev]);
      setOrgImportJson("");
      setNotice(`Demo mode: imported ${generated.length} organizations.`);
      return;
    }

    try {
      await api.importOrgs({ orgs: parsed });
      setOrgImportJson("");
      setNotice(`Imported ${parsed.length} organizations.`);
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Org import failed.");
    }
  };

  const addCaseworker = async () => {
    if (!newCaseworkerName.trim() || !newCaseworkerEmail.trim()) {
      setNotice("Caseworker name and email are required.");
      return;
    }

    if (demoMode) {
      const created: CaseworkerRow = {
        id: `demo-caseworker-${Date.now()}`,
        name: newCaseworkerName.trim(),
        email: newCaseworkerEmail.trim().toLowerCase(),
        phone: newCaseworkerPhone.trim(),
        created_at: new Date().toISOString(),
        recipient_count: 0
      };
      setCaseworkers((prev) => [created, ...prev]);
      setNewCaseworkerName("");
      setNewCaseworkerEmail("");
      setNewCaseworkerPhone("");
      setNotice("Demo mode: caseworker added.");
      return;
    }

    try {
      await api.createCaseworker({
        name: newCaseworkerName.trim(),
        email: newCaseworkerEmail.trim().toLowerCase(),
        phone: newCaseworkerPhone.trim()
      });
      setNewCaseworkerName("");
      setNewCaseworkerEmail("");
      setNewCaseworkerPhone("");
      setNotice("Caseworker added.");
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create caseworker.");
    }
  };

  const assignRecipients = async (unassign = false) => {
    if (!selectedCaseworkerId || !selectedRecipientIds.length) {
      setNotice("Choose a caseworker and recipients first.");
      return;
    }

    if (demoMode) {
      if (unassign) {
        setRecipients((prev) =>
          prev.map((row) =>
            selectedRecipientIds.includes(row.id) && row.caseworker_id === selectedCaseworkerId
              ? { ...row, caseworker_id: "" }
              : row
          )
        );
        setNotice("Demo mode: recipients unassigned.");
      } else {
        setRecipients((prev) =>
          prev.map((row) =>
            selectedRecipientIds.includes(row.id) ? { ...row, caseworker_id: selectedCaseworkerId } : row
          )
        );
        setNotice("Demo mode: recipients assigned.");
      }
      setSelectedRecipientIds([]);
      return;
    }

    try {
      if (unassign) {
        await api.unassignRecipients(selectedCaseworkerId, selectedRecipientIds);
        setNotice("Recipients unassigned.");
      } else {
        await api.assignRecipients(selectedCaseworkerId, selectedRecipientIds);
        setNotice("Recipients assigned.");
      }
      setSelectedRecipientIds([]);
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Assignment update failed.");
    }
  };

  const registerRecipient = async () => {
    if (!registerName.trim() || !registerPhone.trim() || !registerCase4.trim()) {
      setNotice("Name, phone, and case digits are required.");
      return;
    }

    if (demoMode) {
      const created: RecipientListRow = {
        id: `demo-recipient-${Date.now()}`,
        name: registerName.trim(),
        phone: registerPhone.trim(),
        language: registerLanguage,
        last_4_case: registerCase4.trim().slice(-4),
        registered: true,
        created_at: new Date().toISOString(),
        total_hours_this_month: 0,
        verified_hours_this_month: 0,
        pending_hours_this_month: 0,
        status: "at_risk",
        caseworker_id: selectedCaseworkerId || caseworkers[0]?.id || ""
      };
      setRecipients((prev) => [created, ...prev]);
      setNotice("Demo mode: recipient registered.");
      setRegisterName("");
      setRegisterPhone("");
      setRegisterCase4("");
      return;
    }

    try {
      await api.registerRecipient({
        name: registerName.trim(),
        phone: registerPhone.trim(),
        last_4_case: registerCase4.trim().slice(-4),
        language: registerLanguage,
        caseworker_id: selectedCaseworkerId || undefined
      });
      setNotice("Recipient registered.");
      setRegisterName("");
      setRegisterPhone("");
      setRegisterCase4("");
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not register recipient.");
    }
  };

  const bulkRegisterRecipients = async () => {
    const lines = bulkRegisterText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lines.length) {
      setNotice("Paste bulk recipients first (name,phone,last4,language).");
      return;
    }

    const parsed = lines
      .map((line) => line.split(",").map((cell) => cell.trim()))
      .map((parts) => ({
        name: parts[0] ?? "",
        phone: parts[1] ?? "",
        last_4_case: (parts[2] ?? "").slice(-4),
        language: parts[3] || "en"
      }))
      .filter((row) => row.name && row.phone && row.last_4_case);

    if (!parsed.length) {
      setNotice("No valid rows parsed. Expected: name,phone,last4,language.");
      return;
    }

    if (demoMode) {
      const created: RecipientListRow[] = parsed.map((row, index) => ({
        id: `demo-bulk-recipient-${Date.now()}-${index}`,
        name: row.name,
        phone: row.phone,
        language: row.language,
        last_4_case: row.last_4_case,
        registered: true,
        created_at: new Date().toISOString(),
        total_hours_this_month: 0,
        verified_hours_this_month: 0,
        pending_hours_this_month: 0,
        status: "at_risk",
        caseworker_id: selectedCaseworkerId || caseworkers[0]?.id || ""
      }));
      setRecipients((prev) => [...created, ...prev]);
      setBulkRegisterText("");
      setNotice(`Demo mode: bulk registered ${created.length} recipients.`);
      return;
    }

    try {
      await api.bulkRegisterRecipients({
        recipients: parsed,
        caseworker_id: selectedCaseworkerId || undefined
      });
      setBulkRegisterText("");
      setNotice(`Bulk registered ${parsed.length} recipients.`);
      await refreshBase();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Bulk registration failed.");
    }
  };

  const loadAvailability = async (recipientId: string) => {
    setAvailabilityRecipientId(recipientId);
    if (!recipientId) {
      setAvailabilityRows([]);
      return;
    }
    if (demoMode) {
      setAvailabilityRows(passaicDemoData.availabilityRows.filter((row) => row.user_id === recipientId));
      return;
    }
    try {
      const rows = await api.getAvailability(recipientId);
      setAvailabilityRows(rows);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load availability.");
    }
  };

  const runApiRecipientSearch = async () => {
    if (!recipientSearch.trim() && recipientStatus === "all" && recipientLanguage === "all" && !selectedCaseworkerId) {
      setSearchResults(null);
      setSearchMeta("");
      return;
    }

    if (demoMode) {
      setSearchResults(filteredRecipients);
      setSearchMeta(`Demo search returned ${filteredRecipients.length} recipient(s).`);
      return;
    }

    try {
      const payload = await api.searchRecipients({
        q: recipientSearch.trim() || undefined,
        status: recipientStatus === "all" ? undefined : (recipientStatus as RecipientStatus),
        language: recipientLanguage === "all" ? undefined : recipientLanguage,
        caseworker_id: selectedCaseworkerId || undefined
      });
      setSearchResults(payload.data);
      setSearchMeta(`API search returned ${payload.count ?? payload.data.length} recipient(s).`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Recipient search failed.");
    }
  };

  const loadReport = async () => {
    if (demoMode) {
      setMonthlyReport(passaicDemoData.monthlyReport);
      return;
    }
    try {
      const report = await api.getMonthlyReport(Number(reportMonth), Number(reportYear));
      setMonthlyReport(report);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load report.");
    }
  };

  const exportReport = async (format: "csv" | "json") => {
    if (demoMode) {
      setNotice(`Demo mode: ${format.toUpperCase()} export simulated.`);
      return;
    }
    try {
      const payload = await api.exportMonthlyReport(Number(reportMonth), Number(reportYear), format);
      if (format === "csv") {
        const csv = payload as string;
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `passaic-monthly-${reportYear}-${reportMonth}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        setNotice("JSON export fetched. Open devtools to inspect payload.");
        // intentionally not dumping large JSON in UI
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Export failed.");
    }
  };

  const sendBulkMessage = async () => {
    if (!bulkMessageRecipientIds.length || !bulkMessageText.trim()) {
      setNotice("Pick recipients and write a message first.");
      return;
    }
    if (demoMode) {
      setNotice(`Demo mode: sent message to ${bulkMessageRecipientIds.length} recipient(s).`);
      return;
    }
    try {
      await api.sendBulkMessage({
        user_ids: bulkMessageRecipientIds,
        message: bulkMessageText,
        channel: "whatsapp"
      });
      setNotice(`Message sent to ${bulkMessageRecipientIds.length} recipient(s).`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Bulk message failed.");
    }
  };

  const scheduleMessage = async () => {
    if (!scheduleRecipientId || !scheduleMessageText.trim() || !scheduleAt) {
      setNotice("Choose recipient, message, and schedule time.");
      return;
    }
    if (demoMode) {
      const simulated: ScheduledMessage = {
        id: `demo-scheduled-${Date.now()}`,
        user_id: scheduleRecipientId,
        channel: "whatsapp",
        message: scheduleMessageText,
        send_at: new Date(scheduleAt).toISOString(),
        sent: false,
        sent_at: null,
        created_at: new Date().toISOString(),
        users: {
          name: recipients.find((row) => row.id === scheduleRecipientId)?.name,
          phone: recipients.find((row) => row.id === scheduleRecipientId)?.phone
        }
      };
      setScheduledMessages((prev) => [simulated, ...prev]);
      setNotice("Demo mode: message scheduled.");
      return;
    }
    try {
      await api.scheduleMessage({
        user_id: scheduleRecipientId,
        message: scheduleMessageText,
        send_at: new Date(scheduleAt).toISOString(),
        channel: "whatsapp"
      });
      setNotice("Message scheduled.");
      const refreshed = await api.getScheduledMessages({ sent: false });
      setScheduledMessages(refreshed);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Schedule failed.");
    }
  };

  const cancelScheduledMessage = async (id: string) => {
    if (demoMode) {
      setScheduledMessages((prev) => prev.filter((row) => row.id !== id));
      setNotice("Demo mode: scheduled message cancelled.");
      return;
    }
    try {
      await api.deleteScheduledMessage(id);
      setScheduledMessages((prev) => prev.filter((row) => row.id !== id));
      setNotice("Scheduled message cancelled.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Cancel failed.");
    }
  };

  const runAuditQuery = async () => {
    if (demoMode) {
      const filtered = passaicDemoData.auditRows.filter((row) => {
        const byAction = !auditAction || row.action.includes(auditAction);
        const byEntity = !auditEntityType || row.entity_type.includes(auditEntityType);
        return byAction && byEntity;
      });
      setAuditRows(filtered as AuditItem[]);
      return;
    }
    try {
      const payload = await api.getAudit({
        action: auditAction || undefined,
        entity_type: auditEntityType || undefined,
        limit: 100
      });
      setAuditRows(payload.data);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Audit query failed.");
    }
  };

  const exportAllData = async () => {
    if (demoMode) {
      setNotice("Demo mode: full export simulated.");
      return;
    }
    try {
      await api.getDataExport();
      setNotice("Full export fetched from /api/export.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Full export failed.");
    }
  };

  const toggleRecipientSelection = (recipientId: string) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(recipientId) ? prev.filter((id) => id !== recipientId) : [...prev, recipientId]
    );
  };

  const toggleBulkMessageRecipient = (recipientId: string) => {
    setBulkMessageRecipientIds((prev) =>
      prev.includes(recipientId) ? prev.filter((id) => id !== recipientId) : [...prev, recipientId]
    );
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Loading admin panel...
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{tr.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{tr.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                demoMode ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              {demoMode ? "Demo Mode" : "Live API"}
            </span>
            <button
              type="button"
              onClick={() => void refreshBase()}
              className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : tr.refresh}
            </button>
          </div>
        </div>
      </div>

      {demoMode && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{tr.demoBanner}</p>
          {banner ? <p className="mt-1">{banner}</p> : null}
        </div>
      )}

      {notice && <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{notice}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ["orgs", "Org management"],
          ["caseworkers", "Caseworkers"],
          ["recipients", "Recipients"],
          ["reports", "Reports"],
          ["messaging", "Messaging"],
          ["audit", "Audit"],
          ["shift_signups", "Shift signups"]
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as Tab)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === id ? "bg-slate-900 text-white" : "bg-white text-slate-700 border border-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "orgs" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-slate-900">{orgForm.id ? "Edit organization" : "Add organization"}</h2>
            <div className="mt-3 grid gap-2">
              <input value={orgForm.name} onChange={(e) => setOrgForm((prev) => ({ ...prev, name: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Organization name" />
              <input value={orgForm.address} onChange={(e) => setOrgForm((prev) => ({ ...prev, address: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Address" />
              <select value={orgForm.type} onChange={(e) => setOrgForm((prev) => ({ ...prev, type: e.target.value as "paid" | "volunteer" | "training" }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="paid">Paid</option>
                <option value="volunteer">Volunteer</option>
                <option value="training">Training</option>
              </select>
              <input value={orgForm.supervisor_name} onChange={(e) => setOrgForm((prev) => ({ ...prev, supervisor_name: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Supervisor name" />
              <input value={orgForm.supervisor_phone} onChange={(e) => setOrgForm((prev) => ({ ...prev, supervisor_phone: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Supervisor phone" />
              <input value={orgForm.supervisor_email} onChange={(e) => setOrgForm((prev) => ({ ...prev, supervisor_email: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Supervisor email" />
              <input value={orgForm.languages} onChange={(e) => setOrgForm((prev) => ({ ...prev, languages: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Languages (comma separated)" />
              <input value={orgForm.bus_route} onChange={(e) => setOrgForm((prev) => ({ ...prev, bus_route: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Bus route" />
              <input value={orgForm.requirements} onChange={(e) => setOrgForm((prev) => ({ ...prev, requirements: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Requirements" />
              <div className="grid grid-cols-2 gap-2">
                <select value={orgForm.shift_day} onChange={(e) => setOrgForm((prev) => ({ ...prev, shift_day: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                    <option key={day} value={day}>
                      Day {day}
                    </option>
                  ))}
                </select>
                <input type="number" value={orgForm.shift_slots} onChange={(e) => setOrgForm((prev) => ({ ...prev, shift_slots: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Slots" />
                <input value={orgForm.shift_start} onChange={(e) => setOrgForm((prev) => ({ ...prev, shift_start: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Start HH:MM" />
                <input value={orgForm.shift_end} onChange={(e) => setOrgForm((prev) => ({ ...prev, shift_end: e.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="End HH:MM" />
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                <button type="button" onClick={() => void submitOrg()} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                  {orgForm.id ? "Update org" : "Create org"}
                </button>
                {orgForm.id ? (
                  <button type="button" onClick={() => setOrgForm(emptyOrgForm)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-5 border-t border-slate-200 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Bulk import organizations (JSON)</h3>
              <textarea
                value={orgImportJson}
                onChange={(e) => setOrgImportJson(e.target.value)}
                className="mt-2 min-h-28 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                placeholder='[{"name":"Org","address":"...","type":"volunteer","supervisor_name":"...","supervisor_phone":"+1...","languages":["en","es"],"bus_route":"Route 171","requirements":"None","shifts":[{"day_of_week":1,"start_time":"09:00","end_time":"13:00","slots":5}]}]'
              />
              <button
                type="button"
                onClick={() => void importOrgsFromJson()}
                className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Import org JSON
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Organizations ({orgs.length})</h2>
              <ul className="mt-3 space-y-2">
                {orgs.map((org) => (
                  <li key={org.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-sm font-semibold text-slate-900">{org.name}</p>
                    <p className="mt-1 text-xs text-slate-600">{org.address}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {org.type} · {org.languages.join(", ")} · {org.bus_route || "No route"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={() => editOrg(org)} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        Edit
                      </button>
                      <button type="button" onClick={() => void removeOrg(org.id)} className="rounded-lg border border-rose-300 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                        Remove
                      </button>
                      <button type="button" onClick={() => void loadOrgAnalytics(org.id)} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        Analytics
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {selectedOrgAnalytics ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="text-lg font-semibold text-slate-900">Org analytics: {selectedOrgAnalytics.org.name}</h3>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  <p>Total hours: {selectedOrgAnalytics.hours.total}</p>
                  <p>Verified: {selectedOrgAnalytics.hours.verified}</p>
                  <p>Pending: {selectedOrgAnalytics.hours.pending}</p>
                  <p>Rejected: {selectedOrgAnalytics.hours.rejected}</p>
                  <p>Verification rate: {(selectedOrgAnalytics.verification.rate * 100).toFixed(1)}%</p>
                  <p>Avg response: {selectedOrgAnalytics.verification.avg_response_minutes} min</p>
                  <p>Utilization: {selectedOrgAnalytics.capacity.utilization_percent}%</p>
                  <p>Waitlist: {selectedOrgAnalytics.capacity.waitlist_count}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {tab === "caseworkers" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-slate-900">Add caseworker</h2>
            <div className="mt-3 grid gap-2">
              <input value={newCaseworkerName} onChange={(e) => setNewCaseworkerName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Name" />
              <input value={newCaseworkerEmail} onChange={(e) => setNewCaseworkerEmail(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Email" />
              <input value={newCaseworkerPhone} onChange={(e) => setNewCaseworkerPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Phone" />
              <button type="button" onClick={() => void addCaseworker()} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                Add caseworker
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Caseworkers ({caseworkers.length})</h2>
              <ul className="mt-3 space-y-2">
                {caseworkers.map((row) => (
                  <li key={row.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p>{row.email}</p>
                    <p className="text-xs text-slate-500">Recipients: {caseworkerRecipientCounts.get(row.id) ?? row.recipient_count ?? 0}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Assign / Unassign recipients</h2>
              <div className="mt-2">
                <select value={selectedCaseworkerId} onChange={(e) => setSelectedCaseworkerId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {caseworkers.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-2 max-h-52 space-y-1 overflow-auto rounded-lg border border-slate-200 p-2">
                {recipients.map((recipient) => (
                  <label key={recipient.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={selectedRecipientIds.includes(recipient.id)} onChange={() => toggleRecipientSelection(recipient.id)} />
                    <span>{recipient.name}</span>
                    <span className="text-xs text-slate-500">({recipient.caseworker_id || "unassigned"})</span>
                  </label>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => void assignRecipients(false)} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                  Assign selected
                </button>
                <button type="button" onClick={() => void assignRecipients(true)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Unassign selected
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "recipients" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_1.25fr]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Register recipient</h2>
              <div className="mt-3 grid gap-2">
                <input value={registerName} onChange={(e) => setRegisterName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Full name" />
                <input value={registerPhone} onChange={(e) => setRegisterPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="+1 phone number" />
                <input value={registerCase4} onChange={(e) => setRegisterCase4(e.target.value)} maxLength={4} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Last 4 case digits" />
                <select value={registerLanguage} onChange={(e) => setRegisterLanguage(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {["en", "es", "hi", "ar", "pt", "pl", "ht", "bn", "ur", "zh", "ko"].map((code) => (
                    <option key={code} value={code}>
                      {code.toUpperCase()}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => void registerRecipient()} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                  Register recipient
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Bulk register recipients</h2>
              <p className="mt-1 text-xs text-slate-500">One line per recipient: name, phone, last4, language</p>
              <textarea
                value={bulkRegisterText}
                onChange={(e) => setBulkRegisterText(e.target.value)}
                className="mt-2 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                placeholder={"Maria Rodriguez,+19735551234,1234,es\nJuan Garcia,+19735555678,5678,en"}
              />
              <button
                type="button"
                onClick={() => void bulkRegisterRecipients()}
                className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Run bulk register
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Availability</h2>
              <div className="mt-2">
                <select value={availabilityRecipientId} onChange={(e) => void loadAvailability(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">Select recipient</option>
                  {recipients.map((recipient) => (
                    <option key={recipient.id} value={recipient.id}>
                      {recipient.name}
                    </option>
                  ))}
                </select>
              </div>
              <ul className="mt-3 space-y-1">
                {availabilityRows.map((row) => (
                  <li key={row.id} className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700">
                    Day {row.day_of_week} · {row.time_preference}
                  </li>
                ))}
                {!availabilityRows.length ? <li className="text-xs text-slate-500">No availability rows loaded.</li> : null}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap gap-2">
              <input value={recipientSearch} onChange={(e) => setRecipientSearch(e.target.value)} className="grow rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search recipients" />
              <select value={recipientStatus} onChange={(e) => setRecipientStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="all">All statuses</option>
                <option value="compliant">Compliant</option>
                <option value="on_track">On track</option>
                <option value="falling_behind">Falling behind</option>
                <option value="at_risk">At risk</option>
              </select>
              <select value={recipientLanguage} onChange={(e) => setRecipientLanguage(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="all">All languages</option>
                {["en", "es", "hi", "ar", "pt", "pl", "ht", "bn", "ur", "zh", "ko"].map((code) => (
                  <option key={code} value={code}>
                    {code.toUpperCase()}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void runApiRecipientSearch()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Search API
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchResults(null);
                  setSearchMeta("");
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear API Results
              </button>
            </div>
            {searchMeta ? <p className="mt-2 text-xs text-slate-500">{searchMeta}</p> : null}
            <ul className="mt-3 space-y-2">
              {recipientRowsForList.map((row) => (
                <li key={row.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <p className="font-semibold text-slate-900">{row.name}</p>
                  <p className="text-xs text-slate-600">
                    {row.phone} · {row.language.toUpperCase()} · status: {row.status}
                  </p>
                  <p className="text-xs text-slate-500">
                    verified {row.verified_hours_this_month}h · pending {row.pending_hours_this_month}h
                  </p>
                </li>
              ))}
              {!recipientRowsForList.length ? <li className="text-sm text-slate-600">No recipients match this filter.</li> : null}
            </ul>
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">Monthly report generator</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <select value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {monthOptions.map((label, index) => (
                <option key={label} value={String(index + 1)}>
                  {label}
                </option>
              ))}
            </select>
            <select value={reportYear} onChange={(e) => setReportYear(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {[today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1].map((year) => (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void loadReport()} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
              Load report
            </button>
            <button type="button" onClick={() => void exportReport("csv")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Export for State Reporting
            </button>
            <button type="button" onClick={() => void exportReport("json")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Export Spreadsheet
            </button>
            <button
              type="button"
              onClick={() => {
                setNotice("PDF endpoint is not exposed yet. Downloading CSV version of monthly report.");
                void exportReport("csv");
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Export Monthly Report (PDF)
            </button>
          </div>

          {monthlyReport ? (
            <div className="mt-4 rounded-xl border border-slate-200 p-3">
              <p className="text-sm text-slate-700">
                {monthOptions[monthlyReport.month - 1]} {monthlyReport.year} · recipients {monthlyReport.total_recipients} · compliant{" "}
                {monthlyReport.fully_compliant ?? 0} · at risk {monthlyReport.at_risk ?? 0}
              </p>
              <ul className="mt-2 max-h-64 space-y-1 overflow-auto">
                {monthlyReport.recipients.map((row) => (
                  <li key={`${row.name}-${row.last_4_case}`} className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700">
                    {row.name} · case {row.last_4_case} · verified {row.verified_hours} · {row.status}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      {tab === "messaging" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Bulk messaging</h2>
              <textarea
                value={bulkMessageText}
                onChange={(e) => setBulkMessageText(e.target.value)}
                className="mt-2 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="mt-2 max-h-48 space-y-1 overflow-auto rounded-lg border border-slate-200 p-2">
                {recipients.map((recipient) => (
                  <label key={recipient.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={bulkMessageRecipientIds.includes(recipient.id)}
                      onChange={() => toggleBulkMessageRecipient(recipient.id)}
                    />
                    <span>{recipient.name}</span>
                  </label>
                ))}
              </div>
              <button type="button" onClick={() => void sendBulkMessage()} className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                Send bulk message
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Schedule message</h2>
              <div className="mt-2 grid gap-2">
                <select value={scheduleRecipientId} onChange={(e) => setScheduleRecipientId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {recipients.map((recipient) => (
                    <option key={recipient.id} value={recipient.id}>
                      {recipient.name}
                    </option>
                  ))}
                </select>
                <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <textarea value={scheduleMessageText} onChange={(e) => setScheduleMessageText(e.target.value)} className="min-h-16 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="button" onClick={() => void scheduleMessage()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Schedule
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-slate-900">Scheduled messages ({scheduledMessages.length})</h2>
            <ul className="mt-3 space-y-2">
              {scheduledMessages.map((row) => (
                <li key={row.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-sm font-semibold text-slate-900">{row.users?.name ?? row.user_id}</p>
                  <p className="mt-1 text-xs text-slate-600">{row.message}</p>
                  <p className="mt-1 text-xs text-slate-500">{new Date(row.send_at).toLocaleString()}</p>
                  <button type="button" onClick={() => void cancelScheduledMessage(row.id)} className="mt-2 rounded-lg border border-rose-300 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                    Cancel
                  </button>
                </li>
              ))}
              {!scheduledMessages.length ? <li className="text-sm text-slate-600">No scheduled messages.</li> : null}
            </ul>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">Audit log</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={auditAction} onChange={(e) => setAuditAction(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Action filter" />
            <input value={auditEntityType} onChange={(e) => setAuditEntityType(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Entity type filter" />
            <button type="button" onClick={() => void runAuditQuery()} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
              Run query
            </button>
            <button type="button" onClick={() => void exportAllData()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Full data export
            </button>
          </div>
          <ul className="mt-3 space-y-2">
            {auditRows.map((row) => (
              <li key={row.id} className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{row.action}</p>
                <p className="text-xs text-slate-600">
                  {row.entity_type} · {new Date(row.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "shift_signups" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">Shift signups (Supabase direct read)</h2>
          {shiftSignupError ? (
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{shiftSignupError}</p>
          ) : null}
          <ul className="mt-3 space-y-2">
            {shiftSignups.map((row) => (
              <li key={row.id} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{row.users?.name ?? row.user_id}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {row.orgs?.name ?? row.org_id} · day {row.shifts?.day_of_week} · {row.shifts?.start_time}-{row.shifts?.end_time}
                </p>
              </li>
            ))}
            {!shiftSignups.length && !shiftSignupError ? <li className="text-sm text-slate-600">No active shift signups.</li> : null}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function AdminPage() {
  return (
    <AccessGate requiredRole="admin">
      <AdminContent />
    </AccessGate>
  );
}
