import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";

type Put = { key: string; size: number; contentType?: string };

let puts: Put[] = [];

function makeEnv() {
  puts = [];
  return {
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
      list: async () => ({ keys: [] }),
    },
    MEDIA: {
      put: async (key: string, bytes: ArrayBuffer | Uint8Array, opts?: { httpMetadata?: { contentType?: string } }) => {
        const size = bytes instanceof ArrayBuffer ? bytes.byteLength : bytes.byteLength;
        puts.push({ key, size, contentType: opts?.httpMetadata?.contentType });
        return {};
      },
      get: async () => null,
      delete: async () => undefined,
    },
  } as never;
}

async function upload(file: File) {
  const form = new FormData();
  form.append("file", file);
  const request = new Request("https://api.test/api/custom-build-uploads", {
    method: "POST",
    body: form,
  });
  return worker.fetch(request, makeEnv());
}

describe("POST /api/custom-build-uploads", () => {
  it("stores a PNG and returns a public URL", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const response = await upload(new File([bytes], "part.png", { type: "image/png" }));
    expect(response.status).toBe(201);
    const body = (await response.json()) as { url?: string; key?: string };
    expect(body.url).toMatch(/^\/api\/images\/products\/[0-9a-f-]+\.png$/);
    expect(body.key).toMatch(/^products\/[0-9a-f-]+\.png$/);
    expect(puts).toHaveLength(1);
    expect(puts[0].contentType).toBe("image/png");
  });

  it("accepts JPEG and WEBP", async () => {
    let res = await upload(new File([new Uint8Array([1])], "a.jpg", { type: "image/jpeg" }));
    expect(res.status).toBe(201);
    expect(((await res.json()) as { url: string }).url).toMatch(/\.jpg$/);
    res = await upload(new File([new Uint8Array([1])], "b.webp", { type: "image/webp" }));
    expect(res.status).toBe(201);
    expect(((await res.json()) as { url: string }).url).toMatch(/\.webp$/);
  });

  it("infers the image type from the extension when the MIME type is empty", async () => {
    const response = await upload(new File([new Uint8Array([1])], "part.png", { type: "" }));
    expect(response.status).toBe(201);
    expect(((await response.json()) as { url: string }).url).toMatch(/\.png$/);
    expect(puts[0].contentType).toBe("image/png");
  });

  it("rejects HEIC with a helpful message", async () => {
    const response = await upload(new File([new Uint8Array([1])], "iphone.heic", { type: "image/heic" }));
    expect(response.status).toBe(415);
    expect(((await response.json()) as { error: string }).error).toContain("PNG, JPG");
    expect(puts).toHaveLength(0);
  });

  it("rejects non-image files with 415", async () => {
    const response = await upload(new File([new Uint8Array([1])], "notes.txt", { type: "text/plain" }));
    expect(response.status).toBe(415);
    expect(puts).toHaveLength(0);
  });

  it("rejects a file with no file part with 400", async () => {
    const request = new Request("https://api.test/api/custom-build-uploads", {
      method: "POST",
      body: new FormData(),
    });
    const response = await worker.fetch(request, makeEnv());
    expect(response.status).toBe(400);
  });
});
