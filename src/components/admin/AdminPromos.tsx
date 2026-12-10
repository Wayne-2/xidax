"use client";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import PromoCountdown from "@/components/PromoCountdown";
import { createAdminPromo, deleteAdminPromo, fetchAdminPromos, generatePromoCode, updateAdminPromo, type AdminPromo } from "@/lib/admin-api";

function toLocal(v?: string | null) { if(!v) return ""; const d=new Date(v); if(Number.isNaN(d.getTime())) return ""; const p=(n:number)=>String(n).padStart(2,"0"); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
function fromLocal(v:string){ if(!v) return null; const d=new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
function status(p: AdminPromo){ if(!p.active) return "Disabled"; const now=Date.now(); const s=p.startsAt?Date.parse(p.startsAt):NaN; const e=p.expiresAt?Date.parse(p.expiresAt):NaN; if(Number.isFinite(s)&&now<s) return "Scheduled"; if(Number.isFinite(e)&&now>e) return "Expired"; return "Live"; }

export default function AdminPromos() {
  const toast = useToast();
  const [promos, setPromos] = useState<AdminPromo[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ code:"", discount:10, description:"", startsAt:"", expiresAt:"" });
  const [saving, setSaving] = useState(false);
  const load = useCallback(async ()=>{ try{ setPromos((await fetchAdminPromos()).promos); } catch(e){ toast.error((e as {error?:string}).error||"Could not load promos."); } finally{ setLoading(false); } },[toast]);
  useEffect(()=>{ const t=window.setTimeout(()=>void load(),0); return ()=>window.clearTimeout(t); },[load]);

  async function gen(){ try{ const r=await generatePromoCode(); setForm(f=>({...f,code:r.code})); } catch{ toast.error("Could not generate code."); } }
  async function create(){ if(!form.code.trim()) return toast.error("Code required."); setSaving(true); try{ await createAdminPromo({code:form.code.trim().toUpperCase(), discount:Number(form.discount), description:form.description.trim()||null, startsAt:fromLocal(form.startsAt), expiresAt:fromLocal(form.expiresAt)}); toast.success("Promo created."); setForm({code:"",discount:10,description:"",startsAt:"",expiresAt:""}); await load(); } catch(e){ const payload = e as { error?: string; message?: string }; toast.error(payload.error || payload.message || "Could not create promo."); } finally{ setSaving(false); } }

  return (
    <section className="rounded-2xl border border-[#dce3ee] bg-white p-5 shadow-card sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><h2 className="text-xl font-bold text-[#2e3338]">Promo codes</h2><p className="mt-1 text-sm text-[#5c5e66]">General promo codes for any user. Set discount and time limit; applies to purchases during the active window.</p></div><button onClick={()=>void load()} className="h-10 shrink-0 rounded-xl border border-[#d2dbe8] px-4 text-sm font-semibold text-[#5c5e66]">Refresh</button></div>

      <div className="mt-6 rounded-2xl border border-[#dce3ee] bg-[#f8fafe] p-4">
        <h3 className="text-sm font-bold text-[#2e3338]">Create promo code</h3>
        <input value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Description shown to customers (e.g. Reddit promo sale, YouTube, Discord)" maxLength={200} className="mt-3 h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_120px_1fr_1fr_auto_auto]">
          <input value={form.code} onChange={e=>setForm({...form,code:e.target.value.toUpperCase()})} placeholder="PCM-XXXXXX" className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm font-mono" />
          <input type="number" min={1} max={100} value={form.discount} onChange={e=>setForm({...form,discount:Number(e.target.value)})} className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm" placeholder="Discount %" />
          <input type="datetime-local" aria-label="Starts at" title="Starts at (local time)" value={form.startsAt} onChange={e=>setForm({...form,startsAt:e.target.value})} className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm" />
          <input type="datetime-local" aria-label="Expires at" title="Expires at (local time)" value={form.expiresAt} onChange={e=>setForm({...form,expiresAt:e.target.value})} className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm" />
          <button onClick={()=>void gen()} className="h-10 rounded-xl border border-[#5865F2]/40 px-4 text-sm font-semibold text-[#4752C4]">Generate</button>
          <button disabled={saving} onClick={()=>void create()} className="h-10 rounded-xl bg-[#5865F2] px-4 text-sm font-semibold text-white disabled:opacity-60">{saving?"Saving...":"Create"}</button>
        </div>
        <p className="mt-2 text-xs text-[#80848e]">Leave start/end empty for no time limit. Discount applies to cart subtotal for any user.</p>
      </div>

      {loading ? <p className="mt-6 text-sm text-[#80848e]">Loading…</p> : promos.length===0 ? <p className="mt-6 text-sm text-[#80848e]">No promo codes yet.</p> : (
        <div className="mt-6 space-y-3">
          {promos.map((p)=>(
            <article key={p.id} className="rounded-xl border border-[#dce3ee] bg-[#f8fafe] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-semibold text-[#2e3338]">{p.code} <span className="text-[#5865F2]">{p.discount}% off</span></p><p className="text-xs text-[#80848e]">{p.description ? `${p.description} · ` : ""}Start: {p.startsAt?new Date(p.startsAt).toLocaleString():"Now"} · Expires: {p.expiresAt?new Date(p.expiresAt).toLocaleString():"No expiry"}</p>{p.active && <p className="mt-1 text-xs font-semibold text-[#4752C4]"><PromoCountdown startsAt={p.startsAt} expiresAt={p.expiresAt} /></p>}</div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${status(p)==="Live"?"bg-emerald-100 text-emerald-700":status(p)==="Scheduled"?"bg-amber-100 text-amber-700":status(p)==="Expired"?"bg-red-100 text-red-700":"bg-slate-100 text-slate-600"}`}>{status(p)}</span>
              </div>
              <input defaultValue={p.description ?? ""} id={`pdesc-${p.id}`} placeholder="Description (e.g. Reddit promo sale)" maxLength={200} className="mt-3 h-9 w-full rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm" />
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[120px_1fr_1fr_auto_auto_auto]">
                <input type="number" min={1} max={100} defaultValue={p.discount} id={`pd-${p.id}`} className="h-9 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm" />
                <input type="datetime-local" aria-label="Starts at" title="Starts at (local time)" defaultValue={toLocal(p.startsAt)} id={`ps-${p.id}`} className="h-9 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm" />
                <input type="datetime-local" aria-label="Expires at" title="Expires at (local time)" defaultValue={toLocal(p.expiresAt)} id={`pe-${p.id}`} className="h-9 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm" />
                <button onClick={async()=>{try{await updateAdminPromo(p.id,{active:!p.active}); await load();}catch{toast.error("Update failed");}}} className="h-9 rounded-lg border border-[#d2dbe8] px-3 text-xs font-semibold text-[#5c5e66]">{p.active?"Disable":"Enable"}</button>
                <button onClick={async()=>{try{const discount=Number((document.getElementById(`pd-${p.id}`) as HTMLInputElement).value); const description=(document.getElementById(`pdesc-${p.id}`) as HTMLInputElement).value.trim()||null; const startsAt=fromLocal((document.getElementById(`ps-${p.id}`) as HTMLInputElement).value); const expiresAt=fromLocal((document.getElementById(`pe-${p.id}`) as HTMLInputElement).value); await updateAdminPromo(p.id,{discount,description,startsAt,expiresAt}); toast.success("Saved."); await load();}catch(e){toast.error((e as {error?:string}).error||"Save failed");}}} className="h-9 rounded-lg bg-[#5865F2] px-3 text-xs font-semibold text-white">Save</button>
                <button onClick={async()=>{if(!confirm(`Delete ${p.code}?`)) return; try{await deleteAdminPromo(p.id); await load();}catch{toast.error("Delete failed");}}} className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600">Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
