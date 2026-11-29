type CatalogSkeletonProps = {
  cards?: number;
  className?: string;
  gridClassName?: string;
};

function Block({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-[#dce3ee] ${className}`} />;
}

export function CatalogCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
      <div className="aspect-[16/10] animate-pulse bg-[#dce3ee]" />
      <div className="space-y-3 p-5">
        <Block className="h-3 w-24 rounded-full" />
        <Block className="h-6 w-3/4" />
        <Block className="h-4 w-full" />
        <Block className="h-4 w-5/6" />
        <div className="grid grid-cols-2 gap-2 pt-2">
          <Block className="h-10" />
          <Block className="h-10" />
          <Block className="h-10" />
          <Block className="h-10" />
        </div>
        <div className="flex items-center justify-between pt-3">
          <Block className="h-8 w-28" />
          <Block className="h-11 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function CatalogSkeleton({
  cards = 4,
  className = "",
  gridClassName = "lg:grid-cols-2",
}: CatalogSkeletonProps) {
  return (
    <section className={`bg-[#f0f4fa] py-10 sm:py-14 ${className}`} aria-busy="true" aria-label="Loading products">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={`grid gap-6 ${gridClassName}`}>
          {Array.from({ length: cards }).map((_, i) => (
            <CatalogCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
