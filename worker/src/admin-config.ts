import type { Env, WireDetails } from "./types";

export const SUPPORT_EMAIL_KEY = "admin:config:support_email";
export const DEFAULT_SUPPORT_EMAIL = "supportsgenericpcs@gmail.com";
export const DEFAULT_WIRE_DETAILS_KEY = "admin:config:default_wire_details";

export type DefaultWireDetails = Omit<WireDetails, "reference">;

function normalizeDefaultWireDetails(value: unknown):
  | { ok: true; value: DefaultWireDetails | null }
  | { ok: false; error: string } {
  if (value === null || value === undefined) return { ok: true, value: null };

  if (typeof value !== "object") {
    return { ok: false, error: "Invalid wire details." };
  }

  const raw = value as Record<string, unknown>;
  const bankName = String(raw.bankName ?? "").trim();
  const accountNumber = String(raw.accountNumber ?? "").trim();
  const beneficiary = String(raw.beneficiary ?? "").trim();
  const routing = String(raw.routing ?? "").trim();
  const swift = String(raw.swift ?? "").trim();

  if (!bankName || bankName.length > 160) {
    return { ok: false, error: "Bank name is required (max 160 characters)." };
  }
  if (!accountNumber || accountNumber.length > 80) {
    return { ok: false, error: "Account number is required (max 80 characters)." };
  }
  if (!beneficiary || beneficiary.length > 160) {
    return { ok: false, error: "Beneficiary name is required (max 160 characters)." };
  }
  if (routing.length > 80 || swift.length > 80) {
    return { ok: false, error: "Routing and SWIFT codes are too long." };
  }

  return {
    ok: true,
    value: {
      bankName,
      accountNumber,
      beneficiary,
      ...(routing ? { routing } : {}),
      ...(swift ? { swift } : {}),
    },
  };
}

export async function getDefaultWireDetails(
  env: Env
): Promise<DefaultWireDetails | null> {
  try {
    const stored = await env.SESSIONS.get(DEFAULT_WIRE_DETAILS_KEY, "text");
    if (!stored) return null;

    const normalized = normalizeDefaultWireDetails(JSON.parse(stored));
    return normalized.ok ? normalized.value : null;
  } catch {
    return null;
  }
}

export async function setDefaultWireDetails(
  env: Env,
  value: unknown
): Promise<
  { ok: true; value: DefaultWireDetails | null } | { ok: false; error: string }
> {
  const normalized = normalizeDefaultWireDetails(value);

  if (!normalized.ok) return normalized;

  if (!normalized.value) {
    await env.SESSIONS.delete(DEFAULT_WIRE_DETAILS_KEY);
    return { ok: true, value: null };
  }

  await env.SESSIONS.put(
    DEFAULT_WIRE_DETAILS_KEY,
    JSON.stringify(normalized.value)
  );

  return { ok: true, value: normalized.value };
}

export function normalizeSupportEmail(value: unknown): string | null {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (email.length > 200) return null;
  return email;
}

export async function getSupportEmail(env: Env): Promise<string> {
  try {
    const stored = await env.SESSIONS.get(SUPPORT_EMAIL_KEY, "text");
    return normalizeSupportEmail(stored) ?? DEFAULT_SUPPORT_EMAIL;
  } catch {
    return DEFAULT_SUPPORT_EMAIL;
  }
}

export async function setSupportEmail(env: Env, value: unknown): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const email = normalizeSupportEmail(value);
  if (!email) return { ok: false, error: "Enter a valid support email address." };
  await env.SESSIONS.put(SUPPORT_EMAIL_KEY, email);
  return { ok: true, email };
}
