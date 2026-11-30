-- Migration 0020: Promo code descriptions
--
-- A short, human-readable note so customers can tell what a promo code was
-- handed out for (e.g. "Reddit promo sale", "YouTube", "Discord").

ALTER TABLE promo_codes ADD COLUMN description TEXT;
