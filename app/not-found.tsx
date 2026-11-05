import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 text-4xl" aria-hidden="true">👻</div>
      <h1 className="mb-2 text-xl font-semibold text-foreground">This page ghosted you</h1>
      <p className="mb-6 text-sm leading-relaxed text-subtle">
        We couldn&apos;t find what you were looking for. It may have been deleted, archived, or the link is wrong.
      </p>
      <Link href="/dashboard" className={cn(buttonVariants(), 'bg-pink-500 text-white hover:bg-pink-600')}>
        Back to Pipeline
      </Link>
    </div>
  )
}
