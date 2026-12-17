CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  country TEXT,
  postal_code TEXT,
  method TEXT NOT NULL,
  network TEXT,
  subtotal REAL NOT NULL,
  shipping REAL NOT NULL,
  total REAL NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  checkout_id TEXT,
  promo_code TEXT,
  discount REAL NOT NULL DEFAULT 0,
  card_summary TEXT,
  wallet_id TEXT,
  wire_details TEXT,
  expires_at TEXT,
  receipt_sent_at TEXT,
  payment_proof TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS orders_email_idx ON orders (email);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
CREATE INDEX IF NOT EXISTS orders_checkout_id_idx ON orders (checkout_id);
CREATE INDEX IF NOT EXISTS orders_expires_at_idx ON orders (expires_at);

CREATE TABLE IF NOT EXISTS crypto_wallets (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  network TEXT NOT NULL,
  currency TEXT NOT NULL,
  address TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS crypto_wallets_active_idx ON crypto_wallets (active);

CREATE TABLE IF NOT EXISTS bank_accounts (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  beneficiary TEXT NOT NULL,
  routing TEXT,
  swift TEXT,
  currency TEXT NOT NULL DEFAULT 'USD',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS bank_accounts_active_idx ON bank_accounts (active);

CREATE TABLE IF NOT EXISTS order_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT,
  price REAL NOT NULL,
  quantity INTEGER NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  order_number TEXT NOT NULL,
  purchased_on TEXT,
  label_number TEXT NOT NULL,
  tracking_number TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS registrations_email_idx ON registrations (email);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT,
  country TEXT,
  postal_code TEXT,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'Member',
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions (user_id);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  order_updates INTEGER NOT NULL DEFAULT 1,
  drop_notifications INTEGER NOT NULL DEFAULT 1,
  marketing_emails INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'English (Nigeria)',
  currency TEXT NOT NULL DEFAULT 'USD ($)'
);

CREATE TABLE IF NOT EXISTS user_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  reference TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  total REAL NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  method TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS user_orders_user_idx ON user_orders (user_id);

CREATE TABLE IF NOT EXISTS user_products (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  order_number TEXT NOT NULL,
  purchased_on TEXT,
  label_number TEXT NOT NULL,
  tracking_number TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS user_products_user_idx ON user_products (user_id);

CREATE TABLE IF NOT EXISTS email_otps (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS email_otps_email_idx ON email_otps (email);

CREATE TABLE IF NOT EXISTS checkout_sessions (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS checkout_sessions_expires_idx ON checkout_sessions (expires_at);


CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  country TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS messages_email_idx ON messages (email);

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
