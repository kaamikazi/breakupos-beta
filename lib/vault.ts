// Server-only: encrypts the per-situation Private Vault at rest.
// Do not import from client components (uses node:crypto and a server secret).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

/**
 * Stored format: `enc:v1:<iv>:<ciphertext+tag>` (base64url parts).
 *
 * - AES-256-GCM: authenticated, so tampered ciphertext fails to decrypt instead
 *   of producing garbage.
 * - The owner's user id is bound in as additional authenticated data, so a
 *   ciphertext copied into another user's row will not decrypt.
 * - Values without the prefix are legacy plaintext from before encryption; they
 *   are returned as-is and get encrypted on the next save (or by
 *   `scripts/encrypt-vaults.mjs`).
 */
const PREFIX = 'enc:v1:'
const IV_BYTES = 12
const TAG_BYTES = 16

export class VaultKeyMissingError extends Error {
  constructor() {
    super('VAULT_ENCRYPTION_KEY is not configured')
    this.name = 'VaultKeyMissingError'
  }
}

export class VaultDecryptError extends Error {
  constructor() {
    super('Private vault could not be decrypted')
    this.name = 'VaultDecryptError'
  }
}

/** Parses VAULT_ENCRYPTION_KEY (32 bytes as base64 or 64 hex chars). */
export function parseVaultKey(raw: string | undefined): Buffer | null {
  const value = raw?.trim()
  if (!value) return null
  const key = /^[0-9a-f]{64}$/i.test(value) ? Buffer.from(value, 'hex') : Buffer.from(value, 'base64')
  if (key.length !== 32) {
    throw new Error('VAULT_ENCRYPTION_KEY must be 32 bytes (generate one with: openssl rand -base64 32)')
  }
  return key
}

function requireKey(key: Buffer | null | undefined): Buffer {
  const resolved = key === undefined ? parseVaultKey(process.env.VAULT_ENCRYPTION_KEY) : key
  if (!resolved) throw new VaultKeyMissingError()
  return resolved
}

export function isVaultConfigured() {
  try {
    return parseVaultKey(process.env.VAULT_ENCRYPTION_KEY) !== null
  } catch {
    return false
  }
}

export function isEncryptedVault(stored: string | null | undefined): boolean {
  return typeof stored === 'string' && stored.startsWith(PREFIX)
}

function aad(userId: string) {
  return Buffer.from(`breakupos:vault:${userId}`, 'utf8')
}

/** Encrypts vault text for storage. Empty text stays empty (nothing to protect). */
export function encryptVault(plaintext: string, userId: string, key?: Buffer | null): string {
  if (plaintext === '') return ''
  const k = requireKey(key)
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', k, iv)
  cipher.setAAD(aad(userId))
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()])
  return `${PREFIX}${iv.toString('base64url')}:${body.toString('base64url')}`
}

/** Decrypts a stored vault value. Legacy plaintext is returned unchanged. */
export function decryptVault(stored: string | null | undefined, userId: string, key?: Buffer | null): string {
  if (!stored) return ''
  if (!isEncryptedVault(stored)) return stored
  const k = requireKey(key)
  const [ivPart, bodyPart] = stored.slice(PREFIX.length).split(':')
  try {
    const iv = Buffer.from(ivPart ?? '', 'base64url')
    const body = Buffer.from(bodyPart ?? '', 'base64url')
    if (iv.length !== IV_BYTES || body.length < TAG_BYTES) throw new VaultDecryptError()
    const decipher = createDecipheriv('aes-256-gcm', k, iv)
    decipher.setAAD(aad(userId))
    decipher.setAuthTag(body.subarray(body.length - TAG_BYTES))
    return Buffer.concat([decipher.update(body.subarray(0, body.length - TAG_BYTES)), decipher.final()]).toString('utf8')
  } catch {
    throw new VaultDecryptError()
  }
}

export type VaultReadResult = { value: string; unavailable: boolean }

/**
 * Safe read for rendering: never throws. When the vault can't be decrypted
 * (missing/wrong key, tampering) it reports `unavailable` so the UI can lock
 * the field rather than show it empty and let the user overwrite real data.
 */
export function readVault(stored: string | null | undefined, userId: string, key?: Buffer | null): VaultReadResult {
  try {
    return { value: decryptVault(stored, userId, key), unavailable: false }
  } catch {
    return { value: '', unavailable: true }
  }
}

/** Removes the vault field from a row before it leaves the server. */
export function omitVault<T extends { private_vault?: unknown }>(row: T): Omit<T, 'private_vault'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { private_vault, ...rest } = row
  return rest
}
