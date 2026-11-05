// One-off migration: encrypt Private Vault values stored before encryption existed.
//
//   node --env-file=.env.local scripts/encrypt-vaults.mjs          # dry run (default)
//   node --env-file=.env.local scripts/encrypt-vaults.mjs --apply  # write changes
//
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and VAULT_ENCRYPTION_KEY.
// Safe to re-run: already-encrypted rows are skipped, and each update only applies
// if the row still holds the plaintext we read (so a concurrent edit isn't clobbered).
// The format must stay identical to lib/vault.ts (tests/vault.test.ts checks this).
import { createCipheriv, randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const PREFIX = 'enc:v1:'

export function parseKey(raw) {
  const value = raw?.trim()
  if (!value) throw new Error('VAULT_ENCRYPTION_KEY is not set (generate one with: openssl rand -base64 32)')
  const key = /^[0-9a-f]{64}$/i.test(value) ? Buffer.from(value, 'hex') : Buffer.from(value, 'base64')
  if (key.length !== 32) throw new Error('VAULT_ENCRYPTION_KEY must be 32 bytes')
  return key
}

export function encryptVaultValue(plaintext, userId, key) {
  if (plaintext === '') return ''
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`breakupos:vault:${userId}`, 'utf8'))
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()])
  return `${PREFIX}${iv.toString('base64url')}:${body.toString('base64url')}`
}

async function main() {
  const apply = process.argv.includes('--apply')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  const key = parseKey(process.env.VAULT_ENCRYPTION_KEY)

  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })

  const pageSize = 500
  let from = 0
  let pending = 0
  let encrypted = 0
  let skipped = 0

  for (;;) {
    const { data, error } = await supabase
      .from('situations')
      .select('id, user_id, private_vault')
      .neq('private_vault', '')
      .not('private_vault', 'is', null)
      .not('private_vault', 'like', `${PREFIX}%`)
      .order('id')
      .range(from, from + pageSize - 1)
    if (error) throw error
    if (!data.length) break

    let pageSkipped = 0
    for (const row of data) {
      pending++
      if (!apply) continue
      const { data: updated, error: updateError } = await supabase
        .from('situations')
        .update({ private_vault: encryptVaultValue(row.private_vault, row.user_id, key) })
        .eq('id', row.id)
        .eq('private_vault', row.private_vault)
        .select('id')
      if (updateError) throw updateError
      if (updated?.length) encrypted++
      else {
        skipped++
        pageSkipped++
      }
    }

    if (data.length < pageSize) break
    // Dry run: nothing changes, so page normally. Apply: encrypted rows drop out of
    // the filter, so only step past the rows we skipped.
    from += apply ? pageSkipped : pageSize
  }

  if (apply) {
    console.log(`Encrypted ${encrypted} vault(s); ${skipped} changed during the run and were left for the app to encrypt on next save.`)
  } else {
    console.log(`Dry run: ${pending} plaintext vault(s) would be encrypted. Re-run with --apply to write.`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(error => {
    console.error(error.message ?? error)
    process.exit(1)
  })
}
