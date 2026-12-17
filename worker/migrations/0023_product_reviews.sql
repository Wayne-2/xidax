-- Migration 0023: Product reviews
--
-- Reviews are authored from the admin dashboard and shown on the storefront
-- product pages. `kind` mirrors the storefront route (prebuilds, laptops or
-- consoles) so a review always targets exactly one product.

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  title TEXT,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS product_reviews_product_idx
  ON product_reviews (kind, product_id, created_at);
