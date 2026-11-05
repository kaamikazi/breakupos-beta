import { calculateCompatibilityBreakdown } from '@/lib/compatibility'
import type { Interaction, Situation } from '@/types'

interface CompatibilityBreakdownProps {
  situation: Situation
  interactions: Interaction[]
}

const LABELS = [
  ['greenFlags', 'Green flags'],
  ['redFlags', 'Red flags'],
  ['emotionalInvestment', 'Investment'],
  ['sentimentTrend', 'Sentiment trend'],
  ['responseConsistency', 'Consistency'],
  ['emotionalImbalance', 'Imbalance'],
  ['ghostingDuration', 'Ghosting'],
  ['conflictRecovery', 'Conflict repair'],
  ['recency', 'Recency'],
  ['stage', 'Stage'],
] as const

export function CompatibilityBreakdown({ situation, interactions }: CompatibilityBreakdownProps) {
  const breakdown = calculateCompatibilityBreakdown(situation, interactions)

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Score Breakdown</h3>
          <p className="text-xs text-muted-foreground">Base score is 50, then adjusted by behavior and signal quality.</p>
        </div>
        <div className="text-2xl font-bold text-foreground">{breakdown.score}</div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {LABELS.map(([key, label]) => {
          const value = breakdown[key]
          return (
            <div key={key} className="flex items-center justify-between bg-background border border-border rounded-md px-3 py-2 text-sm">
              <span className="text-subtle">{label}</span>
              <span className={value >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}>
                {value > 0 ? '+' : ''}{value}
              </span>
            </div>
          )
        })}
      </div>
      {breakdown.notes.length > 0 && (
        <div className="space-y-1">
          {breakdown.notes.map(note => (
            <p key={note} className="text-xs text-subtle">- {note}</p>
          ))}
        </div>
      )}
    </div>
  )
}
