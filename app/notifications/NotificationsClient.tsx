'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AppNotification } from '@/types'

export function NotificationsClient({ initialNotifications }: { initialNotifications: AppNotification[] }) {
  const router = useRouter()
  const [notifications, setNotifications] = useState(initialNotifications)
  const [markingAll, setMarkingAll] = useState(false)
  const unread = notifications.filter(item => !item.read_at)

  const sendRead = async (id: string) => {
    const response = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notification_id: id }),
    })
    if (!response.ok) throw new Error('Failed to mark read')
    return response.json() as Promise<AppNotification>
  }

  const markRead = async (id: string) => {
    // Optimistic: dim it immediately, roll back if the request fails.
    const previous = notifications
    setNotifications(current => current.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item))
    try {
      const updated = await sendRead(id)
      setNotifications(current => current.map(item => item.id === id ? updated : item))
      router.refresh() // keep the navbar badge in sync
    } catch {
      setNotifications(previous)
      toast.error('Could not mark notification as read')
    }
  }

  const markAllRead = async () => {
    setMarkingAll(true)
    const results = await Promise.allSettled(unread.map(item => sendRead(item.id)))
    const updatedById = new Map(
      results.flatMap(result => (result.status === 'fulfilled' ? [[result.value.id, result.value] as const] : []))
    )
    setNotifications(current => current.map(item => updatedById.get(item.id) ?? item))
    if (updatedById.size < unread.length) toast.error('Some notifications could not be marked as read')
    setMarkingAll(false)
    router.refresh()
  }

  return (
    <div className="grid gap-3">
      {unread.length > 1 && (
        <div className="flex justify-end">
          <Button onClick={markAllRead} disabled={markingAll} variant="outline" size="sm" className="border-input text-soft">
            {markingAll ? 'Marking...' : `Mark all ${unread.length} as read`}
          </Button>
        </div>
      )}
      {notifications.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-subtle">
          No notifications yet. New matches, messages, report updates, and weekly summaries will appear here.
        </div>
      ) : notifications.map(notification => (
        <article key={notification.id} className={`rounded-xl border p-4 ${notification.read_at ? 'border-border bg-card' : 'border-pink-500/30 bg-pink-500/10'}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">{notification.title}</h2>
              <p className="mt-1 text-sm text-soft">{notification.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString()}</p>
              {notification.link_url && (
                <Link
                  href={notification.link_url}
                  onClick={() => { if (!notification.read_at) void markRead(notification.id) }}
                  className="mt-2 inline-block text-sm text-pink-700 dark:text-pink-300 hover:text-pink-800 dark:hover:text-pink-200"
                >
                  Open
                </Link>
              )}
            </div>
            {!notification.read_at && (
              <Button onClick={() => markRead(notification.id)} variant="outline" className="border-input text-soft">Mark read</Button>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
