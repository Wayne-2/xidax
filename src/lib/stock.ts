/** Stock helpers shared by storefront catalogue cards and detail pages. */

const BUILT_TO_ORDER = new Set(["built-to-order", "built-in-order"]);

/**
 * True when an item is explicitly tracked (has a numeric count) and none are
 * left. Built-to-order items and items without a tracked count are never sold
 * out.
 */
export function isSoldOut(
  stock: string,
  stockCount?: number | null
): boolean {
  if (BUILT_TO_ORDER.has(stock)) return false;

  return (
    typeof stockCount === "number" &&
    Number.isFinite(stockCount) &&
    stockCount <= 0
  );
}

/** True when a tracked item has only a few units left (1–3). */
export function isLowStock(
  stock: string,
  stockCount?: number | null
): boolean {
  if (isSoldOut(stock, stockCount)) return false;

  return (
    typeof stockCount === "number" &&
    Number.isFinite(stockCount) &&
    stockCount > 0 &&
    stockCount <= 3
  );
}

/** Number of units remaining, or null when stock is not tracked. */
export function remainingStock(
  stock: string,
  stockCount?: number | null
): number | null {
  if (BUILT_TO_ORDER.has(stock) || stockCount === null || stockCount === undefined) {
    return null;
  }

  return Number.isFinite(stockCount) ? Math.max(0, Math.floor(stockCount)) : null;
}
