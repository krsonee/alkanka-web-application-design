import 'server-only'
import { revalidatePath } from 'next/cache'
import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'
import { getBalance, recordHistory, type Member } from '@/lib/member'
import { assertCanPlay } from '@/lib/member-limits'
import { applyCoins, ensureLedger } from '@/lib/wallet-ledger'
import type { ArenaGame } from './arena'
import { anyWin, bracketChampion, bracketOver, createBracket, createTableBracket, isDecided, isRealMatch, openRound, setMatchWinner, setTableResult, voidMatch, type Bracket, type PointRow } from './bracket'
import { createLeague, leagueStandings, MAX_LEAGUE_PLAYERS, setLeagueWinner, voidLeagueMatch } from './league'
import { initState } from './pvp/rules'
import { pickBotNames } from './pvp/tables'
import { tournamentTable } from './tournament-games'
import { livePointStandings, pointStandings, type PointWindow } from './tournament-points'
import { cleanPrizes, cleanTiers, expandLegacyKnockout, prizeTotal, tiersToPrizes, tournamentPayouts, type Payout } from './tournament-prizes'
import {
  MATCH_END_LABEL,
  matchHistoryMode,
  MAX_TOURNAMENT_PLAYERS,
  PACE_MS,
  TABLE_PASS,
  TOURNAMENT_MONEY_GAME,
  isTournamentKind,
  type CashPrize,
  type PrizeTier,
  type TournamentKind,
  type TournamentSponsor,
  cleanJoinMinutes,
  cleanLeague,
  cleanMatchLength,
  entrantsNeeded,
  isFinishReason,
  readFormat,
  roundName,
  roundOpensAt,
  tournamentSeats,
  type FinishReason,
  type LeagueSettings,
  type LiveMatch,
  type MyMatch,
  type TableTour,
  type Tournament,
  type TournamentFormat,
  type TournamentStatus,
} from './tournaments-shared'

export { TOURNAMENT_STATUSES, STATUS_LABEL, MAX_TOURNAMENT_PLAYERS } from './tournaments-shared'
export type { Tournament, TournamentStatus } from './tournaments-shared'

type Row = Record<string, unknown>

const entryKey = (e: Row) => (e.user_id ? String(e.user_id) : `misafir:${e.nickname}`)

const RUNNING_MEMO_MS = 20_000
let runningMemo: { at: number; value: boolean } | null = null

/**
 * "Is my match ready" is asked on every page a member opens. Between tournaments the answer is
 * remembered for a few seconds, so those pages cost one tiny query instead of a scan of the tables.
 */
async function anyRunning() {
  if (runningMemo && Date.now() - runningMemo.at < RUNNING_MEMO_MS) return runningMemo.value
  const r = await pool.query(`SELECT 1 FROM tournaments WHERE status = 'basladi' LIMIT 1`)
  runningMemo = { at: Date.now(), value: Boolean(r.rowCount) }
  return runningMemo.value
}

/** A start, a result or a cancel changes what /turnuvalar shows; outside a request there is nothing to refresh. */
function tournamentChanged() {
  runningMemo = null
  try {
    revalidatePath('/turnuvalar')
  } catch {
    // Called while a page is being rendered: that render already reads the new state.
  }
}

// A Date turned into text loses its milliseconds, so a moment read from the database is used as it is.
const toDate = (v: unknown) => (v instanceof Date ? v : new Date(String(v)))
const isoOrNull = (v: unknown) => (v ? toDate(v).toISOString() : null)
const passed = (v: unknown) => Boolean(v) && toDate(v).getTime() <= Date.now()
const joinMinutesOf = (row: Row) => cleanJoinMinutes((row.settings as { joinMinutes?: unknown } | null)?.joinMinutes)
const matchLengthOf = (row: Row) => cleanMatchLength(String(row.game), (row.settings as { matchLength?: unknown } | null)?.matchLength)
const leagueOf = (row: Row) => cleanLeague((row.settings as { league?: unknown } | null)?.league)
const kindOf = (row: Row): TournamentKind => {
  const k = (row.settings as { kind?: unknown } | null)?.kind
  return isTournamentKind(k) ? k : 'alkanka'
}
const sponsorOf = (row: Row): TournamentSponsor | null => (kindOf(row) === 'sponsor' ? cleanSponsor((row.settings as { sponsor?: unknown } | null)?.sponsor) : null)
const tiersOf = (row: Row) => cleanTiers((row.settings as { tiers?: unknown } | null)?.tiers, readFormat(row.format), Number(row.max_players))

/**
 * Every place is its own rank. A knockout saved before that (no `single` mark) wrote one amount for each
 * round's losers; it is spread over those places so the tournament pays what it promised.
 */
function prizesOf(row: Row, format: TournamentFormat, seats: number) {
  const maxPlayers = Number(row.max_players)
  const raw = Array.isArray(row.prizes) ? (row.prizes as unknown[]).map((n) => Math.max(0, Math.round(Number(n) || 0))) : []
  const single = Boolean((row.settings as { single?: unknown } | null)?.single)
  const list = format === 'eleme' && !single && raw.length > seats ? expandLegacyKnockout(raw, seats, maxPlayers) : raw
  return cleanPrizes(list, format, maxPlayers, seats)
}

function cleanSponsor(raw: unknown): TournamentSponsor | null {
  const o = (raw ?? {}) as Record<string, unknown>
  const slug = String(o.slug ?? '').trim().slice(0, 80)
  if (!slug) return null
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 500) : null)
  return { slug, name: String(o.name ?? slug).slice(0, 80), logo: text(o.logo), link: text(o.link), needAccount: o.needAccount !== false }
}

/** The games a points league counts: from the moment it started until its end time, or until now while it has none. */
const pointWindow = (row: Row, bracket: Bracket | null): PointWindow => ({
  id: Number(row.id),
  game: String(row.game),
  from: toDate(bracket?.from ?? row.starts_at),
  to: row.ends_at ? toDate(row.ends_at) : new Date(),
  league: leagueOf(row),
})

/**
 * Players per table. Once paired, a tournament keeps the size it was paired with, so one that started
 * as a duel before its game moved to shared tables is played out as a duel.
 */
const tableSizeOf = (row: Row) => {
  const bracket = row.bracket as Bracket | null
  return bracket ? (bracket.seats ?? 2) : (tournamentSeats(String(row.game)) ?? 2)
}

function mapRow(r: Row, entries: Row[], tables: Row[], livePoints?: PointRow[]): Tournament {
  const own = entries.filter((e) => e.tournament_id === r.id)
  const names: Record<string, string> = {}
  for (const e of own) names[entryKey(e)] = String(e.nickname)
  const bracket = (r.bracket as Bracket | null) ?? null
  const tableSize = tableSizeOf(r)
  const format = readFormat(r.format)
  const league = leagueOf(r)
  const liveMatches: LiveMatch[] = tables
    .filter((t) => t.tournament_id === r.id)
    .map((t) => ({
      tableId: String(t.id),
      round: Number(t.round_no),
      match: Number(t.match_no),
      players: ((t.players as { id: string; bot?: boolean }[]) ?? []).filter((p) => !p.bot).map((p) => p.id),
      status: String(t.status),
    }))
  let currentRound: number | null = null
  if (bracket && r.status === 'basladi') {
    const idx = bracket.rounds.findIndex((round) => round.some((m) => isRealMatch(m) && !isDecided(m)))
    currentRound = idx >= 0 ? idx : null
  }
  // A paced league waits for the day of its next round once the round before it is played out.
  let nextRoundAt: string | null = null
  if (format === 'lig' && PACE_MS[league.pace] && currentRound != null && currentRound > 0 && !liveMatches.some((m) => m.round === currentRound)) {
    const opens = roundOpensAt(toDate(r.starts_at), currentRound, league.pace)
    if (opens.getTime() > Date.now()) nextRoundAt = opens.toISOString()
  }
  return {
    id: Number(r.id),
    game: r.game as ArenaGame,
    title: String(r.title),
    description: String(r.description ?? ''),
    rules: String(r.rules ?? ''),
    entryFee: Number(r.entry_fee),
    prizePool: Number(r.prize_pool),
    prizes: prizesOf(r, format, tableSize),
    prizeNote: String(r.prize_note ?? ''),
    kind: kindOf(r),
    sponsor: sponsorOf(r),
    tiers: tiersOf(r),
    maxPlayers: Number(r.max_players),
    tableSize,
    startsAt: new Date(String(r.starts_at)).toISOString(),
    endsAt: isoOrNull(r.ends_at),
    joinMinutes: joinMinutesOf(r),
    matchLength: matchLengthOf(r),
    finishedAt: isoOrNull(r.finished_at),
    finishReason: isFinishReason(r.finish_reason) ? r.finish_reason : null,
    status: r.status as TournamentStatus,
    format,
    league,
    nextRoundAt,
    points: format === 'puan' ? (bracket?.table?.length ? bracket.table : (livePoints ?? null)) : null,
    winner: (r.winner as string | null) ?? null,
    bracket,
    names,
    liveMatches,
    currentRound,
    entries: own.map((e) => ({
      id: Number(e.id),
      userId: (e.user_id as string | null) ?? null,
      nickname: String(e.nickname),
      telegram: String(e.telegram ?? ''),
      createdAt: new Date(String(e.created_at)).toISOString(),
    })),
  }
}

async function load(where: string, params: unknown[]) {
  const t = await pool.query(`SELECT * FROM tournaments ${where}`, params)
  if (!t.rows.length) return []
  const ids = t.rows.map((r) => r.id)
  const [entries, tables] = await Promise.all([
    pool.query('SELECT * FROM tournament_entries WHERE tournament_id = ANY($1) ORDER BY created_at ASC', [ids]),
    pool.query(`SELECT id, tournament_id, round_no, match_no, players, status FROM game_tables
      WHERE tournament_id = ANY($1) AND status = 'oynaniyor'`, [ids]),
  ])
  // A running points league has no table of its own yet: its standing is read from the entrants' games.
  const points = new Map<unknown, PointRow[]>()
  for (const r of t.rows) {
    if (r.status !== 'basladi' || readFormat(r.format) !== 'puan' || !r.bracket) continue
    const order = entries.rows.filter((e) => e.tournament_id === r.id).map(entryKey)
    const rows = await livePointStandings(pointWindow(r, r.bracket as Bracket), order).catch((error) => {
      console.error('[tournaments] puan durumu okunamadı', (error as Error).message)
      return undefined
    })
    if (rows) points.set(r.id, rows)
  }
  return t.rows.map((r) => mapRow(r, entries.rows, tables.rows, points.get(r.id)))
}

/** Like `listTournaments`, but a failed read is an error instead of an empty list. */
export async function readTournaments(): Promise<Tournament[]> {
  // Whoever looks at the list also moves the clock: a start that is due, a forfeit, an end time.
  const { tournamentTick } = await import('./tournament-run')
  await tournamentTick().catch((error) => console.error('[tournaments] saat kontrolü', error))
  return load(
    `ORDER BY CASE status WHEN 'basladi' THEN 0 WHEN 'kayit' THEN 1 WHEN 'bitti' THEN 2 ELSE 3 END, starts_at ASC`,
    [],
  )
}

export async function listTournaments(): Promise<Tournament[]> {
  try {
    return await readTournaments()
  } catch (error) {
    console.error('[tournaments] liste okunamadı', error)
    return []
  }
}

export async function getTournament(id: number): Promise<Tournament | null> {
  return (await load('WHERE id = $1', [id]))[0] ?? null
}

export type TournamentInput = {
  game: ArenaGame
  title: string
  description: string
  rules: string
  entryFee: number
  /** KC per finishing place, best first. The pool shown on the site is worked out from these. */
  prizes: number[]
  prizeNote: string
  maxPlayers: number
  startsAt: string
  /** When the tournament is closed whatever is still being played. */
  endsAt?: string | null
  /** Minutes a player has to sit down once a match opens. */
  joinMinutes?: number
  /** How long one match is, for the games with that choice. */
  matchLength?: number | null
  format: TournamentFormat
  /** A league's own settings: round pace and legs for a fixture league, counted games for a points league. */
  league?: Partial<LeagueSettings>
  kind?: TournamentKind
  sponsor?: TournamentSponsor | null
  /** Ranking ranges for a league; when given they decide `prizes`. */
  tiers?: PrizeTier[]
}

/** What may still change once the first matches are open. */
export type RunningInput = { endsAt: string; description: string; prizeNote: string }

const clampPlayers = (n: number, format: TournamentFormat) =>
  Math.min(format === 'lig' ? MAX_LEAGUE_PLAYERS : MAX_TOURNAMENT_PLAYERS, Math.max(2, Math.floor(n)))

const TOURNAMENT_COLUMNS: [string, string][] = [
  ['prizes', 'jsonb'],
  ['ends_at', 'timestamptz'],
  ['settings', 'jsonb'],
  ['finished_at', 'timestamptz'],
  ['finish_reason', 'text'],
  // `winner` is the name shown on the site; the member behind it is kept so a win can be counted for that member.
  ['winner_id', 'text'],
  // Set when the "starts soon" post went out, so it goes out once however many servers run the clock.
  ['reminded_at', 'timestamptz'],
  ]

/** Minutes before the start at which the reminder goes out. */
export const REMIND_BEFORE_MIN = 30

/**
 * Claims every tournament that starts within the next `REMIND_BEFORE_MIN` minutes and has not been reminded yet.
 * The claim is a single UPDATE, so two clocks running at once never post the same reminder twice.
 */
export async function claimDueReminders() {
  await ensureColumns()
  const r = await pool.query<{ id: number; title: string; starts_at: Date; entry_fee: number; max_players: number; entrants: number }>(
    `UPDATE tournaments t SET reminded_at = now()
      WHERE t.status = 'kayit' AND t.reminded_at IS NULL
        AND t.starts_at > now() AND t.starts_at <= now() + make_interval(mins => $1)
      RETURNING t.id, t.title, t.starts_at, t.entry_fee, t.max_players,
        (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id = t.id) AS entrants`,
    [REMIND_BEFORE_MIN],
  )
  return r.rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    startsAt: row.starts_at,
    entryFee: Number(row.entry_fee),
    maxPlayers: Number(row.max_players),
    entrants: Number(row.entrants),
  }))
}

/**
 * A table still open for a tournament that is deleted, cancelled or finished can never close by itself:
 * it would sit in the list of live tables for ever. Returns how many were closed.
 */
export async function closeOrphanTables() {
  const r = await pool.query(
    `UPDATE game_tables g SET status = 'iptal', updated_at = now(), options = COALESCE(g.options, '{}'::jsonb) || '{"how":"iptal"}'::jsonb
     WHERE g.tournament_id IS NOT NULL AND g.status = 'oynaniyor'
       AND NOT EXISTS (SELECT 1 FROM tournaments t WHERE t.id = g.tournament_id AND t.status = 'basladi')`,
  )
  return r.rowCount ?? 0
}

/** For code outside this file that reads a column added after the table was first created. */
export const tournamentColumnsReady = () => ensureColumns()

let columnsReady: Promise<unknown> | null = null

/** Never call this inside a transaction that already locked a tournament row: adding a column would wait on that lock. */
function ensureColumns() {
  columnsReady ??= (async () => {
    const seen = await pool.query(
      `SELECT ARRAY(SELECT column_name::text FROM information_schema.columns WHERE table_name = 'tournaments') AS cols,
              ARRAY(SELECT indexname::text FROM pg_indexes WHERE tablename = 'game_tables') AS idx`,
    )
    const cols: string[] = seen.rows[0]?.cols ?? []
    const indexes: string[] = seen.rows[0]?.idx ?? []
    for (const [name, type] of TOURNAMENT_COLUMNS) {
      if (!cols.includes(name)) await pool.query(`ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS ${name} ${type}`)
    }
    await pool.query(`CREATE TABLE IF NOT EXISTS tournament_payouts (
      tournament_id int NOT NULL, player_key text NOT NULL, place int NOT NULL, amount int NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (tournament_id, player_key))`)
    // A sponsor tournament pays cash outside the site: each place owed is kept here until the panel marks it paid.
    await pool.query(`CREATE TABLE IF NOT EXISTS tournament_cash_prizes (
      tournament_id int NOT NULL, player_key text NOT NULL, user_id text, name text NOT NULL, place int NOT NULL,
      label text NOT NULL, amount int NOT NULL, sponsor text NOT NULL, account text,
      status text NOT NULL DEFAULT 'bekliyor', paid_at timestamptz, paid_by text,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (tournament_id, player_key))`)
    // The clock looks up a tournament's open tables every time it runs; without this it reads every table on the site.
    if (!indexes.includes('game_tables_tournament_idx')) {
      await pool
        .query(`CREATE INDEX IF NOT EXISTS game_tables_tournament_idx ON game_tables (tournament_id, status) WHERE tournament_id IS NOT NULL`)
        .catch((error) => console.error('[tournaments] masa dizini kurulamadı', (error as Error).message))
    }
    await closeOrphanTables().catch((error) => console.error('[tournaments] sahipsiz masalar kapatılamadı', (error as Error).message))
  })().catch((error) => {
    columnsReady = null
    throw error
  })
  return columnsReady
}

function prizeColumns(t: TournamentInput) {
  const seats = tournamentSeats(t.game) ?? 2
  const maxPlayers = clampPlayers(t.maxPlayers, t.format)
  const tiers = cleanTiers(t.tiers, t.format, maxPlayers)
  const prizes = cleanPrizes(tiers.length ? tiersToPrizes(tiers) : t.prizes, t.format, maxPlayers, seats)
  return { maxPlayers, seats, prizes: JSON.stringify(prizes), pool: prizeTotal(t.format, maxPlayers, prizes, seats) }
}

const settingsOf = (t: TournamentInput) => {
  const matchLength = cleanMatchLength(t.game, t.matchLength)
  return JSON.stringify({
    joinMinutes: cleanJoinMinutes(t.joinMinutes),
    ...(matchLength === null ? {} : { matchLength }),
    ...(t.format === 'eleme' ? {} : { league: cleanLeague(t.league) }),
    ...(t.kind === 'sponsor' && t.sponsor ? { kind: 'sponsor', sponsor: cleanSponsor(t.sponsor) } : {}),
    single: true,
  })
}

export async function createTournament(t: TournamentInput) {
  await ensureColumns()
  const p = prizeColumns(t)
  const { rows: made } = await pool.query<{ id: string | number }>(
    `INSERT INTO tournaments (game, title, description, rules, entry_fee, prize_pool, prize_note, max_players, starts_at, format, table_size, prizes, ends_at, settings)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$14,$11::jsonb,$12,$13::jsonb)
     RETURNING id`,
    [t.game, t.title, t.description, t.rules, t.entryFee, p.pool, t.prizeNote, p.maxPlayers, t.startsAt, t.format, p.prizes, t.endsAt ?? null, settingsOf(t), p.seats],
  )
  return { id: Number(made[0]?.id), prizePool: Number(p.pool) || 0, maxPlayers: Number(p.maxPlayers) || 0 }
}

/** Everything can change while entries are open. False when the tournament has already started or closed. */
export async function updateTournament(id: number, t: TournamentInput) {
  await ensureColumns()
  const p = prizeColumns(t)
  const r = await pool.query(
    `UPDATE tournaments SET game=$2, title=$3, description=$4, rules=$5, entry_fee=$6, prize_pool=$7, prize_note=$8,
       max_players=$9, starts_at=$10, format=$11, prizes=$12::jsonb, ends_at=$13, settings=$14::jsonb, table_size=$15 WHERE id=$1 AND status = 'kayit' RETURNING id`,
    [id, t.game, t.title, t.description, t.rules, t.entryFee, p.pool, t.prizeNote, p.maxPlayers, t.startsAt, t.format, p.prizes, t.endsAt ?? null, settingsOf(t), p.seats],
  )
  if (r.rowCount) tournamentChanged()
  return Boolean(r.rowCount)
}

/** A tournament being played keeps its game, players, fee and prizes; only its end time and its texts can change. */
export async function updateRunningTournament(id: number, t: RunningInput) {
  await ensureColumns()
  const r = await pool.query(
    `UPDATE tournaments SET ends_at = $2, description = $3, prize_note = $4 WHERE id = $1 AND status = 'basladi' RETURNING id`,
    [id, t.endsAt, t.description, t.prizeNote],
  )
  if (r.rowCount) tournamentChanged()
  return Boolean(r.rowCount)
}

let entriesReady: Promise<unknown> | null = null

/** Never call this inside a transaction that already locked a tournament row: changing the entries table would wait on that lock. */
function ensureEntries() {
  entriesReady ??= (async () => {
    const seen = await pool.query(
      `SELECT (SELECT count(*) FROM information_schema.columns WHERE table_name = 'tournament_entries' AND column_name = 'fee_paid')::int AS col,
              ARRAY(SELECT indexname::text FROM pg_indexes WHERE tablename = 'tournament_entries') AS idx`,
    )
    const indexes: string[] = seen.rows[0]?.idx ?? []
    if (!seen.rows[0]?.col) {
      await pool.query('ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS fee_paid int')
      // Entries made before the fee was stored paid what the tournament asked at the time this ran.
      await pool.query(
        `UPDATE tournament_entries e SET fee_paid = t.entry_fee FROM tournaments t WHERE t.id = e.tournament_id AND e.fee_paid IS NULL`,
      )
    }
    // Two members can share a display name; the member is what may enter only once.
    // The new index goes in first and the old one leaves only once it is there: if existing rows keep
    // the new one from being built, the table must not be left with no unique index at all.
    let byMember = indexes.includes('tournament_entries_member')
    if (!byMember) {
      byMember = await pool
        .query(`CREATE UNIQUE INDEX IF NOT EXISTS tournament_entries_member ON tournament_entries (tournament_id, user_id) WHERE user_id IS NOT NULL`)
        .then(() => true)
        .catch((error) => {
          console.error('[tournaments] üye dizini kurulamadı, ad dizini yerinde bırakıldı', (error as Error).message)
          return false
        })
    }
    if (byMember && indexes.includes('tournament_entries_unique')) await pool.query('DROP INDEX IF EXISTS tournament_entries_unique')
  })().catch((error) => {
    entriesReady = null
    throw error
  })
  return entriesReady
}

const ensureAll = () => Promise.all([ensureColumns(), ensureEntries(), ensureLedger()])

/**
 * Runs `fn` in one transaction that holds the tournament's row. Joining, leaving, removing an entrant,
 * starting, recording a result and closing all go through here, so none of them can see a half-finished other.
 */
async function withTournament<T>(
  id: number,
  fn: (client: PoolClient, row: Row | undefined) => Promise<T>,
  opts: { lockWaitMs?: number } = {},
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (opts.lockWaitMs) await client.query(`SET LOCAL lock_timeout = '${Math.max(1, Math.floor(opts.lockWaitMs))}ms'`)
    const t = await client.query('SELECT * FROM tournaments WHERE id = $1 FOR UPDATE', [id])
    const out = await fn(client, t.rows[0])
    await client.query('COMMIT')
    return out
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** What the entrant was actually charged, which is not the tournament's fee if the fee was edited afterwards. */
const paidFee = (entry: Row, tournament: Row) => Number(entry.fee_paid ?? tournament.entry_fee ?? 0)

type Refund = { userId: string; name: string; fee: number }

type PaidPrize = { userId: string; name: string; amount: number; what: string }

/** What closing a tournament leaves to do once its transaction has committed. */
type Closed = {
  id: number
  status: 'bitti' | 'iptal'
  reason: FinishReason
  title: string
  refunds: Refund[]
  entrants: Refund[]
  prizes?: PaidPrize[]
  champion?: string | null
}

/**
 * Fees, refunds and prizes are written as coin movements under their own game name, never as a played game:
 * play counters, win counters and the daily game limit must not move when coins change hands.
 */
async function noteFee(userId: string, name: string, label: string, fee: number, refund: boolean) {
  await recordHistory({
    userId,
    userName: name,
    game: TOURNAMENT_MONEY_GAME,
    mode: 'harcama',
    opponent: label,
    stake: fee,
    result: refund ? 'refund' : 'loss',
    delta: refund ? fee : -fee,
  }).catch((error) => console.error('[tournaments] ücret geçmişi yazılamadı', (error as Error).message))
}

/** Gives the fee back inside the caller's transaction. False means there was no wallet to pay into. */
async function refundIn(client: PoolClient, userId: string, fee: number) {
  if (fee <= 0) return true
  return (await applyCoins(userId, fee, 'Turnuva iadesi', { client })) !== null
}

/**
 * Cancels inside the caller's transaction: the status change, every refund and the closing of the open
 * tables commit together, so a failure half way leaves the tournament untouched and the cancel can be repeated.
 */
async function cancelIn(client: PoolClient, row: Row, reason: FinishReason): Promise<Closed> {
  await client.query(`UPDATE tournaments SET status = 'iptal', finished_at = now(), finish_reason = $2 WHERE id = $1`, [row.id, reason])
  const entries = await client.query(
    'SELECT user_id, nickname, fee_paid FROM tournament_entries WHERE tournament_id = $1 AND user_id IS NOT NULL ORDER BY id ASC',
    [row.id],
  )
  const refunds: Refund[] = []
  const entrants: Refund[] = []
  for (const entry of entries.rows) {
    const fee = paidFee(entry, row)
    const who = { userId: String(entry.user_id), name: String(entry.nickname), fee: Math.max(0, fee) }
    if (fee <= 0) {
      entrants.push(who)
      continue
    }
    if (await refundIn(client, entry.user_id, fee)) {
      refunds.push(who)
      entrants.push(who)
    } else {
      console.error('[tournaments] iade edilecek cüzdan yok', entry.user_id)
      entrants.push({ ...who, fee: 0 })
    }
  }
  await client.query(
    `UPDATE game_tables SET status = 'iptal', updated_at = now(), options = COALESCE(options, '{}'::jsonb) || '{"how":"iptal"}'::jsonb
     WHERE tournament_id = $1 AND status = 'oynaniyor'`,
    [row.id],
  )
  return { id: Number(row.id), status: 'iptal', reason, title: String(row.title), refunds, entrants }
}

/** History rows, badges and messages are written after the commit: they may fail without undoing a cancel or a result. */
async function afterClose(closed: Closed | null) {
  if (!closed) return false
  for (const r of closed.refunds) await noteFee(r.userId, r.name, `İptal iadesi: ${closed.title}`, r.fee, true)
  for (const p of closed.prizes ?? []) {
    await recordHistory({ userId: p.userId, userName: p.name, game: TOURNAMENT_MONEY_GAME, mode: 'odul', opponent: `${p.what}: ${closed.title}`, stake: 0, result: 'win', delta: p.amount }).catch((error) =>
      console.error('[tournaments] ödül geçmişi yazılamadı', (error as Error).message),
    )
  }
  if (closed.champion) {
    const { rewardTournamentWin } = await import('@/lib/kanka-puan')
    await rewardTournamentWin(closed.champion, closed.id, closed.title)
  }
  if (closed.status === 'iptal' && closed.entrants.length) {
    const { notifyCancelled } = await import('./tournament-notify')
    await notifyCancelled({ title: closed.title, reason: closed.reason, entrants: closed.entrants })
  }
  tournamentChanged()
  return true
}

/** Closes an open or running tournament and returns every fee. */
async function closeAndRefund(id: number, reason: FinishReason) {
  await ensureAll()
  const closed = await withTournament(id, async (client, row) => {
    if (!row || (row.status !== 'kayit' && row.status !== 'basladi')) return null
    return cancelIn(client, row, reason)
  })
  return afterClose(closed)
}

export async function cancelTournament(id: number) {
  await closeAndRefund(id, 'panel')
}

export async function deleteTournament(id: number) {
  await closeAndRefund(id, 'panel')
  await pool.query(`UPDATE game_tables SET status = 'iptal' WHERE tournament_id = $1 AND status = 'oynaniyor'`, [id])
  await pool.query('DELETE FROM tournament_entries WHERE tournament_id = $1', [id])
  await pool.query('DELETE FROM tournaments WHERE id = $1', [id])
  tournamentChanged()
}

export async function joinTournament(m: Member, id: number) {
  await assertCanPlay(m.id)
  const { withUserLock } = await import('@/lib/user-lock')
  return withUserLock(`tournament:${id}:${m.id}`, () => joinTournamentLocked(m, id))
}

/**
 * A crowd pressing "join" at the same moment queues on the tournament's row, and every waiter holds a pool
 * connection while it waits. Only a few joins per server instance may wait at once, so the rest of the site on
 * that instance keeps its connections; the others wait here in memory, which costs the database nothing.
 */
const JOIN_WAITERS = 3
/** How long a join waits for the tournament's lock before it tells the member to try again. */
const JOIN_LOCK_WAIT_MS = 8_000
/** How long a join may queue in memory on this instance before it gives up the same way. */
const JOIN_QUEUE_MS = 20_000
const JOIN_BUSY = 'Turnuvaya şu an çok kişi aynı anda katılıyor kanka, birkaç saniye sonra tekrar dene.'

let joinsWaiting = 0
const joinQueue: (() => void)[] = []

async function inJoinGate<T>(fn: () => Promise<T>): Promise<T> {
  if (joinsWaiting >= JOIN_WAITERS) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const at = joinQueue.indexOf(go)
        if (at >= 0) joinQueue.splice(at, 1)
        reject(new Error(JOIN_BUSY))
      }, JOIN_QUEUE_MS)
      const go = () => {
        clearTimeout(timer)
        resolve()
      }
      joinQueue.push(go)
    })
  } else {
    joinsWaiting++
  }
  try {
    return await fn()
  } finally {
    const next = joinQueue.shift()
    if (next) next()
    else joinsWaiting--
  }
}

/** The lock wait ran out (55P03): the tournament is busy, not broken. */
const lockTimedOut = (error: unknown) => (error as { code?: string })?.code === '55P03'

/**
 * The same checks the locked transaction makes, read without any lock. Most of a crowd that arrives after the
 * last seat is gone, or taps twice, is turned away here and never queues on the tournament's row.
 */
async function joinPrecheck(userId: string, id: number) {
  const r = await pool.query(
    `SELECT t.status, t.starts_at, t.max_players,
            (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id = t.id) AS n,
            EXISTS (SELECT 1 FROM tournament_entries e WHERE e.tournament_id = t.id AND e.user_id = $2) AS mine
     FROM tournaments t WHERE t.id = $1`,
    [id, userId],
  )
  const row = r.rows[0]
  if (!row || row.status !== 'kayit') throw new Error('Bu turnuvanın kayıtları kapalı.')
  if (passed(row.starts_at)) throw new Error('Kayıt süresi doldu, turnuva başlıyor.')
  if (row.mine) throw new Error('Bu turnuvaya zaten kayıtlısın.')
  if (Number(row.n) >= Number(row.max_players)) throw new Error('Turnuva kontenjanı doldu.')
}

async function joinTournamentLocked(m: Member, id: number) {
  // The wallet has to exist before the transaction: creating it inside would be rolled back with a refused entry.
  await Promise.all([ensureAll(), getBalance(m.id)])
  await joinPrecheck(m.id, id)
  await assertSponsorEntry(m.id, id)
  const paid = await inJoinGate(() => joinIn(m, id)).catch((error) => {
    if (lockTimedOut(error)) throw new Error(JOIN_BUSY)
    throw error
  })
  if (paid.fee > 0) await noteFee(m.id, m.name, `Kayıt: ${paid.title}`, paid.fee, false)
}

function joinIn(m: Member, id: number) {
  return withTournament(id, async (client, row) => {
    if (!row || row.status !== 'kayit') throw new Error('Bu turnuvanın kayıtları kapalı.')
    // Entries close at the start time itself, not whenever the start happens to be processed.
    if (passed(row.starts_at)) throw new Error('Kayıt süresi doldu, turnuva başlıyor.')
    const taken = await client.query(
      'SELECT count(*)::int AS n, (count(*) FILTER (WHERE user_id = $2))::int AS mine FROM tournament_entries WHERE tournament_id = $1',
      [id, m.id],
    )
    if (taken.rows[0].mine) throw new Error('Bu turnuvaya zaten kayıtlısın.')
    if (taken.rows[0].n >= Number(row.max_players)) throw new Error('Turnuva kontenjanı doldu.')
    const fee = Number(row.entry_fee)
    if (fee > 0 && (await applyCoins(m.id, -fee, 'Turnuva giriş ücreti', { min: 0, client })) === null) throw new Error('Yetersiz Kanka Coin.')
    await client.query(`INSERT INTO tournament_entries (tournament_id, nickname, telegram, user_id, fee_paid) VALUES ($1, $2, '', $3, $4)`, [
      id,
      m.name,
      m.id,
      fee,
    ])
    return { fee, title: String(row.title) }
  }, { lockWaitMs: JOIN_LOCK_WAIT_MS })
}

/**
 * A sponsor tournament pays cash into the member's account at that sponsor and is part of the sponsor area:
 * the member must have confirmed being 18 and, when the panel asks for it, have an approved account there.
 */
async function assertSponsorEntry(userId: string, id: number) {
  const r = await pool.query('SELECT settings, format, max_players FROM tournaments WHERE id = $1', [id])
  const row = r.rows[0]
  if (!row) return
  const sponsor = sponsorOf(row)
  if (!sponsor) return
  const adult = await pool.query('SELECT 1 FROM member_adults WHERE user_id = $1', [userId]).then((x) => x.rowCount! > 0).catch(() => false)
  if (!adult) throw new Error('Sponsor turnuvasına katılmak için önce Sponsorlar bölümünde 18 yaşından büyük olduğunu onayla.')
  if (!sponsor.needAccount) return
  const linked = await pool
    .query(`SELECT 1 FROM sponsor_accounts WHERE user_id = $1 AND site_id = $2 AND status = 'approved'`, [userId, sponsor.slug])
    .then((x) => x.rowCount! > 0)
    .catch(() => false)
  if (!linked) throw new Error(`Bu turnuvanın ödülü ${sponsor.name} hesabına nakit ödenir. Katılmak için Profil → Hesaplar bölümünden ${sponsor.name} hesabını bağla ve onaylanmasını bekle.`)
}

export async function leaveTournament(m: Member, id: number) {
  await Promise.all([ensureAll(), getBalance(m.id)])
  const back = await withTournament(id, async (client, row) => {
    if (!row || row.status !== 'kayit') throw new Error('Turnuva başladıktan sonra ayrılamazsın.')
    const del = await client.query('DELETE FROM tournament_entries WHERE tournament_id = $1 AND user_id = $2 RETURNING fee_paid', [id, m.id])
    if (!del.rowCount) return null
    const fee = paidFee(del.rows[0], row)
    if (!(await refundIn(client, m.id, fee))) throw new Error('Ücret iade edilemedi, kaydın duruyor. Birazdan tekrar dene.')
    return { fee, title: String(row.title) }
  })
  if (back && back.fee > 0) await noteFee(m.id, m.name, `İade: ${back.title}`, back.fee, true)
}

export async function removeEntry(entryId: number) {
  await ensureAll()
  const found = await pool.query('SELECT tournament_id, user_id FROM tournament_entries WHERE id = $1', [entryId])
  const entry = found.rows[0]
  if (!entry) throw new Error('Kayıt bulunamadı. Sayfayı yenile.')
  if (entry.user_id) await getBalance(entry.user_id)
  const back = await withTournament(Number(entry.tournament_id), async (client, row) => {
    if (!row || row.status !== 'kayit') throw new Error('Turnuva başladıktan sonra katılımcı çıkarılamaz.')
    const del = await client.query('DELETE FROM tournament_entries WHERE id = $1 RETURNING user_id, nickname, fee_paid', [entryId])
    const gone = del.rows[0]
    if (!gone) throw new Error('Kayıt bulunamadı. Sayfayı yenile.')
    const who = { name: String(gone.nickname), title: String(row.title) }
    if (!gone.user_id) return { ...who, userId: null, fee: 0 }
    const fee = paidFee(gone, row)
    if (!(await refundIn(client, gone.user_id, fee))) throw new Error('Ücret iade edilemedi, kayıt silinmedi.')
    return { ...who, userId: String(gone.user_id), fee }
  })
  if (back.userId && back.fee > 0) await noteFee(back.userId, back.name, `Kayıt iadesi: ${back.title}`, back.fee, true)
  return { name: back.name, title: back.title, fee: Math.max(0, back.fee) }
}

/** Pairs the entrants inside the caller's transaction. The entrants are read under the tournament's lock: whoever is paired is exactly whoever is registered. */
async function pairIn(client: PoolClient, row: Row) {
  const seats = tournamentSeats(String(row.game))
  if (!seats) throw new Error('Bu oyunda turnuva oynanamıyor.')
  const entries = await client.query('SELECT user_id, nickname FROM tournament_entries WHERE tournament_id = $1 ORDER BY created_at ASC', [row.id])
  const format = readFormat(row.format)
  const needed = entrantsNeeded(format, seats)
  if (entries.rows.length < needed) throw new Error(`Başlatmak için en az ${needed} oyuncu gerekli.`)
  const keys = entries.rows.map(entryKey)
  // A points league pairs nobody. Its games count from the announced start, or from now when it is started early.
  const bracket: Bracket =
    format === 'puan'
      ? { group: 2, rounds: [], from: (passed(row.starts_at) ? toDate(row.starts_at) : new Date()).toISOString() }
      : seats > 2
        ? createTableBracket(keys, seats, TABLE_PASS)
        : format === 'lig'
          ? createLeague(keys, leagueOf(row).legs)
          : createBracket(keys, 2)
  await client.query(`UPDATE tournaments SET status = 'basladi', bracket = $2::jsonb, winner = NULL, table_size = $3 WHERE id = $1`, [
    row.id,
    JSON.stringify(bracket),
    seats,
  ])
}

/** Why this tournament cannot be paired at all, whoever has entered: its game or its format has no tournament any more. */
function unplayable(row: Row) {
  const seats = tournamentSeats(String(row.game))
  if (!seats) return 'Bu oyunda artık turnuva oynanmıyor. Turnuvayı iptal et ya da "Bilgileri düzenle"den oyunu değiştir.'
  if (seats > 2 && row.format === 'lig') return 'Bu oyun ortak masalarda oynanıyor, lig düzeni yok. "Bilgileri düzenle"den düzeni eleme yap.'
  return null
}

/** The panel's "start now": pairs every entrant at once and opens all first-round tables together. */
export async function startTournament(id: number) {
  await ensureAll()
  const started = await withTournament(id, async (client, row) => {
    if (!row || row.status !== 'kayit') return false
    const blocked = unplayable(row)
    if (blocked) throw new Error(blocked)
    if (passed(row.ends_at)) throw new Error('Bitiş saati geçmiş. Önce "Bilgileri düzenle"den bitiş saatini ileri al.')
    await pairIn(client, row)
    return true
  })
  if (!started) return
  await openReadyMatches(id)
  tournamentChanged()
}

/**
 * The start time has come. With enough entrants (two for a duel, one full table otherwise) the
 * tournament starts; otherwise, or when it could not be played any more, it is cancelled and every fee goes back.
 */
export async function startDueTournament(id: number) {
  await ensureAll()
  const out = await withTournament(id, async (client, row) => {
    if (!row || row.status !== 'kayit' || !passed(row.starts_at)) return null
    const entered = await client.query('SELECT count(*)::int AS n FROM tournament_entries WHERE tournament_id = $1', [id])
    const reason: FinishReason | null = passed(row.ends_at)
      ? 'gec'
      : unplayable(row)
        ? 'oyun'
        : entered.rows[0].n < entrantsNeeded(readFormat(row.format), tournamentSeats(String(row.game)) ?? 2)
          ? 'kayit-yok'
          : null
    if (reason) return { closed: await cancelIn(client, row, reason) }
    await pairIn(client, row)
    return { closed: null }
  })
  if (!out) return
  if (out.closed) {
    await afterClose(out.closed)
    return
  }
  await openReadyMatches(id)
  tournamentChanged()
}

type Opened = { game: string; title: string; round: string; joinMinutes: number; shared: boolean; matches: { tableId: string; players: { id: string; name: string }[] }[] }

/** How soon the clock looks again at a paced league whose round is being played. */
const ROUND_RECHECK_MS = 30_000

/**
 * When the clock next has to look at a tournament by itself. Every other round is opened by the result
 * that ends the round before it; only a paced league has a round that opens because its day has come.
 * Kept per server instance: a tournament not listed here is simply looked at once.
 */
const roundClock = new Map<number, number>()

/** For the tournament clock: opens the round of a paced league whose day has come. Costs nothing until that moment. */
export async function openDueRound(id: number) {
  if ((roundClock.get(id) ?? 0) > Date.now()) return
  await openReadyMatches(id)
}

/**
 * Opens a table for every match whose players are known and still unplayed, but only
 * once the whole previous round has finished so winners wait and advance together. When
 * nothing is left to play it closes the tournament instead. At a shared table the seats
 * nobody is named for go to bots, which can neither go through nor win anything.
 * A league that plays a round a day or a week also waits for that round's moment.
 */
async function openReadyMatches(id: number) {
  await ensureAll()
  const out = await withTournament(id, async (client, row): Promise<{ closed?: Closed | null; opened?: Opened } | null> => {
    if (!row || row.status !== 'basladi' || !row.bracket) return null
    const format = readFormat(row.format)
    const pace = format === 'lig' ? leagueOf(row).pace : 'ardarda'
    roundClock.set(id, PACE_MS[pace] ? Date.now() + ROUND_RECHECK_MS : Number.POSITIVE_INFINITY)
    // A points league has no matches to open and is only ever closed by its end time.
    if (format === 'puan') return null
    const bracket = row.bracket as Bracket
    if (bracketOver(bracket)) return { closed: await finishTournament(client, row, bracket, 'tamam') }
    // Past the end time no new match opens: the tournament is about to be closed as it stands.
    if (passed(row.ends_at)) return null
    const roundIdx = openRound(bracket)
    if (roundIdx < 0) return null
    // The first round opens with the tournament, also when the panel starts it ahead of its hour.
    if (PACE_MS[pace] && roundIdx > 0) {
      const opens = roundOpensAt(toDate(row.starts_at), roundIdx, pace).getTime()
      if (opens > Date.now()) {
        roundClock.set(id, opens)
        return null
      }
    }
    const seats = bracket.seats ?? 2
    const setup = tournamentTable(String(row.game), seats, matchLengthOf(row))
    const existing = await client.query(
      `SELECT match_no FROM game_tables WHERE tournament_id = $1 AND round_no = $2 AND status IN ('oynaniyor','bitti')`,
      [id, roundIdx],
    )
    const opened = new Set(existing.rows.map((e) => Number(e.match_no)))
    const names = await client.query('SELECT user_id, nickname FROM tournament_entries WHERE tournament_id = $1', [id])
    const nicknames = new Map<string, string>(names.rows.map((n) => [entryKey(n), String(n.nickname)]))
    const tables: { match_no: number; players: unknown; state: unknown; bots: number }[] = []
    for (const [mi, match] of bracket.rounds[roundIdx].entries()) {
      if (!isRealMatch(match) || isDecided(match) || opened.has(mi)) continue
      const keys = match.players.filter((p): p is string => Boolean(p))
      const botSeats = Array.from({ length: Math.max(0, seats - keys.length) }, (_, i) => keys.length + i)
      const botNames = pickBotNames(botSeats.length)
      tables.push({
        match_no: mi,
        players: [
          ...keys.map((key, seat) => ({ id: key, name: nicknames.get(key) ?? key, seat })),
          ...botSeats.map((seat, i) => ({ id: `bot:${seat}`, name: botNames[i], seat, bot: true })),
        ],
        state: initState(row.game as never, { ...setup, bots: botSeats.length, botSeats }),
        bots: botSeats.length,
      })
    }
    if (!tables.length) return null
    const league = format === 'lig'
    const shared = seats > 2
    const joinMinutes = joinMinutesOf(row)
    const round = roundName(league, roundIdx, bracket.rounds.length)
    const tour: TableTour = {
      title: String(row.title),
      round,
      league,
      joinBy: new Date(Date.now() + joinMinutes * 60_000).toISOString(),
      ...(shared ? { pass: roundIdx === bracket.rounds.length - 1 ? 1 : Math.max(1, bracket.pass ?? 1) } : {}),
    }
    // One statement for the whole round: a 1024-player bracket opens 512 tables while the tournament row is locked.
    const made = await client.query(
      `INSERT INTO game_tables (game, stake, seats, status, players, state, created_by, mode, tournament_id, round_no, match_no, options)
       SELECT $1, 0, $6, 'oynaniyor', t.players, t.state, 'turnuva', 'turnuva', $2, $3, t.match_no, $5::jsonb || jsonb_build_object('bots', t.bots)
       FROM jsonb_to_recordset($4::jsonb) AS t(match_no int, players jsonb, state jsonb, bots int)
       RETURNING id, players`,
      [row.game, id, roundIdx, JSON.stringify(tables), JSON.stringify({ ...setup, tour }), seats],
    )
    return {
      opened: {
        game: String(row.game),
        title: String(row.title),
        round,
        joinMinutes,
        shared,
        matches: made.rows.map((t) => ({
          tableId: String(t.id),
          players: ((t.players as { id: string; name: string; bot?: boolean }[]) ?? []).filter((p) => !p.bot),
        })),
      },
    }
  })
  if (!out) return
  if (out.closed !== undefined) {
    await afterClose(out.closed)
    return
  }
  if (out.opened?.matches.length) {
    const { notifyMatchReady } = await import('./tournament-notify')
    await notifyMatchReady(out.opened)
  }
}

/**
 * Writes the result inside the caller's transaction. `tamam`: every match is decided. `sure`: the end
 * time came first, so the league stands as it is and a knockout without a champion shares its top prizes.
 * A tournament in which nobody won a single match was not played: it is cancelled and the fees go back.
 * A points league is ranked here, from the games its entrants finished before the end time; one in which
 * no entrant finished a counted game was not played either.
 */
async function finishTournament(client: PoolClient, row: Row, played: Bracket, reason: 'tamam' | 'sure'): Promise<Closed | null> {
  const format: TournamentFormat = readFormat(row.format)
  if (format !== 'puan' && !anyWin(played)) return cancelIn(client, row, 'oynanmadi')
  const entries = await client.query('SELECT user_id, nickname FROM tournament_entries WHERE tournament_id = $1 ORDER BY created_at ASC', [row.id])
  const order = entries.rows.map(entryKey)
  let bracket = played
  if (format === 'puan') {
    const table = await pointStandings(client, pointWindow(row, played), order)
    if (!table.some((line) => line.played > 0)) return cancelIn(client, row, 'oynanmadi')
    bracket = { ...played, table }
  }
  const top = bracket.table?.[0]
  const champion =
    format === 'lig' ? (leagueStandings(bracket, order)[0]?.key ?? null) : format === 'puan' ? (top && top.points > 0 ? top.key : null) : bracketChampion(bracket)
  const who = champion ? entries.rows.find((x) => entryKey(x) === champion) : undefined
  const upd = await client.query(
    `UPDATE tournaments SET status = 'bitti', winner = $2, winner_id = $5, bracket = $3::jsonb, finished_at = now(), finish_reason = $4
     WHERE id = $1 AND status = 'basladi' RETURNING id`,
    [row.id, champion ? String(who?.nickname ?? champion) : null, JSON.stringify(bracket), reason, who?.user_id ? String(who.user_id) : null],
  )
  if (!upd.rowCount) return null
  if (reason === 'sure') {
    await client.query(
      `UPDATE game_tables SET status = 'iptal', updated_at = now(), options = COALESCE(options, '{}'::jsonb) || '{"how":"bitis"}'::jsonb
       WHERE tournament_id = $1 AND status = 'oynaniyor'`,
      [row.id],
    )
  }
  const maxPlayers = Number(row.max_players)
  const tableSize = bracket.seats ?? 2
  const payouts = tournamentPayouts(
    { format, maxPlayers, tableSize, prizes: cleanPrizes(row.prizes, format, maxPlayers, tableSize), prizePool: Number(row.prize_pool) },
    bracket,
    order,
    reason === 'sure',
  )
  const prizes: PaidPrize[] = []
  const sponsor = sponsorOf(row)
  for (const p of payouts) {
    const player = entries.rows.find((x) => entryKey(x) === p.key)
    if (!player?.user_id) continue
    if (sponsor) {
      await oweCashIn(client, Number(row.id), sponsor, { userId: String(player.user_id), name: String(player.nickname), key: p.key }, p)
      continue
    }
    const paid = await payPrizeIn(client, Number(row.id), { userId: String(player.user_id), name: String(player.nickname), key: p.key }, p)
    if (paid) prizes.push(paid)
  }
  return { id: Number(row.id), status: 'bitti', reason, title: String(row.title), refunds: [], entrants: [], prizes, champion: who?.user_id ? String(who.user_id) : null }
}

/**
 * Pays one place inside the caller's transaction, so the result and every prize are written together or
 * not at all. It must not reach for another connection: requests waiting for this tournament's row each
 * hold one, and a payout that needed one more would wait for them for ever.
 * The claim row keeps a place that was already paid from being paid again.
 */
async function payPrizeIn(client: PoolClient, tournamentId: number, player: { userId: string; name: string; key: string }, prize: Payout): Promise<PaidPrize | null> {
  if (!Number.isInteger(prize.amount) || prize.amount <= 0) return null
  const claim = await client.query(
    `INSERT INTO tournament_payouts (tournament_id, player_key, place, amount) VALUES ($1, $2, $3, $4)
     ON CONFLICT (tournament_id, player_key) DO NOTHING RETURNING tournament_id`,
    [tournamentId, player.key, prize.place, prize.amount],
  )
  if (!claim.rowCount) return null
  if ((await applyCoins(player.userId, prize.amount, 'Turnuva ödülü', { client })) === null) {
    // Every entrant got a wallet when joining; one that is gone since has nowhere to be paid into.
    await client.query('DELETE FROM tournament_payouts WHERE tournament_id = $1 AND player_key = $2', [tournamentId, player.key])
    console.error('[tournaments] ödül yüklenecek cüzdan yok', player.userId)
    return null
  }
  const what = prize.shared ? 'Süre bitimi ödül payı' : prize.place === 0 ? 'Şampiyonluk' : `${prize.label} sıra ödülü`
  return { userId: player.userId, name: player.name, amount: prize.amount, what }
}

/**
 * A sponsor tournament's place: no coin moves, the place is written down for the sponsor to pay in cash.
 * The member's approved account at that sponsor is copied so the panel knows where the money goes.
 */
async function oweCashIn(client: PoolClient, tournamentId: number, sponsor: TournamentSponsor, player: { userId: string; name: string; key: string }, prize: Payout) {
  if (!Number.isInteger(prize.amount) || prize.amount <= 0) return
  await client.query('SAVEPOINT cash_account')
  const account = await client
    .query(`SELECT username FROM sponsor_accounts WHERE user_id = $1 AND site_id = $2 AND status = 'approved' LIMIT 1`, [player.userId, sponsor.slug])
    .then((r) => (r.rows[0]?.username ? String(r.rows[0].username) : null))
    .catch(() => null)
  await client.query(account === null ? 'ROLLBACK TO SAVEPOINT cash_account' : 'RELEASE SAVEPOINT cash_account')
  const label = prize.shared ? 'Süre bitimi payı' : prize.label
  await client.query(
    `INSERT INTO tournament_cash_prizes (tournament_id, player_key, user_id, name, place, label, amount, sponsor, account)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (tournament_id, player_key) DO NOTHING`,
    [tournamentId, player.key, player.userId, player.name, prize.place, label, prize.amount, sponsor.slug, account],
  )
}

const cashRow = (r: Row): CashPrize => ({
  tournamentId: Number(r.tournament_id),
  playerKey: String(r.player_key),
  userId: (r.user_id as string | null) ?? null,
  name: String(r.name),
  label: String(r.label),
  amount: Number(r.amount),
  account: (r.account as string | null) ?? null,
  status: r.status === 'odendi' ? 'odendi' : 'bekliyor',
  paidAt: isoOrNull(r.paid_at),
})

/** Cash places owed for one sponsor tournament, best place first. */
export async function listCashPrizes(tournamentId: number): Promise<CashPrize[]> {
  await ensureColumns()
  const r = await pool.query('SELECT * FROM tournament_cash_prizes WHERE tournament_id = $1 ORDER BY place ASC, name ASC', [tournamentId])
  return r.rows.map(cashRow)
}

/** Cash places still unpaid, across every sponsor tournament, for the panel's reminder. */
export async function countUnpaidCash(): Promise<number> {
  await ensureColumns()
  const r = await pool.query(`SELECT count(*)::int AS n FROM tournament_cash_prizes WHERE status = 'bekliyor'`)
  return Number(r.rows[0]?.n ?? 0)
}

export async function markCashPrize(tournamentId: number, playerKey: string, paid: boolean, by: string) {
  await ensureColumns()
  const r = await pool.query(
    paid
      ? `UPDATE tournament_cash_prizes SET status = 'odendi', paid_at = now(), paid_by = $3 WHERE tournament_id = $1 AND player_key = $2 AND status = 'bekliyor' RETURNING *`
      : `UPDATE tournament_cash_prizes SET status = 'bekliyor', paid_at = NULL, paid_by = NULL WHERE tournament_id = $1 AND player_key = $2 AND status = 'odendi' AND $3::text IS NOT NULL RETURNING *`,
    [tournamentId, playerKey, by],
  )
  return r.rows[0] ? cashRow(r.rows[0]) : null
}

/** Changes one match of a running tournament, then opens the next round or closes the tournament. */
async function settleMatch(id: number, change: (bracket: Bracket, league: boolean) => Bracket) {
  await ensureAll()
  await withTournament(id, async (client, row) => {
    if (row?.status !== 'basladi' || !row.bracket) return
    const next = change(row.bracket as Bracket, row.format === 'lig')
    await client.query('UPDATE tournaments SET bracket = $2::jsonb WHERE id = $1', [id, JSON.stringify(next)])
  })
  await openReadyMatches(id)
  tournamentChanged()
}

/** Records a match result. `noShow` names a loser who never sat down; such a player earns no ranking prize from this match. */
export async function advanceTournament(id: number, round: number, match: number, winnerKey: string, noShow: string[] = []) {
  await settleMatch(id, (bracket, league) => (league ? setLeagueWinner : setMatchWinner)(bracket, round, match, winnerKey, noShow))
}

/** Closes a match nobody won: both players are out of it. `noShow` names those who never sat down. */
export async function voidTournamentMatch(id: number, round: number, match: number, noShow: string[] = []) {
  await settleMatch(id, (bracket, league) => (league ? voidLeagueMatch : voidMatch)(bracket, round, match, noShow))
}

/**
 * Records how a shared table finished: `rank` is the whole table from best to worst, `through` the
 * players who finished it and go on. `noShow` names those who never sat down.
 */
export async function settleTournamentTable(id: number, round: number, match: number, rank: string[], through: string[], noShow: string[] = []) {
  await settleMatch(id, (bracket) => setTableResult(bracket, round, match, rank, through, noShow))
}

/**
 * The panel names the winner of a match that is still open. A written result stays as it is: changing
 * it would leave the next round's table with a player who no longer belongs there.
 * Returns the names for the panel's log.
 */
export async function adminSetMatchWinner(id: number, round: number, match: number, winnerKey: string) {
  const found = await pool.query(`SELECT status, format, game, bracket FROM tournaments WHERE id = $1`, [id])
  const row = found.rows[0]
  if (!row) throw new Error('Turnuva bulunamadı. Sayfayı yenile.')
  if (row.status !== 'basladi' || !row.bracket) throw new Error('Sonuç ancak devam eden bir turnuvada girilebilir.')
  const bracket = row.bracket as Bracket
  const league = row.format === 'lig'
  const m = bracket.rounds[round]?.[match]
  if (!m || !isRealMatch(m)) throw new Error('Maç bulunamadı. Sayfayı yenile.')
  if (isDecided(m)) throw new Error('Bu maçın sonucu yazılmış. Biten bir maçın sonucu değiştirilemez.')
  if (!m.players.includes(winnerKey)) throw new Error('Seçilen oyuncu bu maçta değil. Sayfayı yenile.')
  const names = await pool.query('SELECT user_id, nickname FROM tournament_entries WHERE tournament_id = $1', [id])
  const nameOf = (key: string) => String(names.rows.find((n) => entryKey(n) === key)?.nickname ?? key)
  const said = {
    round: roundName(league, round, bracket.rounds.length),
    winner: nameOf(winnerKey),
    players: m.players.filter((p): p is string => Boolean(p)).map(nameOf),
  }
  const { adminFinishTourTable, adminFinishDuelTable } = await import('./pvp/tables')
  if (bracket.seats) {
    // A shared table sends more than one player on, so its result is read from the open table itself.
    if (!(await adminFinishTourTable(id, round, match, winnerKey))) throw new Error('Bu masa açık değil ya da seçilen oyuncu masada değil. Sonuç ancak açık bir masada girilebilir.')
    return said
  }
  if (await adminFinishDuelTable(id, round, match, winnerKey)) return said
  // No open table. Only a match of the round being played can be named: a later round's players are
  // not settled yet, and its tables open by themselves once this round is over.
  if (round !== openRound(bracket)) throw new Error('Bu maçın turu henüz açılmadı. Önce açık turdaki maçlar bitmeli.')
  // A tournament from before a table was opened for every match. The result goes straight into the
  // pairing, and only while the match is still undecided under the tournament's lock.
  let written = false
  await settleMatch(id, (b, lig) => {
    const now = b.rounds[round]?.[match]
    if (!now || isDecided(now) || !now.players.includes(winnerKey)) return b
    written = true
    return (lig ? setLeagueWinner : setMatchWinner)(b, round, match, winnerKey)
  })
  if (!written) throw new Error('Bu maçın sonucu az önce yazıldı. Sayfayı yenile.')
  for (const key of m.players) {
    const entrant = key ? names.rows.find((n) => entryKey(n) === key) : undefined
    if (!entrant?.user_id) continue
    const rival = m.players.find((p) => p && p !== key)
    await recordHistory({
      userId: String(entrant.user_id),
      userName: String(entrant.nickname),
      game: String(row.game),
      mode: matchHistoryMode('panel'),
      opponent: `${rival ? nameOf(rival) : 'Rakip'} (${MATCH_END_LABEL.panel})`,
      stake: 0,
      result: key === winnerKey ? 'win' : 'loss',
      delta: 0,
    }).catch((error) => console.error('[tournaments] elle sonuç geçmişe yazılamadı', (error as Error).message))
  }
  return said
}

/**
 * The end time has come: open tables close and the result is written from what has been played.
 * Does nothing before the end time or once the tournament is closed.
 */
export async function cutTournament(id: number) {
  await ensureAll()
  const closed = await withTournament(id, async (client, row) => {
    if (!row || row.status !== 'basladi' || !row.bracket || !passed(row.ends_at)) return null
    return finishTournament(client, row, row.bracket as Bracket, 'sure')
  })
  await afterClose(closed)
}

/** The member's open tournament tables, oldest first. Empty without a query while no tournament is being played. */
export async function myMatches(userId: string): Promise<MyMatch[]> {
  if (!(await anyRunning())) return []
  const r = await pool.query(
    `SELECT g.id, g.game, g.round_no, g.seats, t.id AS tournament_id, t.title, t.format,
            jsonb_array_length(COALESCE(t.bracket->'rounds', '[]'::jsonb)) AS rounds,
            COALESCE(g.options->'seen', '{}'::jsonb) ? $2 AS seated,
            CASE WHEN COALESCE(g.options->'seen', '{}'::jsonb) ? $2 THEN NULL ELSE g.options->'tour'->>'joinBy' END AS join_by
     FROM game_tables g JOIN tournaments t ON t.id = g.tournament_id
     WHERE g.status = 'oynaniyor' AND t.status = 'basladi' AND g.players @> $1::jsonb
     ORDER BY g.created_at ASC`,
    [JSON.stringify([{ id: userId }]), userId],
  )
  return r.rows.map((x) => ({
    tableId: String(x.id),
    tournamentId: Number(x.tournament_id),
    game: String(x.game),
    title: String(x.title),
    round: roundName(x.format === 'lig', Number(x.round_no), Number(x.rounds)),
    joinBy: x.join_by ? new Date(String(x.join_by)).toISOString() : null,
    seated: x.seated === true,
    shared: Number(x.seats) > 2,
  }))
}
