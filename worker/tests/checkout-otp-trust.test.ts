import { describe, expect, it } from "vitest";
import { isCheckoutOtpVerified } from "../src/checkout";

function envWith(store: Record<string, string> = {}) {
  return {
    SESSIONS: {
      get: async (key: string) => store[key] ?? null,
      put: async () => undefined,
      delete: async () => undefined,
    },
  } as never;
}

describe("isCheckoutOtpVerified", () => {
  it("still requires the first checkout code, even for the account email", async () => {
    expect(
      await isCheckoutOtpVerified(envWith(), "Wayne@Example.com", {
        uid: "u1",
      })
    ).toBe(false);
  });

  it("trusts a code verified earlier in this user session", async () => {
    const env = envWith({
      "checkout-otp-ok:user:u1:shop@example.com": "1",
    });
    expect(
      await isCheckoutOtpVerified(env, "shop@example.com", { uid: "u1" })
    ).toBe(true);
  });

  it("does not reuse verification for a different email or user", async () => {
    const env = envWith({
      "checkout-otp-ok:user:u1:shop@example.com": "1",
    });
    expect(
      await isCheckoutOtpVerified(env, "new@example.com", { uid: "u1" })
    ).toBe(false);
    expect(
      await isCheckoutOtpVerified(env, "shop@example.com", { uid: "u2" })
    ).toBe(false);
  });
});
