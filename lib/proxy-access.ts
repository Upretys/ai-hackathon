"use client";

export type ProxyActionType =
  | "proxy_granted"
  | "proxy_revoked"
  | "view_status"
  | "confirm_hours"
  | "request_help"
  | "other";

export interface ProxyAccessEntry {
  id: string;
  recipientId: string;
  advocateName: string;
  advocatePhone: string;
  accessCode: string;
  active: boolean;
  createdAt: string;
  createdByCaseworkerId?: string;
  createdByCaseworkerName?: string;
  revokedAt?: string;
}

export interface ProxyActionLog {
  id: string;
  proxyId: string;
  recipientId: string;
  action: ProxyActionType;
  detail: string;
  createdAt: string;
  actorName?: string;
}

const ACCESS_KEY = "passaic_advocate_access_v1";
const ACTION_KEY = "passaic_proxy_actions_v1";

const readLocal = <T,>(key: string): T[] => {
  if (typeof window === "undefined") {
    return [];
  }
  const raw = window.localStorage.getItem(key);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

const writeLocal = <T,>(key: string, value: T[]) => {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
};

const normalizePhone = (value: string) => value.replace(/[^\d]/g, "");
const normalizeCode = (value: string) => value.replace(/[^\d]/g, "");

export const listProxyAccess = (): ProxyAccessEntry[] =>
  readLocal<ProxyAccessEntry>(ACCESS_KEY).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

export const listProxyActions = (recipientId?: string): ProxyActionLog[] =>
  readLocal<ProxyActionLog>(ACTION_KEY)
    .filter((row) => (recipientId ? row.recipientId === recipientId : true))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export const generateProxyAccessCode = () => String(Math.floor(100000 + Math.random() * 900000));

export const grantProxyAccess = (payload: {
  recipientId: string;
  advocateName: string;
  advocatePhone: string;
  createdByCaseworkerId?: string;
  createdByCaseworkerName?: string;
  accessCode?: string;
}): ProxyAccessEntry => {
  const next: ProxyAccessEntry = {
    id: `proxy-${Date.now()}`,
    recipientId: payload.recipientId,
    advocateName: payload.advocateName.trim(),
    advocatePhone: payload.advocatePhone.trim(),
    accessCode: normalizeCode(payload.accessCode ?? generateProxyAccessCode()),
    active: true,
    createdAt: new Date().toISOString(),
    createdByCaseworkerId: payload.createdByCaseworkerId,
    createdByCaseworkerName: payload.createdByCaseworkerName
  };

  const existing = listProxyAccess();
  writeLocal(ACCESS_KEY, [next, ...existing]);
  return next;
};

export const revokeProxyAccess = (proxyId: string): ProxyAccessEntry | null => {
  const existing = listProxyAccess();
  let updated: ProxyAccessEntry | null = null;
  const next = existing.map((row) => {
    if (row.id !== proxyId) {
      return row;
    }
    updated = {
      ...row,
      active: false,
      revokedAt: new Date().toISOString()
    };
    return updated;
  });

  writeLocal(ACCESS_KEY, next);
  return updated;
};

export const findActiveProxyAccess = (phone: string, accessCode: string): ProxyAccessEntry | null => {
  const normalizedPhone = normalizePhone(phone);
  const normalizedCode = normalizeCode(accessCode);
  const match = listProxyAccess().find(
    (entry) =>
      entry.active &&
      normalizePhone(entry.advocatePhone) === normalizedPhone &&
      normalizeCode(entry.accessCode) === normalizedCode
  );
  return match ?? null;
};

export const appendProxyAction = (payload: {
  proxyId: string;
  recipientId: string;
  action: ProxyActionType;
  detail: string;
  actorName?: string;
}): ProxyActionLog => {
  const next: ProxyActionLog = {
    id: `proxy-action-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    proxyId: payload.proxyId,
    recipientId: payload.recipientId,
    action: payload.action,
    detail: payload.detail,
    createdAt: new Date().toISOString(),
    actorName: payload.actorName
  };
  const existing = listProxyActions();
  writeLocal(ACTION_KEY, [next, ...existing]);
  return next;
};

export const getProxyAccessById = (proxyId: string): ProxyAccessEntry | null => {
  const match = listProxyAccess().find((entry) => entry.id === proxyId);
  return match ?? null;
};
