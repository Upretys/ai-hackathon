"use client";

import { AccessGate } from "@/components/access-gate";
import { useAuth, useLanguage } from "@/components/providers";
import { api } from "@/lib/api-client";
import { tx } from "@/lib/i18n";
import { RecipientDetail, RecipientHoursPayload } from "@/lib/types";
import { useEffect, useState } from "react";

function AdvocateContent() {
  const { locale } = useLanguage();
  const { session } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recipient, setRecipient] = useState<RecipientDetail | null>(null);
  const [hours, setHours] = useState<RecipientHoursPayload | null>(null);

  useEffect(() => {
    const recipientId = session?.linkedRecipientId;
    if (!recipientId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    Promise.all([api.getRecipient(recipientId), api.getRecipientHours(recipientId)])
      .then(([detail, hourLogs]) => {
        if (!active) {
          return;
        }
        setRecipient(detail);
        setHours(hourLogs);
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load advocate view.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [session?.linkedRecipientId]);

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">Loading portal...</div>;
  }

  if (!session?.linkedRecipientId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        {tx(locale, {
          en: "No recipient is linked to this advocate account yet.",
          es: "Aún no hay un beneficiario vinculado a esta cuenta de defensor."
        })}
      </div>
    );
  }

  if (error) {
    return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>;
  }

  if (!recipient || !hours) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {tx(locale, { en: "No data available.", es: "No hay datos disponibles." })}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">{tx(locale, { en: "Advocate Portal", es: "Portal del Defensor" })}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {tx(locale, {
            en: `Viewing status for ${recipient.name}.`,
            es: `Viendo estado de ${recipient.name}.`
          })}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-700">
          Verified: <span className="font-semibold">{recipient.month_progress.verified_hours}h</span> • Pending: {recipient.month_progress.pending_hours}h • Remaining: {recipient.month_progress.remaining}h
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">Recent logs</h2>
        <ul className="mt-2 space-y-1">
          {hours.data.slice(0, 10).map((log) => (
            <li key={log.id} className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700">
              {log.date} • {log.org_name} • {log.hours}h • {log.status}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function AdvocatePage() {
  return (
    <AccessGate requiredRole="advocate">
      <AdvocateContent />
    </AccessGate>
  );
}
