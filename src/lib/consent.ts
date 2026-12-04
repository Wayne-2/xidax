"use client";

export type ConsentValue = "accepted" | "declined";

const CONSENT_KEY = "genericpcs.consent";
const CONSENT_COOKIE = "genericpcs.consent";
const OPTIONAL_DRAFT_PREFIX = "genericpcs.form.";
const CATALOG_PREFIX = "catalog:";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export const CONSENT_EVENT = "genericpcs:consent";

/** Reads the saved choice from the cookie, then localStorage. */
export function readConsent(): ConsentValue | null {
  if (typeof window === "undefined") return null;

  try {
    const match = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${CONSENT_COOKIE}=`));
    const fromCookie = match?.slice(CONSENT_COOKIE.length + 1);
    if (fromCookie === "accepted" || fromCookie === "declined") {
      return fromCookie;
    }
  } catch {
    // Ignore cookie access errors.
  }

  try {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    if (stored === "accepted" || stored === "declined") return stored;
  } catch {
    // Ignore storage access errors.
  }

  return null;
}

export function hasConsent(): boolean {
  return readConsent() === "accepted";
}

export function writeConsent(value: ConsentValue): void {
  if (typeof window === "undefined") return;

  try {
    document.cookie = `${CONSENT_COOKIE}=${value}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  } catch {
    // Ignore cookie access errors.
  }

  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Ignore storage access errors.
  }

  if (value === "declined") clearOptionalStorage();

  try {
    window.dispatchEvent(new CustomEvent<ConsentValue>(CONSENT_EVENT, { detail: value }));
  } catch {
    // Ignore event errors.
  }
}

/** Clears the saved choice so the consent banner can be shown again. */
export function clearConsent(): void {
  if (typeof window === "undefined") return;

  try {
    document.cookie = `${CONSENT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  } catch {
    // Ignore cookie access errors.
  }

  try {
    window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Ignore storage access errors.
  }

  try {
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: null }));
  } catch {
    // Ignore event errors.
  }
}

/** Removes cached optional data (form drafts, catalog copies) on decline. */
export function clearOptionalStorage(): void {
  if (typeof window === "undefined") return;

  for (const store of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = window[store];
      const keys: string[] = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (
          key &&
          (key.startsWith(OPTIONAL_DRAFT_PREFIX) || key.startsWith(CATALOG_PREFIX))
        ) {
          keys.push(key);
        }
      }
      keys.forEach((key) => storage.removeItem(key));
    } catch {
      // Ignore storage access errors.
    }
  }
}

export function onConsentChange(
  listener: (value: ConsentValue) => void
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const handler = (event: Event) => {
    const value = (event as CustomEvent<ConsentValue>).detail;
    if (value === "accepted" || value === "declined") listener(value);
  };

  window.addEventListener(CONSENT_EVENT, handler);
  return () => window.removeEventListener(CONSENT_EVENT, handler);
}
