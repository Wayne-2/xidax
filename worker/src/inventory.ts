import type { Env } from "./types";

/** A single cart line as needed for inventory accounting. */
export type StockLine = {
  id: string;
  name?: string | null;
  kind?: string | null;
  quantity: number;
};

type ParsedLine = {
  kind: "prebuild" | "laptop" | "console" | "custom";
  productId: string;
  quantity: number;
  name?: string | null;
};

const BUILT_TO_ORDER = new Set(["built-to-order", "built-in-order"]);

function parseLineId(id: string): { kind: string; productId: string } | null {
  const match = id.match(/^(prebuild|laptop|console|custom)-(.+)$/);

  if (!match) return null;

  return { kind: match[1], productId: match[2] };
}

/** Coalesces lines for the same product so counts are decremented once. */
function aggregateLines(lines: StockLine[]): ParsedLine[] {
  const merged = new Map<string, ParsedLine>();

  for (const line of lines) {
    const parsed = parseLineId(line.id);
    if (!parsed) continue;

    const kind = parsed.kind as ParsedLine["kind"];
    const quantity = Math.max(1, Math.floor(Number(line.quantity) || 1));
    const key = `${kind}:${parsed.productId}`;
    const existing = merged.get(key);

    if (existing) {
      existing.quantity += quantity;
    } else {
      merged.set(key, {
        kind,
        productId: parsed.productId,
        quantity,
        name: line.name ?? null,
      });
    }
  }

  return [...merged.values()];
}

type TrackedProduct = {
  id: string;
  stock: string;
  stockCount: number | null;
};

async function loadTrackedProduct(
  env: Env,
  productId: string
): Promise<TrackedProduct | null> {
  const row = await env.DB.prepare(
    "SELECT id, stock, stock_count FROM products WHERE id = ?1"
  )
    .bind(productId)
    .first<{ id: string; stock: string; stock_count: number | null }>();

  if (!row) return null;

  return {
    id: row.id,
    stock: row.stock,
    stockCount: row.stock_count === null ? null : Number(row.stock_count),
  };
}

type TrackedCatalogItem = {
  kind: "laptop" | "console";
  table: "laptops" | "consoles";
  data: Record<string, unknown>;
  stock: string;
  stockCount: number | null;
};

async function loadTrackedCatalogItem(
  env: Env,
  kind: "laptop" | "console",
  productId: string
): Promise<TrackedCatalogItem | null> {
  const table = kind === "laptop" ? "laptops" : "consoles";
  const row = await env.DB.prepare(
    `SELECT data FROM ${table} WHERE id = ?1`
  )
    .bind(productId)
    .first<{ data: string }>();

  if (!row) return null;

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.data) as Record<string, unknown>;
  } catch {
    return null;
  }

  const rawCount = data.stockCount;
  const stockCount =
    typeof rawCount === "number" && Number.isFinite(rawCount)
      ? Math.floor(rawCount)
      : null;

  return {
    kind,
    table,
    data,
    stock: String(data.stock ?? "in-stock"),
    stockCount,
  };
}

function isTracked(stock: string, stockCount: number | null): boolean {
  return !BUILT_TO_ORDER.has(stock) && stockCount !== null;
}

/**
 * Verifies every tracked line has enough units. Untracked (null count) and
 * built-to-order items are always considered available.
 */
export async function checkLinesInStock(
  env: Env,
  lines: StockLine[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  for (const line of aggregateLines(lines)) {
    if (line.kind === "custom") continue;

    if (line.kind === "prebuild") {
      const product = await loadTrackedProduct(env, line.productId);

      // Legacy/hardcoded builds are not in the products table; skip them.
      if (!product) continue;

      if (isTracked(product.stock, product.stockCount) && product.stockCount! < line.quantity) {
        return {
          ok: false,
          error: `${line.name ?? "An item"} only has ${product.stockCount} left in stock.`,
        };
      }
      continue;
    }

    const item = await loadTrackedCatalogItem(env, line.kind, line.productId);

    if (!item) {
      return { ok: false, error: "One of the items in your cart is no longer available." };
    }

    if (isTracked(item.stock, item.stockCount) && item.stockCount! < line.quantity) {
      return {
        ok: false,
        error: `${line.name ?? "An item"} only has ${item.stockCount} left in stock.`,
      };
    }
  }

  return { ok: true };
}

/**
 * Decrements tracked stock for all lines. Safe to call once per paid order;
 * quantities clamp at zero so a stale count never goes negative.
 */
export async function decrementStockForLines(
  env: Env,
  lines: StockLine[]
): Promise<void> {
  for (const line of aggregateLines(lines)) {
    if (line.kind === "custom") continue;

    if (line.kind === "prebuild") {
      await env.DB.prepare(
        `UPDATE products
            SET stock_count = max(0, stock_count - ?1), updated_at = ?2
          WHERE id = ?3
            AND stock_count IS NOT NULL
            AND stock = 'in-stock'`
      )
        .bind(line.quantity, new Date().toISOString(), line.productId)
        .run();
      continue;
    }

    const item = await loadTrackedCatalogItem(env, line.kind, line.productId);

    if (!item || !isTracked(item.stock, item.stockCount)) continue;

    const nextCount = Math.max(0, (item.stockCount ?? 0) - line.quantity);
    const nextData = { ...item.data, stockCount: nextCount };

    await env.DB.prepare(
      `UPDATE ${item.table} SET data = ?1, updated_at = ?2 WHERE id = ?3`
    )
      .bind(JSON.stringify(nextData), new Date().toISOString(), line.productId)
      .run();
  }
}
