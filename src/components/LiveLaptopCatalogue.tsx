"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckIcon } from "@/components/BuildIcons";
import CatalogEmptyState from "@/components/CatalogEmptyState";
import { LaptopsCatalogueSkeleton } from "@/components/CatalogSkeleton";
import LaptopCatalogue from "@/components/LaptopCatalogue";
import Money from "@/components/Money";
import { laptopCategories, type Laptop, type LaptopCategoryId } from "@/data/laptops";
import { resolveImageUrl, resolveImageUrls } from "@/lib/image-url";
import { fetchCatalogJson } from "@/lib/catalog-cache";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://generic-pcs-api.pcmarketweb.workers.dev"
).replace(/\/+$/, "");

const VALID_CATEGORIES = new Set<LaptopCategoryId>(["gaming", "creator", "business"]);

function normalizeLaptop(item: { id?: string; data?: Record<string, unknown> }): Laptop | null {
  const data = item.data;
  if (!data || typeof data !== "object") return null;

  const id = String(item.id ?? data.id ?? "").trim();
  const name = String(data.name ?? "").trim();
  const categoryRaw = String(data.category ?? "").trim();
  const category = VALID_CATEGORIES.has(categoryRaw as LaptopCategoryId)
    ? (categoryRaw as LaptopCategoryId)
    : null;
  const price = Number(data.price);

  if (!id || !name || !category || !Number.isFinite(price) || price < 0) return null;

  const images = Array.isArray(data.images)
    ? resolveImageUrls(data.images.filter((v): v is string => typeof v === "string"))
    : [];
  const image =
    images[0] ?? (typeof data.image === "string" ? resolveImageUrl(data.image) : undefined);
  const specs = Array.isArray(data.specs)
    ? data.specs
        .map((spec) => {
          if (!spec || typeof spec !== "object") return null;
          const label = String((spec as { label?: unknown }).label ?? "").trim();
          const value = String((spec as { value?: unknown }).value ?? "").trim();
          return label && value ? { label, value } : null;
        })
        .filter((spec): spec is { label: string; value: string } => Boolean(spec))
    : [];
  const highlights = Array.isArray(data.highlights)
    ? data.highlights
        .map((h) => String(h ?? "").trim())
        .filter(Boolean)
    : [];
  const stockRaw = String(data.stock ?? "in-stock").trim();
  const stock = stockRaw === "built-in-order" ? "built-in-order" : "in-stock";
  const rawStockCount = Number(data.stockCount);
  const stockCount =
    data.stockCount === null || data.stockCount === undefined || !Number.isFinite(rawStockCount)
      ? null
      : Math.floor(rawStockCount);
  const originalPrice = Number(data.originalPrice);
  const promoDiscount = Number(data.promoDiscount);
  const promoCode = typeof data.promoCode === "string" && data.promoCode.trim() ? data.promoCode.trim() : undefined;
  const promoExpiresAt =
    typeof data.promoExpiresAt === "string" && data.promoExpiresAt ? data.promoExpiresAt : undefined;

  return {
    id,
    category,
    name,
    image,
    images: images.length ? images : undefined,
    tagline: String(data.tagline ?? "").trim(),
    description: String(data.description ?? "").trim(),
    price,
    originalPrice: Number.isFinite(originalPrice) && originalPrice > 0 ? originalPrice : undefined,
    badge: typeof data.badge === "string" && data.badge.trim() ? data.badge.trim() : undefined,
    stock,
    stockCount,
    specs,
    highlights,
    promoCode,
    promoDiscount: Number.isFinite(promoDiscount) && promoDiscount > 0 ? promoDiscount : undefined,
    promoEnabled: data.promoEnabled === true && Boolean(promoCode),
    promoExpiresAt,
  };
}

const gridMask = "linear-gradient(to right, transparent 0%, black 55%, black 100%)";

function LaptopsHero({ count, categoryCount, loading }: { count: number; categoryCount: number; loading: boolean }) {
  const countLabel = loading ? "…" : String(count);
  const categoryLabel = loading ? "…" : String(categoryCount);

  return (
    <section className="relative overflow-hidden border-b border-[#dce3ee] bg-[#f0f4fa]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: gridMask,
          WebkitMaskImage: gridMask,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#5865F2]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-56 w-56 bg-[radial-gradient(circle_at_bottom_right,rgba(88,101,242,0.18),transparent_70%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm font-medium text-[#5c5e66]"
        >
          <Link href="/" className="transition-colors hover:text-[#5865F2]">
            Home
          </Link>
          <span aria-hidden="true" className="text-[#80848e]">
            /
          </span>
          <Link
            href="/laptops"
            aria-current="page"
            className="text-[#2e3338] transition-colors hover:text-[#5865F2]"
          >
            Laptops
          </Link>
        </nav>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end lg:gap-12">
          <div data-reveal="up" className="max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-10 bg-gradient-to-r from-[#5865F2] to-transparent" />
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#5865F2]">
                Ready to ship
              </p>
            </div>
            <h1 className="mt-5 text-5xl font-extrabold tracking-tight text-balance text-[#2e3338] sm:text-6xl lg:text-7xl">
              LAPTOPS
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#5c5e66] sm:text-lg">
              Desktop-class performance that fits in a bag. Gaming, creator,
              and everyday machines — built, burned in, and shipped worldwide.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-full border border-[#d2dbe8] bg-[#f8fafe] px-3 py-1.5 text-xs font-semibold text-[#5c5e66]">
                {countLabel} {count === 1 && !loading ? "laptop" : "laptops"}
              </span>
              <span className="rounded-full border border-[#d2dbe8] bg-[#f8fafe] px-3 py-1.5 text-xs font-semibold text-[#5c5e66]">
                {categoryLabel} {categoryCount === 1 && !loading ? "category" : "categories"}
              </span>
              <span className="rounded-full border border-[#d2dbe8] bg-[#f8fafe] px-3 py-1.5 text-xs font-semibold text-[#5c5e66]">
                Free shipping over <Money usd={99} />
              </span>
            </div>
          </div>

          <div
            data-reveal="up"
            style={{ animationDelay: "120ms" }}
            className="rounded-2xl border border-[#d2dbe8] bg-[#eaf0f8] shadow-card p-5 sm:p-6"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5865F2]">
              Every laptop ships with
            </p>
            <p className="mt-2 text-lg font-bold leading-snug text-[#2e3338]">
              Burned in for 24 hours before it leaves us.
            </p>
            <p className="mt-2 hidden text-sm leading-relaxed text-[#5c5e66] sm:block">
              Same standards as our desktops, tuned for a chassis that moves.
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#d2dbe8] pt-4">
              {[
                "24-hour burn-in test",
                "3-year warranty",
                "Lifetime support",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-xs font-medium text-[#5c5e66]"
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#5865F2]/10 text-[#5865F2]">
                    <CheckIcon className="h-2.5 w-2.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Uses published D1 laptops; shows an empty state until admin adds products. */
export default function LiveLaptopCatalogue() {
  const [items, setItems] = useState<Laptop[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const payload = await fetchCatalogJson<{
          items?: { id?: string; data?: Record<string, unknown> }[];
        }>(`${API_BASE}/api/laptops`);

        if (cancelled) return;

        const normalized = (payload.items ?? [])
          .map(normalizeLaptop)
          .filter((item): item is Laptop => Boolean(item));

        setItems(normalized);
      } catch {
        if (!cancelled) setItems([]);
      }
    }

    void load();

    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const source = useMemo(() => items ?? [], [items]);
  const categoriesInUse = useMemo(() => {
    const used = new Set(source.map((laptop) => laptop.category));
    return laptopCategories.filter((category) => used.has(category.id));
  }, [source]);
  const featured = useMemo(() => {
    if (source.length === 0) return null;
    const flagship = source.find((laptop) => laptop.badge?.toLowerCase() === "flagship");
    return flagship ?? source[0];
  }, [source]);

  return (
    <>
      <LaptopsHero
        count={source.length}
        categoryCount={categoriesInUse.length}
        loading={items === null}
      />

      {items === null ? (
        <LaptopsCatalogueSkeleton cards={6} />
      ) : !featured ? (
        <CatalogEmptyState category="laptop" />
      ) : (
        <LaptopCatalogue categories={categoriesInUse} laptops={source} featured={featured} />
      )}
    </>
  );
}
