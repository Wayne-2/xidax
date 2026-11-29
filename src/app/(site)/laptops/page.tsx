import type { Metadata } from "next";
import Link from "next/link";
import LiveLaptopCatalogue from "@/components/LiveLaptopCatalogue";
import RevealObserver from "@/components/RevealObserver";
import { ArrowIcon } from "@/components/BuildIcons";

export const metadata: Metadata = {
  title: "Laptops | generic pcs",
};

export default function LaptopsPage() {
  return (
    <main className="relative flex-1">
      <LiveLaptopCatalogue />

      <section className="bg-[#eaf0f8]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div
            data-reveal="up"
            className="flex flex-col gap-6 rounded-2xl border border-[#d2dbe8] bg-[#f8fafe] shadow-card p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="max-w-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5865F2]">
                Need more power?
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#2e3338] sm:text-3xl">
                Build a desktop that never moves.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5c5e66]">
                Start from a ready-to-ship prebuild, or pick every component
                yourself.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/custom-builds"
                className="shimmer inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4]"
              >
                Build your PC
                <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/prebuilds"
                className="shimmer inline-flex h-11 items-center justify-center rounded-lg border border-[#d2dbe8] bg-[#f8fafe] px-5 text-sm font-medium text-[#5c5e66] transition-colors hover:border-[#b8c4d6] hover:text-[#2e3338]"
              >
                Shop prebuilds
              </Link>
            </div>
          </div>
        </div>
      </section>

      <RevealObserver />
    </main>
  );
}
