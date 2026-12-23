import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as dating from '@/lib/dating'
import * as datingShared from '@/lib/dating-shared'
import * as datingBeta from '@/lib/dating-beta'
import * as datingChat from '@/lib/dating-chat'
import * as datingChatShared from '@/lib/dating-chat-shared'

// These modules are imported by client components. Keeping runtime dependencies such
// as zod out of them keeps ~60 kB (gzipped) out of the browser bundles.
const CLIENT_SAFE_MODULES = ['lib/dating-shared.ts', 'lib/dating-chat-shared.ts']

describe('client-safe modules', () => {
  it.each(CLIENT_SAFE_MODULES)('%s has no runtime imports', file => {
    const source = readFileSync(join(process.cwd(), file), 'utf8')
    const runtimeImports = source.match(/^import (?!type ).*$/gm) ?? []
    expect(runtimeImports).toEqual([])
  })

  it('server entry points re-export the same helpers', () => {
    expect(dating.DATING_LABELS).toBe(datingShared.DATING_LABELS)
    expect(dating.validateProfilePhotoFile).toBe(datingShared.validateProfilePhotoFile)
    expect(datingBeta.getVerificationBadge).toBe(datingShared.getVerificationBadge)
    expect(datingBeta.filterAdminReports).toBe(datingShared.filterAdminReports)
    expect(datingChat.REPLY_HELPER_TONES).toBe(datingChatShared.REPLY_HELPER_TONES)
    expect(datingChat.getDeletedMessageDisplay).toBe(datingChatShared.getDeletedMessageDisplay)
  })
})
