const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://generic-pcs-api.pcmarketweb.workers.dev"
).replace(/\/+$/, "");

export type ReviewKind = "prebuilds" | "laptops" | "consoles";

export type ProductReview = {
  id: string;
  kind: ReviewKind;
  productId: string;
  productName: string;
  author: string;
  rating: number;
  title: string | null;
  body: string;
  createdAt: string;
};

/** Public: reviews published by the admin for one product. */
export async function fetchProductReviews(
  kind: ReviewKind,
  productId: string
): Promise<ProductReview[]> {
  if (!productId) return [];

  const query = new URLSearchParams({ kind, productId });
  const response = await fetch(`${API_BASE}/api/reviews?${query.toString()}`, {
    cache: "no-store",
  });

  if (!response.ok) return [];

  const payload = (await response.json().catch(() => null)) as
    | { reviews?: ProductReview[] }
    | null;

  return payload?.reviews ?? [];
}
