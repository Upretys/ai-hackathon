"use client";

import { api } from "@/lib/api-client";
import { AuthSession } from "@/lib/types";

export interface RecipientLoginInput {
  phone: string;
  last4Case: string;
}

export interface CaseworkerLoginInput {
  email: string;
  password: string;
}

export interface AdminLoginInput {
  email: string;
  password: string;
}

export interface AdvocateLoginInput {
  phone: string;
  accessCode: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
}

interface DemoRecipientCredential {
  id: string;
  name: string;
  phone: string;
  last4Case: string;
}

interface DemoCaseworkerCredential {
  id: string;
  name: string;
  email: string;
  password: string;
}

const normalizePhone = (value: string) => value.replace(/[^\d]/g, "");
const normalizeDigits = (value: string) => value.replace(/[^\d]/g, "");
const normalizeEmail = (value: string) => value.trim().toLowerCase();

const strongPassword = (value: string) =>
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/.test(value);

const parseJsonMap = (value: string | undefined): Record<string, string> => {
  if (!value) {
    return {};
  }
  try {
    const parsed = JSON.parse(value) as Record<string, string>;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed)
        .filter(([k, v]) => typeof k === "string" && typeof v === "string")
        .map(([k, v]) => [k.toLowerCase(), v])
    );
  } catch {
    return {};
  }
};

const parseDemoRecipients = (value: string | undefined): DemoRecipientCredential[] => {
  if (!value) {
    return [];
  }
  try {
    const parsed = JSON.parse(value) as Array<Partial<DemoRecipientCredential>>;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((entry, index) => ({
        id: entry.id?.trim() || `demo-recipient-${index + 1}`,
        name: entry.name?.trim() || `Demo Recipient ${index + 1}`,
        phone: entry.phone?.trim() || "",
        last4Case: entry.last4Case?.trim() || ""
      }))
      .filter((entry) => entry.phone && entry.last4Case);
  } catch {
    return [];
  }
};

const parseDemoCaseworkers = (value: string | undefined): DemoCaseworkerCredential[] => {
  if (!value) {
    return [];
  }
  try {
    const parsed = JSON.parse(value) as Array<Partial<DemoCaseworkerCredential>>;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((entry, index) => ({
        id: entry.id?.trim() || `demo-caseworker-${index + 1}`,
        name: entry.name?.trim() || `Demo Caseworker ${index + 1}`,
        email: entry.email?.trim() || "",
        password: entry.password?.trim() || ""
      }))
      .filter((entry) => entry.email && entry.password);
  } catch {
    return [];
  }
};

const nameFromEmail = (email: string) => {
  const base = normalizeEmail(email).split("@")[0] ?? "caseworker";
  return base
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const defaultDemoRecipients: DemoRecipientCredential[] = [
  { id: "demo-recipient-1", name: "Ana Martinez", phone: "+19735550150", last4Case: "1452" },
  { id: "demo-recipient-2", name: "Luis Rivera", phone: "+19735550151", last4Case: "2784" }
];

const defaultDemoCaseworkers: DemoCaseworkerCredential[] = [
  {
    id: "demo-caseworker-1",
    name: "Jane Doe",
    email: "jane.doe@passaic.gov",
    password: "Caseworker#100!"
  },
  {
    id: "demo-caseworker-2",
    name: "Jordan Diaz",
    email: "jordan.diaz@passaic.gov",
    password: "Caseworker#100!"
  }
];

const enableDemoSignIn = process.env.NEXT_PUBLIC_ENABLE_DEMO_SIGNIN !== "false";
const demoRecipients = parseDemoRecipients(process.env.NEXT_PUBLIC_DEMO_RECIPIENTS_JSON);
const demoCaseworkers = parseDemoCaseworkers(process.env.NEXT_PUBLIC_DEMO_CASEWORKERS_JSON);

const activeDemoRecipients = demoRecipients.length ? demoRecipients : defaultDemoRecipients;
const activeDemoCaseworkers = demoCaseworkers.length ? demoCaseworkers : defaultDemoCaseworkers;

const caseworkerPasswordMap = parseJsonMap(process.env.NEXT_PUBLIC_CASEWORKER_PASSWORDS);
const defaultCaseworkerPassword = process.env.NEXT_PUBLIC_CASEWORKER_DEFAULT_PASSWORD ?? "";

const adminEmail = normalizeEmail(process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "admin@passaic.gov");
const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? "Admin#2026!";
const adminName = process.env.NEXT_PUBLIC_ADMIN_NAME ?? "County Admin";

const findDemoRecipient = (phone: string, caseDigits: string): DemoRecipientCredential | undefined =>
  activeDemoRecipients.find(
    (recipient) =>
      normalizePhone(recipient.phone) === phone &&
      normalizeDigits(recipient.last4Case).slice(-4) === caseDigits
  );

const findDemoCaseworker = (email: string, password: string): DemoCaseworkerCredential | undefined =>
  activeDemoCaseworkers.find(
    (caseworker) => normalizeEmail(caseworker.email) === email && caseworker.password === password
  );

const caseworkerPasswordMatch = (email: string, password: string): boolean => {
  const exact = caseworkerPasswordMap[email];
  if (exact) {
    return password === exact;
  }
  return Boolean(defaultCaseworkerPassword && password === defaultCaseworkerPassword);
};

export const authClient = {
  async signInRecipient(input: RecipientLoginInput): Promise<AuthResult> {
    const phone = normalizePhone(input.phone);
    const caseDigits = normalizeDigits(input.last4Case).slice(-4);

    if (phone.length < 10 || caseDigits.length !== 4) {
      return { ok: false, error: "Use full phone number and 4 case digits." };
    }

    if (enableDemoSignIn) {
      const demoMatch = findDemoRecipient(phone, caseDigits);
      if (demoMatch) {
        return {
          ok: true,
          session: {
            role: "recipient",
            id: demoMatch.id,
            userName: demoMatch.name,
            emailOrPhone: demoMatch.phone
          }
        };
      }
    }

    try {
      const recipients = await api.getRecipients();
      const match = recipients.find(
        (recipient) =>
          normalizePhone(recipient.phone) === phone &&
          normalizeDigits(recipient.last_4_case ?? "").slice(-4) === caseDigits
      );
      if (!match) {
        return { ok: false, error: "We could not verify that EBT profile." };
      }
      return {
        ok: true,
        session: {
          role: "recipient",
          id: match.id,
          userName: match.name,
          emailOrPhone: match.phone
        }
      };
    } catch {
      return {
        ok: false,
        error: enableDemoSignIn
          ? "API unavailable and demo recipient did not match."
          : "Unable to reach backend."
      };
    }
  },

  async signInCaseworker(input: CaseworkerLoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const password = input.password.trim();

    if (!email.includes("@") || password.length < 8) {
      return {
        ok: false,
        error: "Use a valid caseworker email and password."
      };
    }

    if (enableDemoSignIn) {
      const demoMatch = findDemoCaseworker(email, password);
      if (demoMatch) {
        return {
          ok: true,
          session: {
            role: "caseworker",
            id: demoMatch.id,
            userName: demoMatch.name,
            emailOrPhone: demoMatch.email
          }
        };
      }
    }

    if (caseworkerPasswordMatch(email, password)) {
      return {
        ok: true,
        session: {
          role: "caseworker",
          id: `cw-${email.replace(/[^a-z0-9]+/g, "-")}`,
          userName: nameFromEmail(email),
          emailOrPhone: email
        }
      };
    }

    try {
      const caseworkers = await api.getCaseworkers();
      const match = caseworkers.find((row) => normalizeEmail(row.email) === email);
      if (!match) {
        return { ok: false, error: "Caseworker account not found." };
      }
      if (!caseworkerPasswordMatch(email, password)) {
        return { ok: false, error: "Caseworker password is incorrect." };
      }
      return {
        ok: true,
        session: {
          role: "caseworker",
          id: match.id,
          userName: match.name,
          emailOrPhone: match.email
        }
      };
    } catch {
      return {
        ok: false,
        error: enableDemoSignIn
          ? "API unavailable and demo caseworker did not match."
          : "Unable to reach backend."
      };
    }
  },

  async signInAdmin(input: AdminLoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const password = input.password.trim();

    if (!strongPassword(password)) {
      return { ok: false, error: "Admin password must be strong." };
    }
    if (email !== adminEmail || password !== adminPassword) {
      return { ok: false, error: "Admin credentials are invalid." };
    }

    return {
      ok: true,
      session: {
        role: "admin",
        id: "admin",
        userName: adminName,
        emailOrPhone: adminEmail
      }
    };
  },

  async signInAdvocate(input: AdvocateLoginInput): Promise<AuthResult> {
    const phone = normalizePhone(input.phone);
    const code = normalizeDigits(input.accessCode);
    if (phone.length < 10 || code.length !== 6) {
      return { ok: false, error: "Use advocate phone + 6-digit code." };
    }

    const raw =
      typeof window !== "undefined"
        ? window.localStorage.getItem("passaic_advocate_access_v1")
        : null;
    let entries: Array<{
      id: string;
      recipientId: string;
      advocateName: string;
      advocatePhone: string;
      accessCode: string;
      active: boolean;
    }> = [];

    if (raw) {
      try {
        entries = JSON.parse(raw) as typeof entries;
      } catch {
        entries = [];
      }
    }

    const match = entries.find(
      (entry) =>
        entry.active &&
        normalizePhone(entry.advocatePhone) === phone &&
        entry.accessCode === code
    );

    if (!match) {
      return { ok: false, error: "Advocate credentials are invalid." };
    }

    return {
      ok: true,
      session: {
        role: "advocate",
        id: match.id,
        userName: match.advocateName,
        emailOrPhone: match.advocatePhone,
        linkedRecipientId: match.recipientId
      }
    };
  }
};

export const demoCredentialHints = {
  recipient: enableDemoSignIn
    ? `Demo recipient: ${activeDemoRecipients[0]?.phone ?? "N/A"} + case ${activeDemoRecipients[0]?.last4Case ?? "N/A"}`
    : "Use recipient phone + last 4 case digits from your database.",
  caseworker: enableDemoSignIn
    ? `Demo caseworker: ${activeDemoCaseworkers[0]?.email ?? "N/A"} / ${activeDemoCaseworkers[0]?.password ?? "N/A"}`
    : "Use caseworker email and configured password map.",
  admin: "Set NEXT_PUBLIC_ADMIN_EMAIL and NEXT_PUBLIC_ADMIN_PASSWORD in .env.local.",
  advocate: "Advocate access is optional and local to this frontend unless backend auth is added."
};

export const demoCredentialValues = {
  recipient: activeDemoRecipients[0]
    ? {
        phone: activeDemoRecipients[0].phone,
        last4Case: activeDemoRecipients[0].last4Case
      }
    : null,
  caseworker: activeDemoCaseworkers[0]
    ? {
        email: activeDemoCaseworkers[0].email,
        password: activeDemoCaseworkers[0].password
      }
    : null,
  admin: adminEmail && adminPassword
    ? {
        email: adminEmail,
        password: adminPassword
      }
    : null
};
