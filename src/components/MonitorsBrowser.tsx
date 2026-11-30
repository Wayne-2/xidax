"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/AccountProvider";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { cartItemFromConsole } from "@/data/cart";
import type { Console, ConsoleCategory, ConsoleCategoryId } from "@/data/consoles";
import { isSoldOut } from "@/lib/stock";
import ConsoleArtwork from "@/components/ConsoleArtwork";
import { CartIcon } from "@/components/ConsoleIcons";
import { CheckIcon } from "@/components/BuildIcons";
import { CloseIcon } from "@/components/SupportIcons";

type SortKey = "featured" | "price-asc" | "price-desc" | "name-asc";

type PriceRange = {
  value: string;
  label: (format: (amountUsd: number) => string) => string;
  min: number;
  max: number;
};

const priceRanges: PriceRange[] = [
  { value: "under-300", label: (f) => `Under ${f(300)}`, min: 0, max: 299 },
  { value: "300-600", label: (f) => `${f(300)} – ${f(600)}`, min: 300, max: 600 },
  { value: "600-1000", label: (f) => `${f(600)} – ${f(1000)}`, min: 601, max: 1000 },
  { value: "1000-plus", label: (f) => `${f(1000)}+`, min: 1001, max: Number.POSITIVE_INFINITY },
];

const stockOptions = [
  { value: "in-stock", label: "In stock now" },
  { value: "built-to-order", label: "Built to order" },
];

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

function matchesPrice(price: number, rangeValue: string) {
  const range = priceRanges.find((item) => item.value === rangeValue);
  return range ? price >= range.min && price <= range.max : false;
}
function toggleValue(value: string, selected: string[], setSelected: (next: string[]) => void) {
  setSelected(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
}
function sortProducts(products: Console[], sort: SortKey): Console[] {
  if (sort === "featured") return products;
  const copy = [...products];
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  else if (sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  else copy.sort((a, b) => a.name.localeCompare(b.name));
  return copy;
}
function discountPct(p: Console) {
  return p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
}
function keySpecs(product: Console) {
  const picks = ["Panel", "Refresh rate", "Response", "Resolution", "Size", "Colour"];
  const byLabel = picks.map((label) => product.specs.find((s) => s.label.toLowerCase() === label.toLowerCase())?.value).filter((v): v is string => Boolean(v));
  const fallback = product.specs.map((s) => s.value);
  return [...byLabel, ...fallback].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3);
}

type Props = { products: Console[]; categories: ConsoleCategory[] };

export default function MonitorsBrowser({ products, categories }: Props) {
  const { formatMoney } = useRegion();
  const { token } = useAccount();
  const { items, add, remove } = useCart();
  const router = useRouter();

  const PAGE_SIZE = 6;
  const [categoryFilter, setCategoryFilter] = useState<ConsoleCategoryId | "all">("all");
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [stockFilters, setStockFilters] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("featured");
  const [page, setPage] = useState(1);

  const filteredBase = products.filter((product) => {
    if (categoryFilter !== "all" && product.category !== categoryFilter) return false;
    if (priceFilters.length > 0 && !priceFilters.some((v) => matchesPrice(product.price, v))) return false;
    if (stockFilters.length > 0) {
      const soldOut = isSoldOut(product.stock, product.stockCount);
      const matchesStock = stockFilters.some((value) =>
        value === "in-stock" ? product.stock === "in-stock" && !soldOut : product.stock === value
      );
      if (!matchesStock) return false;
    }
    return true;
  });

  const sorted = sortProducts(filteredBase, sort);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filterKey = `${categoryFilter}|${priceFilters.join(",")}|${stockFilters.join(",")}|${sort}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) { setPrevFilterKey(filterKey); setPage(1); }

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (categoryFilter !== "all") {
    const cat = categories.find((c) => c.id === categoryFilter);
    if (cat) chips.push({ key: "category", label: cat.navLabel, onRemove: () => setCategoryFilter("all") });
  }
  priceFilters.forEach((value) => {
    const range = priceRanges.find((r) => r.value === value);
    if (!range) return;
    chips.push({ key: `price-${value}`, label: range.label(formatMoney), onRemove: () => setPriceFilters((c) => c.filter((i) => i !== value)) });
  });
  stockFilters.forEach((value) => {
    const option = stockOptions.find((o) => o.value === value);
    if (!option) return;
    chips.push({ key: `stock-${value}`, label: option.label, onRemove: () => setStockFilters((c) => c.filter((i) => i !== value)) });
  });

  const clearAllFilters = () => { setCategoryFilter("all"); setPriceFilters([]); setStockFilters([]); };

  function toggleCart(product: Console) {
    if (isSoldOut(product.stock, product.stockCount)) return;
    const cat = categories.find((c) => c.id === product.category) ?? categories[0];
    const cartItem = cartItemFromConsole(product, cat);
    const inCart = items.some((i) => i.productId === product.id);
    if (inCart) { remove(cartItem.id); return; }
    if (!token) { router.push(`/login?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`); return; }
    add(cartItem);
  }

  return (
    <section className="border-t border-[#dce3ee] bg-[#f0f4fa]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="sr-only">Monitor catalogue</h2>
            <p data-reveal="up" className="text-sm text-[#5c5e66]"><span className="text-base font-bold text-[#2e3338]">{sorted.length}</span> {sorted.length === 1 ? "result" : "results"}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setCategoryFilter("all")} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${categoryFilter === "all" ? "bg-[#5865F2] text-white" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}>All</button>
              {categories.map((c) => (
                <button key={c.id} type="button" onClick={() => setCategoryFilter(c.id)} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${categoryFilter === c.id ? "bg-[#5865F2] text-white" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}>{c.navLabel}</button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-[#5c5e66] sm:ml-auto">
              <span className="shrink-0">Sort by</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-10 cursor-pointer rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] transition-colors hover:border-[#b8c4d6] focus:border-[#5865F2] focus:outline-none">
                {sortOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {stockOptions.map((option) => {
            const active = stockFilters.includes(option.value);
            return (
              <button key={option.value} type="button" onClick={() => toggleValue(option.value, stockFilters, setStockFilters)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-[#5865F2]/12 text-[#4752C4] border border-[#5865F2]/30" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}>
                {option.label}
              </button>
            );
          })}
          <span className="mx-1 hidden h-5 w-px bg-[#d2dbe8] sm:block" aria-hidden="true" />
          {priceRanges.map((range) => {
            const active = priceFilters.includes(range.value);
            return (
              <button key={range.value} type="button" onClick={() => toggleValue(range.value, priceFilters, setPriceFilters)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-[#5865F2]/12 text-[#4752C4] border border-[#5865F2]/30" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}>
                {range.label(formatMoney)}
              </button>
            );
          })}
        </div>

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <button key={chip.key} type="button" onClick={chip.onRemove} className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 py-1.5 pl-3 pr-2.5 text-xs font-semibold text-[#4752C4] transition-colors hover:bg-[#5865F2]/15">
                {chip.label}<CloseIcon className="h-3 w-3" /><span className="sr-only">Remove filter</span>
              </button>
            ))}
            <button type="button" onClick={clearAllFilters} className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#5c5e66] transition-colors hover:text-[#5865F2]">Clear all</button>
          </div>
        )}

        {sorted.length > 0 ? (
          <>
            <div className="mt-6 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {paged.map((product) => {
                const cat = categories.find((c) => c.id === product.category) ?? categories[0];
                const inCart = items.some((i) => i.productId === product.id);
                const soldOut = isSoldOut(product.stock, product.stockCount);
                const discount = discountPct(product);
                const specs = keySpecs(product);
                const image = product.images?.[0];
                return (
                  <article key={product.id} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card transition-colors hover:border-[#5865F2]/60 hover:shadow-card-hover">
                    <Link href={`/monitors/${product.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#f4f7fb]">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt={product.name} className="h-full w-full object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" />
                      ) : (
                        <div className="h-full w-full p-8"><ConsoleArtwork category={cat.id} accent={cat.accent} label={`${product.name} illustration`} /></div>
                      )}
                      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#5c5e66] shadow-sm backdrop-blur">{cat.navLabel}</span>
                        {product.badge ? <span className={`rounded-full px-3 py-1 text-[11px] font-semibold text-white ${product.badge === "Sale" ? "bg-[#B91C1C]" : "bg-[#5865F2]"}`}>{product.badge}</span> : null}
                      </div>
                      {soldOut ? (
                        <span className="absolute inset-0 z-10 flex items-center justify-center bg-white/55">
                          <span className="rounded-full bg-[#2e3338]/85 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white">Sold out</span>
                        </span>
                      ) : null}
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <Link href={`/monitors/${product.id}`} className="block text-base font-semibold leading-snug text-[#2e3338] transition-colors hover:text-[#5865F2]">{product.name}</Link>
                      {product.tagline ? <p className="mt-1 text-sm font-medium text-[#5865F2]">{product.tagline}</p> : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {specs.map((spec) => <span key={spec} className="rounded-full border border-[#dce3ee] bg-[#f8fafe] px-2.5 py-1 text-[11px] font-medium text-[#5c5e66]">{spec}</span>)}
                      </div>
                      <div className="mt-auto pt-5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xl font-bold text-[#5865F2]">{formatMoney(product.price)}</span>
                          {product.originalPrice ? <span className="text-sm text-[#80848e] line-through">{formatMoney(product.originalPrice)}</span> : null}
                          {discount > 0 ? <span className="rounded-full bg-[#DC2626]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#B91C1C]">Save {discount}%</span> : null}
                        </div>
                        <p className={`mt-1 text-xs font-semibold ${soldOut ? "text-[#B91C1C]" : product.stock === "in-stock" ? "text-[#15803D]" : "text-[#B45309]"}`}>{soldOut ? "Sold out" : product.stock === "in-stock" ? "In stock" : "Built to order"}</p>
                        <div className="mt-4 flex gap-2">
                          <button type="button" onClick={() => toggleCart(product)} disabled={soldOut} className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${soldOut ? "bg-[#9aa3b2] text-white" : inCart ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4]" : "bg-[#5865F2] text-white hover:bg-[#4752C4]"}`}>
                            {soldOut ? null : inCart ? <CheckIcon className="h-4 w-4" /> : <CartIcon className="h-4 w-4" />}
                            {soldOut ? "Sold out" : inCart ? "In cart" : "Add to Cart"}
                          </button>
                          <Link href={`/monitors/${product.id}`} className="inline-flex h-11 items-center justify-center rounded-lg border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/40 hover:text-[#2e3338]">View</Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {totalPages > 1 && (
              <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Monitors pagination">
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Prev</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} type="button" onClick={() => setPage(p)} aria-current={p === currentPage ? "page" : undefined} className={`h-10 min-w-10 rounded-lg border px-3 text-sm font-semibold ${p === currentPage ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-white text-[#2e3338] hover:border-[#5865F2]/50"}`}>{p}</button>
                ))}
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Next</button>
              </nav>
            )}
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-[#d2dbe8] bg-[#f8fafe] p-10 text-center">
            <p className="text-sm font-semibold text-[#2e3338]">No monitors match your filters.</p>
            <p className="mt-1 text-sm text-[#5c5e66]">Try adjusting or clearing your filters.</p>
            <button type="button" onClick={clearAllFilters} className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4]">Clear all filters</button>
          </div>
        )}
      </div>
    </section>
  );
}
