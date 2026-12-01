import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service | Generic PCs" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Terms of Service</h1>
      <p className="mt-4 text-[#5c5e66]">Use Generic PCs to purchase supported products and services. Final pricing, availability, payment, shipping, warranty, cancellation, and refund terms are shown before purchase or confirmed by support. Contact support with order references for questions.</p>
    </main>
  );
}
