'use client'

import Link from 'next/link'
import { useMemo, useState, type ReactNode } from 'react'
import { useRoundAddress } from './use-round-address'
import { ChevronDown, ChevronLeft, ChevronRight, Crown, Eye, Search, Trophy, UserRound, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isDecided, isRealMatch, passedOn, roundLabel, type Bracket, type Match } from '@/lib/bracket'

type RenderPick = (round: number, match: number, m: Match) => ReactNode
type NameOf = (key: string) => string
type State = 'live' | 'done' | 'wait' | 'bye' | 'void' | 'empty'
type Filter = 'all' | 'live' | 'done' | 'wait'
/** `seats` is the table size: above 2 the cards are shared tables that send several players on. */
type Shared = { nameOf: NameOf; closed: boolean; renderPick?: RenderPick; seats: number; me: string | null; watch?: WatchHref }
/** Address of the live table of a match, or null when it has no open table to watch. */
export type WatchHref = (round: number, match: number) => string | null

/** Live match: the button takes anyone straight to its table to watch. */
export function WatchLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex h-7 shrink-0 items-center gap-1 rounded-md bg-destructive px-2 text-[11px] font-bold text-destructive-foreground transition-opacity hover:opacity-90"
    >
      <span className="size-1.5 animate-pulse rounded-full bg-destructive-foreground" aria-hidden="true" />
      <Eye className="size-3.5" aria-hidden="true" />
      İzle
    </Link>
  )
}
type Item = { m: Match; ri: number; mi: number; s: State }

/** Duels are one line each and tables are short cards, so one page always fits on a screen. */
const DUEL_PAGE = 8
const TABLE_PAGE = 4

const isGuest = (raw: string) => raw.startsWith('misafir:')
const cleanName = (raw: string) => (isGuest(raw) ? raw.slice(8) : raw)
const named = (m: Match) => m.players.filter((p): p is string => Boolean(p))

/** The server opens a round only when every earlier one is settled, so a match with its players named may still be waiting. */
const roundIsOpen = (bracket: Bracket, ri: number) => !bracket.rounds.slice(0, ri).some((round) => round.some((m) => !isDecided(m) && m.players.some(Boolean)))

function stateOf(m: Match, open: boolean, closed: boolean): State {
  const real = named(m)
  if (!real.length) return 'empty'
  if (m.bye) return 'bye'
  // A duel slot with a lone player and a winner already written: the other seat stayed empty, the player went through unplayed.
  if (!isRealMatch(m) && m.winner) return 'bye'
  if (m.void) return 'void'
  if (isDecided(m)) return 'done'
  if (!closed && open && isRealMatch(m)) return 'live'
  return 'wait'
}

const inFilter = (s: State, f: Filter) => f === 'all' || (f === 'live' ? s === 'live' : f === 'done' ? s === 'done' || s === 'void' : s === 'wait')

function Badge({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'me' }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded px-1 text-[9px] font-bold uppercase tracking-wider',
        tone === 'me' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}

/** One player in a duel line: winner bold with a crown, loser struck through, the viewer marked. */
function Side({
  player,
  result,
  align,
  absent,
  placeholder,
  ...shared
}: { player: string | null; result: 'win' | 'lose' | 'idle'; align: 'left' | 'right'; absent: boolean; placeholder: string } & Pick<Shared, 'nameOf' | 'me'>) {
  const right = align === 'right'
  if (!player) return <span className={cn('min-w-0 flex-1 truncate italic text-muted-foreground', right && 'text-right')}>{placeholder}</span>
  const name = shared.nameOf(player)
  const mine = shared.me !== null && player === shared.me
  return (
    <span className={cn('flex min-w-0 flex-1 items-center gap-1.5', right && 'flex-row-reverse')}>
      {result === 'win' && <Crown className="size-3.5 shrink-0 text-primary" aria-label="Kazanan" />}
      <span
        className={cn(
          'min-w-0 truncate',
          result === 'win' ? 'font-bold text-foreground' : 'font-medium text-foreground',
          result === 'lose' && 'text-muted-foreground line-through decoration-muted-foreground/60',
        )}
      >
        {name}
      </span>
      {mine && <Badge tone="me">Sen</Badge>}
      {absent && <Badge>gelmedi</Badge>}
    </span>
  )
}

function Middle({ state }: { state: State }) {
  if (state === 'live')
    return (
      <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase text-destructive">
        <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
        Canlı
      </span>
    )
  if (state === 'void') return <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">Oynanmadı</span>
  return <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">{state === 'done' ? 'Bitti' : 'vs'}</span>
}

function DuelLine({ item, caption, closed, ...shared }: { item: Item; caption?: string } & Shared) {
  const { m, ri, mi, s } = item
  const [a, b] = [m.players[0] ?? null, m.players[1] ?? null]
  const resultOf = (p: string | null) => (!p || !m.winner ? ('idle' as const) : m.winner === p ? ('win' as const) : ('lose' as const))
  const placeholder = closed ? 'Belli olmadı' : 'Rakip bekleniyor'
  const mine = shared.me !== null && m.players.includes(shared.me)
  const pick = s === 'empty' ? null : shared.renderPick?.(ri, mi, m)
  const sideProps = { nameOf: shared.nameOf, me: shared.me, placeholder }
  const href = s === 'live' ? (shared.watch?.(ri, mi) ?? null) : null
  return (
    <article
      aria-label={`${caption ?? 'Maç'} ${mi + 1}`}
      className={cn('overflow-hidden rounded-lg border bg-card', s === 'live' ? 'border-destructive/60' : 'border-border', mine && 'ring-2 ring-accent')}
    >
      <div className="flex h-10 items-center gap-2 px-2.5 text-xs">
        <span className="w-9 shrink-0 font-display text-[10px] font-bold tabular-nums text-muted-foreground">
          {caption ? caption : `#${mi + 1}`}
        </span>
        <Side player={a} result={resultOf(a)} align="left" absent={Boolean(a && m.noShow?.includes(a))} {...sideProps} />
        {href ? <WatchLink href={href} /> : <Middle state={s} />}
        <Side player={b} result={resultOf(b)} align="right" absent={Boolean(b && m.noShow?.includes(b))} {...sideProps} />
      </div>
      {pick && <div className="border-t border-border p-2">{pick}</div>}
    </article>
  )
}

/** A shared table: its seats in a two-by-two grid, finishing order when it is played. */
function TableCard({ item, total, caption, closed, ...shared }: { item: Item; total: number; caption?: string } & Shared) {
  const { m, ri, mi, s } = item
  const last = ri === total - 1
  const through = passedOn(m)
  const ranked = Boolean(m.rank?.length)
  const rows: (string | null)[] = ranked ? (m.rank as string[]) : m.bye || m.void ? named(m) : m.players
  const resultOf = (p: string | null) => (!p || (!isDecided(m) && !m.void) ? 'idle' : m.void ? 'lose' : through.includes(p) ? 'win' : 'lose')
  const placeholder = s === 'live' || (ri === 0 && isRealMatch(m)) ? 'Boş koltuk' : closed ? 'Belli olmadı' : 'Bekleniyor'
  const mine = shared.me !== null && m.players.includes(shared.me)
  const pick = s === 'empty' ? null : shared.renderPick?.(ri, mi, m)
  const href = s === 'live' ? (shared.watch?.(ri, mi) ?? null) : null
  return (
    <article
      aria-label={`${caption ?? roundLabel(ri, total)}, masa ${mi + 1}`}
      className={cn('overflow-hidden rounded-lg border bg-card', s === 'live' ? 'border-destructive/60' : 'border-border', mine && 'ring-2 ring-accent')}
    >
      <header className={cn('flex items-center justify-between gap-2 border-b border-border px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground', href ? 'h-9' : 'h-7')}>
        <span className="truncate">
          {caption ? `${caption} · ` : ''}Masa {mi + 1}
        </span>
        {href ? (
          <WatchLink href={href} />
        ) : s === 'live' ? (
          <Middle state="live" />
        ) : (
          <span className={cn(s === 'done' && 'text-primary')}>{s === 'done' ? 'Bitti' : s === 'void' ? 'Oynanmadı' : 'Bekliyor'}</span>
        )}
      </header>
      <ol className="grid grid-cols-2">
        {rows.map((p, pi) => {
          const r = resultOf(p)
          const name = p ? shared.nameOf(p) : placeholder
          return (
            <li
              key={pi}
              className={cn(
                'flex h-7 min-w-0 items-center gap-1.5 border-border px-2.5 text-xs',
                pi % 2 === 0 && 'border-r',
                pi < rows.length - 2 && 'border-b',
                r === 'win' && 'bg-primary/10',
              )}
            >
              {ranked && <span className="w-3 shrink-0 text-[10px] font-bold tabular-nums text-muted-foreground">{pi + 1}</span>}
              <span
                className={cn(
                  'min-w-0 truncate',
                  !p && 'italic text-muted-foreground',
                  r === 'win' && 'font-bold text-foreground',
                  r === 'lose' && 'text-muted-foreground line-through decoration-muted-foreground/60',
                  r === 'idle' && p && 'font-medium text-foreground',
                )}
              >
                {name}
              </span>
              {p && p === shared.me && <Badge tone="me">Sen</Badge>}
              {r === 'win' && <Crown className="ml-auto size-3 shrink-0 text-primary" aria-label={last ? 'Kazanan' : 'Tur atladı'} />}
            </li>
          )
        })}
      </ol>
      {pick && <div className="border-t border-border p-2">{pick}</div>}
    </article>
  )
}

function RoundStrip({
  bracket,
  states,
  active,
  current,
  onPick,
  champion,
  closed,
}: {
  bracket: Bracket
  states: State[][]
  active: number
  current: number
  onPick: (ri: number) => void
  champion: string | null
  closed: boolean
}) {
  const total = bracket.rounds.length
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Turlar">
      {bracket.rounds.map((_, ri) => {
        const list = states[ri]
        const counted = list.filter((s) => s !== 'empty' && s !== 'bye')
        const done = counted.filter((s) => s === 'done' || s === 'void').length
        const live = list.some((s) => s === 'live')
        const selected = ri === active
        return (
          <button
            key={ri}
            type="button"
            onClick={() => onPick(ri)}
            aria-pressed={selected}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors',
              selected ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground hover:bg-secondary',
            )}
          >
            {live && <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-label="Canlı maç var" />}
            {roundLabel(ri, total)}
            <span className="font-medium tabular-nums text-muted-foreground">{counted.length ? `${done}/${counted.length}` : '–'}</span>
            {!live && ri === current && !closed && !selected && <span className="text-[9px] uppercase text-primary">Şimdi</span>}
          </button>
        )
      })}
      <span
        className={cn(
          'flex h-9 min-w-0 max-w-full items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold',
          champion ? 'border-primary bg-primary/10 text-foreground' : 'border-dashed border-border text-muted-foreground',
        )}
      >
        <Trophy className={cn('size-3.5 shrink-0', champion ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
        <span className="truncate">{champion ?? (closed ? 'Şampiyon çıkmadı' : 'Şampiyon')}</span>
      </span>
    </div>
  )
}

function ByeList({ matches, nameOf, me, table }: { matches: Match[]; nameOf: NameOf; me: string | null; table: boolean }) {
  const players = matches.flatMap((m) => (table ? passedOn(m) : m.winner ? [m.winner] : named(m)))
  if (!players.length) return null
  return (
    <details className="group rounded-lg border border-border">
      <summary className="flex h-9 cursor-pointer list-none items-center justify-between gap-2 px-3 text-xs font-bold text-foreground [&::-webkit-details-marker]:hidden">
        <span className="truncate">
          {table ? 'Oynamadan geçenler' : 'Rakipsiz geçenler'}
          <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 tabular-nums text-muted-foreground">{players.length}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto border-t border-border p-3">
        {players.map((p) => (
          <li
            key={p}
            className={cn('rounded-full border px-2 py-0.5 text-xs', p === me ? 'border-accent bg-accent/15 font-bold text-foreground' : 'border-border text-foreground')}
          >
            {nameOf(p)}
          </li>
        ))}
      </ul>
    </details>
  )
}

function Pager({ page, pages, onPage, from, to, count }: { page: number; pages: number; onPage: (p: number) => void; from: number; to: number; count: number }) {
  if (pages <= 1) return null
  const btn = 'flex size-8 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-secondary disabled:opacity-30'
  return (
    <nav className="flex items-center justify-between gap-2" aria-label="Sayfalar">
      <span className="text-xs tabular-nums text-muted-foreground">
        {from}-{to} / {count}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Önceki sayfa">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <span className="min-w-12 text-center text-xs font-bold tabular-nums text-foreground">
          {page + 1} / {pages}
        </span>
        <button type="button" className={btn} onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Sonraki sayfa">
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}

function ItemList({ items, total, page, onPage, withCaption, empty, ...shared }: { items: Item[]; total: number; page: number; onPage: (p: number) => void; withCaption?: boolean; empty: string } & Shared) {
  const table = shared.seats > 2
  const size = table ? TABLE_PAGE : DUEL_PAGE
  const pages = Math.max(1, Math.ceil(items.length / size))
  const safe = Math.min(page, pages - 1)
  const slice = items.slice(safe * size, safe * size + size)
  if (!items.length) return <p className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="flex flex-col gap-2">
      <ol className="grid grid-cols-1 gap-1.5 @2xl:grid-cols-2">
        {slice.map((item) => {
          const caption = withCaption ? roundLabel(item.ri, total) : undefined
          return (
            <li key={`${item.ri}-${item.mi}`}>
              {table ? <TableCard item={item} total={total} caption={caption} {...shared} /> : <DuelLine item={item} caption={caption} {...shared} />}
            </li>
          )
        })}
      </ol>
      <Pager page={safe} pages={pages} onPage={onPage} from={safe * size + 1} to={Math.min(items.length, safe * size + size)} count={items.length} />
    </div>
  )
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Hepsi' },
  { id: 'live', label: 'Canlı' },
  { id: 'done', label: 'Biten' },
  { id: 'wait', label: 'Bekleyen' },
]

export function BracketView({
  bracket,
  names = {},
  closed = false,
  renderPick,
  me = null,
  watch,
}: {
  bracket: Bracket
  names?: Record<string, string>
  closed?: boolean
  renderPick?: RenderPick
  /** Live matches get an "İzle" button that opens their table. */
  watch?: WatchHref
  /** The viewer's key: their matches are marked and "Benim maçlarım" shows them. */
  me?: string | null
}) {
  const total = bracket.rounds.length
  const seats = bracket.seats ?? 2
  const table = seats > 2
  const nameOf: NameOf = (key) => cleanName(names[key] ?? key)
  const final = bracket.rounds[total - 1]?.[0]
  const champion = final?.winner ? nameOf(final.winner) : null
  const shared: Shared = { nameOf, closed, renderPick, seats, me, watch }

  const states = useMemo(() => bracket.rounds.map((round, ri) => round.map((m) => stateOf(m, roundIsOpen(bracket, ri), closed))), [bracket, closed])
  const firstOpen = bracket.rounds.findIndex((r) => r.some((m) => isRealMatch(m) && !isDecided(m)))
  const current = firstOpen === -1 ? Math.max(0, total - 1) : firstOpen
  const [active, setActive] = useRoundAddress(total, current)

  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)

  const players = new Set(named({ players: bracket.rounds.flat().flatMap((m) => m.players), winner: null })).size
  const inBracket = me !== null && bracket.rounds.some((r) => r.some((m) => m.players.includes(me)))
  const roundStates = states[active] ?? []
  const counts: Record<Filter, number> = {
    all: roundStates.filter((s) => s !== 'bye' && s !== 'empty').length,
    live: roundStates.filter((s) => s === 'live').length,
    done: roundStates.filter((s) => s === 'done' || s === 'void').length,
    wait: roundStates.filter((s) => s === 'wait').length,
  }
  const searching = query.trim().length > 0
  const unit = table ? 'masa' : 'maç'

  const round = bracket.rounds[active] ?? []
  const roundItems: Item[] = round.map((m, mi) => ({ m, mi, ri: active, s: roundStates[mi] })).filter(({ s }) => s !== 'bye' && s !== 'empty' && inFilter(s, filter))
  const byes = round.filter((_, mi) => roundStates[mi] === 'bye')
  const waiting = round.filter((_, mi) => roundStates[mi] === 'empty').length

  const q = query.trim().toLocaleLowerCase('tr')
  const pathItems: Item[] = searching
    ? bracket.rounds.flatMap((r, ri) =>
        r
          .map((m, mi) => ({ m, mi, ri, s: states[ri][mi] }))
          .filter(({ m, s }) => s !== 'empty' && named(m).some((p) => p === query || nameOf(p).toLocaleLowerCase('tr').includes(q))),
      )
    : []

  const reset = () => setPage(0)

  return (
    <div className="@container flex w-full min-w-0 flex-col gap-2.5">
      <p className="text-xs text-muted-foreground">
        {players} oyuncu · {total} tur{table ? ` · ${seats} kişilik masalar` : ''}
        {!closed && firstOpen !== -1 ? ` · Şu an ${roundLabel(current, total).toLocaleLowerCase('tr')}` : ''}
      </p>

      <RoundStrip
        bracket={bracket}
        states={states}
        active={active}
        current={current}
        onPick={(ri) => {
          setActive(ri)
          setFilter('all')
          setQuery('')
          reset()
        }}
        champion={champion}
        closed={closed}
      />

      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        {!searching ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Süzgeç">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => {
                  setFilter(f.id)
                  reset()
                }}
                disabled={f.id !== 'all' && counts[f.id] === 0}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors disabled:opacity-40',
                  filter === f.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {f.id === 'live' && <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />}
                {f.label}
                <span className="tabular-nums opacity-70">{counts[f.id]}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs font-bold text-foreground">{query === me ? 'Turnuvadaki maçların' : 'Oyuncunun maçları'}</p>
        )}
        <div className="flex items-center gap-1.5">
          {inBracket && (
            <button
              type="button"
              onClick={() => {
                setQuery(query === me ? '' : (me as string))
                reset()
              }}
              aria-pressed={query === me}
              className={cn(
                'flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors',
                query === me ? 'border-accent bg-accent/15 text-foreground' : 'border-border text-foreground hover:bg-secondary',
              )}
            >
              <UserRound className="size-3.5" aria-hidden="true" />
              Benim maçlarım
            </button>
          )}
          <label className="relative flex h-8 min-w-0 flex-1 items-center @2xl:w-52 @2xl:flex-none">
            <span className="sr-only">Oyuncu ara</span>
            <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query === me ? nameOf(me as string) : query}
              onChange={(e) => {
                setQuery(e.target.value)
                reset()
              }}
              placeholder="Oyuncu ara"
              className="h-full w-full rounded-lg border border-border bg-background pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            {searching && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  reset()
                }}
                className="absolute right-1.5 rounded p-1 text-muted-foreground hover:text-foreground"
                aria-label="Aramayı temizle"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
        </div>
      </div>

      {searching ? (
        <ItemList items={pathItems} total={total} page={page} onPage={setPage} withCaption empty="Bu adla bir oyuncu bulunamadı." {...shared} />
      ) : (
        <>
          <ItemList
            items={roundItems}
            total={total}
            page={page}
            onPage={setPage}
            empty={
              waiting && filter === 'all'
                ? `Bu turun ${waiting} ${unit}ı önceki tur bitince belli olur.`
                : filter === 'all'
                  ? 'Bu turda oynanacak maç kalmadı.'
                  : 'Bu süzgece uyan maç yok.'
            }
            {...shared}
          />
          {roundItems.length > 0 && waiting > 0 && filter === 'all' && (
            <p className="text-xs text-muted-foreground">
              {waiting} {unit} daha önceki tur bitince belli olacak.
            </p>
          )}
          <ByeList matches={byes} nameOf={nameOf} me={me} table={table} />
        </>
      )}
    </div>
  )
}
