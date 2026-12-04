"use client";

import { hasConsent } from "@/lib/consent";

type CacheEntry<T> = { value: T; expiresAt: number };

const memory = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();
const DEFAULT_TTL_MS = 2 * 60_000;
// localStorage is ~5 MB; keep single catalog entries comfortably under it.
const MAX_ENTRY_CHARS = 1_500_000;

function readStored<T>(key: string): CacheEntry<T> | null {
  if (typeof window === "undefined" || !hasConsent()) return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStored<T>(key: string, entry: CacheEntry<T>): void {
  if (typeof window === "undefined" || !hasConsent()) return;

  try {
    const raw = JSON.stringify(entry);
    if (raw.length > MAX_ENTRY_CHARS) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, raw);
  } catch {
    // Ignore quota/privacy-mode errors.
  }
}

async function revalidate<T>(
  cacheKey: string,
  url: string,
  init: RequestInit | undefined,
  ttlMs: number
): Promise<T> {
  const existing = inflight.get(cacheKey) as Promise<T> | undefined;
  if (existing) return existing;

  const task = (async () => {
    const response = await fetch(url, init);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const value = (await response.json()) as T;
    const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
    memory.set(cacheKey, entry as CacheEntry<unknown>);
    writeStored(cacheKey, entry);
    return value;
  })();

  inflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflight.delete(cacheKey);
  }
}

/**
 * Fetches catalog JSON with a memory + localStorage cache. Cached data that has
 * expired is returned immediately (stale-while-revalidate) so pages render
 * fast while a fresh copy loads in the background.
 */
export async function fetchCatalogJson<T>(
  url: string,
  init?: RequestInit,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const cacheKey = `catalog:${url}`;
  const now = Date.now();

  const mem = memory.get(cacheKey) as CacheEntry<T> | undefined;
  if (mem && mem.expiresAt > now) return mem.value;

  const stored = readStored<T>(cacheKey);
  if (stored) {
    memory.set(cacheKey, stored as CacheEntry<unknown>);
    if (stored.expiresAt > now) return stored.value;
    // Serve the stale copy now and refresh it in the background.
    void revalidate<T>(cacheKey, url, init, ttlMs).catch(() => undefined);
    return stored.value;
  }

  return revalidate<T>(cacheKey, url, init, ttlMs);
}
