'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import useSWR, { useSWRConfig } from 'swr'
import { ArrowLeft, Check, Clock, Coins, Eye, Flag, Loader2, LogOut, Plus, Swords, Trophy, Users, X } from 'lucide-react'
import { ARENA_META, TURN_SECONDS, botFillSeconds, isFullPotGame, tablePot, type ArenaGame, type ArenaGameSettings } from '@/lib/arena'
import { TableChat } from './table-chat'
import { useEscape } from '@/lib/use-escape'
import { MobileTableChat } from './mobile-table-chat'
import { VoiceChat } from './voice-chat'
import { FitToScreen } from './fit-to-screen'
import { LandscapeFit } from './landscape-fit'
import { useTurnAlert } from './use-turn-alert'
import { cn } from '@/lib/utils'
import { claimTableTimeout, closeTable, leaveGameTable, openTable, playBotsNow, playMove, sitAtTable, startTableWithBots } from '@/app/actions/arena'
import { InviteButton } from './invite-button'
import { GameResultCard } from './game-result-card'
import { MatchRecapBlock, useMatchRecap } from './match-recap'
import { formatAC, usePoints } from '../points-context'
import { useIdle } from '../use-idle'
import type { Remote, RemoteAction } from './remote'
import { TavlaPvp } from './tavla'
import { OkeyPvp } from './okey-pvp'
import { Okey101Pvp } from './okey101-pvp'
import { GameErrorBoundary } from './game-error-boundary'
import { BatakPvp } from './batak-pvp'
import { BATAK_RULE_OPTIONS, BATAK_VARIANTS, type BatakRules, type BatakVariant } from '@/lib/games/batak'
import { MonopolyPvp } from './monopoly-pvp'
import { PistiFinalScore, PistiPvp } from './pisti-pvp'
import { PapazPvp } from './papaz-pvp'
import { DEFAULT_PISTI_RULES, PISTI_RULE_OPTIONS, PISTI_TARGETS, pistiRulesToList, type PistiRules } from '@/lib/games/pisti'
import { PAPAZ_RULE_OPTIONS, type PapazRules } from '@/lib/games/papaz'
import { MONO_RULE_OPTIONS, type MonoRules } from '@/lib/games/monopoly'
import { Bilardo } from './bilardo'
import { BlackjackDuel } from './blackjack'
import { RouletteDuel } from './roulette'
import { HeadGame } from './head-game'
import { useDuelLink } from './duel-link'
import { MemberRank } from '../kp/member-rank'
import { playSound } from '@/lib/sound'
import { SoundToggle, actionSound } from './sound-toggle'
import { useTableSounds } from './use-table-sounds'
import { useTableEvents } from './use-table-events'
import { optimisticState } from '@/lib/pvp/optimistic'
import { TableThemeField, TableThemeScope } from './table-theme'
import { arenaThemeGame } from '@/lib/table-themes'
import { TableSetupWizard } from './table-setup-wizard'
import { PlayChooser, type PlayTab } from './play-chooser'
import { isWizardGame, wizardEnabledFor, type SetupConfig } from '@/lib/home-v2-shared'
import { MATCH_END_LABEL, type MatchEnd, type MyMatch, type TableTour } from '@/lib/tournaments-shared'
import { Countdown, useSecondsLeft } from './tournament-countdown'

type PlayerInfo = { id: string; name: string; seat: number; bot?: boolean }
export type TableSummary = {
  id: string
  game: string
  stake: number
  seats: number
  team: boolean
  bots: number
  rounds?: number | null
  variant?: string | null
  extras?: string[] | null
  /** Opened with "Bota karşı hemen oyna": every other seat is a bot. */
  solo?: boolean
  /** Opened with "Hemen eşleş": empty seats go to bots after a short wait. */
  quick?: boolean
  winners: string[]
  spectator: boolean
  status: 'bekliyor' | 'oynaniyor' | 'bitti' | 'iptal'
  players: PlayerInfo[]
  version: number
  winnerId: string | null
  tournamentId: number | null
  roundNo: number | null
  /** Tournament title and round name; missing on tournament tables opened before these were stored. */
  tour?: TableTour | null
  /** Tournament tables: the move clock runs once both players have sat down. */
  ready?: boolean
  /** How a tournament table closed when it was not simply played to the end. */
  how?: MatchEnd | null
  /** Tournament tables: the players who have sat down so far. */
  arrived?: string[]
  /** Shared tournament tables: why the viewer is out of a table they were named for. */
  outHow?: MatchEnd | null
  /** Shared tournament tables: how the table finished, best first. */
  rank?: { id: string; name: string }[] | null
  updatedAt: string
  paused?: boolean
  /** Milliseconds until the okey bot on turn moves; only the table poll sends it. */
  botDueMs?: number | null
  seat: number
  turn: number | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any
  ambient?: boolean
}
type LobbyData = {
  open: TableSummary[]
  mine: TableSummary[]
  tournament: MyMatch[]
}

const fetcher = async (url: string) => {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Yüklenemedi')
  return r.json()
}

const DUEL = ['blackjack', 'rulet', 'kafa-topu', 'kafa-basketbolu']

/*
  A spectator cannot touch the table, but a window the table opens over itself (a hand's score, a round's result)
  is theirs to read and close: without this its "Devam" button is as dead as the cards under it. `data-watcher`
  marks the few controls that only move the watcher's own screen (turn the phone, leave the table).
*/
const WATCH_ONLY = 'pointer-events-none [&_[role=dialog]]:pointer-events-auto [&_[data-watcher]]:pointer-events-auto'
const SEAT_GAME_RULES: Record<string, { seats: number[]; rounds: number[] }> = {
  okey101: { seats: [4], rounds: [1, 3, 5] },
  batak: { seats: [4], rounds: [31, 1, 51, 101] },
  monopoly: { seats: [2, 3, 4, 5, 6, 7, 8], rounds: [999, 50, 30] },
  pisti: { seats: [2, 4], rounds: [] },
  papaz: { seats: [2, 3, 4, 5, 6], rounds: [] },
}

export function TableLobby({
  game,
  settings,
  rules,
  invitedId = null,
  initialStake,
  setup,
  openWizard = false,
  onRoomClosed,
}: {
  game: ArenaGame
  settings: ArenaGameSettings
  rules: string[]
  invitedId?: string | null
  initialStake?: number
  setup?: SetupConfig
  openWizard?: boolean
  /** Leaving a table goes back to the game's main lobby instead of this table list. */
  onRoomClosed?: () => void
}) {
  const { member, points, requireLogin, refresh } = usePoints()
  const [wizardOpen, setWizardOpen] = useState(openWizard)
  const [botSetup, setBotSetup] = useState(false)
  const [playTab, setPlayTab] = useState<PlayTab>('kanka')
  const [activeId, setActiveIdState] = useState<string | null>(null)
  // The open table lives in the URL so a page refresh drops the player straight back into it.
  const setActiveId = useCallback((id: string | null) => {
    setActiveIdState(id)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('masa', id)
    else url.searchParams.delete('masa')
    window.history.replaceState(window.history.state, '', url)
  }, [])
  useEffect(() => {
    const id = new URL(window.location.href).searchParams.get('masa')
    if (id && /^[\w-]{1,64}$/.test(id)) setActiveIdState(id)
  }, [])
  const [stake, setStake] = useState(initialStake && settings.bets.includes(initialStake) ? initialStake : (settings.bets[0] ?? 25))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [betFilter, setBetFilter] = useState<number | null>(null)
  const isOkey = game === 'okey'
  const seats = 4
  const [teamMode, setTeamMode] = useState<boolean | null>(null)
  const [bots, setBots] = useState(3)
  const seatRule = SEAT_GAME_RULES[game]
  const [seatSeats, setSeatSeats] = useState(seatRule ? (seatRule.seats.includes(4) ? 4 : seatRule.seats[seatRule.seats.length - 1]) : 4)
  // A new table starts against bots so nobody is left waiting; fewer bots leaves seats open for kankas.
  const [seatBots, setSeatBots] = useState(seatSeats - 1)
  const [seatRounds, setSeatRounds] = useState(seatRule?.rounds[0] ?? 0)
  const [batakVariant, setBatakVariant] = useState<BatakVariant>('klasik')
  const [batakExtras, setBatakExtras] = useState<(keyof BatakRules)[]>(['batma'])
  const batakRuleList = BATAK_RULE_OPTIONS.filter((o) => o.variants.includes(batakVariant))
  const [pistiTarget, setPistiTarget] = useState('151')
  const [pistiTeam, setPistiTeam] = useState(true)
  const [pistiExtras, setPistiExtras] = useState<(keyof PistiRules)[]>(pistiRulesToList(DEFAULT_PISTI_RULES))
  const [papazExtras, setPapazExtras] = useState<(keyof PapazRules)[]>([])
  const [monoExtras, setMonoExtras] = useState<(keyof MonoRules)[]>([])
  const [okey101Team, setOkey101Team] = useState(false)
  const [tavlaRounds, setTavlaRounds] = useState('1')
  const [okeyPoints, setOkeyPoints] = useState('0')
  const isTavla = game === 'tavla'
  const tavlaHold = isTavla && tavlaRounds === '1' ? stake * 2 : 0
  const humanSeats = seatRule ? seatSeats - seatBots : isOkey ? seats - (seats === 4 ? bots : 0) : 2
  const formPot = tablePot(game, stake, settings.commission, { humans: humanSeats, bots: seatRule ? seatBots : isOkey && seats === 4 ? bots : 0 })
  const tableOptions = seatRule
    ? {
        seats: seatSeats,
        bots: seatBots,
        ...(seatRounds ? { rounds: seatRounds } : {}),
        ...(game === 'batak'
          ? { variant: batakVariant, extras: batakExtras.filter((k) => batakRuleList.some((o) => o.key === k)) }
          : game === 'pisti'
            ? { variant: pistiTarget, team: seatSeats === 4 && pistiTeam, extras: pistiExtras }
            : game === 'papaz'
              ? { extras: papazExtras }
              : game === 'monopoly'
              ? { extras: monoExtras }
              : game === 'okey101'
              ? { team: seatSeats === 4 && okey101Team }
              : {}),
      }
    : isOkey
      ? { seats, team: teamMode ?? false, bots: seats === 4 ? bots : 0, ...(okeyPoints !== '0' ? { rounds: Number(okeyPoints) } : {}) }
      : isTavla
        ? { rounds: Number(tavlaRounds) }
        : undefined
  const lobbyIdle = useIdle()
  const lobbyKey = `/api/tables?game=${game}`
  const { data, mutate } = useSWR<LobbyData>(activeId ? null : lobbyKey, fetcher, {
    refreshInterval: lobbyIdle ? 30000 : 6000,
  })
  const { mutate: mutateCache } = useSWRConfig()
  // Tables this player already finished or left: they must not resurface as an "active" table or a stale invite.
  const [doneIds, setDoneIds] = useState<string[]>([])

  const run = async (fn: () => Promise<{ ok: boolean; error?: string; id?: string }>) => {
    if (!requireLogin()) return
    setBusy(true)
    setError(null)
    const res = await fn()
    setBusy(false)
    refresh()
    if (!res.ok) setError(res.error ?? 'Bir hata oluştu.')
    return res
  }

  if (activeId) {
    const leaveRoom = (done?: boolean) => {
      const id = activeId
      if (done) setDoneIds((ids) => (ids.includes(id) ? ids : [...ids, id]))
      setActiveId(null)
      // The lobby list is paused while a table is open, so its cached copy still lists the table that was just left.
      void mutateCache<LobbyData>(lobbyKey, (d) => (d && done ? { ...d, mine: d.mine.filter((t) => t.id !== id) } : d), { revalidate: true })
      onRoomClosed?.()
    }
    return <TableRoom key={activeId} id={activeId} onLeave={leaveRoom} onReplay={setActiveId} />
  }

  const wizardOn = wizardEnabledFor(setup, game)
  if (botSetup && setup && isWizardGame(game)) {
    return (
      <TableSetupWizard
        game={game}
        config={setup}
        bets={settings.bets}
        balance={member ? points : null}
        commission={settings.commission}
        busy={busy}
        error={error}
        solo={{ stake }}
        onClose={() => {
          setBotSetup(false)
          setError(null)
        }}
        onCreate={async (s, options) => {
          const r = await run(() => openTable(game, s, options))
          if (r?.ok && r.id) {
            setBotSetup(false)
            setActiveId(r.id)
          }
        }}
      />
    )
  }
  if (wizardOn && setup && isWizardGame(game) && wizardOpen) {
    return (
      <TableSetupWizard
        game={game}
        config={setup}
        bets={settings.bets}
        balance={member ? points : null}
        commission={settings.commission}
        busy={busy}
        error={error}
        onClose={() => {
          setWizardOpen(false)
          setError(null)
        }}
        onCreate={async (s, options) => {
          const r = await run(() => openTable(game, s, options))
          if (r?.ok && r.id) {
            setWizardOpen(false)
            setActiveId(r.id)
          }
        }}
      />
    )
  }

  const allOpen = (data?.open ?? []).filter((t) => t.status === 'bekliyor' && t.seat < 0)
  const openBets = Array.from(new Set(allOpen.map((t) => t.stake))).sort((a, b) => a - b)
  const open = betFilter == null ? allOpen : allOpen.filter((t) => t.stake === betFilter || t.id === invitedId)
  const watchable = (data?.open ?? []).filter((t) => t.status === 'oynaniyor' && t.seat < 0)
  const mine = data?.mine ?? []
  const tour = (data?.tournament ?? []).filter((t) => t.game === game)
  const invited = invitedId ? open.find((t) => t.id === invitedId) : undefined
  if (invited) open.sort((a, b) => (a.id === invitedId ? -1 : b.id === invitedId ? 1 : 0))
  const invitedMine = invitedId != null && mine.some((t) => t.id === invitedId)

  const invitedNote =
    invitedId && data && !invitedMine && !doneIds.includes(invitedId) ? (
      <p
        role="status"
        className={cn(
          'rounded-xl border p-3 text-sm',
          invited ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground',
        )}
      >
        {invited
          ? `${invited.players.find((p) => !p.bot)?.name ?? 'Bir kanka'} seni masasına çağırıyor. Aşağıdaki "Otur" butonuyla katıl.`
          : 'Davet edildiğin masa doldu ya da kapandı. Diğer açık masalara göz at veya kendin bir masa aç.'}
      </p>
    ) : null

  const tourBlock =
    tour.length > 0 ? (
      <div className="flex flex-col gap-2 rounded-2xl border border-primary bg-primary/10 p-4">
        {tour.map((t) => (
          <div key={t.tableId} className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Trophy className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {t.title} · {t.round} maçın hazır
              </span>
              <span className="text-xs text-muted-foreground">Kayıt ücretin ödendi, masada bahis yok.</span>
            </span>
            <button onClick={() => setActiveId(t.tableId)} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
              Masaya gir
            </button>
          </div>
        ))}
      </div>
    ) : null

  // Resigning or leaving from the list takes the row out right away instead of waiting for the next poll.
  const dropMine = (id: string) => {
    setDoneIds((ids) => (ids.includes(id) ? ids : [...ids, id]))
    refresh()
    void mutate((d) => (d ? { ...d, mine: d.mine.filter((x) => x.id !== id) } : d), { revalidate: true })
  }

  const mineBlock =
    mine.length > 0 ? (
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Masalarım</h3>
        {mine.map((t) => (
          <TableRowCard key={t.id} t={t}>
            <div className="flex items-center gap-2">
              <LeaveTableButton
                id={t.id}
                running={t.status === 'oynaniyor'}
                stake={t.stake}
                onDone={() => dropMine(t.id)}
                onResigned={() => dropMine(t.id)}
              />
              <button onClick={() => setActiveId(t.id)} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                {t.status === 'bekliyor' ? 'Masaya dön' : 'Oyuna dön'}
              </button>
            </div>
          </TableRowCard>
        ))}
      </div>
    ) : null

  const openRows = open.map((t) => (
    <TableRowCard key={t.id} t={t} highlight={t.id === invitedId}>
      <button
        disabled={busy || (member != null && points < t.stake)}
        onClick={async () => {
          const r = await run(() => sitAtTable(t.id, t.stake))
          if (r?.ok) setActiveId(t.id)
        }}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
      >
        Otur · {formatAC(t.stake)} KC
      </button>
    </TableRowCard>
  ))

  const watchBlock =
    watchable.length > 0 ? (
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Oynanan masalar</h3>
        {watchable.map((t) => (
          <TableRowCard key={t.id} t={t}>
            {t.ambient ? (
              <span className="flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-bold text-muted-foreground">
                <Users className="size-4" aria-hidden="true" /> Masa dolu
              </span>
            ) : (
              <button onClick={() => setActiveId(t.id)} className="flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-secondary">
                <Eye className="size-4" aria-hidden="true" /> İzle
              </button>
            )}
          </TableRowCard>
        ))}
      </div>
    ) : null

  const chooserTables = !data ? (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 p-4 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Masalar yükleniyor
    </div>
  ) : open.length === 0 ? (
    <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm leading-relaxed text-muted-foreground">
      Şu an bekleyen masa yok. İlk masayı sen aç, kankalar otururken haber verelim.
    </p>
  ) : (
    <>
      {openBets.length > 1 && (
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Bahse göre filtrele">
          {[null, ...openBets].map((b) => (
            <button
              key={b ?? 'all'}
              type="button"
              role="radio"
              aria-checked={betFilter === b}
              onClick={() => setBetFilter(b)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-colors',
                betFilter === b ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground hover:bg-secondary/70',
              )}
            >
              {b == null ? 'Tümü' : `${formatAC(b)} KC`}
            </button>
          ))}
        </div>
      )}
      {openRows}
    </>
  )

  const chooser =
    wizardOn && setup && isWizardGame(game) ? (
      <PlayChooser
        game={game}
        title={ARENA_META[game]?.title ?? setup.title}
        image={ARENA_META[game]?.image}
        bets={settings.bets}
        stake={stake}
        onStake={setStake}
        tab={playTab}
        onTab={setPlayTab}
        botAllowed={setup.quickBotEnabled}
        guest={!member}
        balance={points}
        busy={busy}
        commission={settings.commission}
        openCount={data ? allOpen.length : null}
        tables={chooserTables}
        onBot={() => {
          setError(null)
          setBotSetup(true)
        }}
        onWizard={() => setWizardOpen(true)}
      />
    ) : null

  return (
    <div className="flex flex-col gap-4">
      {chooser ? (
        <>
          {invitedNote}
          {tourBlock}
          {mineBlock}
          {chooser}
          {watchBlock}
        </>
      ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="lobby-title" className="flex min-w-0 flex-col gap-4">
        {invitedNote}
        {tourBlock}
        {mineBlock}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="lobby-title" className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
              Açık masalar
            </h3>
            {openBets.length > 1 && (
              <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Bahse göre filtrele">
                {[null, ...openBets].map((b) => (
                  <button
                    key={b ?? 'all'}
                    type="button"
                    role="radio"
                    aria-checked={betFilter === b}
                    onClick={() => setBetFilter(b)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-colors',
                      betFilter === b ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground hover:bg-secondary/70',
                    )}
                  >
                    {b == null ? 'Tümü' : `${formatAC(b)} KC`}
                  </button>
                ))}
              </div>
            )}
          </div>
          {open.length > 0 && (
            <p className="text-xs leading-relaxed text-muted-foreground">Oturduğun masanın bahsi kesilir. Masayı açan bahsi belirler.</p>
          )}
          {!data && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Masalar yükleniyor
            </div>
          )}
          {data && open.length === 0 && (
            <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Şu an bekleyen masa yok. İlk masayı sen aç, kankalar otururken haber verelim.
            </p>
          )}
          {openRows}
        </div>

        {watchBlock}
      </section>

      <aside className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:gap-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Plus className="size-4" aria-hidden="true" />
            </span>
            <h3 className="font-bold leading-tight text-foreground">Masa aç</h3>
          </div>
          {wizardOn && setup && (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 text-sm font-bold text-primary transition-colors hover:bg-primary/15"
            >
              <Plus className="size-4" aria-hidden="true" />
              {`${setup.title} (adım adım)`}
            </button>
          )}
          {(isOkey || game === 'okey101') && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-primary/30 bg-primary/5 p-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const quick = isOkey
                    ? { seats: 4, team: false, bots: 3 }
                    : { seats: 4, team: false, bots: 3, ...(seatRounds ? { rounds: seatRounds } : {}) }
                  const r = await run(() => openTable(game, stake, quick))
                  if (r?.ok && r.id) setActiveId(r.id)
                }}
                className="flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Swords className="size-4" aria-hidden="true" />}
                Bota karşı hemen oyna
              </button>
              <p className="text-center text-[11px] leading-snug text-muted-foreground text-pretty">
                {`${formatAC(stake)} KC bahisle, 3 botla tekli masa. Beklemeden başlar.`}
              </p>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold leading-tight text-muted-foreground">Bahis (KC)</span>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-secondary/60 p-1" role="radiogroup" aria-label="Bahis">
              {settings.bets.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={stake === b}
                  onClick={() => setStake(b)}
                  className={cn(
                    'min-w-0 truncate rounded-lg px-1 py-2 text-sm font-bold tabular-nums leading-none transition-colors',
                    stake === b ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-background/60',
                  )}
                >
                  {b.toLocaleString('tr-TR')}
                </button>
              ))}
            </div>
          </div>
          {isTavla && (
            <div className="flex flex-col gap-2">
              <OptionGroup
                label="Maç"
                value={tavlaRounds}
                options={[
                  { value: '1', label: 'Tek el' },
                  { value: '3', label: '3 el' },
                  { value: '5', label: '5 el' },
                ]}
                onChange={setTavlaRounds}
              />
              <p className="text-[11px] leading-snug text-muted-foreground text-pretty">
                {tavlaRounds === '1'
                  ? `Tek elde mars 2 kat, ağır mars 3 kat öder. Mars güvencesi için girişte +${formatAC(tavlaHold)} KC bloke edilir, oyun bitince iade edilir.`
                  : `${tavlaRounds === '3' ? '2' : '3'} eli ilk alan maçı kazanır. Mars 2, ağır mars 3 el sayılır.`}
              </p>
            </div>
          )}
          {isOkey && (
            <div className="flex flex-col gap-3">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Masalar 4 kişilik. Gerçek oyuncu gelmeyen koltuklara bot oturtabilirsin.
              </p>
              <OptionGroup
                label="Oyun modu (zorunlu)"
                value={teamMode == null ? '' : teamMode ? 'team' : 'solo'}
                options={[
                  { value: 'solo', label: 'Tekli' },
                  { value: 'team', label: 'Takımlı', disabled: seats !== 4 },
                ]}
                onChange={(v) => setTeamMode(v === 'team')}
              />
              <div className="flex flex-col gap-2">
                <OptionGroup
                  label="Puan"
                  value={okeyPoints}
                  options={[
                    { value: '0', label: 'Tek el' },
                    { value: '10', label: '10 puan' },
                    { value: '20', label: '20 puan' },
                    { value: '30', label: '30 puan' },
                  ]}
                  onChange={setOkeyPoints}
                />
                <p className="text-[11px] leading-snug text-muted-foreground text-pretty">
                  {okeyPoints === '0'
                    ? 'İlk bitiren masayı kazanır.'
                    : `Herkes ${okeyPoints} puanla başlar. Normal bitişte rakipler 2 puan kaybeder (1 kat). Okeyle ya da çiftten bitiş 2 kat (4 puan), çiftten ve okeyle bitiş 4 kat (8 puan) sildirir. Göstergeyi gösteren rakiplerine 1 puan sildirir. Puanı ilk sıfırlanan olunca en yüksek puanlı kazanır.`}
                </p>
              </div>
              {seats === 4 && (
                <OptionGroup
                label={seatSeats > 5 ? 'Bot koltuğu (boş yerleri bot doldurur)' : 'Bot koltuğu'}
                  value={String(bots)}
                  options={[
                    { value: '3', label: 'Bota karşı (3 bot)' },
                    { value: '2', label: '2 bot' },
                    { value: '1', label: '1 bot' },
                    { value: '0', label: 'Bot yok' },
                  ]}
                  onChange={(v) => setBots(Number(v))}
                />
              )}
              {teamMode && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Karşılıklı oturanlar eş olur, eşlerden biri bitirince takım kazanır.
                </p>
              )}
            </div>
          )}
          {seatRule && (
            <div className="flex flex-col gap-2.5">
              {game === 'batak' && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Batak türü</span>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Batak türü">
                    {BATAK_VARIANTS.map((v) => {
                      const active = batakVariant === v.value
                      return (
                        <button
                          key={v.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setBatakVariant(v.value)
                            setSeatSeats(v.seats)
                            setSeatBots((b) => Math.min(b, v.seats - 1))
                          }}
                          className={cn(
                            'relative flex min-h-20 flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
                            active ? 'border-primary bg-primary/10' : 'border-border hover:border-muted-foreground/40 hover:bg-secondary/50',
                          )}
                        >
                          <span
                            className={cn(
                              'absolute right-2.5 top-2.5 flex size-4 items-center justify-center rounded-full border',
                              active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                            )}
                            aria-hidden="true"
                          >
                            {active && <Check className="size-3" strokeWidth={3} />}
                          </span>
                          <span className="pr-5 text-sm font-bold leading-tight text-foreground">{v.label}</span>
                          <span className="text-xs leading-snug text-muted-foreground text-pretty">{v.hint}</span>
                          <span className="mt-auto flex items-center gap-1 pt-1 text-xs font-semibold text-muted-foreground">
                            <Users className="size-3" aria-hidden="true" /> {v.seats} kişi
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {game === 'pisti' && (
                <OptionGroup
                  label="Puan"
                  value={pistiTarget}
                  options={PISTI_TARGETS.map((t) => ({ value: t.value, label: t.value === '101' ? '101 · Hızlı' : '151 · Klasik' }))}
                  onChange={setPistiTarget}
                />
              )}
              {seatRule.seats.length > 1 && (
                <OptionGroup
                  label="Masa"
                  value={String(seatSeats)}
                  options={seatRule.seats.map((n) => ({ value: String(n), label: seatRule.seats.length > 5 ? String(n) : `${n} kişilik` }))}
                  onChange={(v) => {
                    const n = Number(v)
                    setSeatSeats(n)
                    setSeatBots((b) => Math.min(b, n - 1))
                  }}
                />
              )}
              {game === 'pisti' && seatSeats === 4 && (
                <OptionGroup
                  label="Mod"
                  value={pistiTeam ? 'team' : 'solo'}
                  options={[
                    { value: 'team', label: 'Eşli (2+2)' },
                    { value: 'solo', label: 'Tekli' },
                  ]}
                  onChange={(v) => setPistiTeam(v === 'team')}
                />
              )}
              {game === 'okey101' && seatSeats === 4 && (
                <OptionGroup
                  label="Mod"
                  value={okey101Team ? 'team' : 'solo'}
                  options={[
                    { value: 'solo', label: 'Tekli' },
                    { value: 'team', label: 'Eşli (2+2)' },
                  ]}
                  onChange={(v) => setOkey101Team(v === 'team')}
                />
              )}
              <OptionGroup
                label="Bot koltuğu"
                value={String(seatBots)}
                options={Array.from({ length: seatSeats }, (_, i) => seatSeats - 1 - i).map((i) => ({ value: String(i), label: i === 0 ? (seatSeats > 5 ? 'Yok' : 'Bot yok') : seatSeats > 5 ? String(i) : `${i} bot` }))}
                onChange={(v) => setSeatBots(Number(v))}
              />
              {seatRule.rounds.length > 0 && (
                <OptionGroup
                  label={game === 'monopoly' ? 'Süre' : game === 'batak' ? 'Oyun sonu' : 'El sayısı'}
                  value={String(seatRounds)}
                  options={seatRule.rounds.map((n) => ({
                    value: String(n),
                    label: game === 'monopoly' ? (n >= 999 ? 'Sınırsız' : `${n} tur`) : game === 'batak' ? (n === 1 ? 'Tek el' : `${n} puan`) : `${n} el`,
                  }))}
                  onChange={(v) => setSeatRounds(Number(v))}
                />
              )}
              {game === 'batak' && (
                <p className="text-[11px] leading-snug text-pretty text-muted-foreground">
                  {seatRounds === 1
                    ? 'Tek el oynanır, en yüksek puan kazanır. Eşitlikte ihaleyi alan kazanır.'
                    : `${seatRounds} puana ilk ulaşan kazanır. Zirvede eşitlik olursa bir el daha oynanır.`}
                </p>
              )}
              {game === 'pisti' && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-xs font-semibold text-muted-foreground">Masa ayarları</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {PISTI_RULE_OPTIONS.map((o) => {
                      const on = pistiExtras.includes(o.key)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => setPistiExtras((list) => (on ? list.filter((k) => k !== o.key) : [...list, o.key]))}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors',
                            on ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary/50',
                          )}
                        >
                          <span
                            className={cn('mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors', on ? 'bg-primary' : 'bg-muted')}
                            aria-hidden="true"
                          >
                            <span className={cn('size-3 rounded-full bg-background transition-transform', on && 'translate-x-3')} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-xs font-bold text-foreground">{o.label}</span>
                            <span className="text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] leading-snug text-pretty text-muted-foreground">
                    En çok kart +3, eşitlikte kimseye verilmez. As ve Vale +1, ♣2 +2, ♦10 +3. Pişti +10, Vale pişti +20.
                  </p>
                </fieldset>
              )}
              {game === 'monopoly' && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-xs font-semibold text-muted-foreground">Ev kuralları</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {MONO_RULE_OPTIONS.map((o) => {
                      const on = monoExtras.includes(o.key)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => setMonoExtras((list) => (on ? list.filter((k) => k !== o.key) : [...list, o.key]))}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors',
                            on ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary/50',
                          )}
                        >
                          <span
                            className={cn('mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors', on ? 'bg-primary' : 'bg-muted')}
                            aria-hidden="true"
                          >
                            <span className={cn('size-3 rounded-full bg-background transition-transform', on && 'translate-x-3')} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-xs font-bold text-foreground">{o.label}</span>
                            <span className="text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] leading-snug text-pretty text-muted-foreground">
                    Alınmayan tapu mezata çıkar. Oyuncular kendi sıralarında takas teklif edebilir. En iyi oyun 4-6 kişiyle oynanır.
                  </p>
                </fieldset>
              )}
              {game === 'papaz' && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-xs font-semibold text-muted-foreground">Masa ayarları</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {PAPAZ_RULE_OPTIONS.map((o) => {
                      const on = papazExtras.includes(o.key)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => setPapazExtras((list) => (on ? list.filter((k) => k !== o.key) : [...list, o.key]))}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors',
                            on ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary/50',
                          )}
                        >
                          <span
                            className={cn('mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors', on ? 'bg-primary' : 'bg-muted')}
                            aria-hidden="true"
                          >
                            <span className={cn('size-3 rounded-full bg-background transition-transform', on && 'translate-x-3')} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-xs font-bold text-foreground">{o.label}</span>
                            <span className="text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] leading-snug text-pretty text-muted-foreground">
                    En çok kart +3, eşitlikte kimseye verilmez. As ve Vale +1, ♣2 +2, ♦10 +3. Pişti +10, Vale pişti +20.
                  </p>
                </fieldset>
              )}
              {game === 'batak' && batakRuleList.length > 0 && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-xs font-semibold text-muted-foreground">Masa ayarları</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {batakRuleList.map((o) => {
                      const on = batakExtras.includes(o.key)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => setBatakExtras((list) => (on ? list.filter((k) => k !== o.key) : [...list, o.key]))}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors',
                            on ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary/50',
                          )}
                        >
                          <span
                            className={cn('mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors', on ? 'bg-primary' : 'bg-muted')}
                            aria-hidden="true"
                          >
                            <span className={cn('size-3 rounded-full bg-background transition-transform', on && 'translate-x-3')} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-xs font-bold text-foreground">{o.label}</span>
                            <span className="text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )}
            </div>
          )}
          {arenaThemeGame(game) && <TableThemeField game={arenaThemeGame(game)!} />}
          <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-secondary/40 py-2 text-center">
            <div className="flex flex-col gap-0.5 px-1">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Oyuncu</dt>
              <dd className="text-xs font-bold text-foreground">
                {humanSeats}
                {seatRule && seatBots > 0 ? ` + ${seatBots} bot` : isOkey && seats === 4 && bots > 0 ? ` + ${bots} bot` : ''}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 px-1">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Pot</dt>
              <dd className="text-xs font-bold tabular-nums text-foreground">{formatAC(formPot.pot)} KC</dd>
            </div>
            <div className="flex flex-col gap-0.5 px-1">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{isOkey && teamMode ? 'Takıma' : game === 'papaz' ? 'Dağıtılan' : 'Kazanan'}</dt>
              <dd className="flex items-center justify-center gap-1 text-xs font-bold tabular-nums text-primary">
                <Coins className="size-3.5" aria-hidden="true" />
                {formatAC(Math.floor(formPot.net))} KC
              </dd>
            </div>
          </dl>
          <p className="-mt-1 text-[11px] leading-snug text-muted-foreground text-pretty">
            {game === 'papaz'
              ? `Pot kurtulma sırasına göre bölünür: ilk kurtulan en çok alır, eşsiz kartla kalan kaybeder. %${settings.commission} kesinti uygulanır.`
              : `Oyuncu masasında pot kazanana gider, %${formPot.cut} kesinti uygulanır.`} Masa iptal olursa bahis iade edilir.
            {formPot.botStake && isFullPotGame(game) ? ' Her bot kendi bahsini koyar.' : ''}
            {seatRule && humanSeats === 1 ? ' Tek gerçek oyuncuyla oyun hemen botlara karşı başlar.' : ''}
          </p>
          <button
            disabled={busy || (isOkey && teamMode == null)}
            onClick={async () => {
              const r = await run(() => openTable(game, stake, tableOptions))
              if (r?.ok && r.id) setActiveId(r.id)
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Swords className="size-4" aria-hidden="true" />}
            Masa aç
          </button>
          {isOkey && teamMode == null && <p className="text-xs text-muted-foreground">Masa açmak için tekli ya da takımlı modu seç.</p>}
          {error && (
            <p
              role="alert"
              ref={(el) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive"
            >
              {error}
              {mine.length > 0 && <span className="mt-1 block text-xs font-normal">Açık masaların sayfanın en üstünde, oradan dönebilir veya kalkabilirsin.</span>}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-2 font-bold text-foreground">Kurallar</h3>
          <ul className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
            {rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
      )}
    </div>
  )
}

function OptionGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string; disabled?: boolean }[]
  onChange: (v: string) => void
}) {
  const stacked = options.length > 3
  return (
    <div className={cn('flex gap-3', stacked ? 'flex-col gap-1.5' : 'items-center')}>
      <span className={cn('shrink-0 text-xs font-semibold leading-tight text-muted-foreground', !stacked && 'w-20')}>{label}</span>
      <div
        className={cn('min-w-0 flex-1 gap-1 rounded-xl bg-secondary/60 p-1', options.length > 5 ? 'grid grid-cols-5' : 'flex')}
        role="radiogroup"
        aria-label={label}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-w-0 flex-1 text-balance break-words rounded-lg px-1 py-1.5 text-xs font-semibold leading-tight transition-colors disabled:opacity-40 sm:text-sm',
              value === o.value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-background/60',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function TableRowCard({ t, children, highlight = false }: { t: TableSummary; children: React.ReactNode; highlight?: boolean }) {
  const host = t.players.find((p) => !p.bot)?.name ?? 'Kanka'
  const humans = t.players.filter((p) => !p.bot).length
  const meta = ARENA_META[t.game as ArenaGame]
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 sm:p-4',
        highlight ? 'border-primary ring-2 ring-primary/40' : 'border-border',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-foreground">
          {host.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">
            {host}
            {t.seats > 2 || t.team ? <span className="ml-2 text-xs font-normal text-muted-foreground">{meta?.title}</span> : null}
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Coins className="size-3.5" aria-hidden="true" /> {formatAC(t.stake)} KC
            </span>
            <span className="flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" /> {humans}/{t.seats - t.bots}
              {t.bots > 0 ? ` + ${t.bots} bot` : ''}
            </span>
            {t.game === 'okey' && <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">{t.team ? 'Takımlı' : 'Tekli'}</span>}
            {t.game === 'okey' && (
              <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">{t.rounds ? `${t.rounds} puan` : 'Tek el'}</span>
            )}
            {t.game === 'monopoly' && !!t.extras?.length && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Ev kuralları</span>
            )}
            {t.game === 'papaz' && (
              <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
                {t.extras?.includes('kiz') ? 'Kız Kimde' : 'Papaz Kimde'}
                {t.extras?.includes('klasik') ? ' · Klasik' : ''}
              </span>
            )}
            {t.game === 'pisti' && (
              <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
                {t.variant === '101' ? 101 : 151} puan{t.seats === 4 ? (t.team ? ' · Eşli' : ' · Tekli') : ''}
              </span>
            )}
          </p>
        </div>
      </div>
      {children}
    </div>
  )
}

/** `onLeave(true)` means the table is over for this player (finished, resigned or left), not just closed for now. */
export function TableRoom({ id, onLeave, onReplay }: { id: string; onLeave: (done?: boolean) => void; onReplay?: (id: string) => void }) {
  const { refresh, member } = usePoints()
  const idle = useIdle()
  const { data, mutate, error } = useSWR<TableSummary>(`/api/tables/${id}`, fetcher, {
    // SWR's default 2 second dedupe would swallow every poll faster than that, so the short intervals below never ran.
    dedupingInterval: 100,
    refreshInterval: (d) => {
      if (!d) return 2000
      if (d.status === 'bitti' || d.status === 'iptal') return 0
      if (idle) return 10000
      if (d.status === 'bekliyor') return 5000
      if (d.spectator) return 3000
      // Nothing changes server-side while it's my move (except the turn timer), so poll slowly then.
      if (d.turn === d.seat) return 5000
      // An okey bot moves on the first poll after its 0.7 to 1.2 second think, so ask again just as that think ends.
      if (d.state?.kind === 'okey' && (d.state.bots ?? []).includes(d.state.turn)) return Math.min(1200, Math.max(150, (d.botDueMs ?? 500) + 50))
      // 101 bots play one turn per poll, so a quicker beat keeps their moves flowing one by one.
      return d.game === 'okey101' ? 1200 : d.game === 'batak' || d.game === 'pisti' || d.game === 'papaz' ? 1000 : 2000
    },
  })
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<RemoteAction | null>(null)
  const ownVersion = useRef(-1)
  const [msg, setMsg] = useState<string | null>(null)
  const [resultClosed, setResultClosed] = useState(false)
  const [replaying, setReplaying] = useState(false)
  const [left, setLeft] = useState<{ kind: 'resign' | 'leave'; botsOnly: boolean; stay: boolean } | null>(null)

  const send = useCallback(
    async (action: RemoteAction) => {
      if (!data) return false
      setBusy(true)
      setPending(action)
      // The move is heard and, where its result is already known, seen before the server answers.
      playSound(actionSound(data.game, action.type))
      const guess = optimisticState(data.game, data.seat, data.state, action)
      if (guess) void mutate({ ...data, state: guess, turn: (guess as { turn?: number }).turn ?? data.turn } as TableSummary, { revalidate: false })
      const r = await playMove(id, data.version, action)
      // A refused move refetches, which also takes back whatever was shown ahead of the server.
      if (r.ok && r.view) {
        ownVersion.current = (r.view as TableSummary).version
        await mutate(r.view as TableSummary, { revalidate: false })
      } else await mutate()
      setPending(null)
      setBusy(false)
      if (!r.ok) {
        playSound('error')
        setMsg(r.error ?? 'Hamle yapılamadı.')
        return false
      }
      setMsg(null)
      return true
    },
    [data, id, mutate],
  )

  useTableSounds(
    data
      ? {
          status: data.status,
          version: data.version,
          turn: data.turn ?? null,
          seat: data.seat,
          humans: data.players.filter((p) => !p.bot).length,
          game: data.game,
          won: member != null && (data.winners ?? []).includes(member.id),
          own: data.version === ownVersion.current,
        }
      : null,
  )

  // Bot-only tables change only when this player polls, so the push stream is kept for tables someone else can move at.
  const live = !!data && data.status !== 'bitti' && data.status !== 'iptal' && (data.spectator || data.status === 'bekliyor' || data.players.filter((p) => !p.bot).length > 1)
  const seenVersion = data?.version ?? 0
  useTableEvents(id, live, (version) => {
    if (version === 0 || version > seenVersion) void mutate()
  })

  useTurnAlert(
    !!data &&
      (data.game === 'okey' || data.game === 'okey101') &&
      data.seat >= 0 &&
      data.status === 'oynaniyor' &&
      data.turn === data.seat,
  )

  const matchOver = !!data && data.seat >= 0 && (data.status === 'bitti' || data.status === 'iptal' || left != null)
  // A 0 KC practice table is never settled, so there is no recap to load for it.
  const practice = !!data && data.stake === 0 && !data.tournamentId
  const { recap, loading: recapLoading } = useMatchRecap(matchOver && !practice ? { game: data.game, tableId: id } : null)
  const recapBlock = practice ? <PracticeNote /> : <MatchRecapBlock recap={recap} loading={recapLoading} />

  // A finished tournament table leaves the "maçın hazır" strip at once instead of on the next minute ping.
  const tourOver = !!data && data.tournamentId != null && (data.status === 'bitti' || data.status === 'iptal')
  useEffect(() => {
    if (tourOver) refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourOver])

  if (error) return <RoomShell onLeave={() => onLeave()}><p className="p-6 text-sm text-destructive">{String(error.message)}</p></RoomShell>
  if (!data) {
    return (
      <RoomShell onLeave={() => onLeave()}>
        <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Masa yükleniyor
        </div>
      </RoomShell>
    )
  }

  const meta = ARENA_META[data.game as ArenaGame]
  const seatCount = data.seats || 2
  const names = Array.from({ length: seatCount }, (_, i) => data.players.find((p) => p.seat === i)?.name ?? 'Bekleniyor')
  const mySeat = data.seat
  const spectator = mySeat < 0
  const ended = data.status === 'bitti' || data.status === 'iptal'
  const botFill = botFillSeconds(data.game, data.quick === true)
  const botsOnly = data.players.filter((p) => !p.bot).length === 1
  const idleMs = Date.now() - new Date(data.updatedAt).getTime()
  const oppTurnStale = data.status === 'oynaniyor' && mySeat >= 0 && data.turn != null && data.turn !== mySeat && idleMs > 3 * 60 * 1000
  const duelStale = data.status === 'oynaniyor' && mySeat >= 0 && data.turn == null && data.state?.scores?.[mySeat] && idleMs > 10 * 60 * 1000
  const won = member != null && (data.winners ?? []).includes(member.id)
  const turnName = data.turn != null ? names[data.turn] : null
  const tourney = data.tournamentId != null
  const tourRound = data.tour?.round ?? (data.roundNo != null ? `${data.roundNo + 1}. tur` : null)
  const winnerNames = data.players.filter((p) => (data.winners ?? []).includes(p.id)).map((p) => p.name).join(' & ')
  // A tournament table waits for both players until the deadline; its move clock starts when both have sat down.
  const tourFormat = tourney ? (data.tour?.league ? ('lig' as const) : ('eleme' as const)) : undefined
  const tourWaiting = tourney && data.status === 'oynaniyor' && !!data.tour?.joinBy && !data.ready
  const clockRuns = !tourney || data.ready === true
  // Closed with nobody winning: neither player sat down, or neither played in time. Both lost the match.
  const tourVoid = tourney && data.status === 'bitti' && data.winnerId == null
  const how = tourney ? (data.how ?? null) : null
  // A shared tournament table sends its best players on and plays on with a bot in the seat of whoever leaves.
  const tourShared = tourney && seatCount > 2
  const tourPass = Math.max(1, data.tour?.pass ?? 1)
  const tourFinal = data.tour?.round === 'Final'
  // Named for this table but out of it: gave up, ran out of time or never sat down. They watch from here.
  const outHow = tourShared ? (data.outHow ?? null) : null
  const watcher = spectator && !outHow
  const myPlace = member ? (data.rank ?? []).findIndex((p) => p.id === member.id) + 1 : 0
  const outNote =
    outHow === 'gelmedi'
      ? 'Süresi içinde masaya girmediğin için elendin.'
      : outHow === 'sure'
        ? 'Hamle süren üst üste 3 kez dolduğu için elendin.'
        : outHow
          ? 'Masayı bıraktığın için elendin.'
          : null
  const sharedNote = outNote
    ? outNote
    : how === 'gelmedi'
      ? tourVoid
        ? 'Süresi içinde masaya kimse girmedi; masa herkes için kayıp sayıldı.'
        : 'Diğer oyuncular süresi içinde masaya gelmedi, masa oynanmadan kapandı.'
      : how === 'sure' || how === 'pes'
        ? 'Diğer oyuncular masadan düştü, masa erken kapandı.'
        : how === 'panel'
          ? 'Bu masanın sonucunu yönetim girdi.'
          : null
  const sharedNext = outHow
    ? 'Sıralama için turnuva sayfasına bak.'
    : tourVoid
      ? 'Bu turnuvada elendin.'
      : won
        ? tourFinal
          ? 'Turnuvayı kazandın. Helal olsun kanka!'
          : `Tur atladın: masanın tur atlayan ${tourPass} oyuncusundan birisin. Sıradaki masan açılınca "Turnuva maçın hazır" kutusu çıkar.`
        : tourFinal
          ? `Final masasını ${myPlace > 0 ? `${myPlace}. ` : ''}bitirdin. Ödül sıralaması turnuva sayfasında.`
          : `Masayı ${myPlace > 0 ? `${myPlace}. ` : ''}bitirdin; ilk ${tourPass} oyuncu tur atladı. Bu turnuvada elendin.`
  // What the result says in its title at a shared table; a watcher keeps the usual wording.
  const sharedTitle =
    !tourShared || watcher || data.status !== 'bitti' || tourVoid
      ? null
      : outHow
        ? 'Elendin'
        : won
          ? tourFinal
            ? 'Turnuvayı kazandın!'
            : 'Tur atladın!'
          : tourFinal && myPlace > 0
            ? `${myPlace}. oldun`
            : 'Elendin'
  const howNote = tourShared
    ? sharedNote
    : how === 'gelmedi'
      ? tourVoid
        ? 'İkiniz de süresi içinde masaya girmediniz; maç ikiniz için de kayıp sayıldı.'
        : won
          ? 'Rakibin süresi içinde masaya gelmedi, maçı hükmen kazandın.'
          : 'Süresi içinde masaya girmediğin için maçı hükmen kaybettin.'
      : how === 'sure'
        ? tourVoid
          ? 'İki taraf da süresinde oynamadı; maç ikiniz için de kayıp sayıldı.'
          : won
            ? 'Rakibin süresinde oynamadı, maçı hükmen kazandın.'
            : 'Süresinde oynamadığın için maçı hükmen kaybettin.'
        : how === 'pes'
          ? won
            ? 'Rakibin pes etti.'
            : 'Pes ettin.'
          : how === 'panel'
            ? 'Bu maçın sonucunu yönetim girdi.'
            : null
  const tourNext = tourShared
    ? sharedNext
    : !data.tour
    ? won
      ? 'Maçı aldın, sonuç turnuvaya işlendi.'
      : 'Maç rakibine yazıldı, sonuç turnuvaya işlendi.'
    : data.tour.league
      ? won
        ? 'Galibiyetin puan durumuna işlendi.'
        : 'Sonuç puan durumuna işlendi. Kalan maçların için turnuva sayfasına bak.'
      : won
        ? data.tour.round === 'Final'
          ? 'Turnuvayı kazandın. Helal olsun kanka!'
          : 'Turu geçtin. Sıradaki maçın açılınca "Turnuva maçın hazır" kutusu çıkar.'
        : 'Bu turnuvada elendin. Bir dahakine görüşürüz kanka.'
  // No stake sits on a tournament table, so its result speaks about the tournament instead of a pot or a refund.
  const tourResult =
    data.status === 'iptal'
      ? how === 'bitis'
        ? 'Turnuvanın bitiş saati geldi; bu maç tamamlanmadan kapandı. Sonuç için turnuva sayfasına bak.'
        : how === 'iptal'
          ? 'Turnuva iptal edildi. Kayıt ücreti ödediysen hesabına iade edildi.'
          : 'Maç iptal edildi. Turnuva iptal olduysa kayıt ücretin iade edilir.'
      : watcher
        ? tourVoid
          ? tourShared
            ? 'Bu masaya kimse gelmedi.'
            : 'Bu maçı kimse kazanmadı.'
          : `${tourShared && !tourFinal ? 'Tur atlayanlar' : 'Kazanan'}: ${winnerNames}${how ? ` (${MATCH_END_LABEL[how]})` : ''}`
        : [howNote, tourNext].filter(Boolean).join(' ')
  const backToTournament = (
    <Link
      href="/turnuvalar"
      onClick={() => refresh()}
      className="rounded-xl bg-primary px-5 py-2.5 text-center text-sm font-bold text-primary-foreground"
    >
      Turnuvaya dön
    </Link>
  )

  const remote: Remote<unknown> = {
    id,
    // Tavla and bilardo render from seat 0's side for spectators; okey handles seat -1 itself.
    seat: spectator && !['okey', 'okey101', 'batak', 'monopoly', 'pisti', 'papaz'].includes(data.game) ? 0 : mySeat,
    state: data.state,
    version: data.version,
    myTurn: !spectator && data.status === 'oynaniyor' && data.turn === mySeat,
    busy,
    pending,
    names,
    userIds: Array.from({ length: seatCount }, (_, i) => {
      const p = data.players.find((pl) => pl.seat === i)
      return p && !p.bot ? p.id : null
    }),
    spectator,
    stake: data.stake,
    // Mirrors the server: the move timer only runs with two or more humans, and in a tournament once both have sat down.
    ...(data.status === 'oynaniyor' && clockRuns && !data.paused && TURN_SECONDS[data.game as ArenaGame] && data.players.filter((p) => !p.bot).length > 1
      ? { turnStartedAt: data.updatedAt, turnSeconds: TURN_SECONDS[data.game as ArenaGame] }
      : {}),
    send,
    replay:
      ended && !spectator && !data.tournamentId && onReplay
        ? async () => {
            const r = data.solo
              ? await playBotsNow(data.game, data.stake)
              : await openTable(data.game, data.stake, {
                  seats: data.seats,
                  team: data.team,
                  bots: data.bots,
                  rounds: data.rounds ?? data.state?.handsTotal ?? undefined,
                  ...(data.variant ? { variant: data.variant } : {}),
                  ...(data.extras?.length ? { extras: data.extras } : {}),
                })
            refresh()
            if (r.ok && r.id) onReplay(r.id)
            else {
              playSound('error')
              setMsg(r.ok ? 'Yeni masa açılamadı.' : r.error ?? 'Yeni masa açılamadı.')
            }
          }
        : undefined,
  }

  const immersive = ['pisti', 'papaz', 'okey101', 'batak', 'monopoly', 'bilardo'].includes(data.game) && data.status === 'oynaniyor'
  // Okey, 101, Batak and Pişti carry a chat button on the table itself. The rest lose the header's chat pill
  // once the table goes fullscreen, so the fullscreen layer brings its own.
  const layerChat = ['okey', 'okey101', 'batak', 'pisti'].includes(data.game)
    ? undefined
    : (spot: string) => <MobileTableChat key={`l-${id}`} tableId={id} placement="layer" buttonClassName={spot} />

  return (
    <RoomShell
      immersive={immersive}
      playing={data.status === 'oynaniyor'}
      onLeave={() => onLeave(ended)}
      title={`${meta?.title ?? data.game} · ${tourney ? (data.tour?.title ?? 'Turnuva maçı') : `${formatAC(data.stake)} KC`}${data.game === 'pisti' ? ` · ${data.variant === '101' ? 101 : 151} puan · ${data.team ? 'Eşli' : 'Tekli'}` : ''}${tourney && tourRound ? ` · ${tourRound}` : ''}`}
    >
      <div className={cn('flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 text-sm', immersive && 'max-lg:flex-nowrap max-lg:px-2 max-lg:py-2')}>
        <span className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-foreground', immersive && 'max-lg:hidden')}>
          {(data.team ? [0, 2, 1, 3] : names.map((_, i) => i)).map((seatNo, i) => {
            const p = data.players.find((pl) => pl.seat === seatNo)
            return (
              <span key={seatNo} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-muted-foreground">{data.team && i === 2 ? 'vs' : data.team ? '&' : '·'}</span>}
                <span className="truncate">{names[seatNo]}</span>
                <MemberRank userId={p?.id} />
              </span>
            )
          })}
        </span>
        <span className={cn('flex items-center gap-1 text-muted-foreground', immersive && 'max-lg:hidden')}>
          {spectator ? <Eye className="size-3.5" aria-hidden="true" /> : <Clock className="size-3.5" aria-hidden="true" />}
          {data.status === 'bekliyor'
            ? `Oyuncu bekleniyor (${data.players.filter((p) => !p.bot).length}/${seatCount - (data.bots ?? 0)})`
            : data.status === 'oynaniyor'
              ? tourWaiting
                ? 'Oyuncular bekleniyor'
                : data.turn == null
                  ? 'Eş zamanlı oynanıyor'
                  : data.turn === mySeat
                  ? 'Sıra sende'
                  : `${turnName} oynuyor`
              : data.status === 'bitti'
                ? 'Bitti'
                : 'İptal'}
          {spectator && data.status === 'oynaniyor' ? ' · izleyici' : ''}
        </span>
        {data.status === 'oynaniyor' && clockRuns && data.turn != null && TURN_SECONDS[data.game as ArenaGame] && data.players.filter((p) => !p.bot).length > 1 && (
          <div className={immersive ? 'min-w-0 flex-1 lg:flex-none' : 'contents'}>
            <TurnClock
              key={`${data.version}-${data.turn}`}
              updatedAt={data.updatedAt}
              paused={Boolean(data.paused)}
              seconds={TURN_SECONDS[data.game as ArenaGame] ?? 30}
              mine={data.turn === mySeat}
              onExpire={() => void mutate()}
            />
          </div>
        )}
        <div className="flex items-center gap-2">
          {!spectator && mySeat >= 0 && data.status === 'oynaniyor' && (
            <LeaveTableButton
              id={id}
              running
              compact={immersive}
              botsOnly={botsOnly}
              stake={data.stake}
              tourney={tourFormat}
              shared={tourShared}
              onResigned={() => {
                setLeft({ kind: 'resign', botsOnly, stay: true })
                refresh()
                void mutate()
              }}
              onDone={(kind) => {
                // A duel closes on a resignation and a shared table plays on; the table says what that means either way.
                if (!tourney) setLeft({ kind, botsOnly, stay: false })
                refresh()
                void mutate()
              }}
            />
          )}
          {data.status !== 'bitti' && <VoiceChat key={`v-${id}`} roomId={id} />}
          <SoundToggle />
          {!((data.game === 'okey' || data.game === 'okey101' || data.game === 'batak' || data.game === 'pisti') && data.status === 'oynaniyor') && (
            <MobileTableChat key={`m-${id}`} tableId={id} />
          )}
        </div>
      </div>

      {msg && (
        <p role="alert" className="px-4 pt-3 text-sm text-destructive">
          {msg}
        </p>
      )}

      <div className="flex flex-col gap-3 p-2 sm:p-4 xl:flex-row xl:items-start rail-narrow:flex-col rail-narrow:items-stretch">
      <div className="min-w-0 flex-1">
        {data.status === 'bekliyor' && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <Loader2 className="size-8 animate-spin text-primary" aria-hidden="true" />
            <p className="text-pretty text-sm text-muted-foreground">
              {botFill
                ? `${botFill} saniye içinde kimse oturmazsa boş koltuklara bot oturur ve oyun başlar.`
                : data.quick
                  ? 'Rakip aranıyor. Bu oyunda bot oturmaz; beklemek istemezsen masayı kapatıp bota karşı oynayabilirsin.'
                  : 'Masan açık. Bir kanka oturduğunda oyun otomatik başlar.'}
            </p>
            {mySeat >= 0 && !data.tournamentId && <InviteButton tableId={id} />}
            {mySeat === 0 && !data.tournamentId && botFill != null && (
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  await startTableWithBots(id)
                  setBusy(false)
                  refresh()
                }}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                <Swords className="size-4" aria-hidden="true" /> Hemen botla başlat
              </button>
            )}
            {mySeat > 0 && !data.tournamentId && (
              <LeaveTableButton
                id={id}
                running={false}
                stake={data.stake}
                onDone={() => {
                  refresh()
                  onLeave(true)
                }}
              />
            )}
            {mySeat === 0 && !data.tournamentId && (
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  await closeTable(id)
                  setBusy(false)
                  refresh()
                  onLeave(true)
                }}
                className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                <X className="size-4" aria-hidden="true" /> Masayı kapat ve bahsi geri al
              </button>
            )}
          </div>
        )}

        {tourWaiting && (
          <TourWaiting
            joinBy={data.tour!.joinBy!}
            rival={spectator ? null : (data.players.find((p) => p.seat !== mySeat)?.name ?? 'Rakibin')}
            table={
              tourShared
                ? {
                    here: data.players.filter((p) => !p.bot && (data.arrived ?? []).includes(p.id)).length,
                    expected: data.players.filter((p) => !p.bot).length,
                    seated: !spectator,
                  }
                : undefined
            }
            onDue={() => void mutate()}
          />
        )}

        {outHow && !ended && (
          <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary p-3 text-sm">
            <span className="min-w-0 flex-1 basis-56 text-pretty leading-relaxed text-foreground">
              <span className="font-bold">{outNote}</span> Koltuğunda bot oynuyor, masa sensiz devam ediyor. İstersen izleyebilirsin.
            </span>
            {backToTournament}
          </div>
        )}

        {data.status === 'oynaniyor' && spectator && DUEL.includes(data.game) && (
          <p className="py-10 text-center text-sm text-muted-foreground">Bu oyunda iki oyuncu aynı anda kendi masasında oynuyor, skorlar bitince görünür.</p>
        )}

        {(data.status === 'oynaniyor' || ended) && data.state && !(spectator && DUEL.includes(data.game)) && (
          <div>
            {spectator && (data.game === 'kafa-topu' || data.game === 'kafa-basketbolu' || data.game === 'bilardo') ? (
              <FitToScreen>
                <div className={WATCH_ONLY}>
                  <GameSurface game={data.game} remote={remote} done={ended} pvp={data.players.filter((p) => !p.bot).length === 2} />
                </div>
              </FitToScreen>
            ) : spectator ? (
              // Same stable landscape layer players get; FitToScreen re-measured the reflowing table in a loop on phones.
              <LandscapeFit force={data.game === 'tavla' || data.game === 'okey' || data.game === 'okey101' || data.game === 'batak' || data.game === 'pisti' || data.game === 'monopoly'} menu={<SoundToggle />} chat={layerChat}>
                <div className={cn(data.game !== 'okey' && WATCH_ONLY)}>
                  <GameSurface game={data.game} remote={remote} done={ended} pvp={data.players.filter((p) => !p.bot).length === 2} />
                </div>
              </LandscapeFit>
            ) : data.game === 'kafa-topu' || data.game === 'kafa-basketbolu' || data.game === 'bilardo' ? (
              <GameSurface game={data.game} remote={remote} done={ended} pvp={data.players.filter((p) => !p.bot).length === 2} />
            ) : (
              <LandscapeFit
                expandable={data.status === 'oynaniyor'}
                force={data.game === 'tavla' || data.game === 'okey' || data.game === 'okey101' || data.game === 'batak' || data.game === 'pisti' || data.game === 'monopoly'}
                menuRight={data.game === 'pisti'}
                chat={layerChat}
                menu={
                  <>
                    {mySeat >= 0 && data.status === 'oynaniyor' && (
                      <LeaveTableButton
                        id={id}
                        running
                        compact
                        botsOnly={botsOnly}
                        stake={data.stake}
                        tourney={tourFormat}
                        shared={tourShared}
                        onResigned={() => {
                          setLeft({ kind: 'resign', botsOnly, stay: true })
                          refresh()
                          void mutate()
                        }}
                        onDone={(kind) => {
                          if (!tourney) setLeft({ kind, botsOnly, stay: false })
                          refresh()
                          void mutate()
                        }}
                      />
                    )}
                    <SoundToggle />
                  </>
                }
              >
                <GameSurface game={data.game} remote={remote} done={ended} pvp={data.players.filter((p) => !p.bot).length === 2} />
              </LandscapeFit>
            )}
          </div>
        )}

        {(oppTurnStale || duelStale) && !tourWaiting && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary p-3 text-sm">
            <span className="text-foreground">
              {seatCount > 2 ? `${turnName} uzun süredir hamle yapmadı.` : 'Rakibin uzun süredir hamle yapmadı.'}
            </span>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                const r = await claimTableTimeout(id)
                await mutate()
                setBusy(false)
                refresh()
                if (!r.ok) setMsg(r.error ?? 'Talep reddedildi.')
              }}
              className="rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground"
            >
              {seatCount > 2 && !data.team ? 'Yerine bot geçir' : 'Hükmen galibiyet al'}
            </button>
          </div>
        )}

        {left && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-result-title"
            className="fixed inset-0 z-[120] flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm animate-in fade-in duration-300"
          >
            <GameResultCard
              outcome="lose"
              title={left.kind === 'resign' ? 'Pes ettin' : 'Masadan ayrıldın'}
              subtitle={practice ? 'Pratik masası kapandı.' : left.botsOnly ? 'Bot masası kapandı.' : ended ? 'Maç rakibine yazıldı.' : 'Yerine bot geçti, oyun sensiz devam ediyor.'}
              gameTitle={meta?.title ?? 'Oyun'}
              gameImage={meta?.image}
              stake={data.stake}
              delta={practice ? 0 : recap?.kc?.delta}
              players={member ? [{ id: member.id, name: member.name, bot: false, me: true, winner: false }] : []}
              recap={recapBlock}
            >
              {left.stay && !ended && (
                <button
                  type="button"
                  onClick={() => setLeft(null)}
                  className="rounded-xl border border-border py-2.5 text-sm font-bold text-foreground hover:bg-secondary"
                >
                  Kal ve izle
                </button>
              )}
              <button
                type="button"
                onClick={() => { refresh(); onLeave(true) }}
                className={cn('rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground', !(left.stay && !ended) && 'col-span-2')}
              >
                Lobiye dön
              </button>
            </GameResultCard>
          </div>
        )}

        {ended && !resultClosed && !left && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-result-title"
            className="fixed inset-0 z-[120] flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm animate-in fade-in duration-300"
          >
            <GameResultCard
              outcome={
                data.status === 'iptal'
                  ? 'cancel'
                  : tourVoid
                    ? watcher
                      ? 'spectate'
                      : 'lose'
                    : data.winnerId == null
                      ? 'draw'
                      : watcher
                        ? 'spectate'
                        : won
                          ? 'win'
                          : 'lose'
              }
              title={
                data.status === 'iptal'
                  ? how === 'bitis'
                    ? 'Turnuva süresi doldu'
                    : 'İptal'
                  : tourVoid
                    ? watcher
                      ? 'Maç oynanmadı'
                      : 'Hükmen kaybettin'
                  : sharedTitle
                    ? sharedTitle
                  : data.winnerId == null
                    ? 'Berabere'
                    : spectator
                      ? 'Oyun bitti'
                      : won
                        ? data.team
                          ? 'Takımın kazandı!'
                          : 'Kazandın!'
                        : 'Kaybettin'
              }
              subtitle={
                tourney
                  ? tourResult
                  : practice
                  ? data.winnerId == null
                    ? 'Pratik maçı berabere bitti.'
                    : won && !spectator
                      ? 'Pratik maçını aldın. Hazırsan KC ile oyna.'
                      : `Kazanan: ${data.players.filter((p) => data.winners.includes(p.id)).map((p) => p.name).join(' & ')}`
                  : data.status === 'iptal' || data.winnerId == null
                  ? 'Bahis iade edildi.'
                  : won && !spectator
                    ? 'Pot hesabına eklendi. Helal olsun kanka!'
                    : `Kazanan: ${data.players.filter((p) => data.winners.includes(p.id)).map((p) => p.name).join(' & ')}`
              }
              gameTitle={meta?.title ?? 'Oyun'}
              gameImage={meta?.image}
              stake={data.stake}
              delta={spectator ? undefined : practice ? 0 : recap?.kc?.delta}
              kcText={tourney ? (tourRound ? `Turnuva · ${tourRound}` : 'Turnuva maçı') : undefined}
              recap={spectator ? undefined : recapBlock}
              players={
                tourShared && data.status === 'bitti' && data.rank?.length
                  ? data.rank.map((p, i) => {
                      const through = (data.winners ?? []).includes(p.id)
                      return {
                        id: p.id,
                        name: p.name,
                        me: member != null && p.id === member.id,
                        winner: through,
                        tag: tourFinal ? `${i + 1}.` : `${i + 1}. · ${through ? 'Tur atladı' : 'Elendi'}`,
                      }
                    })
                  : data.players.map((p) => ({
                      id: p.id,
                      name: p.name,
                      bot: p.bot,
                      me: member != null && p.id === member.id,
                      winner: (data.winners ?? []).includes(p.id),
                    }))
              }
              extra={
                data.game === 'pisti' && data.status === 'bitti' && Array.isArray(data.state?.totals) ? (
                  <PistiFinalScore state={data.state} names={names} mySeat={mySeat} />
                ) : undefined
              }
            >
                {remote.replay && data.status === 'bitti' && (
                  <button
                    type="button"
                    disabled={replaying}
                    onClick={async () => {
                      setReplaying(true)
                      try {
                        await remote.replay?.()
                      } finally {
                        setReplaying(false)
                      }
                    }}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-base font-black text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {replaying ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Swords className="size-4" aria-hidden="true" />}
                    {practice ? 'Bir el daha · pratik' : `Bir el daha · ${formatAC(data.stake)} KC`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResultClosed(true)}
                  className="rounded-xl border border-border py-2.5 text-sm font-bold text-foreground hover:bg-secondary"
                >
                  Masaya dön
                </button>
                {tourney ? (
                  backToTournament
                ) : (
                  <button
                    type="button"
                    onClick={() => { refresh(); onLeave(true) }}
                    className="rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground"
                  >
                    Lobiye dön
                  </button>
                )}
            </GameResultCard>
          </div>
        )}

        {ended && (
          <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
            <p className="text-xl font-bold text-foreground">
              {left
                ? 'Masadan ayrıldın, bahsin geri gelmez.'
                : data.status === 'iptal'
                ? tourney
                  ? how === 'bitis'
                    ? 'Turnuva süresi doldu.'
                    : 'Maç iptal edildi.'
                  : 'Masa iptal edildi, bahis iade edildi.'
                : tourVoid
                  ? watcher
                    ? 'Maç oynanmadı.'
                    : 'Hükmen kaybettin'
                : sharedTitle
                  ? sharedTitle
                : data.winnerId == null
                  ? 'Berabere, bahisler iade edildi.'
                  : spectator
                    ? `${tourShared && !tourFinal ? 'Tur atlayanlar' : 'Kazanan'}: ${winnerNames}`
                    : won
                      ? data.team
                        ? 'Takımın kazandı!'
                        : 'Kazandın!'
                      : 'Kaybettin'}
            </p>
            {tourney && (!watcher || data.status === 'iptal' || tourVoid) && <p className="text-pretty text-sm text-muted-foreground">{tourResult}</p>}
            {tourney ? (
              backToTournament
            ) : (
              <button onClick={() => { refresh(); onLeave(true) }} className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">
                Lobiye dön
              </button>
            )}
          </div>
        )}
      </div>
      {!((data.game === 'batak' || data.game === 'pisti') && (data.status === 'oynaniyor' || ended)) && (
        <TableChat tableId={id} className="hidden h-72 lg:flex xl:sticky xl:top-20 xl:h-[32rem] xl:w-80 xl:shrink-0 rail-narrow:static rail-narrow:h-72 rail-narrow:w-auto" />
      )}
      </div>
    </RoomShell>
  )
}

/**
 * Shown on a tournament table until both players have sat down. The server settles the match on the
 * first request after the deadline, so the table is asked again as soon as the countdown runs out.
 */
function TourWaiting({
  joinBy,
  rival,
  table,
  onDue,
}: {
  joinBy: string
  rival: string | null
  /** A shared table: how many of its players have sat down, and whether the viewer is one of them. */
  table?: { here: number; expected: number; seated: boolean }
  onDue: () => void
}) {
  const left = useSecondsLeft(joinBy)
  const due = left === 0
  useEffect(() => {
    if (!due) return
    onDue()
    const timer = setInterval(onDue, 4000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due])
  return (
    <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
      <span className="min-w-0 flex-1 basis-56 text-pretty leading-relaxed text-foreground">
        <span className="font-bold">
          {table ? `Oyuncular masaya bekleniyor (${table.here}/${table.expected} geldi).` : rival ? `${rival} masaya bekleniyor.` : 'Oyuncular masaya bekleniyor.'}
        </span>{' '}
        {table
          ? due
            ? 'Giriş süresi doldu, gelmeyenlerin koltuğuna bot oturuyor.'
            : table.seated
              ? 'Herkes gelince ya da süre dolunca oyun başlar. Süre dolana kadar gelmeyen elenir, koltuğuna bot oturur. Hamle süresi oyun başlayınca işler.'
              : 'Süresi içinde gelmeyen oyuncu elenir, koltuğuna bot oturur.'
          : due
          ? 'Giriş süresi doldu, sonuç yazılıyor.'
          : rival
            ? 'Süre dolana kadar gelmezse maçı hükmen kazanırsın. Hamle süresi ikiniz de masadayken başlar.'
            : 'Süresi içinde gelmeyen oyuncu maçı hükmen kaybeder.'}
      </span>
      {left != null && !due && <Countdown seconds={left} label="Masaya giriş için kalan süre" className="font-mono text-lg font-bold tabular-nums text-primary" />}
    </div>
  )
}

function PracticeNote() {
  return (
    <p className="w-full rounded-xl border border-border bg-background/40 px-3 py-2.5 text-pretty text-sm leading-relaxed text-muted-foreground">
      Pratik maçı: KC yatırılmaz, KC ve Kanka Puanı kazandırmaz, görevlere sayılmaz.
    </p>
  )
}

function TurnClock({
  updatedAt,
  seconds,
  mine,
  paused,
  onExpire,
}: {
  updatedAt: string
  seconds: number
  mine: boolean
  paused: boolean
  onExpire: () => void
}) {
  const deadline = new Date(updatedAt).getTime() + seconds * 1000
  const [tick, setNow] = useState(() => Date.now())
  // While a Çember round is on screen the server keeps the clock frozen; mirror that locally.
  const [frozenAt, setFrozenAt] = useState<number | null>(null)
  if (paused && frozenAt === null) setFrozenAt(tick)
  if (!paused && frozenAt !== null) setFrozenAt(null)
  const now = paused ? (frozenAt ?? tick) : tick
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  const expired = left === 0 && !paused

  useEffect(() => {
    if (paused) {
      const t = setInterval(onExpire, 3000)
      return () => clearInterval(t)
    }
    if (expired) {
      onExpire()
      return
    }
    // Wake only when the shown second changes; a 250 ms interval re-rendered the whole table.
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      const at = Date.now()
      setNow(at)
      const rest = deadline - at
      t = setTimeout(tick, rest > 0 ? (rest % 1000) + 20 : 250)
    }
    t = setTimeout(tick, Math.max(20, ((deadline - Date.now()) % 1000) + 20))
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired, deadline])

  const pct = Math.min(100, Math.max(0, ((deadline - now) / (seconds * 1000)) * 100))
  const urgent = left <= 10
  return (
    <div className="flex w-full items-center gap-2 sm:w-56" role="timer" aria-label={`Hamle süresi ${left} saniye`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn('h-full rounded-full transition-[width] duration-1000 ease-linear', urgent ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn('w-16 text-right text-xs font-bold tabular-nums', urgent ? 'text-destructive' : 'text-foreground')}>
        {paused ? 'Durdu' : expired ? 'Süre doldu' : `${mine ? 'Sen ' : ''}${left} sn`}
      </span>
    </div>
  )
}

function GameSurface(props: { game: string; remote: Remote<unknown>; done: boolean; pvp?: boolean }) {
  return (
    <GameErrorBoundary>
      <GameSurfaceInner {...props} />
    </GameErrorBoundary>
  )
}

function GameSurfaceInner({ game, remote, done, pvp = false }: { game: string; remote: Remote<unknown>; done: boolean; pvp?: boolean }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = remote as Remote<any>
  const themeGame = arenaThemeGame(game)
  if (themeGame) {
    const ids = (r.userIds ?? []).filter((u: string | null): u is string => Boolean(u))
    const table =
      game === 'tavla' ? <TavlaPvp remote={r} /> : game === 'okey' ? <OkeyPvp remote={r} /> : game === 'bilardo' ? <Bilardo remote={r} /> : game === 'okey101' ? <Okey101Pvp remote={r} /> : game === 'batak' ? <BatakPvp remote={r} /> : game === 'pisti' ? <PistiPvp remote={r} /> : null
    if (table) {
      return (
        <TableThemeScope game={themeGame} userIds={ids}>
          {table}
        </TableThemeScope>
      )
    }
  }
  if (game === 'batak') return <BatakPvp remote={r} />
  if (game === 'monopoly') return <MonopolyPvp remote={r} />
  if (game === 'pisti') return <PistiPvp remote={r} />
  if (game === 'papaz') return <PapazPvp remote={r} />
  if (DUEL.includes(game)) {
    const mine = r.state?.scores?.[r.seat]
    if (mine || done) {
      const opp = r.state?.scores?.[r.seat === 0 ? 1 : 0]
      return (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm">
          <p className="font-semibold text-foreground">
            Skorun: {mine ? `${mine.for} - ${mine.against}` : '-'}
          </p>
          <p className="text-muted-foreground">
            {opp && !opp.hidden ? `Rakip skoru: ${opp.for} - ${opp.against}` : 'Rakibinin oyununu bitirmesi bekleniyor.'}
          </p>
        </div>
      )
    }
    const submit = (s: { for: number; against: number }) => void r.send({ type: 'score', for: s.for, against: s.against })
    if (game === 'blackjack') return <BlackjackDuel onDone={submit} />
    if (game === 'rulet') return <RouletteDuel onDone={submit} />
    const sport = game === 'kafa-topu' ? 'futbol' : 'basket'
    if (pvp && r.id && !r.spectator && (r.seat === 0 || r.seat === 1)) {
      return <HeadDuel tableId={r.id} sport={sport} host={r.seat === 0} names={[r.names[0] ?? 'Ev sahibi', r.names[1] ?? 'Rakip']} onEnd={submit} />
    }
    return <HeadGame sport={sport} mode="bot" onEnd={submit} />
  }
  return null
}

/** Live 1v1 head game: both humans play the same match over a peer-to-peer link instead of separate bot games. */
function HeadDuel({
  tableId,
  sport,
  host,
  names,
  onEnd,
}: {
  tableId: string
  sport: 'futbol' | 'basket'
  host: boolean
  names: [string, string]
  onEnd: (s: { for: number; against: number }) => void
}) {
  const link = useDuelLink(tableId, host)
  return <HeadGame sport={sport} mode={host ? 'host' : 'guest'} link={link} names={names} onEnd={onEnd} />
}

function RoomShell({
  children,
  onLeave,
  title,
  immersive,
  playing,
}: {
  children: React.ReactNode
  onLeave: () => void
  title?: string
  immersive?: boolean
  /** A game is running on this table: the page around it drops its banners and tabs so the table starts higher up. */
  playing?: boolean
}) {
  return (
    <div
      data-table-live={immersive ? '' : undefined}
      data-table-playing={playing ? '' : undefined}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border bg-card',
        immersive && 'max-lg:fixed max-lg:inset-0 max-lg:z-[60] max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-none max-lg:border-0 max-lg:pt-[env(safe-area-inset-top)]',
      )}
    >
      <div className={cn('flex items-center gap-3 border-b border-border px-3 py-2.5', immersive && 'max-lg:py-1.5')}>
        <button onClick={onLeave} aria-label="Lobiye dön" className="flex size-9 items-center justify-center rounded-lg hover:bg-secondary">
          <ArrowLeft className="size-4 text-foreground" aria-hidden="true" />
        </button>
        <h3 className="truncate font-bold text-foreground">{title ?? 'Masa'}</h3>
      </div>
      {children}
    </div>
  )
}

function LeaveTableButton({
  id,
  running,
  stake,
  onDone,
  compact,
  botsOnly,
  onResigned,
  tourney,
  shared,
}: {
  id: string
  running: boolean
  stake: number
  onDone: (kind: 'resign' | 'leave') => void
  compact?: boolean
  botsOnly?: boolean
  onResigned?: () => void
  /** A tournament table can only be given up: nobody takes the seat over and there is no stake to lose. */
  tourney?: 'eleme' | 'lig'
  /** A shared tournament table: a bot takes the seat of whoever gives up and the others play on. */
  shared?: boolean
}) {
  const [mode, setMode] = useState<'resign' | 'leave' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resigned, setResigned] = useState(false)
  const confirming = mode !== null
  const setConfirming = (v: boolean) => {
    if (!v) {
      setMode(null)
      setError(null)
    }
  }
  useEscape(confirming && !busy, () => setConfirming(false))

  const btnClass = cn(
    'flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
    compact && 'max-lg:px-2.5 max-lg:py-1.5 max-lg:text-xs',
  )

  const leaveTrigger = (
    <button
      type="button"
      onClick={() => setMode('leave')}
      className={cn(btnClass, 'border-destructive/50 text-destructive hover:bg-destructive hover:text-foreground')}
    >
      <LogOut className="size-4" aria-hidden="true" />
      {running ? 'Ayrıl' : 'Masadan kalk'}
    </button>
  )

  if (!running && !confirming) return leaveTrigger
  if (running && resigned) return null

  const isResign = mode === 'resign'

  return (
    <>
      {running && (
        <>
          <button
            type="button"
            onClick={() => setMode('resign')}
            className={cn(btnClass, 'border-border text-foreground hover:bg-secondary')}
          >
            <Flag className="size-4" aria-hidden="true" />
            Pes et
          </button>
          {!tourney && leaveTrigger}
        </>
      )}
      {confirming && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={`leave-${id}`}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => !busy && setConfirming(false)}
        >
          <div
            className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-center shadow-2xl animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <p id={`leave-${id}`} className="text-lg font-bold text-foreground">
              {!running ? 'Masadan kalkılsın mı?' : isResign ? 'Pes etmek istiyor musun?' : 'Masadan ayrılmak istiyor musun?'}
            </p>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              {error ??
                (tourney
                  ? shared
                    ? 'Masayı bırakırsan turnuvadan elenirsin. Koltuğuna bot oturur ve masa sensiz devam eder. Geri alınamaz.'
                    : tourney === 'lig'
                    ? 'Bu maçı hükmen kaybedersin, galibiyet rakibine yazılır. Turnuvadaki diğer maçların sürer.'
                    : 'Bu maçı hükmen kaybedersin ve turnuvadan elenirsin. Geri alınamaz.'
                  : !running
                  ? 'Bahsin iade edilir.'
                  : botsOnly
                    ? stake === 0
                      ? 'Pratik masası kapanır. Bahis yatırmadığın için bir şey kaybetmezsin.'
                      : `Bot masası kapanır, bahsin (${formatAC(stake)} KC) geri gelmez.`
                    : isResign
                      ? `Hükmen kaybedersin (-${formatAC(stake)} KC), yerine bot geçer. Masada izleyici olarak kalırsın.`
                      : `Hükmen kaybedersin (-${formatAC(stake)} KC), yerine bot geçer ve lobiye dönersin.`)}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="rounded-xl border border-border py-2.5 text-sm font-bold text-foreground hover:bg-secondary"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  setError(null)
                  const r = await leaveGameTable(id)
                  setBusy(false)
                  if (!r.ok) {
                    setError(r.error ?? 'Kalkamadın, tekrar dene.')
                    return
                  }
                  const stay = running && isResign && !botsOnly && !tourney
                  setConfirming(false)
                  if (stay) {
                    setResigned(true)
                    onResigned?.()
                    return
                  }
                  onDone(isResign ? 'resign' : 'leave')
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-destructive py-2.5 text-sm font-bold text-foreground disabled:opacity-60"
              >
                {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                {!running ? 'Kalk' : isResign ? 'Pes et' : 'Ayrıl'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
