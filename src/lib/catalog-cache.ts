type CacheEntry<T> = { value: T; expiresAt: number };

const memory = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 60_000;

function readSession<T>(key: string): CacheEntry<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== "number") return null;
    if (parsed.expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSession<T>(key: string, entry: CacheEntry<T>) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota/privacy errors.
  }
}

export async function fetchCatalogJson<T>(
  url: string,
  init?: RequestInit,
  ttlMs = DEFAULT_TTL_MS
): Promise<T> {
  const cacheKey = `catalog:${url}`;
  const now = Date.now();
  const mem = memory.get(cacheKey) as CacheEntry<T> | undefined;
  if (mem && mem.expiresAt > now) return mem.value;

  const sess = readSession<T>(cacheKey);
  if (sess) {
    memory.set(cacheKey, sess as CacheEntry<unknown>);
    return sess.value;
  }

  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  const value = (await response.json()) as T;
  const entry: CacheEntry<T> = { value, expiresAt: now + ttlMs };
  memory.set(cacheKey, entry as CacheEntry<unknown>);
  writeSession(cacheKey, entry);
  return value;
}
