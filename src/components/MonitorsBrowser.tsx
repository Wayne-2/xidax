"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/AccountProvider";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { cartItemFromConsole } from "@/data/cart";
import type { Console, ConsoleCategory } from "@/data/consoles";
import ConsoleArtwork from "@/components/ConsoleArtwork";
import { CartIcon } from "@/components/ConsoleIcons";
import { CheckIcon } from "@/components/BuildIcons";

type SortKey = "featured" | "price-asc" | "price-desc" | "newest";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "newest", label: "Newest" },
];

function discountPct(p: Console) {
  return p.originalPrice && p.originalPrice > p.price
    ? Math.round((1 - p.price / p.originalPrice) * 100)
    : 0;
}

function getBrand(product: Console): string {
  const known = ["MSI", "ASUS", "Samsung", "LG", "Acer", "AOC", "Gigabyte", "Dell", "BenQ", "ViewSonic", "Alienware", "HP", "Lenovo", "Philips"];
  const found = known.find((b) => product.name.toLowerCase().includes(b.toLowerCase()));
  return found ?? product.name.split(/\s+/)[0] ?? "Monitor";
}

function keySpecs(product: Console) {
  const picks = ["Panel", "Refresh rate", "Response", "Resolution", "Size", "Colour"];
  const byLabel = picks
    .map((label) => product.specs.find((s) => s.label.toLowerCase() === label.toLowerCase())?.value)
    .filter((v): v is string => Boolean(v));
  const fallback = product.specs.map((s) => s.value);
  return [...byLabel, ...fallback].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3);
}

type Props = {
  products: Console[];
  categories: ConsoleCategory[];
};

export default function MonitorsBrowser({ products, categories }: Props) {
  const { formatMoney } = useRegion();
  const { token } = useAccount();
  const { items, add, remove } = useCart();
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("featured");

  const visibleCategories = useMemo(
    () => categories.filter((c) => products.some((p) => p.category === c.id)),
    [categories, products]
  );

  const filtered = useMemo(() => {
    const list = category === "all" ? [...products] : products.filter((p) => p.category === category);
    list.sort((a, b) => {
      switch (sort) {
        case "price-asc": return a.price - b.price;
        case "price-desc": return b.price - a.price;
        case "newest": return (b.badge === "New" ? 1 : 0) - (a.badge === "New" ? 1 : 0);
        default: return 0;
      }
    });
    return list;
  }, [products, category, sort]);

  function toggleCart(product: Console) {
    const cat = categories.find((c) => c.id === product.category) ?? categories[0];
    const cartItem = cartItemFromConsole(product, cat);
    const inCart = items.some((i) => i.productId === product.id);
    if (inCart) { remove(cartItem.id); return; }
    if (!token) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    add(cartItem);
  }

  return (
    <section className="bg-[#f0f4fa] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5865F2]">Catalogue</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#2e3338] sm:text-3xl">Find your next display</h2>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm text-[#5c5e66]"><span className="font-semibold text-[#2e3338]">{filtered.length}</span> products</p>
            <label className="flex items-center gap-2 text-sm text-[#5c5e66]">
              <span className="sr-only">Sort</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm font-medium text-[#2e3338] outline-none focus:border-[#5865F2]"
              >
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${category === "all" ? "bg-[#5865F2] text-white" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}
          >
            All
          </button>
          {visibleCategories.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active ? "bg-[#5865F2] text-white" : "border border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/40 hover:text-[#2e3338]"}`}
              >
                {c.navLabel}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#d2dbe8] bg-[#f8fafe] p-10 text-center text-sm text-[#5c5e66]">
            No monitors available in this category.
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((product) => {
              const cat = categories.find((c) => c.id === product.category) ?? categories[0];
              const inCart = items.some((i) => i.productId === product.id);
              const discount = discountPct(product);
              const specs = keySpecs(product);
              const image = product.images?.[0];

              return (
                <article key={product.id} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[#dce3ee] bg-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5865F2]/35 hover:shadow-card-hover">
                  <Link href={`/monitors/${product.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#f4f7fb]">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt={product.name} className="h-full w-full object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" />
                    ) : (
                      <div className="h-full w-full p-8">
                        <ConsoleArtwork category={cat.id} accent={cat.accent} label={`${product.name} illustration`} />
                      </div>
                    )}
                    <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#5c5e66] shadow-sm backdrop-blur">{getBrand(product)}</span>
                      {product.badge ? (
                        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold text-white ${product.badge === "Sale" ? "bg-[#B91C1C]" : "bg-[#5865F2]"}`}>{product.badge}</span>
                      ) : null}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#80848e]">{cat.navLabel}</p>
                    <Link href={`/monitors/${product.id}`} className="mt-2 block text-lg font-bold leading-snug tracking-tight text-[#2e3338] transition-colors hover:text-[#5865F2]">
                      {product.name}
                    </Link>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {specs.map((spec) => (
                        <span key={spec} className="rounded-full border border-[#dce3ee] bg-[#f8fafe] px-2.5 py-1 text-[11px] font-medium text-[#5c5e66]">
                          {spec}
                        </span>
                      ))}
                    </div>

                    <div className="mt-auto pt-5">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold tracking-tight text-[#2e3338]">{formatMoney(product.price)}</span>
                        {product.originalPrice ? <span className="text-sm text-[#80848e] line-through">{formatMoney(product.originalPrice)}</span> : null}
                        {discount > 0 ? <span className="text-xs font-bold text-[#B91C1C]">Save {discount}%</span> : null}
                      </div>
                      <p className={`mt-1 text-xs font-semibold ${product.stock === "in-stock" ? "text-[#15803D]" : "text-[#B45309]"}`}>
                        {product.stock === "in-stock" ? "In stock" : "Built to order"}
                      </p>

                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggleCart(product)}
                          className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${inCart ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4]" : "bg-[#5865F2] text-white hover:bg-[#4752C4]"}`}
                        >
                          {inCart ? <CheckIcon className="h-4 w-4" /> : <CartIcon className="h-4 w-4" />}
                          {inCart ? "In cart" : "Add to Cart"}
                        </button>
                        <Link href={`/monitors/${product.id}`} className="inline-flex h-11 items-center justify-center rounded-xl border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/40 hover:text-[#2e3338]">
                          View
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
