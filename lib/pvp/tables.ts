import { capPayout } from '@/lib/member-limits'
import 'server-only'
import { pool } from '@/lib/db'
import { credit, debit, recordHistory, type Member } from '@/lib/member'
import { getArenaSettings } from '@/lib/arena-server'
import { botProfitToday } from '@/lib/solo-sessions'
import { withBotPayoutGate } from '@/lib/bot-gate'
import { BOT_DAILY_PROFIT_CAP, TURN_SECONDS, botFillSeconds, botWinMultiplier, isBotTableGame, isFullPotGame, quickSeats, tablePot } from '@/lib/arena'
import {
  autoMove,
  applyAction,
  currentTurn,
  initState,
  isPvpGame,
  isSeatGame,
  okeySeats,
  paceBotTurn,
  botPaceMs,
  seatGameToBot,
  seatStanding,
  seatToBot,
  viewState,
  type Outcome,
  type PvpState,
  type TableOptions,
} from './rules'

import { normalizeRules, normalizeVariant, rulesToList } from '@/lib/games/batak'
import { normalizePistiRules, normalizeTarget, pistiRulesToList } from '@/lib/games/pisti'
import { normalizePapazRules, papazRulesToList } from '@/lib/games/papaz'
import { monoRulesToList, normalizeMonoRules } from '@/lib/games/monopoly'
import { MATCH_END_LABEL, matchHistoryMode, type MatchEnd, type TableTour } from '@/lib/tournaments-shared'

export type Player = { id: string; name: string; seat: number; bot?: boolean }

type TableLeaver = { id: string; name: string; how: MatchEnd }

export type TableRow = {
  id: string
  game: string
  stake: number
  seats: number
  status: 'bekliyor' | 'oynaniyor' | 'bitti' | 'iptal'
  players: Player[]
  state: PvpState | null
  version: number
  winnerId: string | null
  /**
   * hold: extra coins blocked per player on single-game tavla tables to cover a mars (2x) or ağır mars (3x).
   * seen: when each player first opened a tournament table. ready: all of them have, so the move clock runs.
   * how: the way a tournament table closed when it was not played to the end.
   * out: players who left a shared tournament table before it ended, in the order they went; a bot plays their seat.
   * rank: how a shared tournament table finished, best first.
   */
  options: TableOptions & {
    winners?: string[]
    lastActs?: Record<string, string>
    forfeits?: number
    hold?: number
    tour?: TableTour
    seen?: Record<string, string>
    ready?: boolean
    how?: MatchEnd
    out?: TableLeaver[]
    rank?: { id: string; name: string }[]
  }
  createdBy: string
  tournamentId: number | null
  roundNo: number | null
  matchNo: number | null
  updatedAt: string
  createdAt: string
}

/** Çember rounds freeze every table clock; failures here must never block a game. */
async function tablePauses() {
  try {
    const { cemberPauseWindows } = await import('@/lib/cember')
    return await cemberPauseWindows()
  } catch {
    return []
  }
}

function pausedMs(from: number, to: number, windows: [number, number][]) {
  let total = 0
  for (const [s, e] of windows) total += Math.max(0, Math.min(to, e) - Math.max(from, s))
  return total
}

/** Idle time since `since`, not counting any time a Çember round was on screen. */
export async function activeIdleMs(since: number) {
  const now = Date.now()
  return now - since - pausedMs(since, now, await tablePauses())
}

/** Shifts the turn clock reference forward by the paused time so clients render the frozen clock. */
export async function pausedClock(updatedAt: string) {
  const since = new Date(updatedAt).getTime()
  const now = Date.now()
  const windows = await tablePauses()
  return {
    updatedAt: new Date(since + pausedMs(since, now, windows)).toISOString(),
    paused: windows.some(([s, e]) => now >= s && now < e),
  }
}

export const TURN_TIMEOUT_MS = 3 * 60 * 1000
export const DUEL_TIMEOUT_MS = 10 * 60 * 1000
export const IDLE_KICK_MS = 15 * 60 * 1000
const BOT_NAMES = [
  'Jako Bot', 'Kanka Bot', 'Usta Bot', 'Reis Bot', 'Paşa Bot', 'Kartal Bot', 'Baykuş Bot', 'Şahin Bot',
  'Tilki Bot', 'Aslan Bot', 'Efe Bot', 'Dayı Bot', 'Kaptan Bot', 'Hoca Bot', 'Çakal Bot', 'Bozkurt Bot',
]
export const pickBotNames = (n: number) => {
  const pool = [...BOT_NAMES]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return Array.from({ length: n }, (_, i) => pool[i % pool.length])
}

function mapTable(r: Record<string, unknown>): TableRow {
  const seats = Number(r.seats ?? 2) || 2
  const raw = (r.options as Partial<TableRow['options']> | null) ?? {}
  return {
    id: String(r.id),
    game: String(r.game),
    stake: Number(r.stake),
    seats,
    status: r.status as TableRow['status'],
    players: (r.players as Player[]) ?? [],
    state: (r.state as PvpState | null) ?? null,
    version: Number(r.version),
    winnerId: (r.winner_id as string | null) ?? null,
    options: {
      seats,
      team: raw.team === true,
      bots: Number(raw.bots ?? 0),
      ...(raw.rounds ? { rounds: Number(raw.rounds) } : {}),
      ...(raw.variant ? { variant: raw.variant } : {}),
      ...(Array.isArray(raw.extras) ? { extras: raw.extras.map(String) } : {}),
      ...(raw.solo === true ? { solo: true } : {}),
      ...(raw.quick === true ? { quick: true } : {}),
      winners: raw.winners,
      lastActs: raw.lastActs,
      forfeits: Number(raw.forfeits ?? 0) || 0,
      ...(raw.hold ? { hold: Number(raw.hold) || 0 } : {}),
      ...(raw.tour && typeof raw.tour === 'object' ? { tour: raw.tour } : {}),
      ...(raw.seen && typeof raw.seen === 'object' ? { seen: raw.seen } : {}),
      ...(raw.ready === true ? { ready: true } : {}),
      ...(raw.how ? { how: raw.how } : {}),
      ...(Array.isArray(raw.out) ? { out: raw.out } : {}),
      ...(Array.isArray(raw.rank) ? { rank: raw.rank } : {}),
    },
    createdBy: String(r.created_by ?? ''),
    tournamentId: r.tournament_id == null ? null : Number(r.tournament_id),
    roundNo: r.round_no == null ? null : Number(r.round_no),
    matchNo: r.match_no == null ? null : Number(r.match_no),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
    createdAt: new Date(String(r.created_at)).toISOString(),
  }
}

const humans = (t: TableRow) => t.players.filter((p) => !p.bot)
/** Refunds go to whoever sat at the moment of cancelling, not to an earlier read that may miss a player who just paid in. */
const seatedAtCancel = (t: TableRow, row: { players?: unknown }) =>
  humans({ ...t, players: Array.isArray(row.players) ? (row.players as Player[]) : t.players })
/** What each player paid to sit down: the stake plus any mars hold. */
const entry = (t: Pick<TableRow, 'stake' | 'options'>) => t.stake + (t.options.hold ?? 0)
/** Single-game tavla blocks 2 extra stakes so an ağır mars (3x) can always be paid in full. */
const marsHold = (game: string, stake: number, opts: TableOptions) => (game === 'tavla' && (opts.rounds ?? 1) <= 1 ? stake * 2 : 0)
const seatsNeeded = (t: TableRow) => t.seats

export async function getTableRow(id: string) {
  const r = await pool.query('SELECT * FROM game_tables WHERE id = $1', [id])
  return r.rows[0] ? mapTable(r.rows[0]) : null
}

export function tableView(t: TableRow, userId: string | null) {
  const seat = t.players.find((p) => p.id === userId && !p.bot)?.seat ?? -1
  return {
    id: t.id,
    game: t.game,
    stake: t.stake,
    seats: t.seats,
    team: t.options.team,
    bots: t.options.bots,
    rounds: t.options.rounds ?? null,
    variant: t.options.variant ?? null,
    extras: t.options.extras ?? null,
    solo: t.options.solo === true,
    quick: t.options.quick === true,
    winners: t.options.winners ?? (t.winnerId ? [t.winnerId] : []),
    status: t.status,
    players: t.players,
    version: t.version,
    winnerId: t.winnerId,
    tournamentId: t.tournamentId,
    roundNo: t.roundNo,
    tour: t.options.tour ?? null,
    arrived: Object.keys(t.options.seen ?? {}),
    ready: t.options.ready === true,
    how: t.options.how ?? null,
    // Set for a viewer who left this shared tournament table before it ended: why they are out.
    outHow: (userId && t.options.out?.find((o) => o.id === userId)?.how) || null,
    rank: t.options.rank ?? null,
    updatedAt: t.updatedAt,
    seat,
    spectator: seat < 0,
    turn: currentTurn(t.state),
    state: viewState(t.state, seat),
  }
}
export type TableView = ReturnType<typeof tableView>

export async function listOpenTables(game?: string) {
  const r = await pool.query(
    `SELECT * FROM game_tables WHERE tournament_id IS NULL AND status IN ('bekliyor','oynaniyor')
       AND ($1::text IS NULL OR game = $1) ORDER BY status ASC, created_at DESC LIMIT 60`,
    [game ?? null],
  )
  return r.rows.map(mapTable)
}

/** Every live table across all multiplayer games, tournaments included, for the spectator lobby. */
export async function listLiveTables() {
  const r = await pool.query(
    `SELECT * FROM game_tables WHERE status = 'oynaniyor' ORDER BY updated_at DESC LIMIT 80`,
  )
  return r.rows.map(mapTable)
}

export async function listMyActiveTables(userId: string) {
  const r = await pool.query(
    `SELECT * FROM game_tables WHERE status IN ('bekliyor','oynaniyor') AND players @> $1::jsonb ORDER BY updated_at DESC`,
    [JSON.stringify([{ id: userId }])],
  )
  return r.rows.map(mapTable)
}

const SEAT_RULES: Record<string, { seats: number[]; rounds: number[] }> = {
  okey101: { seats: [4], rounds: [1, 3, 5] },
  batak: { seats: [4], rounds: [1, 31, 51, 101] },
  monopoly: { seats: [2, 3, 4, 5, 6, 7, 8], rounds: [999, 50, 30] },
  pisti: { seats: [2, 4], rounds: [] },
  papaz: { seats: [2, 3, 4, 5, 6], rounds: [] },
}

function normalizeOptions(game: string, input?: Partial<TableOptions>): TableOptions {
  const rule = SEAT_RULES[game]
  if (game === 'batak') {
    const variant = normalizeVariant(input?.variant)
    const seats = variant === 'gommeli' ? 3 : 4
    const bots = Math.max(0, Math.min(seats - 1, Math.floor(Number(input?.bots) || 0)))
    const rounds = rule.rounds.includes(Number(input?.rounds)) ? Number(input?.rounds) : rule.rounds[0]
    return { seats, team: variant === 'esli', bots, rounds, variant, extras: rulesToList(normalizeRules(input?.extras, variant)) }
  }
  if (game === 'pisti') {
    const seats = Number(input?.seats) === 4 ? 4 : 2
    const bots = Math.max(0, Math.min(seats - 1, Math.floor(Number(input?.bots) || 0)))
    return { seats, team: seats === 4 && input?.team !== false, bots, variant: String(normalizeTarget(input?.variant)), extras: pistiRulesToList(normalizePistiRules(input?.extras)) }
  }
  if (game === 'papaz') {
    const seats = rule.seats.includes(Number(input?.seats)) ? Number(input?.seats) : rule.seats[rule.seats.length - 1]
    const bots = Math.max(0, Math.min(seats - 1, Math.floor(Number(input?.bots) || 0)))
    return { seats, team: false, bots, extras: papazRulesToList(normalizePapazRules(input?.extras)) }
  }
  if (game === 'monopoly') {
    const seats = rule.seats.includes(Number(input?.seats)) ? Number(input?.seats) : 4
    const bots = Math.max(0, Math.min(seats - 1, Math.floor(Number(input?.bots) || 0)))
    const rounds = rule.rounds.includes(Number(input?.rounds)) ? Number(input?.rounds) : rule.rounds[0]
    return { seats, team: false, bots, rounds, extras: monoRulesToList(normalizeMonoRules(input?.extras)) }
  }
  if (rule) {
    const seats = rule.seats.includes(Number(input?.seats)) ? Number(input?.seats) : rule.seats[rule.seats.length - 1]
    const bots = Math.max(0, Math.min(seats - 1, Math.floor(Number(input?.bots) || 0)))
    const rounds = rule.rounds.includes(Number(input?.rounds)) ? Number(input?.rounds) : rule.rounds[0]
    const team = game === 'okey101' && seats === 4 && input?.team === true
    return { seats, team, bots, ...(rounds ? { rounds } : {}) }
  }
  if (game === 'tavla') {
    const rounds = [1, 3, 5].includes(Number(input?.rounds)) ? Number(input?.rounds) : 1
    return { seats: 2, team: false, bots: 0, rounds }
  }
  if (game !== 'okey') return { seats: 2, team: false, bots: 0 }
  // Okey masaları her zaman 4 kişilik; boş koltukları botlar doldurur.
  const seats = 4
  if (typeof input?.team !== 'boolean') throw new Error('Takımlı ya da tekli oyun modunu seçmelisin.')
  const bots = Math.max(0, Math.min(3, Math.floor(Number(input?.bots) || 0)))
  const rounds = [10, 20, 30].includes(Number(input?.rounds)) ? Number(input?.rounds) : 0
  return { seats, team: input.team, bots, ...(rounds ? { rounds } : {}) }
}

type TableKind = 'solo' | 'quick'

const DUEL_SCORE_GAMES = new Set(['kafa-topu', 'kafa-basketbolu'])

export async function createTable(m: Member, game: string, stake: number, input?: Partial<TableOptions>, kind?: TableKind) {
  if (!isPvpGame(game)) throw new Error('Bu oyun için kanka masası yok.')
  if (game === 'blackjack' || game === 'rulet') throw new Error('Blackjack ve rulet canlı ortak masalarda oynanıyor, oyun sayfasından masaya otur.')
  // The score of these duels is reported by the players' browsers, so no coin may ride on it until the server plays the match.
  if (DUEL_SCORE_GAMES.has(game) && kind !== 'solo' && stake > 0) throw new Error('Bu oyunda oyuncu masası şimdilik sadece 0 KC açılır.')
  const settings = (await getArenaSettings())[game]
  // A solo table is the game's bot mode, so it stays open even when player tables are switched off.
  if (!settings.enabled || (kind !== 'solo' && !settings.pvpEnabled)) throw new Error(kind === 'solo' ? 'Bu oyun şu an kapalı.' : 'Kanka masaları şu an kapalı.')
  // Only a solo table may be a 0 KC practice table: nothing is staked, paid or recorded.
  const practice = kind === 'solo' && stake === 0
  if (!practice && !settings.bets.includes(stake)) throw new Error('Geçersiz bahis.')
  const normalized = normalizeOptions(game, input)
  if (kind === 'solo' && normalized.bots !== normalized.seats - 1) throw new Error('Bu oyunda bota karşı masa açılamıyor.')
  const base: TableOptions = kind ? { ...normalized, [kind]: true } : normalized
  const hold = marsHold(game, stake, base)
  const opts: TableOptions & { hold?: number } = hold ? { ...base, hold } : base
  const open = await pool.query(
    `SELECT count(*)::int AS n FROM game_tables WHERE status IN ('bekliyor','oynaniyor') AND tournament_id IS NULL AND players @> $1::jsonb`,
    [JSON.stringify([{ id: m.id }])],
  )
  if (open.rows[0].n >= 3) throw new Error('Aynı anda en fazla 3 masada oturabilirsin.')
  if (!(await debit(m.id, stake + hold, `Masa bahsi (${game})`)))
    throw new Error(hold ? `Bu masa için bakiyende en az ${stake + hold} KC olmalı (mars güvencesi).` : 'Yetersiz Kanka Coin.')
  const humanSeats = opts.seats - opts.bots
  const players: Player[] = [{ id: m.id, name: m.name, seat: 0 }]
  const botNames = pickBotNames(opts.seats - humanSeats)
  for (let s = humanSeats; s < opts.seats; s++) {
    players.push({ id: `bot:${s}`, name: botNames[s - humanSeats], seat: s, bot: true })
  }
  // A table already filled with bots starts right away.
  const full = players.length >= opts.seats
  const state = full ? initState(game, { ...opts, botSeats: players.filter((p) => p.bot).map((p) => p.seat) }) : null
  const r = await pool.query(
    `INSERT INTO game_tables (game, stake, seats, status, players, created_by, mode, options, state)
     VALUES ($1,$2,$3,$7,$4::jsonb,$5,'pvp',$6::jsonb,$8::jsonb) RETURNING id`,
    [
      game,
      stake,
      opts.seats,
      JSON.stringify(players),
      m.id,
      JSON.stringify(full ? { ...opts, lastActs: { [m.id]: new Date().toISOString() } } : opts),
      full ? 'oynaniyor' : 'bekliyor',
      state ? JSON.stringify(state) : null,
    ],
  )
  return String(r.rows[0].id)
}

export async function joinTable(m: Member, id: string, expectedStake?: number) {
  const t = await getTableRow(id)
  if (!t || t.status !== 'bekliyor' || t.tournamentId) throw new Error('Masa artık müsait değil.')
  if (expectedStake !== undefined && expectedStake !== t.stake) throw new Error(`Bu masanın bahsi ${t.stake} KC. Listeyi yenileyip tekrar dene.`)
  if (t.players.some((p) => p.id === m.id)) return
  const taken = new Set(t.players.map((p) => p.seat))
  const seat = Array.from({ length: t.seats }, (_, i) => i).find((i) => !taken.has(i))
  if (seat === undefined) throw new Error('Masa dolu.')
  const hold = t.options.hold ?? 0
  if (!(await debit(m.id, entry(t), `Masa bahsi (${t.game})`)))
    throw new Error(hold ? `Bu masa için bakiyende en az ${entry(t)} KC olmalı (mars güvencesi).` : 'Yetersiz Kanka Coin.')
  const players = [...t.players, { id: m.id, name: m.name, seat }].sort((a, b) => a.seat - b.seat)
  const full = players.length >= seatsNeeded(t)
  const state = full
    ? initState(t.game as never, { ...t.options, botSeats: players.filter((p) => p.bot).map((p) => p.seat) })
    : null
  const now = new Date().toISOString()
  const lastActs = full ? Object.fromEntries(players.filter((p) => !p.bot).map((p) => [p.id, now])) : {}
  const r = await pool.query(
    `UPDATE game_tables SET players = $2::jsonb, state = $3::jsonb, status = $4, version = version + 1, updated_at = now(),
       options = COALESCE(options, '{}'::jsonb) || $6::jsonb
     WHERE id = $1 AND status = 'bekliyor' AND jsonb_array_length(players) = $5 RETURNING id`,
    [id, JSON.stringify(players), state ? JSON.stringify(state) : null, full ? 'oynaniyor' : 'bekliyor', t.players.length, JSON.stringify(full ? { lastActs } : {})],
  )
  if (r.rowCount === 0) {
    await credit(m.id, entry(t), `Masa bahis iadesi (${t.game})`)
    throw new Error('Masa az önce güncellendi, tekrar dene.')
  }
}

/** Default setup behind the quick-play buttons: the game's standard table, against bots or open to players. */
function quickSetup(game: string, bots: boolean): Partial<TableOptions> {
  const seats = quickSeats(game)
  return { seats, ...(bots ? { bots: seats - 1 } : {}), ...(game === 'okey' ? { team: false } : {}) }
}

/** "Bota karşı hemen oyna": a table where every other seat is a bot, so it starts on the spot. */
export async function quickSoloTable(m: Member, game: string, stake: number, rules?: Partial<TableOptions>) {
  if (!isBotTableGame(game)) throw new Error('Bu oyunda bota karşı masa açılamıyor.')
  const mine = await pool.query<{ id: string }>(
    `SELECT id FROM game_tables WHERE status = 'oynaniyor' AND tournament_id IS NULL AND game = $1 AND stake = $2
       AND options @> '{"solo": true}'::jsonb AND players @> $3::jsonb ORDER BY created_at DESC LIMIT 1`,
    [game, stake, JSON.stringify([{ id: m.id }])],
  )
  if (mine.rows[0]) return String(mine.rows[0].id)
  return createTable(m, game, stake, soloSetup(game, rules), 'solo')
}

/** The member's own rules for a bot table. Whatever seat count they pick, every other seat stays a bot. */
function soloSetup(game: string, rules?: Partial<TableOptions>): Partial<TableOptions> {
  const base = quickSetup(game, true)
  if (!rules || typeof rules !== 'object') return base
  const picked = { ...base, ...rules }
  const seats = normalizeOptions(game, picked).seats
  return { ...picked, seats, bots: seats - 1 }
}

/** "Hemen eşleş": sits at the oldest waiting table with this stake, or opens one that bots fill if nobody comes. */
export async function quickMatchTable(m: Member, game: string, stake: number) {
  const waiting = await pool.query<{ id: string }>(
    `SELECT id FROM game_tables WHERE status = 'bekliyor' AND tournament_id IS NULL AND game = $1 AND stake = $2
       AND NOT players @> $3::jsonb ORDER BY created_at ASC LIMIT 5`,
    [game, stake, JSON.stringify([{ id: m.id }])],
  )
  for (const row of waiting.rows) {
    try {
      await joinTable(m, String(row.id), stake)
      return { id: String(row.id), joined: true }
    } catch (e) {
      // A full or just-closed table is skipped; a real problem (balance, table limit) is the same for the next one.
      if (e instanceof Error && /Yetersiz|bakiyende/.test(e.message)) throw e
    }
  }
  return { id: await createTable(m, game, stake, quickSetup(game, false), 'quick'), joined: false }
}

/** Okey ve 101 masaları sabit 4 kişilik; bekleyen masada boş koltuklara bu süreden sonra bot oturur. */
export const FOUR_SEAT_GAMES = new Set(['okey', 'okey101'])

/** How long a waiting table holds its empty seats for players, or null when bots never fill it. */
function botFillMs(t: Pick<TableRow, 'game' | 'options'>): number | null {
  const seconds = botFillSeconds(t.game, t.options.quick === true)
  return seconds == null ? null : seconds * 1000
}

/** Daily bot-table wins that pay profit; later wins only return the stake so bots cannot be farmed endlessly. */
export const BOT_DAILY_PAID_WINS = 15
/** Solo okey keeps the payout and the daily profit ceiling of the bot game it replaced. */
const soloOkey = (t: Pick<TableRow, 'game' | 'options'>) => t.game === 'okey' && t.options.solo === true
/** Solo okey is logged as a bot game, like the single-player version before it. */
const historyMode = (t: Pick<TableRow, 'game' | 'options'>) => (soloOkey(t) ? 'bot' : 'pvp')

async function botWinsToday(userId: string) {
  const r = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM game_history h JOIN game_tables g ON g.id = h.table_id
     WHERE h.user_id = $1 AND h.result = 'win' AND h.mode = 'pvp'
       AND h.created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'
       AND g.players @> '[{"bot": true}]'::jsonb`,
    [userId],
  )
  return r.rows[0]?.n ?? 0
}

/** Fills every empty seat of a waiting table with bots and starts the game. Old 2-3 seat okey tables become 4 seats. */
async function seatBots(t: TableRow): Promise<boolean> {
  if (t.status !== 'bekliyor' || t.tournamentId) return false
  const seats = FOUR_SEAT_GAMES.has(t.game) ? 4 : t.seats
  const taken = new Set(t.players.map((p) => p.seat))
  const free = Array.from({ length: seats }, (_, i) => i).filter((i) => !taken.has(i))
  if (!free.length) return false
  const names = pickBotNames(free.length)
  const players: Player[] = [...t.players, ...free.map((s, i) => ({ id: `bot:${s}`, name: names[i], seat: s, bot: true }))].sort(
    (a, b) => a.seat - b.seat,
  )
  const botSeats = players.filter((p) => p.bot).map((p) => p.seat)
  const opts = { ...t.options, seats, bots: botSeats.length }
  const state = initState(t.game as never, { ...opts, botSeats })
  const now = new Date().toISOString()
  const lastActs = Object.fromEntries(players.filter((p) => !p.bot).map((p) => [p.id, now]))
  const r = await pool.query(
    `UPDATE game_tables SET seats = $3, players = $4::jsonb, state = $5::jsonb, status = 'oynaniyor', version = version + 1, updated_at = now(),
       options = COALESCE(options, '{}'::jsonb) || $6::jsonb
     WHERE id = $1 AND status = 'bekliyor' AND version = $2 RETURNING id`,
    [t.id, t.version, seats, JSON.stringify(players), JSON.stringify(state), JSON.stringify({ seats, bots: botSeats.length, lastActs })],
  )
  return Boolean(r.rowCount)
}

/** The table owner starts right away; empty seats go to bots. */
export async function startWithBots(m: Pick<Member, 'id'>, id: string) {
  const t = await getTableRow(id)
  if (!t || t.status !== 'bekliyor') throw new Error('Masa artık bekleme durumunda değil.')
  if (botFillMs(t) == null) throw new Error('Bu oyunda botla başlatma yok.')
  if (t.createdBy !== m.id) throw new Error('Botla başlatmayı sadece masayı açan yapabilir.')
  if (!(await seatBots(t))) throw new Error('Masa az önce güncellendi, tekrar dene.')
}

export async function cancelTable(id: string, opts: { byUser?: string; admin?: boolean }) {
  const t = await getTableRow(id)
  if (!t) throw new Error('Masa bulunamadı.')
  if (t.status === 'bekliyor') {
    if (!opts.admin && t.createdBy !== opts.byUser) throw new Error('Bu masayı sadece açan kapatabilir.')
    const r = await pool.query(`UPDATE game_tables SET status = 'iptal', updated_at = now() WHERE id = $1 AND status = 'bekliyor' RETURNING id, players`, [id])
    if (r.rowCount) for (const p of seatedAtCancel(t, r.rows[0])) await credit(p.id, entry(t), `Masa bahis iadesi (${t.game})`)
    return
  }
  if (t.status === 'oynaniyor' && opts.admin) {
    const r = await pool.query(`UPDATE game_tables SET status = 'iptal', updated_at = now() WHERE id = $1 AND status = 'oynaniyor' RETURNING id`, [id])
    if (r.rowCount) {
      for (const p of humans(t)) {
        await credit(p.id, entry(t), `Masa bahis iadesi (${t.game})`)
        await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: t.tournamentId ? 'turnuva' : 'pvp', opponent: rivalName(t, p.id), stake: t.stake, result: 'refund', delta: 0, tableId: t.id })
      }
    }
  }
}

const rivalName = (t: TableRow, userId: string) =>
  t.players
    .filter((p) => p.id !== userId)
    .map((p) => p.name)
    .join(', ')
    .slice(0, 120) || '-'

async function saveState(t: TableRow, version: number, state: PvpState) {
  const r = await pool.query(
    `UPDATE game_tables SET state = $3::jsonb, version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 AND status = 'oynaniyor' RETURNING id`,
    [t.id, version, JSON.stringify(state)],
  )
  if (r.rowCount === 0) throw new Error('Masa güncellendi, tekrar dene.')
}

export async function actOnTable(m: Member, id: string, version: number, action: { type: string; [k: string]: unknown }) {
  const t = await getTableRow(id)
  if (!t || t.status !== 'oynaniyor' || !t.state) throw new Error('Oyun aktif değil.')
  const seat = t.players.find((p) => p.id === m.id && !p.bot)?.seat
  if (seat === undefined) throw new Error('Bu masada oyuncu değilsin.')
  if (t.version !== version) throw new Error('Masa güncellendi, tekrar dene.')
  if (isTourTable(t) && action.type === 'resign') {
    // Giving up at a shared tournament table takes the player out; the table plays on.
    if (!(await dropTourPlayers(t, [m.id], 'pes'))) throw new Error('Masa güncellendi, tekrar dene.')
    return
  }
  const { state, outcome } = applyAction(t.state, seat, action)
  await saveState(t, version, state)
  await touchPlayer(t.id, m.id)
  // The board's own "Pes et" arrives as an action; a tournament match closed that way says so, like one left from the header.
  const gaveUp = action.type === 'resign'
  if (outcome) await finishTable({ ...t, state, version: version + 1 }, outcome, { ...(t.tournamentId && gaveUp ? { how: 'pes' as const } : {}), ...(gaveUp ? { quit: [m.id] } : {}) })
}

async function touchPlayer(tableId: string, userId: string) {
  await pool.query(
    `UPDATE game_tables SET options = COALESCE(options, '{}'::jsonb)
       || jsonb_build_object('lastActs', COALESCE(options->'lastActs', '{}'::jsonb) || jsonb_build_object($2::text, now()))
       || jsonb_build_object('timeouts', COALESCE(options->'timeouts', '{}'::jsonb) - $2::text)
     WHERE id = $1`,
    [tableId, userId],
  )
}

/**
 * Removes a player from a table. Waiting tables refund the stake; running tables count as a
 * forfeit — the seat goes to a bot when the game supports it, otherwise the rivals win.
 */
export async function leaveTable(m: Pick<Member, 'id'>, id: string, reason: 'leave' | 'idle' = 'leave') {
  const t = await getTableRow(id)
  if (!t || (t.status !== 'bekliyor' && t.status !== 'oynaniyor')) return
  const me = t.players.find((p) => p.id === m.id && !p.bot)
  if (!me) throw new Error('Bu masada oyuncu değilsin.')
  if (t.tournamentId) {
    if (isTourTable(t)) {
      // A shared table plays on without the player who gave up: a bot takes the seat and the player is out.
      if (t.status === 'oynaniyor' && !(await dropTourPlayers(t, [me.id], 'pes'))) throw new Error('Masa güncellendi, tekrar dene.')
      return
    }
    // Nobody takes over a seat in a duel: giving up hands the match to the rival.
    const rival = humans(t).find((p) => p.id !== me.id)
    if (t.status === 'oynaniyor' && rival) await finishTable(t, { winnerSeat: rival.seat }, { how: 'pes', quit: [me.id] })
    return
  }

  if (t.status === 'bekliyor') {
    const others = humans(t).filter((p) => p.id !== me.id)
    if (t.createdBy === me.id || others.length === 0) {
      const r = await pool.query(`UPDATE game_tables SET status = 'iptal', updated_at = now() WHERE id = $1 AND status = 'bekliyor' RETURNING id, players`, [id])
      if (r.rowCount) for (const p of seatedAtCancel(t, r.rows[0])) await credit(p.id, entry(t), `Masa bahis iadesi (${t.game})`)
      return
    }
    const players = t.players.filter((p) => p.id !== me.id)
    const r = await pool.query(
      `UPDATE game_tables SET players = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1 AND status = 'bekliyor' AND version = $3 RETURNING id`,
      [id, JSON.stringify(players), t.version],
    )
    if (r.rowCount === 0) throw new Error('Masa güncellendi, tekrar dene.')
    await credit(me.id, entry(t), `Masa bahis iadesi (${t.game})`)
    return
  }

  if (!t.state) return
  // A Papaz player who is already out keeps the seat and is paid when the game ends.
  if (t.state.kind === 'papaz' && t.state.loser == null && !t.state.hands[me.seat]?.length) return
  // A practice table staked nothing, so walking away from it leaves no trace.
  const recordLoss = async () => {
    if (t.stake === 0) return
    await recordHistory({ userId: me.id, userName: me.name, game: t.game, mode: historyMode(t), opponent: soloOkey(t) ? 'Alkanka Bot' : rivalName(t, me.id), stake: t.stake, result: 'loss', delta: -t.stake, tableId: t.id, quit: true })
  }
  const others = humans(t).filter((p) => p.id !== me.id)

  if (others.length === 0) {
    // Only bots left at the table: the game simply ends and the stake is lost.
    const r = await pool.query(
      `UPDATE game_tables SET status = 'bitti', winner_id = NULL, updated_at = now() WHERE id = $1 AND status = 'oynaniyor' RETURNING id`,
      [id],
    )
    if (r.rowCount) await recordLoss()
    return
  }

  const handsToBot = isSeatGame(t.game) || (t.state.kind === 'okey' && okeySeats(t.state) > 2 && !t.state.team)
  const { state, outcome } = applyAction(t.state, me.seat, { type: 'resign' })

  if (!handsToBot) {
    await saveState(t, t.version, state)
    if (outcome) await finishTable({ ...t, state, version: t.version + 1 }, outcome, { quit: [me.id] })
    return
  }

  const label = reason === 'idle' ? 'AFK' : 'ayrıldı'
  const players = t.players.map((p) => (p.id === me.id ? { id: `bot:${p.seat}`, name: `${p.name} (${label})`, seat: p.seat, bot: true } : p))
  const r = await pool.query(
    `UPDATE game_tables SET players = $3::jsonb, state = $4::jsonb, version = version + 1, updated_at = now(),
       options = COALESCE(options, '{}'::jsonb) || jsonb_build_object('forfeits', COALESCE((options->>'forfeits')::int, 0) + 1)
     WHERE id = $1 AND version = $2 AND status = 'oynaniyor' RETURNING id`,
    [id, t.version, JSON.stringify(players), JSON.stringify(state)],
  )
  if (r.rowCount === 0) throw new Error('Masa güncellendi, tekrar dene.')
  await recordLoss()
  if (outcome) {
    const fresh = await getTableRow(id)
    if (fresh) await finishTable(fresh, outcome)
  }
}

/** Kicks every human who has not made a move for IDLE_KICK_MS and cancels long-abandoned waiting tables. */
export async function kickIdlePlayers(t: TableRow): Promise<boolean> {
  if (t.tournamentId) return false
  const now = Date.now()
  if (t.status === 'bekliyor') {
    const fillMs = botFillMs(t)
    if (fillMs != null && humans(t).length > 0 && now - new Date(t.updatedAt).getTime() >= fillMs) {
      return seatBots(t).catch(() => false)
    }
    if (now - new Date(t.updatedAt).getTime() < IDLE_KICK_MS) return false
    const r = await pool.query(`UPDATE game_tables SET status = 'iptal', updated_at = now() WHERE id = $1 AND status = 'bekliyor' RETURNING id, players`, [t.id])
    if (r.rowCount) for (const p of seatedAtCancel(t, r.rows[0])) await credit(p.id, entry(t), `Masa bahis iadesi (${t.game})`)
    return Boolean(r.rowCount)
  }
  if (t.status !== 'oynaniyor' || !t.state) return false
  // Older tables have no per-player activity yet; fall back to the last table update.
  const fallback = new Date(t.options.lastActs ? t.createdAt : t.updatedAt).getTime()
  const state = t.state
  const pauses = await tablePauses()
  const idle = humans(t).filter((p) => {
    if (state.kind === 'duel' && state.scores[p.seat]) return false
    const last = t.options.lastActs?.[p.id]
    const since = last ? new Date(last).getTime() : fallback
    return now - since - pausedMs(since, now, pauses) >= IDLE_KICK_MS
  })
  let changed = false
  for (const p of idle) {
    const fresh = await getTableRow(t.id)
    if (!fresh || fresh.status !== 'oynaniyor') break
    try {
      await leaveTable(p, t.id, 'idle')
      changed = true
    } catch {
      break
    }
  }
  return changed
}

let lastSweep = 0
/** Throttled sweep over all running tables so abandoned ones never block their players. */
export async function sweepIdleTables() {
  if (Date.now() - lastSweep < 30_000) return
  lastSweep = Date.now()
  const r = await pool.query(
    `SELECT * FROM game_tables WHERE tournament_id IS NULL AND status IN ('bekliyor','oynaniyor')
       AND created_at < now() - interval '15 minutes' ORDER BY updated_at ASC LIMIT 100`,
  )
  for (const row of r.rows) {
    try {
      await kickIdlePlayers(mapTable(row))
    } catch (e) {
      console.error('[tables] idle sweep failed', e)
    }
  }
}

/**
 * Called on every table poll. When the current player's turn clock has expired the server
 * plays an automatic move for them. The version check in saveState makes concurrent polls safe.
 */
export async function enforceTurnClock(t: TableRow): Promise<TableRow> {
  if (t.status !== 'oynaniyor' || !t.state) return t
  // A tournament table stands still until its players have sat down: no clock runs and no bot moves.
  // Tables opened before that rule have no clock at all.
  if (t.tournamentId && !t.options.ready) return t
  const paced = Date.now() - new Date(t.updatedAt).getTime() >= botPaceMs(t.state) ? paceBotTurn(t.state) : null
  if (paced) {
    try {
      await saveState(t, t.version, paced.state)
    } catch {
      return (await getTableRow(t.id)) ?? t
    }
    if (paced.outcome) await finishTable({ ...t, state: paced.state, version: t.version + 1 }, paced.outcome)
    return (await getTableRow(t.id)) ?? t
  }
  const limit = TURN_SECONDS[t.game as keyof typeof TURN_SECONDS]
  const turn = currentTurn(t.state)
  if (!limit || turn == null) return t
  if ((await activeIdleMs(new Date(t.updatedAt).getTime())) < limit * 1000) return t
  const idlePlayer = t.players.find((p) => p.seat === turn)
  if (!idlePlayer || idlePlayer.bot) return t
  // Against bots only nobody is kept waiting, so the human player gets unlimited time.
  if (t.players.every((p) => p.bot || p.id === idlePlayer.id)) return t
  const result = autoMove(t.state)
  if (!result) return t
  try {
    await saveState(t, t.version, result.state)
  } catch {
    return (await getTableRow(t.id)) ?? t
  }
  if (result.outcome) {
    await finishTable({ ...t, state: result.state, version: t.version + 1 }, result.outcome)
    return (await getTableRow(t.id)) ?? t
  }
  const strikes = await addTimeoutStrike(t.id, idlePlayer.id)
  if (t.tournamentId) {
    // Three clocks run out in a row forfeit the match. At a shared table the others play on.
    const fresh = (await getTableRow(t.id)) ?? t
    if (isTourTable(fresh)) {
      if (strikes < TIMEOUT_STRIKES_TO_BOT || fresh.status !== 'oynaniyor') return fresh
      await dropTourPlayers(fresh, [idlePlayer.id], 'sure')
      return (await getTableRow(t.id)) ?? fresh
    }
    const rival = humans(fresh).find((p) => p.id !== idlePlayer.id)
    if (strikes < TIMEOUT_STRIKES_TO_BOT || fresh.status !== 'oynaniyor' || !rival) return fresh
    await finishTable(fresh, { winnerSeat: rival.seat }, { how: 'sure' })
    return (await getTableRow(t.id)) ?? fresh
  }
  const botCanTakeOver = isSeatGame(t.game) || (t.state.kind === 'okey' && okeySeats(t.state) > 2 && !t.state.team)
  if (botCanTakeOver && strikes >= TIMEOUT_STRIKES_TO_BOT) await leaveTable(idlePlayer, t.id, 'idle').catch(() => {})
  return (await getTableRow(t.id)) ?? t
}

/** Consecutive turn timeouts after which the seat goes to a bot so the rest of the table is not held up. */
const TIMEOUT_STRIKES_TO_BOT = 3

async function addTimeoutStrike(tableId: string, userId: string): Promise<number> {
  const r = await pool.query(
    `UPDATE game_tables SET options = COALESCE(options, '{}'::jsonb)
       || jsonb_build_object('timeouts', COALESCE(options->'timeouts', '{}'::jsonb)
         || jsonb_build_object($2::text, COALESCE((options->'timeouts'->>$2)::int, 0) + 1))
     WHERE id = $1 RETURNING (options->'timeouts'->>$2)::int AS strikes`,
    [tableId, userId],
  )
  return Number(r.rows[0]?.strikes ?? 0)
}

/** A waiting player may claim the win (2 seats) or hand the idle seat to a bot (4 seats). */
export async function claimTimeout(m: Member, id: string) {
  const t = await getTableRow(id)
  if (!t || t.status !== 'oynaniyor' || !t.state) throw new Error('Oyun aktif değil.')
  const seat = t.players.find((p) => p.id === m.id && !p.bot)?.seat
  if (seat === undefined) throw new Error('Bu masada oyuncu değilsin.')
  // Until both players have sat down, only the deadline for sitting down decides a tournament match.
  if (awaitsPlayers(t)) throw new Error('Rakibinin masaya girme süresi dolmadı.')
  const end: TableEnd = t.tournamentId ? { how: 'sure' } : {}
  const idle = await activeIdleMs(new Date(t.updatedAt).getTime())
  if (t.state.kind === 'duel') {
    if (!t.state.scores[seat] || t.state.scores[seat ? 0 : 1]) throw new Error('Henüz talep edemezsin.')
    if (idle < DUEL_TIMEOUT_MS) throw new Error('Rakibin için süre dolmadı.')
    await finishTable(t, { winnerSeat: seat }, end)
    return
  }
  const turn = currentTurn(t.state)
  if (turn === seat) throw new Error('Sıra sende.')
  if (idle < TURN_TIMEOUT_MS) throw new Error('Rakibin için süre dolmadı.')
  if (isTourTable(t)) {
    const idlePlayer = humans(t).find((p) => p.seat === turn)
    if (idlePlayer) await dropTourPlayers(t, [idlePlayer.id], 'sure')
    return
  }
  if (isSeatGame(t.game) && turn != null) {
    const res = seatGameToBot(t.state, turn)
    if (res) {
      await saveState(t, t.version, res.state)
      if (res.outcome) await finishTable({ ...t, state: res.state, version: t.version + 1 }, res.outcome)
      return
    }
  }
  if (t.state.kind === 'okey' && okeySeats(t.state) > 2 && turn != null) {
    const { state, outcome } = seatToBot(t.state, turn)
    await saveState(t, t.version, state)
    if (outcome) await finishTable({ ...t, state, version: t.version + 1 }, outcome)
    return
  }
  // The rival never moved before the clock ran out: the claimer played the match, the rival did not finish it.
  await finishTable(t, { winnerSeat: seat }, { ...end, quit: humans(t).filter((p) => p.seat !== seat).map((p) => p.id) })
}

/** `how` and `noShow` say why a tournament table closed without being played to the end, and who never sat down at it. */
/** `quit` names the players who walked away, gave up or timed out: their loss is booked, but it is not a game they played. */
type TableEnd = { how?: MatchEnd; noShow?: string[]; quit?: string[] }

const tourOpponent = (t: TableRow, userId: string, how?: MatchEnd) => (how ? `${rivalName(t, userId)} (${MATCH_END_LABEL[how]})` : rivalName(t, userId))

/** A tournament table with more than two seats: some of its players go through, and a bot plays any seat a player left. */
const isTourTable = (t: TableRow) => Boolean(t.tournamentId) && t.seats > 2
/** How many players leave a shared tournament table for the next round. */
const passOf = (t: TableRow) => Math.max(1, Math.floor(Number(t.options.tour?.pass)) || 1)

const LEAVER_LABEL: Record<string, string> = { pes: 'pes etti', sure: 'süresi doldu', gelmedi: 'gelmedi' }

/**
 * Takes players out of a shared tournament table: bots play their seats from here and they are out of the
 * tournament. `start` also starts the move clock, for the moment the deadline for sitting down has passed.
 * When no more players are left than go through anyway, the table closes on the spot.
 * False when somebody else changed the table first; the caller's next look at it tries again.
 */
async function dropTourPlayers(t: TableRow, ids: string[], how: MatchEnd, start = false): Promise<boolean> {
  const gone = humans(t).filter((p) => ids.includes(p.id))
  if (t.status !== 'oynaniyor' || !t.state || !gone.length) return false
  let state = t.state
  for (const p of gone) state = seatGameToBot(state, p.seat)?.state ?? state
  const players = t.players.map((p) => (gone.includes(p) ? { id: `bot:${p.seat}`, name: `${p.name} (${LEAVER_LABEL[how] ?? 'ayrıldı'})`, seat: p.seat, bot: true } : p))
  const out: TableLeaver[] = [...(t.options.out ?? []), ...gone.map((p) => ({ id: p.id, name: p.name, how }))]
  const now = new Date().toISOString()
  const staying = players.filter((p) => !p.bot)
  const patch = start ? { out, bots: players.filter((p) => p.bot).length, ready: true, lastActs: Object.fromEntries(staying.map((p) => [p.id, now])) } : { out, bots: players.filter((p) => p.bot).length }
  const r = await pool.query(
    `UPDATE game_tables SET players = $3::jsonb, state = $4::jsonb, version = version + 1, updated_at = now(),
       options = COALESCE(options, '{}'::jsonb) || $5::jsonb
     WHERE id = $1 AND version = $2 AND status = 'oynaniyor' RETURNING id`,
    [t.id, t.version, JSON.stringify(players), JSON.stringify(state), JSON.stringify(patch)],
  )
  if (r.rowCount === 0) return false
  // A table one never sat down at was not played, so it adds no game to that player's history.
  if (how !== 'gelmedi') {
    for (const p of gone) {
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: 'turnuva', opponent: tourOpponent(t, p.id, how), stake: 0, result: 'loss', delta: 0, tableId: t.id })
    }
  }
  if (staying.length > passOf(t)) return true
  const fresh = await getTableRow(t.id)
  if (fresh) await finishTourTable(fresh, null, { how })
  return true
}

/**
 * Closes a shared tournament table. The players still seated are ranked by the board, the game's own
 * winners first; as many as the round allows go through. Players who left earlier are ranked below
 * them, the last to leave highest. A bot's result counts for nothing: the best player takes its place.
 */
async function finishTourTable(t: TableRow, outcome: Outcome, end: TableEnd = {}) {
  const left = t.options.out ?? []
  const noShow = left.filter((o) => o.how === 'gelmedi').map((o) => o.id)
  const people = humans(t)
  if (!people.length) {
    await voidTable(t, end.how ?? 'gelmedi', noShow)
    return
  }
  const winnerSeats = outcome ? (outcome.winnerSeats ?? (outcome.winnerSeat === null ? [] : [outcome.winnerSeat])) : []
  const bySeat = t.players.map((p) => p.seat).sort((a, b) => Number(winnerSeats.includes(b)) - Number(winnerSeats.includes(a)) || a - b)
  const standing = seatStanding(t.state, winnerSeats) ?? bySeat
  const finishers = standing.flatMap((seat) => people.filter((p) => p.seat === seat))
  const through = finishers.slice(0, passOf(t))
  const rank = [...finishers, ...[...left].reverse()].map((p) => ({ id: p.id, name: p.name }))
  const r = await pool.query(
    `UPDATE game_tables SET status = 'bitti', winner_id = $2, options = COALESCE(options, '{}'::jsonb) || $3::jsonb, updated_at = now()
     WHERE id = $1 AND status = 'oynaniyor' RETURNING id`,
    [t.id, through[0].id, JSON.stringify({ winners: through.map((p) => p.id), rank, ...(end.how ? { how: end.how } : {}) })],
  )
  if (r.rowCount === 0) return
  // Closed at the deadline for sitting down: the board was never played.
  if (end.how !== 'gelmedi') {
    for (const p of people) {
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: matchHistoryMode(end.how), opponent: tourOpponent(t, p.id, end.how), stake: 0, result: through.includes(p) ? 'win' : 'loss', delta: 0, tableId: t.id })
    }
  }
  const { settleTournamentTable } = await import('@/lib/tournaments')
  await settleTournamentTable(
    t.tournamentId!,
    t.roundNo!,
    t.matchNo!,
    rank.map((p) => p.id),
    through.map((p) => p.id),
    noShow,
  )
}

/** The panel names the winner of an open shared table: that player is first, the rest follow as the board stands. */
export async function adminFinishTourTable(tournamentId: number, round: number, match: number, winnerKey: string) {
  const r = await pool.query(`SELECT * FROM game_tables WHERE tournament_id = $1 AND round_no = $2 AND match_no = $3 AND status = 'oynaniyor' LIMIT 1`, [
    tournamentId,
    round,
    match,
  ])
  const t = r.rows[0] ? mapTable(r.rows[0]) : null
  const winner = t ? humans(t).find((p) => p.id === winnerKey) : undefined
  if (!t || !isTourTable(t) || !winner) return false
  await finishTourTable(t, { winnerSeat: winner.seat }, { how: 'panel' })
  return true
}

/**
 * The panel names the winner of an open duel: the table closes as any finished match does, so both
 * players get the match in their history and the tournament moves on. False when no such table is open.
 */
export async function adminFinishDuelTable(tournamentId: number, round: number, match: number, winnerKey: string) {
  const r = await pool.query(`SELECT * FROM game_tables WHERE tournament_id = $1 AND round_no = $2 AND match_no = $3 AND status = 'oynaniyor' LIMIT 1`, [
    tournamentId,
    round,
    match,
  ])
  const t = r.rows[0] ? mapTable(r.rows[0]) : null
  const winner = t ? humans(t).find((p) => p.id === winnerKey) : undefined
  if (!t || isTourTable(t) || !winner) return false
  await finishTable(t, { winnerSeat: winner.seat }, { how: 'panel' })
  return true
}

async function finishTable(t: TableRow, outcome: NonNullable<Outcome>, end: TableEnd = {}) {
  if (isTourTable(t)) {
    await finishTourTable(t, outcome, end)
    return
  }
  const winnerSeats = outcome.winnerSeats ?? (outcome.winnerSeat === null ? [] : [outcome.winnerSeat])
  const isDraw = outcome.winnerSeat === null && outcome.winnerSeats === undefined
  const winners = t.players.filter((p) => winnerSeats.includes(p.seat))
  const humanWinners = winners.filter((p) => !p.bot)
  const isTournament = Boolean(t.tournamentId)

  if (isTournament && humanWinners.length === 0) {
    // Tournament draws are replayed on a fresh board with the same pairing and the same table rules.
    await pool.query(`UPDATE game_tables SET state = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1`, [
      t.id,
      JSON.stringify(initState(t.game as never, { ...t.options, botSeats: [] })),
    ])
    return
  }

  const r = await pool.query(
    `UPDATE game_tables SET status = 'bitti', winner_id = $2, options = options || $3::jsonb, updated_at = now()
     WHERE id = $1 AND status = 'oynaniyor' RETURNING id`,
    [t.id, winners[0]?.id ?? null, JSON.stringify({ winners: winners.map((p) => p.id), ...(end.how ? { how: end.how } : {}) })],
  )
  if (r.rowCount === 0) return

  if (isTournament) {
    const champ = humanWinners[0]
    // A match one side never sat down to was not played, so it adds no game to anybody's history or counters.
    if (end.how !== 'gelmedi') {
      for (const p of humans(t)) {
        await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: matchHistoryMode(end.how), opponent: tourOpponent(t, p.id, end.how), stake: 0, result: p.id === champ.id ? 'win' : 'loss', delta: 0, tableId: t.id, quit: p.id !== champ.id && Boolean(end.quit?.includes(p.id)) })
      }
    }
    const { advanceTournament } = await import('@/lib/tournaments')
    await advanceTournament(t.tournamentId!, t.roundNo!, t.matchNo!, champ.id, end.noShow ?? [])
    return
  }

  if (t.game === 'papaz') {
    const loser = t.players.find((p) => !winnerSeats.includes(p.seat))
    const odd = (t.options.extras ?? []).includes('kiz') ? 'Kız' : 'Papaz'
    if (loser) {
      await pool
        .query(`INSERT INTO table_messages (table_id, user_id, user_name, is_player, body) VALUES ($1,$2,$3,$4,$5)`, [
          t.id,
          'system',
          'Alkanka',
          false,
          `${odd} ${loser.name} elinde kaldı! Şapka onun kanka.`,
        ])
        .catch(() => {})
    }
  }

  const people = humans(t)
  // A 0 KC practice table has nothing to pay and leaves no history, so it earns no KP or task progress.
  if (t.stake === 0) return
  if (isDraw) {
    for (const p of people) {
      await credit(p.id, entry(t), `Masa berabere: bahis iadesi (${t.game})`)
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: historyMode(t), opponent: soloOkey(t) ? 'Alkanka Bot' : rivalName(t, p.id), stake: t.stake, result: 'draw', delta: 0, tableId: t.id })
    }
    return
  }

  const settings = (await getArenaSettings())[t.game as keyof Awaited<ReturnType<typeof getArenaSettings>>]

  if (soloOkey(t) && settings) {
    const p = people[0]
    if (!p) return
    const won = humanWinners.some((w) => w.id === p.id)
    // Okeyle or çiftten finish doubles the payout, both together quadruple it: penalty is 2, 4 or 8.
    const reveal = t.state?.kind === 'okey' ? t.state.reveal : null
    const factor = won && reveal && reveal.seat === p.seat ? Math.max(1, reveal.penalty / 2) : 1
    let gross = won ? Math.floor(t.stake * botWinMultiplier('okey', settings) * factor) : 0
    await withBotPayoutGate([p.id], async () => {
      if (gross > t.stake) {
        const room = Math.max(0, BOT_DAILY_PROFIT_CAP - (await botProfitToday(p.id)))
        gross = Math.min(gross, t.stake + room)
      }
      const payout = await capPayout(p.id, t.stake, gross)
      if (payout) await credit(p.id, payout, `Masa ödemesi (${t.game})`)
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: 'bot', opponent: 'Alkanka Bot', stake: t.stake, result: won ? 'win' : 'loss', delta: payout - t.stake, tableId: t.id, quit: !won && Boolean(end.quit?.includes(p.id)) })
      // The table is already closed above, so a gate that cannot be had must not cost the player the payout.
    }, 'run')
    return
  }

  // At a table with bots, the bots together put in exactly one extra stake: beating them pays 1x profit minus commission.
  // Bots that replaced a player who left are already covered by that player's forfeited stake.
  // Players who left mid-game leave their stake in the pot.
  // 101 is the exception: every bot stakes its own seat, and the winnings count towards the daily bot profit ceiling.
  const { net, botStake: botBonus } = tablePot(t.game, t.stake, settings?.commission ?? 0, {
    humans: people.length,
    bots: t.players.filter((p) => p.bot).length,
    forfeits: t.options.forfeits ?? 0,
  })
  // Papaz Kimde pays by finishing place: winnerSeats is ordered first-out first, earlier places weigh more.
  const weightOf = (p: TableRow['players'][number]) => (t.game === 'papaz' ? winnerSeats.length - winnerSeats.indexOf(p.seat) : 1)
  const totalWeight = humanWinners.reduce((a, p) => a + weightOf(p), 0)
  const { boosted } = await import('@/lib/boosts')
  // Only winnings against bots count towards the daily bot ceilings, so only those winners wait at the gate.
  // It stays shut until their history rows are written: that is what the next payout's ceiling reads.
  await withBotPayoutGate(botBonus > 0 ? humanWinners.map((p) => p.id) : [], async () => {
    const paid = new Map<string, number>()
    for (const p of humanWinners) {
      const share = totalWeight ? Math.floor((net * weightOf(p)) / totalWeight) : 0
      const overBotCap = botBonus > 0 && (await botWinsToday(p.id)) >= BOT_DAILY_PAID_WINS
      const prizeEach = overBotCap ? Math.min(share, t.stake) : share
      // The weekend festival multiplies only the profit, never the returned stake.
      const profit = Math.max(0, prizeEach - t.stake)
      let boostedPrize = t.stake > 0 ? Math.min(prizeEach, t.stake) + (await boosted('arena', profit)) : prizeEach
      if (botBonus > 0 && isFullPotGame(t.game) && boostedPrize > t.stake) {
        const room = Math.max(0, BOT_DAILY_PROFIT_CAP - (await botProfitToday(p.id)))
        boostedPrize = Math.min(boostedPrize, t.stake + room)
      }
      const amount = await capPayout(p.id, t.stake, boostedPrize)
      paid.set(p.id, amount)
      await credit(p.id, amount, `Masa kazancı (${t.game})`)
    }
    // Mars hold: every player gets the blocked coins back, minus what a mars costs the loser.
    // The loser's extra (1x for mars, 2x for ağır mars) goes to the winner after commission.
    const hold = t.options.hold ?? 0
    const marsExtra = hold ? Math.min(hold, Math.max(0, (outcome.mult ?? 1) - 1) * t.stake) : 0
    const losers = people.filter((p) => !paid.has(p.id))
    const marsGain = humanWinners.length && losers.length ? Math.floor((marsExtra * losers.length * (1 - (settings?.commission ?? 0) / 100)) / humanWinners.length) : 0
    const extra = new Map<string, number>()
    if (hold) {
      for (const p of people) {
        const back = paid.has(p.id) ? hold + marsGain : hold - marsExtra
        extra.set(p.id, paid.has(p.id) ? marsGain : -marsExtra)
        if (back > 0) await credit(p.id, back, `Masa iadesi (${t.game})`)
      }
    }
    for (const p of people) {
      const won = paid.has(p.id)
      const bonus = extra.get(p.id) ?? 0
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: 'pvp', opponent: rivalName(t, p.id), stake: t.stake, result: won ? 'win' : 'loss', delta: (won ? (paid.get(p.id) ?? 0) - t.stake : -t.stake) + bonus, tableId: t.id, quit: !won && Boolean(end.quit?.includes(p.id)) })
    }
  }, 'run')
}

/** Closes a tournament table nobody won: the match is a loss for both players. */
async function voidTable(t: TableRow, how: MatchEnd, noShow: string[]) {
  const r = await pool.query(
    `UPDATE game_tables SET status = 'bitti', winner_id = NULL, options = COALESCE(options, '{}'::jsonb) || $2::jsonb, updated_at = now()
     WHERE id = $1 AND status = 'oynaniyor' RETURNING id`,
    [t.id, JSON.stringify({ winners: [], how })],
  )
  if (r.rowCount === 0) return
  if (how !== 'gelmedi') {
    for (const p of humans(t)) {
      await recordHistory({ userId: p.id, userName: p.name, game: t.game, mode: 'turnuva', opponent: tourOpponent(t, p.id, how), stake: 0, result: 'loss', delta: 0, tableId: t.id })
    }
  }
  const { voidTournamentMatch } = await import('@/lib/tournaments')
  await voidTournamentMatch(t.tournamentId!, t.roundNo!, t.matchNo!, noShow)
}

/** A tournament table that still waits for a player to sit down. Tables from before the time rules never do. */
const awaitsPlayers = (t: TableRow) => Boolean(t.tournamentId) && t.status === 'oynaniyor' && Boolean(t.options.tour?.joinBy) && !t.options.ready

/**
 * Notes that a player has opened their tournament table. When the second one does, the move clock
 * starts from that moment. The version check keeps two arrivals at once from overwriting each other.
 */
async function markArrival(t: TableRow, userId: string): Promise<boolean> {
  if (!awaitsPlayers(t) || t.options.seen?.[userId] || !humans(t).some((p) => p.id === userId)) return false
  const now = new Date().toISOString()
  const seen = { ...t.options.seen, [userId]: now }
  const ready = humans(t).every((p) => seen[p.id])
  const patch = ready ? { seen, ready: true, lastActs: Object.fromEntries(humans(t).map((p) => [p.id, now])) } : { seen }
  const r = await pool.query(
    `UPDATE game_tables SET options = COALESCE(options, '{}'::jsonb) || $3::jsonb, version = version + 1,
       updated_at = CASE WHEN $4::boolean THEN now() ELSE updated_at END
     WHERE id = $1 AND version = $2 AND status = 'oynaniyor' RETURNING id`,
    [t.id, t.version, JSON.stringify(patch), ready],
  )
  return Boolean(r.rowCount)
}

/**
 * Past the deadline for sitting down: the player who came wins by forfeit, and if nobody came the match
 * is written off for both. A late player is still seated as long as nobody has checked the deadline yet.
 */
async function settleNoShow(t: TableRow): Promise<boolean> {
  if (!awaitsPlayers(t) || Date.now() < new Date(t.options.tour!.joinBy!).getTime()) return false
  const people = humans(t)
  const here = people.filter((p) => t.options.seen?.[p.id])
  const absent = people.filter((p) => !t.options.seen?.[p.id]).map((p) => p.id)
  if (!absent.length) return false
  if (isTourTable(t)) {
    // Whoever came plays on with bots in the empty seats; with nobody there the table is written off.
    if (here.length) return dropTourPlayers(t, absent, 'gelmedi', true)
    await voidTable(t, 'gelmedi', absent)
    return true
  }
  if (here.length === 1) await finishTable(t, { winnerSeat: here[0].seat }, { how: 'gelmedi', noShow: absent })
  else await voidTable(t, 'gelmedi', absent)
  return true
}

/**
 * Called on every poll of a tournament table, before the turn clock: seats the polling player and
 * applies the deadline for sitting down. Returns the table as it is afterwards.
 */
export async function enterTournamentTable(t: TableRow, userId: string | null): Promise<TableRow> {
  if (!awaitsPlayers(t)) return t
  let row = t
  const unseated = (x: TableRow) => userId != null && awaitsPlayers(x) && !x.options.seen?.[userId] && humans(x).some((p) => p.id === userId)
  for (let attempt = 0; attempt < 3 && unseated(row); attempt++) {
    const seated = await markArrival(row, userId!)
    const fresh = await getTableRow(t.id)
    // Lost the race to the other player's arrival or move: retry on the newer table.
    if (!fresh || (!seated && fresh.version === row.version)) break
    row = fresh
  }
  if (await settleNoShow(row)) row = (await getTableRow(t.id)) ?? row
  return row
}

/** The clock for a tournament table that nobody is polling: what the players' own requests would have done. */
export async function nudgeTournamentTable(t: TableRow) {
  if (!t.tournamentId || t.status !== 'oynaniyor') return
  if (await settleNoShow(t)) return
  const state = t.state
  if (!t.options.ready || !state) return
  if (state.kind !== 'duel') {
    await enforceTurnClock(t)
    return
  }
  // Each side plays its own game here; whoever never finished theirs loses, and if neither did the match is written off.
  if ((await activeIdleMs(new Date(t.updatedAt).getTime())) < DUEL_TIMEOUT_MS) return
  const done = [0, 1].filter((seat) => state.scores[seat])
  if (done.length === 1) await finishTable(t, { winnerSeat: done[0] }, { how: 'sure' })
  else if (done.length === 0) await voidTable(t, 'sure', [])
}

/**
 * Open tables of the given tournaments whose clock may have run out: the deadline for sitting down has
 * passed, or both players are seated and the table has been still for longer than the shortest move clock.
 * `joinOnly` leaves the second kind out; `before` only takes deadlines that fell before that moment.
 */
export async function listTournamentTablesDue(tournamentIds: number[], opts: { joinOnly?: boolean; before?: Date; limit?: number } = {}) {
  if (!tournamentIds.length) return []
  const r = await pool.query(
    `SELECT * FROM game_tables
     WHERE tournament_id = ANY($1::int[]) AND status = 'oynaniyor' AND options->'tour'->>'joinBy' IS NOT NULL
       AND (
         (options->>'ready' IS NULL AND (options->'tour'->>'joinBy')::timestamptz <= COALESCE($3::timestamptz, now()))
         OR ($2::boolean = false AND options->>'ready' = 'true' AND updated_at < now() - interval '20 seconds')
       )
     ORDER BY updated_at ASC LIMIT $4`,
    [tournamentIds, opts.joinOnly === true, opts.before ?? null, opts.limit ?? 5000],
  )
  return r.rows.map(mapTable)
}

export async function adminListTables(status?: string) {
  const r = await pool.query(
    `SELECT * FROM game_tables WHERE ($1::text IS NULL OR status = $1) ORDER BY updated_at DESC LIMIT 200`,
    [status ?? null],
  )
  return r.rows.map(mapTable)
}
