import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Shipping & Returns | Generic PCs" };

export default function ShippingReturnsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Shipping &amp; Returns</h1>
      <p className="mt-4 text-[#5c5e66]">Shipping, delivery, cancellation, and return handling depend on order status and product. Checkout shows shipping costs before payment. Contact support with your order reference for shipping or return requests.</p>
      <Link className="mt-6 inline-flex rounded-xl bg-[#5865F2] px-5 py-3 font-semibold text-white" href="/support">Contact support</Link>
    </main>
  );
}
