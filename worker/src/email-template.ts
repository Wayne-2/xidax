export const EMAIL_BRAND = {
  name: "Generic PCs",
  legalName: "Generic PCs Technologies Ltd",
  sender: "Generic PCs <hello@genericpcs.com>",
  helloEmail: "hello@genericpcs.com",
  supportEmail: "supportsgenericpcs@gmail.com",
  siteUrl: "https://genericpcs.com",
  ink: "#12151c",
  body: "#5c5e66",
  muted: "#8a8f9c",
  line: "#e4e9f0",
  surface: "#f6f8fc",
  white: "#ffffff",
  accent: "#5865F2",
  accentDark: "#4752C4",
  success: "#15803D",
  warning: "#B45309",
  danger: "#B91C1C",
} as const;

export type EmailCta = { label: string; url: string; secondary?: boolean };
export type EmailInfoRow = { label: string; value: string; mono?: boolean };
export type EmailInfoSection = { title: string; description?: string; rows?: EmailInfoRow[]; html?: string; text?: string };

export type RenderEmailInput = {
  title: string;
  preheader: string;
  description?: string;
  badge?: string;
  audience?: "customer" | "internal";
  sections?: EmailInfoSection[];
  bodyHtml?: string;
  bodyText?: string;
  cta?: EmailCta;
  secondaryCta?: EmailCta;
  footerNote?: string;
  supportEmail?: string;
  siteUrl?: string;
  reason?: string;
  unsubscribeUrl?: string;
};

export type RenderedEmail = { html: string; text: string };

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHref(url: string, fallback = EMAIL_BRAND.siteUrl): string {
  const value = String(url ?? "").trim();
  if (/^(https?:\/\/|mailto:)/i.test(value)) return escapeHtml(value);
  if (value.startsWith("/")) return escapeHtml(`${EMAIL_BRAND.siteUrl}${value}`);
  return escapeHtml(fallback);
}

export function formatMoney(amount: number, currency: string): string {
  const code = /^[A-Za-z]{3}$/.test(currency ?? "") ? currency.toUpperCase() : "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `$${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
  }
}

export function formatEmailDate(value: string | Date | null | undefined): string {
  if (!value) return "Not available";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
}

export function kvTable(rows: EmailInfoRow[], className = ""): string {
  const body = rows.filter((row) => row.value !== undefined && row.value !== null && String(row.value).trim() !== "")
    .map((row) => `<tr><td style="padding:8px 0;border-bottom:1px solid ${EMAIL_BRAND.line};font-size:13px;color:${EMAIL_BRAND.muted};vertical-align:top;width:38%;">${escapeHtml(row.label)}</td><td style="padding:8px 0;border-bottom:1px solid ${EMAIL_BRAND.line};font-size:14px;font-weight:600;color:${EMAIL_BRAND.ink};text-align:right;${row.mono ? "font-family:'SF Mono',Menlo,Consolas,monospace;" : ""}">${escapeHtml(row.value)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="${className}">${body}</table>`;
}

export function infoCard(section: EmailInfoSection): string {
  const rows = section.rows?.length ? kvTable(section.rows) : "";
  return `<tr><td style="padding:12px 32px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${EMAIL_BRAND.surface};border:1px solid ${EMAIL_BRAND.line};border-radius:12px;"><tr><td style="padding:18px 20px;"><p style="margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${EMAIL_BRAND.muted};">${escapeHtml(section.title)}</p>${section.description ? `<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:${EMAIL_BRAND.body};">${escapeHtml(section.description)}</p>` : ""}${rows}${section.text ? `<p style="margin:${rows ? "10px 0 0" : "0"};font-size:14px;line-height:1.6;color:${EMAIL_BRAND.body};">${escapeHtml(section.text)}</p>` : ""}${section.html ?? ""}</td></tr></table></td></tr>`;
}

export function orderSummary(rows: EmailInfoRow[], totals: EmailInfoRow[], itemsHtml = ""): string {
  return `<tr><td style="padding:12px 32px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${EMAIL_BRAND.surface};border:1px solid ${EMAIL_BRAND.line};border-radius:12px;"><tr><td style="padding:18px 20px;">${kvTable(rows)}${itemsHtml}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;border-top:1px solid ${EMAIL_BRAND.line};">${totals.filter((t) => String(t.value ?? "").trim() !== "").map((t, i, arr) => `<tr><td style="padding:8px 0 0;font-size:${i === arr.length - 1 ? "16px" : "14px"};font-weight:${i === arr.length - 1 ? "800" : "600"};color:${EMAIL_BRAND.ink};">${escapeHtml(t.label)}</td><td align="right" style="padding:8px 0 0;font-size:${i === arr.length - 1 ? "16px" : "14px"};font-weight:${i === arr.length - 1 ? "800" : "600"};color:${EMAIL_BRAND.ink};">${escapeHtml(t.value)}</td></tr>`).join("")}</table></td></tr></table></td></tr>`;
}

export function ctaButton(cta: EmailCta): string {
  const background = cta.secondary ? EMAIL_BRAND.white : EMAIL_BRAND.accent;
  const color = cta.secondary ? EMAIL_BRAND.ink : EMAIL_BRAND.white;
  const border = cta.secondary ? `1px solid ${EMAIL_BRAND.line}` : `1px solid ${EMAIL_BRAND.accent}`;
  return `<a href="${safeHref(cta.url)}" style="display:inline-block;padding:13px 26px;background:${background};border:${border};border-radius:10px;font-size:14px;font-weight:700;color:${color};text-decoration:none;">${escapeHtml(cta.label)}</a>`;
}

export function statusPill(label: string, color: string = EMAIL_BRAND.accent): string {
  return `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${color}14;color:${color};font-size:12px;font-weight:700;">${escapeHtml(label)}</span>`;
}

export function renderEmail(input: RenderEmailInput): RenderedEmail {
  const supportEmail = input.supportEmail || EMAIL_BRAND.supportEmail;
  const siteUrl = input.siteUrl || EMAIL_BRAND.siteUrl;
  const badge = input.badge || (input.audience === "internal" ? "Internal notification" : "Generic PCs");
  const sections = (input.sections ?? []).map(infoCard).join("");
  const ctas = [input.cta, input.secondaryCta].filter(Boolean).map((cta) => ctaButton(cta!)).join("&nbsp;");
  const bodyHtml = input.bodyHtml ?? "";
  const reason = input.reason ? `<p style="margin:8px 32px 0;font-size:12px;line-height:1.6;color:${EMAIL_BRAND.muted};">${escapeHtml(input.reason)}</p>` : "";
  const footerNote = input.footerNote ? `<p style="margin:0 0 8px;">${escapeHtml(input.footerNote)}</p>` : "";
  const unsubscribe = input.unsubscribeUrl ? `<p style="margin:8px 0 0;"><a href="${safeHref(input.unsubscribeUrl)}" style="color:${EMAIL_BRAND.accent};text-decoration:underline;">Manage email preferences</a></p>` : "";
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(input.title)}</title>
<style>@media (max-width:620px){.gpc-container{width:100%!important;border-radius:0!important}.gpc-pad{padding-left:18px!important;padding-right:18px!important}}</style>
</head>
<body style="margin:0;padding:0;background:${EMAIL_BRAND.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${EMAIL_BRAND.surface};padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gpc-container" style="max-width:620px;background:${EMAIL_BRAND.white};border:1px solid ${EMAIL_BRAND.line};border-radius:16px;overflow:hidden;">
<tr><td class="gpc-pad" style="padding:24px 32px;border-bottom:1px solid ${EMAIL_BRAND.line};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="font-size:19px;font-weight:800;letter-spacing:-0.02em;color:${EMAIL_BRAND.ink};"><a href="${safeHref(siteUrl)}" style="color:${EMAIL_BRAND.ink};text-decoration:none;">${EMAIL_BRAND.name.replace(/\s+/g, "&nbsp;")}</a></td><td align="right" style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${EMAIL_BRAND.muted};">${escapeHtml(badge)}</td></tr></table></td></tr>
<tr><td class="gpc-pad" style="padding:30px 32px 8px;"><h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${EMAIL_BRAND.ink};">${escapeHtml(input.title)}</h1>${input.description ? `<p style="margin:0;font-size:15px;line-height:1.65;color:${EMAIL_BRAND.body};">${escapeHtml(input.description)}</p>` : ""}</td></tr>
${bodyHtml}${sections}${ctas ? `<tr><td class="gpc-pad" align="center" style="padding:24px 32px 32px;">${ctas}</td></tr>` : ""}${reason}
<tr><td class="gpc-pad" style="padding:20px 32px;background:#fbfcfe;border-top:1px solid ${EMAIL_BRAND.line};font-size:12px;line-height:1.7;color:${EMAIL_BRAND.muted};text-align:center;">${footerNote}${EMAIL_BRAND.legalName} &nbsp;&bull;&nbsp; <a href="${safeHref(siteUrl)}" style="color:${EMAIL_BRAND.accent};text-decoration:none;">genericpcs.com</a> &nbsp;&bull;&nbsp; <a href="mailto:${escapeHtml(supportEmail)}" style="color:${EMAIL_BRAND.accent};text-decoration:none;">${escapeHtml(supportEmail)}</a>${unsubscribe}</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = [
    input.title,
    input.preheader,
    input.description ?? "",
    ...(input.sections ?? []).map((section) => [section.title, section.description ?? "", ...(section.rows ?? []).map((row) => `${row.label}: ${row.value}`), section.text ?? ""].filter(Boolean).join("\n")),
    input.bodyText ?? "",
    input.cta ? `${input.cta.label}: ${input.cta.url}` : "",
    input.secondaryCta ? `${input.secondaryCta.label}: ${input.secondaryCta.url}` : "",
    input.footerNote ?? "",
    `${EMAIL_BRAND.legalName} | ${siteUrl} | ${supportEmail}`,
  ].filter((line) => line.trim() !== "").join("\n\n");
  return { html, text };
}

export function shell(title: string, badge: string, body: string, preheader = "", supportEmail = EMAIL_BRAND.supportEmail): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>@media (max-width:620px){.gpc-container{width:100%!important;border-radius:0!important}.gpc-pad{padding-left:18px!important;padding-right:18px!important}}</style></head><body style="margin:0;padding:0;background:${EMAIL_BRAND.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader || title)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${EMAIL_BRAND.surface};padding:32px 12px;"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gpc-container" style="max-width:620px;background:${EMAIL_BRAND.white};border:1px solid ${EMAIL_BRAND.line};border-radius:16px;overflow:hidden;"><tr><td class="gpc-pad" style="padding:24px 32px;border-bottom:1px solid ${EMAIL_BRAND.line};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="left" style="font-size:19px;font-weight:800;letter-spacing:-0.02em;color:${EMAIL_BRAND.ink};">${EMAIL_BRAND.name.replace(/\s+/g, "&nbsp;")}</td><td align="right" style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${EMAIL_BRAND.muted};">${escapeHtml(badge)}</td></tr></table></td></tr>${body}<tr><td class="gpc-pad" style="padding:20px 32px;background:#fbfcfe;border-top:1px solid ${EMAIL_BRAND.line};"><p style="margin:0;font-size:12px;line-height:1.7;color:${EMAIL_BRAND.muted};text-align:center;">${EMAIL_BRAND.legalName} &nbsp;&bull;&nbsp; <a href="${EMAIL_BRAND.siteUrl}" style="color:${EMAIL_BRAND.accent};text-decoration:none;">genericpcs.com</a> &nbsp;&bull;&nbsp; <a href="mailto:${escapeHtml(supportEmail)}" style="color:${EMAIL_BRAND.accent};text-decoration:none;">${escapeHtml(supportEmail)}</a></p></td></tr></table></td></tr></table></body></html>`;
}
