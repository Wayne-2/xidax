type CatalogSkeletonProps = {
  cards?: number;
  className?: string;
  gridClassName?: string;
};

function Block({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-[#dce3ee] ${className}`} />;
}

export function PrebuildCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
      <div className="aspect-[4/3] animate-pulse bg-[#dce3ee]" />
      <div className="space-y-3 p-5">
        <Block className="h-5 w-3/4" />
        <Block className="h-4 w-full" />
        <Block className="h-4 w-5/6" />
        <div className="flex items-baseline gap-2 pt-2">
          <Block className="h-7 w-24" />
          <Block className="h-4 w-16" />
          <Block className="h-5 w-20 rounded-full" />
        </div>
        <Block className="h-4 w-24" />
        <Block className="h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function MonitorCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
      <div className="aspect-[4/3] animate-pulse bg-[#dce3ee]" />
      <div className="space-y-3 p-5">
        <Block className="h-3 w-20 rounded-full" />
        <Block className="h-5 w-4/5" />
        <Block className="h-4 w-full" />
        <div className="flex flex-wrap gap-2 pt-1">
          <Block className="h-7 w-20 rounded-full" />
          <Block className="h-7 w-24 rounded-full" />
          <Block className="h-7 w-16 rounded-full" />
        </div>
        <div className="flex items-baseline gap-2 pt-2">
          <Block className="h-7 w-24" />
          <Block className="h-4 w-16" />
        </div>
        <Block className="h-4 w-20" />
        <div className="flex gap-2 pt-1">
          <Block className="h-11 flex-1 rounded-xl" />
          <Block className="h-11 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function LaptopCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
      <div className="aspect-[16/10] animate-pulse bg-[#dce3ee]" />
      <div className="space-y-3 p-5">
        <Block className="h-6 w-3/4" />
        <Block className="h-4 w-1/2" />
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

function SidebarSkeleton() {
  return (
    <div className="rounded-2xl border border-[#dce3ee] bg-[#eaf0f8] p-5 shadow-card">
      <div className="flex items-center justify-between">
        <Block className="h-4 w-20" />
        <Block className="h-4 w-14" />
      </div>
      <div className="mt-5 space-y-5">
        {[1, 2, 3].map((group) => (
          <div key={group} className={group > 1 ? "border-t border-[#dce3ee] pt-5" : ""}>
            <Block className="h-3 w-24 rounded-full" />
            <div className="mt-3 space-y-2.5">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="flex items-center gap-3">
                  <Block className="h-4 w-4 rounded" />
                  <Block className="h-4 flex-1" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrebuildsCatalogueSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <section className="border-t border-[#dce3ee] bg-[#f0f4fa]" aria-busy="true" aria-label="Loading products">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
          <div className="hidden lg:block"><SidebarSkeleton /></div>
          <div className="min-w-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <Block className="h-5 w-24" />
              <Block className="h-10 w-44 rounded-lg" />
            </div>
            <div className="mt-5 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: cards }).map((_, i) => <PrebuildCardSkeleton key={i} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function MonitorsCatalogueSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <section className="border-t border-[#dce3ee] bg-[#f0f4fa]" aria-busy="true" aria-label="Loading products">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <Block className="h-5 w-24" />
          <div className="flex flex-wrap gap-2">
            <Block className="h-10 w-16 rounded-full" />
            <Block className="h-10 w-24 rounded-full" />
            <Block className="h-10 w-24 rounded-full" />
            <Block className="h-10 w-44 rounded-lg sm:ml-auto" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Block className="h-8 w-24 rounded-full" />
          <Block className="h-8 w-28 rounded-full" />
          <Block className="h-8 w-24 rounded-full" />
          <Block className="h-8 w-28 rounded-full" />
        </div>
        <div className="mt-6 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: cards }).map((_, i) => <MonitorCardSkeleton key={i} />)}
        </div>
      </div>
    </section>
  );
}

export function LaptopsCatalogueSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <>
      <div className="border-y border-[#dce3ee] bg-[#f0f4fa]/90 py-3">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <Block className="h-8 w-20 rounded-full" />
          <Block className="h-8 w-24 rounded-full" />
          <Block className="h-8 w-24 rounded-full" />
          <div className="ml-auto"><Block className="h-8 w-28 rounded-full" /></div>
        </div>
      </div>
      <section className="border-b border-[#dce3ee] py-10 sm:py-14" aria-hidden="true">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl border border-[#dce3ee] bg-[#eaf0f8] shadow-card">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_440px]">
              <div className="aspect-[16/10] animate-pulse bg-[#dce3ee] lg:min-h-[26rem]" />
              <div className="space-y-4 p-6 sm:p-8">
                <Block className="h-3 w-28 rounded-full" />
                <Block className="h-10 w-3/4" />
                <Block className="h-4 w-1/2" />
                <Block className="h-4 w-full" />
                <Block className="h-4 w-5/6" />
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Block className="h-14" /><Block className="h-14" /><Block className="h-14" /><Block className="h-14" />
                </div>
                <div className="flex items-end justify-between pt-6">
                  <Block className="h-10 w-32" />
                  <Block className="h-12 w-36 rounded-lg" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="border-t border-[#dce3ee] bg-[#f0f4fa]" aria-busy="true" aria-label="Loading products">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
          <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
            <div className="hidden lg:block"><SidebarSkeleton /></div>
            <div className="min-w-0">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <Block className="h-5 w-24" />
                <Block className="h-10 w-44 rounded-lg" />
              </div>
              <div className="mt-5 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: cards }).map((_, i) => <LaptopCardSkeleton key={i} />)}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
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
            <PrebuildCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
