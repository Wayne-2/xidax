"use client";

import Link from "next/link";
import ExpandableContent from "@/components/ExpandableContent";
import ProductImageGrid from "@/components/ProductImageGrid";
import SpecList from "@/components/SpecList";
import { useCart } from "@/components/CartProvider";
import { useRegion } from "@/components/RegionProvider";
import { cartItemFromCustomBuildRequest } from "@/data/cart";
import type { CustomBuildRequest } from "@/lib/api";

export default function CustomBuildQuoteCard({ request }: { request: CustomBuildRequest }) {
  const { formatMoney } = useRegion();
  const { items, add } = useCart();
  const item = cartItemFromCustomBuildRequest(request);
  const inCart = items.some((entry) => entry.id === item.id);
  const price = Number(request.quote_amount ?? 0);
  const href = `/custom-builds#${request.id}`;
  const name = item.name;
  const quoteItems = request.quote_items ?? [];
  const specs = quoteItems
    .map((quoteItem) => `${quoteItem.name}${quoteItem.spec ? `: ${quoteItem.spec}` : ""}${quoteItem.note ? ` — ${quoteItem.note}` : ""}`)
    .filter(Boolean);

  return (
    <article id={request.id} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card transition-colors hover:border-[#5865F2]/60 hover:shadow-card-hover">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#dce3ee]">
        <ProductImageGrid images={[]} alt={name} interactive={false} />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <span className="inline-flex w-fit rounded-full bg-[#5865F2]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5865F2]">
          Custom quote
        </span>

        <ExpandableContent collapsedHeight={150} label="details">
          <div className="space-y-3">
            <Link href={href} className="block text-base font-semibold leading-snug text-[#2e3338] transition-colors hover:text-[#5865F2]">
              {name}
            </Link>
            {request.quote_message ? <p className="text-sm leading-relaxed text-[#5c5e66]">{request.quote_message}</p> : null}
            <SpecList items={specs.length ? specs : [`Custom build request #${request.id.slice(0, 8)}`, `Requested budget: ${request.budget || "Not specified"}`]} className="pt-1" />
          </div>
        </ExpandableContent>

        <div className="mt-auto pt-1">
          <span className="text-xl font-bold text-[#5865F2]">{formatMoney(price)}</span>
          <p className="mt-1 text-xs font-semibold text-[#15803D]">Admin quote</p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-pressed={inCart}
            disabled={price <= 0}
            onClick={() => add({ ...item, quantity: 1 })}
            className={`inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              inCart
                ? "border border-[#5865F2]/30 bg-[#5865F2]/10 text-[#4752C4] hover:bg-[#5865F2]/15"
                : "bg-[#5865F2] text-white hover:bg-[#4752C4]"
            }`}
          >
            {inCart ? "In cart" : "Add to Cart"}
          </button>

          <Link href={href} className="inline-flex h-11 items-center justify-center rounded-lg border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/40 hover:text-[#2e3338]">
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
