import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Toaster } from '@/components/ui/sonner'
import { createServerSupabaseClient, getCurrentProfile, getCurrentUser } from '@/lib/supabase-server'
import { Navbar } from '@/components/shared/Navbar'
import { AppLockGate } from '@/components/shared/AppLockGate'
import { ThemeProvider } from '@/components/shared/ThemeProvider'
import type { Profile } from '@/types'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://breakupos.com'

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f7f8' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
  colorScheme: 'light dark',
}

export const metadata: Metadata = {
  title: 'BreakupOS - Private relationship clarity for messy modern dating',
  description: 'A privacy-minded relationship CRM for tracking situations, no-contact recovery, red flags, and AI-assisted reflection. Not therapy or crisis support.',
  metadataBase: new URL(APP_URL),
  openGraph: {
    title: 'BreakupOS - Private relationship clarity',
    description: 'Track situations, patterns, no-contact recovery, and AI-assisted reflection without pretending it is therapy.',
    url: APP_URL,
    siteName: 'BreakupOS',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'BreakupOS - Private relationship clarity',
    description: 'A privacy-minded relationship CRM for dating patterns, no-contact recovery, and AI-assisted reflection.',
  },
  robots: { index: false, follow: false },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Note: the root layout only renders on full page loads and router.refresh();
  // client-side navigations reuse it (partial rendering). getCurrentUser and
  // getCurrentProfile are request-memoized, so the page shares these lookups.
  const user = await getCurrentUser()

  let profile: Profile | null = null
  let unreadCount = 0
  if (user) {
    const supabase = await createServerSupabaseClient()
    const [currentProfile, { count }] = await Promise.all([
      getCurrentProfile(),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .is('read_at', null),
    ])
    profile = currentProfile
    unreadCount = count ?? 0
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider>
          <Navbar profile={profile} unreadCount={unreadCount} />
          <AppLockGate />
          <main id="main-content" tabIndex={-1} className="outline-none">{children}</main>
          <Toaster position="bottom-right" closeButton />
        </ThemeProvider>
      </body>
    </html>
  )
}
