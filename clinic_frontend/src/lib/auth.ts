"use client";

import { useSyncExternalStore } from "react";

export interface AuthUser {
  id: number;
  username: string;
  is_staff: boolean;
}

export interface AuthSession {
  access: string;
  refresh: string;
  user: AuthUser;
}

const STORAGE_KEY = "careplus_staff_auth";
const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cachedSession: AuthSession | null = null;

function notify() {
  listeners.forEach((cb) => cb());
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) callback();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(callback);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot(): AuthSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedSession;
  cachedRaw = raw;
  if (!raw) {
    cachedSession = null;
    return null;
  }
  try {
    cachedSession = JSON.parse(raw) as AuthSession;
  } catch {
    cachedSession = null;
  }
  return cachedSession;
}

function getServerSnapshot(): AuthSession | null {
  return null;
}

export function getAccessToken(): string | null {
  return getSnapshot()?.access ?? null;
}

export function saveAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(session);
  window.localStorage.setItem(STORAGE_KEY, serialized);
  cachedRaw = serialized;
  cachedSession = session;
  notify();
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  cachedRaw = null;
  cachedSession = null;
  notify();
}

export function useAuth(): AuthSession | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
