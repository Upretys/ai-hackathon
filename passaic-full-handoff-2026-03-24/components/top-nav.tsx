"use client";

import { useAuth, useLanguage } from "@/components/providers";
import { localeOptions, t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const TopNav = () => {
  const pathname = usePathname();
  const { locale, setLocale } = useLanguage();
  const { role, userName, signOut } = useAuth();

  const roleLabel =
    role === "recipient"
      ? t(locale, "recipient")
      : role === "caseworker"
        ? t(locale, "caseworker")
        : role === "admin"
          ? t(locale, "countyAdmin")
          : role === "advocate"
            ? t(locale, "advocate")
            : t(locale, "guest");

  const navItems = [
    { href: "/opportunities", label: t(locale, "opportunityBrowser"), visible: true },
    { href: "/my-hours", label: t(locale, "myHours"), visible: role === "recipient" || role === "admin" },
    {
      href: "/dashboard",
      label: t(locale, "caseworkerDashboard"),
      visible: role === "caseworker" || role === "admin"
    },
    { href: "/admin", label: t(locale, "adminPanel"), visible: role === "admin" }
  ].filter((item) => item.visible);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-gradient-to-r from-white/96 via-white/92 to-teal-50/60 shadow-[0_8px_18px_rgba(12,23,20,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/opportunities" className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-900">
            {t(locale, "appName")}
          </Link>
          <select
            value={locale}
            onChange={(event) => setLocale(event.target.value as typeof locale)}
            className="rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-semibold text-slate-900 shadow-sm"
            aria-label={t(locale, "language")}
          >
            {localeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex flex-wrap gap-2">
          {navItems.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                  active
                    ? "border-teal-700 bg-gradient-to-r from-teal-700 to-emerald-700 text-white shadow-sm"
                    : "border-slate-200 bg-white/90 text-slate-800 hover:border-teal-200 hover:bg-teal-50"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="rounded-full border border-slate-300 bg-white/80 px-2 py-1 font-semibold text-slate-700 shadow-sm">
            {roleLabel}: {userName}
          </span>
          {role === "guest" ? (
            <Link href="/login" className="rounded-full bg-gradient-to-r from-slate-800 to-slate-900 px-3 py-1 font-semibold text-white shadow-sm hover:from-slate-700 hover:to-slate-800">
              {t(locale, "login")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={signOut}
              className="rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-3 py-1 font-semibold text-white shadow-sm hover:from-orange-600 hover:to-amber-600"
            >
              {t(locale, "signOut")}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
