"use client";

import { useAuth, useLanguage } from "@/components/providers";
import { t } from "@/lib/i18n";
import Link from "next/link";

interface AccessGateProps {
  requiredRole: "recipient" | "caseworker" | "admin" | "advocate";
  children: React.ReactNode;
}

export const AccessGate = ({ requiredRole, children }: AccessGateProps) => {
  const { role } = useAuth();
  const { locale } = useLanguage();
  const trGate = (en: string, es: string) => (locale === "en" ? en : es);
  const requiredRoleLabel =
    requiredRole === "recipient"
      ? t(locale, "recipient")
      : requiredRole === "caseworker"
        ? t(locale, "caseworker")
        : requiredRole === "admin"
          ? t(locale, "countyAdmin")
          : t(locale, "advocate");

  const allowed =
    role === requiredRole ||
    (role === "admin" && (requiredRole === "caseworker" || requiredRole === "advocate" || requiredRole === "admin"));
  if (allowed) {
    return <>{children}</>;
  }

  return (
    <section className="mx-auto mt-8 max-w-xl rounded-2xl border border-orange-200 bg-white p-6 shadow-sm">
      <h2 className="font-display text-xl font-bold text-surface-900">{t(locale, "signIn")}</h2>
      <p className="mt-2 text-sm text-surface-700">
        {trGate("This area is protected. Please sign in with a", "Esta área está protegida. Inicia sesión con una cuenta de")}{" "}
        {requiredRoleLabel}.
      </p>
      <Link
        href={`/login?role=${requiredRole}`}
        className="mt-4 inline-flex rounded-xl bg-surface-900 px-4 py-2 text-sm font-semibold text-white hover:bg-surface-800"
      >
        {trGate("Go to Login", "Ir a Iniciar Sesión")}
      </Link>
    </section>
  );
};
