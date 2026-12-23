'use client'

import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { ChartViewport } from '@/components/Analytics/ChartViewport'
import { format, subDays, parseISO, isSameDay } from 'date-fns'
import type { Interaction } from '@/types'

interface InteractionFrequencyChartProps {
  interactions: Interaction[]
}

export function InteractionFrequencyChart({ interactions }: InteractionFrequencyChartProps) {
  const data = useMemo(() => {
    const days = Array.from({ length: 30 }, (_, i) => {
      const day = subDays(new Date(), 29 - i)
      return {
        date: format(day, 'MMM d'),
        count: interactions.filter(int => {
          try {
            return isSameDay(parseISO(int.date), day)
          } catch {
            return false
          }
        }).length,
      }
    })
    return days
  }, [interactions])

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Interaction Frequency (Last 30 Days)</h3>
      <ChartViewport height={200}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval={4}
            />
            <YAxis
              tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{ backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--popover-foreground)' }}
              labelStyle={{ color: 'var(--popover-foreground)', fontSize: 12 }}
              cursor={{ fill: 'var(--border)' }}
            />
            <Bar dataKey="count" fill="#00e5ff" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartViewport>
    </div>
  )
}
