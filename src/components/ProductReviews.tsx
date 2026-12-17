"use client";

import { useEffect, useMemo, useState } from "react";
import { StarRating, StarRatingInput } from "@/components/StarRating";
import {
  fetchProductReviews,
  type ProductReview,
  type ReviewKind,
} from "@/lib/reviews";

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function formatReviewDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ProductReviews({
  kind,
  productId,
  productName,
}: {
  kind: ReviewKind;
  productId: string;
  productName: string;
}) {
  const [data, setData] = useState<{
    key: string;
    reviews: ProductReview[];
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ author: "", rating: 5, body: "" });

  const key = `${kind}:${productId}`;
  const loading = data?.key !== key;
  const reviews = useMemo(
    () => (data?.key === key ? data.reviews : []),
    [data, key]
  );

  useEffect(() => {
    let cancelled = false;

    fetchProductReviews(kind, productId)
      .then((list) => {
        if (!cancelled) setData({ key, reviews: list });
      })
      .catch(() => {
        if (!cancelled) setData({ key, reviews: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [kind, productId, key]);

  const average = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  }, [reviews]);

  function submit(event: React.FormEvent) {
    event.preventDefault();

    if (!form.author.trim()) {
      setError("Please add your name.");
      return;
    }
    if (!form.body.trim()) {
      setError("Please write your review.");
      return;
    }

    setError("");
    setShowForm(false);
    setSaved(true);
    setForm({ author: "", rating: 5, body: "" });
  }

  return (
    <section
      aria-labelledby="product-reviews-heading"
      className="mt-10 border-t border-[#dce3ee] pt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="product-reviews-heading"
            className="text-2xl font-extrabold tracking-tight text-[#2e3338]"
          >
            Reviews
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#5c5e66]">
            {reviews.length > 0 ? (
              <>
                <StarRating value={average} />
                <span className="font-semibold text-[#2e3338]">
                  {average.toFixed(1)}
                </span>
                <span>
                  · {reviews.length} review{reviews.length === 1 ? "" : "s"}
                </span>
              </>
            ) : (
              <span>No reviews yet for the {productName}.</span>
            )}
          </div>
        </div>

        {!saved && (
          <button
            type="button"
            onClick={() => {
              setShowForm((current) => !current);
              setError("");
            }}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#d2dbe8] bg-white px-4 text-sm font-semibold text-[#2e3338] transition-colors hover:border-[#5865F2]/50 hover:text-[#5865F2]"
          >
            {showForm ? "Close" : "Write a review"}
          </button>
        )}
      </div>

      {saved && (
        <div
          role="status"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-50 p-4"
        >
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none">
              <path
                d="m5 12 4.5 4.5L19 7"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-emerald-800">
              Your review has been saved.
            </p>
            <p className="mt-0.5 text-sm text-emerald-700">
              Thanks for sharing your experience. It will appear here once it is
              reviewed.
            </p>
            <button
              type="button"
              onClick={() => {
                setSaved(false);
                setShowForm(true);
              }}
              className="mt-2 text-xs font-semibold text-emerald-800 underline"
            >
              Write another review
            </button>
          </div>
        </div>
      )}

      {showForm && !saved && (
        <form
          onSubmit={submit}
          className="mt-5 rounded-2xl border border-[#dce3ee] bg-[#f8fafe] p-4 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-[#2e3338]">
                Your name
              </span>
              <input
                value={form.author}
                onChange={(event) =>
                  setForm((current) => ({ ...current, author: event.target.value }))
                }
                maxLength={80}
                placeholder="e.g. Alex M."
                className="h-11 w-full rounded-xl border border-[#d2dbe8] bg-white px-3.5 text-sm text-[#2e3338] outline-none transition-colors placeholder:text-[#80848e] focus:border-[#5865F2]"
              />
            </label>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-[#2e3338]">
                Your rating
              </span>
              <div className="flex h-11 items-center">
                <StarRatingInput
                  value={form.rating}
                  onChange={(rating) =>
                    setForm((current) => ({ ...current, rating }))
                  }
                />
              </div>
            </div>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-medium text-[#2e3338]">
              Your review
            </span>
            <textarea
              value={form.body}
              onChange={(event) =>
                setForm((current) => ({ ...current, body: event.target.value }))
              }
              rows={4}
              maxLength={2000}
              placeholder={`What did you like about the ${productName}?`}
              className="w-full rounded-xl border border-[#d2dbe8] bg-white px-3.5 py-3 text-sm text-[#2e3338] outline-none transition-colors placeholder:text-[#80848e] focus:border-[#5865F2]"
            />
          </label>

          {error && <p className="mt-2 text-sm text-[#B91C1C]">{error}</p>}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4] sm:w-auto"
            >
              Submit review
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setError("");
              }}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[#d2dbe8] bg-white px-5 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/50 sm:w-auto"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {[0, 1].map((key) => (
            <div
              key={key}
              className="h-36 animate-pulse rounded-2xl border border-[#dce3ee] bg-white"
            />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#d2dbe8] bg-white p-6 text-center">
          <p className="text-sm text-[#5c5e66]">
            No published reviews yet. Be the first to share your experience.
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="rounded-2xl border border-[#dce3ee] bg-white p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5865F2]/10 text-sm font-bold text-[#4752C4]">
                    {initial(review.author)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#2e3338]">
                      {review.author}
                    </p>
                    <p className="text-xs text-[#80848e]">
                      {formatReviewDate(review.createdAt)}
                    </p>
                  </div>
                </div>
                <StarRating value={review.rating} />
              </div>
              {review.title && (
                <p className="mt-3 font-semibold text-[#2e3338]">{review.title}</p>
              )}
              <p className="mt-1.5 text-sm leading-relaxed text-[#5c5e66]">
                {review.body}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
