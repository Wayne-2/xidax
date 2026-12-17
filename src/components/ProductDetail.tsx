"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAccount } from "@/components/AccountProvider";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { useToast } from "@/components/ToastProvider";
import { addCollection, Icon } from "@iconify/react";
import { icons as mdiIcons } from "@iconify-json/mdi";
import { ArrowIcon, CheckIcon } from "@/components/BuildIcons";
import ProductGallery from "@/components/ProductGallery";
import ProductReviews from "@/components/ProductReviews";
import PromoCountdown from "@/components/PromoCountdown";
import SpecTagIcon from "@/components/SpecTagIcon";

addCollection(mdiIcons);
import { validateProductPromo } from "@/lib/api";
import { fetchCatalogJson } from "@/lib/catalog-cache";
import { isLowStock, isSoldOut } from "@/lib/stock";
import { resolveImageUrls, resolveImageUrl } from "@/lib/image-url";
import {
  cartItemFromConsole,
  cartItemFromLaptop,
  cartItemFromPrebuild,
  type CartItem,
} from "@/data/cart";
import {
  laptopCategories,
  type Laptop,
  type LaptopCategory,
} from "@/data/laptops";
import {
  consoleCategories,
  type Console,
  type ConsoleCategory,
} from "@/data/consoles";
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- keeps Prebuild type reference for kind-aware normalization
type _Prebuild = import("@/data/prebuilds").Prebuild;

type Kind = "prebuilds" | "laptops" | "consoles";

type DetailProduct = {
  id: string;
  name: string;
  description: string;
  tagline?: string;
  price: number;
  originalPrice?: number;
  images: string[];
  specs: { label: string; value: string }[];
  highlights: string[];
  stock: string;
  badge?: string;
  category?: string;
  brand?: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://generic-pcs-api.pcmarketweb.workers.dev"
).replace(/\/+$/, "");

const COPY: Record<Kind, { label: string; href: string }> = {
  prebuilds: { label: "Prebuilds", href: "/prebuilds" },
  laptops: { label: "Laptops", href: "/laptops" },
  consoles: { label: "Monitors", href: "/monitors" },
};

export default function ProductDetail({ kind }: { kind: Kind }) {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const router = useRouter();
  const { formatMoney } = useRegion();
  const { add, items } = useCart();
  const { token } = useAccount();
  const toast = useToast();
  const [product, setProduct] = useState<DetailProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; rate: number; expiresAt?: string | null } | null>(null);
  const [promoError, setPromoError] = useState("");
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [gpuShipSeparately, setGpuShipSeparately] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!appliedPromo?.expiresAt) return;
    const end = Date.parse(appliedPromo.expiresAt);
    if (!Number.isFinite(end)) return;
    const timer = window.setTimeout(
      () => setAppliedPromo(null),
      Math.max(0, end - Date.now()) + 1000
    );
    return () => window.clearTimeout(timer);
  }, [appliedPromo]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const endpoint = kind === "prebuilds" ? "products" : kind;
        const payload = await fetchCatalogJson<Record<string, unknown>>(
          `${API_BASE}/api/${endpoint}/${encodeURIComponent(id)}`
        );
        const rawItem = payload.item as { id?: unknown; data?: Record<string, unknown> } | undefined;
        const raw =
          kind === "prebuilds"
            ? (payload.product as Record<string, unknown>)
            : (rawItem?.data ?? (payload.item as Record<string, unknown>));

        if (!raw) throw new Error("Product not found.");

        const canonicalId =
          kind === "prebuilds"
            ? String((raw as Record<string, unknown>).id ?? "")
            : String(rawItem?.id ?? (raw as Record<string, unknown>).id ?? "");

        if (!cancelled) {
          setProduct(normalize(raw, kind, canonicalId));
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message ?? "Could not load product.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [kind, id]);

  const cartLine = useMemo(
    () => items.find((item) => item.productId === id),
    [items, id]
  );
  const inCart = Boolean(cartLine);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading product">
        <div className="h-4 w-56 animate-pulse rounded bg-[#dce3ee]" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-[#dce3ee]" />
          <div className="space-y-4">
            <div className="h-4 w-28 animate-pulse rounded bg-[#dce3ee]" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-[#dce3ee]" />
            <div className="h-5 w-1/2 animate-pulse rounded bg-[#dce3ee]" />
            <div className="h-24 animate-pulse rounded-xl bg-[#dce3ee]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#dce3ee]" />
            <div className="h-48 animate-pulse rounded-xl bg-[#dce3ee]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-[#2e3338]">Product not found</h1>
        <p className="mt-2 text-sm text-[#5c5e66]">
          {error || "This product may no longer be available."}
        </p>
        <Link
          href={COPY[kind].href}
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#5865F2] px-5 text-sm font-semibold text-white hover:bg-[#4752C4]"
        >
          Back to {COPY[kind].label}
        </Link>
      </div>
    );
  }

  const cartItem = buildCartItem(product, kind);
  const discount = product.originalPrice
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : 0;
  const promoKind: "prebuild" | "laptop" | "console" =
    kind === "prebuilds" ? "prebuild" : kind === "laptops" ? "laptop" : "console";
  const promoLineId = `${promoKind}-${product.id}`;
  const promoRate = appliedPromo?.rate ?? 0;
  const displayPrice = appliedPromo
    ? Math.round(product.price * (1 - promoRate) * 100) / 100
    : product.price;
  const safeQuantity = Math.max(1, Math.min(99, quantity));
  const isOutOfStock = product.stock === "out-of-stock";
  const isLowStock = product.stock === "low-stock";
  const isInStock = product.stock === "in-stock";
  const stockLabel = isOutOfStock
    ? "Sold out"
    : isLowStock
      ? "Low stock — order soon"
      : isInStock
        ? "In stock — ready to ship"
        : "Built to order";
  const stockClass = isOutOfStock
    ? "text-[#B91C1C]"
    : isLowStock
      ? "text-[#B45309]"
      : isInStock
        ? "text-[#15803D]"
        : "text-[#B45309]";
  const shippingLabel = isOutOfStock
    ? "Currently unavailable for shipping"
    : "Free shipping: Est. delivery in 3–5 business days";

  async function handleApplyPromo(event: React.FormEvent) {
    event.preventDefault();
    const code = promoInput.trim().toUpperCase();

    if (!code) return;

    setApplyingPromo(true);
    setPromoError("");

    try {
      const result = await validateProductPromo(code, promoLineId);

      if (!result.promo) {
        setAppliedPromo(null);
        setPromoError("That promo code is not valid for this product.");
        return;
      }

      setAppliedPromo({
        code: result.promo.code,
        rate: result.promo.discount / 100,
        expiresAt: result.promo.expiresAt ?? null,
      });
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(
        (err as { message?: string }).message ?? "We could not apply that promo code."
      );
    } finally {
      setApplyingPromo(false);
    }
  }


  async function handleAddToCart() {
    if (isOutOfStock || adding) return;
    if (!token) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setAdding(true);
    try {
      const added = await add({
        ...cartItem,
        quantity: safeQuantity,
        promoCode: appliedPromo?.code ?? cartItem.promoCode ?? null,
        promoDiscount: appliedPromo
          ? Math.round(appliedPromo.rate * 100)
          : cartItem.promoDiscount,
        promoEnabled: appliedPromo ? true : cartItem.promoEnabled,
        promoExpiresAt: appliedPromo?.expiresAt ?? cartItem.promoExpiresAt ?? null,
        gpuShipSeparately: kind === "prebuilds" ? gpuShipSeparately : undefined,
      });
      if (!added) {
        toast.error("Could not add to cart. Please try again.");
        return;
      }
      toast.success(
        safeQuantity > 1
          ? `${safeQuantity} × ${product?.name ?? "Product"} added to cart.`
          : `${product?.name ?? "Product"} added to cart.`
      );
    } finally {
      window.setTimeout(() => setAdding(false), 350);
    }
  }

  return (
    <main className="relative flex-1">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#5c5e66]">
          <Link href="/" className="hover:text-[#5865F2]">Home</Link>
          <span aria-hidden="true" className="text-[#80848e]">/</span>
          <Link href={COPY[kind].href} className="hover:text-[#5865F2]">{COPY[kind].label}</Link>
          <span aria-hidden="true" className="text-[#80848e]">/</span>
          <span aria-current="page" className="truncate text-[#2e3338]">{product.name}</span>
        </nav>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:items-start lg:gap-10 xl:gap-12">
          <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <ProductGallery
              images={product.images}
              name={product.name}
              accent={product.brand === "amd" ? "#C8102E" : "#5865F2"}
            />
          </div>

          <div className="min-w-0 lg:pt-2">
            {product.badge && (
              <span className="inline-flex rounded-full bg-[#5865F2]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#5865F2]">
                {product.badge}
              </span>
            )}

            <h1 className="mt-2 text-[2rem] font-extrabold leading-[1.1] tracking-tight text-[#2e3338] sm:text-[2.5rem]">
              {product.name}
            </h1>

            {product.tagline && (
              <p className="mt-2 text-sm font-medium text-[#5865F2]">{product.tagline}</p>
            )}

            <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="text-[2rem] font-extrabold tracking-tight text-[#2e3338]">
                {formatMoney(displayPrice)}
              </span>
              {product.originalPrice ? (
                <>
                  <span className="text-base text-[#80848e] line-through">
                    {formatMoney(product.originalPrice)}
                  </span>
                  {(appliedPromo && appliedPromo.rate > 0) || discount > 0 ? (
                    <span className="rounded-full bg-[#DC2626]/10 px-2.5 py-1 text-[11px] font-bold text-[#B91C1C]">
                      {appliedPromo && appliedPromo.rate > 0
                        ? `Promo −${Math.round(appliedPromo.rate * 100)}%`
                        : `Save ${discount}%`}
                    </span>
                  ) : null}
                </>
              ) : null}
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl border border-[#dce3ee] bg-[#f8fafe] px-4 py-3">
              <p className={`flex items-center gap-2 text-sm font-semibold ${stockClass}`}>
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    isOutOfStock ? "bg-[#DC2626]" : isLowStock ? "bg-[#F59E0B]" : "bg-[#16A34A]"
                  }`}
                />
                {stockLabel}
              </p>
              <p className="text-sm text-[#5c5e66]">{shippingLabel}</p>
              {kind !== "consoles" && (
                <p className="text-sm text-[#5c5e66]">Generic PCs come with a keyboard and a mouse.</p>
              )}
            </div>

            {product.specs.length > 0 && (
              <section className="mt-6 border-t border-[#dce3ee] pt-5">
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[#2e3338]">Specifications</h2>
                <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {product.specs.map((spec, index) => (
                    <div key={`${spec.label}-${index}`} className="flex items-start gap-2.5 rounded-xl border border-[#dce3ee] bg-[#f8fafe] px-3 py-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#5865F2]/10 text-[#5865F2]">
                        <SpecTagIcon label={spec.label} className="h-3.5 w-3.5 shrink-0 text-[#5865F2]" fallback={<Icon icon="mdi:information-outline" className="h-3.5 w-3.5" aria-hidden="true" />} />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#80848e]">{spec.label}</dt>
                        <dd className="mt-0.5 text-[13px] font-semibold leading-snug text-[#2e3338]">{spec.value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <div className="mt-6 border-t border-[#dce3ee] pt-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="inline-flex h-12 items-center self-start rounded-full border border-[#d2dbe8] bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    disabled={safeQuantity <= 1 || isOutOfStock}
                    aria-label="Decrease quantity"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-semibold text-[#5c5e66] transition-colors hover:text-[#2e3338] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    −
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-[#2e3338]">{safeQuantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((current) => Math.min(99, current + 1))}
                    disabled={safeQuantity >= 99 || isOutOfStock}
                    aria-label="Increase quantity"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-semibold text-[#5c5e66] transition-colors hover:text-[#2e3338] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock || adding}
                  className="shimmer inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#5865F2] px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-12px_rgba(88,101,242,0.65)] transition-all hover:bg-[#4752C4] active:translate-y-px disabled:cursor-not-allowed disabled:bg-[#9aa3b2] disabled:shadow-none"
                >
                  {isOutOfStock ? "Sold out" : inCart ? "Add another to cart" : adding ? "Adding…" : "Add to Cart"}
                  {!isOutOfStock && !adding && <ArrowIcon className="h-4 w-4" />}
                </button>
              </div>

              {inCart && cartLine && (
                <p className="mt-3 flex items-center gap-2 text-sm text-[#5c5e66]">
                  <CheckIcon className="h-4 w-4 text-[#15803D]" />
                  <span>
                    {cartLine.quantity} in cart.{" "}
                    <Link href="/cart" className="font-semibold text-[#5865F2] hover:text-[#4752C4]">
                      View cart
                    </Link>
                  </span>
                </p>
              )}

              <form onSubmit={handleApplyPromo} className="mt-5">
                <label
                  htmlFor="product-promo"
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#80848e]"
                >
                  Promo code
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="product-promo"
                    value={promoInput}
                    onChange={(event) => setPromoInput(event.target.value)}
                    placeholder="PCM-XXXXXX"
                    disabled={applyingPromo}
                    className="h-11 flex-1 rounded-xl border border-[#d2dbe8] bg-white px-3.5 text-sm text-[#2e3338] outline-none transition-colors placeholder:text-[#80848e] focus:border-[#5865F2]"
                  />
                  <button
                    type="submit"
                    disabled={applyingPromo || !promoInput.trim()}
                    className="inline-flex h-11 items-center rounded-xl border border-[#d2dbe8] bg-[#f8fafe] px-4 text-sm font-semibold text-[#2e3338] transition-colors hover:border-[#5865F2]/50 hover:text-[#5865F2] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {applyingPromo ? "Applying…" : "Apply"}
                  </button>
                </div>
                {promoError ? (
                  <p className="mt-2 text-xs text-[#B91C1C]">{promoError}</p>
                ) : appliedPromo ? (
                  <div className="mt-2 text-xs font-semibold text-[#15803D]">
                    <p>
                      Promo {appliedPromo.code} applied — saving {Math.round(appliedPromo.rate * 100)}%.
                    </p>
                    {appliedPromo.expiresAt && (
                      <p className="mt-1 text-[#4752C4]">
                        <PromoCountdown expiresAt={appliedPromo.expiresAt} className="font-semibold" />
                      </p>
                    )}
                  </div>
                ) : null}
              </form>

              {kind === "prebuilds" && (
                <div className="mt-4">
                  <label className="flex items-start gap-3 rounded-xl border border-[#d2dbe8] bg-[#f0f4fa] px-4 py-3 text-sm text-[#2e3338]">
                    <input
                      type="checkbox"
                      checked={gpuShipSeparately}
                      onChange={(e) => setGpuShipSeparately(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#d2dbe8] text-[#5865F2]"
                    />
                    <span>
                      <span className="block font-semibold">Ship my GPU separately (uninstalled)</span>
                      <span className="mt-1 block text-[#5c5e66]">Checked by default for safer transit.</span>
                    </span>
                  </label>
                  {gpuShipSeparately && (
                    <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-[#d2dbe8] bg-[#f8fafe] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-[#5c5e66]">
                        The graphics card ships outside the case for safer delivery.
                      </p>
                      <Link href={`/install?product=${product.id}`} className="shrink-0 text-sm font-semibold text-[#5865F2] transition-colors hover:text-[#4752C4]">
                        Installation guide
                      </Link>
                    </div>
                  )}
                </div>
              )}

            </div>

            {product.highlights.length > 0 && (
              <section className="mt-6 border-t border-[#dce3ee] pt-5">
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[#2e3338]">Key Features</h2>
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {product.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5 rounded-xl border border-[#dce3ee] bg-[#f8fafe] px-3 py-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#5865F2]/10 text-[#5865F2]">
                        <Icon icon={featureIcon(h)} className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="text-[13px] leading-relaxed text-[#5c5e66]">{h}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {product.description && (
              <section className="mt-6 border-t border-[#dce3ee] pt-5">
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[#2e3338]">Overview</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#5c5e66]">{product.description}</p>
              </section>
            )}
          </div>
        </div>

        <ProductReviews
          kind={kind}
          productId={product.id}
          productName={product.name}
        />
      </div>
    </main>
  );
}



function featureIcon(highlight: string) {
  const h = highlight.toLowerCase();
  if (/refresh|hz/.test(h)) return "mdi:refresh";
  if (/response|ms|gtg/.test(h)) return "mdi:timer-outline";
  if (/hdr/.test(h)) return "mdi:hdr";
  if (/ips|oled|va|panel|display|screen|qhd|4k|fhd|uhd|resolution/.test(h)) return "mdi:monitor-screenshot";
  if (/sync|g-sync|freesync|adaptive/.test(h)) return "mdi:sync";
  if (/usb|hdmi|displayport|port|connect/.test(h)) return "mdi:usb-port";
  if (/speaker|audio/.test(h)) return "mdi:volume-high";
  if (/vesa|mount|stand|height|pivot|tilt|ergonomic/.test(h)) return "mdi:monitor-dashboard";
  if (/color|colour|srgb|dci|calibrat/.test(h)) return "mdi:palette-swatch-outline";
  if (/warranty|support/.test(h)) return "mdi:shield-check-outline";
  if (/shipping|delivery/.test(h)) return "mdi:truck-delivery-outline";
  if (/rgb|light/.test(h)) return "mdi:led-strip-variant";
  if (/curved|ultrawide/.test(h)) return "mdi:monitor-shimmer";
  return "mdi:star-four-points-outline";
}

function normalize(raw: Record<string, unknown>, kind: Kind, canonicalId?: string): DetailProduct {
  void kind;
  const specs = Array.isArray(raw.specs)
    ? (raw.specs as { label?: unknown; value?: unknown }[])
        .map((s) => ({
          label: String(s.label ?? ""),
          value: String(s.value ?? ""),
        }))
        .filter((s) => s.label && s.value)
    : typeof raw.specs === "string" && raw.specs
      ? raw.specs.split(" · ").map((part) => {
          const i = part.indexOf(":");
          return i > 0
            ? { label: part.slice(0, i).trim(), value: part.slice(i + 1).trim() }
            : { label: "Details", value: part.trim() };
        })
      : [];

  const images = Array.isArray(raw.images)
    ? resolveImageUrls(raw.images as string[])
    : [];

  const rawStock = String(raw.stock ?? "in-stock");
  const rawStockCount =
    raw.stockCount === null || raw.stockCount === undefined ? null : Number(raw.stockCount);
  const stockCount =
    rawStockCount !== null && Number.isFinite(rawStockCount) ? Math.floor(rawStockCount) : null;

  let stock =
    rawStock === "in-stock" || rawStock === "out-of-stock" || rawStock === "low-stock"
      ? rawStock
      : "built-to-order";

  if (isSoldOut(rawStock, stockCount)) {
    stock = "out-of-stock";
  } else if (isLowStock(rawStock, stockCount)) {
    stock = "low-stock";
  }

  return {
    id: String(canonicalId ?? raw.id ?? ""),
    name: String(raw.name ?? "Product"),
    description: String(raw.description ?? ""),
    tagline: raw.tagline ? String(raw.tagline) : undefined,
    price: Number(raw.price ?? 0),
    originalPrice: raw.originalPrice ? Number(raw.originalPrice) : undefined,
    images: images.length
      ? images
      : [resolveImageUrl(raw.image as string) ?? ""].filter(Boolean),
    specs,
    highlights: Array.isArray(raw.highlights)
      ? (raw.highlights as unknown[]).map(String)
      : [],
    stock,
    badge: raw.badge ? String(raw.badge) : undefined,
    category: raw.category ? String(raw.category) : undefined,
    brand: raw.brand ? String(raw.brand) : undefined,
  };
}

function buildCartItem(product: DetailProduct, kind: Kind): CartItem {
  if (kind === "prebuilds") {
    return cartItemFromPrebuild({
      id: product.id,
      name: product.name,
      image: product.images[0] ?? "",
      images: product.images,
      brand: product.brand === "amd" ? "amd" : "intel",
      price: product.price,
      originalPrice: product.originalPrice ?? product.price,
      stock: product.stock === "in-stock" || product.stock === "low-stock" ? "in-stock" : "built-to-order",
      flagship: Boolean(product.badge),
      specs: product.specs.map((s) => `${s.label}: ${s.value}`).join(" · ") || product.description,
    });
  }

  if (kind === "laptops") {
    const category: LaptopCategory =
      laptopCategories.find((c) => c.id === product.category) ?? laptopCategories[0];

    return cartItemFromLaptop(
      {
        id: product.id,
        category: category.id,
        name: product.name,
        tagline: product.tagline ?? "",
        description: product.description,
        price: product.price,
        stock: product.stock === "in-stock" || product.stock === "low-stock" ? "in-stock" : "built-in-order",
        specs: product.specs,
        highlights: product.highlights,
        image: product.images[0],
        images: product.images,
      } as Laptop,
      category
    );
  }

  const category: ConsoleCategory =
    consoleCategories.find((c) => c.id === product.category) ?? consoleCategories[0];

  return cartItemFromConsole(
    {
      id: product.id,
      category: category.id,
      name: product.name,
      tagline: product.tagline ?? "",
      description: product.description,
      images: product.images,
      price: product.price,
      stock: product.stock === "in-stock" || product.stock === "low-stock" ? "in-stock" : "built-to-order",
      specs: product.specs,
      highlights: product.highlights,
    } as Console,
    category
  );
}
