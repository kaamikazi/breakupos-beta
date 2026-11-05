import { Skeleton } from '@/components/ui/skeleton'

const block = 'bg-zinc-800/60'

/** Generic page placeholder: title, subtitle, and a few content cards. */
export function PageSkeleton({ width = 'max-w-5xl', cards = 3 }: { width?: string; cards?: number }) {
  return (
    <div className={`${width} mx-auto px-4 py-8`} aria-busy="true" aria-label="Loading">
      <Skeleton className={`${block} h-4 w-24 mb-3`} />
      <Skeleton className={`${block} h-9 w-64 max-w-full mb-3`} />
      <Skeleton className={`${block} h-4 w-96 max-w-full mb-8`} />
      <div className="space-y-4">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <Skeleton className={`${block} h-4 w-40 mb-4`} />
            <Skeleton className={`${block} h-3 w-full mb-2`} />
            <Skeleton className={`${block} h-3 w-5/6 mb-2`} />
            <Skeleton className={`${block} h-3 w-2/3`} />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/** Pipeline board placeholder that mirrors the real column layout. */
export function PipelineSkeleton() {
  return (
    <div className="max-w-[1600px] mx-auto px-4 py-6" aria-busy="true" aria-label="Loading pipeline">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Skeleton className={`${block} h-7 w-32 mb-2`} />
          <Skeleton className={`${block} h-4 w-44`} />
        </div>
        <Skeleton className={`${block} h-8 w-36`} />
      </div>
      <div className="flex gap-4 overflow-hidden pb-4">
        {Array.from({ length: 6 }, (_, col) => (
          <div key={col} className="w-[240px] shrink-0">
            <Skeleton className={`${block} h-5 w-28 mb-3`} />
            <div className="rounded-lg bg-zinc-900/40 p-2 space-y-2 min-h-[200px]">
              {Array.from({ length: (col % 3) + 1 }, (_, card) => (
                <div key={card} className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
                  <div className="flex items-center gap-2 mb-3">
                    <Skeleton className={`${block} size-6 rounded-full`} />
                    <Skeleton className={`${block} h-4 w-24`} />
                  </div>
                  <Skeleton className={`${block} h-2 w-full`} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
