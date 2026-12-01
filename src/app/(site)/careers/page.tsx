import type { Metadata } from "next";

export const metadata: Metadata = { title: "Careers | Generic PCs" };

export default function CareersPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Careers</h1>
      <p className="mt-4 text-[#5c5e66]">No open roles are published yet.</p>
    </main>
  );
}
