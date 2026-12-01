import type { Env } from "./types";
import { resolveSupportEmail, sendCustomBuildUpdateEmail } from "./email";

export type CustomBuildQuoteItem = { name: string; spec?: string; price?: number; note?: string };
export type CustomBuildSpec = { label: string; value: string };
export type CustomBuildRequestRow = {
  id: string; user_id: string | null; name: string; email: string; contact: string | null; budget: string | null;
  request_text: string; status: string; admin_notes: string | null; quote_amount: number | null;
  quote_currency: string | null; quote_message: string | null; quote_items: CustomBuildQuoteItem[];
  customer_specs: CustomBuildSpec[]; customer_images: string[];
  created_at: string; updated_at: string;
};

const STATUSES = new Set(["new","reviewing","quoted","awaiting_payment","paid","building","shipped","completed","cancelled"]);

function mapRow(r: Record<string, unknown>): CustomBuildRequestRow {
  let quoteItems: CustomBuildQuoteItem[] = [];
  let customerSpecs: CustomBuildSpec[] = [];
  let customerImages: string[] = [];
  if (typeof r.quote_items === "string" && r.quote_items) {
    try { const parsed = JSON.parse(r.quote_items); if (Array.isArray(parsed)) quoteItems = parsed.filter((x)=>x&&typeof x==="object").map((x:Record<string,unknown>)=>({name:String(x.name??"").slice(0,160), spec:x.spec?String(x.spec).slice(0,240):undefined, price: x.price==null||x.price===""?undefined:Number(x.price), note:x.note?String(x.note).slice(0,240):undefined})).filter((x)=>x.name); } catch {}
  }
  if (typeof r.customer_specs === "string" && r.customer_specs) {
    try { const parsed = JSON.parse(r.customer_specs); if (Array.isArray(parsed)) customerSpecs = parsed.filter((x)=>x&&typeof x==="object").map((x:Record<string,unknown>)=>({label:String(x.label??"").trim().slice(0,80), value:String(x.value??"").trim().slice(0,240)})).filter((x)=>x.label && x.value); } catch {}
  }
  if (typeof r.customer_images === "string" && r.customer_images) {
    try { const parsed = JSON.parse(r.customer_images); if (Array.isArray(parsed)) customerImages = parsed.filter((x)=>typeof x==="string" && x.trim()).slice(0,12); } catch {}
  }
  return {
    id: String(r.id ?? ""),
    user_id: r.user_id == null ? null : String(r.user_id),
    name: String(r.name ?? ""),
    email: String(r.email ?? ""),
    contact: r.contact == null ? null : String(r.contact),
    budget: r.budget == null ? null : String(r.budget),
    request_text: String(r.request_text ?? ""),
    status: String(r.status ?? "new"),
    admin_notes: r.admin_notes == null ? null : String(r.admin_notes),
    quote_amount: r.quote_amount == null ? null : Number(r.quote_amount),
    quote_currency: r.quote_currency == null ? "USD" : String(r.quote_currency),
    quote_message: r.quote_message == null ? null : String(r.quote_message),
    quote_items: quoteItems,
    customer_specs: customerSpecs,
    customer_images: customerImages,
    created_at: String(r.created_at ?? ""),
    updated_at: String(r.updated_at ?? ""),
  };
}

export async function createCustomBuildRequest(env: Env, input: { userId?: string | null; name: string; email: string; contact?: string; budget?: string; requestText: string; customerSpecs?: CustomBuildSpec[]; customerImages?: string[]; }) {
  const name = input.name.trim().slice(0, 120);
  const email = input.email.trim().toLowerCase().slice(0, 200);
  const contact = input.contact?.trim().slice(0, 120) || null;
  const budget = input.budget?.trim().slice(0, 120) || null;
  const requestText = input.requestText.trim().slice(0, 5000);
  const customerSpecs = (input.customerSpecs ?? []).map((s) => ({ label: s.label.trim().slice(0, 80), value: s.value.trim().slice(0, 240) })).filter((s) => s.label && s.value).slice(0, 24);
  const customerImages = (input.customerImages ?? []).filter((img) => typeof img === "string" && img.trim()).slice(0, 12);
  if (!name) return { ok: false as const, error: "Name is required.", status: 400 };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false as const, error: "Valid email is required.", status: 400 };
  if (requestText.length < 10) return { ok: false as const, error: "Please provide build details (at least 10 characters).", status: 400 };
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO custom_build_requests (id,user_id,name,email,contact,budget,request_text,status,admin_notes,quote_amount,quote_currency,quote_message,quote_items,customer_specs,customer_images,created_at,updated_at)
     VALUES (?1,?2,?3,?4,?5,?6,?7,'new',NULL,NULL,'USD',NULL,NULL,?8,?9,?10,?10)`
  ).bind(id, input.userId ?? null, name, email, contact, budget, requestText, customerSpecs.length ? JSON.stringify(customerSpecs) : null, customerImages.length ? JSON.stringify(customerImages) : null, now).run();
  return { ok: true as const, id };
}

export async function listCustomBuildRequests(env: Env) {
  const { results } = await env.DB.prepare(`SELECT * FROM custom_build_requests ORDER BY created_at DESC LIMIT 200`).all();
  return { requests: (results ?? []).map((r) => mapRow(r as Record<string, unknown>)) };
}

export async function listMyCustomBuildRequests(env: Env, userId: string, email: string) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM custom_build_requests WHERE user_id=?1 OR LOWER(email)=?2 ORDER BY created_at DESC LIMIT 100`
  ).bind(userId, email.toLowerCase()).all();
  return { requests: (results ?? []).map((r) => mapRow(r as Record<string, unknown>)) };
}

async function sendQuoteEmail(env: Env, req: CustomBuildRequestRow) {
  if (!env.RESEND_API_KEY) return;
  const support = await resolveSupportEmail(env).catch(()=>"supportsgenericpcs@gmail.com");
  const result = await sendCustomBuildUpdateEmail({
    apiKey: env.RESEND_API_KEY,
    to: req.email,
    supportEmail: support,
    id: req.id,
    name: req.name,
    email: req.email,
    contact: req.contact,
    budget: req.budget,
    requestText: req.request_text,
    status: req.status,
    quoteAmount: req.quote_amount,
    quoteCurrency: req.quote_currency || "USD",
    quoteMessage: req.quote_message,
    quoteItems: req.quote_items,
    createdAt: req.created_at,
    updatedAt: req.updated_at,
  }).catch((e)=>{ console.error("custom build quote email failed:", e); return { ok: false, status: 0 }; });
  if (!result.ok) console.error("custom build quote email failed:", result.status);
}


export async function clearMyCustomBuildQuote(env: Env, id: string, userId: string, email: string): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE custom_build_requests
        SET quote_amount=NULL, quote_currency='USD', quote_message=NULL, quote_items=NULL, updated_at=?4
      WHERE id=?1 AND (user_id=?2 OR (user_id IS NULL AND LOWER(email)=?3))`
  ).bind(id, userId, email.toLowerCase(), now).run();
  if (!result.meta.changes) return { ok: false, error: "Request not found.", status: 404 };
  return { ok: true };
}

export async function clearCustomBuildQuote(env: Env, id: string): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE custom_build_requests
        SET quote_amount=NULL, quote_currency='USD', quote_message=NULL, quote_items=NULL, updated_at=?2
      WHERE id=?1`
  ).bind(id, now).run();
  if (!result.meta.changes) return { ok: false, error: "Not found.", status: 404 };
  return { ok: true };
}

export async function updateCustomBuildRequest(env: Env, id: string, patch: Record<string, unknown>) {
  const existing = await env.DB.prepare(`SELECT * FROM custom_build_requests WHERE id=?1`).bind(id).first<Record<string, unknown>>();
  if (!existing) return { ok: false as const, error: "Not found.", status: 404 };
  const prev = mapRow(existing);
  const status = typeof patch.status === "string" && STATUSES.has(patch.status) ? patch.status : prev.status;
  const adminNotes = typeof patch.admin_notes === "string" ? patch.admin_notes.slice(0,5000) : (patch.admin_notes === null ? null : prev.admin_notes);
  const quoteAmount = patch.quote_amount === null ? null : (patch.quote_amount !== undefined ? Number(patch.quote_amount) : prev.quote_amount);
  const quoteCurrency = typeof patch.quote_currency === "string" ? patch.quote_currency.slice(0,8).toUpperCase() : (prev.quote_currency || "USD");
  const quoteMessage = typeof patch.quote_message === "string" ? patch.quote_message.slice(0,5000) : (patch.quote_message === null ? null : prev.quote_message);
  let quoteItems = prev.quote_items;
  if (Array.isArray(patch.quote_items)) {
    quoteItems = patch.quote_items.filter((x)=>x&&typeof x==="object").map((x:Record<string,unknown>)=>({name:String(x.name??"").slice(0,160), spec:x.spec?String(x.spec).slice(0,240):undefined, price: x.price==null||x.price===""?undefined:Number(x.price), note:x.note?String(x.note).slice(0,240):undefined})).filter((x)=>x.name).slice(0,20);
  }
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE custom_build_requests SET status=?2, admin_notes=?3, quote_amount=?4, quote_currency=?5, quote_message=?6, quote_items=?7, updated_at=?8 WHERE id=?1`
  ).bind(id, status, adminNotes, Number.isFinite(quoteAmount as number) ? quoteAmount : null, quoteCurrency, quoteMessage, quoteItems.length ? JSON.stringify(quoteItems) : null, now).run();
  const row = await env.DB.prepare(`SELECT * FROM custom_build_requests WHERE id=?1`).bind(id).first<Record<string, unknown>>();
  const request = row ? mapRow(row) : prev;
  const shouldEmail = Boolean(patch.send_email) || status !== prev.status || quoteMessage !== prev.quote_message || JSON.stringify(quoteItems) !== JSON.stringify(prev.quote_items) || quoteAmount !== prev.quote_amount;
  if (shouldEmail) { await sendQuoteEmail(env, request); }
  return { ok: true as const, request };
}
