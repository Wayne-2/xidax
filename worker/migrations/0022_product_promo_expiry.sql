-- Product promo codes can now carry an expiry so the storefront can show a
-- countdown. NULL means the promo does not expire.
ALTER TABLE products ADD COLUMN promo_expires_at TEXT;

CREATE INDEX IF NOT EXISTS products_promo_expires_idx
  ON products (promo_enabled, promo_expires_at);
