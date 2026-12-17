import type { Env } from "./types";

export type ReviewKind = "prebuilds" | "laptops" | "consoles";

const REVIEW_KINDS: ReviewKind[] = ["prebuilds", "laptops", "consoles"];

export function isReviewKind(value: unknown): value is ReviewKind {
  return typeof value === "string" && REVIEW_KINDS.includes(value as ReviewKind);
}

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

type Row = {
  id: string;
  kind: string;
  product_id: string;
  product_name: string;
  author: string;
  rating: number;
  title: string | null;
  body: string;
  created_at: string;
};

function mapRow(row: Row): ProductReview {
  return {
    id: row.id,
    kind: row.kind as ReviewKind,
    productId: row.product_id,
    productName: row.product_name,
    author: row.author,
    rating: Number(row.rating),
    title: row.title ?? null,
    body: row.body,
    createdAt: row.created_at,
  };
}

const SELECT_COLUMNS =
  "id, kind, product_id, product_name, author, rating, title, body, created_at";

export async function listReviews(
  env: Env,
  kind: ReviewKind,
  productId: string
): Promise<ProductReview[]> {
  const rows = await env.DB.prepare(
    `SELECT ${SELECT_COLUMNS}
       FROM product_reviews
      WHERE kind = ?1 AND product_id = ?2
      ORDER BY created_at DESC`
  )
    .bind(kind, productId)
    .all<Row>();

  return (rows.results ?? []).map(mapRow);
}

export async function listAllReviews(env: Env): Promise<ProductReview[]> {
  const rows = await env.DB.prepare(
    `SELECT ${SELECT_COLUMNS} FROM product_reviews ORDER BY created_at DESC`
  ).all<Row>();

  return (rows.results ?? []).map(mapRow);
}

export type ReviewInput = {
  kind?: unknown;
  productId?: unknown;
  productName?: unknown;
  author?: unknown;
  rating?: unknown;
  title?: unknown;
  body?: unknown;
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeReviewInput(
  input: ReviewInput
):
  | {
      ok: true;
      value: {
        kind: ReviewKind;
        productId: string;
        productName: string;
        author: string;
        rating: number;
        title: string | null;
        body: string;
      };
    }
  | { ok: false; error: string } {
  const kind = input.kind;
  if (!isReviewKind(kind)) {
    return { ok: false, error: "Choose a valid product type." };
  }

  const productId = clean(input.productId);
  const productName = clean(input.productName);
  const author = clean(input.author);
  const title = clean(input.title);
  const body = clean(input.body);
  const rating = Math.round(Number(input.rating));

  if (!productId || productId.length > 200) {
    return { ok: false, error: "Choose a product for this review." };
  }
  if (!productName || productName.length > 200) {
    return { ok: false, error: "Product name is required." };
  }
  if (!author || author.length > 80) {
    return { ok: false, error: "Author name is required (max 80 characters)." };
  }
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Rating must be between 1 and 5." };
  }
  if (title.length > 120) {
    return { ok: false, error: "Review title is too long (max 120 characters)." };
  }
  if (!body || body.length > 2000) {
    return { ok: false, error: "Review text is required (max 2000 characters)." };
  }

  return {
    ok: true,
    value: {
      kind,
      productId,
      productName,
      author,
      rating,
      title: title || null,
      body,
    },
  };
}

export async function createReview(
  env: Env,
  input: ReviewInput
): Promise<
  { ok: true; review: ProductReview } | { ok: false; error: string }
> {
  const validated = normalizeReviewInput(input);
  if (!validated.ok) return validated;

  const value = validated.value;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO product_reviews
       (id, kind, product_id, product_name, author, rating, title, body, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
  )
    .bind(
      id,
      value.kind,
      value.productId,
      value.productName,
      value.author,
      value.rating,
      value.title,
      value.body,
      now
    )
    .run();

  return {
    ok: true,
    review: {
      id,
      kind: value.kind,
      productId: value.productId,
      productName: value.productName,
      author: value.author,
      rating: value.rating,
      title: value.title,
      body: value.body,
      createdAt: now,
    },
  };
}

export async function deleteReview(
  env: Env,
  id: string
): Promise<{ ok: boolean; notFound?: boolean }> {
  const result = await env.DB.prepare(
    "DELETE FROM product_reviews WHERE id = ?1"
  )
    .bind(id)
    .run();

  return { ok: true, notFound: (result.meta?.changes ?? 0) === 0 };
}
