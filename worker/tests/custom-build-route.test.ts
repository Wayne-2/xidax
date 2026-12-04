import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";

type Captured = { url: string; body: Record<string, unknown> };
let captured: Captured[] = [];

beforeEach(() => {
  captured = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    captured.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : {} });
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
    SESSIONS: { get: async () => null, put: async () => undefined },
    MEDIA: { put: async () => ({}), get: async () => null },
  } as never;
}

describe("POST /api/custom-build-requests", () => {
  it("schedules the support email via ctx.waitUntil and forwards the details", async () => {
    const tasks: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (task: Promise<unknown>) => tasks.push(task),
      passThroughOnException: () => undefined,
    } as unknown as ExecutionContext;

    const request = new Request("https://api.test/api/custom-build-requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Route Tester",
        email: "route@example.com",
        contact: "+15550003333",
        budget: "$3000",
        requestText: "Build type: Build PC with parts\nCPU: Ryzen 9 7950X\nGPU: RTX 4090",
        customerSpecs: [{ label: "RAM", value: "64GB DDR5" }],
        customerImages: ["https://cdn.example.com/pic.png"],
      }),
    });

    const response = await worker.fetch(request, makeEnv(), ctx);
    expect(response.status).toBe(201);

    // The email must be handed to the runtime, not fired-and-forgotten.
    expect(tasks).toHaveLength(1);
    await Promise.all(tasks);

    expect(captured).toHaveLength(1);
    expect(captured[0].url).toBe("https://api.resend.com/emails");
    const recipients = ([] as string[]).concat(
      (captured[0].body.to as string | string[]) ?? []
    );
    expect(recipients).toContain("supportsgenericpcs@gmail.com");
    const html = String(captured[0].body.html);
    expect(html).toContain("New custom build request");
    expect(html).toContain("Ryzen 9 7950X");
    expect(html).toContain("RTX 4090");
    expect(html).toContain("64GB DDR5");
    expect(html).toContain("https://cdn.example.com/pic.png");
    expect(html).toContain("+15550003333");
  });
});
