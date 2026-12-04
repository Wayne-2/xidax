"use client";

import { hasConsent } from "@/lib/consent";

const DRAFT_PREFIX = "genericpcs.form.";

function scopedKey(scope: string, id: string): string {
  return `${DRAFT_PREFIX}${scope}:${id}`;
}

/** Reads an account-scoped form draft. Returns null when storage is not allowed. */
export function readDraft<T>(scope: string, id: string): T | null {
  if (typeof window === "undefined" || !hasConsent()) return null;

  try {
    const raw = window.localStorage.getItem(scopedKey(scope, id));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Saves an account-scoped form draft, only with optional-storage consent. */
export function saveDraft<T>(scope: string, id: string, value: T): void {
  if (typeof window === "undefined" || !hasConsent()) return;

  try {
    window.localStorage.setItem(scopedKey(scope, id), JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode errors.
  }
}

export function clearDraft(scope: string, id: string): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(scopedKey(scope, id));
  } catch {
    // Ignore storage access errors.
  }
}

export function draftKey(scope: string, id: string): string {
  return scopedKey(scope, id);
}
