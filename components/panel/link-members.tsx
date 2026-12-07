'use client'

import { useState, useTransition } from 'react'
import { Download, Loader2, X } from 'lucide-react'
import { linkMembersAction } from '@/app/panel/link-actions'
import type { LinkMember } from '@/lib/links'
import { useEscape } from '@/lib/use-escape'

type Loaded = { members: LinkMember[]; guests: number }

/** The "Tekil" number of a link: pressing it lists the Alkanka members who clicked it in the range. */
export function LinkMembersButton({ linkKey, name, from, to, children }: { linkKey: string; name: string; from: string; to: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  useEscape(open, () => setOpen(false))

  const show = () => {
    setOpen(true)
    setError(null)
    start(async () => {
      const r = await linkMembersAction(linkKey, from, to)
      if (r.ok) setData({ members: r.members, guests: r.guests })
      else setError(r.message)
    })
  }

  const download = () => {
    if (!data) return
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`
    const lines = [
      ['Alkanka üyesi', 'Tıklama', 'Son tıklama'].map(cell).join(';'),
      ...data.members.map((m) => [m.name, String(m.clicks), m.lastClick ? new Date(m.lastClick).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }) : ''].map(cell).join(';')),
    ]
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `alkanka-tiklayan-uyeler-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}-${from}_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <button type="button" onClick={show} className="rounded underline decoration-dotted underline-offset-4 hover:text-primary" title="Tıklayan üyeleri gör">
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/70 p-4" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${name} linkine tıklayan üyeler`}
            className="flex max-h-[80vh] w-full max-w-lg flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="font-display text-base font-bold text-foreground">Tıklayan üyeler</h3>
                <p className="text-xs text-muted-foreground">
                  {name} · {from} ile {to} arası
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border p-1.5 text-foreground" aria-label="Kapat">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            {pending ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Yükleniyor
              </p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : data ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                  <span>
                    {data.members.length} üye{data.guests ? ` · giriş yapmamış ${data.guests} ziyaretçi (isimleri bilinmez)` : ''}
                  </span>
                  <button type="button" onClick={download} disabled={!data.members.length} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold text-foreground disabled:opacity-50">
                    <Download className="size-3.5" aria-hidden="true" /> Excel
                  </button>
                </div>
                {data.members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Bu aralıkta giriş yapmış üye tıklamamış.</p>
                ) : (
                  <ul className="flex flex-col overflow-y-auto rounded-xl border border-border">
                    {data.members.map((m) => (
                      <li key={m.userId} className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 text-sm last:border-0">
                        <a href={`/panel?b=members&q=${encodeURIComponent(m.name)}`} className="min-w-0 truncate font-semibold text-foreground hover:text-primary">
                          {m.name}
                        </a>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {m.clicks} tıklama
                          {m.lastClick ? ` · ${new Date(m.lastClick).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </>
  )
}
