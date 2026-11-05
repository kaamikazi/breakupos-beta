// Database credentials for the maintenance scripts, read from the environment.
// Never hardcode them here. Run with: node --env-file=.env.local scripts/<script>.mjs
export function getDbCredentials() {
  const password = process.env.SUPABASE_DB_PASSWORD
  const ref = process.env.SUPABASE_PROJECT_REF
    ?? (() => {
      try {
        return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0] || undefined
      } catch {
        return undefined
      }
    })()

  if (!password || !ref) {
    console.error(
      'Missing database credentials. Set SUPABASE_DB_PASSWORD and either SUPABASE_PROJECT_REF or\n' +
      'NEXT_PUBLIC_SUPABASE_URL (in .env.local), then run: node --env-file=.env.local scripts/<script>.mjs'
    )
    process.exit(1)
  }
  return { password, ref }
}
