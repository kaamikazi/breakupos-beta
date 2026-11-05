'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { Monitor, Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] as const

type ThemeValue = (typeof OPTIONS)[number]['value']

// The stored theme is only known in the browser; render a neutral placeholder
// on the server and during hydration to avoid a mismatch.
const subscribe = () => () => {}
function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

/** Applies the theme with a short crossfade where the View Transitions API exists. */
function useApplyTheme() {
  const { setTheme } = useTheme()
  return (next: ThemeValue) => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const resolved = next === 'system' ? (prefersDark ? 'dark' : 'light') : next
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const swap = () => {
      // Flip the class synchronously so the transition snapshot is correct,
      // then let next-themes persist the choice.
      document.documentElement.classList.toggle('dark', resolved === 'dark')
      document.documentElement.classList.toggle('light', resolved === 'light')
      setTheme(next)
    }
    if (!reduceMotion && 'startViewTransition' in document) {
      document.startViewTransition(swap)
    } else {
      swap()
    }
  }
}

/** Compact icon button that cycles Light → Dark → System. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme } = useTheme()
  const mounted = useMounted()
  const applyTheme = useApplyTheme()

  // Until hydrated, render as "System" so server and client markup match.
  const index = mounted ? Math.max(0, OPTIONS.findIndex(o => o.value === theme)) : 2
  const current = OPTIONS[index]
  const next = OPTIONS[(index + 1) % OPTIONS.length]
  const Icon = current.Icon

  return (
    <button
      type="button"
      onClick={() => applyTheme(next.value)}
      title={`Theme: ${current.label} (switch to ${next.label.toLowerCase()})`}
      aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
      className={cn('inline-flex size-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-muted/50 hover:text-foreground', className)}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
}

/** Labelled three-way picker, for menus and settings pages. */
export function ThemeSegmented() {
  const { theme } = useTheme()
  const mounted = useMounted()
  const applyTheme = useApplyTheme()
  const active = mounted ? (theme ?? 'system') : null

  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/40 p-1">
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = active === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => applyTheme(value)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
              selected ? 'bg-card text-foreground shadow-sm' : 'text-subtle hover:text-foreground'
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {label}
          </button>
        )
      })}
    </div>
  )
}
