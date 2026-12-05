import { useSyncExternalStore } from "react";
import { INITIAL_DEMO_CONTACTS } from "@/lib/demo-data";
import type { TrustedContact } from "@/types";

const CONTACTS_STORAGE_KEY = "safeshift_trusted_contacts_v1";
const CONTACTS_EVENT = "safeshift-trusted-contacts-storage";

let lastRaw: string | null = null;
let lastParsed: TrustedContact[] = INITIAL_DEMO_CONTACTS;

function notifyContactsChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONTACTS_EVENT));
  }
}

function subscribeContacts(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(CONTACTS_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CONTACTS_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function loadLocalTrustedContacts(): TrustedContact[] {
  if (typeof window === "undefined") return INITIAL_DEMO_CONTACTS;
  try {
    const raw = window.localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) {
      lastRaw = null;
      lastParsed = INITIAL_DEMO_CONTACTS;
      return INITIAL_DEMO_CONTACTS;
    }
    if (raw === lastRaw) {
      return lastParsed;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? (parsed as TrustedContact[])
      : INITIAL_DEMO_CONTACTS;
    lastRaw = raw;
    lastParsed = list;
    return list;
  } catch {
    return INITIAL_DEMO_CONTACTS;
  }
}

export function useLocalTrustedContacts(): TrustedContact[] {
  return useSyncExternalStore(
    subscribeContacts,
    loadLocalTrustedContacts,
    () => INITIAL_DEMO_CONTACTS
  );
}

export function saveLocalTrustedContacts(contacts: TrustedContact[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    notifyContactsChange();
    return true;
  } catch {
    return false;
  }
}

export function resetLocalTrustedContacts(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(CONTACTS_STORAGE_KEY);
    lastRaw = null;
    lastParsed = INITIAL_DEMO_CONTACTS;
    notifyContactsChange();
    return true;
  } catch {
    return false;
  }
}
