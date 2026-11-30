-- Migration 0019: Per-product stock quantity
--
-- `stock_count` tracks units on hand. NULL means the quantity is not tracked
-- (unlimited, e.g. built-to-order), so existing rows stay available until an
-- admin sets an explicit number. When the count reaches zero the storefront
-- marks the product as sold out and checkout no longer accepts it.

ALTER TABLE products ADD COLUMN stock_count INTEGER;
