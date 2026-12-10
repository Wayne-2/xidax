"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/AccountProvider";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { cartItemFromLaptop } from "@/data/cart";
import { type Laptop, type LaptopCategory, type LaptopCategoryId } from "@/data/laptops";
import { isSoldOut } from "@/lib/stock";
import LaptopCard from "@/components/LaptopCard";
import { CartIcon, ChevronRightIcon } from "@/components/ConsoleIcons";
import { CheckIcon } from "@/components/BuildIcons";
import { BriefcaseIcon, GamepadIcon, PaletteIcon } from "@/components/LaptopIcons";
import { CloseIcon } from "@/components/SupportIcons";

type LaptopCatalogueProps = {
  categories: LaptopCategory[];
  laptops: Laptop[];
  featured: Laptop;
};

type SortKey = "featured" | "price-asc" | "price-desc" | "name-asc";

type PriceRange = {
  value: string;
  label: (format: (amountUsd: number) => string) => string;
  min: number;
  max: number;
};

const priceRanges: PriceRange[] = [
  { value: "under-1000", label: (format) => `Under ${format(1000)}`, min: 0, max: 999 },
  { value: "1000-1500", label: (format) => `${format(1000)} – ${format(1500)}`, min: 1000, max: 1500 },
  { value: "1500-2000", label: (format) => `${format(1500)} – ${format(2000)}`, min: 1501, max: 2000 },
  { value: "2000-plus", label: (format) => `${format(2000)}+`, min: 2001, max: Number.POSITIVE_INFINITY },
];

const stockOptions = [
  { value: "in-stock", label: "In stock now" },
  { value: "built-in-order", label: "Built to order" },
];

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

function CategoryIcon({ category, className = "h-4 w-4" }: { category: LaptopCategoryId; className?: string }) {
  switch (category) {
    case "gaming":
      return <GamepadIcon className={className} />;
    case "creator":
      return <PaletteIcon className={className} />;
    case "business":
      return <BriefcaseIcon className={className} />;
    default:
      return null;
  }
}

function matchesPrice(price: number, rangeValue: string) {
  const range = priceRanges.find((item) => item.value === rangeValue);
  return range ? price >= range.min && price <= range.max : false;
}

function toggleValue(value: string, selected: string[], setSelected: (next: string[]) => void) {
  setSelected(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
}

function sortProducts(products: Laptop[], sort: SortKey): Laptop[] {
  if (sort === "featured") return products;
  const copy = [...products];
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  else if (sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  else copy.sort((a, b) => a.name.localeCompare(b.name));
  return copy;
}

function FilterGroup({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={className}>
      <legend className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#80848e]">{title}</legend>
      <div className="mt-3 space-y-2.5">{children}</div>
    </fieldset>
  );
}

function FilterCheckbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-[#5c5e66] transition-colors hover:text-[#2e3338]">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 shrink-0 accent-[#5865F2]" />
      <span>{label}</span>
    </label>
  );
}

function FilterRadio({
  label,
  count,
  checked,
  onChange,
  name,
}: {
  label: string;
  count: number;
  checked: boolean;
  onChange: () => void;
  name: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-[#5c5e66] transition-colors hover:text-[#2e3338]">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="h-4 w-4 shrink-0 accent-[#5865F2]" />
      <span className="min-w-0 flex-1">{label}</span>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${checked ? "bg-[#5865F2]/10 text-[#4752C4]" : "bg-[#dce3ee]/70 text-[#5c5e66]"}`}>
        {count}
      </span>
    </label>
  );
}

export default function LaptopCatalogue({ categories, laptops, featured }: LaptopCatalogueProps) {
  const { formatMoney } = useRegion();
  const router = useRouter();
  const { items: cartItems, add: addToCart, remove: removeFromCart } = useCart();
  const { token } = useAccount();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [featuredSpecsOpen, setFeaturedSpecsOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const PAGE_SIZE = 6;
  const [categoryFilter, setCategoryFilter] = useState<LaptopCategoryId | "all">("all");
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [stockFilters, setStockFilters] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const featuredCategory = categories.find((category) => category.id === featured.category) ?? categories[0];
  const featuredSoldOut = isSoldOut(featured.stock, featured.stockCount);
  const total = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  function toggleLaptop(laptop: Laptop) {
    if (isSoldOut(laptop.stock, laptop.stockCount)) return;
    const category = categories.find((entry) => entry.id === laptop.category) ?? categories[0];
    const item = cartItemFromLaptop(laptop, category);
    const isAdded = cartItems.some((entry) => entry.productId === laptop.id);

    if (isAdded) {
      removeFromCart(item.id);
      setToast((current) => ({ id: (current?.id ?? 0) + 1, message: `${laptop.name} removed from cart` }));
    } else {
      if (!token) {
        const next = `${window.location.pathname}${window.location.search}`;
        router.push(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      addToCart(item);
      setToast((current) => ({ id: (current?.id ?? 0) + 1, message: `${laptop.name} added to cart` }));
    }

    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }

  const matchesExceptCategory = useCallback((product: Laptop) => {
    if (priceFilters.length > 0 && !priceFilters.some((value) => matchesPrice(product.price, value))) return false;
    if (stockFilters.length > 0) {
      const soldOut = isSoldOut(product.stock, product.stockCount);
      const matchesStock = stockFilters.some((value) =>
        value === "in-stock" ? product.stock === "in-stock" && !soldOut : product.stock === value
      );
      if (!matchesStock) return false;
    }
    return true;
  }, [priceFilters, stockFilters]);

  const baseProducts = laptops.filter(matchesExceptCategory);
  const categoryCounts = {
    all: baseProducts.length,
    ...Object.fromEntries(categories.map((c) => [c.id, baseProducts.filter((p) => p.category === c.id).length])),
  } as Record<LaptopCategoryId | "all", number>;

  const filtered = categoryFilter === "all" ? baseProducts : baseProducts.filter((p) => p.category === categoryFilter);
  const sorted = sortProducts(filtered, sort);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filterKey = `${categoryFilter}|${priceFilters.join(",")}|${stockFilters.join(",")}|${sort}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (categoryFilter !== "all") {
    const cat = categories.find((c) => c.id === categoryFilter);
    if (cat) chips.push({ key: "category", label: cat.navLabel, onRemove: () => setCategoryFilter("all") });
  }
  priceFilters.forEach((value) => {
    const range = priceRanges.find((item) => item.value === value);
    if (!range) return;
    chips.push({
      key: `price-${value}`,
      label: range.label(formatMoney),
      onRemove: () => setPriceFilters((current) => current.filter((item) => item !== value)),
    });
  });
  stockFilters.forEach((value) => {
    const option = stockOptions.find((item) => item.value === value);
    if (!option) return;
    chips.push({
      key: `stock-${value}`,
      label: option.label,
      onRemove: () => setStockFilters((current) => current.filter((item) => item !== value)),
    });
  });

  const activeFilterCount = chips.length;
  const clearAllFilters = () => {
    setCategoryFilter("all");
    setPriceFilters([]);
    setStockFilters([]);
  };

  return (
    <>
      <nav aria-label="Laptop categories" className="sticky top-16 z-40 border-y border-[#dce3ee] bg-[#f0f4fa]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-1 items-center gap-2 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="hidden shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#80848e] sm:block">Shop by use</span>
            {categories.map((category) => (
              <button key={category.id} type="button" onClick={() => { setCategoryFilter(category.id); document.getElementById("laptop-filters")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${categoryFilter === category.id ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/50 hover:text-[#2e3338]"}`}>
                <span style={{ color: categoryFilter === category.id ? "#fff" : category.accent }}><CategoryIcon category={category.id} className="h-3.5 w-3.5" /></span>
                {category.navLabel}
              </button>
            ))}
          </div>
          <span aria-live="polite" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${cartCount > 0 ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-[#f8fafe] text-[#80848e]"}`}>
            <CartIcon className="h-3.5 w-3.5" />
            {cartCount} in cart
            {cartCount > 0 && <span className="opacity-80"> · {formatMoney(total)}</span>}
          </span>
        </div>
      </nav>

      <section id="flagship" aria-labelledby="flagship-heading" className="border-b border-[#dce3ee] py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div data-reveal="up" className="overflow-hidden rounded-3xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_440px]">
              <div className={`relative aspect-[16/10] overflow-hidden lg:aspect-auto lg:min-h-[26rem] ${featured.image ? "bg-[#f1f4f9]" : "bg-[#dce3ee]"}`}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-70" style={{ backgroundImage: "linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)", backgroundSize: "34px 34px", maskImage: "linear-gradient(to bottom right, black, transparent 80%)", WebkitMaskImage: "linear-gradient(to bottom right, black, transparent 80%)" }} />
                <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full blur-3xl" style={{ backgroundColor: `${featuredCategory.accent}26` }} />
                <div className="absolute inset-0 flex items-center justify-center p-8">
                  {featured.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={featured.image} alt={featured.name} className="h-full w-full object-cover absolute inset-0" />
                  ) : (
                    <div className="text-sm font-semibold text-[#80848e]">{featured.name}</div>
                  )}
                </div>
                <span className="absolute left-6 top-6 rounded-full bg-[#5865F2] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">Flagship of the range</span>
              </div>

              <div className="flex flex-col p-6 sm:p-8">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#80848e]">{featuredCategory.label}</p>
                <h2 id="flagship-heading" className="mt-2 text-3xl font-bold tracking-tight text-[#2e3338] sm:text-4xl">{featured.name}</h2>
                {featured.tagline ? <p className="mt-2 text-sm font-semibold" style={{ color: featuredCategory.accent }}>{featured.tagline}</p> : null}
                {featured.description ? <p className="mt-3 text-sm leading-relaxed text-[#5c5e66]">{featured.description}</p> : null}

                {featured.highlights.length > 0 ? (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {featured.highlights.map((highlight, index) => (
                      <li key={highlight} className={`flex items-start gap-2 text-xs leading-relaxed text-[#5c5e66] ${index > 1 ? "hidden sm:flex" : ""}`}>
                        <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center" style={{ color: featuredCategory.accent }}><CheckIcon className="h-3 w-3" /></span>
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {featured.specs.length > 0 ? (
                  <>
                    <dl className={`mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-[#d2dbe8] bg-[#f8fafe] p-4 ${featuredSpecsOpen ? "grid" : "hidden lg:grid"}`}>
                      {featured.specs.map((spec) => (
                        <div key={spec.label} className="min-w-0">
                          <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#80848e]">{spec.label}</dt>
                          <dd className="mt-0.5 truncate text-xs font-semibold text-[#2e3338]">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <button type="button" onClick={() => setFeaturedSpecsOpen((open) => !open)} aria-expanded={featuredSpecsOpen} className="mt-3 inline-flex h-11 touch-manipulation items-center justify-center gap-1.5 rounded-lg border border-[#d2dbe8] bg-[#f8fafe] text-xs font-semibold text-[#5865F2] transition-colors hover:border-[#5865F2]/50 lg:hidden">
                      {featuredSpecsOpen ? "Hide full specs" : "Show full specs"}
                      <ChevronRightIcon className={`h-3.5 w-3.5 transition-transform duration-300 ${featuredSpecsOpen ? "rotate-90" : ""}`} />
                    </button>
                  </>
                ) : null}

                <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-6">
                  <div>
                    {featured.originalPrice && featured.originalPrice > featured.price ? <span className="mr-2 text-sm font-medium text-[#80848e] line-through">{formatMoney(featured.originalPrice)}</span> : null}
                    <span className="text-3xl font-bold tracking-tight" style={{ color: featuredCategory.accent }}>{formatMoney(featured.price)}</span>
                    <span className="ml-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#80848e]">Free shipping</span>
                  </div>
                  <button type="button" aria-pressed={cartItems.some((entry) => entry.productId === featured.id)} aria-label={featuredSoldOut ? `${featured.name} is sold out` : cartItems.some((entry) => entry.productId === featured.id) ? `Remove ${featured.name} from cart` : `Add ${featured.name} to cart`} onClick={() => toggleLaptop(featured)} disabled={featuredSoldOut} className={`inline-flex h-12 touch-manipulation items-center justify-center gap-2 rounded-lg px-7 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${featuredSoldOut ? "bg-[#9aa3b2] text-white" : cartItems.some((entry) => entry.productId === featured.id) ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4] hover:bg-[#5865F2]/15" : "bg-[#5865F2] text-white hover:bg-[#4752C4]"}`}>
                    {featuredSoldOut ? null : cartItems.some((entry) => entry.productId === featured.id) ? <CheckIcon className="h-4 w-4" /> : <CartIcon className="h-4 w-4" />}
                    {featuredSoldOut ? "Sold out" : cartItems.some((entry) => entry.productId === featured.id) ? "In cart" : "Add to cart"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#dce3ee] bg-[#f0f4fa]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
          <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="laptop-filters" className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] px-5 py-4 text-left shadow-card transition-colors hover:border-[#b8c4d6] hover:shadow-card-hover lg:hidden">
                <span className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">Filters</span>
                <span className="flex items-center gap-2">
                  {activeFilterCount > 0 && <span className="rounded-full bg-[#5865F2] px-2 py-0.5 text-[11px] font-semibold text-white">{activeFilterCount}</span>}
                  <ChevronRightIcon className={`h-4 w-4 text-[#5c5e66] transition-transform duration-300 ${filtersOpen ? "rotate-90" : ""}`} />
                </span>
              </button>

              <div id="laptop-filters" className={`${filtersOpen ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}>
                <div data-reveal="up" className="rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] p-5 shadow-card">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">Filters</h2>
                    {activeFilterCount > 0 && <button type="button" onClick={clearAllFilters} className="text-xs font-medium text-[#5865F2] transition-colors hover:text-[#4752C4]">Clear all</button>}
                  </div>

                  <div className="mt-5">
                    <FilterGroup title="Category">
                      <FilterRadio name="laptop-category" label="All categories" count={categoryCounts.all ?? 0} checked={categoryFilter === "all"} onChange={() => setCategoryFilter("all")} />
                      {categories.map((category) => (
                        <FilterRadio key={category.id} name="laptop-category" label={category.navLabel} count={categoryCounts[category.id] ?? 0} checked={categoryFilter === category.id} onChange={() => setCategoryFilter(category.id)} />
                      ))}
                    </FilterGroup>

                    <FilterGroup title="Availability" className="mt-5 border-t border-[#dce3ee] pt-5">
                      {stockOptions.map((option) => (
                        <FilterCheckbox key={option.value} label={option.label} checked={stockFilters.includes(option.value)} onChange={() => toggleValue(option.value, stockFilters, setStockFilters)} />
                      ))}
                    </FilterGroup>

                    <FilterGroup title="Price" className="mt-5 border-t border-[#dce3ee] pt-5">
                      {priceRanges.map((range) => (
                        <FilterCheckbox key={range.value} label={range.label(formatMoney)} checked={priceFilters.includes(range.value)} onChange={() => toggleValue(range.value, priceFilters, setPriceFilters)} />
                      ))}
                    </FilterGroup>
                  </div>
                </div>
              </div>
            </aside>

            <div className="min-w-0">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="sr-only">Laptop catalogue</h2>
                  <p data-reveal="up" className="text-sm text-[#5c5e66]">
                    <span className="text-base font-bold text-[#2e3338]">{sorted.length}</span> {sorted.length === 1 ? "result" : "results"}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#5c5e66]">
                  <span className="shrink-0">Sort by</span>
                  <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="h-10 cursor-pointer rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] transition-colors hover:border-[#b8c4d6] focus:border-[#5865F2] focus:outline-none">
                    {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              </div>

              {chips.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {chips.map((chip) => (
                    <button key={chip.key} type="button" onClick={chip.onRemove} className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 py-1.5 pl-3 pr-2.5 text-xs font-semibold text-[#4752C4] transition-colors hover:bg-[#5865F2]/15">
                      {chip.label}
                      <CloseIcon className="h-3 w-3" />
                      <span className="sr-only">Remove filter</span>
                    </button>
                  ))}
                  <button type="button" onClick={clearAllFilters} className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#5c5e66] transition-colors hover:text-[#5865F2]">Clear all</button>
                </div>
              )}

              {sorted.length > 0 ? (
                <>
                  <div className="mt-5 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {paged.map((laptop) => (
                      <div key={laptop.id} id={laptop.category}>
                        <LaptopCard laptop={laptop} category={categories.find((c) => c.id === laptop.category) ?? categories[0]} added={cartItems.some((entry) => entry.productId === laptop.id)} onToggle={toggleLaptop} />
                      </div>
                    ))}
                  </div>
                  {totalPages > 1 && (
                    <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Laptops pagination">
                      <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Prev</button>
                      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                          <button key={p} type="button" onClick={() => setPage(p)} aria-current={p === currentPage ? "page" : undefined} className={`h-10 min-w-10 rounded-lg border px-3 text-sm font-semibold ${p === currentPage ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-white text-[#2e3338] hover:border-[#5865F2]/50"}`}>{p}</button>
                        ))}
                      </div>
                      <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Next</button>
                    </nav>
                  )}
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#d2dbe8] bg-[#f8fafe] p-10 text-center">
                  <p className="text-sm font-semibold text-[#2e3338]">No laptops match your filters.</p>
                  <p className="mt-1 text-sm text-[#5c5e66]">Try adjusting or clearing your filters.</p>
                  <button type="button" onClick={clearAllFilters} className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4]">Clear all filters</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {toast && (
        <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2">
          <div key={toast.id} role="status" aria-live="polite" className="animate-toast-in flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-[#d2dbe8] bg-[#2e3338] px-4 py-2.5 text-sm font-medium text-white shadow-xl">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#5865F2]"><CheckIcon className="h-3 w-3" /></span>
            <span className="min-w-0 truncate">{toast.message}</span>
          </div>
        </div>
      )}
    </>
  );
}
