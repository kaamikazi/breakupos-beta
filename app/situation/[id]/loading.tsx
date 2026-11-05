import { Skeleton } from '@/components/ui/skeleton'

const block = 'bg-zinc-800/60'

export default function Loading() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8" aria-busy="true" aria-label="Loading situation">
      <div className="flex flex-col sm:flex-row gap-6 mb-8">
        <div className="flex items-start gap-4 flex-1">
          <Skeleton className={`${block} size-16 rounded-full`} />
          <div className="flex-1">
            <Skeleton className={`${block} h-8 w-48 mb-3`} />
            <Skeleton className={`${block} h-5 w-32 mb-3`} />
            <Skeleton className={`${block} h-4 w-64 max-w-full`} />
          </div>
        </div>
        <Skeleton className={`${block} size-[90px] rounded-full`} />
      </div>
      <Skeleton className={`${block} h-9 w-full max-w-lg mb-6`} />
      <div className="space-y-6">
        {[0, 1, 2].map(i => (
          <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <Skeleton className={`${block} h-4 w-32 mb-4`} />
            <Skeleton className={`${block} h-9 w-full sm:w-64`} />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
