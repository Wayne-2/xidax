"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConsent } from "@/components/ConsentProvider";

export default function CookieConsent() {
  const { ready, consent, accept, decline } = useConsent();
  const pathname = usePathname();

  if (!ready || consent !== null) return null;
  if (pathname?.startsWith("/admin")) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie preferences"
      className="fixed inset-x-0 bottom-0 z-[200] p-3 sm:p-4"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4 rounded-2xl border border-[#DCE1ED] bg-white/95 p-4 shadow-[0_18px_60px_rgba(11,18,32,0.22)] backdrop-blur sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#20212B]">
            Cookies &amp; saved drafts
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#5c5e66] sm:text-sm">
            Essential cookies keep you signed in and your cart working. With your
            permission we also save form drafts and cache pages on this device so
            you can pick up where you left off.{" "}
            <Link href="/privacy" className="font-medium text-[#5965F5] hover:underline">
              Privacy policy
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={decline}
            className="rounded-xl border border-[#DCE1ED] bg-white px-4 py-2.5 text-sm font-semibold text-[#20212B] transition-colors hover:border-[#B8C4D6]"
          >
            Decline optional
          </button>
          <button
            type="button"
            onClick={accept}
            className="rounded-xl bg-[#5965F5] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4d58e0]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
