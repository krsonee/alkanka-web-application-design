'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Megaphone } from 'lucide-react'
import { taskPostDraftAction } from '@/app/panel/task-actions'
import { DmDraftLink } from '@/components/panel/dm-draft-link'

/** Two ways to tell members about a task: a DM draft, or a main channel post draft in Post Merkezi. */
export function TaskAnnounce({ id, title }: { id: number; title: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const post = () =>
    start(async () => {
      setError('')
      const r = await taskPostDraftAction(id)
      if (r.ok && r.id) router.push(`/panel?b=telegram&s=post-new&taslak=${r.id}`)
      else setError(r.message || 'Taslak hazırlanamadı.')
    })
  return (
    <>
      <DmDraftLink kind="gorev" id={id} name={title} compact />
      <button
        type="button"
        onClick={post}
        disabled={pending}
        aria-label={`${title} için ana kanal postu hazırla`}
        title={error || 'Ana kanalda duyur (Post Merkezi taslağı)'}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <Megaphone className="size-4" aria-hidden="true" />
      </button>
      {error ? <span role="alert" className="max-w-48 text-xs text-destructive">{error}</span> : null}
    </>
  )
}
