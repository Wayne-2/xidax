"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import PrebuildCard from "@/components/PrebuildCard";
import { ChevronRightIcon } from "@/components/ConsoleIcons";
import { CloseIcon } from "@/components/SupportIcons";
import type { Prebuild } from "@/data/prebuilds";
import { isSoldOut } from "@/lib/stock";
import { useRegion } from "@/components/RegionProvider";

export type PlatformFilter = "all" | "intel" | "amd";
type SortKey = "featured" | "price-asc" | "price-desc" | "name-asc";

type PriceRange = {
  value: string;
  label: (format: (amountUsd: number) => string) => string;
  min: number;
  max: number;
};

const priceRanges: PriceRange[] = [
  {
    value: "under-1500",
    label: (format) => `Under ${format(1500)}`,
    min: 0,
    max: 1499,
  },
  {
    value: "1500-2500",
    label: (format) => `${format(1500)} – ${format(2500)}`,
    min: 1500,
    max: 2500,
  },
  {
    value: "2500-3999",
    label: (format) => `${format(2500)} – ${format(3999)}`,
    min: 2501,
    max: 3999,
  },
  {
    value: "4000-plus",
    label: (format) => `${format(4000)}+`,
    min: 4000,
    max: Number.POSITIVE_INFINITY,
  },
];

const platformOptions: { value: PlatformFilter; label: string }[] = [
  { value: "all", label: "All platforms" },
  { value: "intel", label: "Intel" },
  { value: "amd", label: "AMD" },
];

const stockOptions = [
  { value: "in-stock", label: "In stock now" },
  { value: "built-to-order", label: "Built to order" },
];

const gpuBroadOptions = [
  { value: "all-nvidia", label: "All NVIDIA Graphics" },
  { value: "all-amd", label: "All AMD Graphics" },
  { value: "all-intel", label: "All Intel Graphics" },
  { value: "nvidia-rtx-pro", label: "NVIDIA RTX Professional" },
];

type GpuModel = { value: string; label: string; match: string };
type GpuSeries = { id: string; label: string; models: GpuModel[] };

function buildGpuSeries(id: string, label: string, models: string[]): GpuSeries {
  return {
    id,
    label,
    models: models.map((model) => ({
      value: `${id}:${model.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      label: model,
      match: model,
    })),
  };
}

const gpuSeries: GpuSeries[] = [
  buildGpuSeries("nvidia-geforce-rtx", "NVIDIA GeForce RTX", [
    "RTX 5090",
    "RTX 5080",
    "RTX 5070 Ti",
    "RTX 5070",
    "RTX 5060 Ti",
    "RTX 5060",
    "RTX 4090",
    "RTX 4080 SUPER",
    "RTX 4080",
    "RTX 4070 Ti SUPER",
    "RTX 4070 Ti",
    "RTX 4070 SUPER",
    "RTX 4070",
    "RTX 4060 Ti",
    "RTX 4060",
    "RTX 3090 Ti",
    "RTX 3090",
    "RTX 3080 Ti",
    "RTX 3080",
    "RTX 3070 Ti",
    "RTX 3070",
    "RTX 3060 Ti",
    "RTX 3060",
    "RTX 3050",
    "RTX 2080 Ti",
    "RTX 2080 SUPER",
    "RTX 2080",
    "RTX 2070 SUPER",
    "RTX 2070",
    "RTX 2060 SUPER",
    "RTX 2060",
  ]),
  buildGpuSeries("amd-radeon", "AMD Radeon", [
    "RX 9070 XT",
    "RX 9070",
    "RX 9060 XT",
    "RX 9060",
    "RX 7900 XTX",
    "RX 7900 XT",
    "RX 7900 GRE",
    "RX 7800 XT",
    "RX 7700 XT",
    "RX 7600 XT",
    "RX 7600",
    "RX 6950 XT",
    "RX 6900 XT",
    "RX 6800 XT",
    "RX 6800",
    "RX 6750 XT",
    "RX 6700 XT",
    "RX 6700",
    "RX 6650 XT",
    "RX 6600 XT",
    "RX 6600",
    "RX 6500 XT",
    "RX 6400",
  ]),
  buildGpuSeries("intel-arc", "Intel ARC", [
    "Arc B580",
    "Arc B570",
    "Arc A770",
    "Arc A750",
    "Arc A580",
    "Arc A380",
  ]),
];

const gpuModels: GpuModel[] = gpuSeries.flatMap((series) => series.models);
const gpuModelByValue = new Map(gpuModels.map((model) => [model.value, model]));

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

/**
 * Extracts the graphics card description from a product's spec string. Admin
 * products store tagged specs ("Graphics card: GeForce RTX 4070"), while the
 * legacy landing-page data is a flat " · "-separated list, so fall back to the
 * whole string when no tagged value is present.
 */
function graphicsCardOf(product: Prebuild): string {
  const specs = product.specs.toLowerCase();
  const tagged = specs.match(/graphics card\s*:\s*([^·]+)/);

  return tagged ? tagged[1].trim() : specs;
}

const gpuBroadMatchers: Record<string, RegExp> = {
  "all-nvidia": /\bnvidia\b|\bgeforce\b|\brtx\b|\bgtx\b|\bquadro\b|\btesla\b/,
  "all-amd": /\bradeon\b|\brx\s?\d{3,4}\b/,
  "all-intel": /\barc\b/,
  "nvidia-rtx-pro":
    /\brtx\s*pro(fessional)?\b|\bquadro\b|\brtx\s*a\d{3,4}\b|\bada\b/,
};

function normalizeGpu(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Picks the most specific model in our list that appears in the product's GPU
 * text, so "RTX 4070 Ti" wins over "RTX 4070" and "RX 7900 XTX" over
 * "RX 7900 XT".
 */
function resolveGpuModel(product: Prebuild): GpuModel | null {
  const haystack = ` ${normalizeGpu(graphicsCardOf(product))} `;
  let best: GpuModel | null = null;
  let bestLength = 0;

  for (const model of gpuModels) {
    const needle = normalizeGpu(model.match);

    if (needle && haystack.includes(` ${needle} `) && needle.length > bestLength) {
      best = model;
      bestLength = needle.length;
    }
  }

  return best;
}

function matchesGpu(product: Prebuild, gpuValue: string) {
  const broad = gpuBroadMatchers[gpuValue];

  if (broad) return broad.test(graphicsCardOf(product));

  return resolveGpuModel(product)?.value === gpuValue;
}

function toggleValue(
  value: string,
  selected: string[],
  setSelected: (next: string[]) => void
) {
  setSelected(
    selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value]
  );
}

function sortProducts(products: Prebuild[], sort: SortKey): Prebuild[] {
  if (sort === "featured") return products;

  const copy = [...products];

  if (sort === "price-asc") {
    copy.sort((a, b) => a.price - b.price);
  } else if (sort === "price-desc") {
    copy.sort((a, b) => b.price - a.price);
  } else {
    copy.sort((a, b) => a.name.localeCompare(b.name));
  }

  return copy;
}

function FilterGroup({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#80848e]">
        {title}
      </legend>
      <div className="mt-3 space-y-2.5">{children}</div>
    </fieldset>
  );
}

function FilterCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-[#5c5e66] transition-colors hover:text-[#2e3338]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 shrink-0 accent-[#5865F2]"
      />
      <span>{label}</span>
    </label>
  );
}

function GpuModelGroup({
  series,
  selected,
  onToggle,
}: {
  series: GpuSeries;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const selectedCount = series.models.filter((model) =>
    selected.includes(model.value)
  ).length;

  return (
    <div className="mt-2 first:mt-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-[12px] font-semibold text-[#2e3338] transition-colors hover:text-[#5865F2]"
      >
        <span>{series.label}</span>
        <span className="flex items-center gap-1.5">
          {selectedCount > 0 && (
            <span className="rounded-full bg-[#5865F2]/10 px-2 py-0.5 text-[10px] font-bold text-[#4752C4]">
              {selectedCount}
            </span>
          )}
          <ChevronRightIcon
            className={`h-3.5 w-3.5 text-[#80848e] transition-transform duration-200 ${
              open ? "rotate-90" : ""
            }`}
          />
        </span>
      </button>
      {open && (
        <div className="mt-1 space-y-1.5 pl-1">
          {series.models.map((model) => (
            <label
              key={model.value}
              className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#5c5e66] transition-colors hover:text-[#2e3338]"
            >
              <input
                type="checkbox"
                checked={selected.includes(model.value)}
                onChange={() => onToggle(model.value)}
                className="h-3.5 w-3.5 shrink-0 accent-[#5865F2]"
              />
              <span>{model.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterRadio({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-[#5c5e66] transition-colors hover:text-[#2e3338]">
      <input
        type="radio"
        name="prebuild-platform"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 shrink-0 accent-[#5865F2]"
      />
      <span className="min-w-0 flex-1">{label}</span>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          checked
            ? "bg-[#5865F2]/10 text-[#4752C4]"
            : "bg-[#dce3ee]/70 text-[#5c5e66]"
        }`}
      >
        {count}
      </span>
    </label>
  );
}

export default function PrebuildsBrowser({
  products,
}: {
  products: Prebuild[];
}) {
  const { formatMoney } = useRegion();
  const PAGE_SIZE = 6;
  const [platform, setPlatform] = useState<PlatformFilter>("all");
  const [gpuFilters, setGpuFilters] = useState<string[]>([]);
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [stockFilters, setStockFilters] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const matchesExceptPlatform = (product: Prebuild) => {
    if (
      gpuFilters.length > 0 &&
      !gpuFilters.some((value) => matchesGpu(product, value))
    ) {
      return false;
    }
    if (
      priceFilters.length > 0 &&
      !priceFilters.some((value) => matchesPrice(product.price, value))
    ) {
      return false;
    }
    if (stockFilters.length > 0) {
      const soldOut = isSoldOut(product.stock, product.stockCount);
      const matchesStock = stockFilters.some((value) =>
        value === "in-stock"
          ? product.stock === "in-stock" && !soldOut
          : product.stock === value
      );
      if (!matchesStock) return false;
    }
    return true;
  };

  const baseProducts = products.filter(matchesExceptPlatform);
  const platformCounts = {
    all: baseProducts.length,
    intel: baseProducts.filter((product) => product.brand === "intel").length,
    amd: baseProducts.filter((product) => product.brand === "amd").length,
  };

  const filtered =
    platform === "all"
      ? baseProducts
      : baseProducts.filter((product) => product.brand === platform);

  const sorted = sortProducts(filtered, sort);
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filterKey = `${platform}|${gpuFilters.join(",")}|${priceFilters.join(",")}|${stockFilters.join(",")}|${sort}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);

  const chips: { key: string; label: string; onRemove: () => void }[] = [];

  if (platform !== "all") {
    chips.push({
      key: "platform",
      label: platform === "intel" ? "Intel" : "AMD",
      onRemove: () => setPlatform("all"),
    });
  }

  gpuFilters.forEach((value) => {
    const label =
      gpuBroadOptions.find((item) => item.value === value)?.label ??
      gpuModelByValue.get(value)?.label;

    if (!label) return;

    chips.push({
      key: `gpu-${value}`,
      label,
      onRemove: () =>
        setGpuFilters((current) => current.filter((item) => item !== value)),
    });
  });

  priceFilters.forEach((value) => {
    const range = priceRanges.find((item) => item.value === value);
    if (!range) return;
    chips.push({
      key: `price-${value}`,
      label: range.label(formatMoney),
      onRemove: () =>
        setPriceFilters((current) => current.filter((item) => item !== value)),
    });
  });

  stockFilters.forEach((value) => {
    const option = stockOptions.find((item) => item.value === value);
    if (!option) return;
    chips.push({
      key: `stock-${value}`,
      label: option.label,
      onRemove: () =>
        setStockFilters((current) => current.filter((item) => item !== value)),
    });
  });

  const activeFilterCount = chips.length;

  const clearAllFilters = () => {
    setPlatform("all");
    setGpuFilters([]);
    setPriceFilters([]);
    setStockFilters([]);
  };

  return (
    <section className="border-t border-[#dce3ee] bg-[#f0f4fa]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="prebuild-filters"
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] px-5 py-4 text-left shadow-card transition-colors hover:border-[#b8c4d6] hover:shadow-card-hover lg:hidden"
            >
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">
                Filters
              </span>
              <span className="flex items-center gap-2">
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-[#5865F2] px-2 py-0.5 text-[11px] font-semibold text-white">
                    {activeFilterCount}
                  </span>
                )}
                <ChevronRightIcon
                  className={`h-4 w-4 text-[#5c5e66] transition-transform duration-300 ${
                    filtersOpen ? "rotate-90" : ""
                  }`}
                />
              </span>
            </button>

            <div
              id="prebuild-filters"
              className={`${filtersOpen ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}
            >
              <div
                data-reveal="up"
                className="rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] p-5 shadow-card"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#2e3338]">
                    Filters
                  </h2>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-xs font-medium text-[#5865F2] transition-colors hover:text-[#4752C4]"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div className="mt-5">
                  <FilterGroup title="Platform">
                    {platformOptions.map((option) => (
                      <FilterRadio
                        key={option.value}
                        label={option.label}
                        count={platformCounts[option.value]}
                        checked={platform === option.value}
                        onChange={() => setPlatform(option.value)}
                      />
                    ))}
                  </FilterGroup>

                  <FilterGroup
                    title="Graphics card"
                    className="mt-5 border-t border-[#dce3ee] pt-5"
                  >
                    {gpuBroadOptions.map((option) => (
                      <FilterCheckbox
                        key={option.value}
                        label={option.label}
                        checked={gpuFilters.includes(option.value)}
                        onChange={() =>
                          toggleValue(option.value, gpuFilters, setGpuFilters)
                        }
                      />
                    ))}

                    <div className="mt-3 space-y-1 border-t border-[#dce3ee] pt-3">
                      {gpuSeries.map((series) => (
                        <GpuModelGroup
                          key={series.id}
                          series={series}
                          selected={gpuFilters}
                          onToggle={(value) =>
                            toggleValue(value, gpuFilters, setGpuFilters)
                          }
                        />
                      ))}
                    </div>
                  </FilterGroup>

                  <FilterGroup
                    title="Availability"
                    className="mt-5 border-t border-[#dce3ee] pt-5"
                  >
                    {stockOptions.map((option) => (
                      <FilterCheckbox
                        key={option.value}
                        label={option.label}
                        checked={stockFilters.includes(option.value)}
                        onChange={() =>
                          toggleValue(
                            option.value,
                            stockFilters,
                            setStockFilters
                          )
                        }
                      />
                    ))}
                  </FilterGroup>

                  <FilterGroup
                    title="Price"
                    className="mt-5 border-t border-[#dce3ee] pt-5"
                  >
                    {priceRanges.map((range) => (
                      <FilterCheckbox
                        key={range.value}
                        label={range.label(formatMoney)}
                        checked={priceFilters.includes(range.value)}
                        onChange={() =>
                          toggleValue(
                            range.value,
                            priceFilters,
                            setPriceFilters
                          )
                        }
                      />
                    ))}
                  </FilterGroup>

                </div>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="sr-only">Prebuild catalogue</h2>
                <p
                  data-reveal="up"
                  className="text-sm text-[#5c5e66]"
                >
                  <span className="text-base font-bold text-[#2e3338]">
                    {sorted.length}
                  </span>{" "}
                  {sorted.length === 1 ? "result" : "results"}
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-[#5c5e66]">
                <span className="shrink-0">Sort by</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  className="h-10 cursor-pointer rounded-lg border border-[#d2dbe8] bg-white px-3 text-sm font-semibold text-[#2e3338] transition-colors hover:border-[#b8c4d6] focus:border-[#5865F2] focus:outline-none"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 py-1.5 pl-3 pr-2.5 text-xs font-semibold text-[#4752C4] transition-colors hover:bg-[#5865F2]/15"
                  >
                    {chip.label}
                    <CloseIcon className="h-3 w-3" />
                    <span className="sr-only">Remove filter</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#5c5e66] transition-colors hover:text-[#5865F2]"
                >
                  Clear all
                </button>
              </div>
            )}

            {sorted.length > 0 ? (
              <>
                <div className="mt-5 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {paged.map((product) => (
                    <PrebuildCard key={product.id} product={product} />
                  ))}
                </div>
                {totalPages > 1 && (
                  <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Prebuilds pagination">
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
                {products.length === 0 ? (
                  <>
                    <p className="text-sm font-semibold text-[#2e3338]">
                      No products yet.
                    </p>
                    <p className="mt-1 text-sm text-[#5c5e66]">
                      Our prebuild catalogue is being prepared. Check back soon.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-[#2e3338]">
                      No prebuilds match your filters.
                    </p>
                    <p className="mt-1 text-sm text-[#5c5e66]">
                      Try adjusting or clearing your filters.
                    </p>
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4]"
                    >
                      Clear all filters
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
