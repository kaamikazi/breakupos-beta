'use client'

import { EmotionalROIChart } from '@/components/Analytics/EmotionalROIChart'
import { StageDistribution } from '@/components/Analytics/StageDistribution'
import { VibeMeter } from '@/components/Analytics/VibeMeter'
import { RedFlagLeaderboard } from '@/components/Analytics/RedFlagLeaderboard'
import { AdvancedInsights } from '@/components/Analytics/AdvancedInsights'
import { InteractionFrequencyChart } from './InteractionFrequencyChart'
import type { Interaction, Situation } from '@/types'

interface AnalyticsChartsProps {
  situations: Situation[]
  activeSituations: Situation[]
  interactions: Interaction[]
}

export function AnalyticsCharts({ situations, activeSituations, interactions }: AnalyticsChartsProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <StageDistribution situations={situations} />
        <VibeMeter situations={situations} />
      </div>
      <EmotionalROIChart situations={activeSituations} />
      <InteractionFrequencyChart interactions={interactions} />
      <RedFlagLeaderboard situations={situations} />
      <AdvancedInsights situations={situations} interactions={interactions} />
    </div>
  )
}
