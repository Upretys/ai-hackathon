"use client";

import { useAuth, useLanguage } from "@/components/providers";
import { demoCredentialHints, demoCredentialValues } from "@/lib/auth-client";
import { t, tx } from "@/lib/i18n";
import { AuthRole } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type LoginRole = "recipient" | "caseworker" | "admin";

const roleFromParam = (value: string | null): LoginRole => {
  if (value === "caseworker" || value === "admin" || value === "recipient") {
    return value;
  }
  return "recipient";
};

const nextRouteForRole = (role: AuthRole) => {
  if (role === "recipient") {
    return "/my-hours";
  }
  if (role === "caseworker") {
    return "/dashboard";
  }
  if (role === "admin") {
    return "/admin";
  }
  return "/opportunities";
};

export default function LoginPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const { session, signInRecipient, signInCaseworker, signInAdmin } = useAuth();

  const [role, setRole] = useState<LoginRole>("recipient");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientCase4, setRecipientCase4] = useState("");

  const [caseworkerEmail, setCaseworkerEmail] = useState("");
  const [caseworkerPassword, setCaseworkerPassword] = useState("");

  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  useEffect(() => {
    if (!session) {
      return;
    }
    router.replace(nextRouteForRole(session.role));
  }, [router, session]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const search = new URLSearchParams(window.location.search);
    setRole(roleFromParam(search.get("role")));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setWorking(true);

    try {
      if (role === "recipient") {
        const result = await signInRecipient({
          phone: recipientPhone,
          last4Case: recipientCase4
        });
        if (!result.ok || !result.session) {
          setError(result.error ?? t(locale, "loginFailed"));
          return;
        }
        router.push(nextRouteForRole(result.session.role));
        return;
      }

      if (role === "caseworker") {
        const result = await signInCaseworker({
          email: caseworkerEmail,
          password: caseworkerPassword
        });
        if (!result.ok || !result.session) {
          setError(result.error ?? t(locale, "loginFailed"));
          return;
        }
        router.push(nextRouteForRole(result.session.role));
        return;
      }

      const result = await signInAdmin({
        email: adminEmail,
        password: adminPassword
      });
      if (!result.ok || !result.session) {
        setError(result.error ?? t(locale, "loginFailed"));
        return;
      }
      router.push(nextRouteForRole(result.session.role));
    } finally {
      setWorking(false);
    }
  };

  const fillDemoCredentials = () => {
    if (role === "recipient" && demoCredentialValues.recipient) {
      setRecipientPhone(demoCredentialValues.recipient.phone);
      setRecipientCase4(demoCredentialValues.recipient.last4Case);
      setError("");
      return;
    }
    if (role === "caseworker" && demoCredentialValues.caseworker) {
      setCaseworkerEmail(demoCredentialValues.caseworker.email);
      setCaseworkerPassword(demoCredentialValues.caseworker.password);
      setError("");
      return;
    }
    if (role === "admin" && demoCredentialValues.admin) {
      setAdminEmail(demoCredentialValues.admin.email);
      setAdminPassword(demoCredentialValues.admin.password);
      setError("");
      return;
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-900">{t(locale, "signIn")}</h1>
        <p className="mt-2 text-sm text-slate-600">{t(locale, "friendlySecureSignIn")}</p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "recipient", label: tx(locale, { en: "SNAP User", es: "Usuario SNAP" }) },
            { id: "caseworker", label: t(locale, "caseworker") },
            { id: "admin", label: t(locale, "countyAdmin") }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRole(item.id as LoginRole)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                role === item.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Use demo credentials
            </button>
          </div>

          {role === "recipient" && (
            <>
              <input
                value={recipientPhone}
                onChange={(event) => setRecipientPhone(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "phoneNumber")}
                type="tel"
                required
              />
              <input
                value={recipientCase4}
                onChange={(event) => setRecipientCase4(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "last4CaseDigits")}
                maxLength={4}
                required
              />
            </>
          )}

          {role === "caseworker" && (
            <>
              <input
                value={caseworkerEmail}
                onChange={(event) => setCaseworkerEmail(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "caseworkerEmail")}
                type="email"
                required
              />
              <input
                value={caseworkerPassword}
                onChange={(event) => setCaseworkerPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "password")}
                type="password"
                required
              />
              <p className="text-xs text-slate-500">{t(locale, "passwordPolicy")}</p>
            </>
          )}

          {role === "admin" && (
            <>
              <input
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "adminEmail")}
                type="email"
                required
              />
              <input
                value={adminPassword}
                onChange={(event) => setAdminPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={t(locale, "password")}
                type="password"
                required
              />
              <p className="text-xs text-slate-500">{t(locale, "passwordPolicy")}</p>
            </>
          )}

          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={working}
            className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {working ? t(locale, "signingIn") : t(locale, "signIn")}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
        <p className="font-semibold text-slate-900">Demo setup</p>
        <p className="mt-1">{demoCredentialHints.recipient}</p>
        <p className="mt-1">{demoCredentialHints.caseworker}</p>
        <p className="mt-1">{demoCredentialHints.admin}</p>
      </div>
    </section>
  );
}
