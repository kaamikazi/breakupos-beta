// Server-only Supabase clients. Do not import in client components.
import { createServerClient } from '@supabase/ssr'
import { createClient as createJsClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from '@/types/database'
import type { Profile } from '@/types'

export async function createServerSupabaseClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server component context cannot set cookies. Safe to ignore.
          }
        },
      },
    }
  )
}

export function createServiceClient() {
  return createJsClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

/** The signed-in user as needed by pages: identity and profile basics only. */
export interface SessionUser {
  id: string
  email?: string
  user_metadata?: { full_name?: string; name?: string; [key: string]: unknown }
}

/**
 * Current user for Server Components, memoized per request with React `cache`
 * so the root layout and the page share one lookup.
 *
 * Uses `getClaims()`, which verifies the session JWT locally against the
 * project's published signing keys (no network round-trip to Supabase Auth when
 * asymmetric JWT keys are enabled; it falls back to `getUser()` for legacy
 * HS256 projects). Route handlers that mutate data keep using `getUser()`.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (error || !claims?.sub || claims.role === 'anon') return null
  return { id: claims.sub, email: claims.email, user_metadata: claims.user_metadata }
})

/** Current user's profile row, memoized per request (layout + page share it). */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser()
  if (!user) return null
  const supabase = await createServerSupabaseClient()
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  return (data ?? null) as unknown as Profile | null
})
