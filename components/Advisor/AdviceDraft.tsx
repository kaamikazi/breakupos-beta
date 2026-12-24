interface AdviceDraftProps {
  question: string
  text: string
  failed: boolean
}

/** An answer while it is being written. Screen readers hear it once, when it is finished. */
export function AdviceDraft({ question, text, failed }: AdviceDraftProps) {
  return (
    <div aria-busy={!failed} className="rounded-lg border border-pink-500/30 bg-card p-4">
      <p className="mb-2 text-xs italic text-muted-foreground">&ldquo;{question}&rdquo;</p>
      {text ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
          {text}
          {!failed && <span aria-hidden="true" className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-pink-500 motion-safe:animate-pulse" />}
        </p>
      ) : (
        <p role="status" className="text-sm text-subtle motion-safe:animate-pulse">Reading your situation...</p>
      )}
      {failed && (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
          This answer stopped early and may not be in your history. Copy it if you want to keep it.
        </p>
      )}
    </div>
  )
}
