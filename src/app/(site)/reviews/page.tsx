import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reviews | Generic PCs" };

export default function ReviewsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Reviews</h1>
      <p className="mt-4 text-[#5c5e66]">No verified reviews are published in this storefront yet.</p>
    </main>
  );
}
