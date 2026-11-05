'use client' // Error boundaries must be Client Components

import Link from 'next/link'
import { useEffect } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 text-4xl" aria-hidden="true">😵‍💫</div>
      <h1 className="mb-2 text-xl font-semibold text-white">Something went wrong</h1>
      <p className="mb-6 text-sm leading-relaxed text-zinc-400">
        This page hit an unexpected error. Your data is safe — try again, or head back to your pipeline.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => unstable_retry()} className="bg-pink-500 text-white hover:bg-pink-600">
          Try again
        </Button>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: 'outline' }), 'border-zinc-700 text-zinc-300 hover:bg-zinc-800')}>
          Go to Pipeline
        </Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-zinc-600">Error reference: {error.digest}</p>}
    </div>
  )
}
