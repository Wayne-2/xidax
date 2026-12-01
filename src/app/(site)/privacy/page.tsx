import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy | Generic PCs" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
      <p className="mt-4 text-[#5c5e66]">Generic PCs processes account, order, support, and security data to operate the store. Do not share passwords or full payment credentials in support messages. For privacy questions, contact support.</p>
    </main>
  );
}
