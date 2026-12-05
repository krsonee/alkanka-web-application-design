'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowUpRight, BellRing, CheckCheck, ChevronDown, CircleAlert, ListOrdered, Megaphone, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PANEL_UPDATES, UPDATE_KINDS, type PanelUpdate, type UpdateKind } from '@/lib/panel-updates-shared'
import { markUpdatesReadAction } from '@/app/panel/update-actions'

const KIND_STYLE: Record<UpdateKind, string> = {
  yeni: 'border-primary/40 bg-primary/15 text-primary',
  gelistirme: 'border-sky-400/40 bg-sky-400/10 text-sky-300',
  duzeltme: 'border-success/40 bg-success/10 text-success',
  kaldirildi: 'border-destructive/40 bg-destructive/10 text-destructive',
}

const dayFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
const showDay = (date: string) => dayFormat.format(new Date(`${date}T12:00:00+03:00`))

type Filter = 'all' | 'unread' | UpdateKind

export function PanelUpdates({ readIds, onRead }: { readIds: string[]; onRead?: (unread: number) => void }) {
  const [read, setRead] = useState(() => new Set(readIds))
  const [open, setOpen] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>(() => (PANEL_UPDATES.some((u) => !readIds.includes(u.id)) ? 'unread' : 'all'))
  const [, startSaving] = useTransition()

  const unread = PANEL_UPDATES.filter((u) => !read.has(u.id))
  const shown = useMemo(
    () => PANEL_UPDATES.filter((u) => (filter === 'all' ? true : filter === 'unread' ? !read.has(u.id) : u.kind === filter)),
    [filter, read],
  )

  const markRead = (ids: string[]) => {
    const fresh = ids.filter((id) => !read.has(id))
    if (fresh.length === 0) return
    const next = new Set(read)
    fresh.forEach((id) => next.add(id))
    setRead(next)
    const left = PANEL_UPDATES.filter((u) => !next.has(u.id)).length
    onRead?.(left)
    window.dispatchEvent(new CustomEvent('panel-updates-read', { detail: left }))
    startSaving(async () => {
      await markUpdatesReadAction(fresh)
    })
  }

  const toggle = (id: string) => {
    setOpen((cur) => (cur === id ? null : id))
    markRead([id])
  }

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'unread', label: 'Okunmamış', count: unread.length },
    { id: 'all', label: 'Tümü', count: PANEL_UPDATES.length },
    ...(Object.keys(UPDATE_KINDS) as UpdateKind[]).map((k) => ({ id: k as Filter, label: UPDATE_KINDS[k].plural, count: PANEL_UPDATES.filter((u) => u.kind === k).length })),
  ]

  return (
    <section aria-labelledby="updates-title" className="flex max-w-4xl flex-col gap-5">
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Megaphone className="size-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="updates-title" className="font-display text-lg font-bold text-foreground">
              Panel güncellemeleri
            </h2>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              Siteye ve panele eklenen yeni özellikler, geliştirmeler, düzeltmeler ve kaldırılan işlevler burada resmi duyuru olarak yayımlanır. Okumadığınız duyurular{' '}
              <span className="font-semibold text-primary">Yeni</span> etiketiyle işaretlenir.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => markRead(unread.map((u) => u.id))}
          disabled={unread.length === 0}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck className="size-4" aria-hidden="true" />
          Tümünü okundu say
        </button>
      </header>

      {unread.length > 0 && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-medium text-foreground">
          <BellRing className="size-4 shrink-0 text-primary" aria-hidden="true" />
          Okunmamış {unread.length} duyurunuz bulunmaktadır. Lütfen her duyuruyu açarak okuyunuz.
        </p>
      )}

      <div role="group" aria-label="Duyuru türü" className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
              filter === c.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {c.label}
            <span className="tabular-nums opacity-80">{c.count}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {filter === 'unread' ? 'Okunmamış duyurunuz bulunmamaktadır. Tüm duyuruları görmek için "Tümü" süzgecini seçin.' : 'Bu türde duyuru bulunmamaktadır.'}
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {shown.map((u) => (
            <li key={u.id}>
              <UpdateCard update={u} isNew={!read.has(u.id)} open={open === u.id} onToggle={() => toggle(u.id)} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function UpdateCard({ update: u, isNew, open, onToggle }: { update: PanelUpdate; isNew: boolean; open: boolean; onToggle: () => void }) {
  const bodyId = `update-${u.id}`
  return (
    <article className={cn('rounded-xl border bg-card transition-colors', isNew ? 'border-primary/50 shadow-[0_0_0_1px] shadow-primary/20' : 'border-border')}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={bodyId} className="flex w-full items-start gap-3 p-4 text-left sm:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isNew && <span className="rounded-full bg-primary px-2 py-0.5 font-bold uppercase tracking-wide text-primary-foreground">Yeni</span>}
            <span className={cn('rounded-full border px-2 py-0.5 font-semibold', KIND_STYLE[u.kind])}>{UPDATE_KINDS[u.kind].label}</span>
            {u.important && (
              <span className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 font-semibold text-destructive">
                <ShieldAlert className="size-3" aria-hidden="true" />
                Önemli
              </span>
            )}
            <span className="text-muted-foreground">{u.area}</span>
            <time dateTime={u.date} className="text-muted-foreground">
              · {showDay(u.date)}
            </time>
          </div>
          <h3 className={cn('text-balance text-base leading-snug text-foreground', isNew ? 'font-bold' : 'font-semibold')}>{u.title}</h3>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{u.summary}</p>
        </div>
        <ChevronDown className={cn('mt-1 size-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
        <span className="sr-only">{open ? 'Ayrıntıları gizle' : 'Ayrıntıları göster'}</span>
      </button>

      {open && (
        <div id={bodyId} className="flex flex-col gap-5 border-t border-border px-4 pb-5 pt-4 sm:px-5">
          <div className="flex flex-col gap-3">
            {u.body.map((p, i) => (
              <p key={i} className="text-pretty text-sm leading-relaxed text-foreground/90">
                {p}
              </p>
            ))}
          </div>

          {u.steps && u.steps.length > 0 && (
            <div className="flex flex-col gap-3 rounded-lg bg-secondary/50 p-4">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ListOrdered className="size-4 text-primary" aria-hidden="true" />
                Kurulum ve kullanım adımları
              </h4>
              <ol className="flex flex-col gap-2.5">
                {u.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground/90">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold tabular-nums text-primary">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {u.notes && u.notes.length > 0 && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-400/30 bg-amber-400/5 p-4">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CircleAlert className="size-4 text-amber-400" aria-hidden="true" />
                Dikkat edilmesi gerekenler
              </h4>
              <ul className="flex list-disc flex-col gap-1.5 pl-5">
                {u.notes.map((n, i) => (
                  <li key={i} className="text-sm leading-relaxed text-foreground/90">
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {u.where && (
            <Link href={u.where.href} className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              Panelde aç: {u.where.label}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </article>
  )
}
