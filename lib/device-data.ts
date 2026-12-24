import { clearDrafts } from '@/lib/onboarding-draft'
import { disableReminders } from '@/lib/push-client'

/** Run on sign-out. Never throws or hangs: signing out has to work even offline. */
export async function clearDeviceData() {
  clearDrafts()
  await Promise.race([
    disableReminders().catch(() => undefined),
    new Promise(resolve => setTimeout(resolve, 2000)),
  ])
}
