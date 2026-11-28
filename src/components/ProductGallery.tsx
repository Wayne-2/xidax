"use client";

import { useState } from "react";
import ImageLightbox from "@/components/ImageLightbox";

export default function ProductGallery({
  images,
  name,
  accent = "#5865F2",
}: {
  images: string[];
  name: string;
  accent?: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const selected = images.length === 0 ? 0 : Math.min(selectedIndex, images.length - 1);

  if (images.length === 0) {
    return (
      <div
        className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-[#dce3ee]"
        style={{ background: `linear-gradient(135deg, ${accent}12, #dce3ee)` }}
      >
        <span className="text-sm text-[#80848e]">No images available</span>
      </div>
    );
  }

  const active = images[selected] ?? images[0];

  return (
    <>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setOpenIndex(selected)}
          aria-label={`Preview ${name}`}
          className="group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#f8fafe] p-4 sm:p-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active}
            alt={name}
            className="max-h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
            loading="eager"
          />
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-[#d2dbe8] bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#5c5e66] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 sm:opacity-100">
            Click to expand
          </span>
        </button>

        {images.length > 1 && (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {images.map((src, index) => {
              const isActive = index === selected;
              return (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-label={`View ${name} image ${index + 1}`}
                  aria-current={isActive}
                  className={`relative aspect-square overflow-hidden rounded-xl border bg-[#f8fafe] p-1.5 transition-all ${
                    isActive
                      ? "border-[#5865F2] ring-2 ring-[#5865F2]/20"
                      : "border-[#dce3ee] hover:border-[#5865F2]/50"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt=""
                    className="h-full w-full object-contain"
                    loading="lazy"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {openIndex !== null && (
        <ImageLightbox
          images={images}
          alt={name}
          initialIndex={openIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </>
  );
}
