import type { Console, ConsoleCategory } from "@/data/consoles";
import type { Prebuild } from "@/data/prebuilds";
import type { Laptop, LaptopCategory } from "@/data/laptops";
import type { CustomBuildRequest } from "@/lib/api";

export type CartKind = "laptop" | "console" | "prebuild" | "custom";

export type CartItem = {
  id: string;
  kind: CartKind;
  productId: string;
  name: string;
  meta: string;
  category: string;
  price: number;
  quantity: number;
  href: string;
  accent: string;
  artCategory: string;
  image?: string;
  promoCode?: string | null;
  promoDiscount?: number;
  promoEnabled?: boolean;
  promoExpiresAt?: string | null;
  gpuShipSeparately?: boolean;
};

export const freeShippingThreshold = 99;
export const flatShippingRate = 19;

export function cartItemFromLaptop(
  laptop: Laptop,
  category: LaptopCategory
): CartItem {
  return {
    id: `laptop-${laptop.id}`,
    kind: "laptop",
    productId: laptop.id,
    name: laptop.name,
    meta: `${laptop.tagline} · ${laptop.specs[0]?.value ?? ""}`,
    category: category.label,
    price: laptop.price,
    quantity: 1,
    href: `/laptops#${laptop.category}`,
    accent: category.accent,
    artCategory: laptop.category,
    image: laptop.image,
    promoCode: laptop.promoCode ?? null,
    promoDiscount: laptop.promoDiscount ?? 0,
    promoEnabled: laptop.promoEnabled === true,
    promoExpiresAt: laptop.promoExpiresAt ?? null,
  };
}

export function cartItemFromConsole(
  console: Console,
  category: ConsoleCategory
): CartItem {
  return {
    id: `console-${console.id}`,
    kind: "console",
    productId: console.id,
    name: console.name,
    meta: console.specs[0]?.value ?? console.description,
    category: category.label,
    price: console.price,
    quantity: 1,
    href: `/monitors#${console.category}`,
    accent: category.accent,
    artCategory: console.category,
    image: console.images?.[0],
    promoCode: console.promoCode ?? null,
    promoDiscount: console.promoDiscount ?? 0,
    promoEnabled: console.promoEnabled === true,
    promoExpiresAt: console.promoExpiresAt ?? null,
  };
}

export function cartItemFromPrebuild(prebuild: Prebuild): CartItem {
  return {
    id: `prebuild-${prebuild.id}`,
    kind: "prebuild",
    productId: prebuild.id,
    name: prebuild.name,
    meta: prebuild.specs,
    category: prebuild.brand === "intel" ? "Intel prebuilt" : "AMD prebuilt",
    price: prebuild.price,
    quantity: 1,
    href: "/prebuilds",
    accent: prebuild.brand === "intel" ? "#0068B5" : "#C8102E",
    artCategory: prebuild.brand,
    image: prebuild.image,
    promoCode: prebuild.promoCode ?? null,
    promoDiscount: prebuild.promoDiscount ?? 0,
    promoEnabled: prebuild.promoEnabled === true,
    promoExpiresAt: prebuild.promoExpiresAt ?? null,
  };
}

export function cartItemFromCustomBuildRequest(request: CustomBuildRequest): CartItem {
  const quoteItems = request.quote_items ?? [];
  const name = `Custom Build ${request.id.slice(0, 8)}`;
  const meta = quoteItems.length
    ? quoteItems.map((item) => `${item.name}${item.spec ? `: ${item.spec}` : ""}`).join(" · ").slice(0, 500)
    : (request.quote_message || request.request_text).slice(0, 500);

  return {
    id: `custom-${request.id}`,
    kind: "custom",
    productId: request.id,
    name,
    meta,
    category: "Custom Build",
    price: Number(request.quote_amount ?? 0),
    quantity: 1,
    href: `/custom-builds#${request.id}`,
    accent: "#5865F2",
    artCategory: "custom",
    image: undefined,
    promoCode: null,
    promoDiscount: 0,
    promoEnabled: false,
    promoExpiresAt: null,
  };
}

export const cartPromoCodes: Record<string, number> = {
  PCM10: 0.1,
  PCMART15: 0.15,
  GENERICPCS15: 0.15,
  WELCOME: 0.05,
};
