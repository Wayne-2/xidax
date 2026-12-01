import type { Metadata } from "next";

export const metadata: Metadata = { title: "About Us | Generic PCs" };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">About Generic PCs</h1>
      <p className="mt-4 text-[#5c5e66]">Generic PCs sells prebuilt systems, custom builds, monitors, and support for gaming and productivity hardware.</p>
    </main>
  );
}
