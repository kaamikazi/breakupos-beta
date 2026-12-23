'use client'

import { useEffect, useRef, useState } from 'react'

// Recharts does a lot of main-thread work per chart (selectors, text measurement,
// layout reads). Rendering every chart on load froze the analytics page for about a
// second on mid-range phones, so each chart renders when it comes near the viewport.
// The slot reserves the chart's height, so nothing shifts when it appears.
export function ChartViewport({ height, children }: { height: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px 0px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} style={{ height }}>
      {visible ? children : null}
    </div>
  )
}
