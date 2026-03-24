"use client";

import {
  AdminLoginInput,
  AdvocateLoginInput,
  authClient,
  AuthResult,
  CaseworkerLoginInput,
  RecipientLoginInput
} from "@/lib/auth-client";
import { AuthRole, AuthSession, Locale } from "@/lib/types";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

interface LanguageState {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

interface AuthState {
  role: AuthRole;
  session: AuthSession | null;
  userName: string;
  signInRecipient: (input: RecipientLoginInput) => Promise<AuthResult>;
  signInCaseworker: (input: CaseworkerLoginInput) => Promise<AuthResult>;
  signInAdmin: (input: AdminLoginInput) => Promise<AuthResult>;
  signInAdvocate: (input: AdvocateLoginInput) => Promise<AuthResult>;
  signOut: () => void;
}

const LanguageContext = createContext<LanguageState | null>(null);
const AuthContext = createContext<AuthState | null>(null);

const LOCALE_KEY = "passaic_locale_v2";
const AUTH_KEY = "passaic_auth_v2";

const SESSION_TTL_MS: Record<Exclude<AuthRole, "guest">, number> = {
  recipient: 12 * 60 * 60 * 1000,
  advocate: 8 * 60 * 60 * 1000,
  caseworker: 8 * 60 * 60 * 1000,
  admin: 4 * 60 * 60 * 1000
};

const supportedLocales: Locale[] = ["en", "es", "hi", "ar", "pt", "pl", "ht", "bn", "ur", "zh", "ko"];
const rtlLocales: Locale[] = ["ar", "ur"];

const normalizeLocale = (value?: string | null): Locale | null => {
  if (!value) {
    return null;
  }
  const short = value.split("-")[0].toLowerCase();
  return supportedLocales.includes(short as Locale) ? (short as Locale) : null;
};

const persistSession = (session: AuthSession) => {
  if (typeof window === "undefined") {
    return;
  }
  const expiresAt = Date.now() + SESSION_TTL_MS[session.role];
  window.localStorage.setItem(AUTH_KEY, JSON.stringify({ session, expiresAt }));
};

export const AppProviders = ({ children }: { children: React.ReactNode }) => {
  const [locale, setLocale] = useState<Locale>("en");
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedLocale = normalizeLocale(window.localStorage.getItem(LOCALE_KEY));
    if (savedLocale) {
      setLocale(savedLocale);
    } else {
      const detected = [window.navigator.language, ...(window.navigator.languages ?? [])]
        .map((entry) => normalizeLocale(entry))
        .find((entry): entry is Locale => Boolean(entry));
      if (detected) {
        setLocale(detected);
        window.localStorage.setItem(LOCALE_KEY, detected);
      }
    }

    const rawAuth = window.localStorage.getItem(AUTH_KEY);
    if (!rawAuth) {
      return;
    }

    try {
      const parsed = JSON.parse(rawAuth) as { session?: AuthSession; expiresAt?: number };
      if (parsed.session && parsed.expiresAt && parsed.expiresAt > Date.now()) {
        setSession(parsed.session);
      } else {
        window.localStorage.removeItem(AUTH_KEY);
      }
    } catch {
      window.localStorage.removeItem(AUTH_KEY);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    document.documentElement.lang = locale;
    document.documentElement.dir = rtlLocales.includes(locale) ? "rtl" : "ltr";
  }, [locale]);

  const languageValue = useMemo(
    () => ({
      locale,
      setLocale: (next: Locale) => {
        setLocale(next);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(LOCALE_KEY, next);
        }
      }
    }),
    [locale]
  );

  const authValue = useMemo<AuthState>(
    () => ({
      role: session?.role ?? "guest",
      session,
      userName: session?.userName ?? "Guest",
      signInRecipient: async (input) => {
        const result = await authClient.signInRecipient(input);
        if (result.ok && result.session) {
          setSession(result.session);
          persistSession(result.session);
        }
        return result;
      },
      signInCaseworker: async (input) => {
        const result = await authClient.signInCaseworker(input);
        if (result.ok && result.session) {
          setSession(result.session);
          persistSession(result.session);
        }
        return result;
      },
      signInAdmin: async (input) => {
        const result = await authClient.signInAdmin(input);
        if (result.ok && result.session) {
          setSession(result.session);
          persistSession(result.session);
        }
        return result;
      },
      signInAdvocate: async (input) => {
        const result = await authClient.signInAdvocate(input);
        if (result.ok && result.session) {
          setSession(result.session);
          persistSession(result.session);
        }
        return result;
      },
      signOut: () => {
        setSession(null);
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(AUTH_KEY);
        }
      }
    }),
    [session]
  );

  return (
    <LanguageContext.Provider value={languageValue}>
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within AppProviders.");
  }
  return ctx;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AppProviders.");
  }
  return ctx;
};
