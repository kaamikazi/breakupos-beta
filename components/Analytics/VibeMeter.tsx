'use client'

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { ChartViewport } from '@/components/Analytics/ChartViewport'
import { VIBE_COLORS } from '@/types'
import type { Situation, Vibe } from '@/types'

interface VibeMeterProps {
  situations: Situation[]
}

const VIBES: Vibe[] = ['hot', 'warm', 'cold', 'dead']
const VIBE_LABELS: Record<Vibe, string> = {
  hot: 'Hot',
  warm: 'Warm',
  cold: 'Cold',
  dead: 'Dead',
}

export function VibeMeter({ situations }: VibeMeterProps) {
  const data = VIBES.map(v => ({
    name: VIBE_LABELS[v],
    value: situations.filter(s => s.vibe === v).length,
    color: VIBE_COLORS[v],
  })).filter(d => d.value > 0)

  if (data.length === 0) {
    return (
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Vibe Breakdown</h3>
        <p className="text-sm text-muted-foreground text-center py-10">No data yet.</p>
      </div>
    )
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Vibe Breakdown</h3>
      <ChartViewport height={260}>
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={3}
              dataKey="value"
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--popover-foreground)' }}
              labelStyle={{ color: 'var(--popover-foreground)' }}
            />
            <Legend
              formatter={(value) => <span style={{ color: 'var(--subtle)', fontSize: 12 }}>{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </ChartViewport>
    </div>
  )
}
