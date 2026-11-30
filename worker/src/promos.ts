import type { Env } from "./types";

export type PromoCode = { id: string; code: string; discount: number; active: boolean; description: string | null; startsAt: string | null; expiresAt: string | null; createdAt: string; updatedAt: string; };
type Row = { id:string; code:string; discount:number; active:number; description:string|null; starts_at:string|null; expires_at:string|null; created_at:string; updated_at:string };
const CODE_RE = /^[A-Z0-9-]{3,32}$/;

function row(r: Row): PromoCode { return { id:r.id, code:r.code, discount:Number(r.discount), active:r.active===1, description:r.description??null, startsAt:r.starts_at??null, expiresAt:r.expires_at??null, createdAt:r.created_at, updatedAt:r.updated_at }; }
function isLive(p: PromoCode, now=Date.now()) { if (!p.active) return false; const s=p.startsAt?Date.parse(p.startsAt):NaN; const e=p.expiresAt?Date.parse(p.expiresAt):NaN; if(Number.isFinite(s)&&now<s) return false; if(Number.isFinite(e)&&now>e) return false; return true; }

export async function listPromoCodes(env: Env) {
  const { results } = await env.DB.prepare(`SELECT * FROM promo_codes ORDER BY updated_at DESC LIMIT 200`).all<Row>();
  return { promos: (results ?? []).map(row) };
}

export async function createPromoCode(env: Env, input: Record<string, unknown>) {
  const code = String(input.code ?? "").trim().toUpperCase();
  const discount = Number(input.discount);
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 200) : null;
  const startsAt = input.startsAt ? new Date(String(input.startsAt)).toISOString() : null;
  const expiresAt = input.expiresAt ? new Date(String(input.expiresAt)).toISOString() : null;
  if (!CODE_RE.test(code)) return { ok:false as const, status:400, error:"Code must be 3–32 letters, numbers, or hyphens." };
  if (!Number.isFinite(discount) || discount < 1 || discount > 100) return { ok:false as const, status:400, error:"Discount must be between 1 and 100." };
  if (startsAt && expiresAt && Date.parse(expiresAt) < Date.parse(startsAt)) return { ok:false as const, status:400, error:"Expiry must be after start time." };
  const now = new Date().toISOString(); const id = crypto.randomUUID();
  try {
    await env.DB.prepare(`INSERT INTO promo_codes (id,code,discount,active,starts_at,expires_at,description,created_at,updated_at) VALUES (?1,?2,?3,1,?4,?5,?6,?7,?7)`).bind(id,code,discount,startsAt,expiresAt,description,now).run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "");
    const duplicate = /unique|already exists|constraint failed/i.test(message);
    if (duplicate) return { ok:false as const, status:409, error:"That promo code already exists." };
    return { ok:false as const, status:500, error: message || "Could not create promo." };
  }
  const r = await env.DB.prepare(`SELECT * FROM promo_codes WHERE id=?1`).bind(id).first<Row>();
  return { ok:true as const, promo: row(r!) };
}

export async function updatePromoCode(env: Env, id: string, patch: Record<string, unknown>) {
  const existing = await env.DB.prepare(`SELECT * FROM promo_codes WHERE id=?1`).bind(id).first<Row>();
  if (!existing) return { ok:false as const, status:404, error:"Promo not found." };
  const code = patch.code !== undefined ? String(patch.code).trim().toUpperCase() : existing.code;
  const discount = patch.discount !== undefined ? Number(patch.discount) : Number(existing.discount);
  const active = patch.active !== undefined ? (patch.active ? 1 : 0) : existing.active;
  const description = patch.description !== undefined ? (patch.description ? String(patch.description).trim().slice(0, 200) : null) : existing.description;
  const startsAt = patch.startsAt !== undefined ? (patch.startsAt ? new Date(String(patch.startsAt)).toISOString() : null) : existing.starts_at;
  const expiresAt = patch.expiresAt !== undefined ? (patch.expiresAt ? new Date(String(patch.expiresAt)).toISOString() : null) : existing.expires_at;
  if (!CODE_RE.test(code)) return { ok:false as const, status:400, error:"Invalid code." };
  if (!Number.isFinite(discount) || discount < 1 || discount > 100) return { ok:false as const, status:400, error:"Invalid discount." };
  if (startsAt && expiresAt && Date.parse(expiresAt) < Date.parse(startsAt)) return { ok:false as const, status:400, error:"Expiry must be after start time." };
  const now = new Date().toISOString();
  try { await env.DB.prepare(`UPDATE promo_codes SET code=?2,discount=?3,active=?4,starts_at=?5,expires_at=?6,description=?7,updated_at=?8 WHERE id=?1`).bind(id,code,discount,active,startsAt,expiresAt,description,now).run(); }
  catch { return { ok:false as const, status:409, error:"That promo code already exists." }; }
  const r = await env.DB.prepare(`SELECT * FROM promo_codes WHERE id=?1`).bind(id).first<Row>();
  return { ok:true as const, promo: row(r!) };
}

export async function deletePromoCode(env: Env, id: string) {
  await env.DB.prepare(`DELETE FROM promo_codes WHERE id=?1`).bind(id).run();
  return { ok:true as const };
}

export async function findLivePromoByCode(env: Env, rawCode: string) {
  const code = String(rawCode ?? "").trim().toUpperCase();
  if (!CODE_RE.test(code)) return null;
  const r = await env.DB.prepare(`SELECT * FROM promo_codes WHERE code=?1`).bind(code).first<Row>();
  if (!r) return null;
  const promo = row(r);
  return isLive(promo) ? promo : null;
}
