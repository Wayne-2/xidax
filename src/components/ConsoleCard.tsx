"use client";

import Link from "next/link";
import { useRegion } from "@/components/RegionProvider";
import { useCart } from "@/components/CartProvider";
import { cartItemFromConsole } from "@/data/cart";
import { type Console, type ConsoleCategory } from "@/data/consoles";
import { isSoldOut } from "@/lib/stock";
import ConsoleArtwork from "@/components/ConsoleArtwork";
import ProductImageGrid from "@/components/ProductImageGrid";
import { CartIcon } from "@/components/ConsoleIcons";
import { CheckIcon } from "@/components/BuildIcons";
import ExpandableContent from "@/components/ExpandableContent";
import SpecList from "@/components/SpecList";

type ConsoleCardProps = {
  consoleItem: Console;
  category: ConsoleCategory;
  added: boolean;
  onToggle: (consoleItem: Console) => void;
};

export default function ConsoleCard({
  consoleItem,
  category,
  added,
  onToggle,
}: ConsoleCardProps) {
  const { formatMoney } = useRegion();
  const { items, add, remove } = useCart();
  const accent = category.accent;
  const soldOut = isSoldOut(consoleItem.stock, consoleItem.stockCount);
  const inCart = items.some((entry) => entry.productId === consoleItem.id);
  const discount = consoleItem.originalPrice
    ? Math.round((1 - consoleItem.price / consoleItem.originalPrice) * 100)
    : 0;

  function toggleCart() {
    if (soldOut) return;
    if (inCart) {
      remove(cartItemFromConsole(consoleItem, category).id);
    } else {
      add(cartItemFromConsole(consoleItem, category));
    }
  }

  return (
    <article
      data-console-card
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card transition-colors hover:border-[#5865F2]/60"
    >
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-[#dce3ee]">
        <ProductImageGrid
          images={consoleItem.images ?? []}
          alt={consoleItem.name}
          fallback={
            <ConsoleArtwork
              category={category.id}
              accent={accent}
              label={`${consoleItem.name} illustration`}
            />
          }
        />

        <div className="absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
          <span className="rounded-full border border-[#d2dbe8]/80 bg-[#f8fafe]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5c5e66] backdrop-blur">
            {category.navLabel}
          </span>
          {consoleItem.badge && (
            <span
              className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white"
              style={{ backgroundColor: consoleItem.badge === "Sale" ? "#B91C1C" : accent }}
            >
              {consoleItem.badge}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <ExpandableContent collapsedHeight={150} label="specs">
          <div className="space-y-2">
          <Link href={`/monitors/${consoleItem.id}`} className="block text-base font-semibold leading-snug text-[#2e3338] transition-colors hover:text-[#5865F2]">
              {consoleItem.name}
            </Link>
          <p className="text-sm leading-relaxed text-[#5c5e66]">
            {consoleItem.description}
          </p>

          <SpecList items={consoleItem.highlights} className="pt-1" />
          </div>

          <SpecList
            items={consoleItem.specs.map((spec) => `${spec.label}: ${spec.value}`)}
            className="pt-2"
          />
        </ExpandableContent>

        <Link
          href={`/monitors/${consoleItem.id}`}
          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#5865F2] hover:text-[#4752C4]"
        >
          View details →
        </Link>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-pressed={inCart}
            aria-label={
              soldOut
                ? `${consoleItem.name} is sold out`
                : inCart
                  ? `Remove ${consoleItem.name} from cart`
                  : `Add ${consoleItem.name} to cart`
            }
            onClick={toggleCart}
            disabled={soldOut}
            className={`inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${
              soldOut
                ? "bg-[#9aa3b2] text-white"
                : inCart
                  ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4] hover:bg-[#5865F2]/15"
                  : "bg-[#5865F2] text-white hover:bg-[#4752C4]"
            }`}
          >
            {soldOut ? "Sold out" : inCart ? "In cart" : "Add to Cart"}
          </button>

          <Link
            href={`/monitors/${consoleItem.id}`}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/40 hover:text-[#2e3338]"
          >
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
