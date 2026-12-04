import { beforeEach, describe, expect, it } from "vitest";
import { createWallet, updateWallet } from "../src/admin-wallets";

type Row = Record<string, unknown>;
let row: Row | null = null;

function makeEnv() {
  const DB = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async run() {
              if (sql.includes("INSERT INTO crypto_wallets")) {
                row = {
                  id: args[0],
                  label: args[1],
                  network: args[2],
                  currency: args[3],
                  address: args[4],
                  qr_code_url: args[5],
                  active: args[6],
                  created_at: args[7],
                  updated_at: args[8],
                };
              } else if (sql.includes("UPDATE crypto_wallets")) {
                row = {
                  ...row,
                  label: args[0],
                  network: args[1],
                  currency: args[2],
                  address: args[3],
                  qr_code_url: args[4],
                  active: args[5],
                  updated_at: args[6],
                };
              }
              return { meta: { changes: 1 } };
            },
            async first() {
              return row ? { ...row } : null;
            },
          };
        },
      };
    },
  };
  return { DB } as never;
}

const base = {
  label: "USDT TRC20",
  network: "usdt_trc20",
  currency: "USDT",
  address: "TGzv6dq3xqZDZH94iJTBTt8sxfBs5nuozS",
};

describe("wallet QR code persistence", () => {
  beforeEach(() => {
    row = null;
  });

  it("stores qrCodeUrl on create", async () => {
    const result = await createWallet(makeEnv(), {
      ...base,
      qrCodeUrl: "/api/images/products/qr-1.png",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.wallet.qrCodeUrl).toBe("/api/images/products/qr-1.png");
    expect(row?.qr_code_url).toBe("/api/images/products/qr-1.png");
  });

  it("updates qrCodeUrl and can clear it with null", async () => {
    const created = await createWallet(makeEnv(), base);
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const updated = await updateWallet(makeEnv(), created.wallet.id, {
      qrCodeUrl: "/api/images/products/qr-2.png",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.wallet.qrCodeUrl).toBe("/api/images/products/qr-2.png");

    const cleared = await updateWallet(makeEnv(), created.wallet.id, { qrCodeUrl: null });
    expect(cleared.ok).toBe(true);
    if (cleared.ok) expect(cleared.wallet.qrCodeUrl).toBeNull();
    expect(row?.qr_code_url).toBeNull();
  });

  it("keeps the existing qrCodeUrl when it is not part of the patch", async () => {
    const created = await createWallet(makeEnv(), {
      ...base,
      qrCodeUrl: "/api/images/products/qr-3.png",
    });
    if (!created.ok) throw new Error("create failed");

    await updateWallet(makeEnv(), created.wallet.id, { label: "Renamed" });
    expect(row?.label).toBe("Renamed");
    expect(row?.qr_code_url).toBe("/api/images/products/qr-3.png");
  });
});
