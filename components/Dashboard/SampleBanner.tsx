'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export function SampleBanner({ situationId }: { situationId: string }) {
  const router = useRouter()
  const [removing, setRemoving] = useState(false)

  const remove = async () => {
    setRemoving(true)
    try {
      const res = await fetch(`/api/situations/${situationId}`, {
        method: 'DELETE',
        headers: { 'x-breakupos-confirm-delete': 'situation' },
      })
      if (!res.ok) throw new Error()
      toast.success('Sample removed')
      router.refresh()
    } catch {
      toast.error('Could not remove the sample')
      setRemoving(false)
    }
  }

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-soft">
        <span className="font-medium text-foreground">Alex is a made-up example.</span>{' '}
        Open the card, try the tabs, or look at Analytics. It counts as one of your situations until you remove it.
      </p>
      <Button size="sm" variant="outline" onClick={remove} disabled={removing} className="shrink-0 border-input text-soft">
        {removing ? 'Removing...' : 'Remove sample'}
      </Button>
    </div>
  )
}
