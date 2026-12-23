'use client'

import dynamic from 'next/dynamic'

// The charting library is the largest dependency in the app (~100 kB gzipped).
// Loading all charts through one next/dynamic boundary keeps it out of the page's
// entry bundle (and downloads it once, not once per chart): the charts are still
// server-rendered, but their code loads in parallel and hydrates on its own, so the
// rest of the page is interactive without waiting for it.
function ChartsPlaceholder() {
  return (
    <div aria-hidden="true" className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="h-72 rounded-xl border border-border bg-card animate-pulse" />
        <div className="h-72 rounded-xl border border-border bg-card animate-pulse" />
      </div>
      <div className="h-72 rounded-xl border border-border bg-card animate-pulse" />
    </div>
  )
}

export const AnalyticsCharts = dynamic(
  () => import('./AnalyticsCharts').then(m => m.AnalyticsCharts),
  { loading: ChartsPlaceholder }
)
