/**
 * Resend delivery for email verification codes.
 *
 * The HTML template lives here, separate from the business logic, so it can
 * be restyled without touching the auth flow.
 */

import { EMAIL_BRAND, escapeHtml as escapeTemplateHtml, kvTable, renderEmail, shell as renderShell } from "./email-template";

export const VERIFICATION_FROM = EMAIL_BRAND.sender;
export const VERIFICATION_SUBJECT = "Your Generic PCs verification code";

export type SendVerificationEmailInput = {
  apiKey: string;
  to: string;
  otp: string;
  expiresInMinutes?: number;
  supportEmail?: string;
  siteUrl?: string;
};

export type SendVerificationEmailResult = {
  ok: boolean;
  status: number;
  id?: string;
};

const BRAND = EMAIL_BRAND;

/**
 * Builds a responsive, table based HTML email that renders well in Gmail and
 * Outlook. Inline styles are used because most mail clients strip <style>.
 */
export function buildVerificationEmailHtml({
  otp,
  expiresInMinutes = 5,
  supportEmail = "hello@genericpcs.com",
  siteUrl = "https://genericpcs.com",
}: {
  otp: string;
  expiresInMinutes?: number;
  supportEmail?: string;
  siteUrl?: string;
}): string {
  const digits = otp
    .split("")
    .map(
      (digit) =>
        `<td align="center" style="width:44px;height:56px;background:#ffffff;border:1px solid ${BRAND.line};border-radius:10px;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:26px;font-weight:700;color:${BRAND.ink};">${escapeTemplateHtml(digit)}</td>`
    )
    .join('<td width="8" style="width:8px;font-size:0;line-height:0;">&nbsp;</td>');

  return renderEmail({
    title: "Your verification code",
    preheader: `Use this six-digit code to confirm your email. Expires in ${expiresInMinutes} minutes.`,
    description: "Enter this code to confirm your email address and finish setting up your Generic PCs account.",
    badge: "Email verification",
    supportEmail,
    siteUrl,
    bodyHtml: `
      <tr><td align="center" style="padding:28px 32px 8px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${digits}</tr></table></td></tr>
      <tr><td align="center" style="padding:12px 32px 18px;"><p style="margin:0;font-size:13px;line-height:1.6;color:${BRAND.muted};">This code expires in ${escapeTemplateHtml(expiresInMinutes)} minutes and can only be used once.</p></td></tr>`,
    bodyText: `${otp}\nThis code expires in ${expiresInMinutes} minutes and can only be used once.`,
    sections: [{
      title: "Did not request this code?",
      text: "You can safely ignore this email. Your address is only used to confirm this account. If someone else is trying to sign up, contact support.",
      rows: [{ label: "Support", value: supportEmail }],
    }],
    cta: { label: "Continue to Generic PCs", url: siteUrl },
    reason: "You are receiving this because someone signed up to Generic PCs with this email address.",
    footerNote: `Need help? Contact ${supportEmail}.`,
  }).html;
}

/** Sends the verification code through the Resend REST API. */
export async function sendVerificationEmail({
  apiKey,
  to,
  otp,
  expiresInMinutes,
  supportEmail,
  siteUrl,
  opsEmail,
}: SendVerificationEmailInput & { opsEmail?: string }): Promise<SendVerificationEmailResult> {
  const html = buildVerificationEmailHtml({ otp, expiresInMinutes, supportEmail, siteUrl });
  const response = await postResend(
    apiKey,
    to,
    VERIFICATION_SUBJECT,
    html,
    [to],
    { from: VERIFICATION_FROM, text: `${VERIFICATION_SUBJECT}\n\nYour six-digit Generic PCs verification code is ${otp}.\nIt expires in ${expiresInMinutes ?? 5} minutes and can only be used once.\nSupport: ${supportEmail ?? EMAIL_BRAND.supportEmail}`, idempotencyKey: `verification:${to.toLowerCase()}:${otp}` }
  );

  if (!response.ok) return { ok: false, status: response.status };

  return { ok: true, status: response.status, id: response.id };
}

/* ---------------- Payment notifications ---------------- */

export const PAYMENT_FROM = VERIFICATION_FROM;

/** Support inbox that receives copies of all user-facing emails. */
export const SUPPORT_COPY_EMAIL = "supportsgenericpcs@gmail.com";
export const DEFAULT_SUPPORT_EMAIL = SUPPORT_COPY_EMAIL;
export const DEFAULT_SUPPORT_EMAILS = [SUPPORT_COPY_EMAIL] as const;
export const SUPPORT_EMAIL_KV_KEY = "admin:config:support_email";

export function normalizeSupportEmail(value: unknown): string | null {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return null;
  return email;
}

export async function resolveSupportEmails(env: { SESSIONS?: KVNamespace }): Promise<string[]> {
  // For user-email copies, always include the designated support inbox.
  try {
    const stored = await env.SESSIONS?.get(SUPPORT_EMAIL_KV_KEY, "text");
    const configured = normalizeSupportEmail(stored);
    const emails = [SUPPORT_COPY_EMAIL];
    if (configured && configured !== SUPPORT_COPY_EMAIL) emails.push(configured);
    return [...new Set(emails)];
  } catch {
    return [SUPPORT_COPY_EMAIL];
  }
}

export async function resolveSupportEmail(env: { SESSIONS?: KVNamespace }): Promise<string> {
  try {
    const stored = await env.SESSIONS?.get(SUPPORT_EMAIL_KV_KEY, "text");
    return normalizeSupportEmail(stored) ?? SUPPORT_COPY_EMAIL;
  } catch {
    return SUPPORT_COPY_EMAIL;
  }
}

export async function getSupportRecipients(env: { DB?: D1Database; SESSIONS?: KVNamespace }): Promise<string[]> {
  const emails = await resolveSupportEmails(env);
  return emails.length ? emails : [SUPPORT_COPY_EMAIL];
}

/**
 * Customer-facing emails go to the shopper and configured support inbox.
 */
export async function customerAndSupportRecipients(env: { DB?: D1Database; SESSIONS?: KVNamespace }, customerEmail: string): Promise<string[]> {
  const customer = normalizeSupportEmail(customerEmail);
  const support = await getSupportRecipients(env);
  return [...new Set([...(customer ? [customer] : []), ...support])];
}

export type AdminPaymentAlertInput = {
  kind: "card" | "crypto" | "wire";
  /** Wire: "requested" when the shopper asks; "sent" when admin forwards bank details. */
  event?: "requested" | "sent" | "failed" | "review" | "paid" | "expired" | "gpu-shipping";
  reference: string;
  amount: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  detail: string;
  orderDate?: string | null;
  paymentStatus?: string | null;
  paymentReference?: string | null;
  paymentProvider?: string | null;
  failureReason?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  notes?: string | null;
  items?: { name: string; quantity: number; price?: number }[];
  adminUrl?: string;
};

export type ReceiptLine = {
  name: string;
  quantity: number;
  price: number;
};

export type SendReceiptInput = {
  apiKey: string;
  to: string;
  reference: string;
  customerName: string;
  lines: ReceiptLine[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  currency: string;
  method: string;
  paidAt: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(amount: number, currency: string): string {
  const code = /^[A-Za-z]{3}$/.test(currency ?? "") ? currency.toUpperCase() : "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `$${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
  }
}

function methodLabel(method: string): string {
  if (method === "card") return "Card payment";
  if (method === "crypto") return "Crypto transfer";
  if (method === "wire") return "Wire transfer";
  return method;
}

function shell(title: string, badge: string, body: string, preheader = ""): string {
  return renderShell(title, badge, body, preheader || title, SUPPORT_COPY_EMAIL);
}


export function buildAdminPaymentAlertHtml(input: AdminPaymentAlertInput): string {
  const wireSent = input.kind === "wire" && input.event === "sent";
  const generic = input.reference === "CHECKOUT-OTP" || input.reference === "CHECKOUT";

  const title = generic
    ? "Checkout user action"
    : wireSent
      ? "Wire transfer — bank details sent"
      : input.kind === "wire"
        ? "Wire transfer — bank details requested"
        : input.kind === "card"
          ? "Card payment awaiting review"
          : "Crypto payment awaiting approval";

  const action = generic
    ? "A customer action occurred during checkout."
    : wireSent
      ? "Bank account details were forwarded to the customer. Watch for their proof of payment."
      : input.kind === "wire"
        ? "Open the admin dashboard and forward your bank account details for this order."
        : "Open the admin dashboard to approve or reject this payment.";

  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">
                ${escapeHtml(title)}
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">
                ${escapeHtml(action)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border:1px solid ${BRAND.line};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  ${kvTable([
                    { label: "Order reference", value: input.reference, mono: true },
                    { label: "Order date", value: input.orderDate ?? "Not available" },
                    { label: "Attempted amount", value: money(input.amount, input.currency) },
                    { label: "Currency", value: input.currency },
                    { label: "Payment status", value: input.paymentStatus ?? (input.event === "failed" ? "Failed" : "Awaiting review") },
                    { label: "Payment reference", value: input.paymentReference ?? input.reference, mono: true },
                    { label: "Payment provider", value: input.paymentProvider ?? methodLabel(input.kind) },
                    { label: "Failure reason", value: input.failureReason ?? "Not available" },
                    { label: "Customer name", value: input.customerName },
                    { label: "Customer email", value: input.customerEmail },
                    { label: "Customer phone", value: input.customerPhone ?? "Not available" },
                    { label: "Billing address", value: input.billingAddress ?? "Not available" },
                    { label: "Shipping address", value: input.shippingAddress ?? "Not available" },
                    { label: "Notes", value: input.detail },
                    { label: "Additional notes", value: input.notes ?? "Not available" },
                  ].filter((row) => row.value && row.value !== "Not available"))}
                  ${input.items?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;border-top:1px solid ${BRAND.line};"><tr><td colspan="2" style="padding:10px 0 4px;font-size:13px;font-weight:800;color:${BRAND.ink};">Items purchased</td></tr>${input.items.map((item) => `<tr><td style="padding:8px 0;font-size:14px;color:${BRAND.body};">${escapeHtml(item.name)} <span style="color:${BRAND.muted};">× ${item.quantity}</span></td><td align="right" style="padding:8px 0;font-size:14px;font-weight:600;color:${BRAND.ink};">${item.price === undefined ? "" : escapeHtml(money(item.price * item.quantity, input.currency))}</td></tr>`).join("")}</table>` : ""}
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:24px 32px 32px;">
              <a href="${input.adminUrl ?? "https://genericpcs.com/admin/orders"}" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                Review transaction
              </a>
            </td>
          </tr>`;

  return shell(title, "Payment alert", body, `${title} — ${input.reference}`);
}

export function buildReceiptEmailHtml(input: SendReceiptInput): string {
  const rows = input.lines
    .map(
      (line) => `
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid ${BRAND.line};font-size:14px;color:${BRAND.body};">
                    ${escapeHtml(line.name)} <span style="color:${BRAND.muted};">× ${line.quantity}</span>
                  </td>
                  <td align="right" style="padding:10px 0;border-bottom:1px solid ${BRAND.line};font-size:14px;font-weight:600;color:${BRAND.ink};">
                    ${escapeHtml(money(line.price * line.quantity, input.currency))}
                  </td>
                </tr>`
    )
    .join("");

  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">
                Payment received
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">
                Thanks ${escapeHtml(input.customerName)} — we have approved your payment for order
                <strong style="color:${BRAND.ink};">${escapeHtml(input.reference)}</strong>.
                Your receipt is below. We will email you when the build ships.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:${BRAND.muted};">Receipt</p>
                  <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:${BRAND.ink};font-family:'SF Mono',Menlo,Consolas,monospace;">${escapeHtml(input.reference)}</p>
                  <p style="margin:0;font-size:13px;color:${BRAND.muted};">
                    ${escapeHtml(methodLabel(input.method))} · ${escapeHtml(new Date(input.paidAt).toLocaleString("en-US"))}
                  </p>
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${rows}
                <tr>
                  <td style="padding:10px 0;font-size:14px;color:${BRAND.body};">Subtotal</td>
                  <td align="right" style="padding:10px 0;font-size:14px;color:${BRAND.body};">${escapeHtml(money(input.subtotal, input.currency))}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;font-size:14px;color:${BRAND.body};">Shipping</td>
                  <td align="right" style="padding:4px 0;font-size:14px;color:${BRAND.body};">${input.shipping === 0 ? "Free" : escapeHtml(money(input.shipping, input.currency))}</td>
                </tr>
                ${input.discount > 0 ? `
                <tr>
                  <td style="padding:4px 0;font-size:14px;color:${BRAND.accent};">Discount</td>
                  <td align="right" style="padding:4px 0;font-size:14px;color:${BRAND.accent};">−${escapeHtml(money(input.discount, input.currency))}</td>
                </tr>` : ""}
                <tr>
                  <td style="padding:12px 0 0;font-size:16px;font-weight:800;color:${BRAND.ink};border-top:2px solid ${BRAND.line};">Total paid</td>
                  <td align="right" style="padding:12px 0 0;font-size:16px;font-weight:800;color:${BRAND.ink};border-top:2px solid ${BRAND.line};">${escapeHtml(money(input.total, input.currency))}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 32px 32px;">
              <a href="https://genericpcs.com/profile" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                View your orders
              </a>
            </td>
          </tr>`;

  return shell("Payment receipt", "Receipt", body);
}

export type ResendOptions = { from?: string; text?: string; replyTo?: string | string[]; idempotencyKey?: string; retryAttempts?: number };
async function postResend(
  apiKey: string,
  to: string | string[],
  subject: string,
  html: string,
  _ignored?: string[],
  options: ResendOptions = {}
): Promise<{ ok: boolean; status: number; id?: string }> {
  const recipients = [...new Set((Array.isArray(to) ? to : [to]).map((value) => String(value || "").trim().toLowerCase()).filter(Boolean))];
  const text = options.text ?? htmlToText(html);
  const attempts = Math.max(1, Math.min(4, options.retryAttempts ?? 3));
  let lastStatus = 0;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey.slice(0, 256) } : {}),
        },
        body: JSON.stringify({
          from: options.from ?? PAYMENT_FROM,
          to: recipients,
          subject,
          html,
          text,
          ...(options.replyTo ? { reply_to: options.replyTo } : {}),
        }),
      });
      lastStatus = response.status;
      const payload = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (response.ok) return { ok: true, status: response.status, id: payload?.id };
      console.error("resend send failed", { status: response.status, attempt: attempt + 1, message: payload?.message ?? "", toCount: recipients.length });
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastStatus = 0;
      console.error("resend request failed", { attempt: attempt + 1, error: error instanceof Error ? error.message : String(error), toCount: recipients.length });
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  return { ok: false, status: lastStatus };
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|tr|h1|h2|h3|li|table|div)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function sendReceiptEmail(
  input: SendReceiptInput & { env?: { DB?: D1Database; SESSIONS?: KVNamespace } }
): Promise<{ ok: boolean; status: number }> {
  const to = input.env ? await customerAndSupportRecipients(input.env, input.to) : [String(input.to).trim().toLowerCase(), DEFAULT_SUPPORT_EMAIL];
  return postResend(
    input.apiKey,
    [...new Set(to.filter(Boolean))],
    `Your Generic PCs receipt — ${input.reference}`,
    buildReceiptEmailHtml(input)
  );
}

export type SendWireDetailsInput = {
  apiKey: string;
  /** Shopper, ops inbox, or both — see `customerAndSupportRecipients`. */
  to: string | string[];
  reference: string;
  customerName: string;
  amount: string;
  currency: string;
  wireDetails: WireDetailsPayload;
  /** Lets the shopper resume the exact checkout session from the email. */
  checkoutId?: string;
};

export type WireDetailsPayload = {
  bankName: string;
  accountNumber: string;
  beneficiary: string;
  routing?: string;
  swift?: string;
  reference?: string;
};

export function buildWireDetailsEmailHtml(input: SendWireDetailsInput): string {
  const rows: Array<[string, string]> = [
    ["Bank", input.wireDetails.bankName],
    ["Account number", input.wireDetails.accountNumber],
    ["Beneficiary", input.wireDetails.beneficiary],
  ];

  if (input.wireDetails.routing) rows.push(["Routing", input.wireDetails.routing]);
  if (input.wireDetails.swift) rows.push(["SWIFT", input.wireDetails.swift]);
  rows.push(["Payment reference", input.wireDetails.reference ?? input.reference]);
  rows.push(["Amount due", `${input.amount} ${input.currency}`]);

  const detailRows = rows
    .map(
      ([label, value]) => `
                <tr>
                  <td style="padding:8px 0;font-size:13px;color:${BRAND.muted};">${escapeHtml(label)}</td>
                  <td align="right" style="padding:8px 0;font-size:14px;font-weight:600;color:${BRAND.ink};font-family:'SF Mono',Menlo,Consolas,monospace;">${escapeHtml(value)}</td>
                </tr>`
    )
    .join("");

  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">
                Your bank transfer details
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">
                Hi ${escapeHtml(input.customerName)} — here are the account details for order
                <strong style="color:${BRAND.ink};">${escapeHtml(input.reference)}</strong>.
                Send the payment, then confirm on the checkout page.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  ${detailRows}
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 0;">
              <p style="margin:0;font-size:13px;line-height:1.6;color:${BRAND.muted};">Include the payment reference in your transfer memo so we can match it quickly.</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:24px 32px 32px;">
              <a href="${input.checkoutId ? `https://genericpcs.com/checkout?session=${encodeURIComponent(input.checkoutId)}` : "https://genericpcs.com/checkout"}" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                Open checkout
              </a>
            </td>
          </tr>`;

  return shell("Wire transfer details", "Bank details", body);
}

export async function sendWireDetailsEmail(
  input: SendWireDetailsInput
): Promise<{ ok: boolean; status: number }> {
  return postResend(
    input.apiKey,
    input.to,
    `Your Generic PCs bank details — ${input.reference}`,
    buildWireDetailsEmailHtml(input)
  );
}

export type SendWirePendingInput = {
  apiKey: string;
  customerEmail: string;
  supportEmail?: string;
  reference: string;
  customerName: string;
  amount: string;
  currency: string;
  country: string;
  /** Lets the shopper resume the exact checkout session from the email. */
  checkoutId?: string;
};

export function buildWirePendingCustomerEmailHtml(input: SendWirePendingInput): string {
  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">
                We’re preparing your wire transfer details
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">
                Hi ${escapeHtml(input.customerName)} — we’re finding the correct bank account for <strong style="color:${BRAND.ink};">${escapeHtml(input.country || "your location")}</strong> for order <strong style="color:${BRAND.ink};">${escapeHtml(input.reference)}</strong>.
                Your order is reserved for 5 business days. We’ll email you as soon as the bank details are ready.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Order reference</p>
                  <p style="margin:0 0 12px;font-size:16px;font-weight:700;color:${BRAND.ink};font-family:'SF Mono',Menlo,Consolas,monospace;">${escapeHtml(input.reference)}</p>
                  <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Amount</p>
                  <p style="margin:0;font-size:16px;font-weight:700;color:${BRAND.ink};">${escapeHtml(input.amount)} ${escapeHtml(input.currency)}</p>
                </td></tr>
              </table>
            </td>
          </tr>
          ${input.checkoutId ? `
          <tr>
            <td align="center" style="padding:0 32px 32px;">
              <a href="https://genericpcs.com/checkout?session=${encodeURIComponent(input.checkoutId)}" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                View your checkout
              </a>
            </td>
          </tr>` : ""}`;
  return shell("Wire transfer pending", "Wire transfer", body);
}

export function buildWirePendingSupportEmailHtml(input: SendWirePendingInput): string {
  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">
                Wire details needed
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">
                A customer is waiting for wire transfer bank details. Send the account details from the admin Payments/Orders page when ready.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  ${[["Reference", input.reference], ["Customer", input.customerName], ["Email", input.customerEmail], ["Country", input.country || "Unknown"], ["Amount", `${input.amount} ${input.currency}`]].map(([k,v]) => `<p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">${escapeHtml(k)}</p><p style="margin:0 0 12px;font-size:15px;font-weight:600;color:${BRAND.ink};">${escapeHtml(v)}</p>`).join("")}
                </td></tr>
              </table>
            </td>
          </tr>`;
  return shell("Wire details needed", "Admin action", body);
}

export async function sendWirePendingEmails(input: SendWirePendingInput): Promise<void> {
  const support = normalizeSupportEmail(input.supportEmail) ?? DEFAULT_SUPPORT_EMAIL;
  await Promise.allSettled([
    postResend(input.apiKey, input.customerEmail, `Generic PCs — we’re preparing your wire details — ${input.reference}`, buildWirePendingCustomerEmailHtml(input)),
    postResend(input.apiKey, support, `[${input.reference}] Wire bank details needed — ${input.country || "Unknown"}`, buildWirePendingSupportEmailHtml(input)),
  ]);
}

export async function sendCheckoutWireSetupAlert(input: { apiKey: string; to?: string; customerEmail: string; customerName?: string }): Promise<void> {
  const to = normalizeSupportEmail(input.to) ?? DEFAULT_SUPPORT_EMAIL;
  const body = `
          <tr><td style="padding:32px 32px 8px;">
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">Set up wire transfer account</h1>
            <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">A customer tapped Checkout and is verifying their email. Please prepare/set up a wire transfer account for this user in case they choose wire transfer.</p>
          </td></tr>
          <tr><td style="padding:16px 32px 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;"><tr><td style="padding:18px 20px;">
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Customer email</p>
              <p style="margin:0 0 12px;font-size:15px;font-weight:600;color:${BRAND.ink};">${escapeHtml(input.customerEmail)}</p>
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Customer name</p>
              <p style="margin:0;font-size:15px;font-weight:600;color:${BRAND.ink};">${escapeHtml(input.customerName || "Unknown")}</p>
            </td></tr></table>
          </td></tr>`;
  await postResend(input.apiKey, to, `[Checkout] Set up wire transfer account — ${input.customerEmail}`, shell("Wire setup needed", "Admin action", body)).catch((e) => console.error("checkout wire setup alert failed:", e));
}

export type CartAddAlertInput = {
  apiKey: string;
  to?: string;
  cartId: string;
  userEmail?: string | null;
  item: { id: string; name: string; kind?: string; price: number; quantity: number; meta?: string; href?: string };
};

export function buildCartAddEmailHtml(input: CartAddAlertInput): string {
  const rows = [["Item", input.item.name], ["Kind", input.item.kind || "—"], ["Price", money(input.item.price, "USD")], ["Quantity", String(input.item.quantity)], ["Cart", input.cartId], ["User", input.userEmail || "Guest"], ["Meta", input.item.meta || "—"], ["Link", input.item.href || "—"]]
    .map(([k,v]) => `<tr><td style="padding:8px 0;font-size:13px;color:${BRAND.muted};vertical-align:top;">${escapeHtml(k)}</td><td align="right" style="padding:8px 0;font-size:14px;font-weight:600;color:${BRAND.ink};">${escapeHtml(v)}</td></tr>`)
    .join("");
  const body = `
          <tr><td style="padding:32px 32px 8px;">
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">Item added to cart</h1>
            <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">A customer added an item to their cart.</p>
          </td></tr>
          <tr><td style="padding:16px 32px 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;"><tr><td style="padding:18px 20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
            </td></tr></table>
          </td></tr>`;
  return shell("Cart item added", "Cart alert", body);
}

export async function sendCartAddEmail(input: CartAddAlertInput): Promise<void> {
  const to = normalizeSupportEmail(input.to) ?? DEFAULT_SUPPORT_EMAIL;
  const result = await postResend(input.apiKey, to, `[Cart] ${input.item.name} added`, buildCartAddEmailHtml(input));
  if (!result.ok) console.error("cart add email failed:", result.status, "to", to);
}

export type ContactMessageInput = {
  apiKey: string;
  to?: string | string[];
  name: string;
  email: string;
  subject: string;
  message: string;
  country?: string | null;
};

export function buildContactMessageEmailHtml(input: ContactMessageInput): string {
  const rows: Array<[string, string]> = [
    ["Name", input.name],
    ["Email", input.email],
    ["Subject", input.subject],
    ["Country", input.country || "—"],
  ];
  const detailRows = rows.map(([k,v]) => `
                <tr>
                  <td style="padding:8px 0;font-size:13px;color:${BRAND.muted};vertical-align:top;width:110px;">${escapeHtml(k)}</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:600;color:${BRAND.ink};">${escapeHtml(v)}</td>
                </tr>`).join("");
  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">New support message</h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">A customer sent a message from the website contact form.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows}</table>
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 32px;">
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Message</p>
              <div style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:12px;padding:16px 18px;font-size:14px;line-height:1.7;color:${BRAND.body};white-space:pre-wrap;">${escapeHtml(input.message)}</div>
            </td>
          </tr>`;
  return shell("New support message", "Support", body);
}

export async function sendContactMessageEmail(input: ContactMessageInput): Promise<void> {
  const configured = Array.isArray(input.to) ? input.to : input.to ? [input.to] : [];
  const to = [...new Set([...configured, SUPPORT_COPY_EMAIL].map((value) => String(value || "").trim().toLowerCase()).filter(Boolean))];
  const result = await postResend(input.apiKey, to, `[Support] ${input.subject} — ${input.email}`, buildContactMessageEmailHtml(input)).catch((e) => { console.error("contact message email failed:", e); return { ok: false, status: 0 }; });
  if (!result.ok) console.error("contact message email failed:", result.status);
}

export type CustomBuildRequestEmailInput = {
  apiKey: string;
  to?: string | string[];
  name: string;
  email: string;
  contact?: string | null;
  budget?: string | null;
  requestText: string;
  specs?: { label: string; value: string }[];
  images?: string[];
  createdAt?: string;
};

export function buildCustomBuildRequestEmailHtml(input: CustomBuildRequestEmailInput): string {
  const buildType = /Build type:\s*(.+)/i.exec(input.requestText)?.[1]?.trim() || "Custom build";
  const rows: Array<[string, string]> = [
    ["Build type", buildType],
    ["Name", input.name],
    ["Email", input.email],
    ["Contact", input.contact || "—"],
    ["Budget", input.budget || "—"],
    ["Submitted", input.createdAt ? new Date(input.createdAt).toLocaleString("en-US") : new Date().toLocaleString("en-US")],
  ];
  const detailRows = rows.map(([k, v]) => `
                <tr>
                  <td style="padding:8px 0;font-size:13px;color:${BRAND.muted};vertical-align:top;width:120px;">${escapeHtml(k)}</td>
                  <td style="padding:8px 0;font-size:14px;font-weight:600;color:${BRAND.ink};">${escapeHtml(v)}</td>
                </tr>`).join("");
  const specsHtml = input.specs?.length
    ? `<tr><td style="padding:8px 32px 8px;"><p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Additional specs</p><div style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:12px;padding:12px 16px;font-size:14px;line-height:1.7;color:${BRAND.body};">${input.specs.map((s) => `<div>• ${escapeHtml(s.label)}: ${escapeHtml(s.value)}</div>`).join("")}</div></td></tr>`
    : "";
  const imagesHtml = input.images?.length
    ? `<tr><td style="padding:8px 32px 8px;"><p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Uploaded images</p><div style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:12px;padding:12px 16px;font-size:13px;line-height:1.7;">${input.images.map((url) => `<div><a href="${escapeHtml(url)}" style="color:${BRAND.accent};">${escapeHtml(url)}</a></div>`).join("")}</div></td></tr>`
    : "";
  const body = `
          <tr>
            <td style="padding:32px 32px 8px;">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">New custom build request</h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">A customer submitted a custom build request from the custom build page.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;">
                <tr><td style="padding:18px 20px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detailRows}</table>
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 8px;">
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Request details</p>
              <div style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:12px;padding:16px 18px;font-size:14px;line-height:1.7;color:${BRAND.body};white-space:pre-wrap;">${escapeHtml(input.requestText)}</div>
            </td>
          </tr>
          ${specsHtml}
          ${imagesHtml}
          <tr><td align="center" style="padding:20px 32px 32px;"><a href="https://genericpcs.com/admin#custom-builds" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">Review in admin</a></td></tr>`;
  return shell("New custom build request", "Custom build", body, `Custom build request from ${input.name}`);
}

export async function sendCustomBuildRequestEmail(input: CustomBuildRequestEmailInput): Promise<void> {
  const configured = Array.isArray(input.to) ? input.to : input.to ? [input.to] : [];
  const to = [...new Set([...configured, SUPPORT_COPY_EMAIL].map((value) => String(value || "").trim().toLowerCase()).filter(Boolean))];
  const result = await postResend(input.apiKey, to, `[Custom Build Request] ${input.name} — ${buildTypeOf(input.requestText)}`, buildCustomBuildRequestEmailHtml(input)).catch((e) => { console.error("custom build request email failed:", e); return { ok: false, status: 0 }; });
  if (!result.ok) console.error("custom build request email failed:", result.status);
}

function buildTypeOf(requestText: string): string {
  return /Build type:\s*(.+)/i.exec(requestText)?.[1]?.trim() || "Custom build";
}

export type AccountSecurityInput = { apiKey: string; to: string; name: string; email: string; event: string; timestamp?: string; supportEmail?: string };

export async function sendAccountSecurityEmail(input: AccountSecurityInput): Promise<void> {
  const rendered = renderEmail({
    title: "Security notification for your account",
    preheader: `${input.event} — ${input.email}`,
    description: `Hi ${input.name}, a security-relevant change was made to your Generic PCs account. If this was not you, contact support immediately.`,
    badge: "Account security",
    sections: [{ title: "Change details", rows: [
      { label: "Event", value: input.event },
      { label: "Account email", value: input.email },
      { label: "Customer name", value: input.name },
      { label: "Timestamp", value: input.timestamp ?? "Not available" },
    ] }],
    cta: { label: "Review account", url: "https://genericpcs.com/profile" },
    secondaryCta: { label: "Contact support", url: `mailto:${input.supportEmail ?? SUPPORT_COPY_EMAIL}`, secondary: true },
    reason: "You are receiving this because your Generic PCs account security settings changed.",
  });
  await postResend(input.apiKey, input.to, `Security notification — ${input.event}`, rendered.html, undefined, { text: rendered.text }).catch((e) => console.error("account security email failed:", e));
}

export type WelcomeEmailInput = { apiKey: string; to: string; name: string; email: string; createdAt?: string; verificationUrl?: string; supportEmail?: string };

export async function sendWelcomeEmail(input: WelcomeEmailInput): Promise<void> {
  const rendered = renderEmail({
    title: "Welcome to Generic PCs",
    preheader: "Your account is created. Verify your email to finish setup.",
    description: `Hi ${input.name}, welcome to Generic PCs. You are receiving this because an account was created with this email address. Verify your email to access orders, saved builds, and support.`,
    badge: "Account",
    sections: [{ title: "Account details", rows: [
      { label: "Name", value: input.name },
      { label: "Email", value: input.email },
      { label: "Member tier", value: "Member" },
      { label: "Created", value: input.createdAt ?? "Not available" },
    ] }],
    cta: { label: "Verify email and continue", url: input.verificationUrl ?? "https://genericpcs.com/verify-otp" },
    reason: "You are receiving this because someone created a Generic PCs account with this email address.",
    supportEmail: input.supportEmail,
  });
  await postResend(input.apiKey, input.to, "Welcome to Generic PCs — verify your email", rendered.html, undefined, { text: rendered.text, replyTo: input.supportEmail ?? SUPPORT_COPY_EMAIL }).catch((e) => console.error("welcome email failed:", e));
}

export type SupportAcknowledgementInput = { apiKey: string; to: string; name: string; email: string; subject: string; message: string; ticketRef: string; submittedAt: string; country?: string | null; category?: string | null; relatedOrder?: string | null; status?: string | null; supportEmail?: string };

export async function sendSupportAcknowledgementEmail(input: SupportAcknowledgementInput): Promise<void> {
  const rendered = renderEmail({
    title: "We received your support request",
    preheader: `Support request ${input.ticketRef} received. We aim to reply within one business day.`,
    description: `Hi ${input.name}, thanks for contacting Generic PCs. You are receiving this because you submitted a support request. No action is required right now; keep reference ${input.ticketRef} for any follow-up.`,
    badge: "Support request",
    sections: [{ title: "Request details", rows: [
      { label: "Ticket reference", value: input.ticketRef, mono: true },
      { label: "Subject", value: input.subject },
      { label: "Category", value: input.category ?? "General support" },
      { label: "Related order", value: input.relatedOrder ?? "Not provided" },
      { label: "Status", value: input.status ?? "Received" },
      { label: "Submitted", value: input.submittedAt },
      { label: "Customer", value: input.name },
      { label: "Email", value: input.email },
      { label: "Country", value: input.country ?? "Not provided" },
    ] }, { title: "Your message", text: input.message }],
    cta: { label: "Visit support center", url: "https://genericpcs.com/support" },
    reason: "You are receiving this because you submitted a support request to Generic PCs.",
  });
  await postResend(input.apiKey, input.to, `Support request received — ${input.ticketRef}`, rendered.html, undefined, { text: rendered.text, replyTo: input.supportEmail ?? SUPPORT_COPY_EMAIL }).catch((e) => console.error("support acknowledgement email failed:", e));
}

export type OrderPlacedInput = {
  apiKey: string;
  to: string | string[];
  reference: string;
  customerName: string;
  method: string;
  total: number;
  currency: string;
  lines: ReceiptLine[];
  paymentInstructions?: string;
};

export function buildOrderPlacedEmailHtml(input: OrderPlacedInput): string {
  const rows = input.lines.map((line) => `
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid ${BRAND.line};font-size:14px;color:${BRAND.body};">${escapeHtml(line.name)} <span style="color:${BRAND.muted};">× ${line.quantity}</span></td>
                  <td align="right" style="padding:10px 0;border-bottom:1px solid ${BRAND.line};font-size:14px;font-weight:600;color:${BRAND.ink};">${escapeHtml(money(line.price * line.quantity, input.currency))}</td>
                </tr>`).join("");
  const body = `
          <tr><td style="padding:32px 32px 8px;">
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">Order received</h1>
            <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">Hi ${escapeHtml(input.customerName)} — we received your order <strong style="color:${BRAND.ink};">${escapeHtml(input.reference)}</strong>. ${escapeHtml(input.paymentInstructions || "We’ll update you as payment is processed.")}</p>
          </td></tr>
          <tr><td style="padding:16px 32px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.surface};border-radius:12px;"><tr><td style="padding:18px 20px;">
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Reference</p><p style="margin:0 0 12px;font-size:16px;font-weight:700;color:${BRAND.ink};font-family:'SF Mono',Menlo,Consolas,monospace;">${escapeHtml(input.reference)}</p>
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Payment method</p><p style="margin:0 0 12px;font-size:15px;font-weight:600;color:${BRAND.ink};">${escapeHtml(methodLabel(input.method))}</p>
              <p style="margin:0 0 8px;font-size:13px;color:${BRAND.muted};">Total</p><p style="margin:0;font-size:16px;font-weight:700;color:${BRAND.ink};">${escapeHtml(money(input.total, input.currency))}</p>
            </td></tr></table>
          </td></tr>
          <tr><td style="padding:8px 32px 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
          </td></tr>`;
  return shell("Order received", "Order", body);
}

export type CustomBuildUpdateInput = {
  apiKey: string;
  to: string;
  supportEmail?: string;
  id: string;
  name: string;
  email: string;
  contact?: string | null;
  budget?: string | null;
  requestText: string;
  status: string;
  quoteAmount?: number | null;
  quoteCurrency?: string | null;
  quoteMessage?: string | null;
  quoteItems?: { name: string; spec?: string; price?: number; note?: string }[];
  createdAt?: string | null;
  updatedAt?: string | null;
};

export async function sendCustomBuildUpdateEmail(input: CustomBuildUpdateInput): Promise<{ ok: boolean; status: number }> {
  const support = input.supportEmail ?? SUPPORT_COPY_EMAIL;
  const currency = input.quoteCurrency || "USD";
  const items = (input.quoteItems ?? []).map((item) => `${item.name}${item.spec ? `: ${item.spec}` : ""}${item.note ? ` — ${item.note}` : ""}${item.price === undefined ? "" : ` — ${money(item.price, currency)}`}`);
  const rendered = renderEmail({
    title: input.quoteAmount != null ? "Your custom build quote" : "Your custom build update",
    preheader: input.quoteAmount != null ? `Custom build quote ${money(input.quoteAmount, currency)}. Review and add to cart.` : `Custom build request update: ${input.status}.`,
    description: `Hi ${input.name}, we reviewed your custom build request. You are receiving this because you submitted a custom PC request to Generic PCs.`,
    badge: "Custom build",
    sections: [
      { title: "Request", rows: [
        { label: "Request reference", value: input.id.slice(0, 8), mono: true },
        { label: "Status", value: input.status },
        { label: "Submitted", value: input.createdAt ?? "Not available" },
        { label: "Updated", value: input.updatedAt ?? "Not available" },
        { label: "Customer email", value: input.email },
        { label: "Customer phone", value: input.contact ?? "Not available" },
        { label: "Requested budget", value: input.budget ?? "Not specified" },
      ] },
      ...(input.quoteAmount != null ? [{ title: "Quote", rows: [{ label: "Quote amount", value: money(input.quoteAmount, currency) }, { label: "Currency", value: currency }] }] : []),
      ...(input.quoteMessage ? [{ title: "Admin notes", text: input.quoteMessage }] : []),
      ...(items.length ? [{ title: "Suggested build items", text: items.join("\n"), html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">${items.map((item) => `<tr><td style="padding:8px 0;border-bottom:1px solid ${BRAND.line};font-size:14px;color:${BRAND.body};">${escapeHtml(item)}</td></tr>`).join("")}</table>` }] : []),
      { title: "Original request", text: input.requestText },
    ],
    cta: { label: input.quoteAmount != null ? "Review quote and add to cart" : "View custom builds", url: input.quoteAmount != null ? `https://genericpcs.com/custom-builds#${input.id}` : "https://genericpcs.com/custom-builds" },
    footerNote: `Questions? Reply to this email or contact ${support}.`,
  });
  const supportRendered = renderEmail({
    title: input.quoteAmount != null ? "Custom build quote sent" : "Custom build update sent",
    preheader: `Custom build request ${input.id.slice(0, 8)} — ${input.status}.`,
    description: `A custom build update was sent to ${input.email}.`,
    badge: "Internal notification",
    audience: "internal",
    sections: [...renderedTextSections(input, currency, items)],
    cta: { label: "Review custom build", url: `https://genericpcs.com/admin#custom-build-${input.id}` },
  });
  const results = await Promise.allSettled([
    postResend(input.apiKey, input.to, input.quoteAmount != null ? `Your custom build quote — ${money(input.quoteAmount, currency)}` : `Custom build update — ${input.status}`, rendered.html, undefined, { text: rendered.text, replyTo: support }),
    postResend(input.apiKey, support, `[CUSTOM BUILD] ${input.quoteAmount != null ? "Quote sent" : "Update sent"} — Request ${input.id.slice(0, 8)}`, supportRendered.html, undefined, { text: supportRendered.text, replyTo: input.email }),
  ]);
  const ok = results.every((r) => r.status === "fulfilled" && r.value.ok);
  if (!ok) console.error("custom build update email failed", results.map((r) => r.status === "fulfilled" ? r.value : r.reason).map((r) => String(r)));
  return { ok, status: 200 };
}

function renderedTextSections(input: CustomBuildUpdateInput, currency: string, items: string[]) {
  return [{ title: "Request", rows: [{ label: "Reference", value: input.id.slice(0, 8) }, { label: "Customer", value: input.name }, { label: "Email", value: input.email }, { label: "Status", value: input.status }, { label: "Quote", value: input.quoteAmount == null ? "Not set" : money(input.quoteAmount, currency) }] }, { title: "Items", text: items.join("\n") || "Not specified" }];
}

export type PaymentFailureInput = {
  apiKey: string;
  to: string;
  supportEmail?: string;
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  amount: number;
  currency: string;
  method: string;
  provider: string;
  failureReason: string;
  paymentReference?: string | null;
  orderDate?: string | null;
  retryUrl?: string;
};

export async function sendPaymentFailureEmail(input: PaymentFailureInput): Promise<void> {
  const rendered = renderEmail({
    title: "Payment not completed",
    preheader: `Payment for order ${input.reference} was not completed. No charge has been confirmed by Generic PCs.`,
    description: `Hi ${input.customerName}, your payment for order ${input.reference} was not completed. You can review the order and try again.`,
    badge: "Payment update",
    sections: [{ title: "Payment details", rows: [
      { label: "Order reference", value: input.reference, mono: true },
      { label: "Attempted amount", value: money(input.amount, input.currency) },
      { label: "Currency", value: input.currency },
      { label: "Payment method", value: input.method },
      { label: "Payment provider", value: input.provider },
      { label: "Failure reason", value: input.failureReason },
      { label: "Payment reference", value: input.paymentReference ?? input.reference, mono: true },
      { label: "Order date", value: input.orderDate ?? "Not available" },
      { label: "Customer", value: input.customerName },
      { label: "Email", value: input.customerEmail },
      { label: "Phone", value: input.customerPhone ?? "Not available" },
    ] }],
    cta: { label: "Review order", url: input.retryUrl ?? "https://genericpcs.com/checkout" },
    reason: "You are receiving this because a payment attempt for your Generic PCs order was not completed.",
  });
  const support = normalizeSupportEmail(input.supportEmail) ?? SUPPORT_COPY_EMAIL;
  await postResend(input.apiKey, input.to, `Payment not completed — order ${input.reference}`, rendered.html, undefined, { text: rendered.text }).catch((e) => console.error("payment failure email failed:", e));
  await postResend(input.apiKey, support, `[PAYMENT ALERT] Payment failed — ${input.reference}`, rendered.html, undefined, { text: rendered.text, replyTo: input.customerEmail }).catch((e) => console.error("payment failure admin alert failed:", e));
}

export async function sendOrderPlacedEmail(input: OrderPlacedInput): Promise<void> {
  await postResend(input.apiKey, input.to, `Generic PCs order received — ${input.reference}`, buildOrderPlacedEmailHtml(input)).catch((e) => console.error("order placed email failed:", e));
}

export type OrderStatusEmailInput = {
  apiKey: string;
  to: string;
  reference: string;
  customerName: string;
  status: string;
};

export function buildOrderStatusEmailHtml(input: OrderStatusEmailInput): string {
  const status = input.status.replace(/_/g, " ");
  const body = `
          <tr><td style="padding:32px 32px 8px;">
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${BRAND.ink};">Order update</h1>
            <p style="margin:0;font-size:15px;line-height:1.65;color:${BRAND.body};">Hi ${escapeHtml(input.customerName)} — your order <strong style="color:${BRAND.ink};">${escapeHtml(input.reference)}</strong> is now <strong style="color:${BRAND.ink};">${escapeHtml(status)}</strong>.</p>
          </td></tr>
          <tr><td align="center" style="padding:24px 32px 32px;">
            <a href="https://genericpcs.com/profile" style="display:inline-block;padding:13px 26px;background:${BRAND.accent};border-radius:10px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">View your order</a>
          </td></tr>`;
  return shell("Order update", "Order", body);
}

export async function sendOrderStatusEmail(input: OrderStatusEmailInput & { env?: { DB?: D1Database; SESSIONS?: KVNamespace } }): Promise<void> {
  const to = input.env ? await customerAndSupportRecipients(input.env, input.to) : [String(input.to).trim().toLowerCase(), DEFAULT_SUPPORT_EMAIL];
  await postResend(input.apiKey, [...new Set(to.filter(Boolean))], `Generic PCs order ${input.status.replace(/_/g, " ")} — ${input.reference}`, buildOrderStatusEmailHtml(input)).catch((e) => console.error("order status email failed:", e));
}

/** Best-effort email to every admin about a payment event. */
export async function notifyAdminsPaymentEvent(
  env: { RESEND_API_KEY?: string; DB: D1Database; SESSIONS?: KVNamespace },
  input: AdminPaymentAlertInput
): Promise<void> {
  if (!env.RESEND_API_KEY) return;

  try {
    const unique = await getSupportRecipients(env);

    const wireSent = input.kind === "wire" && input.event === "sent";
    const generic = input.reference === "CHECKOUT-OTP" || input.reference === "CHECKOUT";
    const subject = generic
      ? `[Checkout] ${input.detail} — ${input.customerEmail}`
      : input.kind === "wire"
        ? wireSent
          ? `[${input.reference}] Bank details sent — ${money(input.amount, input.currency)}`
          : `[${input.reference}] Wire details requested — ${money(input.amount, input.currency)}`
        : input.kind === "card"
          ? `[${input.reference}] Card payment pending review — ${money(input.amount, input.currency)}`
          : `[${input.reference}] Crypto payment pending approval — ${money(input.amount, input.currency)}`;

    await postResend(
      env.RESEND_API_KEY,
      unique,
      subject,
      buildAdminPaymentAlertHtml(input)
    );
  } catch (error) {
    console.error("admin payment alert failed:", error);
  }
}

/** Send admin alert email (e.g., new user registered, card submitted). */
export async function sendAdminAlertEmail(
  apiKey: string,
  to: string,
  subject: string,
  message: string
): Promise<void> {
  await postResend(
    apiKey,
    to,
    subject,
    shell(
      "Admin alert",
      "Admin alert",
      `<tr><td style="padding:32px 32px 8px;"><h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:800;color:#12151c;">Admin alert</h1><p style="margin:0;font-size:15px;line-height:1.65;color:#5c5e66;">${escapeHtml(message)}</p></td></tr>`
    )
  );
}
