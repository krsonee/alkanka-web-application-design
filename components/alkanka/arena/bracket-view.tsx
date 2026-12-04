'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useRoundAddress } from './use-round-address'
import { ChevronDown, Crown, GitBranch, LayoutGrid, Search, Trophy, UserRound, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isDecided, isRealMatch, passedOn, roundLabel, type Bracket, type Match } from '@/lib/bracket'

type RenderPick = (round: number, match: number, m: Match) => ReactNode
type NameOf = (key: string) => string
type State = 'live' | 'done' | 'wait' | 'bye' | 'void' | 'empty'
type Filter = 'all' | 'live' | 'done' | 'wait'
/** `seats` is the table size: above 2 the cards are shared tables that send several players on. */
type Shared = { nameOf: NameOf; closed: boolean; renderPick?: RenderPick; seats: number; me: string | null }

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

function StatusTag({ state, table }: { state: State; table: boolean }) {
  if (state === 'live')
    return (
      <span className="flex items-center gap-1 text-destructive">
        <span className="size-1.5 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
        Canlı
      </span>
    )
  if (state === 'done') return <span className="text-primary">Bitti</span>
  if (state === 'void') return <span>{table ? 'Masa oynanmadı' : 'Kimse gelmedi'}</span>
  if (state === 'bye') return <span className="text-primary">Tur atladı</span>
  return <span>Bekliyor</span>
}

function Initial({ name, win }: { name: string; win: boolean }) {
  return (
    <span
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-full font-display text-[10px] font-bold',
        win ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
      )}
      aria-hidden="true"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

function Row({
  player,
  place,
  result,
  nameOf,
  me,
  absent,
  winLabel,
  placeholder,
  dense,
}: {
  player: string | null
  place?: string
  result: 'win' | 'lose' | 'idle'
  nameOf: NameOf
  me: string | null
  absent: boolean
  winLabel: string
  placeholder: string
  dense?: boolean
}) {
  const h = dense ? 'h-7' : 'h-8'
  if (!player) {
    return (
      <div className={cn('flex items-center gap-2 px-2.5 text-xs italic text-muted-foreground', h)}>
        <span className="size-5 shrink-0 rounded-full border border-dashed border-border" aria-hidden="true" />
        <span className="truncate">{placeholder}</span>
      </div>
    )
  }
  const name = nameOf(player)
  const mine = me !== null && player === me
  return (
    <div className={cn('relative flex items-center gap-2 px-2.5 text-xs', h, result === 'win' && 'bg-primary/10', mine && 'bg-accent/15')}>
      {result === 'win' && <span className="absolute inset-y-1 left-0 w-0.5 rounded-r bg-primary" aria-hidden="true" />}
      {place && <span className="w-4 shrink-0 text-right font-display text-[10px] font-bold tabular-nums text-muted-foreground">{place}</span>}
      <Initial name={name} win={result === 'win'} />
      <span
        className={cn(
          'min-w-0 flex-1 truncate',
          result === 'win' ? 'font-bold text-foreground' : 'font-medium text-foreground',
          result === 'lose' && 'text-muted-foreground line-through decoration-muted-foreground/60',
        )}
      >
        {name}
      </span>
      {mine && <span className="shrink-0 rounded bg-accent px-1 text-[9px] font-bold uppercase tracking-wider text-accent-foreground">Sen</span>}
      {isGuest(player) && <span className="shrink-0 rounded bg-secondary px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">misafir</span>}
      {absent && <span className="shrink-0 rounded bg-secondary px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">gelmedi</span>}
      {result === 'win' && <Crown className="size-3.5 shrink-0 text-primary" aria-label={winLabel} />}
    </div>
  )
}

function MatchCard({
  m,
  ri,
  mi,
  total,
  state,
  nameOf,
  closed,
  renderPick,
  seats,
  me,
  dense,
  caption,
}: { m: Match; ri: number; mi: number; total: number; state: State; dense?: boolean; caption?: string } & Shared) {
  const table = seats > 2
  const last = ri === total - 1
  const through = passedOn(m)
  // A finished shared table lists its players as they finished. One that was not played lists only the players named for it.
  const rows: (string | null)[] = !table ? m.players : m.rank?.length ? m.rank : m.bye || m.void ? named(m) : m.players
  const resultOf = (p: string | null) => {
    if (!p) return 'idle' as const
    if (!table) return !m.winner ? ('idle' as const) : m.winner === p ? ('win' as const) : ('lose' as const)
    if (m.void) return 'lose' as const
    if (!isDecided(m)) return 'idle' as const
    return through.includes(p) ? ('win' as const) : ('lose' as const)
  }
  const placeholder = table ? (state === 'live' || (ri === 0 && isRealMatch(m)) ? 'Boş koltuk (bot oturur)' : closed ? 'Belli olmadı' : 'Bekleniyor') : closed ? 'Belli olmadı' : 'Rakip bekleniyor'
  const mine = me !== null && m.players.includes(me)
  const pick = state === 'empty' ? null : renderPick?.(ri, mi, m)
  return (
    <article
      aria-label={`${caption ?? roundLabel(ri, total)}, ${table ? 'masa' : 'maç'} ${mi + 1}`}
      className={cn(
        'overflow-hidden rounded-lg border bg-card',
        state === 'live' ? 'border-destructive/60' : m.winner && last ? 'border-primary' : 'border-border',
        mine && 'ring-2 ring-accent',
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        <span className="truncate">
          {caption ? `${caption} · ` : ''}
          {table ? 'Masa' : 'Maç'} {mi + 1}
        </span>
        <StatusTag state={state} table={table} />
      </header>
      <div className="divide-y divide-border">
        {rows.map((p, pi) => (
          <Row
            key={pi}
            player={p}
            place={table && m.rank?.length ? `${pi + 1}.` : undefined}
            result={resultOf(p)}
            nameOf={nameOf}
            me={me}
            absent={Boolean(p && m.noShow?.includes(p))}
            winLabel={table && !last ? 'Tur atladı' : 'Kazanan'}
            placeholder={placeholder}
            dense={dense}
          />
        ))}
      </div>
      {pick && <div className="border-t border-border p-2">{pick}</div>}
    </article>
  )
}

function ChampionTile({ champion, closed }: { champion: string | null; closed: boolean }) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2',
        champion ? 'border-primary bg-primary/10' : 'border-dashed border-border',
      )}
    >
      <Trophy className={cn('size-5 shrink-0', champion ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
      <span className="flex min-w-0 flex-col">
        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Şampiyon</span>
        <span className={cn('break-words font-display text-sm font-bold leading-tight', champion ? 'text-foreground' : 'text-muted-foreground')}>
          {champion ?? (closed ? 'Çıkmadı' : 'Belli olacak')}
        </span>
      </span>
    </div>
  )
}

function RoundSteps({
  bracket,
  states,
  active,
  current,
  onPick,
  champion,
  closed,
  table,
}: {
  bracket: Bracket
  states: State[][]
  active: number
  current: number
  onPick: (ri: number) => void
  champion: string | null
  closed: boolean
  table: boolean
}) {
  const total = bracket.rounds.length
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(6.5rem, 1fr))' }}>
      {bracket.rounds.map((_, ri) => {
        const list = states[ri]
        const counted = list.filter((s) => s !== 'empty' && s !== 'bye')
        const done = counted.filter((s) => s === 'done' || s === 'void').length
        const live = list.some((s) => s === 'live')
        const selected = ri === active
        const share = counted.length ? done / counted.length : list.length && list.every((s) => s === 'bye') ? 1 : 0
        return (
          <button
            key={ri}
            type="button"
            onClick={() => onPick(ri)}
            aria-pressed={selected}
            className={cn(
              'flex min-w-0 flex-col gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors',
              selected ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
            )}
          >
            <span className="flex items-center justify-between gap-1">
              <span className={cn('truncate text-xs font-bold', selected ? 'text-primary' : 'text-foreground')}>{roundLabel(ri, total)}</span>
              {live && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-destructive" aria-label="Canlı maç var" />}
              {!live && ri === current && !closed && <span className="shrink-0 text-[9px] font-bold uppercase text-primary">Şimdi</span>}
            </span>
            <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
              {counted.length ? `${done}/${counted.length} ${table ? 'masa' : 'maç'}` : list.some((s) => s === 'bye') ? 'Hepsi tur atladı' : 'Henüz belli değil'}
            </span>
            <span className="h-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(share * 100)}%` }} />
            </span>
          </button>
        )
      })}
      <ChampionTile champion={champion} closed={closed} />
    </div>
  )
}

function ByeList({ matches, nameOf, me, table }: { matches: Match[]; nameOf: NameOf; me: string | null; table: boolean }) {
  const players = matches.flatMap((m) => (table ? passedOn(m) : m.winner ? [m.winner] : named(m)))
  if (!players.length) return null
  return (
    <details className="group rounded-lg border border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold text-foreground [&::-webkit-details-marker]:hidden">
        <span>
          {table ? 'Masası dolmadığı için oynamadan geçenler' : 'Rakibi olmadığı için doğrudan geçenler'}
          <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 tabular-nums text-muted-foreground">{players.length}</span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="flex flex-wrap gap-1.5 border-t border-border p-3">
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

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Hepsi' },
  { id: 'live', label: 'Canlı' },
  { id: 'done', label: 'Biten' },
  { id: 'wait', label: 'Bekleyen' },
]

function RoundBoard({ bracket, states, ri, filter, ...shared }: { bracket: Bracket; states: State[][]; ri: number; filter: Filter } & Shared) {
  const total = bracket.rounds.length
  const round = bracket.rounds[ri] ?? []
  const table = shared.seats > 2
  const byes = round.filter((_, mi) => states[ri][mi] === 'bye')
  const shown = round.map((m, mi) => ({ m, mi, s: states[ri][mi] })).filter(({ s }) => s !== 'bye' && s !== 'empty' && inFilter(s, filter))
  const waiting = round.filter((_, mi) => states[ri][mi] === 'empty').length

  return (
    <div className="flex flex-col gap-3">
      <ByeList matches={byes} nameOf={shared.nameOf} me={shared.me} table={table} />
      {shown.length > 0 ? (
        <ol className={cn('grid grid-cols-1 gap-2 @lg:grid-cols-2', table ? '@4xl:grid-cols-3' : '@3xl:grid-cols-3 @6xl:grid-cols-4')}>
          {shown.map(({ m, mi, s }) => (
            <li key={`${ri}-${mi}`}>
              <MatchCard m={m} ri={ri} mi={mi} total={total} state={s} {...shared} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {waiting && filter === 'all'
            ? `Bu turun ${waiting} ${table ? 'masası' : 'maçı'} önceki tur bitince belli olur.`
            : filter === 'all'
              ? 'Bu turda oynanacak maç kalmadı.'
              : 'Bu süzgece uyan maç yok.'}
        </p>
      )}
      {shown.length > 0 && waiting > 0 && filter === 'all' && (
        <p className="text-xs text-muted-foreground">
          {waiting} {table ? 'masa' : 'maç'} daha önceki tur bitince belli olacak.
        </p>
      )}
    </div>
  )
}

function PlayerPath({ bracket, states, query, ...shared }: { bracket: Bracket; states: State[][]; query: string } & Shared) {
  const total = bracket.rounds.length
  const q = query.trim().toLocaleLowerCase('tr')
  const hits = bracket.rounds.flatMap((round, ri) =>
    round
      .map((m, mi) => ({ m, mi, ri, s: states[ri][mi] }))
      .filter(({ m, s }) => s !== 'empty' && named(m).some((p) => p === q || shared.nameOf(p).toLocaleLowerCase('tr').includes(q))),
  )
  if (!hits.length) return <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">Bu adla bir oyuncu bulunamadı.</p>
  return (
    <ol className="grid grid-cols-1 gap-2 @lg:grid-cols-2 @3xl:grid-cols-3">
      {hits.slice(0, 40).map(({ m, mi, ri, s }) => (
        <li key={`${ri}-${mi}`}>
          <MatchCard m={m} ri={ri} mi={mi} total={total} state={s} caption={roundLabel(ri, total)} {...shared} />
        </li>
      ))}
    </ol>
  )
}

/** Duel brackets only: every match is half as tall as the one it feeds, so the connector lines meet in the middle. */
function TreeBoard({ bracket, states, start, champion, ...shared }: { bracket: Bracket; states: State[][]; start: number; champion: string | null } & Shared) {
  const total = bracket.rounds.length
  const base = 72
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-2">
      <div className="flex min-w-max">
        {bracket.rounds.slice(start).map((round, k) => {
          const ri = start + k
          const last = ri === total - 1
          return (
            <section key={ri} aria-label={roundLabel(ri, total)} className="flex flex-col">
              <h5 className={cn('px-3 pb-2 text-[11px] font-bold uppercase tracking-wider', last ? 'text-primary' : 'text-muted-foreground')}>{roundLabel(ri, total)}</h5>
              <ol className="flex flex-col">
                {round.map((m, mi) => {
                  const s = states[ri][mi]
                  return (
                    <li key={mi} className="relative flex w-52 items-center px-3" style={{ height: base * 2 ** k }}>
                      {k > 0 && <span className="absolute left-0 top-1/2 h-px w-3 bg-border" aria-hidden="true" />}
                      {!last && (
                        <>
                          <span className="absolute right-0 top-1/2 h-px w-3 bg-border" aria-hidden="true" />
                          <span className={cn('absolute right-0 w-px bg-border', mi % 2 === 0 ? 'top-1/2 bottom-0' : 'top-0 bottom-1/2')} aria-hidden="true" />
                        </>
                      )}
                      <div className={cn('flex-1', (s === 'empty' || s === 'bye') && 'opacity-60')}>
                        <MatchCard m={m} ri={ri} mi={mi} total={total} state={s} dense {...shared} />
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
        <section aria-label="Şampiyon" className="flex flex-col">
          <h5 className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-primary">Şampiyon</h5>
          <div className="relative flex flex-1 items-center px-3">
            <span className="absolute left-0 top-1/2 h-px w-3 bg-primary/60" aria-hidden="true" />
            <div className="w-44">
              <ChampionTile champion={champion} closed={shared.closed} />
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export function BracketView({
  bracket,
  names = {},
  closed = false,
  renderPick,
  me = null,
}: {
  bracket: Bracket
  names?: Record<string, string>
  closed?: boolean
  renderPick?: RenderPick
  /** The viewer's key: their matches are marked and "Benim yolum" shows them. */
  me?: string | null
}) {
  const total = bracket.rounds.length
  const seats = bracket.seats ?? 2
  const table = seats > 2
  const nameOf: NameOf = (key) => cleanName(names[key] ?? key)
  const final = bracket.rounds[total - 1]?.[0]
  const champion = final?.winner ? nameOf(final.winner) : null
  const shared: Shared = { nameOf, closed, renderPick, seats, me }

  const states = useMemo(() => bracket.rounds.map((round, ri) => round.map((m) => stateOf(m, roundIsOpen(bracket, ri), closed))), [bracket, closed])
  const firstOpen = bracket.rounds.findIndex((r) => r.some((m) => isRealMatch(m) && !isDecided(m)))
  const current = firstOpen === -1 ? Math.max(0, total - 1) : firstOpen
  const [active, setActive] = useRoundAddress(total, current)

  const [view, setView] = useState<'rounds' | 'tree'>('rounds')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  // A big draw starts the tree at the last 16 so the page does not run for screens; earlier rounds are one tap away.
  const [start, setStart] = useState(() => Math.max(0, Math.min(current, total - 4)))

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
  const tree = view === 'tree' && !table

  return (
    <div className="@container flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        {players} oyuncu · {total} tur{table ? ` · ${seats} kişilik masalar` : ''}
        {!closed && firstOpen !== -1 ? ` · Şu an ${roundLabel(current, total).toLocaleLowerCase('tr')}` : ''}
      </p>

      <RoundSteps
        bracket={bracket}
        states={states}
        active={active}
        current={current}
        onPick={(ri) => {
          setActive(ri)
          setFilter('all')
          setQuery('')
          if (tree) setStart(Math.min(ri, total - 1))
        }}
        champion={champion}
        closed={closed}
        table={table}
      />

      <div className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {!table && (
            <div className="hidden rounded-lg border border-border p-0.5 @2xl:flex" role="group" aria-label="Görünüm">
              {(
                [
                  ['rounds', 'Turlar', LayoutGrid],
                  ['tree', 'Ağaç', GitBranch],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition-colors',
                    view === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          )}
          {!searching && (
            <div className={cn('flex flex-wrap gap-1.5', tree && '@2xl:hidden')} role="group" aria-label="Süzgeç">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  disabled={f.id !== 'all' && counts[f.id] === 0}
                  className={cn(
                    'flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-40',
                    filter === f.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f.id === 'live' && <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />}
                  {f.label}
                  <span className="tabular-nums opacity-70">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {inBracket && (
            <button
              type="button"
              onClick={() => setQuery(query === me ? '' : (me as string))}
              aria-pressed={query === me}
              className={cn(
                'flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors',
                query === me ? 'border-accent bg-accent/15 text-foreground' : 'border-border text-foreground hover:bg-secondary',
              )}
            >
              <UserRound className="size-3.5" aria-hidden="true" />
              Benim yolum
            </button>
          )}
          <label className="relative flex h-8 min-w-0 flex-1 items-center @2xl:w-52 @2xl:flex-none">
            <span className="sr-only">Oyuncu ara</span>
            <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query === me ? nameOf(me as string) : query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Oyuncu ara"
              className="h-full w-full rounded-lg border border-border bg-background pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            {searching && (
              <button type="button" onClick={() => setQuery('')} className="absolute right-1.5 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Aramayı temizle">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
        </div>
      </div>

      {searching ? (
        <section aria-label="Oyuncunun maçları" className="flex flex-col gap-2">
          <h5 className="text-xs font-bold text-foreground">{query === me ? 'Turnuvadaki yolun' : 'Oyuncunun maçları'}</h5>
          <PlayerPath bracket={bracket} states={states} query={query} {...shared} />
        </section>
      ) : (
        <>
          <div className={cn(tree && '@2xl:hidden')}>
            <RoundBoard bracket={bracket} states={states} ri={active} filter={filter} {...shared} />
          </div>
          {tree && (
            <div className="hidden flex-col gap-2 @2xl:flex">
              {total > 4 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted-foreground">Şemayı başlat:</span>
                  {bracket.rounds.slice(0, total - 1).map((_, ri) => (
                    <button
                      key={ri}
                      type="button"
                      aria-pressed={start === ri}
                      onClick={() => setStart(ri)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 font-semibold transition-colors',
                        start === ri ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {roundLabel(ri, total)}
                    </button>
                  ))}
                </div>
              )}
              <TreeBoard bracket={bracket} states={states} start={start} champion={champion} {...shared} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
