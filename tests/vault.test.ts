import { randomBytes } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  VaultDecryptError,
  VaultKeyMissingError,
  decryptVault,
  encryptVault,
  isEncryptedVault,
  isVaultConfigured,
  omitVault,
  parseVaultKey,
  readVault,
} from '@/lib/vault'
import { encryptVaultValue } from '../scripts/encrypt-vaults.mjs'

const key = randomBytes(32)
const userA = '11111111-1111-1111-1111-111111111111'
const userB = '22222222-2222-2222-2222-222222222222'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('private vault encryption', () => {
  it('round-trips text, including unicode', () => {
    const secret = 'Boundaries: no 2am texts 🚩 — reçus'
    const stored = encryptVault(secret, userA, key)
    expect(isEncryptedVault(stored)).toBe(true)
    expect(stored).not.toContain('Boundaries')
    expect(decryptVault(stored, userA, key)).toBe(secret)
  })

  it('uses a fresh IV each time', () => {
    expect(encryptVault('same', userA, key)).not.toBe(encryptVault('same', userA, key))
  })

  it('keeps empty vaults empty', () => {
    expect(encryptVault('', userA, key)).toBe('')
    expect(decryptVault('', userA, key)).toBe('')
    expect(decryptVault(null, userA, key)).toBe('')
  })

  it('passes legacy plaintext through unchanged', () => {
    expect(decryptVault('old plaintext note', userA, key)).toBe('old plaintext note')
  })

  it('rejects ciphertext moved to another user', () => {
    const stored = encryptVault('mine', userA, key)
    expect(() => decryptVault(stored, userB, key)).toThrow(VaultDecryptError)
  })

  it('rejects tampered ciphertext and the wrong key', () => {
    const stored = encryptVault('mine', userA, key)
    const last = stored.at(-1) === 'A' ? 'B' : 'A'
    expect(() => decryptVault(stored.slice(0, -1) + last, userA, key)).toThrow(VaultDecryptError)
    expect(() => decryptVault(stored, userA, randomBytes(32))).toThrow(VaultDecryptError)
    expect(() => decryptVault('enc:v1:garbage', userA, key)).toThrow(VaultDecryptError)
  })

  it('readVault never throws and flags unreadable vaults', () => {
    const stored = encryptVault('mine', userA, key)
    expect(readVault(stored, userA, key)).toEqual({ value: 'mine', unavailable: false })
    expect(readVault(stored, userB, key)).toEqual({ value: '', unavailable: true })
  })

  it('requires a configured key to write non-empty text', () => {
    vi.stubEnv('VAULT_ENCRYPTION_KEY', '')
    expect(isVaultConfigured()).toBe(false)
    expect(() => encryptVault('secret', userA)).toThrow(VaultKeyMissingError)
    expect(readVault(encryptVault('secret', userA, key), userA)).toEqual({ value: '', unavailable: true })
  })

  it('reads the key from env as base64 or hex', () => {
    vi.stubEnv('VAULT_ENCRYPTION_KEY', key.toString('base64'))
    expect(isVaultConfigured()).toBe(true)
    expect(decryptVault(encryptVault('env', userA), userA, key)).toBe('env')
    expect(parseVaultKey(key.toString('hex'))?.equals(key)).toBe(true)
    expect(() => parseVaultKey('too-short')).toThrow()
  })

  it('migration script output is readable by the app', () => {
    const stored = encryptVaultValue('migrated', userA, key)
    expect(decryptVault(stored, userA, key)).toBe('migrated')
  })

  it('omitVault strips the field', () => {
    expect(omitVault({ id: 'x', private_vault: 'enc:v1:...' })).toEqual({ id: 'x' })
  })
})
