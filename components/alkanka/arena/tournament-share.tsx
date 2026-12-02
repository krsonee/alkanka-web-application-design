'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { recordPath } from '@/lib/record-links'

/** A tournament's own address, the one to send to someone. */
export const tournamentPath = (id: number) => recordPath('turnuva', id)

/**
 * Copies the tournament's own link. On a phone that offers the share sheet it opens that instead,
 * so the link goes straight to Telegram or WhatsApp; closing the sheet is not an error.
 */
export function TournamentShare({ id, title }: { id: number; title: string }) {
  const [done, setDone] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const share = async () => {
    const url = new URL(tournamentPath(id), window.location.origin).toString()
    const phone = window.matchMedia('(pointer: coarse)').matches
    if (phone && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
        return
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      window.prompt('Turnuvanın linki', url)
      return
    }
    setDone(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(false), 2000)
  }

  return (
    <button
      type="button"
      onClick={share}
      className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border px-4 py-3 text-sm font-bold text-foreground hover:bg-secondary"
    >
      {done ? <Check className="size-4 text-primary" aria-hidden="true" /> : <Link2 className="size-4 text-muted-foreground" aria-hidden="true" />}
      <span aria-live="polite">{done ? 'Kopyalandı' : 'Linki kopyala'}</span>
      <span className="sr-only">: {title}</span>
    </button>
  )
}
