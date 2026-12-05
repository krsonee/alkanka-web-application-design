'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowUpRight, CheckCheck, ChevronDown, CircleAlert, Hash, ListOrdered, Megaphone, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PANEL_UPDATES, UPDATE_KINDS, type PanelUpdate, type UpdateKind } from '@/lib/panel-updates-shared'
import { markUpdatesReadAction } from '@/app/panel/update-actions'
import type { TeamChecks, UpdateCheck } from '@/lib/panel-update-checks-shared'
import { OwnerReview, StaffCheck } from '@/components/panel/update-check'

const KIND_STYLE: Record<UpdateKind, string> = {
  yeni: 'border-primary/40 bg-primary/15 text-primary',
  gelistirme: 'border-sky-400/40 bg-sky-400/10 text-sky-300',
  duzeltme: 'border-success/40 bg-success/10 text-success',
  kaldirildi: 'border-destructive/40 bg-destructive/10 text-destructive',
}

const dayFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })
const showDay = (date: string) => dayFormat.format(new Date(`${date}T12:00:00+03:00`))

type Filter = 'all' | 'unread' | 'issues' | UpdateKind

type Props = {
  readIds: string[]
  onRead?: (unread: number) => void
  isOwner?: boolean
  myChecks?: UpdateCheck[]
  team?: TeamChecks | null
}

export function PanelUpdates({ readIds, onRead, isOwner = false, myChecks = [], team = null }: Props) {
  const [read, setRead] = useState(() => new Set(readIds))
  const [checks, setChecks] = useState(() => new Map(myChecks.map((c) => [c.updateId, c])))
  const [open, setOpen] = useState<string | null>(null)
  // Staff must answer every announcement, so their "waiting" list is the unanswered ones.
  const waitingOf = (r: Set<string>, c: Map<string, UpdateCheck>) => PANEL_UPDATES.filter((u) => (isOwner ? !r.has(u.id) : !c.has(u.id)))
  const [filter, setFilter] = useState<Filter>(() => (waitingOf(new Set(readIds), new Map(myChecks.map((c) => [c.updateId, c]))).length > 0 ? 'unread' : 'all'))
  const [, startSaving] = useTransition()

  const unread = waitingOf(read, checks)
  const issuesFor = (id: string) => (team ? team.checks.filter((c) => c.updateId === id && c.status === 'issue').length : 0)
  const shown = useMemo(
    () =>
      PANEL_UPDATES.filter((u) =>
        filter === 'all' ? true : filter === 'unread' ? (isOwner ? !read.has(u.id) : !checks.has(u.id)) : filter === 'issues' ? issuesFor(u.id) > 0 : u.kind === filter,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filter, read, checks, team],
  )

  const announce = (left: number) => {
    onRead?.(left)
    window.dispatchEvent(new CustomEvent('panel-updates-read', { detail: left }))
  }

  const markRead = (ids: string[]) => {
    const fresh = ids.filter((id) => !read.has(id))
    if (fresh.length === 0) return
    const next = new Set(read)
    fresh.forEach((id) => next.add(id))
    setRead(next)
    announce(waitingOf(next, checks).length)
    startSaving(async () => {
      await markUpdatesReadAction(fresh)
    })
  }

  const saved = (c: UpdateCheck) => {
    const next = new Map(checks)
    next.set(c.updateId, c)
    setChecks(next)
    const r = new Set(read).add(c.updateId)
    setRead(r)
    announce(waitingOf(r, next).length)
  }

  // Opening marks it read, but an entry opened from the "unread" filter stays in the list until
  // the filter changes, so it does not jump away while it is being read.
  const [keep, setKeep] = useState<Set<string>>(new Set())
  const toggle = (id: string) => {
    setOpen((cur) => (cur === id ? null : id))
    if (!read.has(id)) setKeep((k) => new Set(k).add(id))
    markRead([id])
  }
  const choose = (f: Filter) => {
    setFilter(f)
    setKeep(new Set())
    setOpen(null)
  }
  const list = filter === 'unread' ? PANEL_UPDATES.filter((u) => unread.includes(u) || keep.has(u.id)) : shown
  const issueTotal = team ? PANEL_UPDATES.filter((u) => issuesFor(u.id) > 0).length : 0

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'unread', label: isOwner ? 'Okunmamış' : 'Kontrol bekleyen', count: unread.length },
    ...(isOwner && team ? [{ id: 'issues' as Filter, label: 'Sorun bildirilen', count: issueTotal }] : []),
    { id: 'all', label: 'Tümü', count: PANEL_UPDATES.length },
    ...(Object.keys(UPDATE_KINDS) as UpdateKind[]).map((k) => ({ id: k as Filter, label: UPDATE_KINDS[k].plural, count: PANEL_UPDATES.filter((u) => u.kind === k).length })),
  ]

  return (
    <section aria-labelledby="updates-title" className="flex max-w-4xl flex-col gap-4">
      <header className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Megaphone className="size-4" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 id="updates-title" className="font-display text-base font-bold text-foreground">
              Panel güncellemeleri
            </h2>
            <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
              {isOwner ? (
                unread.length > 0 ? (
                  <>
                    <span className="font-semibold text-primary">{unread.length} okunmamış duyuru</span> var. Personelin kontrol sonuçları her duyurunun içinde, yalnızca size görünür.
                  </>
                ) : (
                  'Tüm duyuruları okudunuz. Personelin kontrol sonuçları her duyurunun içinde, yalnızca size görünür.'
                )
              ) : unread.length > 0 ? (
                <>
                  <span className="font-semibold text-primary">{unread.length} duyuru kontrolünüzü bekliyor.</span> Her duyuruyu açıp anlatılan değişikliği kontrol ediniz ve &quot;Sorun yok&quot; ya da &quot;Sorun bildir&quot; ile yanıtlayınız. Bu kontrol zorunludur.
                </>
              ) : (
                'Tüm duyuruları kontrol ettiniz. Teşekkür ederiz.'
              )}
            </p>
          </div>
        </div>
        {isOwner && (
        <button
          type="button"
          onClick={() => markRead(unread.map((u) => u.id))}
          disabled={unread.length === 0}
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck className="size-4" aria-hidden="true" />
          Tümünü okundu say
        </button>
        )}
      </header>

      <div role="group" aria-label="Duyuru türü" className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => choose(c.id)}
            className={cn(
              'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors',
              filter === c.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {c.label}
            <span className="tabular-nums opacity-80">{c.count}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          {filter === 'unread'
            ? isOwner
              ? 'Okunmamış duyurunuz bulunmamaktadır. Tüm duyuruları görmek için "Tümü" süzgecini seçin.'
              : 'Kontrol bekleyen duyurunuz bulunmamaktadır. Tüm duyuruları görmek için "Tümü" süzgecini seçin.'
            : filter === 'issues'
              ? 'Personelin sorun bildirdiği duyuru bulunmamaktadır.'
              : 'Bu türde duyuru bulunmamaktadır.'}
        </p>
      ) : (
        <ol className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          {list.map((u) => (
            <li key={u.id} className="border-b border-border last:border-b-0">
              <UpdateRow
                update={u}
                isNew={!read.has(u.id)}
                open={open === u.id}
                onToggle={() => toggle(u.id)}
                badge={
                  isOwner
                    ? issuesFor(u.id) > 0
                      ? { text: `${issuesFor(u.id)} sorun`, tone: 'warn' }
                      : null
                    : checks.has(u.id)
                      ? checks.get(u.id)!.status === 'ok'
                        ? { text: 'Kontrol edildi', tone: 'ok' }
                        : { text: 'Sorun bildirildi', tone: 'warn' }
                      : { text: 'Kontrol bekliyor', tone: 'wait' }
                }
                check={
                  isOwner ? (
                    team ? <OwnerReview updateId={u.id} team={team} /> : null
                  ) : (
                    <StaffCheck updateId={u.id} mine={checks.get(u.id)} onSaved={saved} />
                  )
                }
              />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

type Badge = { text: string; tone: 'ok' | 'warn' | 'wait' } | null
const BADGE_STYLE = {
  ok: 'border-success/40 bg-success/10 text-success',
  warn: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  wait: 'border-primary/50 bg-primary/10 text-primary',
}

function UpdateRow({
  update: u,
  isNew,
  open,
  onToggle,
  badge,
  check,
}: {
  update: PanelUpdate
  isNew: boolean
  open: boolean
  onToggle: () => void
  badge: Badge
  check: React.ReactNode
}) {
  const bodyId = `update-${u.id}`
  return (
    <article className={cn(open && 'bg-secondary/30')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-secondary/40 sm:px-4"
      >
        <span className={cn('size-2 shrink-0 rounded-full', isNew ? 'bg-primary' : 'bg-transparent')} aria-hidden="true" />
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
            <span className={cn('rounded-full border px-1.5 py-px font-semibold', KIND_STYLE[u.kind])}>{UPDATE_KINDS[u.kind].label}</span>
            {u.important && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-destructive/40 bg-destructive/10 px-1.5 py-px font-semibold text-destructive">
                <ShieldAlert className="size-3" aria-hidden="true" />
                Önemli
              </span>
            )}
            {badge && <span className={cn('rounded-full border px-1.5 py-px font-semibold', BADGE_STYLE[badge.tone])}>{badge.text}</span>}
            {isNew && <span className="sr-only">Okunmamış</span>}
          </div>
          <h3 className={cn('min-w-0 flex-1 text-pretty text-sm leading-snug', isNew ? 'font-bold text-foreground' : 'font-medium text-foreground/80')}>{u.title}</h3>
        </div>
        <time dateTime={u.date} className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:block">
          {showDay(u.date)}
        </time>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
        <span className="sr-only">{open ? 'Ayrıntıları gizle' : 'Ayrıntıları göster'}</span>
      </button>

      {open && (
        <div id={bodyId} className="flex flex-col gap-4 px-4 pb-5 pt-1 sm:pl-9 sm:pr-5">
          <p className="text-xs text-muted-foreground">
            {u.area} · <time dateTime={u.date}>{showDay(u.date)}</time>
          </p>
          <p className="text-pretty text-sm font-medium leading-relaxed text-foreground">{u.summary}</p>

          {u.facts && u.facts.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Hash className="size-4 text-primary" aria-hidden="true" />
                Sayılar ve sınırlar
              </h4>
              <dl className="flex flex-col overflow-hidden rounded-lg border border-border">
                {u.facts.map((f) => (
                  <div key={f.label} className="grid gap-0.5 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-4">
                    <dt className="text-xs font-semibold text-muted-foreground">{f.label}</dt>
                    <dd className="text-sm leading-relaxed text-foreground">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {u.body.map((p, i) => (
              <p key={i} className="text-pretty text-sm leading-relaxed text-foreground/90">
                {p}
              </p>
            ))}
          </div>

          {u.steps && u.steps.length > 0 && (
            <div className="flex flex-col gap-2.5 rounded-lg bg-secondary/60 p-3.5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ListOrdered className="size-4 text-primary" aria-hidden="true" />
                Kurulum ve kullanım adımları
              </h4>
              <ol className="flex flex-col gap-2">
                {u.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground/90">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold tabular-nums text-primary">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {u.notes && u.notes.length > 0 && (
            <div className="flex flex-col gap-2 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3.5">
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

          {check}
        </div>
      )}
    </article>
  )
}
