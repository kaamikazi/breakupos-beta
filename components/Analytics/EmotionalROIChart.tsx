'use client'

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts'
import { ChartViewport } from '@/components/Analytics/ChartViewport'
import type { Situation } from '@/types'

interface EmotionalROIChartProps {
  situations: Situation[]
}

export function EmotionalROIChart({ situations }: EmotionalROIChartProps) {
  const data = situations.map(s => ({
    x: s.emotional_invest,
    y: s.compatibility,
    name: s.name,
  }))

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Investment vs Compatibility</h3>
      <ChartViewport height={260}>
        <ResponsiveContainer width="100%" height={260}>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              type="number"
              dataKey="x"
              domain={[0, 11]}
              label={{ value: 'Emotional Investment', position: 'bottom', fill: 'var(--muted-foreground)', fontSize: 11 }}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="y"
              domain={[0, 100]}
              label={{ value: 'Compatibility', angle: -90, position: 'insideLeft', fill: 'var(--muted-foreground)', fontSize: 11 }}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              contentStyle={{ backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--popover-foreground)' }}
              labelStyle={{ color: 'var(--popover-foreground)' }}
              formatter={(value, name) => [value, name === 'x' ? 'Investment' : 'Compatibility']}
            />
            <Scatter data={data} fill="#ff4d6d">
              <LabelList dataKey="name" position="top" style={{ fill: 'var(--subtle)', fontSize: 10 }} />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </ChartViewport>
    </div>
  )
}
