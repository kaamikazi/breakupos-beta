'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import type { DoNotTextSituation } from './DoNotTextDialog'

// The dialog primitives are heavy and this lives in the navbar, so load them on demand.
const DoNotTextDialog = dynamic(
  () => import('./DoNotTextDialog').then(m => m.DoNotTextDialog),
  { ssr: false }
)

export function preloadDoNotText() {
  void import('./DoNotTextDialog')
}

export function LazyDoNotTextDialog({ open, onOpenChange, situation }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  situation?: DoNotTextSituation
}) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  return mounted ? <DoNotTextDialog open={open} onOpenChange={onOpenChange} situation={situation} /> : null
}
