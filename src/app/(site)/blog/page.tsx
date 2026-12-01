import type { Metadata } from "next";

export const metadata: Metadata = { title: "Blog | Generic PCs" };

export default function BlogPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold">Blog</h1>
      <p className="mt-4 text-[#5c5e66]">No blog posts are published yet.</p>
    </main>
  );
}
