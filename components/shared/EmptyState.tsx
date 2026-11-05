import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  icon?: string
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ icon = '•', title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center">
      <div className="mb-3 text-4xl" aria-hidden="true">{icon}</div>
      <h2 className="mb-2 text-lg font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mb-5 max-w-lg text-sm leading-relaxed text-subtle">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="outline" className="border-input text-soft hover:bg-muted">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
