"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAccount } from "@/components/AccountProvider";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { cartItemFromConsole } from "@/data/cart";
import type { Console, ConsoleCategory } from "@/data/consoles";
import ConsoleArtwork from "@/components/ConsoleArtwork";
import ProductImageGrid from "@/components/ProductImageGrid";

import SpecList from "@/components/SpecList";
import { CartIcon } from "@/components/ConsoleIcons";
import { CheckIcon } from "@/components/BuildIcons";
import { CloseIcon } from "@/components/SupportIcons";

type SortKey =
  | "featured"
  | "best-selling"
  | "price-asc"
  | "price-desc"
  | "rating"
  | "newest"
  | "discount";

type ViewMode = "grid" | "list";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "best-selling", label: "Best Selling" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating", label: "Highest Rated" },
  { value: "newest", label: "Newest Arrivals" },
  { value: "discount", label: "Biggest Discount" },
];

const PAGE_SIZE = 12;

function parseNum(v: string | undefined): number | null {
  if (!v) return null;
  const m = v.replace(/,/g, "").match(/[\d.]+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function specValue(product: Console, label: string): string {
  return product.specs.find((s) => s.label.toLowerCase() === label.toLowerCase())?.value ?? "";
}

function textBlob(product: Console) {
  return [
    product.name,
    product.tagline,
    product.description,
    product.category,
    ...product.specs.map((s) => `${s.label} ${s.value}`),
    ...product.highlights,
  ]
    .join(" ")
    .toLowerCase();
}

function getScreenSize(product: Console): number | null {
  const blob = textBlob(product);
  const m = blob.match(/(\d{2}(?:\.\d)?)\s*(?:-|inch|")/);
  return m ? Number(m[1]) : null;
}

function getResolution(product: Console): string | null {
  const blob = textBlob(product);
  if (/5120|5k/.test(blob)) return "5k+";
  if (/3840\s*x\s*2160|4k|uhd/.test(blob)) return "4k";
  if (/3440\s*x\s*1440|uwqhd/.test(blob)) return "wqhd";
  if (/2560\s*x\s*1440|wqhd|qhd/.test(blob)) return "qhd";
  if (/1920\s*x\s*1080|fhd|full hd/.test(blob)) return "fhd";
  return null;
}

function getRefresh(product: Console): number | null {
  const v = specValue(product, "Refresh rate") || specValue(product, "Refresh Rate");
  const n = parseNum(v);
  if (n) return n;
  const m = textBlob(product).match(/(\d{2,3})\s*hz/);
  return m ? Number(m[1]) : null;
}

function getPanel(product: Console): string | null {
  const v = `${specValue(product, "Panel")} ${textBlob(product)}`.toLowerCase();
  if (/qd[- ]?oled/.test(v)) return "qd-oled";
  if (/oled/.test(v)) return "oled";
  if (/mini[- ]?led/.test(v)) return "mini-led";
  if (/\bips\b/.test(v)) return "ips";
  if (/\bva\b/.test(v)) return "va";
  if (/\btn\b/.test(v)) return "tn";
  return null;
}

function getScreenType(product: Console): string | null {
  const blob = textBlob(product);
  if (/ultrawide|21:9|32:9|superwide/.test(blob)) return "ultrawide";
  if (/curved|\d{3,4}r/.test(blob)) return "curved";
  if (/flat/.test(blob)) return "flat";
  if (/ultrawide/.test(product.category)) return "ultrawide";
  return "flat";
}

function getResponse(product: Console): number | null {
  const v = specValue(product, "Response") || specValue(product, "Response time");
  const n = parseNum(v);
  return n;
}

function hasFeature(product: Console, feature: string): boolean {
  const blob = textBlob(product);
  switch (feature) {
    case "hdr": return /\bhdr\b/.test(blob);
    case "adaptive-sync": return /adaptive sync|free-?sync|g-?sync/.test(blob);
    case "g-sync": return /g-?sync/.test(blob);
    case "freesync": return /free-?sync/.test(blob);
    case "usb-c": return /usb-c|usb type-c/.test(blob);
    case "hdmi21": return /hdmi 2\.1/.test(blob);
    case "displayport": return /displayport|\bdp\b/.test(blob);
    case "speakers": return /speaker/.test(blob);
    case "vesa": return /vesa/.test(blob);
    default: return false;
  }
}

function discountPct(p: Console) {
  return p.originalPrice && p.originalPrice > p.price
    ? Math.round((1 - p.price / p.originalPrice) * 100)
    : 0;
}

function getBrand(product: Console): string {
  const known = ["MSI", "ASUS", "Samsung", "LG", "Acer", "AOC", "Gigabyte", "Dell", "BenQ", "ViewSonic", "Alienware", "HP", "Lenovo", "Philips"];
  const name = product.name;
  const found = known.find((b) => name.toLowerCase().includes(b.toLowerCase()));
  if (found) return found;
  return name.split(/\s+/)[0] || "Other";
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-t border-[#dce3ee] pt-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-[0.2em] text-[#80848e]"
      >
        {title}
        <span aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && <div className="mt-3 space-y-2.5">{children}</div>}
    </div>
  );
}

function Check({ label, checked, onChange, count }: { label: string; checked: boolean; onChange: () => void; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-[#5c5e66] hover:text-[#2e3338]">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 shrink-0 accent-[#5865F2]" />
      <span className="min-w-0 flex-1">{label}</span>
      {typeof count === "number" && <span className="text-[11px] text-[#80848e]">{count}</span>}
    </label>
  );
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
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<ViewMode>("grid");

  const selectedCategory = searchParams.get("category") || "all";
  const sort = (searchParams.get("sort") as SortKey) || "featured";
  const q = searchParams.get("q") || "";
  const minPrice = searchParams.get("min") || "";
  const maxPrice = searchParams.get("max") || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const selectedBrands = (searchParams.get("brand") || "").split(",").filter(Boolean);
  const selectedSizes = (searchParams.get("size") || "").split(",").filter(Boolean);
  const selectedRes = (searchParams.get("res") || "").split(",").filter(Boolean);
  const selectedRefresh = (searchParams.get("hz") || "").split(",").filter(Boolean);
  const selectedPanel = (searchParams.get("panel") || "").split(",").filter(Boolean);
  const selectedType = (searchParams.get("type") || "").split(",").filter(Boolean);
  const selectedFeatures = (searchParams.get("feat") || "").split(",").filter(Boolean);
  const selectedAvail = (searchParams.get("avail") || "").split(",").filter(Boolean);

  function updateParams(patch: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (resetPage && !("page" in patch)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function toggleMulti(key: string, current: string[], value: string) {
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    updateParams({ [key]: next.length ? next.join(",") : null });
  }

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const b = getBrand(p);
      counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const enriched = useMemo(() => products.map((p) => ({
    p,
    brand: getBrand(p),
    size: getScreenSize(p),
    res: getResolution(p),
    hz: getRefresh(p),
    panel: getPanel(p),
    type: getScreenType(p),
    response: getResponse(p),
    discount: discountPct(p),
  })), [products]);

  const filtered = useMemo(() => {
    const min = parseNum(minPrice || undefined);
    const max = parseNum(maxPrice || undefined);
    const ql = q.trim().toLowerCase();
    return enriched.filter(({ p, brand, size, res, hz, panel, type }) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (ql && !textBlob(p).includes(ql)) return false;
      if (min !== null && p.price < min) return false;
      if (max !== null && p.price > max) return false;
      if (selectedBrands.length && !selectedBrands.includes(brand)) return false;
      if (selectedSizes.length) {
        const ok = selectedSizes.some((s) => {
          if (size == null) return false;
          if (s === "under-24") return size < 24;
          if (s === "24-27") return size >= 24 && size <= 27;
          if (s === "28-32") return size >= 28 && size <= 32;
          if (s === "34-38") return size >= 34 && size <= 38;
          if (s === "40+") return size >= 40;
          return false;
        });
        if (!ok) return false;
      }
      if (selectedRes.length && (!res || !selectedRes.includes(res))) return false;
      if (selectedRefresh.length) {
        const ok = selectedRefresh.some((r) => {
          if (hz == null) return false;
          if (r === "360+") return hz >= 360;
          return hz === Number(r);
        });
        if (!ok) return false;
      }
      if (selectedPanel.length && (!panel || !selectedPanel.includes(panel))) return false;
      if (selectedType.length && (!type || !selectedType.includes(type))) return false;
      if (selectedFeatures.length && !selectedFeatures.every((f) => hasFeature(p, f))) return false;
      if (selectedAvail.length) {
        const stock = p.stock === "in-stock" ? "in-stock" : "preorder";
        if (!selectedAvail.includes(stock)) return false;
      }
      return true;
    });
  }, [enriched, selectedCategory, q, minPrice, maxPrice, selectedBrands, selectedSizes, selectedRes, selectedRefresh, selectedPanel, selectedType, selectedFeatures, selectedAvail]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      switch (sort) {
        case "price-asc": return a.p.price - b.p.price;
        case "price-desc": return b.p.price - a.p.price;
        case "discount": return b.discount - a.discount || a.p.price - b.p.price;
        case "best-selling": return (b.p.badge === "Best seller" ? 1 : 0) - (a.p.badge === "Best seller" ? 1 : 0);
        case "newest": return (b.p.badge === "New" ? 1 : 0) - (a.p.badge === "New" ? 1 : 0);
        case "rating": return 0;
        default: return (b.p.id === "nova-27-qhd" ? 1 : 0) - (a.p.id === "nova-27-qhd" ? 1 : 0);
      }
    });
    return copy;
  }, [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    if (page !== safePage) updateParams({ page: safePage === 1 ? null : String(safePage) }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, safePage]);

  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (selectedCategory !== "all") {
    const cat = categories.find((c) => c.id === selectedCategory);
    activeChips.push({ key: "category", label: cat?.navLabel ?? selectedCategory, clear: () => updateParams({ category: null }) });
  }
  if (q) activeChips.push({ key: "q", label: `Search: ${q}`, clear: () => updateParams({ q: null }) });
  if (minPrice) activeChips.push({ key: "min", label: `Min ${formatMoney(Number(minPrice))}`, clear: () => updateParams({ min: null }) });
  if (maxPrice) activeChips.push({ key: "max", label: `Max ${formatMoney(Number(maxPrice))}`, clear: () => updateParams({ max: null }) });
  selectedBrands.forEach((b) => activeChips.push({ key: `b-${b}`, label: b, clear: () => toggleMulti("brand", selectedBrands, b) }));
  selectedSizes.forEach((s) => activeChips.push({ key: `s-${s}`, label: { "under-24": "Under 24\"", "24-27": "24–27\"", "28-32": "28–32\"", "34-38": "34–38\"", "40+": "40\"+" }[s] ?? s, clear: () => toggleMulti("size", selectedSizes, s) }));
  selectedRes.forEach((r) => activeChips.push({ key: `r-${r}`, label: { fhd: "Full HD", qhd: "QHD", wqhd: "WQHD", "4k": "4K UHD", "5k+": "5K+" }[r] ?? r, clear: () => toggleMulti("res", selectedRes, r) }));
  selectedRefresh.forEach((r) => activeChips.push({ key: `hz-${r}`, label: r === "360+" ? "360Hz+" : `${r}Hz`, clear: () => toggleMulti("hz", selectedRefresh, r) }));
  selectedPanel.forEach((p) => activeChips.push({ key: `p-${p}`, label: p.toUpperCase(), clear: () => toggleMulti("panel", selectedPanel, p) }));
  selectedType.forEach((t) => activeChips.push({ key: `t-${t}`, label: t.charAt(0).toUpperCase() + t.slice(1), clear: () => toggleMulti("type", selectedType, t) }));
  selectedFeatures.forEach((f) => activeChips.push({ key: `f-${f}`, label: ({ hdr: "HDR", "adaptive-sync": "Adaptive Sync", "g-sync": "G-SYNC", freesync: "FreeSync", "usb-c": "USB-C", hdmi21: "HDMI 2.1", displayport: "DisplayPort", speakers: "Speakers", vesa: "VESA" } as Record<string,string>)[f] ?? f, clear: () => toggleMulti("feat", selectedFeatures, f) }));
  selectedAvail.forEach((a) => activeChips.push({ key: `a-${a}`, label: a === "in-stock" ? "In Stock" : a === "out-of-stock" ? "Out of Stock" : "Pre-order", clear: () => toggleMulti("avail", selectedAvail, a) }));

  function clearAll() {
    router.replace(pathname, { scroll: false });
  }

  function toggleCart(product: Console) {
    const category = categories.find((c) => c.id === product.category) ?? categories[0];
    const cartItem = cartItemFromConsole(product, category);
    const inCart = items.some((i) => i.productId === product.id);
    if (inCart) { remove(cartItem.id); return; }
    if (!token) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    add(cartItem);
  }

  const sidebar = (
    <div className="rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">Filters</h2>
        {activeChips.length > 0 && (
          <button type="button" onClick={clearAll} className="text-xs font-medium text-[#5865F2] hover:text-[#4752C4]">Clear all</button>
        )}
      </div>

      <div className="mt-4">
        <label className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#80848e]">Search</label>
        <input
          value={q}
          onChange={(e) => updateParams({ q: e.target.value || null })}
          placeholder="Brand, resolution, size..."
          className="mt-2 h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm text-[#2e3338] outline-none focus:border-[#5865F2]"
        />
      </div>

      <FilterGroup title="Price">
        <div className="grid grid-cols-2 gap-2">
          <input value={minPrice} onChange={(e) => updateParams({ min: e.target.value || null })} inputMode="numeric" placeholder="Min" aria-label="Minimum price" className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm outline-none focus:border-[#5865F2]" />
          <input value={maxPrice} onChange={(e) => updateParams({ max: e.target.value || null })} inputMode="numeric" placeholder="Max" aria-label="Maximum price" className="h-10 rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm outline-none focus:border-[#5865F2]" />
        </div>
      </FilterGroup>

      {brands.length > 0 && (
        <FilterGroup title="Brand">
          {brands.map(([b, count]) => (
            <Check key={b} label={b} count={count} checked={selectedBrands.includes(b)} onChange={() => toggleMulti("brand", selectedBrands, b)} />
          ))}
        </FilterGroup>
      )}

      <FilterGroup title="Screen Size">
        {[["under-24","Under 24\""],["24-27","24–27\""],["28-32","28–32\""],["34-38","34–38\""],["40+","40\" and above"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedSizes.includes(v)} onChange={() => toggleMulti("size", selectedSizes, v)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Resolution">
        {[["fhd","Full HD (1920 × 1080)"],["qhd","QHD (2560 × 1440)"],["wqhd","WQHD"],["4k","4K UHD (3840 × 2160)"],["5k+","5K and above"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedRes.includes(v)} onChange={() => toggleMulti("res", selectedRes, v)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Refresh Rate">
        {["60","75","120","144","165","180","240","280","360+"].map((r) => (
          <Check key={r} label={r === "360+" ? "360Hz and above" : `${r}Hz`} checked={selectedRefresh.includes(r)} onChange={() => toggleMulti("hz", selectedRefresh, r)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Panel Technology">
        {[["ips","IPS"],["va","VA"],["tn","TN"],["oled","OLED"],["qd-oled","QD-OLED"],["mini-led","Mini-LED"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedPanel.includes(v)} onChange={() => toggleMulti("panel", selectedPanel, v)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Screen Type">
        {[["flat","Flat"],["curved","Curved"],["ultrawide","Ultrawide"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedType.includes(v)} onChange={() => toggleMulti("type", selectedType, v)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Features">
        {[["hdr","HDR"],["adaptive-sync","Adaptive Sync"],["g-sync","NVIDIA G-SYNC"],["freesync","AMD FreeSync"],["usb-c","USB-C"],["hdmi21","HDMI 2.1"],["displayport","DisplayPort"],["speakers","Built-in Speakers"],["vesa","VESA Mount Support"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedFeatures.includes(v)} onChange={() => toggleMulti("feat", selectedFeatures, v)} />
        ))}
      </FilterGroup>

      <FilterGroup title="Availability">
        {[["in-stock","In Stock"],["out-of-stock","Out of Stock"],["preorder","Pre-order / Built to order"]].map(([v,l]) => (
          <Check key={v} label={l} checked={selectedAvail.includes(v)} onChange={() => toggleMulti("avail", selectedAvail, v)} />
        ))}
      </FilterGroup>
    </div>
  );

  return (
    <section className="border-t border-[#dce3ee] bg-[#f0f4fa]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => updateParams({ category: null })}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "all" ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/50"
            }`}
          >
            All Monitors
          </button>
          {categories.map((c) => {
            const count = products.filter((p) => p.category === c.id).length;
            if (count === 0) return null;
            const active = selectedCategory === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => updateParams({ category: active ? null : c.id })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-[#f8fafe] text-[#5c5e66] hover:border-[#5865F2]/50"
                }`}
              >
                {c.navLabel} <span className={active ? "text-white/80" : "text-[#80848e]"}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden lg:block">{sidebar}</aside>

          <div className="min-w-0">
            <div className="flex flex-col gap-3 rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#2e3338] lg:hidden"
                >
                  Filters {activeChips.length > 0 && <span className="rounded-full bg-[#5865F2] px-1.5 py-0.5 text-[10px] text-white">{activeChips.length}</span>}
                </button>
                <p className="text-sm text-[#5c5e66]">
                  <span className="font-bold text-[#2e3338]">{sorted.length}</span> {sorted.length === 1 ? "product" : "products"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-[#5c5e66]">
                  <span className="sr-only sm:not-sr-only">Sort</span>
                  <select
                    value={sort}
                    onChange={(e) => updateParams({ sort: e.target.value === "featured" ? null : e.target.value })}
                    className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] focus:border-[#5865F2] focus:outline-none"
                  >
                    {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>
                <div className="hidden items-center rounded-lg border border-[#d2dbe8] bg-white p-0.5 sm:flex">
                  {(["grid", "list"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setView(m)}
                      aria-pressed={view === m}
                      className={`h-9 rounded-md px-3 text-xs font-semibold capitalize ${view === m ? "bg-[#5865F2] text-white" : "text-[#5c5e66] hover:text-[#2e3338]"}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 py-1.5 pl-3 pr-2.5 text-xs font-semibold text-[#4752C4] hover:bg-[#5865F2]/15"
                  >
                    {chip.label}
                    <CloseIcon className="h-3 w-3" />
                  </button>
                ))}
                <button type="button" onClick={clearAll} className="px-2 py-1.5 text-xs font-semibold text-[#5c5e66] hover:text-[#5865F2]">Clear all</button>
              </div>
            )}

            {sorted.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[#d2dbe8] bg-[#f8fafe] p-10 text-center">
                <p className="text-sm font-semibold text-[#2e3338]">No monitors match your filters.</p>
                <p className="mt-1 text-sm text-[#5c5e66]">Try adjusting or clearing your filters.</p>
                <button type="button" onClick={clearAll} className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#5865F2] px-5 text-sm font-semibold text-white hover:bg-[#4752C4]">
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className={view === "grid" ? "mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" : "mt-5 space-y-4"}>
                  {paged.map(({ p }) => {
                    const category = categories.find((c) => c.id === p.category) ?? categories[0];
                    const inCart = items.some((i) => i.productId === p.id);
                    const discount = discountPct(p);
                    const isOut = false;
                    const card = (
                      <article
                        key={p.id}
                        className={`group overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card transition-colors hover:border-[#5865F2]/50 ${view === "list" ? "flex flex-col sm:flex-row" : "flex h-full flex-col"}`}
                      >
                        <div className={`relative overflow-hidden bg-[#dce3ee] ${view === "list" ? "sm:w-72 sm:shrink-0" : "aspect-[4/3]"}`}>
                          <ProductImageGrid
                            images={p.images ?? []}
                            alt={p.name}
                            fallback={<ConsoleArtwork category={category.id} accent={category.accent} label={`${p.name} illustration`} />}
                          />
                          <div className="absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
                            <span className="rounded-full border border-[#d2dbe8]/80 bg-[#f8fafe]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5c5e66] backdrop-blur">{getBrand(p)}</span>
                            {p.badge && <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white ${p.badge === "Sale" ? "bg-[#B91C1C]" : "bg-[#5865F2]"}`}>{p.badge}</span>}
                          </div>
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col p-5">
                          <Link href={`/monitors/${p.id}`} className="block text-base font-semibold leading-snug text-[#2e3338] hover:text-[#5865F2]">{p.name}</Link>
                          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#5865F2]">{p.tagline}</p>
                          <div className="mt-3">
                            <SpecList items={p.specs.slice(0, 5).map((s) => `${s.label}: ${s.value}`)} columns={view !== "list"} />
                          </div>
                          <div className="mt-auto pt-4">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                              <span className="text-xl font-bold text-[#5865F2]">{formatMoney(p.price)}</span>
                              {p.originalPrice ? <span className="text-sm text-[#80848e] line-through">{formatMoney(p.originalPrice)}</span> : null}
                              {discount > 0 ? <span className="rounded-full bg-[#DC2626]/10 px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">Save {discount}%</span> : null}
                            </div>
                            <p className={`mt-1 text-[11px] font-semibold ${isOut ? "text-[#B91C1C]" : p.stock === "in-stock" ? "text-[#15803D]" : "text-[#B45309]"}`}>
                              {isOut ? "Out of stock" : p.stock === "in-stock" ? "In stock" : "Built to order"}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => toggleCart(p)}
                                disabled={isOut}
                                className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-[#9aa3b2] disabled:text-white ${
                                  inCart ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4]" : "bg-[#5865F2] text-white hover:bg-[#4752C4]"
                                }`}
                              >
                                {inCart ? <CheckIcon className="h-4 w-4" /> : <CartIcon className="h-4 w-4" />}
                                {isOut ? "Unavailable" : inCart ? "In cart" : "Add to Cart"}
                              </button>
                              <Link href={`/monitors/${p.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-[#d2dbe8] bg-[#f8fafe] px-4 text-sm font-semibold text-[#5c5e66] hover:border-[#5865F2]/50 hover:text-[#2e3338]">
                                View Product
                              </Link>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                    return card;
                  })}
                </div>

                {totalPages > 1 && (
                  <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Monitors pagination">
                    <button type="button" onClick={() => updateParams({ page: String(Math.max(1, safePage - 1)) }, false)} disabled={safePage === 1} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Prev</button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                      <button key={n} type="button" onClick={() => updateParams({ page: n === 1 ? null : String(n) }, false)} aria-current={n === safePage ? "page" : undefined} className={`h-10 min-w-10 rounded-lg border px-3 text-sm font-semibold ${n === safePage ? "border-[#5865F2] bg-[#5865F2] text-white" : "border-[#d2dbe8] bg-white text-[#2e3338] hover:border-[#5865F2]/50"}`}>{n}</button>
                    ))}
                    <button type="button" onClick={() => updateParams({ page: String(Math.min(totalPages, safePage + 1)) }, false)} disabled={safePage === totalPages} className="h-10 rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] disabled:opacity-40">Next</button>
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-[#2e3338]/45" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-full max-w-md overflow-y-auto bg-[#f0f4fa] p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">Filters</h2>
              <button type="button" onClick={() => setFiltersOpen(false)} className="rounded-lg border border-[#d2dbe8] bg-white p-2 text-[#5c5e66]"><CloseIcon className="h-4 w-4" /></button>
            </div>
            {sidebar}
          </div>
        </div>
      )}
    </section>
  );
}
