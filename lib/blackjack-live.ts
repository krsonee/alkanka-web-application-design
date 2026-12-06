import 'server-only'
import { createHmac } from 'node:crypto'
import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'
import { credit, creditClaimed, debit, getBalance, recordHistory, type Member } from '@/lib/member'
import { DEFAULT_BJ_SIDE_BETS, isSideStake } from '@/lib/arena'
import { BJ_BET_MS, BJ_INS_MS, BJ_JOIN_GRACE_MS, BJ_PLAY_MS, BJ_RESULT_MS, BJ_SEATS, bjOpeningMs, bjRevealMs, handLabel, handValue, pairsHit, threeCardHit, type BlackjackPhase, type Card, type SideHit } from '@/lib/casino'
import { capPayout } from '@/lib/member-limits'
import { houseLift, multLabel } from '@/lib/boosts'
import { applyCoins } from '@/lib/wallet-ledger'
import { isStackedBet } from '@/lib/arena'
import { gameSecret, loadGameKey, usesRotatedKey } from '@/lib/game-keys'

const SHOE_DECKS = 6
const SHOE_SIZE = 52 * SHOE_DECKS
const shoeCache = new Map<string, number[]>()

/** Rounds already on a table keep their shoe; the margin covers hands opened by requests that are in flight at the switch. */
async function firstRotatedRound() {
  const r = await pool.query(
    `SELECT GREATEST((SELECT COALESCE(MAX(id), 0) FROM blackjack_round), (SELECT COALESCE(MAX(round_id), 0) FROM blackjack_live)) AS id`,
  )
  return Number(r.rows[0].id) + 20
}

/** Each round deals from a freshly shuffled 6-deck shoe keyed by the server secret: unpredictable, but identical for every viewer. */
function shoeOf(roundId: number) {
  const cacheKey = `${roundId}:${usesRotatedKey('blackjack', roundId)}`
  const cached = shoeCache.get(cacheKey)
  if (cached) return cached
  const secret = gameSecret('blackjack', roundId)
  if (!secret) throw new Error('Masa şu an açılamıyor.')
  const shoe = Array.from({ length: SHOE_SIZE }, (_, i) => i % 52)
  let buf = Buffer.alloc(0)
  let off = 32
  let block = 0
  for (let i = shoe.length - 1; i > 0; i--) {
    if (off >= 32) {
      buf = createHmac('sha256', secret).update(`bj:${roundId}:shoe:${block++}`).digest()
      off = 0
    }
    const j = buf.readUInt32BE(off) % (i + 1)
    off += 4
    ;[shoe[i], shoe[j]] = [shoe[j], shoe[i]]
  }
  shoeCache.set(cacheKey, shoe)
  if (shoeCache.size > 64) shoeCache.delete(shoeCache.keys().next().value!)
  return shoe
}

const OPEN_DEAL = 2 * (BJ_SEATS + 1)
const SEAT_SLOTS = 32

/**
 * Maps a card stream position to a unique shoe position. The opening deal follows the real order
 * (one card to each seat, dealer, then a second round), and later draws come from per-seat blocks.
 */
function shoeSlot(who: string, i: number) {
  if (who === 'd') return i < 2 ? i * (BJ_SEATS + 1) + BJ_SEATS : OPEN_DEAL + BJ_SEATS * SEAT_SLOTS + (i - 2)
  const m = /^s(\d+)(?:h([01]))?$/.exec(who)
  const s = Math.max(0, Number(m?.[1] ?? 1) - 1)
  if (m?.[2] !== undefined) return OPEN_DEAL + s * SEAT_SLOTS + 12 + Number(m[2]) * 10 + i
  return i < 2 ? i * (BJ_SEATS + 1) + s : OPEN_DEAL + s * SEAT_SLOTS + (i - 2)
}

function cardAt(roundId: number, who: string, i: number): Card {
  const v = shoeOf(roundId)[shoeSlot(who, i) % SHOE_SIZE]
  return { r: (v % 13) + 1, s: Math.floor(v / 13) }
}

const seatCards = (roundId: number, seat: number, n: number) => Array.from({ length: n }, (_, i) => cardAt(roundId, `s${seat}`, i))

function dealerHand(roundId: number, draws = true) {
  const cards: Card[] = [cardAt(roundId, 'd', 0), cardAt(roundId, 'd', 1)]
  if (draws) while (handValue(cards) < 17) cards.push(cardAt(roundId, 'd', cards.length))
  return cards
}

/** As at a real table, the dealer only draws while some hand can still beat them: when every hand has bust,
 * surrendered or holds a natural blackjack, the hole card is turned over and nothing more is drawn. */
function dealerPlays(roundId: number, seats: SeatRow[]) {
  return seats.some(
    (r) =>
      Number(r.bet) > 0 &&
      !r.surrendered &&
      handsOf(roundId, r).some((h) => handValue(h.cards) <= 21 && !(isNatural(h.cards) && !r.split && !h.doubled)),
  )
}

const tableDealer = (roundId: number, seats: SeatRow[]) => dealerHand(roundId, dealerPlays(roundId, seats))

/** Side bets settle on the opening deal: the seat's first two cards and the dealer's up card. */
function sideHits(roundId: number, seat: number) {
  const [a, b] = seatCards(roundId, seat, 2)
  const up = cardAt(roundId, 'd', 0)
  return { pairs: pairsHit(a, b), t213: threeCardHit([a, b, up]) }
}

const sideReturn = (stake: number, h: { x: number } | null) => (stake > 0 && h ? stake * (h.x + 1) : 0)

const isNatural = (cards: Card[]) => cards.length === 2 && handValue(cards) === 21
const tenValue = (c: Card) => Math.min(c.r, 10)

/** After a split each hand keeps one of the two original cards and draws from its own stream. */
const splitHand = (roundId: number, seat: number, which: 0 | 1, n: number): Card[] =>
  n <= 0 ? [] : [cardAt(roundId, `s${seat}`, which), ...Array.from({ length: n - 1 }, (_, k) => cardAt(roundId, `s${seat}h${which}`, k))]

const SEAT_COLS = 'seat, bet, drawn, stood, doubled, split, drawn2, stood2, doubled2, insurance, ins_decided, surrendered, side_pairs, side_213, face_down, face_down2'

let columnsReady: Promise<void> | null = null
/** "Face down" doubles keep the third card hidden until the dealer reveals; older tables were created without these columns. */
function ensureColumns() {
  columnsReady ??= pool
    .query(
      `ALTER TABLE blackjack_live ADD COLUMN IF NOT EXISTS face_down boolean NOT NULL DEFAULT false,
         ADD COLUMN IF NOT EXISTS face_down2 boolean NOT NULL DEFAULT false,
         ADD COLUMN IF NOT EXISTS last_bet integer NOT NULL DEFAULT 0,
         ADD COLUMN IF NOT EXISTS last_pairs integer NOT NULL DEFAULT 0,
         ADD COLUMN IF NOT EXISTS last_213 integer NOT NULL DEFAULT 0`,
    )
    .then(() => undefined)
    .catch((e) => {
      columnsReady = null
      throw e
    })
  return columnsReady
}

type SeatRow = {
  seat: number | string
  bet: number | string
  drawn: number | string
  stood: boolean
  doubled: boolean
  split: boolean
  drawn2: number | string
  stood2: boolean
  doubled2: boolean
  insurance: number | string
  ins_decided: boolean
  surrendered: boolean
  side_pairs: number | string
  side_213: number | string
  face_down?: boolean
  face_down2?: boolean
}

type Hand = { cards: Card[]; stood: boolean; doubled: boolean; faceDown: boolean }

/** A seat without a main bet sits the hand out: no cards, no turn. */
const inHand = (r: SeatRow) => Number(r.bet) > 0

function handsOf(roundId: number, r: SeatRow): Hand[] {
  if (!inHand(r)) return []
  const seat = Number(r.seat)
  if (!r.split) return [{ cards: seatCards(roundId, seat, Number(r.drawn)), stood: !!r.stood, doubled: !!r.doubled, faceDown: !!r.face_down }]
  return [
    { cards: splitHand(roundId, seat, 0, Number(r.drawn)), stood: !!r.stood, doubled: !!r.doubled, faceDown: !!r.face_down },
    { cards: splitHand(roundId, seat, 1, Number(r.drawn2)), stood: !!r.stood2, doubled: !!r.doubled2, faceDown: !!r.face_down2 },
  ]
}

/** Decisions go seat by seat, 1 to 6 (right to left on the felt): only the lowest seat with an open hand may act. */
function turnRow<T extends SeatRow>(roundId: number, rows: T[]) {
  return [...rows].sort((a, b) => Number(a.seat) - Number(b.seat)).find((r) => activeHand(r, handsOf(roundId, r)) !== -1) ?? null
}

const handDone = (h: Hand) => h.stood || handValue(h.cards) >= 21
/** The hand the player is acting on, or -1 once every hand at the seat is finished. */
const activeHand = (r: SeatRow, hands: Hand[]) => (r.surrendered ? -1 : hands.findIndex((h) => !handDone(h)))

type Outcome = 'blackjack' | 'win' | 'push' | 'loss' | 'surrender'

/** `canNatural` is false for doubled or split hands: a 21 there is just 21, not a blackjack. */
function outcome(player: Card[], canNatural: boolean, dealer: Card[]): { result: Outcome; multiplier: number } {
  const pv = handValue(player)
  const pBj = isNatural(player) && canNatural
  const dBj = isNatural(dealer)
  const dv = handValue(dealer)
  if (pv > 21) return { result: 'loss', multiplier: 0 }
  if (pBj && dBj) return { result: 'push', multiplier: 1 }
  if (pBj) return { result: 'blackjack', multiplier: 2.5 }
  if (dBj) return { result: 'loss', multiplier: 0 }
  if (dv > 21 || pv > dv) return { result: 'win', multiplier: 2 }
  if (pv === dv) return { result: 'push', multiplier: 1 }
  return { result: 'loss', multiplier: 0 }
}

type Line = { stake: number; ret: number }

/** Everything a seat staked and gets back, split into main hands, insurance and each side bet, so the table can show why the net came out the way it did. */
function settleSeat(roundId: number, r: SeatRow, dealer: Card[]) {
  const seat = Number(r.seat)
  const bet = Number(r.bet)
  const hands = handsOf(roundId, r).map((h) => {
    const stake = bet * (h.doubled ? 2 : 1)
    if (r.surrendered) return { ...h, stake, result: 'surrender' as Outcome, ret: Math.floor(bet / 2) }
    const o = outcome(h.cards, !r.split && !h.doubled, dealer)
    return { ...h, stake, result: o.result, ret: Math.floor(stake * o.multiplier) }
  })
  const hits = sideHits(roundId, seat)
  const ins = Number(r.insurance) || 0
  const sp = Number(r.side_pairs) || 0
  const s3 = Number(r.side_213) || 0
  const main: Line = { stake: hands.reduce((a, h) => a + h.stake, 0), ret: hands.reduce((a, h) => a + h.ret, 0) }
  const insurance: Line = { stake: ins, ret: isNatural(dealer) ? ins * 3 : 0 }
  const pairs: Line & { hit: SideHit | null } = { stake: sp, ret: sideReturn(sp, hits.pairs), hit: sp > 0 ? hits.pairs : null }
  const t213: Line & { hit: SideHit | null } = { stake: s3, ret: sideReturn(s3, hits.t213), hit: s3 > 0 ? hits.t213 : null }
  const stake = main.stake + insurance.stake + pairs.stake + t213.stake
  const ret = main.ret + insurance.ret + pairs.ret + t213.ret
  return { dealer, hands, main, insurance, pairs, t213, stake, ret }
}

type Round = { id: number; tableNo: number; phase: BlackjackPhase; endsAt: number | null }

/** Serialises table creation and auto-seating so two people never open the same new table at once. */
const JOIN_LOCK = 4_200_117

async function inTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await loadGameKey('blackjack', firstRotatedRound)
  await ensureColumns()
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const out = await fn(c)
    await c.query('COMMIT')
    return out
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}

const toRound = (r: { id: string | number; table_no: string | number; phase: string; phase_ends_at: Date | null }): Round => ({
  id: Number(r.id),
  tableNo: Number(r.table_no),
  phase: r.phase as BlackjackPhase,
  endsAt: r.phase_ends_at ? new Date(r.phase_ends_at).getTime() : null,
})

const ROUND_COLS = 'id, table_no, phase, phase_ends_at'

async function setPhase(c: PoolClient, id: number, phase: BlackjackPhase, ms: number | null) {
  const r = await c.query(
    `UPDATE blackjack_round SET phase = $2, phase_ends_at = CASE WHEN $3::int IS NULL THEN NULL ELSE now() + ($3::int * interval '1 millisecond') END WHERE id = $1 RETURNING ${ROUND_COLS}`,
    [id, phase, ms],
  )
  return toRound(r.rows[0])
}

/** Round ids are global across tables because the card shuffle is keyed by round id. */
async function newRound(c: PoolClient, tableNo: number) {
  await c.query(`SELECT pg_advisory_xact_lock($1)`, [JOIN_LOCK + 1])
  const r = await c.query(
    `INSERT INTO blackjack_round (id, phase, table_no)
     VALUES (GREATEST((SELECT COALESCE(MAX(id), 0) FROM blackjack_round), (SELECT COALESCE(MAX(round_id), 0) FROM blackjack_live)) + 1, 'waiting', $1)
     RETURNING ${ROUND_COLS}`,
    [tableNo],
  )
  return toRound(r.rows[0])
}

/** A player who lets this many hands in a row play out without touching anything is stood up, so an abandoned tab stops paying bets. */
const MAX_IDLE_HANDS = 2

/** Charges inside the table transaction, so a rolled-back hand never keeps the money. */
async function debitIn(c: PoolClient, userId: string, amount: number) {
  if (amount <= 0) return true
  return (await applyCoins(userId, -amount, 'Blackjack bahsi', { min: 0, client: c })) !== null
}

async function creditIn(c: PoolClient, userId: string, amount: number) {
  if (amount <= 0) return
  await applyCoins(userId, amount, 'Blackjack bahis iadesi', { client: c })
}

/**
 * Everyone who sat through the last hand keeps their seat for the next one, but no coins move on their own:
 * the next hand starts with an empty spot and the last stake is only remembered, so "Bahsi tekrarla" can put it back.
 * A player who asked to leave or sat idle too long is stood up.
 */
async function carryOver(c: PoolClient, fromRound: number, round: Round): Promise<Round> {
  const prev = await c.query(
    `SELECT seat, user_id, user_name, bet, side_pairs, side_213, last_bet, last_pairs, last_213, acted, idle
       FROM blackjack_live WHERE round_id = $1 AND leaving = false ORDER BY seat`,
    [fromRound],
  )
  let carried = 0
  for (const p of prev.rows) {
    const idle = p.acted ? 0 : Number(p.idle) + 1
    if (idle >= MAX_IDLE_HANDS) continue
    const played = Number(p.bet) > 0
    const lastBet = played ? Number(p.bet) : Number(p.last_bet) || 0
    const lastPairs = played ? Number(p.side_pairs) || 0 : Number(p.last_pairs) || 0
    const last213 = played ? Number(p.side_213) || 0 : Number(p.last_213) || 0
    await c.query(
      `INSERT INTO blackjack_live (round_id, seat, user_id, user_name, bet, side_pairs, side_213, idle, last_bet, last_pairs, last_213)
       VALUES ($1,$2,$3,$4,0,0,0,$5,$6,$7,$8)`,
      [round.id, Number(p.seat), String(p.user_id), String(p.user_name), idle, lastBet, lastPairs, last213],
    )
    carried++
  }
  return carried ? setPhase(c, round.id, 'bet', BJ_BET_MS) : round
}

/** Locks a table's current round and moves it forward as far as the clock and the players allow. Every read and action goes through here, so a table never waits on a fixed timer. */
async function advance(c: PoolClient, tableNo: number): Promise<Round> {
  const cur = await c.query(`SELECT ${ROUND_COLS} FROM blackjack_round WHERE table_no = $1 ORDER BY id DESC LIMIT 1 FOR UPDATE`, [tableNo])
  let round = cur.rowCount ? toRound(cur.rows[0]) : await newRound(c, tableNo)

  for (let guard = 0; guard < 16; guard++) {
    const expired = round.endsAt !== null && Date.now() >= round.endsAt
    if (round.phase === 'waiting') break

    const seats = await c.query(`SELECT id, ready, ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1`, [round.id])
    const dealerHasBj = () => isNatural(dealerHand(round.id))
    // The result window grows by the time the table needs to play out the dealer's draw, so the outcome is never cut short.
    const finishAll = async (dealMs = 0) => {
      await c.query(`UPDATE blackjack_live SET stood = true, stood2 = true WHERE round_id = $1`, [round.id])
      return setPhase(c, round.id, 'result', BJ_RESULT_MS + bjRevealMs(tableDealer(round.id, seats.rows as SeatRow[]).length) + dealMs)
    }
    if (round.phase === 'bet') {
      if (!seats.rowCount) {
        round = await setPhase(c, round.id, 'waiting', null)
        break
      }
      const betting = seats.rows.filter((s) => inHand(s))
      const allReady = betting.length > 0 && betting.every((s) => s.ready)
      if (!expired && !allReady) break
      if (!betting.length) {
        // Nobody put chips on the felt: the seats stay, but the idle count moves so an abandoned seat frees up.
        round = await carryOver(c, round.id, await newRound(c, tableNo))
        if (round.phase === 'bet') break
        continue
      }
      // Dealer peek: an Ace up opens the insurance window first; a ten up with a hidden Ace ends the hand on the spot.
      const up = cardAt(round.id, 'd', 0)
      // Decision timers only start counting once the opening deal has landed on the felt.
      const dealMs = bjOpeningMs(betting.length)
      if (up.r === 1) round = await setPhase(c, round.id, 'insurance', BJ_INS_MS + dealMs)
      else if (tenValue(up) === 10 && dealerHasBj()) round = await finishAll(dealMs)
      else round = await setPhase(c, round.id, 'play', BJ_PLAY_MS + dealMs)
      continue
    }
    if (round.phase === 'insurance') {
      const allDecided = seats.rows.every((s) => s.ins_decided || !inHand(s))
      if (!expired && !allDecided) break
      round = dealerHasBj() ? await finishAll() : await setPhase(c, round.id, 'play', BJ_PLAY_MS)
      continue
    }
    if (round.phase === 'play') {
      const turn = turnRow(round.id, seats.rows as (SeatRow & { id: string })[])
      if (!turn) {
        round = await finishAll()
        continue
      }
      if (!expired) break
      // The player whose turn ran out stands on what they hold and the next seat gets a full timer.
      await c.query(`UPDATE blackjack_live SET stood = true, stood2 = true WHERE id = $1`, [turn.id])
      round = await setPhase(c, round.id, 'play', BJ_PLAY_MS)
      continue
    }
    if (round.phase === 'result') {
      if (!expired) break
      const finished = round.id
      round = await carryOver(c, finished, await newRound(c, tableNo))
      continue
    }
    break
  }
  return round
}

async function tableNumbers(c: PoolClient | typeof pool) {
  const r = await c.query(`SELECT DISTINCT table_no FROM blackjack_round ORDER BY table_no`)
  const nos = r.rows.map((x) => Number(x.table_no))
  return nos.length ? nos : [1]
}

/** Pays out every finished hand on every table. A hand is finished once its round shows the result or a newer round exists on the same table. */
async function settleFinished() {
  const r = await pool.query(
    `SELECT id, round_id, user_id, user_name, ${SEAT_COLS} FROM blackjack_live
     WHERE id IN (
       SELECT l.id FROM blackjack_live l
       LEFT JOIN blackjack_round r ON r.id = l.round_id
       WHERE l.settled = false
         AND (r.id IS NULL OR r.phase = 'result' OR r.id < (SELECT MAX(r2.id) FROM blackjack_round r2 WHERE r2.table_no = r.table_no))
       ORDER BY l.id LIMIT 60)
     ORDER BY id`,
  )
  const dealers = new Map<number, Card[]>()
  const dealerOf = async (roundId: number) => {
    const known = dealers.get(roundId)
    if (known) return known
    const all = await pool.query(`SELECT ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1`, [roundId])
    const d = tableDealer(roundId, all.rows as SeatRow[])
    dealers.set(roundId, d)
    return d
  }
  for (const row of r.rows) {
    if (!inHand(row)) {
      await pool.query(`UPDATE blackjack_live SET settled = true, returned = 0, side_returned = 0, staked = 0 WHERE id = $1 AND settled = false`, [row.id])
      continue
    }
    const s = settleSeat(Number(row.round_id), row, await dealerOf(Number(row.round_id)))
    // A running campaign that names these tables adds to the profit, up to the member's daily ceiling.
    const lift = await houseLift(String(row.user_id), s.ret - s.stake)
    const total = await capPayout(String(row.user_id), s.stake, s.ret + lift.extra)
    const returned = Math.min(s.main.ret + s.insurance.ret + lift.extra, total)
    const sideReturned = total - returned
    // The "paid" mark and the coins are written together: a failure leaves the hand unsettled for the next pass.
    const paid = await creditClaimed(String(row.user_id), total, 'Blackjack ödemesi', async (c) => {
      const claim = await c.query(
        `UPDATE blackjack_live SET settled = true, returned = $2, side_returned = $3, staked = $4 WHERE id = $1 AND settled = false RETURNING id`,
        [row.id, returned, sideReturned, s.stake],
      )
      return (claim.rowCount ?? 0) > 0
    })
    if (!paid) continue
    const values = s.hands.map((h) => handValue(h.cards))
    await recordHistory({
      userId: String(row.user_id),
      userName: String(row.user_name),
      game: 'blackjack',
      mode: 'masa',
      opponent: `Krupiye ${handValue(s.dealer)} · Sen ${values.join(' / ')}${row.surrendered ? ' (teslim)' : ''}${lift.extra && total > s.ret ? ` · çarpan ${multLabel(lift.mult)} +${total - s.ret} KC` : ''}`,
      stake: s.stake,
      result: total > s.stake ? 'win' : total === s.stake ? 'draw' : 'loss',
      delta: total - s.stake,
      score: Math.max(...values),
    })
  }
}

/** The table this member is playing at right now (their newest hand that is still on the table's current round). */
async function seatedTable(c: PoolClient | typeof pool, userId: string) {
  const r = await c.query(
    `SELECT r.table_no FROM blackjack_live l
     JOIN blackjack_round r ON r.id = l.round_id
     WHERE l.user_id = $1 AND r.id = (SELECT MAX(r2.id) FROM blackjack_round r2 WHERE r2.table_no = r.table_no)
     ORDER BY l.id DESC LIMIT 1`,
    [userId],
  )
  return r.rowCount ? Number(r.rows[0].table_no) : null
}

export type JoinResult = { balance: number; tableNo: number; seated: boolean }

/**
 * The member sits at the table they are looking at (`prefer`). If it is mid-hand they wait there for the next hand;
 * if it is full they land on the first other table with a free seat that is taking bets.
 * Only when every table is full does a fresh 6-seat table open.
 */
export type SideBets = { pairs: number; t213: number }

/**
 * A seat can be taken with no chips (bet 0) and the player places chips afterwards.
 * Side bets ride on the main bet, so they need one.
 */
function checkSides(side: SideBets, sideBets: number[]) {
  if (!isSideStake(side.pairs, sideBets) || !isSideStake(side.t213, sideBets)) {
    throw new Error(`Yan bahis ${Math.min(...sideBets)} ile ${Math.max(...sideBets)} KC arasında olmalı.`)
  }
}

function checkStakes(bet: number, allowedBets: number[], side: SideBets, sideBets: number[]) {
  if (bet !== 0 && !isStackedBet(bet, allowedBets)) throw new Error('Geçersiz bahis.')
  checkSides(side, sideBets)
  if (bet === 0 && (side.pairs > 0 || side.t213 > 0)) throw new Error('Yan bahis için önce ana bahis koy.')
}

/** Upper bound on tables with players, so "open my own table" can't be spammed into hundreds of empty rounds. */
const MAX_OPEN_TABLES = 30

export async function joinBlackjack(
  member: Member,
  bet: number,
  allowedBets: number[],
  prefer?: number | null,
  side: SideBets = { pairs: 0, t213: 0 },
  preferSeat: number | null = null,
  fresh = false,
  sideBets: number[] = DEFAULT_BJ_SIDE_BETS,
): Promise<JoinResult> {
  checkStakes(bet, allowedBets, side, sideBets)
  const total = bet + side.pairs + side.t213
  if (total > 0 && !(await debit(member.id, total, 'Blackjack bahsi'))) throw new Error('Yetersiz Kanka Coin.')
  let out: { tableNo: number; seated: boolean; charged: boolean }
  try {
    out = await inTx(async (c) => {
      await c.query(`SELECT pg_advisory_xact_lock($1)`, [JOIN_LOCK])
      const nos = await tableNumbers(c)
      const already = await seatedTable(c, member.id)
      if (already !== null) {
        const round = await advance(c, already)
        const mine = await c.query(`SELECT id, seat, leaving, bet, side_pairs, side_213 FROM blackjack_live WHERE round_id = $1 AND user_id = $2`, [round.id, member.id])
        const row = mine.rows[0]
        const stays = Boolean(row) && !row.leaving
        // Sitting down at a table other than the one they hold a seat at is a move, not a return to the old seat.
        const moving = !fresh && prefer != null && prefer !== already && nos.includes(prefer)
        const reseat =
          !moving && stays && preferSeat !== null && preferSeat >= 1 && preferSeat <= BJ_SEATS && preferSeat !== Number(row.seat)
        if (reseat) {
          if (round.phase !== 'waiting' && round.phase !== 'bet')
            throw new Error('El oynanırken koltuk değiştirilemez kanka. El bitince yeni koltuğuna geç.')
          const busySeat = await c.query(`SELECT 1 FROM blackjack_live WHERE round_id = $1 AND seat = $2`, [round.id, preferSeat])
          if (busySeat.rowCount) throw new Error(`Koltuk ${preferSeat} dolu kanka, başka bir koltuk seç.`)
          await c.query(`UPDATE blackjack_live SET seat = $2 WHERE id = $1`, [row.id, preferSeat])
          return { tableNo: already, seated: true, charged: false }
        }
        if (!moving) {
          if (stays || round.phase !== 'result') return { tableNo: already, seated: true, charged: false }
        } else if (round.phase === 'waiting' || round.phase === 'bet') {
          if (row) {
            await c.query(`DELETE FROM blackjack_live WHERE id = $1`, [row.id])
            await creditIn(c, member.id, Number(row.bet) + (Number(row.side_pairs) || 0) + (Number(row.side_213) || 0))
          }
          await advance(c, already)
        } else if (round.phase !== 'result') {
          throw new Error(`Masa ${already}'te elin sürüyor kanka. El bitince bu masaya geçebilirsin.`)
        } else if (stays) {
          await c.query(`UPDATE blackjack_live SET leaving = true WHERE id = $1`, [row.id])
        }
      }

      const ordered = fresh ? [] : prefer && nos.includes(prefer) ? [prefer, ...nos.filter((n) => n !== prefer)] : nos
      let waitAt: number | null = null

      if (fresh) {
        const active = await c.query(
          `SELECT COUNT(DISTINCT r.table_no)::int AS n FROM blackjack_round r JOIN blackjack_live l ON l.round_id = r.id
           WHERE r.id IN (SELECT MAX(id) FROM blackjack_round GROUP BY table_no)`,
        )
        if (active.rows[0].n >= MAX_OPEN_TABLES) throw new Error(`Şu an ${MAX_OPEN_TABLES} masa açık kanka, boş koltuğu olan bir masaya otur.`)
      }

      for (const no of ordered) {
        let round = await advance(c, no)
        const taken = await c.query(`SELECT seat FROM blackjack_live WHERE round_id = $1`, [round.id])
        if (taken.rowCount! >= BJ_SEATS) continue
        const open = round.phase === 'waiting' || (round.phase === 'bet' && (round.endsAt ?? 0) - Date.now() > 1000)
        if (!open) {
          // The member chose this table: they wait for its next hand instead of being sat down somewhere else.
          if (no === prefer) return { tableNo: no, seated: false, charged: false }
          waitAt ??= no
          continue
        }
        const used = new Set(taken.rows.map((x) => Number(x.seat)))
        const wantsThis = no === prefer && preferSeat !== null && preferSeat >= 1 && preferSeat <= BJ_SEATS
        if (wantsThis && used.has(preferSeat)) throw new Error(`Koltuk ${preferSeat} az önce doldu kanka, başka bir koltuk seç.`)
        const seat = wantsThis ? preferSeat : Array.from({ length: BJ_SEATS }, (_, i) => i + 1).find((s) => !used.has(s))!
        if (round.phase === 'waiting') round = await setPhase(c, round.id, 'bet', BJ_BET_MS)
        await c.query(`INSERT INTO blackjack_live (round_id, seat, user_id, user_name, bet, side_pairs, side_213) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
          round.id,
          seat,
          member.id,
          member.name,
          bet,
          side.pairs,
          side.t213,
        ])
        // A late joiner always gets a few seconds to press "deal" before cards come out.
        if (round.endsAt !== null && round.endsAt - Date.now() < BJ_JOIN_GRACE_MS) await setPhase(c, round.id, 'bet', BJ_JOIN_GRACE_MS)
        return { tableNo: no, seated: true, charged: true }
      }

      if (waitAt !== null) return { tableNo: waitAt, seated: false, charged: false }

      const freshNo = Math.max(...nos) + 1
      const round = await setPhase(c, (await newRound(c, freshNo)).id, 'bet', BJ_BET_MS)
      await c.query(`INSERT INTO blackjack_live (round_id, seat, user_id, user_name, bet, side_pairs, side_213) VALUES ($1,1,$2,$3,$4,$5,$6)`, [
        round.id,
        member.id,
        member.name,
        bet,
        side.pairs,
        side.t213,
      ])
      return { tableNo: freshNo, seated: true, charged: true }
    })
  } catch (e) {
    await credit(member.id, total, 'Blackjack bahis iadesi')
    throw e
  }
  if (!out.charged) await credit(member.id, total, 'Blackjack bahis iadesi')
  return { balance: await getBalance(member.id), tableNo: out.tableNo, seated: out.seated }
}

async function myTable(c: PoolClient, member: Member) {
  const no = await seatedTable(c, member.id)
  if (no === null) throw new Error('Önce masaya otur.')
  return no
}

/** Seated player says "deal now". Once every seated player has said it, cards come out without waiting for the timer. */
export async function readyAtTable(member: Member) {
  await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    if (round.phase !== 'bet') throw new Error('Kartlar zaten dağıtıldı.')
    const r = await c.query(`UPDATE blackjack_live SET ready = true, acted = true WHERE round_id = $1 AND user_id = $2 AND bet > 0`, [round.id, member.id])
    if (!r.rowCount) throw new Error('Önce çip seçip ana bahise koy.')
    if (!r.rowCount) throw new Error('Önce masaya otur.')
    await advance(c, no)
  })
  return { balance: await getBalance(member.id) }
}

/**
 * Stands the member up. Before the cards come out the seat is freed and the stake refunded on the spot;
 * once a hand is running it plays out and pays as usual, and the seat simply isn't carried into the next hand.
 */
export async function leaveTable(member: Member) {
  const out = await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    const r = await c.query(`SELECT id, bet, side_pairs, side_213 FROM blackjack_live WHERE round_id = $1 AND user_id = $2`, [round.id, member.id])
    const row = r.rows[0]
    if (!row) throw new Error('Zaten masada değilsin.')
    if (round.phase === 'waiting' || round.phase === 'bet') {
      await c.query(`DELETE FROM blackjack_live WHERE id = $1`, [row.id])
      await creditIn(c, member.id, Number(row.bet) + (Number(row.side_pairs) || 0) + (Number(row.side_213) || 0))
      await advance(c, no)
      return { left: true }
    }
    await c.query(`UPDATE blackjack_live SET leaving = true, acted = true WHERE id = $1`, [row.id])
    return { left: false }
  })
  return { balance: await getBalance(member.id), ...out }
}

/**
 * Changes the main bet and the side bets for the coming hand while bets are still open.
 * Side bets are optional: pass 0 to take one off. The difference is charged or refunded right away.
 */
export async function changeTableBet(member: Member, bet: number, allowedBets: number[], side?: SideBets, sideBets: number[] = DEFAULT_BJ_SIDE_BETS) {
  if (bet !== 0 && !isStackedBet(bet, allowedBets)) throw new Error('Geçersiz bahis.')
  if (side) checkSides(side, sideBets)
  await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    if (round.phase !== 'bet') throw new Error('Bahis sadece kartlar dağıtılmadan değişir.')
    const r = await c.query(`SELECT id, bet, side_pairs, side_213 FROM blackjack_live WHERE round_id = $1 AND user_id = $2 FOR UPDATE`, [round.id, member.id])
    const row = r.rows[0]
    if (!row) throw new Error('Önce masaya otur.')
    // Taking the main bet off takes the side bets with it.
    const pairs = bet === 0 ? 0 : side ? side.pairs : Number(row.side_pairs) || 0
    const t213 = bet === 0 ? 0 : side ? side.t213 : Number(row.side_213) || 0
    const diff = bet + pairs + t213 - (Number(row.bet) + (Number(row.side_pairs) || 0) + (Number(row.side_213) || 0))
    if (diff > 0 && !(await debitIn(c, member.id, diff))) throw new Error('Yetersiz Kanka Coin.')
    if (diff < 0) await creditIn(c, member.id, -diff)
    // Changing chips means the player is not ready yet; "Dağıt" has to be pressed again.
    await c.query(`UPDATE blackjack_live SET bet = $2, side_pairs = $3, side_213 = $4, acted = true, ready = false WHERE id = $1`, [row.id, bet, pairs, t213])
    // Someone placing chips late still gets a few seconds before the cards come out.
    if (bet > 0 && round.endsAt !== null && round.endsAt - Date.now() < BJ_JOIN_GRACE_MS) await setPhase(c, round.id, 'bet', BJ_JOIN_GRACE_MS)
  })
  return { balance: await getBalance(member.id) }
}

/**
 * "Bahsi tekrarla": puts the stake of the player's last hand back on an empty spot and charges it now.
 * Side bets drop off when the balance only covers the main bet.
 */
export async function repeatTableBet(member: Member, allowedBets: number[], sideBets: number[] = DEFAULT_BJ_SIDE_BETS) {
  await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    if (round.phase !== 'bet') throw new Error('Bahis sadece kartlar dağıtılmadan konur.')
    const r = await c.query(
      `SELECT id, bet, side_pairs, side_213, last_bet, last_pairs, last_213 FROM blackjack_live WHERE round_id = $1 AND user_id = $2 FOR UPDATE`,
      [round.id, member.id],
    )
    const row = r.rows[0]
    if (!row) throw new Error('Önce masaya otur.')
    if (Number(row.bet) > 0) throw new Error('Bahsin zaten masada.')
    const bet = Number(row.last_bet) || 0
    if (bet <= 0) throw new Error('Tekrarlanacak bahis yok, çip seçip koy.')
    if (!isStackedBet(bet, allowedBets)) throw new Error('Son bahsin artık masada yok, yeni çip seç.')
    let pairs = isSideStake(Number(row.last_pairs) || 0, sideBets) ? Number(row.last_pairs) || 0 : 0
    let t213 = isSideStake(Number(row.last_213) || 0, sideBets) ? Number(row.last_213) || 0 : 0
    if (!(await debitIn(c, member.id, bet + pairs + t213))) {
      pairs = 0
      t213 = 0
      if (!(await debitIn(c, member.id, bet))) throw new Error('Yetersiz Kanka Coin.')
    }
    await c.query(`UPDATE blackjack_live SET bet = $2, side_pairs = $3, side_213 = $4, acted = true, ready = false WHERE id = $1`, [row.id, bet, pairs, t213])
    if (round.endsAt !== null && round.endsAt - Date.now() < BJ_JOIN_GRACE_MS) await setPhase(c, round.id, 'bet', BJ_JOIN_GRACE_MS)
  })
  return { balance: await getBalance(member.id) }
}

/** Insurance costs half the main bet and pays 2:1 when the dealer turns out to have blackjack. With a blackjack in hand this is "even money". */
export async function insureAtTable(member: Member, take: boolean) {
  await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    if (round.phase !== 'insurance') throw new Error('Sigorta sadece krupiyenin açık kartı As iken alınır.')
    const r = await c.query(`SELECT id, bet, ins_decided FROM blackjack_live WHERE round_id = $1 AND user_id = $2 FOR UPDATE`, [round.id, member.id])
    const row = r.rows[0]
    if (!row) throw new Error('Bu elde oynamıyorsun.')
    if (row.ins_decided) throw new Error('Sigorta kararını zaten verdin.')
    if (Number(row.bet) <= 0) throw new Error('Bu elde oynamıyorsun.')
    const cost = take ? Math.floor(Number(row.bet) / 2) : 0
    if (cost > 0 && !(await debitIn(c, member.id, cost))) throw new Error('Sigorta için yeterli KC yok.')
    await c.query(`UPDATE blackjack_live SET insurance = $2, ins_decided = true, acted = true WHERE id = $1`, [row.id, cost])
    await advance(c, no)
  })
  return { balance: await getBalance(member.id) }
}

export type TableAction = 'hit' | 'stand' | 'double' | 'facedown' | 'split' | 'surrender'
export const TABLE_ACTIONS: TableAction[] = ['hit', 'stand', 'double', 'facedown', 'split', 'surrender']

/** Column names for each hand at a seat. Fixed strings, never user input. */
const HAND_COLS = [
  { drawn: 'drawn', stood: 'stood', doubled: 'doubled', faceDown: 'face_down' },
  { drawn: 'drawn2', stood: 'stood2', doubled: 'doubled2', faceDown: 'face_down2' },
] as const

export async function actAtTable(member: Member, action: TableAction) {
  await inTx(async (c) => {
    const no = await myTable(c, member)
    const round = await advance(c, no)
    if (round.phase !== 'play') throw new Error('Şu an hamle sırası değil.')
    const r = await c.query(`SELECT id, ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1 AND user_id = $2 FOR UPDATE`, [round.id, member.id])
    const row = r.rows[0] as (SeatRow & { id: string }) | undefined
    if (!row) throw new Error('Bu elde oynayacak kartın yok.')
    const hands = handsOf(round.id, row)
    const idx = activeHand(row, hands)
    if (idx < 0) throw new Error('Elin tamamlandı.')
    const all = await c.query(`SELECT id, ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1`, [round.id])
    const turn = turnRow(round.id, all.rows as (SeatRow & { id: string })[])
    if (turn && String(turn.id) !== String(row.id)) throw new Error(`Sıra Koltuk ${Number(turn.seat)}'te kanka, sıran gelince karar verirsin.`)
    const hand = hands[idx]
    const n = hand.cards.length
    const seat = Number(row.seat)
    const bet = Number(row.bet)
    const col = HAND_COLS[idx]
    const cardsAfter = (count: number) => (row.split ? splitHand(round.id, seat, idx as 0 | 1, count) : seatCards(round.id, seat, count))

    await c.query(`UPDATE blackjack_live SET acted = true WHERE id = $1`, [row.id])
    if (action === 'stand') {
      await c.query(`UPDATE blackjack_live SET ${col.stood} = true WHERE id = $1`, [row.id])
    } else if (action === 'hit') {
      await c.query(`UPDATE blackjack_live SET ${col.drawn} = $2, ${col.stood} = $3 WHERE id = $1`, [row.id, n + 1, handValue(cardsAfter(n + 1)) >= 21])
    } else if (action === 'double' || action === 'facedown') {
      if (n !== 2) throw new Error('Sadece ilk iki kartta ikiye katlayabilirsin.')
      if (!(await debitIn(c, member.id, bet))) throw new Error('İkiye katlamak için yeterli KC yok.')
      // Face down: the third card stays hidden until the dealer reveals. Payout is the same as a normal double.
      await c.query(`UPDATE blackjack_live SET ${col.drawn} = 3, ${col.doubled} = true, ${col.stood} = true, ${col.faceDown} = $2 WHERE id = $1`, [
        row.id,
        action === 'facedown',
      ])
    } else if (action === 'split') {
      if (row.split) throw new Error('Bir el sadece bir kez ikiye ayrılır.')
      if (n !== 2 || tenValue(hand.cards[0]) !== tenValue(hand.cards[1])) throw new Error('Sadece aynı değerde iki kartı ikiye ayırabilirsin.')
      if (!(await debitIn(c, member.id, bet))) throw new Error('İkiye ayırmak için yeterli KC yok.')
      // Split Aces get one card each and stand, like at a real table.
      const aces = hand.cards[0].r === 1
      await c.query(`UPDATE blackjack_live SET split = true, drawn = 2, drawn2 = 2, stood = $2, stood2 = $2 WHERE id = $1`, [row.id, aces])
    } else {
      if (row.split || n !== 2) throw new Error('Sadece ilk iki kartta teslim olabilirsin.')
      await c.query(`UPDATE blackjack_live SET surrendered = true, stood = true WHERE id = $1`, [row.id])
    }
    // Every decision restarts the clock for whoever acts next; the last open hand makes the dealer reveal right away.
    await setPhase(c, round.id, 'play', BJ_PLAY_MS)
    await advance(c, no)
  })
  return { balance: await getBalance(member.id) }
}

const PHASE_TOTAL: Record<BlackjackPhase, number | null> = { waiting: null, bet: BJ_BET_MS, insurance: BJ_INS_MS, play: BJ_PLAY_MS, result: BJ_RESULT_MS }

/** A spectator counts as watching while their tab keeps polling; idle tabs poll every 30s. */
const WATCH_WINDOW_S = 45

async function markWatching(member: Member, tableNo: number | null) {
  if (tableNo === null) {
    await pool.query(`DELETE FROM blackjack_watch WHERE user_id = $1`, [member.id])
    return
  }
  await pool.query(`DELETE FROM blackjack_watch WHERE user_id = $1 AND table_no <> $2`, [member.id, tableNo])
  await pool.query(
    `INSERT INTO blackjack_watch (table_no, user_id, user_name, seen_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (table_no, user_id) DO UPDATE SET seen_at = now(), user_name = EXCLUDED.user_name`,
    [tableNo, member.id, member.name.slice(0, 40)],
  )
  if (Math.random() < 0.05) await pool.query(`DELETE FROM blackjack_watch WHERE seen_at < now() - interval '10 minutes'`)
}

/** True when the member holds a seat on this table's current round. Used to tag chat messages from players. */
export async function isSeatedAt(userId: string, tableNo: number) {
  return (await seatedTable(pool, userId)) === tableNo
}

/** Overview of every table so viewers can hop between them. Empty extra tables are hidden. */
async function tableList(viewing: number) {
  const r = await pool.query(
    `SELECT DISTINCT ON (r.table_no) r.table_no, r.phase,
       (SELECT COUNT(*) FROM blackjack_live l WHERE l.round_id = r.id) AS seated,
       (SELECT COUNT(*) FROM blackjack_watch w WHERE w.table_no = r.table_no AND w.seen_at > now() - interval '${WATCH_WINDOW_S} seconds') AS watching
     FROM blackjack_round r ORDER BY r.table_no, r.id DESC`,
  )
  return r.rows
    .map((x) => ({ no: Number(x.table_no), phase: String(x.phase) as BlackjackPhase, seated: Number(x.seated), watching: Number(x.watching) }))
    .filter((t) => t.no === 1 || t.seated > 0 || t.no === viewing)
}

export async function blackjackLiveState(member: Member | null, requested?: number | null) {
  const mine = member ? await seatedTable(pool, member.id) : null
  const nos = await tableNumbers(pool)
  const tableNo = mine ?? (requested && nos.includes(requested) ? requested : nos[0])

  const round = await inTx((c) => advance(c, tableNo))
  await settleFinished()
  if (member) await markWatching(member, mine === null ? tableNo : null)
  const watchQ = await pool.query(
    `SELECT user_name FROM blackjack_watch WHERE table_no = $1 AND seen_at > now() - interval '${WATCH_WINDOW_S} seconds' ORDER BY seen_at DESC LIMIT 40`,
    [tableNo],
  )
  const watchers = watchQ.rows.map((w) => String(w.user_name))
  const { id: roundId, phase } = round

  const rows = await pool.query(
    `SELECT user_id, user_name, ready, leaving, idle, last_bet, last_pairs, last_213, ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1 ORDER BY seat`,
    [roundId],
  )
  const dealing = phase === 'insurance' || phase === 'play' || phase === 'result'
  const dealerFull = tableDealer(roundId, rows.rows as SeatRow[])
  const turn = phase === 'play' ? turnRow(roundId, rows.rows as SeatRow[]) : null
  const reveal = phase === 'result'
  const dealer = !dealing ? [] : reveal ? dealerFull : [dealerFull[0]]

  const seats = Array.from({ length: BJ_SEATS }, (_, i) => {
    const row = rows.rows.find((x) => Number(x.seat) === i + 1) as (SeatRow & { user_id: string; user_name: string; ready: boolean; leaving: boolean; idle: number; last_bet: number | string; last_pairs: number | string; last_213: number | string }) | undefined
    if (!row) return null
    const bet = Number(row.bet)
    const handList = dealing ? handsOf(roundId, row) : []
    const active = phase === 'play' ? activeHand(row, handList) : -1
    const settled = reveal ? settleSeat(roundId, row, dealerFull) : null
    const hits = dealing && inHand(row) ? sideHits(roundId, i + 1) : null
    const sp = Number(row.side_pairs) || 0
    const s3 = Number(row.side_213) || 0
    const ins = Number(row.insurance) || 0
    const side = {
      pairs: sp,
      t213: s3,
      pairsHit: sp > 0 ? (hits?.pairs ?? null) : null,
      t213Hit: s3 > 0 ? (hits?.t213 ?? null) : null,
      settled: dealing,
    }
    const hands = handList.map((h, k) => {
      // The face-down card is only sent once the dealer reveals, so nobody can read it from the network.
      const hidden = h.faceDown && !reveal && h.cards.length > 2
      const cards = hidden ? [...h.cards.slice(0, 2), { r: 0, s: 0 }] : h.cards
      const open = hidden ? h.cards.slice(0, 2) : h.cards
      return {
      cards,
      value: handValue(open),
      label: handLabel(open),
      faceDown: h.faceDown,
      hidden,
      doubled: h.doubled,
      stake: bet * (h.doubled ? 2 : 1),
      active: k === active,
      result: settled?.hands[k].result ?? null,
      delta: settled ? settled.hands[k].ret - settled.hands[k].stake : null,
      }
    })
    const cur = hands[active]
    const opening = !!cur && cur.cards.length === 2 && !row.split
    const line = (l: { stake: number; ret: number }) => (l.stake > 0 ? l.ret - l.stake : null)
    return {
      seat: i + 1,
      name: String(row.user_name),
      mine: member ? row.user_id === member.id : false,
      baseBet: bet,
      /** Stake of the player's last hand, offered back by "Bahsi tekrarla" while the spot is empty. */
      lastBet: { main: Number(row.last_bet) || 0, pairs: Number(row.last_pairs) || 0, t213: Number(row.last_213) || 0 },
      bet: hands.length ? hands.reduce((a, h) => a + h.stake, 0) : bet,
      hands,
      split: !!row.split,
      surrendered: !!row.surrendered,
      natural: !row.split && hands.length === 1 && isNatural(hands[0].cards),
      insurance: ins,
      insDecided: !!row.ins_decided,
      ready: !!row.ready,
      leaving: !!row.leaving,
      idle: Number(row.idle) || 0,
      done: phase === 'play' ? active === -1 : phase === 'result',
      turn: !!turn && Number(turn.seat) === i + 1,
      sittingOut: !inHand(row),
      can: {
        double: !!cur && cur.cards.length === 2,
        split: opening && tenValue(cur.cards[0]) === tenValue(cur.cards[1]),
        surrender: opening,
        insure: phase === 'insurance' && !row.ins_decided,
      },
      side,
      /** Per-line gain or loss once the hand is revealed; null lines were not played. */
      breakdown: settled
        ? {
            main: settled.main.ret - settled.main.stake,
            insurance: line(settled.insurance),
            pairs: line(settled.pairs),
            t213: line(settled.t213),
            net: settled.ret - settled.stake,
          }
        : null,
    }
  })

  const prevQ = await pool.query(
    `SELECT l.round_id FROM blackjack_live l JOIN blackjack_round r ON r.id = l.round_id
     WHERE r.table_no = $2 AND l.returned IS NOT NULL AND l.bet > 0 AND l.round_id ${reveal ? '<=' : '<'} $1
     ORDER BY l.round_id DESC LIMIT 1`,
    [roundId, tableNo],
  )
  const lastId = prevQ.rowCount ? Number(prevQ.rows[0].round_id) : null
  const prev = lastId
    ? await pool.query(
        `SELECT user_name, returned + COALESCE(side_returned, 0) - COALESCE(staked, bet * (CASE WHEN doubled THEN 2 ELSE 1 END) + side_pairs + side_213) AS won
         FROM blackjack_live WHERE round_id = $1 AND returned IS NOT NULL ORDER BY won DESC LIMIT 6`,
        [lastId],
      )
    : { rows: [] as { user_name: string; won: number }[] }
  const winners = prev.rows
    .map((p) => ({ name: String(p.user_name), won: Number(p.won) }))
    .filter((w) => w.won > 0)

  return {
    tableNo,
    tables: await tableList(tableNo),
    roundId,
    phase,
    phaseEndsAt: round.endsAt,
    phaseTotal: reveal ? BJ_RESULT_MS + bjRevealMs(dealerFull.length) : PHASE_TOTAL[phase],
    serverNow: Date.now(),
    seats,
    turnSeat: turn ? Number(turn.seat) : null,
    watchers,
    dealer,
    dealerHidden: phase === 'play' || phase === 'insurance',
    dealerValue: handValue(dealer),
    dealerBlackjack: reveal && isNatural(dealerFull),
    lastRound: lastId
      ? {
          id: lastId,
          dealerValue: handValue(tableDealer(lastId, (await pool.query(`SELECT ${SEAT_COLS} FROM blackjack_live WHERE round_id = $1`, [lastId])).rows as SeatRow[])),
          winners,
        }
      : null,
    balance: member ? await getBalance(member.id) : null,
  }
}

export type BlackjackLiveState = Awaited<ReturnType<typeof blackjackLiveState>>
