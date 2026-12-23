'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'

// The "New situation" form pulls in the dialog and select primitives (~60 kB gzipped).
// It's only needed after a click, so it's kept out of the dashboard bundle and fetched
// on hover/focus of the button that opens it, which usually finishes before the click.
const SituationForm = dynamic(
  () => import('@/components/Situation/SituationForm').then(m => m.SituationForm),
  { ssr: false }
)

export function preloadSituationForm() {
  void import('@/components/Situation/SituationForm')
}

export function LazySituationForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Mount on first open, then stay mounted so the close animation still plays.
  // (Adjusting state during render is React's recommended alternative to an effect here.)
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  return mounted ? <SituationForm open={open} onClose={onClose} /> : null
}
