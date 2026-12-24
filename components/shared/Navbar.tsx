'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { Bell, ChevronDown, Download, Eye, EyeOff, LogOut, Menu, MessageCircleOff, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LazyDoNotTextDialog, preloadDoNotText } from '@/components/Recovery/LazyDoNotTextDialog'
import { isPauseRunning, onPauseFinished, startPause, subscribePause } from '@/lib/do-not-text'
import { canInstall, promptInstall, subscribeInstall } from '@/lib/install-prompt'
import { ThemeSegmented, ThemeToggle } from '@/components/shared/ThemeToggle'
import type { Profile } from '@/types'

interface NavbarProps {
  profile: Profile | null
  unreadCount?: number
}

type NavLink = { href: string; label: string }

// Always visible on desktop: the places people go most.
const PRIMARY_LINKS: NavLink[] = [
  { href: '/dashboard', label: 'Pipeline' },
  { href: '/discover', label: 'Discover' },
  { href: '/matches', label: 'Matches' },
  { href: '/recovery', label: 'Recovery' },
  { href: '/advisor', label: 'AI Advisor' },
]

// Tucked under "More" on desktop.
const SECONDARY_LINKS: NavLink[] = [
  { href: '/analyzer', label: 'Analyzer' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/dating/profile', label: 'Dating Profile' },
  { href: '/safety', label: 'Safety' },
  { href: '/privacy', label: 'Privacy' },
]

// Grouped for the mobile menu so a long list stays scannable.
const MOBILE_GROUPS: { title: string; links: NavLink[] }[] = [
  {
    title: 'Track',
    links: [
      { href: '/dashboard', label: 'Pipeline' },
      { href: '/recovery', label: 'Recovery' },
      { href: '/analytics', label: 'Analytics' },
    ],
  },
  {
    title: 'AI tools',
    links: [
      { href: '/advisor', label: 'AI Advisor' },
      { href: '/analyzer', label: 'Analyzer' },
    ],
  },
  {
    title: 'Dating',
    links: [
      { href: '/discover', label: 'Discover' },
      { href: '/matches', label: 'Matches' },
      { href: '/dating/profile', label: 'Dating Profile' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/notifications', label: 'Notifications' },
      { href: '/safety', label: 'Safety' },
      { href: '/privacy', label: 'Privacy' },
    ],
  },
]

const betaFeedbackUrl = process.env.NEXT_PUBLIC_BETA_FEEDBACK_URL

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function linkClass(active: boolean) {
  return `px-3 py-1.5 rounded-md text-sm whitespace-nowrap transition-colors ${
    active ? 'bg-muted text-foreground' : 'text-subtle hover:text-foreground hover:bg-muted/50'
  }`
}

export function Navbar({ profile, unreadCount = 0 }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [doNotTextOpen, setDoNotTextOpen] = useState(false)
  const pauseRunning = useSyncExternalStore(subscribePause, isPauseRunning, () => false)
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false)
  const moreRef = useRef<HTMLDivElement>(null)
  const [panicHidden, setPanicHidden] = useState(() =>
    typeof window !== 'undefined' && localStorage.getItem('breakupos-panic-hide') === 'true'
  )

  useEffect(() => {
    document.documentElement.classList.toggle('panic-hide', panicHidden)
  }, [panicHidden])

  // Close menus whenever the route changes. Adjusting state during render is
  // the recommended way to react to a changed value without an extra effect pass.
  const [lastPathname, setLastPathname] = useState(pathname)
  if (pathname !== lastPathname) {
    setLastPathname(pathname)
    setMobileOpen(false)
    setMoreOpen(false)
  }

  // Escape closes menus; clicking outside closes "More".
  useEffect(() => {
    if (!mobileOpen && !moreOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false)
        setMoreOpen(false)
      }
    }
    const onClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [mobileOpen, moreOpen])

  // Prevent the page behind the mobile menu from scrolling.
  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [mobileOpen])

  // If the Do Not Text screen was closed, say when the 20 minutes are up.
  useEffect(() => {
    if (doNotTextOpen) return
    return onPauseFinished(() => {
      toast.success('20 minutes are up', {
        description: 'You waited it out. How does it feel now?',
        duration: Infinity, // the phone may be face down; keep it until it is seen
      })
    })
  }, [doNotTextOpen])

  const openDoNotText = () => {
    if (!isPauseRunning()) startPause()
    setMobileOpen(false)
    setDoNotTextOpen(true)
  }

  const togglePanic = () => {
    const next = !panicHidden
    setPanicHidden(next)
    localStorage.setItem('breakupos-panic-hide', String(next))
    document.documentElement.classList.toggle('panic-hide', next)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    // Don't leave this account's drafts or reminders on a device someone else may use next.
    await import('@/lib/device-data').then(m => m.clearDeviceData()).catch(() => undefined)
    // Loaded on demand: the Supabase browser client is ~60 kB gzipped and sign-out is
    // the only thing the navbar needs it for, so it shouldn't ship with every page.
    const { createClient } = await import('@/lib/supabase')
    await createClient().auth.signOut()
    router.push('/')
    router.refresh()
  }

  const secondaryActive = SECONDARY_LINKS.some(link => isActive(pathname, link.href))
  const unreadLabel = unreadCount > 9 ? '9+' : String(unreadCount)

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 border-b border-border">
      {/* Blur lives on its own layer: backdrop-filter on <nav> itself would become the
          containing block for the fixed mobile menu and collapse it to the bar's height. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-background/90 backdrop-blur-sm" />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-pink-500 focus:px-3 focus:py-1.5 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <Link href={profile ? '/dashboard' : '/'} className="font-bold text-foreground text-lg tracking-tight shrink-0">
          Breakup<span className="text-pink-500">OS</span>
        </Link>

        {profile && (
          <div className="hidden lg:flex items-center gap-1">
            {PRIMARY_LINKS.map(link => {
              const active = isActive(pathname, link.href)
              return (
                <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
                  {link.label}
                </Link>
              )
            })}
            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen(v => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="true"
                className={`${linkClass(secondaryActive)} inline-flex items-center gap-1`}
              >
                More
                <ChevronDown className={`size-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {moreOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-border bg-background p-1 shadow-xl animate-in fade-in-0 zoom-in-95 duration-100">
                  {SECONDARY_LINKS.map(link => {
                    const active = isActive(pathname, link.href)
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={active ? 'page' : undefined}
                        className={`block ${linkClass(active)}`}
                      >
                        {link.label}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          {betaFeedbackUrl && (
            <a
              href={betaFeedbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline text-xs font-medium text-subtle transition-colors hover:text-foreground"
            >
              Feedback
            </a>
          )}
          {profile ? (
            <>
              {profile.plan === 'free' && (
                <Link
                  href="/pricing"
                  className={cn(buttonVariants({ size: 'sm' }), 'hidden sm:inline-flex bg-pink-500 hover:bg-pink-600 text-white text-xs h-7')}
                >
                  Upgrade
                </Link>
              )}
              {profile.plan === 'pro' && (
                <span className="hidden sm:inline text-xs text-cyan-600 dark:text-cyan-400 font-medium">PRO</span>
              )}
              <button
                type="button"
                onClick={openDoNotText}
                onPointerEnter={preloadDoNotText}
                onFocus={preloadDoNotText}
                title="Do Not Text: 20-minute pause"
                aria-label={pauseRunning ? 'Do Not Text, timer running' : 'Do Not Text'}
                className={`relative inline-flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted/50 ${
                  pauseRunning ? 'text-pink-600 dark:text-pink-400' : 'text-subtle hover:text-foreground'
                }`}
              >
                <MessageCircleOff className="size-4" aria-hidden="true" />
                {pauseRunning && <span className="absolute right-0.5 top-0.5 size-2 rounded-full bg-pink-500 motion-safe:animate-pulse" aria-hidden="true" />}
              </button>
              <Link
                href="/notifications"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                aria-current={isActive(pathname, '/notifications') ? 'page' : undefined}
                className={`relative inline-flex size-8 items-center justify-center rounded-md transition-colors ${
                  isActive(pathname, '/notifications') ? 'bg-muted text-foreground' : 'text-subtle hover:bg-muted/50 hover:text-foreground'
                }`}
              >
                <Bell className="size-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-pink-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">
                    {unreadLabel}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={togglePanic}
                aria-pressed={panicHidden}
                title={panicHidden ? 'Show names' : 'Hide names (for shared screens)'}
                aria-label={panicHidden ? 'Show names' : 'Hide names'}
                className="inline-flex size-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                {panicHidden ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
              <ThemeToggle className="hidden lg:inline-flex" />
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                title="Sign out"
                aria-label="Sign out"
                className="hidden lg:inline-flex size-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-muted/50 hover:text-foreground disabled:opacity-50"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(v => !v)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                className="lg:hidden inline-flex size-8 items-center justify-center rounded-md text-soft transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
              </button>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Link href="/auth" className={cn(buttonVariants({ size: 'sm' }), 'bg-pink-500 hover:bg-pink-600 text-white')}>
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>

      {profile && mobileOpen && (
        <div
          id="mobile-nav"
          className="lg:hidden fixed inset-x-0 top-14 bottom-0 overflow-y-auto border-t border-border bg-background px-4 pb-8 pt-4 animate-in fade-in-0 slide-in-from-top-2 duration-150"
        >
          <button
            type="button"
            onClick={openDoNotText}
            className="mb-6 flex w-full items-center gap-3 rounded-xl border border-pink-500/30 bg-pink-500/10 p-4 text-left"
          >
            <MessageCircleOff className="size-5 shrink-0 text-pink-600 dark:text-pink-400" aria-hidden="true" />
            <span>
              <span className="block font-medium text-foreground">Do Not Text</span>
              <span className="block text-sm text-subtle">
                {pauseRunning ? 'Your 20 minutes are running' : 'About to message them? Take 20 minutes'}
              </span>
            </span>
          </button>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6">
            {MOBILE_GROUPS.map(group => (
              <div key={group.title}>
                <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">{group.title}</p>
                <div className="flex flex-col gap-0.5">
                  {group.links.map(link => {
                    const active = isActive(pathname, link.href)
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={active ? 'page' : undefined}
                        className={`${linkClass(active)} py-2.5 text-base`}
                      >
                        {link.label}
                        {link.href === '/notifications' && unreadCount > 0 && (
                          <span className="ml-2 rounded-full bg-pink-500 px-1.5 text-xs font-semibold text-white">{unreadLabel}</span>
                        )}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-border pt-6">
            <p className="px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Appearance</p>
            <ThemeSegmented />
            <div className="h-2" aria-hidden="true" />
            {installable && (
              <Button variant="outline" className="w-full border-input text-soft" onClick={() => void promptInstall()}>
                <Download className="size-4" aria-hidden="true" />
                Install app
              </Button>
            )}
            {profile.plan === 'free' && (
              <Link href="/pricing" className={cn(buttonVariants(), 'w-full bg-pink-500 hover:bg-pink-600 text-white')}>
                Upgrade to Pro
              </Link>
            )}
            {betaFeedbackUrl && (
              <a
                href={betaFeedbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: 'outline' }), 'w-full border-input text-soft')}
              >
                Send feedback
              </a>
            )}
            <Button
              variant="ghost"
              className="w-full text-subtle hover:text-foreground"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <LogOut className="size-4" aria-hidden="true" />
              {signingOut ? 'Signing out...' : 'Sign out'}
            </Button>
          </div>
        </div>
      )}
      {profile && <LazyDoNotTextDialog open={doNotTextOpen} onOpenChange={setDoNotTextOpen} />}
    </nav>
  )
}
