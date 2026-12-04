import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { DEFAULT_SUPPORT_EMAIL } from "../src/email";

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

function makeEnv() {
  return {
    RESEND_API_KEY: "test-key",
    DB: {
      prepare: () => ({
        bind: () => ({
          run: async () => ({ meta: { changes: 1 } }),
          first: async () => null,
          all: async () => ({ results: [] }),
        }),
      }),
    },
    SESSIONS: {
      get: async () => null,
      put: async () => undefined,
      delete: async () => undefined,
    },
    MEDIA: { put: async () => ({}), get: async () => null },
  } as never;
}

function recipients(body: Record<string, unknown>): string[] {
  return ([] as string[]).concat(
    (body.to as string | string[] | undefined) ?? []
  );
}

describe("POST /api/checkout/send-otp", () => {
  it("only emails the verification code and never a wire-transfer alert", async () => {
    const request = new Request("https://api.test/api/checkout/send-otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "shopper@example.com" }),
    });

    const ctx = {
      waitUntil: () => undefined,
      passThroughOnException: () => undefined,
    } as unknown as ExecutionContext;

    const response = await worker.fetch(request, makeEnv(), ctx);
    expect(response.status).toBe(200);

    // Exactly one email: the customer's OTP. No support/wire alert may leak.
    expect(captured).toHaveLength(1);
    expect(recipients(captured[0].body)).toContain("shopper@example.com");
    expect(recipients(captured[0].body)).not.toContain(DEFAULT_SUPPORT_EMAIL);
    expect(String(captured[0].body.subject).toLowerCase()).not.toContain("wire");
    expect(String(captured[0].body.html).toLowerCase()).not.toContain(
      "wire transfer account"
    );
  });
});
