"use client";

import { useEffect, useState } from "react";
import { resolveImageUrls, resolveImageUrl } from "@/lib/image-url";
import MonitorsBrowser from "@/components/MonitorsBrowser";
import CatalogEmptyState from "@/components/CatalogEmptyState";
import { consoleCategories, type Console } from "@/data/consoles";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://generic-pcs-api.pcmarketweb.workers.dev"
).replace(/\/+$/, "");

export default function LiveConsolesCatalogue() {
  const [items, setItems] = useState<Console[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`${API_BASE}/api/consoles`);
        if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
        const payload = (await response.json()) as { items?: { data: Record<string, unknown> }[] };
        if (!cancelled && payload.items?.length) {
          setItems(
            payload.items.map((item) => {
              const data = item.data;
              const images = Array.isArray(data.images) ? resolveImageUrls(data.images as string[]) : [];
              return {
                ...data,
                id: String(data.id ?? ""),
                images: images.length ? images : undefined,
                image: images[0] ?? (typeof data.image === "string" ? resolveImageUrl(data.image) : undefined),
              } as unknown as Console;
            })
          );
        } else if (!cancelled) {
          setItems([]);
        }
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

  if (items === null) {
    return (
      <section className="bg-[#f0f4fa] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div className="hidden h-96 animate-pulse rounded-2xl bg-[#dce3ee] lg:block" />
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-96 animate-pulse rounded-2xl bg-[#dce3ee]" />)}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) return <CatalogEmptyState category="monitor" />;

  const liveCategories = consoleCategories.filter((c) => items.some((p) => p.category === c.id));
  return <MonitorsBrowser products={items} categories={liveCategories.length ? liveCategories : consoleCategories} />;
}
