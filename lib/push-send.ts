import { WebPushError, sendNotification } from 'web-push'
import type { PushMessage } from '@/lib/push'

interface Subscription {
  endpoint: string
  p256dh: string
  auth: string
}

export type PushResult = 'sent' | 'gone' | 'failed'

export async function sendPush(subscription: Subscription, message: PushMessage): Promise<PushResult> {
  try {
    await sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(message),
      {
        TTL: 12 * 60 * 60, // drop it rather than deliver yesterday's milestone
        timeout: 10_000,
        vapidDetails: {
          // Push services want a way to reach the sender: a mailto: or https: address.
          subject: process.env.VAPID_SUBJECT || 'https://breakupos.com',
          publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
      }
    )
    return 'sent'
  } catch (error) {
    const status = error instanceof WebPushError ? error.statusCode : 0
    return status === 404 || status === 410 ? 'gone' : 'failed'
  }
}
