import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Warranty | Generic PCs" };

export default function WarrantyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Warranty</h1>
      <p className="mt-4 text-[#5c5e66]">Generic PCs stands behind supported hardware and workmanship. Warranty length and coverage vary by product; see each product page and order receipt. Contact support with your order reference for warranty claims.</p>
      <Link className="mt-6 inline-flex rounded-xl bg-[#5865F2] px-5 py-3 font-semibold text-white" href="/support">Start warranty claim</Link>
    </main>
  );
}
