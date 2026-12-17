"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { StarRating, StarRatingInput } from "@/components/StarRating";
import {
  createAdminReview,
  deleteAdminReview,
  fetchAdminProducts,
  fetchAdminReviews,
  fetchCatalog,
  type AdminReview,
  type AdminReviewKind,
} from "@/lib/admin-api";

const KIND_OPTIONS: { id: AdminReviewKind; label: string; noun: string }[] = [
  { id: "prebuilds", label: "Prebuilds", noun: "Prebuild" },
  { id: "laptops", label: "Laptops", noun: "Laptop" },
  { id: "consoles", label: "Monitors", noun: "Monitor" },
];

type ProductOption = { id: string; name: string };

function kindLabel(kind: AdminReviewKind) {
  return KIND_OPTIONS.find((option) => option.id === kind)?.noun ?? "Product";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function AdminReviews() {
  const toast = useToast();
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Record<AdminReviewKind, ProductOption[]>>({
    prebuilds: [],
    laptops: [],
    consoles: [],
  });
  const [form, setForm] = useState({
    kind: "prebuilds" as AdminReviewKind,
    productId: "",
    author: "",
    rating: 5,
    title: "",
    body: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await fetchAdminReviews();
      setReviews(result.reviews);
    } catch (error) {
      toast.error(
        (error as { error?: string }).error ?? "Could not load reviews."
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadProducts = useCallback(async () => {
    try {
      const [prebuilds, laptops, consoles] = await Promise.all([
        fetchAdminProducts(),
        fetchCatalog("laptops"),
        fetchCatalog("consoles"),
      ]);

      setProducts({
        prebuilds: prebuilds.products.map((product) => ({
          id: product.id,
          name: product.name,
        })),
        laptops: laptops.items.map((item) => ({
          id: item.id,
          name: String(item.data.name ?? item.id),
        })),
        consoles: consoles.items.map((item) => ({
          id: item.id,
          name: String(item.data.name ?? item.id),
        })),
      });
    } catch {
      // The picker simply stays empty if catalog data cannot be loaded.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
      void loadProducts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadProducts]);

  const options = useMemo(() => products[form.kind] ?? [], [products, form.kind]);
  const selectedProductId = useMemo(() => {
    if (options.some((option) => option.id === form.productId)) {
      return form.productId;
    }
    return options[0]?.id ?? "";
  }, [options, form.productId]);

  function changeKind(kind: AdminReviewKind) {
    setForm((current) => ({
      ...current,
      kind,
      productId: products[kind]?.[0]?.id ?? "",
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    const product = options.find((option) => option.id === selectedProductId);
    if (!product) {
      toast.error("Choose a product for this review.");
      return;
    }
    if (!form.author.trim()) {
      toast.error("Add an author name.");
      return;
    }
    if (!form.body.trim()) {
      toast.error("Write the review text.");
      return;
    }

    setSaving(true);
    try {
      await createAdminReview({
        kind: form.kind,
        productId: product.id,
        productName: product.name,
        author: form.author.trim(),
        rating: form.rating,
        title: form.title.trim() || null,
        body: form.body.trim(),
      });
      toast.success("Review published.");
      setForm((current) => ({
        ...current,
        author: "",
        rating: 5,
        title: "",
        body: "",
      }));
      await load();
    } catch (error) {
      toast.error(
        (error as { error?: string }).error ?? "Could not save review."
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(review: AdminReview) {
    if (!window.confirm(`Delete the review by ${review.author}?`)) return;
    try {
      await deleteAdminReview(review.id);
      toast.success("Review deleted.");
      await load();
    } catch (error) {
      toast.error(
        (error as { error?: string }).error ?? "Could not delete review."
      );
    }
  }

  return (
    <section className="rounded-2xl border border-[#dce3ee] bg-white p-5 shadow-card sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-[#2e3338]">Product reviews</h2>
          <p className="mt-1 text-sm text-[#5c5e66]">
            Publish reviews that appear on the matching product page. Customer
            submissions are collected separately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-10 shrink-0 rounded-xl border border-[#d2dbe8] px-4 text-sm font-semibold text-[#5c5e66]"
        >
          Refresh
        </button>
      </div>

      <form
        onSubmit={submit}
        className="mt-6 rounded-2xl border border-[#dce3ee] bg-[#f8fafe] p-4"
      >
        <h3 className="text-sm font-bold text-[#2e3338]">Add a review</h3>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#80848e]">
              Product type
            </span>
            <select
              value={form.kind}
              onChange={(event) => changeKind(event.target.value as AdminReviewKind)}
              className="h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm"
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#80848e]">
              Product
            </span>
            <select
              value={selectedProductId}
              onChange={(event) =>
                setForm((current) => ({ ...current, productId: event.target.value }))
              }
              disabled={options.length === 0}
              className="h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm disabled:opacity-60"
            >
              {options.length === 0 ? (
                <option value="">No products found</option>
              ) : (
                options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#80848e]">
              Author
            </span>
            <input
              value={form.author}
              onChange={(event) =>
                setForm((current) => ({ ...current, author: event.target.value }))
              }
              maxLength={80}
              placeholder="e.g. Alex M."
              className="h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm"
            />
          </label>

          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#80848e]">
              Rating
            </span>
            <div className="flex h-10 items-center">
              <StarRatingInput
                value={form.rating}
                onChange={(rating) =>
                  setForm((current) => ({ ...current, rating }))
                }
                size={22}
              />
            </div>
          </div>
        </div>

        <input
          value={form.title}
          onChange={(event) =>
            setForm((current) => ({ ...current, title: event.target.value }))
          }
          maxLength={120}
          placeholder="Review title (optional)"
          className="mt-3 h-10 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 text-sm"
        />

        <textarea
          value={form.body}
          onChange={(event) =>
            setForm((current) => ({ ...current, body: event.target.value }))
          }
          rows={4}
          maxLength={2000}
          placeholder="Write the review shown on the product page…"
          className="mt-3 w-full rounded-xl border border-[#d2dbe8] bg-white px-3 py-2.5 text-sm"
        />

        <button
          type="submit"
          disabled={saving || options.length === 0}
          className="mt-3 h-10 w-full rounded-xl bg-[#5865F2] px-4 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto"
        >
          {saving ? "Publishing…" : "Publish review"}
        </button>
      </form>

      {loading ? (
        <p className="mt-6 text-sm text-[#80848e]">Loading…</p>
      ) : reviews.length === 0 ? (
        <p className="mt-6 text-sm text-[#80848e]">No reviews published yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-xl border border-[#dce3ee] bg-[#f8fafe] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5865F2]">
                    {kindLabel(review.kind)}
                  </p>
                  <p className="truncate font-semibold text-[#2e3338]">
                    {review.productName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(review)}
                  className="h-9 shrink-0 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600"
                >
                  Delete
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StarRating value={review.rating} />
                <span className="text-sm font-semibold text-[#2e3338]">
                  {review.author}
                </span>
                <span className="text-xs text-[#80848e]">
                  {formatDate(review.createdAt)}
                </span>
              </div>

              {review.title && (
                <p className="mt-2 font-semibold text-[#2e3338]">{review.title}</p>
              )}
              <p className="mt-1 text-sm leading-relaxed text-[#5c5e66]">
                {review.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
