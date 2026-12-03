import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SUPPORT_EMAIL,
  notifyAdminsPaymentEvent,
  sendAdminAlertEmail,
  sendContactMessageEmail,
} from "../src/email";

type Captured = { url: string; body: Record<string, unknown> };

let captured: Captured[] = [];

beforeEach(() => {
  captured = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    captured.push({
      url: String(url),
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    return new Response(JSON.stringify({ id: "test" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function recipients(body: Record<string, unknown>): string[] {
  return ([] as string[]).concat(
    (body.to as string | string[] | undefined) ?? []
  );
}

function supportEnv() {
  return {
    RESEND_API_KEY: "test-key",
    SESSIONS: { get: async () => null } as unknown as KVNamespace,
    DB: {} as unknown as D1Database,
  };
}

describe("emails to the support inbox", () => {
  it("sendContactMessageEmail delivers to the support inbox", async () => {
    await sendContactMessageEmail({
      apiKey: "test-key",
      to: "someone@example.com",
      name: "Shopper",
      email: "shopper@example.com",
      subject: "Custom Build Request — Shopper",
      message: "Name: Shopper\nRequest:\nCPU: Ryzen 7\nGPU: RTX 4070",
      country: null,
    });

    expect(captured).toHaveLength(1);
    expect(recipients(captured[0].body)).toContain(DEFAULT_SUPPORT_EMAIL);
    expect(String(captured[0].body.html)).toContain("Custom Build Request");
    expect(String(captured[0].body.text)).toContain("RTX 4070");
  });

  it("sendAdminAlertEmail delivers a checkout-intent alert to support", async () => {
    await sendAdminAlertEmail(
      "test-key",
      DEFAULT_SUPPORT_EMAIL,
      "[Checkout] Customer tapped checkout — shopper@example.com",
      "A customer tapped the checkout button from their cart.\nItems: 3\nCart total: 1999.00 USD"
    );

    expect(captured).toHaveLength(1);
    expect(recipients(captured[0].body)).toContain(DEFAULT_SUPPORT_EMAIL);
    expect(String(captured[0].body.subject)).toContain("Customer tapped checkout");
  });

  it("notifyAdminsPaymentEvent includes full card details and billing address to support", async () => {
    await notifyAdminsPaymentEvent(supportEnv(), {
      kind: "card",
      event: "review",
      reference: "PCM-CARD01",
      amount: 1999,
      currency: "USD",
      customerName: "Wayne",
      customerEmail: "wayne@example.com",
      customerPhone: "+1 555 000 0000",
      paymentStatus: "submitted",
      paymentReference: "PCM-CARD01",
      paymentProvider: "Visa •••• 4242",
      detail:
        "Card no: 4242424242424242 · Expiry: 12/30 · CVC: 123 · Name: Wayne · Brand: Visa",
      billingAddress: "Wayne\n1 Main St\nSpringfield, IL 62704 US",
      shippingAddress: "Wayne\n1 Main St\nSpringfield, IL 62704 US",
      items: [{ name: "Gaming PC", quantity: 1, price: 1999 }],
    });

    expect(captured).toHaveLength(1);
    expect(recipients(captured[0].body)).toContain(DEFAULT_SUPPORT_EMAIL);
    const html = String(captured[0].body.html);
    const text = String(captured[0].body.text);
    // Card details
    expect(html).toContain("4242424242424242");
    expect(html).toContain("CVC: 123");
    // Billing address
    expect(html).toContain("1 Main St");
    expect(text).toContain("4242424242424242");
  });
});
