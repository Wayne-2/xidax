"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem } from "@/data/cart";
import {
  addToCartRemote,
  clearCartRemote,
  fetchCart,
  removeFromCartRemote,
  updateCartItemRemote,
  validateProductPromo,
} from "@/lib/api";
import { useAccount } from "@/components/AccountProvider";

const PROMO_KEY = "genericpcs.promo";
const CACHE_KEY = "genericpcs.cart.cache";

export type AppliedPromo = { code: string; rate: number; description?: string | null };

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  promo: AppliedPromo | null;
  ready: boolean;
  applyPromo: (code: string) => Promise<string | null>;
  clearPromo: () => void;
  add: (item: CartItem) => Promise<boolean>;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
  quantityOf: (id: string) => number;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { token, ready: accountReady } = useAccount();
  const [items, setItems] = useState<CartItem[]>([]);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [ready, setReady] = useState(false);

  // Load cart from the Worker.
  useEffect(() => {
    if (!accountReady) return;

    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear cart when user signs out
      setItems([]);
      window.localStorage.removeItem(CACHE_KEY);
      setReady(true);
      return;
    }

    let cancelled = false;

    fetchCart(token)
      .then((result) => {
        if (!cancelled) {
          setItems(result.items ?? []);
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(result.items ?? []));
        }
      })
      .catch(() => {
        // Keep current items on transient failure.
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [accountReady, token]);


  const applyPromo = useCallback(
    async (rawCode: string): Promise<string | null> => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return "Enter a promo code.";
      try {
        const firstLine = items[0]?.productId ? `${items[0].kind}-${items[0].productId}` : undefined;
        const result = await validateProductPromo(code, firstLine);
        if (result.promo?.code) {
          const next = { code: result.promo.code, rate: result.promo.discount / 100, description: result.promo.description ?? null };
          setPromo(next);
          window.localStorage.setItem(PROMO_KEY, JSON.stringify(next));
          return null;
        }
        return "That promo code is invalid or expired.";
      } catch (e) {
        const msg = (e as { message?: string })?.message;
        return msg || "That promo code is invalid or expired.";
      }
    },
    [items]
  );

  const clearPromo = useCallback(() => {
    setPromo(null);
    window.localStorage.removeItem(PROMO_KEY);
  }, []);

  const sync = useCallback((next: CartItem[]) => {
    setItems(next);
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  }, []);

  const add = useCallback(
    async (item: CartItem): Promise<boolean> => {
      if (!token) {
        if (typeof window !== "undefined") {
          const next = `${window.location.pathname}${window.location.search}`;
          window.location.assign(`/login?next=${encodeURIComponent(next)}`);
        }
        return false;
      }
      try {
        const result = await addToCartRemote(item, token);
        sync(result.items);
        return true;
      } catch {
        setItems((current) => {
          const existing = current.find((entry) => entry.id === item.id);
          const nextItems = existing
            ? current.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      quantity: Math.min(99, entry.quantity + Math.max(1, item.quantity)),
                    }
                  : entry
              )
            : [...current, { ...item, quantity: Math.max(1, item.quantity) }];
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(nextItems));
          return nextItems;
        });
        return false;
      }
    },
    [token, sync]
  );

  const remove = useCallback(
    (id: string) => {
      removeFromCartRemote(id, token)
        .then((result) => sync(result.items))
        .catch(() => {
          setItems((current) => current.filter((entry) => entry.id !== id));
        });
    },
    [token, sync]
  );

  const setQuantity = useCallback(
    (id: string, quantity: number) => {
      updateCartItemRemote(id, quantity, token)
        .then((result) => sync(result.items))
        .catch(() => {
          setItems((current) => {
            if (quantity <= 0) {
              return current.filter((entry) => entry.id !== id);
            }
            return current.map((entry) =>
              entry.id === id ? { ...entry, quantity } : entry
            );
          });
        });
    },
    [token, sync]
  );

  const clear = useCallback(() => {
    clearCartRemote(token)
      .then((result) => sync(result.items))
      .catch(() => {
        setItems([]);
        window.localStorage.removeItem(CACHE_KEY);
      });
    clearPromo();
  }, [token, sync, clearPromo]);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    return {
      items,
      count,
      subtotal,
      promo,
      ready,
      applyPromo,
      clearPromo,
      add,
      remove,
      setQuantity,
      clear,
      quantityOf: (id: string) =>
        items.find((entry) => entry.id === id)?.quantity ?? 0,
    };
  }, [items, ready, promo, applyPromo, clearPromo, add, remove, setQuantity, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside a CartProvider");
  }

  return context;
}
